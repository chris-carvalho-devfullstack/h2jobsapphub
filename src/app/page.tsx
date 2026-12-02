
import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { createSupabaseServer } from '@/lib/supabase/server';
import { getProfileCompletion } from '@/lib/profile/completion';
import { DashboardClient } from '@/components/dashboard/DashboardClient';
import type { H2Job, UserApplication } from '@/types/database';
import { connection } from 'next/server';

async function DashboardContent() {
  await connection();

  const supabase = await createSupabaseServer();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  // Verifica primeiro se o candidato concluiu o perfil.
  // Não carregamos o dashboard antes dessa validação.
  const { data: profile, error: profileError } = await supabase
    .from('candidate_profiles')
    .select(`
      full_name,
      email,
      phone,
      location,
      passport_status,
      preferred_visas,
      english_level,
      summary_base,
      work_experience,
      skills
    `)
    .eq('id', user.id)
    .maybeSingle();

  if (profileError) {
    console.error(
      '[Dashboard] Erro ao verificar perfil:',
      profileError.message
    );

    throw new Error(
      'Não foi possível verificar seu perfil. Tente novamente.'
    );
  }

  const profileCompletion = getProfileCompletion(profile);

  if (!profileCompletion.complete) {
    redirect('/perfil?setup=required');
  }

  // Perfil liberado: agora carregamos os dados do dashboard.
  const [{ data: jobsData, error: jobsError }, { data: appsData, error: appsError }] =
    await Promise.all([
      supabase
        .from('jobs')
        .select('*')
        .order('published_at', {
          ascending: false,
          nullsFirst: false,
        })
        .order('created_at', { ascending: false })
        .limit(120),

      supabase
        .from('user_applications')
        .select('*')
        .eq('user_id', user.id),
    ]);

  if (jobsError) {
    throw new Error(`Não foi possível carregar as vagas: ${jobsError.message}`);
  }

  if (appsError) {
    throw new Error(
      `Não foi possível carregar as candidaturas: ${appsError.message}`
    );
  }

  const jobs = (jobsData ?? []) as H2Job[];
  const applications = (appsData ?? []) as UserApplication[];

  return (
    <DashboardClient
      initialJobs={jobs}
      initialApplications={applications}
      userEmail={user.email ?? ''}
    />
  );
}

function DashboardSkeleton() {
  return (
    <div className="h2-theme-light min-h-screen bg-slate-950 p-6">
      <div className="mx-auto max-w-6xl animate-pulse space-y-6">
        <div className="h-12 w-48 rounded-xl bg-slate-900" />

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="h-24 rounded-2xl bg-slate-900"
            />
          ))}
        </div>

        <div className="h-14 rounded-2xl bg-slate-900" />

        <div className="grid gap-3 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-44 rounded-2xl bg-slate-900"
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardContent />
    </Suspense>
  );
}
