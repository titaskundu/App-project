-- Phase 5a: Bamboo (the time currency). The phone is the source of truth for the wallet (it
-- earns and spends offline); this table only mirrors every change for backup, stats and support.
-- id is made on the phone so a retried upload can't create a duplicate.

create table public.bamboo_events (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  ts timestamptz not null,
  source text not null check (source in (
    'brain_toll', 'muscle_toll', 'brain_practice', 'muscle_practice',
    'idle', 'midnight', 'migration', 'feed', 'limit_change'
  )),
  -- Change per kind: positive = earned, negative = spent.
  brain integer not null default 0 check (brain between -100000 and 100000),
  muscle integer not null default 0 check (muscle between -100000 and 100000),
  neutral integer not null default 0 check (neutral between -100000 and 100000),
  scope text check (scope is null or length(scope) <= 200),
  minutes integer not null default 0 check (minutes between 0 and 1440),
  detail jsonb not null default '{}'::jsonb
);
create index bamboo_events_user_ts on public.bamboo_events (user_id, ts desc);

alter table public.bamboo_events enable row level security;
create policy "own bamboo read" on public.bamboo_events for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "own bamboo insert" on public.bamboo_events for insert to authenticated
  with check ((select auth.uid()) = user_id);

-- The wallet itself is backed up as a user_state snapshot ('economy').
alter table public.user_state drop constraint if exists user_state_key_check;
alter table public.user_state add constraint user_state_key_check
  check (key in ('brain', 'muscle', 'blocker', 'economy'));
