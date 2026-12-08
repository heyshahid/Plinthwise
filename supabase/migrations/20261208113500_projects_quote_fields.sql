-- Applied to Supabase project "plinthwise-app" on 2026-12-08.
alter table public.projects
  add column client_name text check (char_length(client_name) <= 120),
  add column client_contact text check (char_length(client_contact) <= 300),
  add column quote_notes text check (char_length(quote_notes) <= 2000),
  add column quote_valid_days integer check (quote_valid_days between 1 and 365);
