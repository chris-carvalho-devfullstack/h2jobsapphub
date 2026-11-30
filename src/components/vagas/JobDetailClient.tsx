'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  Building2,
  Calculator,
  Calendar,
  CheckCircle2,
  Copy,
  DollarSign,
  Download,
  ExternalLink,
  FileText,
  Home,
  Mail,
  MapPin,
  Phone,
  Save,
  Sparkles,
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
}

const STATUS_OPTIONS: Array<{
  value: ApplicationStatus;
  label: string;
  activeClass: string;
}> = [
  {
    value: 'queued',
    label: 'Na Fila',
    activeClass: 'border-slate-500 bg-slate-800 text-white',
  },
  {
    value: 'ready',
    label: 'Pronta',
    activeClass: 'border-emerald-500 bg-emerald-500/20 text-emerald-300',
  },
  {
    value: 'applied',
    label: 'Aplicada',
    activeClass: 'border-sky-500 bg-sky-500/20 text-sky-300',
  },
  {
    value: 'responded',
    label: 'Com Retorno',
    activeClass: 'border-amber-500 bg-amber-500/20 text-amber-300',
  },
  {
    value: 'interview',
    label: 'Entrevista',
    activeClass: 'border-violet-500 bg-violet-500/20 text-violet-300',
  },
  {
    value: 'rejected',
    label: 'Recusada',
    activeClass: 'border-rose-500 bg-rose-500/20 text-rose-300',
  },
  {
    value: 'ignored',
    label: 'Ignorar',
    activeClass: 'border-slate-700 bg-slate-900 text-slate-400',
  },
];

function formatDateBr(iso: string | null): string {
  if (!iso) return 'Não informada';
  const [year, month, day] = iso.split('-');
  if (!year || !month || !day) return iso;
  return `${day}/${month}/${year}`;
}

export function JobDetailClient({
  job,
  initialApplication,
  initialPdfUrl,
  userId,
}: JobDetailClientProps) {
  const [application, setApplication] = useState<UserApplication | null>(
    initialApplication
  );
  const [pdfUrl, setPdfUrl] = useState<string | null>(initialPdfUrl);
  const [showPdfPreview, setShowPdfPreview] = useState(false);

  const [status, setStatus] = useState<ApplicationStatus>(
    initialApplication?.status ?? 'queued'
  );
  const [notes, setNotes] = useState(initialApplication?.notes ?? '');
  const [interviewDate, setInterviewDate] = useState(
    initialApplication?.interview_date
      ? initialApplication.interview_date.slice(0, 16)
      : ''
  );

  const [usdToBrl, setUsdToBrl] = useState('5.80');
  const [confirmAiOpen, setConfirmAiOpen] = useState(false);
  const [generatingAi, setGeneratingAi] = useState(false);
  const [savingPipeline, setSavingPipeline] = useState(false);

  // Calculadora automática da temporada
  const seasonEstimate = useMemo(() => {
    const rate = job.hourly_wage ?? 0;
    const hours = job.weekly_hours > 0 ? job.weekly_hours : 40;
    const brlRate = Number.parseFloat(usdToBrl.replace(',', '.')) || 5.8;

    let weeks = 0;
    if (job.start_date && job.end_date) {
      const start = new Date(job.start_date);
      const end = new Date(job.end_date);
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
      'Gerando CV padrão americano (PDF) e Cover Letter com Gemini...'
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

      toast.success('CV PDF e Cover Letter gerados com sucesso!', {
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
      const message =
        err instanceof Error ? err.message : 'Erro ao atualizar status.';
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

  return (
    <div className="min-h-screen bg-slate-950 pb-16 text-slate-100">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5">
          <Link
            href="/"
            className="cursor-pointer inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-800"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar para Dashboard
          </Link>

          <button
            type="button"
            disabled={generatingAi}
            onClick={() => setConfirmAiOpen(true)}
            className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" />
            {application?.pdf_path ? 'Regerar CV com IA' : 'Gerar CV + Cover Letter'}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 pt-6">
        {/* Cabeçalho da Vaga */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 sm:p-6">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span
              className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                job.visa_type === 'H-2A'
                  ? 'bg-emerald-500/15 text-emerald-300'
                  : 'bg-sky-500/15 text-sky-300'
              }`}
            >
              Visto {job.visa_type}
            </span>
            <span className="rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1 font-mono text-xs text-slate-300">
              {job.case_number}
            </span>
            {job.employer_h2_history_count > 1 && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-300">
                <Award className="h-3.5 w-3.5" />
                Patrocinador Recorrente ({job.employer_h2_history_count} registros)
              </span>
            )}
            {application?.match_score !== null &&
              application?.match_score !== undefined && (
                <span className="ml-auto rounded-lg bg-emerald-500/15 px-2.5 py-1 text-xs font-bold text-emerald-300">
                  Match IA: {application.match_score}%
                </span>
              )}
          </div>

          <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
            {job.title}
          </h1>
          <p className="mt-1 flex items-center gap-2 text-sm font-medium text-slate-300">
            <Building2 className="h-4 w-4 text-slate-400" />
            {job.employer_name}
          </p>

          <div className="mt-4 grid gap-3 border-t border-slate-800/80 pt-4 text-xs text-slate-300 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <div>
                <p className="font-semibold text-white">Localização</p>
                <p className="text-slate-400">
                  {[job.address, job.city, job.state].filter(Boolean).join(', ') ||
                    'EUA'}
                </p>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${mapsQuery}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-0.5 inline-flex items-center gap-1 text-emerald-400 hover:underline"
                >
                  Ver no Google Maps
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>

            <div className="flex items-start gap-2">
              <DollarSign className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <div>
                <p className="font-semibold text-white">Remuneração</p>
                <p className="text-slate-400">
                  {job.hourly_wage
                    ? `$${job.hourly_wage.toFixed(2)} / hora`
                    : 'A combinar'}
                </p>
                <p className="text-slate-500">{job.weekly_hours}h por semana</p>
              </div>
            </div>

            <div className="flex items-start gap-2">
              <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <div>
                <p className="font-semibold text-white">Temporada</p>
                <p className="text-slate-400">
                  {formatDateBr(job.start_date)} até {formatDateBr(job.end_date)}
                </p>
                <p className="text-slate-500">
                  Publicado: {formatDateBr(job.published_at)}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2">
              <Home className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <div>
                <p className="font-semibold text-white">Moradia</p>
                <p className="text-slate-400">
                  {job.housing_info ?? 'Verificar na descrição'}
                </p>
              </div>
            </div>
          </div>

          {/* Red Flags */}
          {job.red_flags.length > 0 && (
            <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5">
              <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-rose-300">
                <AlertTriangle className="h-4 w-4" />
                Pontos de Atenção (Red Flags detectados)
              </p>
              <div className="flex flex-wrap gap-2">
                {job.red_flags.map((flag) => (
                  <span
                    key={flag}
                    className="rounded-lg bg-rose-500/20 px-2.5 py-1 text-xs font-medium text-rose-200"
                  >
                    {flag}
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Coluna Esquerda (2/3): Descrição + Central de Candidatura IA */}
          <div className="space-y-6 lg:col-span-2">
            {/* Central de CV PDF e Cover Letter */}
            <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 text-base font-semibold text-white">
                  <FileText className="h-5 w-5 text-emerald-400" />
                  Currículo Americano &amp; Cover Letter
                </h2>

                {pdfUrl && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowPdfPreview((prev) => !prev)}
                      className="cursor-pointer rounded-xl border border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-800"
                    >
                      {showPdfPreview ? 'Ocultar Preview' : 'Visualizar PDF'}
                    </button>
                    <a
                      href={pdfUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      download={`CV-${job.case_number}.pdf`}
                      className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Baixar PDF
                    </a>
                  </div>
                )}
              </div>

              {!application?.cover_letter ? (
                <div className="rounded-xl border border-dashed border-slate-800 bg-slate-950/60 p-6 text-center">
                  <p className="text-sm text-slate-400">
                    Você ainda não gerou o currículo adaptado para esta vaga.
                  </p>
                  <button
                    type="button"
                    onClick={() => setConfirmAiOpen(true)}
                    className="cursor-pointer mt-3 inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500"
                  >
                    <Sparkles className="h-4 w-4" />
                    Gerar agora com Gemini
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {showPdfPreview && pdfUrl && (
                    <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950">
                      <iframe
                        src={pdfUrl}
                        title="Preview do Currículo PDF"
                        className="h-[520px] w-full"
                      />
                    </div>
                  )}

                  {application.email_subject && (
                    <div className="rounded-xl border border-slate-800 bg-slate-950 p-3.5">
                      <div className="mb-1 flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-400">
                          Assunto do E-mail (EN)
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopyText(
                              application.email_subject ?? '',
                              'Assunto'
                            )
                          }
                          className="cursor-pointer inline-flex items-center gap-1 text-xs text-emerald-400 hover:underline"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          Copiar
                        </button>
                      </div>
                      <p className="text-sm text-slate-100">
                        {application.email_subject}
                      </p>
                    </div>
                  )}

                  <div className="rounded-xl border border-slate-800 bg-slate-950 p-3.5">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-400">
                        Cover Letter (EN)
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyText(
                            application.cover_letter ?? '',
                            'Cover Letter'
                          )
                        }
                        className="cursor-pointer inline-flex items-center gap-1 text-xs text-emerald-400 hover:underline"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        Copiar texto
                      </button>
                    </div>
                    <p className="whitespace-pre-line text-sm leading-relaxed text-slate-200">
                      {application.cover_letter}
                    </p>
                  </div>
                </div>
              )}
            </section>

            {/* Descrição e Requisitos */}
            <section className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
              <div>
                <h2 className="mb-2 text-base font-semibold text-white">
                  Descrição das Atividades (DOL)
                </h2>
                <p className="whitespace-pre-line text-sm leading-relaxed text-slate-300">
                  {job.description ?? 'Descrição detalhada não fornecida no feed.'}
                </p>
              </div>

              {job.requirements && (
                <div className="border-t border-slate-800 pt-4">
                  <h3 className="mb-2 text-sm font-semibold text-white">
                    Requisitos Especiais
                  </h3>
                  <p className="whitespace-pre-line text-sm leading-relaxed text-slate-300">
                    {job.requirements}
                  </p>
                </div>
              )}
            </section>
          </div>

          {/* Coluna Direita (1/3): Pipeline + Calculadora + Contato */}
          <div className="space-y-6">
            {/* Controle de Status (Pipeline) */}
            <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
              <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                Controle de Candidatura
              </h2>

              <div className="mb-4 flex flex-wrap gap-1.5">
                {STATUS_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={savingPipeline}
                    onClick={() => handleSavePipeline(opt.value)}
                    className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                      status === opt.value
                        ? opt.activeClass
                        : 'border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {status === 'interview' && (
                <div className="mb-3">
                  <label
                    htmlFor="interview-date"
                    className="mb-1 block text-xs font-medium text-slate-300"
                  >
                    Data e Hora da Entrevista
                  </label>
                  <input
                    id="interview-date"
                    type="datetime-local"
                    value={interviewDate}
                    onChange={(e) => setInterviewDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              )}

              <div className="mb-3">
                <label
                  htmlFor="job-notes"
                  className="mb-1 block text-xs font-medium text-slate-300"
                >
                  Anotações (retorno, recrutador, link)
                </label>
                <textarea
                  id="job-notes"
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ex: Enviei e-mail dia 02/12, recrutador respondeu pedindo WhatsApp..."
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs text-slate-100 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <button
                type="button"
                disabled={savingPipeline}
                onClick={() => handleSavePipeline()}
                className="cursor-pointer flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-800 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-700 disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                {savingPipeline ? 'Salvando...' : 'Salvar Anotações'}
              </button>
            </section>

            {/* Calculadora da Temporada */}
            <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Calculator className="h-4 w-4 text-emerald-400" />
                  Calculadora da Temporada
                </h2>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-slate-400">USD/BRL:</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={usdToBrl}
                    onChange={(e) => setUsdToBrl(e.target.value)}
                    className="w-14 rounded-lg border border-slate-800 bg-slate-950 px-2 py-1 text-center text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              {!job.hourly_wage ? (
                <p className="text-xs text-slate-400">
                  Salário/hora não informado nesta vaga para cálculo automático.
                </p>
              ) : (
                <div className="space-y-2.5 text-xs">
                  <div className="flex justify-between text-slate-300">
                    <span>Duração estimada:</span>
                    <span className="font-semibold text-white">
                      {seasonEstimate.weeks > 0
                        ? `${seasonEstimate.weeks} semanas`
                        : 'Datas incompletas'}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Média mensal bruta:</span>
                    <span className="font-semibold text-emerald-300">
                      ${seasonEstimate.monthlyUsd.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                    </span>
                  </div>
                  {seasonEstimate.totalUsd > 0 && (
                    <div className="mt-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3">
                      <p className="text-[11px] text-emerald-200/80">
                        Estimativa Bruta da Temporada
                      </p>
                      <p className="mt-0.5 text-lg font-bold text-emerald-300">
                        ${seasonEstimate.totalUsd.toLocaleString('en-US', { maximumFractionDigits: 0 })} USD
                      </p>
                      <p className="text-xs text-slate-300">
                        ≈ R$ {seasonEstimate.totalBrl.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Contatos do Empregador */}
            <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
              <h2 className="mb-3 text-sm font-semibold text-white">
                Contato &amp; Aplicação Direta
              </h2>
              <div className="space-y-2.5 text-xs">
                {job.contact_email && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950 p-2.5">
                    <span className="flex items-center gap-2 truncate text-slate-200">
                      <Mail className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      <span className="truncate">{job.contact_email}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyText(job.contact_email ?? '', 'E-mail')
                      }
                      className="cursor-pointer shrink-0 text-emerald-400 hover:underline"
                    >
                      Copiar
                    </button>
                  </div>
                )}

                {job.contact_phone && (
                  <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950 p-2.5 text-slate-200">
                    <Phone className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    <span>{job.contact_phone}</span>
                  </div>
                )}

                {job.apply_url && (
                  <a
                    href={job.apply_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="cursor-pointer flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-700 py-2.5 font-semibold text-slate-200 transition hover:bg-slate-800"
                  >
                    Abrir no SeasonalJobs / Portal
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </section>
          </div>
        </div>
      </main>

      {/* Modal de Confirmação com Backdrop Blur */}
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