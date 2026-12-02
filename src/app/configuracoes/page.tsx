import { Suspense } from 'react';
import { connection } from 'next/server';
import { redirect } from 'next/navigation';
import { createSupabaseServer } from '@/lib/supabase/server';
import { SettingsClient } from '@/components/settings/SettingsClient';

async function ConfiguracoesContent() {
  // Esta rota depende da sessão autenticada. Com Cache Components habilitado,
  // ela deve executar a leitura de cookies durante a requisição, não no prerender.
  await connection();

  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  return <SettingsClient userEmail={user.email ?? ''} />;
}

function ConfiguracoesSkeleton() {
  return (
    <div className="min-h-screen animate-pulse bg-[#F2F4F7] p-6">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="h-12 w-64 rounded-lg bg-white" />
        <div className="h-40 rounded-xl bg-white" />
        <div className="h-64 rounded-xl bg-white" />
      </div>
    </div>
  );
}

export default function ConfiguracoesPage() {
  return (
    <Suspense fallback={<ConfiguracoesSkeleton />}>
      <ConfiguracoesContent />
    </Suspense>
  );
}
