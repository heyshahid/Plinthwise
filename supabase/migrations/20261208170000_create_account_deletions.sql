-- Applied to Supabase project "plinthwise-app" on 2026-12-08.
-- Why people delete their accounts. Written only by the "account" edge function (service role);
-- no API access for anyone. Kept after the user is gone, so no foreign key to auth.users.
create table public.account_deletions (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  email text,
  plan text,                 -- free / pro at the time of deletion
  reason text not null,      -- one of the fixed choices shown in the app
  details text,              -- optional free text, max 1000 characters
  created_at timestamptz not null default now()
);
alter table public.account_deletions enable row level security;
