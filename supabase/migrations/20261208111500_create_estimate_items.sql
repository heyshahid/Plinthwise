-- Applied to Supabase project "plinthwise-app" (ref gxprkmawrieksbdnrstd) on 2026-12-08.
create table public.estimate_items (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  kind text not null check (kind in ('slab', 'wall', 'paint')),
  label text not null check (char_length(label) between 1 and 80),
  length_m numeric not null check (length_m >= 0),
  width_m numeric not null check (width_m >= 0),
  thickness_m numeric not null check (thickness_m >= 0),
  openings_m2 numeric check (openings_m2 >= 0),
  coats integer check (coats between 1 and 10),
  waste_pct numeric not null check (waste_pct >= 0 and waste_pct <= 100),
  rate numeric not null check (rate >= 0),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index estimate_items_owner_updated_idx on public.estimate_items (owner_id, updated_at desc);
create index estimate_items_project_idx on public.estimate_items (project_id);

alter table public.estimate_items enable row level security;

create policy "Owners read their items" on public.estimate_items
  for select to authenticated using ((select auth.uid()) = owner_id);
create policy "Owners add items to their projects" on public.estimate_items
  for insert to authenticated with check (
    (select auth.uid()) = owner_id
    and exists (select 1 from public.projects p where p.id = project_id and p.owner_id = (select auth.uid()))
  );
create policy "Owners update their items" on public.estimate_items
  for update to authenticated using ((select auth.uid()) = owner_id) with check (
    (select auth.uid()) = owner_id
    and exists (select 1 from public.projects p where p.id = project_id and p.owner_id = (select auth.uid()))
  );
create policy "Owners delete their items" on public.estimate_items
  for delete to authenticated using ((select auth.uid()) = owner_id);
