-- Applied to Supabase project "plinthwise-app" on 2026-12-08.
-- Suggestion box: anyone can send, nobody can read through the API (read in the dashboard).
create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid default auth.uid() references auth.users (id) on delete set null,
  kind text not null default 'idea' check (kind in ('idea', 'problem', 'other')),
  message text not null check (char_length(message) between 3 and 2000),
  email text check (char_length(email) <= 200),
  page text check (char_length(page) <= 200),
  app_version text check (char_length(app_version) <= 40),
  created_at timestamptz not null default now()
);
alter table public.feedback enable row level security;
create policy "Anyone can send feedback" on public.feedback
  for insert to anon, authenticated
  with check (user_id is null or user_id = (select auth.uid()));
