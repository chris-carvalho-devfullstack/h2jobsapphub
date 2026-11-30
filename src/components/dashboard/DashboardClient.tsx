'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  AlertTriangle,
  Award,
  Briefcase,
  Calendar,
  CheckCircle2,
  DollarSign,
  FileCheck2,
  Home,
  MapPin,
  MessageSquare,
  Search,
  Send,
  Sparkles,
  User,
  Video,
} from 'lucide-react';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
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

const STATUS_LABELS: Record<ApplicationStatus, { label: string; color: string }> = {
  queued: { label: 'Na Fila', color: 'bg-slate-800 text-slate-300 border-slate-700' },
  ready: { label: 'Pronta p/ Aplicar', color: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  applied: { label: 'Aplicada', color: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
  responded: { label: 'Com Retorno', color: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  interview: { label: 'Entrevista', color: 'bg-violet-500/15 text-violet-300 border-violet-500/30' },
  ignored: { label: 'Ignorada', color: 'bg-slate-900 text-slate-500 border-slate-800' },
  rejected: { label: 'Recusada', color: 'bg-rose-500/15 text-rose-300 border-rose-500/30' },
};

function formatDateBr(iso: string | null): string {
  if (!iso) return 'A definir';
  const [year, month, day] = iso.split('-');
  if (!year || !month || !day) return iso;
  return `${day}/${month}/${year}`;
}

export function DashboardClient({
  initialJobs,
  initialApplications,
  userEmail,
}: DashboardClientProps) {
  const [appsByJobId, setAppsByJobId] = useState<Record<string, UserApplication>>(() => {
    const map: Record<string, UserApplication> = {};
    for (const app of initialApplications) {
      map[app.job_id] = app;
    }
    return map;
  });

  const [visaFilter, setVisaFilter] = useState<VisaFilter>('ALL');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [search, setSearch] = useState('');
  const [selectedJobForAi, setSelectedJobForAi] = useState<H2Job | null>(null);
  const [generatingJobId, setGeneratingJobId] = useState<string | null>(null);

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

  const filteredJobs = useMemo(() => {
    const term = search.trim().toLowerCase();

    return initialJobs.filter((job) => {
      if (visaFilter !== 'ALL' && job.visa_type !== visaFilter) return false;

      const app = appsByJobId[job.id];
      if (statusFilter === 'new') {
        if (app && app.status !== 'queued') return false;
      } else if (statusFilter !== 'ALL') {
        if (!app || app.status !== statusFilter) return false;
      } else {
        if (app?.status === 'ignored') return false;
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
    const toastId = toast.loading(`Gerando CV americano e Cover Letter para ${job.employer_name}...`);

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

      toast.success('CV PDF e Cover Letter prontos para revisão!', { id: toastId });
      setSelectedJobForAi(null);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Erro inesperado.';
      toast.error(message, { id: toastId });
    } finally {
      setGeneratingJobId(null);
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 pb-24 text-slate-100 md:pb-12">
      {/* Topbar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
              <Briefcase className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-white">H2 Jobs Hub</h1>
              <p className="text-xs text-slate-400">{userEmail}</p>
            </div>
          </div>

          <nav className="hidden items-center gap-2 md:flex">
            <Link
              href="/"
              className="cursor-pointer rounded-xl bg-slate-800 px-3.5 py-2 text-sm font-medium text-white"
            >
              Dashboard
            </Link>
            <Link
              href="/perfil"
              className="cursor-pointer rounded-xl px-3.5 py-2 text-sm font-medium text-slate-300 transition hover:bg-slate-900 hover:text-white"
            >
              Meu Perfil (CV EUA)
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 pt-6">
        {/* KPIs */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === 'new' ? 'ALL' : 'new')}
            className={`cursor-pointer rounded-2xl border p-4 text-left transition ${
              statusFilter === 'new'
                ? 'border-slate-500 bg-slate-800/90'
                : 'border-slate-800 bg-slate-900/70 hover:border-slate-700'
            }`}
          >
            <div className="mb-2 flex items-center justify-between text-slate-400">
              <span className="text-xs font-medium">Vagas Novas</span>
              <Sparkles className="h-4 w-4 text-slate-300" />
            </div>
            <p className="text-2xl font-bold text-white">{kpis.novas}</p>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === 'ready' ? 'ALL' : 'ready')}
            className={`cursor-pointer rounded-2xl border p-4 text-left transition ${
              statusFilter === 'ready'
                ? 'border-emerald-500/60 bg-emerald-500/10'
                : 'border-slate-800 bg-slate-900/70 hover:border-slate-700'
            }`}
          >
            <div className="mb-2 flex items-center justify-between text-emerald-400">
              <span className="text-xs font-medium">Prontas p/ Aplicar</span>
              <FileCheck2 className="h-4 w-4" />
            </div>
            <p className="text-2xl font-bold text-white">{kpis.prontas}</p>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === 'applied' ? 'ALL' : 'applied')}
            className={`cursor-pointer rounded-2xl border p-4 text-left transition ${
              statusFilter === 'applied'
                ? 'border-sky-500/60 bg-sky-500/10'
                : 'border-slate-800 bg-slate-900/70 hover:border-slate-700'
            }`}
          >
            <div className="mb-2 flex items-center justify-between text-sky-400">
              <span className="text-xs font-medium">Aplicadas</span>
              <Send className="h-4 w-4" />
            </div>
            <p className="text-2xl font-bold text-white">{kpis.aplicadas}</p>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === 'responded' ? 'ALL' : 'responded')}
            className={`cursor-pointer rounded-2xl border p-4 text-left transition ${
              statusFilter === 'responded'
                ? 'border-amber-500/60 bg-amber-500/10'
                : 'border-slate-800 bg-slate-900/70 hover:border-slate-700'
            }`}
          >
            <div className="mb-2 flex items-center justify-between text-amber-400">
              <span className="text-xs font-medium">Com Retorno</span>
              <MessageSquare className="h-4 w-4" />
            </div>
            <p className="text-2xl font-bold text-white">{kpis.retorno}</p>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === 'interview' ? 'ALL' : 'interview')}
            className={`col-span-2 cursor-pointer rounded-2xl border p-4 text-left transition sm:col-span-1 ${
              statusFilter === 'interview'
                ? 'border-violet-500/60 bg-violet-500/10'
                : 'border-slate-800 bg-slate-900/70 hover:border-slate-700'
            }`}
          >
            <div className="mb-2 flex items-center justify-between text-violet-400">
              <span className="text-xs font-medium">Entrevistas</span>
              <Video className="h-4 w-4" />
            </div>
            <p className="text-2xl font-bold text-white">{kpis.entrevistas}</p>
          </button>
        </section>

        {/* Barra de Filtros */}
        <section className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por cargo, fazenda/hotel, estado ou case number..."
              className="w-full rounded-xl border border-slate-800 bg-slate-950 py-2.5 pl-10 pr-4 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            {(['ALL', 'H-2A', 'H-2B'] as const).map((visa) => (
              <button
                key={visa}
                type="button"
                onClick={() => setVisaFilter(visa)}
                className={`cursor-pointer rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  visaFilter === visa
                    ? 'bg-emerald-600 text-white'
                    : 'border border-slate-800 bg-slate-950 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {visa === 'ALL' ? 'Todos H-2' : visa}
              </button>
            ))}
          </div>
        </section>

        {/* Lista de Vagas */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-300">
              {filteredJobs.length} vagas encontradas
            </h2>
            {statusFilter !== 'ALL' && (
              <button
                type="button"
                onClick={() => setStatusFilter('ALL')}
                className="cursor-pointer text-xs font-medium text-emerald-400 hover:underline"
              >
                Limpar filtro de status
              </button>
            )}
          </div>

          {filteredJobs.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-10 text-center">
              <p className="text-sm text-slate-400">
                Nenhuma vaga H-2 corresponde aos filtros selecionados.
              </p>
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {filteredJobs.map((job) => {
                const app = appsByJobId[job.id];
                const statusBadge = app ? STATUS_LABELS[app.status] : null;
                const isGenerating = generatingJobId === job.id;

                return (
                  <article
                    key={job.id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/70 p-4 transition hover:border-slate-700"
                  >
                    <div>
                      <div className="mb-2.5 flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-lg px-2 py-0.5 text-xs font-bold ${
                            job.visa_type === 'H-2A'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-sky-500/15 text-sky-300'
                          }`}
                        >
                          {job.visa_type}
                        </span>

                        <span className="font-mono text-xs text-slate-400">
                          {job.case_number}
                        </span>

                        {job.employer_h2_history_count > 1 && (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500/10 px-2 py-0.5 text-xs font-medium text-amber-300">
                            <Award className="h-3 w-3" />
                            Recorrente ({job.employer_h2_history_count})
                          </span>
                        )}

                        {statusBadge && (
                          <span
                            className={`ml-auto rounded-lg border px-2 py-0.5 text-xs font-medium ${statusBadge.color}`}
                          >
                            {statusBadge.label}
                          </span>
                        )}
                      </div>

                      <Link
                        href={`/vagas/${job.id}`}
                        className="block text-base font-semibold text-white transition hover:text-emerald-400"
                      >
                        {job.title}
                      </Link>
                      <p className="mt-0.5 text-sm text-slate-300">{job.employer_name}</p>

                      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-slate-500" />
                          {[job.city, job.state].filter(Boolean).join(', ') || 'EUA'}
                        </span>
                        <span className="inline-flex items-center gap-1 font-medium text-emerald-300">
                          <DollarSign className="h-3.5 w-3.5" />
                          {job.hourly_wage ? `$${job.hourly_wage.toFixed(2)}/h` : 'A combinar'}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5 text-slate-500" />
                          {formatDateBr(job.start_date)} – {formatDateBr(job.end_date)}
                        </span>
                      </div>

                      {job.red_flags.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {job.red_flags.map((flag) => (
                            <span
                              key={flag}
                              className="inline-flex items-center gap-1 rounded-md bg-rose-500/10 px-2 py-0.5 text-[11px] font-medium text-rose-300"
                            >
                              <AlertTriangle className="h-3 w-3" />
                              {flag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="mt-4 flex items-center gap-2 border-t border-slate-800/80 pt-3">
                      <Link
                        href={`/vagas/${job.id}`}
                        className="cursor-pointer flex-1 rounded-xl border border-slate-700 px-3 py-2 text-center text-xs font-semibold text-slate-200 transition hover:bg-slate-800"
                      >
                        Ver Detalhes
                      </Link>

                      <button
                        type="button"
                        disabled={isGenerating}
                        onClick={() => setSelectedJobForAi(job)}
                        className="cursor-pointer inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
                      >
                        {app?.pdf_path ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Regerar CV IA
                          </>
                        ) : (
                          <>
                            <Sparkles className="h-3.5 w-3.5" />
                            {isGenerating ? 'Gerando...' : 'Gerar CV IA'}
                          </>
                        )}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Navegação Mobile Inferior */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around border-t border-slate-800 bg-slate-950/95 py-2.5 backdrop-blur-md md:hidden">
        <Link
          href="/"
          className="flex flex-col items-center gap-1 text-xs font-medium text-emerald-400"
        >
          <Home className="h-5 w-5" />
          Início
        </Link>
        <Link
          href="/perfil"
          className="flex flex-col items-center gap-1 text-xs font-medium text-slate-400 hover:text-white"
        >
          <User className="h-5 w-5" />
          Perfil EUA
        </Link>
      </nav>

      {/* Modal de Confirmação com Backdrop Blur */}
      <ConfirmModal
        open={selectedJobForAi !== null}
        title="Gerar Currículo Americano com IA?"
        description={
          selectedJobForAi
            ? `O Gemini vai adaptar seu perfil para "${selectedJobForAi.title}" em ${selectedJobForAi.employer_name}, gerar o PDF padrão ATS e criar a Cover Letter em inglês.`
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