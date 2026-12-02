'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import type { LucideIcon } from 'lucide-react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  Award,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  Calculator,
  CheckCircle2,
  Copy,
  DollarSign,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  Home,
  Mail,
  MapPin,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Phone,
  Save,
  Search,
  ShieldCheck,
  Settings,
  Sparkles,
  UserRound,
  X,
} from 'lucide-react';
import { createSupabaseBrowser } from '@/lib/supabase/client';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import type {
  ApplicationStatus,
  H2Job,
  UserApplication,
} from '@/types/database';

interface JobDetailClientProps {
  job: H2Job;
  initialApplication: UserApplication | null;
  initialPdfUrl: string | null;
  userId: string;
  userEmail?: string;
}

type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  badge?: string;
  disabled?: boolean;
  active?: boolean;
};

const STATUS_OPTIONS: Array<{
  value: ApplicationStatus;
  label: string;
  className: string;
}> = [
  { value: 'queued', label: 'Na fila', className: 'h2-status-queued' },
  { value: 'ready', label: 'Pronta', className: 'h2-status-ready' },
  { value: 'applied', label: 'Aplicada', className: 'h2-status-applied' },
  { value: 'responded', label: 'Com retorno', className: 'h2-status-responded' },
  { value: 'interview', label: 'Entrevista', className: 'h2-status-interview' },
  { value: 'rejected', label: 'Recusada', className: 'h2-status-rejected' },
  { value: 'ignored', label: 'Ignorar', className: 'h2-status-ignored' },
];

function formatDateBr(iso: string | null): string {
  if (!iso) return 'Não informada';
  const [year, month, day] = iso.split('-');
  if (!year || !month || !day) return iso;
  return `${day}/${month}/${year}`;
}

function formatMoney(value: number): string {
  return value.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
  });
}

function getInitials(email: string): string {
  const name = email.split('@')[0] ?? '';
  const parts = name.split(/[._-]/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase() || 'H2';
}

export function JobDetailClient({
  job,
  initialApplication,
  initialPdfUrl,
  userId,
  userEmail = '',
}: JobDetailClientProps) {
  const [application, setApplication] = useState<UserApplication | null>(initialApplication);
  const [pdfUrl, setPdfUrl] = useState<string | null>(initialPdfUrl);
  const [showPdfPreview, setShowPdfPreview] = useState(false);
  const [status, setStatus] = useState<ApplicationStatus>(initialApplication?.status ?? 'queued');
  const [notes, setNotes] = useState(initialApplication?.notes ?? '');
  const [interviewDate, setInterviewDate] = useState(
    initialApplication?.interview_date ? initialApplication.interview_date.slice(0, 16) : ''
  );
  const [usdToBrl, setUsdToBrl] = useState('5.80');
  const [confirmAiOpen, setConfirmAiOpen] = useState(false);
  const [generatingAi, setGeneratingAi] = useState(false);
  const [savingPipeline, setSavingPipeline] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const seasonEstimate = useMemo(() => {
    const rate = job.hourly_wage ?? 0;
    const hours = job.weekly_hours > 0 ? job.weekly_hours : 40;
    const brlRate = Number.parseFloat(usdToBrl.replace(',', '.')) || 5.8;

    let weeks = 0;
    if (job.start_date && job.end_date) {
      const start = new Date(`${job.start_date}T00:00:00`);
      const end = new Date(`${job.end_date}T00:00:00`);
      const diffMs = end.getTime() - start.getTime();
      if (diffMs > 0) {
        weeks = Math.max(1, Math.round(diffMs / (1000 * 60 * 60 * 24 * 7)));
      }
    }

    const weeklyUsd = rate * hours;
    const monthlyUsd = weeklyUsd * 4.33;
    const totalUsd = weeks > 0 ? weeklyUsd * weeks : 0;

    return {
      weeks,
      weeklyUsd,
      monthlyUsd,
      totalUsd,
      totalBrl: totalUsd * brlRate,
      monthlyBrl: monthlyUsd * brlRate,
    };
  }, [job.hourly_wage, job.weekly_hours, job.start_date, job.end_date, usdToBrl]);

  const mapsQuery = encodeURIComponent(
    [job.employer_name, job.address, job.city, job.state, 'USA']
      .filter(Boolean)
      .join(', ')
  );

  const navItems: NavItem[] = [
    { label: 'H2 Jobs Hub', href: '/', icon: Home },
    { label: 'Job Intelligence', href: '/#job-intelligence', icon: Search, badge: 'DOL', active: true },
    { label: 'Candidate Center', href: '/perfil', icon: UserRound },
    { label: 'Career Documents', href: '/#career-documents', icon: FileText, disabled: true },
    { label: 'Visa Intelligence', href: '/#visa-intelligence', icon: ShieldCheck, disabled: true },
    { label: 'Application Center', href: '/#application-center', icon: BriefcaseBusiness, badge: application ? '1' : undefined },
    { label: 'Configurações', href: '/configuracoes', icon: Settings },
  ];

  async function refreshSignedPdfUrl(pdfPath: string) {
    const supabase = createSupabaseBrowser();
    const { data, error } = await supabase.storage
      .from('resumes')
      .createSignedUrl(pdfPath, 3600);

    if (!error && data?.signedUrl) {
      setPdfUrl(data.signedUrl);
    }
  }

  async function handleGenerateAi() {
    setGeneratingAi(true);
    const toastId = toast.loading(
      'Gerando currículo americano (PDF) e Cover Letter com Gemini...'
    );

    try {
      const response = await fetch('/api/applications/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId: job.id }),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        application?: UserApplication;
        error?: string;
      };

      if (!response.ok || !data.application) {
        throw new Error(data.error ?? 'Erro ao gerar currículo com IA.');
      }

      setApplication(data.application);
      setStatus(data.application.status);

      if (data.application.pdf_path) {
        await refreshSignedPdfUrl(data.application.pdf_path);
      }

      toast.success('Currículo PDF e Cover Letter gerados com sucesso!', {
        id: toastId,
      });
      setConfirmAiOpen(false);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Erro inesperado.';
      toast.error(message, { id: toastId });
    } finally {
      setGeneratingAi(false);
    }
  }

  async function handleSavePipeline(nextStatus?: ApplicationStatus) {
    const targetStatus = nextStatus ?? status;
    setSavingPipeline(true);

    try {
      const supabase = createSupabaseBrowser();
      const nowIso = new Date().toISOString();

      const payload = {
        user_id: userId,
        job_id: job.id,
        status: targetStatus,
        notes: notes.trim() || null,
        interview_date: interviewDate
          ? new Date(interviewDate).toISOString()
          : null,
        applied_at:
          targetStatus === 'applied' && !application?.applied_at
            ? nowIso
            : application?.applied_at ?? null,
        updated_at: nowIso,
      };

      const { data, error } = await supabase
        .from('user_applications')
        .upsert(payload, { onConflict: 'user_id,job_id' })
        .select()
        .single();

      if (error) throw error;

      setApplication(data as UserApplication);
      setStatus(targetStatus);
      toast.success('Status e anotações salvos!');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Erro ao atualizar status.';
      toast.error(message);
    } finally {
      setSavingPipeline(false);
    }
  }

  async function handleCopyText(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copiado para a área de transferência!`);
    } catch {
      toast.error('Não foi possível copiar o texto.');
    }
  }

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
              const Icon = item.icon;
              const content = (
                <>
                  <span className="h2-sidebar-nav-main">
                    <Icon size={18} strokeWidth={1.9} />
                    <span className="h2-sidebar-nav-label">{item.label}</span>
                  </span>
                  {item.badge && <span className="h2-sidebar-badge">{item.badge}</span>}
                  {item.disabled && <span className="h2-sidebar-soon">Em breve</span>}
                </>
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
            Currículo e Cover Letter personalizados para esta oportunidade.
          </p>
          <div className="h2-sidebar-version">H2 JOBS HUB <span>·</span> WORKSPACE</div>
        </div>
      </aside>
    );
  }

  const accountInitials = getInitials(userEmail);

  return (
    <div className={`h2-app-shell ${sidebarCollapsed ? 'sidebar-is-collapsed' : ''}`}>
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
              <span className="h2-topbar-kicker">JOB INTELLIGENCE / OPPORTUNITY DETAIL</span>
              <h1>Detalhes da oportunidade</h1>
              <p>SeasonalJobs / U.S. Department of Labor · {job.case_number}</p>
            </div>
          </div>

          <div className="h2-topbar-actions">
            <Link href="/" className="h2-detail-back-link">
              <ArrowLeft size={15} />
              <span>Voltar às oportunidades</span>
            </Link>
            <div className="h2-account-identity" title={userEmail || 'Área do candidato'}>
              <span className="h2-account-avatar">{accountInitials}</span>
              <span className="h2-account-copy">
                <strong>{userEmail || 'Área do candidato'}</strong>
                <small>Candidate workspace</small>
              </span>
            </div>
          </div>
        </header>

        <main className="h2-detail-main">
          <section className="h2-detail-hero" aria-labelledby="job-title">
            <div className="h2-detail-hero-topline">
              <div className="h2-detail-identifiers">
                <span className={`h2-visa-badge ${job.visa_type === 'H-2A' ? 'visa-a' : 'visa-b'}`}>
                  {job.visa_type}
                </span>
                <span className="h2-case-number">{job.case_number}</span>
                {job.employer_h2_history_count > 1 && (
                  <span className="h2-recurring-badge">
                    <Award size={12} />
                    Empregador recorrente · {job.employer_h2_history_count} registros
                  </span>
                )}
              </div>
              {application?.match_score !== null && application?.match_score !== undefined && (
                <span className="h2-detail-match-badge">
                  <Sparkles size={13} />
                  Match registrado: {application.match_score}/100
                </span>
              )}
            </div>

            <div className="h2-detail-title-row">
              <div>
                <span className="h2-section-eyebrow"><span /> SEASONAL EMPLOYMENT · UNITED STATES</span>
                <h2 id="job-title">{job.title}</h2>
                <p className="h2-detail-employer"><Building2 size={16} /> {job.employer_name}</p>
              </div>
              <button
                type="button"
                className="h2-button-primary h2-detail-generate-button"
                disabled={generatingAi}
                onClick={() => setConfirmAiOpen(true)}
              >
                <Sparkles size={15} />
                {application?.pdf_path ? 'Regerar documentos' : 'Preparar candidatura'}
              </button>
            </div>

            <div className="h2-detail-facts-grid">
              <div className="h2-detail-fact">
                <span><MapPin size={14} /> LOCALIZAÇÃO</span>
                <strong>{[job.address, job.city, job.state].filter(Boolean).join(', ') || 'Estados Unidos'}</strong>
                <a href={`https://www.google.com/maps/search/?api=1&query=${mapsQuery}`} target="_blank" rel="noopener noreferrer">
                  Ver no mapa <ExternalLink size={11} />
                </a>
              </div>
              <div className="h2-detail-fact">
                <span><DollarSign size={14} /> REMUNERAÇÃO</span>
                <strong>{job.hourly_wage ? `${formatMoney(job.hourly_wage)}/hr` : 'A combinar'}</strong>
                <small>{job.weekly_hours} horas semanais</small>
              </div>
              <div className="h2-detail-fact">
                <span><CalendarDays size={14} /> TEMPORADA</span>
                <strong>{formatDateBr(job.start_date)} — {formatDateBr(job.end_date)}</strong>
                <small>Publicada no DOL: {formatDateBr(job.published_at)}</small>
              </div>
              <div className="h2-detail-fact">
                <span><Home size={14} /> MORADIA</span>
                <strong>{job.housing_info ?? 'Consultar anúncio'}</strong>
                <small>Confirme as condições com o empregador</small>
              </div>
            </div>

            {job.red_flags.length > 0 && (
              <div className="h2-detail-redflags">
                <div><AlertTriangle size={15} /> Pontos de atenção identificados no anúncio</div>
                <ul>
                  {job.red_flags.map((flag) => <li key={flag}>{flag}</li>)}
                </ul>
              </div>
            )}
          </section>

          <div className="h2-detail-content-grid">
            <div className="h2-detail-main-column">
              <section className="h2-detail-panel" id="career-documents">
                <div className="h2-detail-panel-heading">
                  <div>
                    <span className="h2-panel-eyebrow">CAREER DOCUMENTS · GEMINI AI</span>
                    <h2><FileText size={17} /> Currículo americano e Cover Letter</h2>
                    <p>Documentos personalizados para esta oportunidade, baseados nos dados do seu perfil.</p>
                  </div>
                  {application?.pdf_path && <span className="h2-detail-document-ready"><CheckCircle2 size={13} /> Documentos preparados</span>}
                </div>

                {!application?.cover_letter ? (
                  <div className="h2-detail-document-empty">
                    <div className="h2-detail-empty-icon"><FileCheck2 size={22} /></div>
                    <strong>Prepare seus documentos para esta vaga</strong>
                    <p>O Gemini utilizará seu perfil profissional para adaptar o currículo ATS e redigir uma Cover Letter em inglês.</p>
                    <button type="button" className="h2-button-primary" onClick={() => setConfirmAiOpen(true)}>
                      <Sparkles size={14} /> Gerar CV e Cover Letter
                    </button>
                  </div>
                ) : (
                  <div className="h2-detail-documents">
                    <div className="h2-detail-document-toolbar">
                      <span><CheckCircle2 size={14} /> Versão vinculada a esta candidatura</span>
                      <div>
                        {pdfUrl && (
                          <>
                            <button type="button" className="h2-button-secondary" onClick={() => setShowPdfPreview((value) => !value)}>
                              <FileText size={13} /> {showPdfPreview ? 'Ocultar PDF' : 'Visualizar PDF'}
                            </button>
                            <a className="h2-button-primary" href={pdfUrl} target="_blank" rel="noopener noreferrer" download={`CV-${job.case_number}.pdf`}>
                              <Download size={13} /> Baixar CV
                            </a>
                          </>
                        )}
                      </div>
                    </div>

                    {showPdfPreview && pdfUrl && (
                      <div className="h2-detail-pdf-preview">
                        <iframe src={pdfUrl} title="Pré-visualização do currículo americano" />
                      </div>
                    )}

                    {application.email_subject && (
                      <div className="h2-detail-letter-block">
                        <div className="h2-detail-letter-heading">
                          <span>EMAIL SUBJECT · ENGLISH</span>
                          <button type="button" onClick={() => handleCopyText(application.email_subject ?? '', 'Assunto')}><Copy size={12} /> Copiar</button>
                        </div>
                        <p>{application.email_subject}</p>
                      </div>
                    )}
                    <div className="h2-detail-letter-block">
                      <div className="h2-detail-letter-heading">
                        <span>COVER LETTER · ENGLISH</span>
                        <button type="button" onClick={() => handleCopyText(application.cover_letter ?? '', 'Cover Letter')}><Copy size={12} /> Copiar texto</button>
                      </div>
                      <p className="whitespace-pre-line">{application.cover_letter}</p>
                    </div>
                    <button type="button" className="h2-detail-regenerate-link" onClick={() => setConfirmAiOpen(true)}>
                      <Sparkles size={13} /> Regerar documentos para esta oportunidade
                    </button>
                  </div>
                )}
              </section>

              <section className="h2-detail-panel">
                <div className="h2-detail-panel-heading">
                  <div>
                    <span className="h2-panel-eyebrow">OFFICIAL JOB DESCRIPTION</span>
                    <h2><FileText size={17} /> Descrição da oportunidade</h2>
                    <p>Informações fornecidas no registro do SeasonalJobs / DOL.</p>
                  </div>
                  <span className="h2-detail-panel-icon"><FileText size={17} /></span>
                </div>
                <div className="h2-detail-description">
                  {job.description ? (
                    <p className="whitespace-pre-line">{job.description}</p>
                  ) : (
                    <div className="h2-detail-information-empty">O feed não forneceu uma descrição detalhada para esta oportunidade. Consulte o anúncio original do empregador.</div>
                  )}
                </div>
                {job.requirements && (
                  <div className="h2-detail-requirements">
                    <h3><ShieldCheck size={15} /> Requisitos especiais</h3>
                    <p className="whitespace-pre-line">{job.requirements}</p>
                  </div>
                )}
                {job.apply_url && (
                  <div className="h2-detail-source-link">
                    <span>Consulte também o anúncio original publicado pelo DOL.</span>
                    <a href={job.apply_url} target="_blank" rel="noopener noreferrer">Abrir anúncio oficial <ArrowUpRight size={13} /></a>
                  </div>
                )}
              </section>
            </div>

            <aside className="h2-detail-side-column">
              <section className="h2-detail-panel" id="application-center">
                <div className="h2-detail-panel-heading compact">
                  <div>
                    <span className="h2-panel-eyebrow">APPLICATION CENTER</span>
                    <h2><BriefcaseBusiness size={16} /> Controle da candidatura</h2>
                  </div>
                </div>
                <div className="h2-detail-current-status">
                  <span>STATUS ATUAL</span>
                  <strong className={STATUS_OPTIONS.find((option) => option.value === status)?.className ?? 'h2-status-queued'}>
                    {STATUS_OPTIONS.find((option) => option.value === status)?.label ?? 'Na fila'}
                  </strong>
                </div>
                <div className="h2-detail-status-options">
                  {STATUS_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      disabled={savingPipeline}
                      onClick={() => handleSavePipeline(option.value)}
                      className={status === option.value ? 'is-selected' : ''}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>

                {status === 'interview' && (
                  <label className="h2-detail-field">
                    <span>DATA E HORA DA ENTREVISTA</span>
                    <input
                      id="interview-date"
                      type="datetime-local"
                      value={interviewDate}
                      onChange={(event) => setInterviewDate(event.target.value)}
                    />
                  </label>
                )}

                <label className="h2-detail-field">
                  <span>ANOTAÇÕES DO PROCESSO</span>
                  <textarea
                    id="job-notes"
                    rows={4}
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                    placeholder="Registre contatos, respostas do recrutador, próximos passos..."
                  />
                </label>
                <button type="button" disabled={savingPipeline} onClick={() => handleSavePipeline()} className="h2-button-primary h2-detail-save-button">
                  <Save size={14} /> {savingPipeline ? 'Salvando...' : 'Salvar acompanhamento'}
                </button>
                {application?.applied_at && (
                  <p className="h2-detail-applied-date">Candidatura marcada como enviada em {formatDateBr(application.applied_at.slice(0, 10))}.</p>
                )}
              </section>

              <section className="h2-detail-panel">
                <div className="h2-detail-panel-heading compact">
                  <div>
                    <span className="h2-panel-eyebrow">SEASON ESTIMATOR</span>
                    <h2><Calculator size={16} /> Estimativa financeira</h2>
                  </div>
                </div>
                <label className="h2-detail-field h2-detail-exchange-field">
                  <span>CONVERSÃO USD / BRL (EDITÁVEL)</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={usdToBrl}
                    onChange={(event) => setUsdToBrl(event.target.value)}
                  />
                </label>
                {!job.hourly_wage ? (
                  <div className="h2-detail-information-empty">Remuneração por hora não informada no registro do DOL.</div>
                ) : (
                  <div className="h2-detail-estimate-list">
                    <div><span>Horas por semana</span><strong>{job.weekly_hours}h</strong></div>
                    <div><span>Estimativa semanal</span><strong>{formatMoney(seasonEstimate.weeklyUsd)}</strong></div>
                    <div><span>Média mensal bruta</span><strong>{formatMoney(seasonEstimate.monthlyUsd)}</strong></div>
                    <div><span>Duração estimada</span><strong>{seasonEstimate.weeks > 0 ? `${seasonEstimate.weeks} semanas` : 'Não disponível'}</strong></div>
                    <div className="h2-detail-estimate-total">
                      <span>Estimativa bruta da temporada</span>
                      <strong>{seasonEstimate.totalUsd > 0 ? formatMoney(seasonEstimate.totalUsd) : 'Não disponível'}</strong>
                      {seasonEstimate.totalUsd > 0 && <small>≈ R$ {seasonEstimate.totalBrl.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}</small>}
                    </div>
                  </div>
                )}
                <p className="h2-detail-calculator-note">Estimativa bruta, sem descontos, impostos, despesas pessoais ou garantia de horas efetivamente trabalhadas.</p>
              </section>

              <section className="h2-detail-panel">
                <div className="h2-detail-panel-heading compact">
                  <div>
                    <span className="h2-panel-eyebrow">EMPLOYER CONTACT</span>
                    <h2><MessageSquare size={16} /> Contato do empregador</h2>
                  </div>
                </div>
                <div className="h2-detail-contact-list">
                  {job.contact_email && (
                    <div className="h2-detail-contact-item">
                      <span className="h2-detail-contact-icon"><Mail size={14} /></span>
                      <span className="h2-detail-contact-copy"><small>E-MAIL</small><strong>{job.contact_email}</strong></span>
                      <button type="button" aria-label="Copiar e-mail" onClick={() => handleCopyText(job.contact_email ?? '', 'E-mail')}><Copy size={13} /></button>
                    </div>
                  )}
                  {job.contact_phone && (
                    <div className="h2-detail-contact-item">
                      <span className="h2-detail-contact-icon"><Phone size={14} /></span>
                      <span className="h2-detail-contact-copy"><small>TELEFONE</small><strong>{job.contact_phone}</strong></span>
                      <button type="button" aria-label="Copiar telefone" onClick={() => handleCopyText(job.contact_phone ?? '', 'Telefone')}><Copy size={13} /></button>
                    </div>
                  )}
                  {!job.contact_email && !job.contact_phone && (
                    <div className="h2-detail-information-empty">O feed não disponibilizou contatos diretos para esta vaga.</div>
                  )}
                  {job.apply_url && (
                    <a className="h2-detail-employer-link" href={job.apply_url} target="_blank" rel="noopener noreferrer">
                      Abrir no SeasonalJobs / DOL <ExternalLink size={13} />
                    </a>
                  )}
                </div>
              </section>

              <div className="h2-detail-disclaimer">
                <ShieldCheck size={16} />
                <p>O registro de uma oportunidade no DOL ou o histórico de certificações do empregador não garantem contratação, petição aprovada nem emissão de visto.</p>
              </div>
            </aside>
          </div>

          <footer className="h2-detail-footer">
            <Link href="/"><ArrowLeft size={13} /> Voltar à base de oportunidades</Link>
            <span>H2 JOBS HUB <b>·</b> JOB INTELLIGENCE</span>
          </footer>
        </main>
      </div>

      <ConfirmModal
        open={confirmAiOpen}
        title="Gerar Currículo Americano com IA?"
        description={`O Gemini vai adaptar seu perfil para "${job.title}" em ${job.employer_name}, gerar o PDF padrão ATS no Storage e criar a Cover Letter em inglês.`}
        confirmLabel="Gerar CV e Cover Letter"
        loading={generatingAi}
        onConfirm={handleGenerateAi}
        onClose={() => {
          if (!generatingAi) setConfirmAiOpen(false);
        }}
      />
    </div>
  );
}
