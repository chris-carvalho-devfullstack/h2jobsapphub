'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  AlertTriangle,
  Award,
  BriefcaseBusiness,
  CalendarDays,
  Check,
  CheckCircle2,
  DollarSign,
  FileCheck2,
  FileText,
  Home,
  Menu,
  MessageSquare,
  Search,
  Send,
  ShieldCheck,
  Settings,
  Sparkles,
  UserRound,
  Video,
  X,
  MapPin,
  RefreshCw,
  ArrowUpRight,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import type { LucideIcon } from 'lucide-react';
import type {
  ApplicationStatus,
  H2Job,
  UserApplication,
  VisaType,
} from '@/types/database';

interface DashboardClientProps {
  initialJobs: H2Job[];
  initialApplications: UserApplication[];
  userEmail: string;
}

type VisaFilter = 'ALL' | VisaType;
type StatusFilter = 'ALL' | 'new' | ApplicationStatus;

type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  badge?: string;
  disabled?: boolean;
};

const STATUS_LABELS: Record<
  ApplicationStatus,
  { label: string; className: string }
> = {
  queued: { label: 'Na fila', className: 'h2-status-queued' },
  ready: { label: 'Pronta para aplicar', className: 'h2-status-ready' },
  applied: { label: 'Aplicada', className: 'h2-status-applied' },
  responded: { label: 'Com retorno', className: 'h2-status-responded' },
  interview: { label: 'Entrevista', className: 'h2-status-interview' },
  ignored: { label: 'Ignorada', className: 'h2-status-ignored' },
  rejected: { label: 'Recusada', className: 'h2-status-rejected' },
};

function formatDateBr(iso: string | null): string {
  if (!iso) return 'Não informada';
  const [year, month, day] = iso.split('-');
  if (!year || !month || !day) return iso;
  return `${day}/${month}/${year}`;
}

function formatWage(wage: number | null): string {
  if (wage === null || !Number.isFinite(wage)) return 'A combinar';
  return `$${wage.toFixed(2)}/hr`;
}

function getLocation(job: H2Job): string {
  return [job.city, job.state].filter(Boolean).join(', ') || 'Localização não informada';
}

function getInitials(email: string): string {
  const name = email.split('@')[0] ?? '';
  const parts = name.split(/[._-]/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase() || 'H2';
}

function getDateRange(job: H2Job): string {
  if (!job.start_date && !job.end_date) return 'Temporada não informada';
  return `${formatDateBr(job.start_date)} — ${formatDateBr(job.end_date)}`;
}

export function DashboardClient({
  initialJobs,
  initialApplications,
  userEmail,
}: DashboardClientProps) {
  const [appsByJobId, setAppsByJobId] = useState<Record<string, UserApplication>>(
    () => {
      const map: Record<string, UserApplication> = {};
      for (const app of initialApplications) {
        map[app.job_id] = app;
      }
      return map;
    }
  );

  const [visaFilter, setVisaFilter] = useState<VisaFilter>('ALL');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [search, setSearch] = useState('');
  const [selectedJob, setSelectedJob] = useState<H2Job | null>(initialJobs[0] ?? null);
  const [selectedJobForAi, setSelectedJobForAi] = useState<H2Job | null>(null);
  const [generatingJobId, setGeneratingJobId] = useState<string | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const kpis = useMemo(() => {
    let novas = 0;
    let prontas = 0;
    let aplicadas = 0;
    let retorno = 0;
    let entrevistas = 0;

    for (const job of initialJobs) {
      const app = appsByJobId[job.id];
      if (!app || app.status === 'queued') {
        novas += 1;
      } else if (app.status === 'ready') {
        prontas += 1;
      } else if (app.status === 'applied') {
        aplicadas += 1;
      } else if (app.status === 'responded') {
        retorno += 1;
      } else if (app.status === 'interview') {
        entrevistas += 1;
      }
    }

    return { novas, prontas, aplicadas, retorno, entrevistas };
  }, [initialJobs, appsByJobId]);

  const applicationSummary = useMemo(() => {
    const applications = Object.values(appsByJobId);
    const total = applications.length;
    const prepared = applications.filter((app) => app.status === 'ready').length;
    const sent = applications.filter((app) => app.status === 'applied').length;
    const interviews = applications.filter((app) => app.status === 'interview').length;
    const inProgress = applications.filter(
      (app) => app.status === 'queued' || app.status === 'responded'
    ).length;
    return { total, prepared, sent, interviews, inProgress };
  }, [appsByJobId]);

  const visaCounts = useMemo(
    () => ({
      h2a: initialJobs.filter((job) => job.visa_type === 'H-2A').length,
      h2b: initialJobs.filter((job) => job.visa_type === 'H-2B').length,
    }),
    [initialJobs]
  );

  const employerCount = useMemo(
    () => new Set(initialJobs.map((job) => job.employer_name.trim().toLowerCase()).filter(Boolean)).size,
    [initialJobs]
  );

  const filteredJobs = useMemo(() => {
    const term = search.trim().toLowerCase();

    return initialJobs.filter((job) => {
      if (visaFilter !== 'ALL' && job.visa_type !== visaFilter) return false;

      const app = appsByJobId[job.id];
      if (statusFilter === 'new') {
        if (app && app.status !== 'queued') return false;
      } else if (statusFilter !== 'ALL') {
        if (!app || app.status !== statusFilter) return false;
      } else if (app?.status === 'ignored') {
        return false;
      }

      if (term) {
        const haystack = [
          job.title,
          job.employer_name,
          job.city ?? '',
          job.state ?? '',
          job.case_number,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(term)) return false;
      }

      return true;
    });
  }, [initialJobs, appsByJobId, visaFilter, statusFilter, search]);

  async function handleConfirmGenerateCv() {
    if (!selectedJobForAi) return;

    const job = selectedJobForAi;
    setGeneratingJobId(job.id);
    const toastId = toast.loading(
      `Gerando CV americano e Cover Letter para ${job.employer_name}...`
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
        throw new Error(data.error ?? 'Falha ao gerar currículo com IA.');
      }

      setAppsByJobId((prev) => ({
        ...prev,
        [job.id]: data.application as UserApplication,
      }));

      toast.success('CV PDF e Cover Letter prontos para revisão!', {
        id: toastId,
      });
      setSelectedJobForAi(null);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Erro inesperado.';
      toast.error(message, { id: toastId });
    } finally {
      setGeneratingJobId(null);
    }
  }

  function selectJob(job: H2Job) {
    setSelectedJob(job);
    if (typeof window !== 'undefined' && window.innerWidth < 1100) {
      document.getElementById('h2-selected-opportunity')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }
  }

  const navItems: NavItem[] = [
    { label: 'H2 Jobs Hub', href: '#overview', icon: Home },
    {
      label: 'Job Intelligence',
      href: '#job-intelligence',
      icon: Search,
      badge: initialJobs.length.toLocaleString('pt-BR'),
    },
    { label: 'Candidate Center', href: '/perfil', icon: UserRound },
    { label: 'Career Documents', href: '#career-documents', icon: FileText, disabled: true },
    { label: 'Visa Intelligence', href: '#visa-intelligence', icon: ShieldCheck, disabled: true },
    {
      label: 'Application Center',
      href: '#application-center',
      icon: BriefcaseBusiness,
      badge: applicationSummary.total > 0 ? String(applicationSummary.total) : undefined,
    },
    { label: 'Configurações', href: '/configuracoes', icon: Settings },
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
                  className={`h2-sidebar-nav-item ${item.label === 'H2 Jobs Hub' ? 'is-active' : ''}`}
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
            Geração de currículos e Cover Letters ativa. Os módulos de triagem e validação serão habilitados nas próximas etapas.
          </p>
          <div className="h2-sidebar-version">H2 JOBS HUB <span>·</span> WORKSPACE</div>
        </div>
      </aside>
    );
  }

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
              <span className="h2-topbar-kicker">SEASONAL WORKFORCE INTELLIGENCE</span>
              <h1>Painel Central de Oportunidades H-2</h1>
              <p>Oportunidades oficiais H-2A e H-2B · Fonte: SeasonalJobs / U.S. Department of Labor</p>
            </div>
          </div>

          <div className="h2-topbar-actions">
            <button
              type="button"
              className="h2-sync-button"
              disabled
              title="A busca manual será conectada ao serviço de sincronização na próxima etapa."
            >
              <RefreshCw size={15} />
              <span>Buscar vagas atuais</span>
              <span className="h2-button-soon">Em breve</span>
            </button>
            <div className="h2-account-identity" title={userEmail}>
              <span className="h2-account-avatar">{getInitials(userEmail)}</span>
              <span className="h2-account-copy">
                <strong>{userEmail}</strong>
                <small>Área do candidato</small>
              </span>
            </div>
          </div>
        </header>

        <main className="h2-dashboard-main" id="overview">
          <section className="h2-profile-ready-banner" aria-label="Status do perfil do candidato">
          <div className="h2-profile-ready-icon"><ShieldCheck size={20} /></div>
          <div className="h2-profile-ready-copy">
            <div className="h2-profile-ready-title-row">
              <h2>Candidate Center · Seu perfil profissional</h2>
              <span><CheckCircle2 size={12} /> Dados do candidato</span>
            </div>
            <p>Revise suas experiências, competências, idiomas e preferências de trabalho. Essas informações são a base para preparar candidaturas e documentos consistentes.</p>
          </div>
          <Link href="/perfil" className="h2-profile-review-link">Revisar perfil <ArrowUpRight size={14} /></Link>
        </section>

        <section className="h2-workbench-grid" aria-label="Resumo de oportunidades e candidaturas">
          <article className="h2-panel h2-source-panel">
            <div className="h2-panel-heading">
              <div>
                <span className="h2-panel-eyebrow">OFFICIAL OPPORTUNITY DATABASE</span>
                <h2>Base de oportunidades · SeasonalJobs / DOL</h2>
              </div>
              <span className="h2-panel-icon"><ShieldCheck size={18} /></span>
            </div>
            <div className="h2-pipeline-grid h2-base-metrics">
              <div><span>Vagas cadastradas</span><strong>{initialJobs.length.toLocaleString('pt-BR')}</strong></div>
              <div><span>Oportunidades H-2A</span><strong>{visaCounts.h2a.toLocaleString('pt-BR')}</strong></div>
              <div><span>Oportunidades H-2B</span><strong>{visaCounts.h2b.toLocaleString('pt-BR')}</strong></div>
              <div><span>Empregadores</span><strong>{employerCount.toLocaleString('pt-BR')}</strong></div>
            </div>
            <div className="h2-panel-footnote">
              <FileText size={14} />
              <span>Dados armazenados na plataforma a partir dos registros disponíveis do U.S. Department of Labor. Consulte cada anúncio para confirmar as condições da oportunidade.</span>
            </div>
          </article>

          <article className="h2-panel h2-pipeline-panel">
            <div className="h2-panel-heading">
              <div>
                <span className="h2-panel-eyebrow">APPLICATION CENTER</span>
                <h2>Resumo das candidaturas</h2>
              </div>
              <span className="h2-panel-icon"><BriefcaseBusiness size={18} /></span>
            </div>
            <div className="h2-pipeline-grid">
              <div><span>Documentos prontos</span><strong>{applicationSummary.prepared}</strong></div>
              <div><span>Acompanhar</span><strong>{applicationSummary.inProgress}</strong></div>
              <div><span>Enviadas</span><strong>{applicationSummary.sent}</strong></div>
              <div><span>Entrevistas</span><strong>{applicationSummary.interviews}</strong></div>
            </div>
            <div className="h2-panel-footnote">
              <FileText size={14} />
              <span>{applicationSummary.total} processos registrados. Documentos gerados ficam vinculados às respectivas candidaturas.</span>
            </div>
          </article>
        </section>

        <section className="h2-job-intelligence" id="job-intelligence">
            <div className="h2-section-heading-row">
              <div>
                <span className="h2-panel-eyebrow">JOB INTELLIGENCE</span>
                <h2>Oportunidades disponíveis</h2>
                <p>Pesquise por função, empregador ou localização e selecione uma vaga para consultar os detalhes.</p>
              </div>
              <span className="h2-results-count">{filteredJobs.length} <small>de {initialJobs.length} vagas</small></span>
            </div>

            <div className="h2-search-toolbar">
              <label className="h2-search-field">
                <Search size={18} />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cargo, empregador, cidade, estado ou case number..."
                  aria-label="Buscar oportunidades"
                />
                {search && (
                  <button type="button" onClick={() => setSearch('')} aria-label="Limpar busca">
                    <X size={15} />
                  </button>
                )}
              </label>
              <div className="h2-filter-group" role="group" aria-label="Filtrar por tipo de visto">
                {(['ALL', 'H-2A', 'H-2B'] as const).map((visa) => (
                  <button
                    key={visa}
                    type="button"
                    className={`h2-filter-button ${visaFilter === visa ? 'is-active' : ''}`}
                    onClick={() => setVisaFilter(visa)}
                  >
                    {visa === 'ALL' ? 'Todos os vistos' : visa}
                  </button>
                ))}
              </div>
            </div>

            <div className="h2-status-filter-row" role="group" aria-label="Filtrar por status da candidatura">
              <span>Status</span>
              {[
                { value: 'ALL' as const, label: 'Todas', count: initialJobs.length },
                { value: 'new' as const, label: 'Novas', count: kpis.novas },
                { value: 'ready' as const, label: 'Prontas', count: kpis.prontas },
                { value: 'applied' as const, label: 'Enviadas', count: kpis.aplicadas },
                { value: 'responded' as const, label: 'Com retorno', count: kpis.retorno },
                { value: 'interview' as const, label: 'Entrevistas', count: kpis.entrevistas },
              ].map((filter) => (
                <button
                  key={filter.value}
                  type="button"
                  className={`h2-status-filter ${statusFilter === filter.value ? 'is-active' : ''}`}
                  onClick={() => setStatusFilter(filter.value)}
                >
                  {filter.label} <strong>{filter.count}</strong>
                </button>
              ))}
            </div>

            {statusFilter !== 'ALL' && (
              <div className="h2-active-filter">
                <span>Filtro de status: {statusFilter === 'new' ? 'Vagas novas' : STATUS_LABELS[statusFilter].label}</span>
                <button type="button" onClick={() => setStatusFilter('ALL')}>Limpar filtro <X size={13} /></button>
              </div>
            )}

            <div className="h2-jobs-layout">
              <div className="h2-job-list" aria-label="Lista de oportunidades">
                {filteredJobs.length === 0 ? (
                  <div className="h2-empty-state">
                    <Search size={27} />
                    <strong>Nenhuma oportunidade encontrada</strong>
                    <p>Altere os termos da busca ou os filtros selecionados.</p>
                    <button
                      type="button"
                      onClick={() => {
                        setSearch('');
                        setVisaFilter('ALL');
                        setStatusFilter('ALL');
                      }}
                    >
                      Limpar filtros
                    </button>
                  </div>
                ) : (
                  filteredJobs.map((job) => {
                    const app = appsByJobId[job.id];
                    const statusBadge = app ? STATUS_LABELS[app.status] : null;
                    const isSelected = selectedJob?.id === job.id;
                    const isGenerating = generatingJobId === job.id;

                    return (
                      <article
                        key={job.id}
                        className={`h2-job-card ${isSelected ? 'is-selected' : ''}`}
                      >
                        <button
                          type="button"
                          className="h2-job-card-select"
                          onClick={() => selectJob(job)}
                          aria-pressed={isSelected}
                        >
                          <div className="h2-job-card-topline">
                            <span className={`h2-visa-badge ${job.visa_type === 'H-2A' ? 'visa-a' : 'visa-b'}`}>{job.visa_type}</span>
                            <span className="h2-case-number">{job.case_number}</span>
                            {job.employer_h2_history_count > 1 && (
                              <span className="h2-recurring-badge"><Award size={12} /> Recorrente ({job.employer_h2_history_count})</span>
                            )}
                            {statusBadge && <span className={`h2-status-badge ${statusBadge.className}`}>{statusBadge.label}</span>}
                          </div>
                          <div className="h2-job-title-row">
                            <div>
                              <h3>{job.title}</h3>
                              <p>{job.employer_name}</p>
                            </div>
                            {app?.match_score !== null && app?.match_score !== undefined && (
                              <span className="h2-match-score">{app.match_score}/100</span>
                            )}
                          </div>
                          <div className="h2-job-meta">
                            <span><MapPin size={14} /> {getLocation(job)}</span>
                            <span className="h2-job-wage"><DollarSign size={14} /> {formatWage(job.hourly_wage)}</span>
                            <span><CalendarDays size={14} /> {getDateRange(job)}</span>
                          </div>
                          {job.red_flags.length > 0 && (
                            <div className="h2-job-flags">
                              {job.red_flags.slice(0, 2).map((flag) => (
                                <span key={flag}><AlertTriangle size={12} /> {flag}</span>
                              ))}
                              {job.red_flags.length > 2 && <small>+{job.red_flags.length - 2} alertas</small>}
                            </div>
                          )}
                        </button>

                        <footer className="h2-job-card-footer">
                          <Link href={`/vagas/${job.id}`} className="h2-button-secondary">
                            Ver detalhes <ArrowUpRight size={14} />
                          </Link>
                          <button
                            type="button"
                            className="h2-button-primary"
                            disabled={isGenerating}
                            onClick={() => setSelectedJobForAi(job)}
                          >
                            {app?.pdf_path ? <CheckCircle2 size={15} /> : <Sparkles size={15} />}
                            {isGenerating ? 'Preparando...' : app?.pdf_path ? 'Regerar documentos' : 'Preparar candidatura'}
                          </button>
                        </footer>
                      </article>
                    );
                  })
                )}
              </div>

              <aside className="h2-analysis-panel" id="h2-selected-opportunity" aria-label="Detalhes da oportunidade selecionada">
                {selectedJob ? (
                  <>
                    <div className="h2-analysis-header">
                      <div className="h2-analysis-agent-label"><span className="h2-analysis-agent-dot" /> JOB INTELLIGENCE <span>·</span> VAGA SELECIONADA</div>
                      <span className={`h2-visa-badge ${selectedJob.visa_type === 'H-2A' ? 'visa-a' : 'visa-b'}`}>{selectedJob.visa_type}</span>
                    </div>
                    <h3>{selectedJob.title}</h3>
                    <p className="h2-analysis-employer">{selectedJob.employer_name}</p>
                    <div className="h2-analysis-case">{selectedJob.case_number}</div>

                    {appsByJobId[selectedJob.id]?.match_score !== null && appsByJobId[selectedJob.id]?.match_score !== undefined ? (
                      <div className="h2-analysis-score-row">
                        <span>Compatibilidade registrada</span>
                        <strong>{appsByJobId[selectedJob.id]?.match_score}/100</strong>
                      </div>
                    ) : (
                      <div className="h2-analysis-pending">
                        <Sparkles size={15} />
                        <span>Triagem inteligente ainda não executada para esta vaga.</span>
                      </div>
                    )}

                    <div className="h2-analysis-facts">
                      <div><span>Remuneração</span><strong>{formatWage(selectedJob.hourly_wage)}</strong></div>
                      <div><span>Jornada semanal</span><strong>{selectedJob.weekly_hours || 40} horas</strong></div>
                      <div><span>Localização</span><strong>{getLocation(selectedJob)}</strong></div>
                      <div><span>Período da temporada</span><strong>{getDateRange(selectedJob)}</strong></div>
                      <div><span>Moradia</span><strong>{selectedJob.housing_info || 'Consultar anúncio oficial'}</strong></div>
                      <div><span>Histórico do empregador</span><strong>{selectedJob.employer_h2_history_count} registro(s) nesta base</strong></div>
                    </div>

                    {selectedJob.red_flags.length > 0 ? (
                      <div className="h2-analysis-alert">
                        <div><AlertTriangle size={15} /> Pontos de atenção identificados</div>
                        <ul>
                          {selectedJob.red_flags.map((flag) => <li key={flag}>{flag}</li>)}
                        </ul>
                      </div>
                    ) : (
                      <div className="h2-analysis-neutral">
                        <CheckCircle2 size={15} />
                        Nenhum alerta automático identificado nos campos analisados. Isso não representa uma validação de elegibilidade.
                      </div>
                    )}

                    <div className="h2-analysis-disclaimer">
                      <ShieldCheck size={16} />
                      <p>O histórico de registros H-2 do empregador não garante patrocínio futuro, contratação, aprovação de petição ou emissão de visto.</p>
                    </div>

                    <div className="h2-analysis-actions">
                      <Link href={`/vagas/${selectedJob.id}`} className="h2-button-secondary">Abrir oportunidade <ArrowUpRight size={14} /></Link>
                      <button type="button" className="h2-button-primary" onClick={() => setSelectedJobForAi(selectedJob)}>
                        <Sparkles size={15} /> Preparar documentos
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="h2-empty-analysis">
                    <BriefcaseBusiness size={28} />
                    <strong>Selecione uma oportunidade</strong>
                    <p>Os detalhes da vaga serão exibidos aqui para facilitar sua avaliação.</p>
                  </div>
                )}
              </aside>
            </div>
          </section>

          <footer className="h2-dashboard-footer">
            <span>H2 JOBS HUB <b>·</b> SEASONAL WORKFORCE INTELLIGENCE</span>
            <span>Dados de oportunidades: SeasonalJobs / U.S. Department of Labor</span>
          </footer>
        </main>
      </div>

      <ConfirmModal
        open={selectedJobForAi !== null}
        title="Preparar candidatura com IA?"
        description={
          selectedJobForAi
            ? `O Gemini vai adaptar seu currículo para "${selectedJobForAi.title}" em ${selectedJobForAi.employer_name}, gerar o PDF padrão ATS e criar a Cover Letter em inglês. Revise os documentos antes de enviá-los ao empregador.`
            : ''
        }
        confirmLabel="Gerar CV e Cover Letter"
        loading={generatingJobId !== null}
        onConfirm={handleConfirmGenerateCv}
        onClose={() => {
          if (!generatingJobId) setSelectedJobForAi(null);
        }}
      />
    </div>
  );
}
