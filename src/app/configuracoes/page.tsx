import { redirect } from 'next/navigation';
import { createSupabaseServer } from '@/lib/supabase/server';
import { SettingsClient } from '@/components/settings/SettingsClient';

export default async function ConfiguracoesPage() {
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  return <SettingsClient userEmail={user.email ?? ''} />;
}
