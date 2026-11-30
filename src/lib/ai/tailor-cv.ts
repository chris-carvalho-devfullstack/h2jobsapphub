import { GoogleGenAI, Type } from '@google/genai';
import type { CandidateProfile, H2Job, TailoredCv } from '@/types/database';

export interface TailorResult {
  match_score: number;
  email_subject: string;
  cover_letter: string;
  tailored_cv: TailoredCv;
}

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { apiVersion: 'v1beta' },
});

const MODEL_FALLBACK_CHAIN = [
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
] as const;

function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  label: string
): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(
        () => reject(new Error(`Timeout (${ms / 1000}s) no modelo ${label}`)),
        ms
      )
    ),
  ]);
}

function isRetryableError(error: unknown): boolean {
  const text = error instanceof Error ? error.message : String(error);
  return (
    text.includes('503') ||
    text.includes('429') ||
    text.includes('UNAVAILABLE') ||
    text.includes('RESOURCE_EXHAUSTED') ||
    text.includes('Timeout')
  );
}

export async function tailorCvForJob(
  profile: CandidateProfile,
  job: H2Job
): Promise<TailorResult> {
  if (!process.env.GEMINI_API_KEY) {
    console.log('[Gemini Error] GEMINI_API_KEY não encontrada no .env.local');
    throw new Error('GEMINI_API_KEY não configurada no .env.local.');
  }

  const prompt = `
You are an expert US recruiter specializing in H-2A and H-2B seasonal visa hiring.
Tailor the candidate's profile into a strict 1-page, ATS-friendly American Resume and a concise, natural Cover Letter for the target job below.

RULES:
- Output MUST be in clear, natural American English.
- NEVER include photo, age, date of birth, marital status, or national ID numbers.
- Rewrite work experience bullets using strong US action verbs (Operated, Maintained, Assisted, Performed) aligned with the job keywords.
- Keep it truthful to the candidate's real background — highlight transferable skills without fabricating licenses (like CDL) they don't have.
- Calculate a realistic match_score (0 to 100) comparing the candidate to the job requirements.

CANDIDATE PROFILE:
${JSON.stringify(profile, null, 2)}

TARGET H-2 JOB:
- Case Number: ${job.case_number}
- Visa: ${job.visa_type}
- Title: ${job.title}
- Employer: ${job.employer_name}
- Location: ${job.city ?? ''}, ${job.state ?? ''}
- Wage: $${job.hourly_wage ?? 'N/A'}/hr
- Duties: ${job.description ?? 'Not specified'}
- Requirements: ${job.requirements ?? 'Not specified'}
`;

  const responseConfig = {
    responseMimeType: 'application/json',
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        match_score: { type: Type.INTEGER },
        email_subject: { type: Type.STRING },
        cover_letter: { type: Type.STRING },
        tailored_cv: {
          type: Type.OBJECT,
          properties: {
            full_name: { type: Type.STRING },
            contact_line: { type: Type.STRING },
            professional_summary: { type: Type.STRING },
            core_skills: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            experience: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  role: { type: Type.STRING },
                  company: { type: Type.STRING },
                  location: { type: Type.STRING },
                  period: { type: Type.STRING },
                  bullets: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                },
                required: ['role', 'company', 'location', 'period', 'bullets'],
              },
            },
            certifications_and_licenses: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            languages: { type: Type.STRING },
          },
          required: [
            'full_name',
            'contact_line',
            'professional_summary',
            'core_skills',
            'experience',
            'certifications_and_licenses',
            'languages',
          ],
        },
      },
      required: ['match_score', 'email_subject', 'cover_letter', 'tailored_cv'],
    },
  };

  let lastError: unknown = null;

  for (const model of MODEL_FALLBACK_CHAIN) {
    try {
      console.log(`[Gemini] Iniciando geração com o modelo: ${model}...`);

      const response = await withTimeout(
        ai.models.generateContent({
          model,
          contents: prompt,
          config: responseConfig,
        }),
        20000,
        model
      );

      const text = response.text;
      if (!text) {
        console.log(`[Gemini Error] Modelo ${model} retornou resposta vazia.`);
        throw new Error(`Modelo ${model} retornou resposta vazia.`);
      }

      try {
        const parsed = JSON.parse(text) as TailorResult;
        console.log(`[Gemini] Geração concluída com sucesso usando ${model}.`);
        return parsed;
      } catch (parseError: unknown) {
        console.log(
          `[Gemini Error] Falha ao fazer JSON.parse da resposta de ${model}:`,
          parseError
        );
        console.log('[Gemini Error] Texto bruto recebido:', text);
        throw parseError;
      }
    } catch (error: unknown) {
      lastError = error;
      console.log(`[Gemini Error] Falha no modelo ${model}:`, error);

      if (!isRetryableError(error)) {
        console.log(
          `[Gemini Error] Erro não recuperável no modelo ${model}, interrompendo cadeia.`
        );
        throw error;
      }
    }
  }

  const message =
    lastError instanceof Error ? lastError.message : 'Serviço de IA ocupado.';
  console.log('[Gemini Error] Todos os modelos falharam:', message);

  throw new Error(
    `Não foi possível gerar o currículo agora. Tente novamente em alguns segundos. (${message})`
  );
}