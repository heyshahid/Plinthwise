-- Applied to Supabase project "plinthwise-app" on 2026-12-08.
alter table public.estimate_items add column params jsonb not null default '{}'::jsonb;
alter table public.estimate_items drop constraint estimate_items_kind_check;
alter table public.estimate_items add constraint estimate_items_kind_check check (kind in ('slab', 'wall', 'plaster', 'paint', 'tiles', 'steel', 'electric'));
