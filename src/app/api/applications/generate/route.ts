import { NextRequest, NextResponse } from 'next/server';
import { renderToBuffer } from '@react-pdf/renderer';
import { z } from 'zod';
import { createSupabaseServer } from '@/lib/supabase/server';
import { tailorCvForJob } from '@/lib/ai/tailor-cv';
import { AmericanResumeDocument } from '@/lib/pdf/AmericanResume';
import type { CandidateProfile, H2Job } from '@/types/database';

const requestSchema = z.object({
  jobId: z.string().uuid(),
});

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const supabase = await createSupabaseServer();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
    }

    const body: unknown = await request.json();
    const parsed = requestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'jobId inválido.' }, { status: 400 });
    }

    const [{ data: profile, error: profileErr }, { data: job, error: jobErr }] =
      await Promise.all([
        supabase
          .from('candidate_profiles')
          .select('*')
          .eq('id', user.id)
          .single(),
        supabase.from('jobs').select('*').eq('id', parsed.data.jobId).single(),
      ]);

    if (profileErr || !profile) {
      return NextResponse.json(
        { error: 'Preencha seu Perfil de Candidato antes de gerar currículos.' },
        { status: 400 }
      );
    }

    if (jobErr || !job) {
      return NextResponse.json({ error: 'Vaga não encontrada.' }, { status: 404 });
    }

    const result = await tailorCvForJob(
      profile as CandidateProfile,
      job as H2Job
    );

    const pdfBuffer = await renderToBuffer(
      AmericanResumeDocument({ cv: result.tailored_cv })
    );

    const pdfPath = `${user.id}/${job.id}.pdf`;
    const { error: uploadErr } = await supabase.storage
      .from('resumes')
      .upload(pdfPath, pdfBuffer, {
        contentType: 'application/pdf',
        upsert: true,
      });

    if (uploadErr) {
      throw new Error(`Erro ao salvar PDF no Storage: ${uploadErr.message}`);
    }

    const { data: appRow, error: upsertErr } = await supabase
      .from('user_applications')
      .upsert(
        {
          user_id: user.id,
          job_id: job.id,
          status: 'ready',
          match_score: result.match_score,
          tailored_cv_json: result.tailored_cv,
          cover_letter: result.cover_letter,
          email_subject: result.email_subject,
          pdf_path: pdfPath,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id,job_id' }
      )
      .select()
      .single();

    if (upsertErr) {
      throw new Error(`Erro ao salvar candidatura: ${upsertErr.message}`);
    }

    return NextResponse.json({ ok: true, application: appRow });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro interno.';
    console.error('[Generate Application]', message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}