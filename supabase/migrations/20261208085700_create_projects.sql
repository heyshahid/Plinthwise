-- Applied to Supabase project "plinthwise-app" (ref gxprkmawrieksbdnrstd, eu-central-1 Frankfurt) on 2026-12-08.
create table public.projects (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  country text not null,
  currency text,
  units text check (units in ('metric', 'imperial')),
  tax_percent numeric check (tax_percent >= 0 and tax_percent <= 100),
  area_unit text,
  volume_unit text,
  money_format text,
  status text not null default 'active' check (status in ('active', 'archived')),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index projects_owner_updated_idx on public.projects (owner_id, updated_at desc);

alter table public.projects enable row level security;

create policy "Owners read their projects" on public.projects
  for select to authenticated using ((select auth.uid()) = owner_id);
create policy "Owners add their projects" on public.projects
  for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "Owners update their projects" on public.projects
  for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "Owners delete their projects" on public.projects
  for delete to authenticated using ((select auth.uid()) = owner_id);
