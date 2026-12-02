'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  ArrowLeft,
  Award,
  Briefcase,
  BriefcaseBusiness,
  FileText,
  GraduationCap,
  Home,
  Info,
  Loader2,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Save,
  Search,
  Settings,
  ShieldCheck,
  Trash2,
  User,
  UserRound,
  Wrench,
  X,
} from 'lucide-react';
import { createSupabaseBrowser } from '@/lib/supabase/client';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { getProfileCompletion } from '@/lib/profile/completion';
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


interface ProfileFormSnapshotValues {
  fullName: string;
  email: string;
  phone: string;
  location: string;
  passportStatus: 'valid' | 'in_progress' | 'none';
  preferredVisas: VisaType[];
  englishLevel: string;
  driversLicense: string;
  summaryBase: string;
  coverLetterNotes: string;
  workExperience: WorkExperienceItem[];
  education: EducationItem[];
  skills: string[];
  skillInput: string;
  certifications: string[];
  certInput: string;
}

function normalizeTagValues(values: string[], pendingValue = ''): string[] {
  const uniqueValues = new Map<string, string>();
  const candidates = [...values, ...pendingValue.split(',')];

  for (const candidate of candidates) {
    const value = candidate.trim();
    if (!value) continue;

    const key = value.toLocaleLowerCase();
    if (!uniqueValues.has(key)) {
      uniqueValues.set(key, value);
    }
  }

  return Array.from(uniqueValues.values());
}

function normalizeWorkExperience(
  values: WorkExperienceItem[]
): WorkExperienceItem[] {
  return values
    .map((item) => ({
      role: item.role.trim(),
      company: item.company.trim(),
      location: item.location.trim(),
      start_date: item.start_date.trim(),
      end_date: item.end_date.trim(),
      highlights: item.highlights
        .map((highlight) => highlight.trim())
        .filter(Boolean),
    }))
    .filter(
      (item) =>
        item.role ||
        item.company ||
        item.location ||
        item.start_date ||
        item.end_date ||
        item.highlights.length > 0
    );
}

function normalizeEducation(values: EducationItem[]): EducationItem[] {
  return values
    .map((item) => ({
      degree: item.degree.trim(),
      institution: item.institution.trim(),
      year: item.year.trim(),
    }))
    .filter((item) => item.degree || item.institution || item.year);
}

function createProfileSnapshot(values: ProfileFormSnapshotValues): string {
  return JSON.stringify({
    fullName: values.fullName.trim(),
    email: values.email.trim(),
    phone: values.phone.trim(),
    location: values.location.trim(),
    passportStatus: values.passportStatus,
    preferredVisas: [...values.preferredVisas].sort(),
    englishLevel: values.englishLevel.trim(),
    driversLicense: values.driversLicense.trim(),
    summaryBase: values.summaryBase.trim(),
    coverLetterNotes: values.coverLetterNotes.trim(),
    workExperience: normalizeWorkExperience(values.workExperience),
    education: normalizeEducation(values.education),
    skills: normalizeTagValues(values.skills, values.skillInput),
    certifications: normalizeTagValues(
      values.certifications,
      values.certInput
    ),
  });
}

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
  >(initialProfile?.passport_status ?? 'none');
  const [preferredVisas, setPreferredVisas] = useState<VisaType[]>(
    initialProfile?.preferred_visas ?? []
  );
  const [englishLevel, setEnglishLevel] = useState(
    initialProfile?.english_level ?? ''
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
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [hasSavedProfile, setHasSavedProfile] = useState(initialProfile !== null);
  const [savedProfileSnapshot, setSavedProfileSnapshot] = useState(() =>
    createProfileSnapshot({
      fullName: initialProfile?.full_name ?? '',
      email: initialProfile?.email ?? userEmail,
      phone: initialProfile?.phone ?? '',
      location: initialProfile?.location ?? '',
      passportStatus: initialProfile?.passport_status ?? 'none',
      preferredVisas: initialProfile?.preferred_visas ?? [],
      englishLevel: initialProfile?.english_level ?? '',
      driversLicense: initialProfile?.drivers_license ?? '',
      summaryBase: initialProfile?.summary_base ?? '',
      coverLetterNotes: initialProfile?.cover_letter_notes ?? '',
      workExperience: initialProfile?.work_experience ?? [],
      education: initialProfile?.education ?? [],
      skills: initialProfile?.skills ?? [],
      skillInput: '',
      certifications: initialProfile?.certifications ?? [],
      certInput: '',
    })
  );

  const profileCompletion = getProfileCompletion({
    full_name: fullName,
    email,
    phone,
    location,
    passport_status: passportStatus,
    preferred_visas: preferredVisas,
    english_level: englishLevel,
    summary_base: summaryBase,
    work_experience: workExperience,
    skills,
  });

  const initialProfileCompletion = getProfileCompletion(initialProfile);

  const currentProfileSnapshot = createProfileSnapshot({
    fullName,
    email,
    phone,
    location,
    passportStatus,
    preferredVisas,
    englishLevel,
    driversLicense,
    summaryBase,
    coverLetterNotes,
    workExperience,
    education,
    skills,
    skillInput,
    certifications,
    certInput,
  });
  const hasUnsavedChanges = currentProfileSnapshot !== savedProfileSnapshot;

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

      const cleanedExperience = normalizeWorkExperience(workExperience);
      const cleanedEducation = normalizeEducation(education);
      const cleanedSkills = normalizeTagValues(skills, skillInput);
      const cleanedCertifications = normalizeTagValues(
        certifications,
        certInput
      );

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
        skills: cleanedSkills,
        certifications: cleanedCertifications,
        cover_letter_notes: coverLetterNotes.trim() || null,
      };

      const { error } = await supabase
        .from('candidate_profiles')
        .upsert(payload, { onConflict: 'id' });

      if (error) throw error;

      // Sincroniza os campos auxiliares de tags com o conteúdo efetivamente salvo.
      setSkills(cleanedSkills);
      setCertifications(cleanedCertifications);
      setSkillInput('');
      setCertInput('');
      setHasSavedProfile(true);
      setSavedProfileSnapshot(
        createProfileSnapshot({
          fullName: payload.full_name,
          email: payload.email,
          phone: payload.phone,
          location: payload.location,
          passportStatus: payload.passport_status,
          preferredVisas: payload.preferred_visas,
          englishLevel: payload.english_level,
          driversLicense: payload.drivers_license ?? '',
          summaryBase: payload.summary_base ?? '',
          coverLetterNotes: payload.cover_letter_notes ?? '',
          workExperience: cleanedExperience,
          education: cleanedEducation,
          skills: cleanedSkills,
          skillInput: '',
          certifications: cleanedCertifications,
          certInput: '',
        })
      );

      const savedProfileCompletion = getProfileCompletion(payload);

      if (savedProfileCompletion.complete) {
        toast.success(
          'Perfil completo! Acesso ao dashboard liberado.',
          { id: toastId }
        );
        router.push('/');
      } else {
        toast.success(
          'Alterações salvas. Complete os requisitos restantes para liberar o dashboard.',
          { id: toastId }
        );
        router.refresh();
      }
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

  const navItems = [
    { label: 'H2 Jobs Hub', href: '/', Icon: Home },
    { label: 'Job Intelligence', href: '/', Icon: Search },
    { label: 'Candidate Center', href: '/perfil', Icon: UserRound, active: true },
    { label: 'Career Documents', href: '#career-documents', Icon: FileText, disabled: true },
    { label: 'Visa Intelligence', href: '#visa-intelligence', Icon: ShieldCheck, disabled: true },
    { label: 'Application Center', href: '#application-center', Icon: BriefcaseBusiness, disabled: true },
    { label: 'Configurações', href: '/configuracoes', Icon: Settings },
  ];

  function renderSidebar(isMobile = false) {
    const collapsed = !isMobile && sidebarCollapsed;

    return (
      <aside
        className={`h2-sidebar ${collapsed ? 'is-collapsed' : ''} ${
          isMobile ? 'is-mobile-drawer' : 'is-desktop-sidebar'
        } ${isMobile && mobileMenuOpen ? 'is-mobile-open' : ''}`}
        aria-label="Navegação principal"
      >
        <div className="h2-sidebar-top">
          <div className="h2-sidebar-brand-row">
            <Link
              href="/"
              className="h2-sidebar-brand"
              aria-label="H2 Jobs Hub - início"
              onClick={() => setMobileMenuOpen(false)}
            >
              <span className="h2-sidebar-brand-mark">
                <BriefcaseBusiness size={19} strokeWidth={2.1} />
              </span>
              <span className="h2-sidebar-brand-copy">
                <strong>H2 Jobs Hub</strong>
                <small>DOL H-2A &amp; H-2B</small>
              </span>
            </Link>

            {isMobile ? (
              <button
                type="button"
                className="h2-sidebar-close"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Fechar menu"
              >
                <X size={19} />
              </button>
            ) : (
              <button
                type="button"
                className="h2-sidebar-collapse"
                onClick={() => setSidebarCollapsed((value) => !value)}
                aria-label={collapsed ? 'Expandir menu lateral' : 'Recolher menu lateral'}
                title={collapsed ? 'Expandir menu' : 'Recolher menu'}
              >
                {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
              </button>
            )}
          </div>

          <div className="h2-sidebar-section-label">WORKSPACE</div>
          <nav className="h2-sidebar-nav">
            {navItems.map((item) => {
              const Icon = item.Icon;
              const content = (
                <span className="h2-sidebar-nav-main">
                  <Icon size={18} strokeWidth={1.9} />
                  <span className="h2-sidebar-nav-label">{item.label}</span>
                </span>
              );

              if (item.disabled) {
                return (
                  <div
                    key={item.label}
                    className="h2-sidebar-nav-item is-disabled"
                    aria-disabled="true"
                    title={collapsed ? `${item.label} — em breve` : undefined}
                  >
                    {content}
                    <span className="h2-sidebar-soon">Em breve</span>
                  </div>
                );
              }

              return (
                <Link
                  key={item.label}
                  href={item.href}
                  className={`h2-sidebar-nav-item ${item.active ? 'is-active' : ''}`}
                  onClick={() => setMobileMenuOpen(false)}
                  title={collapsed ? item.label : undefined}
                >
                  {content}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="h2-sidebar-bottom">
          <div className="h2-ai-status">
            <span className="h2-ai-status-dot" />
            <span className="h2-ai-status-label">GEMINI AI ENGINE</span>
          </div>
          <p className="h2-sidebar-ai-copy">
            Seu perfil profissional alimenta a análise de oportunidades e a preparação de documentos.
          </p>
          <div className="h2-sidebar-version">H2 JOBS HUB <span>·</span> CANDIDATE CENTER</div>
        </div>
      </aside>
    );
  }

  const accountInitials = fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase() || 'H2';

  return (
    <div className={`h2-app-shell h2-theme-light ${sidebarCollapsed ? 'sidebar-is-collapsed' : ''}`}>
      {renderSidebar(false)}

      {mobileMenuOpen && (
        <button
          type="button"
          className="h2-mobile-backdrop"
          aria-label="Fechar menu de navegação"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}
      {renderSidebar(true)}

      <div className="h2-workspace">
        <header className="h2-topbar">
          <div className="h2-topbar-left">
            <button
              type="button"
              className="h2-mobile-menu-button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menu de navegação"
            >
              <Menu size={21} />
            </button>
            <div className="h2-topbar-heading">
              <span className="h2-topbar-kicker">CANDIDATE CENTER / PROFILE</span>
              <h1>Meu perfil profissional</h1>
              <p>Dados do candidato para currículos ATS e candidaturas H-2A / H-2B</p>
            </div>
          </div>

          <div className="h2-topbar-actions">
            {initialProfileCompletion.complete ? (
              <Link href="/" className="h2-detail-back-link h2-profile-return">
                <ArrowLeft size={15} /> Voltar ao painel
              </Link>
            ) : (
              <span className="h2-profile-required-pill">Cadastro obrigatório</span>
            )}
            <div className="h2-account-identity" title={userEmail}>
              <span className="h2-account-avatar">{accountInitials}</span>
              <span className="h2-account-copy">
                <strong>{userEmail}</strong>
                <small>Área do candidato</small>
              </span>
            </div>
            <button type="button" className="h2-profile-logout" onClick={() => setLogoutModalOpen(true)}>
              <LogOut size={15} /> Sair
            </button>
          </div>
        </header>

      <main className="h2-profile-main">
        <div className="h2-profile-intro">
          <span className="h2-profile-eyebrow">CANDIDATE CENTER</span>
          <h2>
            Meu Perfil (Currículo Padrão EUA)
          </h2>
          <p>
            Preencha em português ou inglês. O Gemini traduz e adapta tudo para
            o formato americano ATS de 1 página em cada vaga.
          </p>
        </div>

        {/* Progresso e requisitos obrigatórios do perfil */}
        <section className="h2-profile-progress">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3>
                {profileCompletion.complete
                  ? 'Perfil profissional completo'
                  : 'Complete seu perfil profissional'}
              </h3>
              <p className="h2-profile-progress-count">
                {profileCompletion.completedCount} de {profileCompletion.totalCount} requisitos concluídos
              </p>
            </div>
            <span className="h2-profile-progress-percent">
              {profileCompletion.percent}%
            </span>
          </div>

          <div className="h2-profile-progress-track">
            <div
              className="h2-profile-progress-fill"
              style={{ width: `${profileCompletion.percent}%` }}
            />
          </div>

          {profileCompletion.missing.length > 0 ? (
            <div className="mt-4">
              <p className="mb-2 text-xs font-semibold text-slate-700">
                Para liberar o dashboard:
              </p>
              <ul className="space-y-2">
                {profileCompletion.missing.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2 text-xs text-slate-600"
                  >
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#B22234]" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="h2-profile-completion-success">
              Todos os requisitos obrigatórios foram preenchidos. Salve seu perfil para liberar o dashboard.
            </p>
          )}
        </section>

        {/* Aviso Padrão Americano */}
        <div className="h2-profile-notice">
          <span className="h2-profile-notice-icon"><Info size={19} /></span>
          <p>
            <strong>Regra ATS dos EUA:</strong> nunca inclua foto, idade, data
            de nascimento, CPF ou estado civil. Nosso gerador de PDF já segue o
            padrão americano focado em experiência prática, disponibilidade e
            habilidades.
          </p>
        </div>

        <form onSubmit={handleSave} className="h2-profile-form">
          {/* 1. Dados Pessoais e Contato */}
          <section className="h2-profile-section rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
            <h2 className="h2-profile-section-title mb-4 flex items-center gap-2 text-sm font-semibold text-white">
              <User className="h-4 w-4 text-[#163A70]" />
              1. Dados de Contato
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="h2-profile-label mb-1.5 block text-xs font-medium text-slate-300">
                  Nome Completo *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ex: João Silva"
                  className="h2-profile-field w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:border-[#163A70] focus:outline-none"
                />
              </div>

              <div>
                <label className="h2-profile-label mb-1.5 block text-xs font-medium text-slate-300">
                  E-mail Profissional *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="seu.nome@email.com"
                  className="h2-profile-field w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:border-[#163A70] focus:outline-none"
                />
              </div>

              <div>
                <label className="h2-profile-label mb-1.5 block text-xs font-medium text-slate-300">
                  Telefone / WhatsApp (com +55) *
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+55 35 99999-9999"
                  className="h2-profile-field w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:border-[#163A70] focus:outline-none"
                />
              </div>

              <div>
                <label className="h2-profile-label mb-1.5 block text-xs font-medium text-slate-300">
                  Cidade / Estado / País *
                </label>
                <input
                  type="text"
                  required
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Poços de Caldas, MG, Brazil"
                  className="h2-profile-field w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:border-[#163A70] focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* 2. Elegibilidade H-2, Idioma e CNH */}
          <section className="h2-profile-section rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
            <h2 className="h2-profile-section-title mb-4 flex items-center gap-2 text-sm font-semibold text-white">
              <ShieldCheck className="h-4 w-4 text-[#163A70]" />
              2. Elegibilidade H-2, Inglês e CNH
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="h2-profile-label mb-1.5 block text-xs font-medium text-slate-300">
                  Status do Passaporte
                </label>
                <select
                  value={passportStatus}
                  onChange={(e) =>
                    setPassportStatus(
                      e.target.value as 'valid' | 'in_progress' | 'none'
                    )
                  }
                  className="h2-profile-field cursor-pointer w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 focus:border-[#163A70] focus:outline-none"
                >
                  <option value="valid">Passaporte Válido</option>
                  <option value="in_progress">Em emissão / Renovação</option>
                  <option value="none">Ainda não possuo</option>
                </select>
              </div>

              <div>
                <label className="h2-profile-label mb-1.5 block text-xs font-medium text-slate-300">
                  Nível de Inglês
                </label>
                <select
                  value={englishLevel}
                  onChange={(e) => setEnglishLevel(e.target.value)}
                  className="h2-profile-field cursor-pointer w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 focus:border-[#163A70] focus:outline-none"
                >
                  <option value="">Selecione seu nível</option>
                  {ENGLISH_LEVELS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="h2-profile-label mb-1.5 block text-xs font-medium text-slate-300">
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
                            ? 'border-[#163A70] bg-[#eaf0fb] text-[#163A70]'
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
                <label className="h2-profile-label mb-1.5 block text-xs font-medium text-slate-300">
                  CNH / Habilitação (Opcional)
                </label>
                <input
                  type="text"
                  value={driversLicense}
                  onChange={(e) => setDriversLicense(e.target.value)}
                  placeholder="Ex: CNH Categoria B (válida) ou Categoria D"
                  className="h2-profile-field w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:border-[#163A70] focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* 3. Resumo Base e Notas para Cover Letter */}
          <section className="h2-profile-section rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
            <h2 className="h2-profile-section-title mb-4 flex items-center gap-2 text-sm font-semibold text-white">
              <Briefcase className="h-4 w-4 text-[#163A70]" />
              3. Resumo Profissional &amp; Disponibilidade
            </h2>

            <div className="space-y-4">
              <div>
                <label className="h2-profile-label mb-1.5 block text-xs font-medium text-slate-300">
                  Resumo Base (quem você é e seus pontos fortes)
                </label>
                <textarea
                  rows={3}
                  value={summaryBase}
                  onChange={(e) => setSummaryBase(e.target.value)}
                  placeholder="Ex: Profissional dedicado com experiência prática em operação de equipamentos, manutenção geral e trabalho em equipe sob ritmo intenso..."
                  className="h2-profile-field w-full rounded-xl border border-slate-800 bg-slate-950 p-3.5 text-sm text-slate-100 placeholder:text-slate-600 focus:border-[#163A70] focus:outline-none"
                />
              </div>

              <div>
                <label className="h2-profile-label mb-1.5 block text-xs font-medium text-slate-300">
                  Notas Extras para a Cover Letter (disponibilidade, resistência
                  física, motivação)
                </label>
                <textarea
                  rows={3}
                  value={coverLetterNotes}
                  onChange={(e) => setCoverLetterNotes(e.target.value)}
                  placeholder="Ex: Disponibilidade imediata para toda a temporada, acostumado com trabalho ao ar livre e turnos longos, foco em pontualidade e segurança."
                  className="h2-profile-field w-full rounded-xl border border-slate-800 bg-slate-950 p-3.5 text-sm text-slate-100 placeholder:text-slate-600 focus:border-[#163A70] focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* 4. Experiência Profissional */}
          <section className="h2-profile-section rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="h2-profile-section-title flex items-center gap-2 text-sm font-semibold text-white">
                <Briefcase className="h-4 w-4 text-[#163A70]" />
                4. Experiência Profissional
              </h2>
              <button
                type="button"
                onClick={() =>
                  setWorkExperience((prev) => [...prev, { ...EMPTY_EXPERIENCE }])
                }
                className="cursor-pointer inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-[#163A70] transition hover:bg-slate-800"
              >
                <Plus className="h-3.5 w-3.5" />
                Adicionar
              </button>
            </div>

            <div className="space-y-4">
              {workExperience.map((exp, idx) => (
                <div
                  key={idx}
                  className="h2-profile-field rounded-xl border border-slate-800 bg-slate-950/70 p-4"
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
                      className="h2-profile-field w-full rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:border-[#163A70] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={exp.company}
                      onChange={(e) =>
                        updateExperience(idx, 'company', e.target.value)
                      }
                      placeholder="Empresa / Fazenda"
                      className="h2-profile-field w-full rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:border-[#163A70] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={exp.location}
                      onChange={(e) =>
                        updateExperience(idx, 'location', e.target.value)
                      }
                      placeholder="Cidade, Estado (Ex: Poços de Caldas, MG)"
                      className="h2-profile-field w-full rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:border-[#163A70] focus:outline-none"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={exp.start_date}
                        onChange={(e) =>
                          updateExperience(idx, 'start_date', e.target.value)
                        }
                        placeholder="Início (01/2023)"
                        className="h2-profile-field w-full rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:border-[#163A70] focus:outline-none"
                      />
                      <input
                        type="text"
                        value={exp.end_date}
                        onChange={(e) =>
                          updateExperience(idx, 'end_date', e.target.value)
                        }
                        placeholder="Fim (Atual)"
                        className="h2-profile-field w-full rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:border-[#163A70] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="mt-3">
                    <label className="h2-profile-label mb-1 block text-[11px] text-slate-400">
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
                      className="h2-profile-field w-full rounded-xl border border-slate-800 bg-slate-900 p-3 text-xs text-slate-100 placeholder:text-slate-600 focus:border-[#163A70] focus:outline-none"
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 5. Habilidades e Certificações */}
          <section className="grid gap-6 sm:grid-cols-2">
            {/* Skills */}
            <div className="h2-profile-section rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
              <h2 className="h2-profile-section-title mb-3 flex items-center gap-2 text-sm font-semibold text-white">
                <Wrench className="h-4 w-4 text-[#163A70]" />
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
                  className="h2-profile-field min-w-0 flex-1 rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:border-[#163A70] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() =>
                    handleAddTag(skillInput, skills, setSkills, setSkillInput)
                  }
                  className="h2-profile-add-button cursor-pointer rounded-lg px-3 py-2 text-sm font-semibold transition"
                >
                  Add
                </button>
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {skills.map((skill) => (
                  <span
                    key={skill}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#eaf0fb] px-2.5 py-1 text-xs font-medium text-[#163A70]"
                  >
                    {skill}
                    <button
                      type="button"
                      onClick={() =>
                        setSkills((prev) => prev.filter((s) => s !== skill))
                      }
                      className="cursor-pointer text-[#163A70] hover:text-white"
                      aria-label={`Remover ${skill}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>

            {/* Certificações */}
            <div className="h2-profile-section rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
              <h2 className="h2-profile-section-title mb-3 flex items-center gap-2 text-sm font-semibold text-white">
                <Award className="h-4 w-4 text-[#163A70]" />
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
                  className="h2-profile-field min-w-0 flex-1 rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:border-[#163A70] focus:outline-none"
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
                  className="h2-profile-add-button cursor-pointer rounded-lg px-3 py-2 text-sm font-semibold transition"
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
          <section className="h2-profile-section rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="h2-profile-section-title flex items-center gap-2 text-sm font-semibold text-white">
                <GraduationCap className="h-4 w-4 text-[#163A70]" />
                7. Formação Acadêmica (Opcional)
              </h2>
              <button
                type="button"
                onClick={() =>
                  setEducation((prev) => [...prev, { ...EMPTY_EDUCATION }])
                }
                className="cursor-pointer inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-[#163A70] transition hover:bg-slate-800"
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
                      className="h2-profile-field rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-[#163A70] focus:outline-none sm:col-span-5"
                    />
                    <input
                      type="text"
                      value={edu.institution}
                      onChange={(e) =>
                        updateEducation(idx, 'institution', e.target.value)
                      }
                      placeholder="Instituição"
                      className="h2-profile-field rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-[#163A70] focus:outline-none sm:col-span-4"
                    />
                    <input
                      type="text"
                      value={edu.year}
                      onChange={(e) =>
                        updateEducation(idx, 'year', e.target.value)
                      }
                      placeholder="Ano"
                      className="h2-profile-field rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-[#163A70] focus:outline-none sm:col-span-2"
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
              disabled={saving || !hasUnsavedChanges}
              className="h2-profile-save-button cursor-pointer flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-bold shadow-sm transition"
              aria-live="polite"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {saving
                ? 'Salvando alterações...'
                : hasUnsavedChanges
                  ? hasSavedProfile
                    ? 'Salvar alterações'
                    : 'Salvar perfil'
                  : hasSavedProfile
                    ? 'Perfil salvo'
                    : 'Preencha os campos para salvar'}
            </button>
          </div>
        </form>
      </main>

        <footer className="h2-dashboard-footer">
          <span>H2 JOBS HUB <b>·</b> CANDIDATE CENTER</span>
          <span>Perfil profissional utilizado para preparar documentos e candidaturas.</span>
        </footer>
      </div>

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
