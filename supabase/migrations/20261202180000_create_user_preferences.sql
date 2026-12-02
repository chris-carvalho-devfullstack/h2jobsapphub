-- Cole todo este script em Supabase > SQL Editor > New query e execute.
-- Preferências individuais do H2 Jobs Hub, isoladas por usuário via RLS.

create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_font_scale text not null default 'standard',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_preferences_display_font_scale_check
    check (display_font_scale in ('standard', 'large', 'extra-large'))
);

alter table public.user_preferences enable row level security;

drop policy if exists "Users can read their own preferences"
  on public.user_preferences;
create policy "Users can read their own preferences"
  on public.user_preferences
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert their own preferences"
  on public.user_preferences;
create policy "Users can insert their own preferences"
  on public.user_preferences
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own preferences"
  on public.user_preferences;
create policy "Users can update their own preferences"
  on public.user_preferences
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select, insert, update on public.user_preferences to authenticated;

create or replace function public.set_user_preferences_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_user_preferences_updated_at
  on public.user_preferences;
create trigger set_user_preferences_updated_at
  before update on public.user_preferences
  for each row
  execute function public.set_user_preferences_updated_at();
