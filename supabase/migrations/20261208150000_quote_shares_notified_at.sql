-- Applied to Supabase project "plinthwise-app" on 2026-12-08.
-- Set by the notify-accept edge function so the builder is emailed once per accepted share.
alter table public.quote_shares add column notified_at timestamptz;
