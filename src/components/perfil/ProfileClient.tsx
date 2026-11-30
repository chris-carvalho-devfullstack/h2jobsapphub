'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  ArrowLeft,
  Award,
  Briefcase,
  GraduationCap,
  Home,
  Info,
  Loader2,
  LogOut,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
  User,
  Wrench,
  X,
} from 'lucide-react';
import { createSupabaseBrowser } from '@/lib/supabase/client';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import type {
  CandidateProfile,
  EducationItem,
  VisaType,
  WorkExperienceItem,
} from '@/types/database';

interface ProfileClientProps {
  initialProfile: CandidateProfile | null;
  userId: string;
  userEmail: string;
}

const ENGLISH_LEVELS = [
  'Basic (A1-A2)',
  'Intermediate (B1-B2)',
  'Advanced (C1)',
  'Fluent / Bilingual (C2)',
];

const EMPTY_EXPERIENCE: WorkExperienceItem = {
  role: '',
  company: '',
  location: '',
  start_date: '',
  end_date: '',
  highlights: [],
};

const EMPTY_EDUCATION: EducationItem = {
  degree: '',
  institution: '',
  year: '',
};

export function ProfileClient({
  initialProfile,
  userId,
  userEmail,
}: ProfileClientProps) {
  const router = useRouter();

  const [fullName, setFullName] = useState(initialProfile?.full_name ?? '');
  const [email, setEmail] = useState(initialProfile?.email ?? userEmail);
  const [phone, setPhone] = useState(initialProfile?.phone ?? '');
  const [location, setLocation] = useState(initialProfile?.location ?? '');

  const [passportStatus, setPassportStatus] = useState<
    'valid' | 'in_progress' | 'none'
  >(initialProfile?.passport_status ?? 'valid');
  const [preferredVisas, setPreferredVisas] = useState<VisaType[]>(
    initialProfile?.preferred_visas?.length
      ? initialProfile.preferred_visas
      : ['H-2A', 'H-2B']
  );
  const [englishLevel, setEnglishLevel] = useState(
    initialProfile?.english_level ?? 'Intermediate (B1-B2)'
  );
  const [driversLicense, setDriversLicense] = useState(
    initialProfile?.drivers_license ?? ''
  );

  const [summaryBase, setSummaryBase] = useState(
    initialProfile?.summary_base ?? ''
  );
  const [coverLetterNotes, setCoverLetterNotes] = useState(
    initialProfile?.cover_letter_notes ?? ''
  );

  const [workExperience, setWorkExperience] = useState<WorkExperienceItem[]>(
    initialProfile?.work_experience?.length
      ? initialProfile.work_experience
      : [{ ...EMPTY_EXPERIENCE }]
  );
  const [education, setEducation] = useState<EducationItem[]>(
    initialProfile?.education ?? []
  );

  const [skills, setSkills] = useState<string[]>(initialProfile?.skills ?? []);
  const [skillInput, setSkillInput] = useState('');

  const [certifications, setCertifications] = useState<string[]>(
    initialProfile?.certifications ?? []
  );
  const [certInput, setCertInput] = useState('');

  const [saving, setSaving] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  function toggleVisa(visa: VisaType) {
    setPreferredVisas((prev) => {
      if (prev.includes(visa)) {
        if (prev.length === 1) return prev;
        return prev.filter((v) => v !== visa);
      }
      return [...prev, visa];
    });
  }

  function updateExperience(
    index: number,
    field: keyof WorkExperienceItem,
    value: string | string[]
  ) {
    setWorkExperience((prev) =>
      prev.map((item, idx) =>
        idx === index ? { ...item, [field]: value } : item
      )
    );
  }

  function removeExperience(index: number) {
    setWorkExperience((prev) => prev.filter((_, idx) => idx !== index));
  }

  function updateEducation(
    index: number,
    field: keyof EducationItem,
    value: string
  ) {
    setEducation((prev) =>
      prev.map((item, idx) =>
        idx === index ? { ...item, [field]: value } : item
      )
    );
  }

  function removeEducation(index: number) {
    setEducation((prev) => prev.filter((_, idx) => idx !== index));
  }

  function handleAddTag(
    rawValue: string,
    list: string[],
    setList: React.Dispatch<React.SetStateAction<string[]>>,
    setInput: React.Dispatch<React.SetStateAction<string>>
  ) {
    const items = rawValue
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && !list.includes(s));

    if (items.length > 0) {
      setList([...list, ...items]);
    }
    setInput('');
  }

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!fullName.trim() || !email.trim() || !phone.trim() || !location.trim()) {
      toast.error('Preencha nome completo, e-mail, telefone e localização.');
      return;
    }

    setSaving(true);
    const toastId = toast.loading('Salvando seu perfil padrão americano...');

    try {
      const supabase = createSupabaseBrowser();

      const cleanedExperience = workExperience
        .filter((exp) => exp.role.trim() || exp.company.trim())
        .map((exp) => ({
          role: exp.role.trim(),
          company: exp.company.trim(),
          location: exp.location.trim(),
          start_date: exp.start_date.trim(),
          end_date: exp.end_date.trim(),
          highlights: exp.highlights
            .map((h) => h.trim())
            .filter((h) => h.length > 0),
        }));

      const cleanedEducation = education
        .filter((edu) => edu.degree.trim() || edu.institution.trim())
        .map((edu) => ({
          degree: edu.degree.trim(),
          institution: edu.institution.trim(),
          year: edu.year.trim(),
        }));

      const payload: CandidateProfile = {
        id: userId,
        full_name: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        location: location.trim(),
        passport_status: passportStatus,
        preferred_visas: preferredVisas,
        english_level: englishLevel,
        drivers_license: driversLicense.trim() || null,
        summary_base: summaryBase.trim() || null,
        work_experience: cleanedExperience,
        education: cleanedEducation,
        skills,
        certifications,
        cover_letter_notes: coverLetterNotes.trim() || null,
      };

      const { error } = await supabase
        .from('candidate_profiles')
        .upsert(payload, { onConflict: 'id' });

      if (error) throw error;

      toast.success('Perfil salvo! O Gemini já usará esses dados nos seus CVs.', {
        id: toastId,
      });
      router.refresh();
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Erro ao salvar perfil.';
      toast.error(message, { id: toastId });
    } finally {
      setSaving(false);
    }
  }

  async function handleSignOut() {
    setLoggingOut(true);
    try {
      const supabase = createSupabaseBrowser();
      await supabase.auth.signOut();
      router.push('/login');
      router.refresh();
    } catch {
      toast.error('Erro ao encerrar sessão.');
      setLoggingOut(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 pb-28 text-slate-100 md:pb-14">
      {/* Topbar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3.5">
          <Link
            href="/"
            className="cursor-pointer inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-800"
          >
            <ArrowLeft className="h-4 w-4" />
            Dashboard
          </Link>

          <button
            type="button"
            onClick={() => setLogoutModalOpen(true)}
            className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-slate-800 px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sair
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 pt-6">
        <div className="mb-6">
          <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
            Meu Perfil (Currículo Padrão EUA)
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Preencha em português ou inglês. O Gemini traduz e adapta tudo para
            o formato americano ATS de 1 página em cada vaga.
          </p>
        </div>

        {/* Aviso Padrão Americano */}
        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-emerald-500/25 bg-emerald-500/10 p-4 text-xs text-emerald-200">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <p className="leading-relaxed">
            <strong>Regra ATS dos EUA:</strong> nunca inclua foto, idade, data
            de nascimento, CPF ou estado civil. Nosso gerador de PDF já segue o
            padrão americano focado em experiência prática, disponibilidade e
            habilidades.
          </p>
        </div>

        <form onSubmit={handleSave} className="space-y-6">
          {/* 1. Dados Pessoais e Contato */}
          <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
            <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-white">
              <User className="h-4 w-4 text-emerald-400" />
              1. Dados de Contato
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Nome Completo *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ex: João Silva"
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  E-mail Profissional *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="seu.nome@email.com"
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Telefone / WhatsApp (com +55) *
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+55 35 99999-9999"
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Cidade / Estado / País *
                </label>
                <input
                  type="text"
                  required
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Poços de Caldas, MG, Brazil"
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* 2. Elegibilidade H-2, Idioma e CNH */}
          <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
            <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-white">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              2. Elegibilidade H-2, Inglês e CNH
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Status do Passaporte
                </label>
                <select
                  value={passportStatus}
                  onChange={(e) =>
                    setPassportStatus(
                      e.target.value as 'valid' | 'in_progress' | 'none'
                    )
                  }
                  className="cursor-pointer w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none"
                >
                  <option value="valid">Passaporte Válido</option>
                  <option value="in_progress">Em emissão / Renovação</option>
                  <option value="none">Ainda não possuo</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Nível de Inglês
                </label>
                <select
                  value={englishLevel}
                  onChange={(e) => setEnglishLevel(e.target.value)}
                  className="cursor-pointer w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none"
                >
                  {ENGLISH_LEVELS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Vistos de Interesse
                </label>
                <div className="flex gap-2">
                  {(['H-2A', 'H-2B'] as const).map((visa) => {
                    const active = preferredVisas.includes(visa);
                    return (
                      <button
                        key={visa}
                        type="button"
                        onClick={() => toggleVisa(visa)}
                        className={`cursor-pointer flex-1 rounded-xl border py-2.5 text-xs font-semibold transition ${
                          active
                            ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                            : 'border-slate-800 bg-slate-950 text-slate-400 hover:bg-slate-800'
                        }`}
                      >
                        {visa} {visa === 'H-2A' ? '(Agrícola)' : '(Serviços)'}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  CNH / Habilitação (Opcional)
                </label>
                <input
                  type="text"
                  value={driversLicense}
                  onChange={(e) => setDriversLicense(e.target.value)}
                  placeholder="Ex: CNH Categoria B (válida) ou Categoria D"
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* 3. Resumo Base e Notas para Cover Letter */}
          <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
            <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-white">
              <Briefcase className="h-4 w-4 text-emerald-400" />
              3. Resumo Profissional &amp; Disponibilidade
            </h2>

            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Resumo Base (quem você é e seus pontos fortes)
                </label>
                <textarea
                  rows={3}
                  value={summaryBase}
                  onChange={(e) => setSummaryBase(e.target.value)}
                  placeholder="Ex: Profissional dedicado com experiência prática em operação de equipamentos, manutenção geral e trabalho em equipe sob ritmo intenso..."
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 p-3.5 text-sm text-slate-100 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Notas Extras para a Cover Letter (disponibilidade, resistência
                  física, motivação)
                </label>
                <textarea
                  rows={3}
                  value={coverLetterNotes}
                  onChange={(e) => setCoverLetterNotes(e.target.value)}
                  placeholder="Ex: Disponibilidade imediata para toda a temporada, acostumado com trabalho ao ar livre e turnos longos, foco em pontualidade e segurança."
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 p-3.5 text-sm text-slate-100 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* 4. Experiência Profissional */}
          <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
                <Briefcase className="h-4 w-4 text-emerald-400" />
                4. Experiência Profissional
              </h2>
              <button
                type="button"
                onClick={() =>
                  setWorkExperience((prev) => [...prev, { ...EMPTY_EXPERIENCE }])
                }
                className="cursor-pointer inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-emerald-400 transition hover:bg-slate-800"
              >
                <Plus className="h-3.5 w-3.5" />
                Adicionar
              </button>
            </div>

            <div className="space-y-4">
              {workExperience.map((exp, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-800 bg-slate-950/70 p-4"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-400">
                      Experiência #{idx + 1}
                    </span>
                    {workExperience.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeExperience(idx)}
                        className="cursor-pointer inline-flex items-center gap-1 text-xs text-rose-400 hover:underline"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remover
                      </button>
                    )}
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <input
                      type="text"
                      value={exp.role}
                      onChange={(e) =>
                        updateExperience(idx, 'role', e.target.value)
                      }
                      placeholder="Cargo (Ex: Auxiliar Agrícola / Operador)"
                      className="w-full rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={exp.company}
                      onChange={(e) =>
                        updateExperience(idx, 'company', e.target.value)
                      }
                      placeholder="Empresa / Fazenda"
                      className="w-full rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={exp.location}
                      onChange={(e) =>
                        updateExperience(idx, 'location', e.target.value)
                      }
                      placeholder="Cidade, Estado (Ex: Poços de Caldas, MG)"
                      className="w-full rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={exp.start_date}
                        onChange={(e) =>
                          updateExperience(idx, 'start_date', e.target.value)
                        }
                        placeholder="Início (01/2023)"
                        className="w-full rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
                      />
                      <input
                        type="text"
                        value={exp.end_date}
                        onChange={(e) =>
                          updateExperience(idx, 'end_date', e.target.value)
                        }
                        placeholder="Fim (Atual)"
                        className="w-full rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="mt-3">
                    <label className="mb-1 block text-[11px] text-slate-400">
                      Principais atividades (uma por linha)
                    </label>
                    <textarea
                      rows={3}
                      value={exp.highlights.join('\n')}
                      onChange={(e) =>
                        updateExperience(
                          idx,
                          'highlights',
                          e.target.value.split('\n')
                        )
                      }
                      placeholder={
                        'Operação de roçadeiras e manutenção de áreas verdes\nCarga e descarga de insumos e organização de estoque'
                      }
                      className="w-full rounded-xl border border-slate-800 bg-slate-900 p-3 text-xs text-slate-100 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 5. Habilidades e Certificações */}
          <section className="grid gap-6 sm:grid-cols-2">
            {/* Skills */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
              <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
                <Wrench className="h-4 w-4 text-emerald-400" />
                5. Habilidades Práticas
              </h2>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={skillInput}
                  onChange={(e) => setSkillInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddTag(skillInput, skills, setSkills, setSkillInput);
                    }
                  }}
                  placeholder="Ex: Trator, Paisagismo, Limpeza"
                  className="flex-1 rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() =>
                    handleAddTag(skillInput, skills, setSkills, setSkillInput)
                  }
                  className="cursor-pointer rounded-xl bg-slate-800 px-3 py-2 text-xs font-semibold text-white transition hover:bg-slate-700"
                >
                  Add
                </button>
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {skills.map((skill) => (
                  <span
                    key={skill}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-300"
                  >
                    {skill}
                    <button
                      type="button"
                      onClick={() =>
                        setSkills((prev) => prev.filter((s) => s !== skill))
                      }
                      className="cursor-pointer text-emerald-200 hover:text-white"
                      aria-label={`Remover ${skill}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>

            {/* Certificações */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
              <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
                <Award className="h-4 w-4 text-emerald-400" />
                6. Certificações / Cursos
              </h2>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={certInput}
                  onChange={(e) => setCertInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddTag(
                        certInput,
                        certifications,
                        setCertifications,
                        setCertInput
                      );
                    }
                  }}
                  placeholder="Ex: Empilhadeira, NR-35, Primeiros Socorros"
                  className="flex-1 rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() =>
                    handleAddTag(
                      certInput,
                      certifications,
                      setCertifications,
                      setCertInput
                    )
                  }
                  className="cursor-pointer rounded-xl bg-slate-800 px-3 py-2 text-xs font-semibold text-white transition hover:bg-slate-700"
                >
                  Add
                </button>
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {certifications.map((cert) => (
                  <span
                    key={cert}
                    className="inline-flex items-center gap-1 rounded-lg bg-sky-500/15 px-2.5 py-1 text-xs font-medium text-sky-300"
                  >
                    {cert}
                    <button
                      type="button"
                      onClick={() =>
                        setCertifications((prev) =>
                          prev.filter((c) => c !== cert)
                        )
                      }
                      className="cursor-pointer text-sky-200 hover:text-white"
                      aria-label={`Remover ${cert}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          </section>

          {/* 7. Formação Acadêmica */}
          <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
                <GraduationCap className="h-4 w-4 text-emerald-400" />
                7. Formação Acadêmica (Opcional)
              </h2>
              <button
                type="button"
                onClick={() =>
                  setEducation((prev) => [...prev, { ...EMPTY_EDUCATION }])
                }
                className="cursor-pointer inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-emerald-400 transition hover:bg-slate-800"
              >
                <Plus className="h-3.5 w-3.5" />
                Adicionar
              </button>
            </div>

            {education.length === 0 ? (
              <p className="text-xs text-slate-500">
                Nenhuma formação adicionada. Clique em &quot;Adicionar&quot; se
                quiser incluir Ensino Médio, Técnico ou Superior.
              </p>
            ) : (
              <div className="space-y-3">
                {education.map((edu, idx) => (
                  <div
                    key={idx}
                    className="grid gap-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3 sm:grid-cols-12"
                  >
                    <input
                      type="text"
                      value={edu.degree}
                      onChange={(e) =>
                        updateEducation(idx, 'degree', e.target.value)
                      }
                      placeholder="Curso / Grau"
                      className="rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none sm:col-span-5"
                    />
                    <input
                      type="text"
                      value={edu.institution}
                      onChange={(e) =>
                        updateEducation(idx, 'institution', e.target.value)
                      }
                      placeholder="Instituição"
                      className="rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none sm:col-span-4"
                    />
                    <input
                      type="text"
                      value={edu.year}
                      onChange={(e) =>
                        updateEducation(idx, 'year', e.target.value)
                      }
                      placeholder="Ano"
                      className="rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none sm:col-span-2"
                    />
                    <button
                      type="button"
                      onClick={() => removeEducation(idx)}
                      className="cursor-pointer flex items-center justify-center rounded-xl border border-slate-800 text-rose-400 transition hover:bg-rose-500/10 sm:col-span-1"
                      aria-label="Remover formação"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Botão Salvar */}
          <div className="sticky bottom-16 z-20 md:static">
            <button
              type="submit"
              disabled={saving}
              className="cursor-pointer flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-3.5 text-sm font-bold text-white shadow-xl transition hover:bg-emerald-500 disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {saving ? 'Salvando perfil...' : 'Salvar Perfil Padrão Americano'}
            </button>
          </div>
        </form>
      </main>

      {/* Navegação Mobile Inferior */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around border-t border-slate-800 bg-slate-950/95 py-2.5 backdrop-blur-md md:hidden">
        <Link
          href="/"
          className="flex flex-col items-center gap-1 text-xs font-medium text-slate-400 hover:text-white"
        >
          <Home className="h-5 w-5" />
          Início
        </Link>
        <Link
          href="/perfil"
          className="flex flex-col items-center gap-1 text-xs font-medium text-emerald-400"
        >
          <User className="h-5 w-5" />
          Perfil EUA
        </Link>
      </nav>

      {/* Modal de Logout */}
      <ConfirmModal
        open={logoutModalOpen}
        title="Sair da conta?"
        description="Você precisará fazer login novamente para acessar suas vagas e currículos salvos."
        confirmLabel="Sair agora"
        variant="danger"
        loading={loggingOut}
        onConfirm={handleSignOut}
        onClose={() => {
          if (!loggingOut) setLogoutModalOpen(false);
        }}
      />
    </div>
  );
}