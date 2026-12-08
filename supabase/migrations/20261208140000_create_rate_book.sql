-- Applied to Supabase project "plinthwise-app" on 2026-12-08.
-- The user's own rates per catalogue item and quality tier. The app's key is
-- "currency|unit label|item id", unique per owner, so the primary key is (owner_id, id).
create table public.rate_book (
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (char_length(id) <= 200),
  item_id text not null check (char_length(item_id) <= 80),
  currency text not null check (char_length(currency) <= 8),
  unit_label text not null check (char_length(unit_label) <= 20),
  economy numeric check (economy >= 0),
  standard numeric check (standard >= 0),
  luxury numeric check (luxury >= 0),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (owner_id, id)
);
alter table public.rate_book enable row level security;
create policy "Owners read their rates" on public.rate_book
  for select to authenticated using (owner_id = (select auth.uid()));
create policy "Owners add their rates" on public.rate_book
  for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "Owners update their rates" on public.rate_book
  for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "Owners delete their rates" on public.rate_book
  for delete to authenticated using (owner_id = (select auth.uid()));
