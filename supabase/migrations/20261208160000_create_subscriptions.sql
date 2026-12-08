-- Applied to Supabase project "plinthwise-app" on 2026-12-08.
-- Paddle subscriptions, written only by the paddle-webhook edge function (service role).
-- Users can read their own rows; nobody can write through the API.
create table public.subscriptions (
  id text primary key,                       -- Paddle subscription id (sub_...)
  owner_id uuid not null references auth.users (id) on delete cascade,
  paddle_customer_id text,
  status text not null,                      -- active, trialing, past_due, paused, canceled
  price_id text,
  billing_interval text,                     -- monthly / yearly
  current_period_end timestamptz,
  cancel_at timestamptz,                     -- set when a cancellation is scheduled
  last_event_at timestamptz not null,        -- ignore older webhook events
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index subscriptions_owner on public.subscriptions (owner_id);
alter table public.subscriptions enable row level security;
create policy "Owners read their subscriptions" on public.subscriptions
  for select to authenticated using (owner_id = (select auth.uid()));
