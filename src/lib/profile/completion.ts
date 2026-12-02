
import type {
  CandidateProfile,
  WorkExperienceItem,
} from '@/types/database';

export type ProfileCompletionInput = Partial<
  Pick<
    CandidateProfile,
    | 'full_name'
    | 'email'
    | 'phone'
    | 'location'
    | 'passport_status'
    | 'preferred_visas'
    | 'english_level'
    | 'summary_base'
    | 'work_experience'
    | 'skills'
  >
>;

export interface ProfileCompletionResult {
  complete: boolean;
  percent: number;
  completedCount: number;
  totalCount: number;
  missing: string[];
}

export function getProfileCompletion(
  profile: ProfileCompletionInput | null | undefined
): ProfileCompletionResult {
  const fullName = profile?.full_name?.trim() ?? '';
  const email = profile?.email?.trim() ?? '';
  const phone = profile?.phone?.trim() ?? '';
  const location = profile?.location?.trim() ?? '';

  const passportStatus = profile?.passport_status;
  const preferredVisas = profile?.preferred_visas ?? [];
  const englishLevel = profile?.english_level?.trim() ?? '';
  const summaryBase = profile?.summary_base?.trim() ?? '';

  const workExperience: WorkExperienceItem[] =
    profile?.work_experience ?? [];

  const skills = [
    ...new Set(
      (profile?.skills ?? [])
        .map((skill) => skill.trim())
        .filter(Boolean)
        .map((skill) => skill.toLowerCase())
    ),
  ];

  const hasValidContact =
    fullName.length >= 3 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) &&
    phone.replace(/\D/g, '').length >= 8 &&
    location.length >= 3;

  const hasPassportStatus =
    passportStatus === 'valid' ||
    passportStatus === 'in_progress' ||
    passportStatus === 'none';

  const hasPreferredVisa = preferredVisas.length > 0;

  const hasEnglishLevel = englishLevel.length > 0;

  const hasProfessionalSummary = summaryBase.length >= 40;

  const hasWorkExperience = workExperience.some((experience) => {
    const hasRole = experience.role.trim().length > 0;
    const hasCompany = experience.company.trim().length > 0;

    const hasDescription = experience.highlights.some(
      (highlight) => highlight.trim().length >= 10
    );

    return hasRole && hasCompany && hasDescription;
  });

  const hasSkills = skills.length >= 3;

  const requirements = [
    {
      complete: hasValidContact,
      label: 'Preencha nome, e-mail, telefone e localização.',
    },
    {
      complete: hasPassportStatus,
      label: 'Informe seu status de passaporte.',
    },
    {
      complete: hasPreferredVisa,
      label: 'Selecione ao menos um tipo de visto: H-2A ou H-2B.',
    },
    {
      complete: hasEnglishLevel,
      label: 'Informe seu nível de inglês.',
    },
    {
      complete: hasProfessionalSummary,
      label: 'Escreva um resumo profissional com pelo menos 40 caracteres.',
    },
    {
      complete: hasWorkExperience,
      label:
        'Adicione uma experiência com cargo, empresa e pelo menos uma atividade.',
    },
    {
      complete: hasSkills,
      label: 'Cadastre pelo menos três competências profissionais.',
    },
  ];

  const completedCount = requirements.filter(
    (requirement) => requirement.complete
  ).length;

  const totalCount = requirements.length;

  const missing = requirements
    .filter((requirement) => !requirement.complete)
    .map((requirement) => requirement.label);

  return {
    complete: completedCount === totalCount,
    percent: Math.round((completedCount / totalCount) * 100),
    completedCount,
    totalCount,
    missing,
  };
}
