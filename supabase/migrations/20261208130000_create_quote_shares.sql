-- Applied to Supabase project "plinthwise-app" on 2026-12-08.
-- Quote share links: the owner publishes a frozen copy (snapshot) of a quotation; the client opens
-- it by its unguessable id and can accept it. Clients never touch the table directly: they go
-- through two security-definer functions that expose one row and one action only.
create table public.quote_shares (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  project_id text not null check (char_length(project_id) <= 64),
  snapshot jsonb not null check (pg_column_size(snapshot) <= 1000000),
  status text not null default 'sent' check (status in ('sent', 'accepted', 'withdrawn')),
  valid_until date,
  accepted_name text check (char_length(accepted_name) <= 120),
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index quote_shares_owner_project on public.quote_shares (owner_id, project_id);

alter table public.quote_shares enable row level security;
create policy "Owners read their shares" on public.quote_shares
  for select to authenticated using (owner_id = (select auth.uid()));
create policy "Owners create their shares" on public.quote_shares
  for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "Owners update their shares" on public.quote_shares
  for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "Owners delete their shares" on public.quote_shares
  for delete to authenticated using (owner_id = (select auth.uid()));

-- Public read of one share by id. Returns only what the client page needs.
create or replace function public.get_quote_share(share_id uuid)
returns table (snapshot jsonb, status text, valid_until date, accepted_name text, accepted_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select s.snapshot, s.status, s.valid_until, s.accepted_name, s.accepted_at
  from public.quote_shares s
  where s.id = share_id and s.status <> 'withdrawn';
$$;

-- Public accept: only a 'sent', unexpired share can be accepted, once.
create or replace function public.accept_quote_share(share_id uuid, client_name text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  result text;
begin
  if client_name is null or char_length(btrim(client_name)) not between 2 and 120 then
    raise exception 'Enter your name (2 to 120 characters).';
  end if;
  update public.quote_shares s
    set status = 'accepted', accepted_name = btrim(client_name), accepted_at = now(), updated_at = now()
    where s.id = share_id and s.status = 'sent' and (s.valid_until is null or s.valid_until >= current_date)
    returning s.status into result;
  if result is null then
    raise exception 'This quotation can no longer be accepted.';
  end if;
  return result;
end;
$$;

revoke all on function public.get_quote_share(uuid) from public;
revoke all on function public.accept_quote_share(uuid, text) from public;
grant execute on function public.get_quote_share(uuid) to anon, authenticated;
grant execute on function public.accept_quote_share(uuid, text) to anon, authenticated;
