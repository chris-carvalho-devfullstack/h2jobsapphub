
import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { createSupabaseServer } from '@/lib/supabase/server';
import { ProfileClient } from '@/components/perfil/ProfileClient';
import type { CandidateProfile } from '@/types/database';

async function ProfileContent() {
  const supabase = await createSupabaseServer();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data, error } = await supabase
    .from('candidate_profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  if (error) {
    console.error('[Perfil] Erro ao carregar perfil:', error.message);
    throw new Error('Não foi possível carregar seu perfil.');
  }

  return (
    <ProfileClient
      initialProfile={(data ?? null) as CandidateProfile | null}
      userId={user.id}
      userEmail={user.email ?? ''}
    />
  );
}

function ProfileSkeleton() {
  return (
    <div className="h2-theme-light min-h-screen p-4 sm:p-6">
      <div className="mx-auto max-w-4xl animate-pulse space-y-6">
        <div className="h-10 w-44 rounded-xl bg-slate-900" />
        <div className="h-56 rounded-2xl bg-slate-900" />
        <div className="h-64 rounded-2xl bg-slate-900" />
        <div className="h-48 rounded-2xl bg-slate-900" />
      </div>
    </div>
  );
}

export default function PerfilPage() {
  return (
    <Suspense fallback={<ProfileSkeleton />}>
      <ProfileContent />
    </Suspense>
  );
}
