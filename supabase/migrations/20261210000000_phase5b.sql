-- Phase 5b: Gems (the premium currency) and the shop.
--
-- Unlike Bamboo, Gems live on the server: the phone can read its own balance but can never write
-- the ledger directly. Every change goes through the functions below, which
--   * take a per-user lock, so two quick taps can't spend the same Gems twice,
--   * refuse to let the balance go below 0,
--   * use an id made on the phone, so a retried request (lost answer) never charges twice,
--   * pay each free reward (welcome, 7/30/100-day streaks) at most once per account.
-- Real-money Gem purchases arrive in Phase 7 (reason 'purchase', credited by a verified webhook).

create table public.gem_ledger (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  ts timestamptz not null default now(),
  delta integer not null check (delta between -100000 and 100000 and delta <> 0),
  reason text not null check (reason in (
    'welcome', 'streak_7', 'streak_30', 'streak_100', 'buy_bamboo', 'buy_item'
  )),
  ref text check (ref is null or length(ref) <= 100)
);
create index gem_ledger_user_ts on public.gem_ledger (user_id, ts desc);
-- Free rewards: once per account.
create unique index gem_ledger_once on public.gem_ledger (user_id, reason)
  where reason in ('welcome', 'streak_7', 'streak_30', 'streak_100');

alter table public.gem_ledger enable row level security;
create policy "own gems read" on public.gem_ledger for select to authenticated
  using ((select auth.uid()) = user_id);
-- No insert/update/delete policies: only the functions below write here.

-- The server's price list for shop items bought with Gems. The phone's catalog
-- (src/features/shop/catalog.ts) must match it; a unit test compares the two.
create table public.shop_gem_items (
  id text primary key check (id ~ '^[a-z0-9_]{2,40}$'),
  kind text not null check (kind in ('banner', 'frame', 'theme')),
  gems integer not null check (gems between 1 and 10000)
);
alter table public.shop_gem_items enable row level security;
create policy "gem items readable" on public.shop_gem_items for select to authenticated using (true);

insert into public.shop_gem_items (id, kind, gems) values
  ('banner_sunrise', 'banner', 20),
  ('banner_ocean', 'banner', 25),
  ('banner_night', 'banner', 40),
  ('banner_aurora', 'banner', 60),
  ('frame_violet', 'frame', 20),
  ('frame_double', 'frame', 30),
  ('frame_rainbow', 'frame', 40),
  ('frame_aurora', 'frame', 60),
  ('theme_lavender', 'theme', 30),
  ('theme_sunny', 'theme', 40),
  ('theme_forest', 'theme', 50);

-- Shop items bought with Gems (items bought with Bamboo are kept on the phone and in its backup).
create table public.owned_items (
  user_id uuid not null references auth.users (id) on delete cascade,
  item_id text not null references public.shop_gem_items (id),
  ts timestamptz not null default now(),
  primary key (user_id, item_id)
);
alter table public.owned_items enable row level security;
create policy "own items read" on public.owned_items for select to authenticated
  using ((select auth.uid()) = user_id);

-- Bamboo events: Bamboo bought with Gems, and Bamboo spent in the shop.
alter table public.bamboo_events drop constraint if exists bamboo_events_source_check;
alter table public.bamboo_events add constraint bamboo_events_source_check check (source in (
  'brain_toll', 'muscle_toll', 'brain_practice', 'muscle_practice',
  'idle', 'midnight', 'migration', 'feed', 'limit_change', 'gems', 'shop'
));

-- ---- helpers (not callable by users) -----------------------------------------------------------

create function public.gem_uid_locked()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not_signed_in';
  end if;
  -- One Gem change at a time per user (released at the end of the transaction).
  perform pg_advisory_xact_lock(hashtextextended('gems:' || uid::text, 0));
  return uid;
end;
$$;

create function public.gem_balance_of(uid uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(delta), 0)::integer from public.gem_ledger where user_id = uid;
$$;

create function public.gem_state_of(uid uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'balance', public.gem_balance_of(uid),
    'owned', coalesce((select jsonb_agg(item_id order by item_id) from public.owned_items where user_id = uid), '[]'::jsonb)
  );
$$;

revoke all on function public.gem_uid_locked() from public, anon, authenticated;
revoke all on function public.gem_balance_of(uuid) from public, anon, authenticated;
revoke all on function public.gem_state_of(uuid) from public, anon, authenticated;

-- ---- functions the app calls -------------------------------------------------------------------

-- { balance, owned: [item ids] }
create function public.gem_state()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not_signed_in';
  end if;
  return public.gem_state_of(auth.uid());
end;
$$;

-- 20 welcome Gems, once per account. { balance, owned, granted } (granted = paid by this call).
create function public.claim_welcome(req uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := public.gem_uid_locked();
  granted boolean := false;
begin
  if not exists (select 1 from public.gem_ledger where user_id = uid and reason = 'welcome') then
    insert into public.gem_ledger (id, user_id, delta, reason) values (req, uid, 20, 'welcome');
    granted := true;
  end if;
  return public.gem_state_of(uid) || jsonb_build_object('granted', granted);
end;
$$;

-- Under-limit streak milestone (7 / 30 / 100 days → 5 / 20 / 50 Gems), once per account each.
-- The phone works out the streak (usage data only exists there). { balance, owned, granted }
create function public.claim_streak(req uuid, days integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := public.gem_uid_locked();
  gems integer;
  why text;
  granted boolean := false;
begin
  gems := case days when 7 then 5 when 30 then 20 when 100 then 50 else null end;
  if gems is null then
    raise exception 'bad_milestone';
  end if;
  why := 'streak_' || days;
  if not exists (select 1 from public.gem_ledger where user_id = uid and reason = why) then
    insert into public.gem_ledger (id, user_id, delta, reason) values (req, uid, gems, why);
    granted := true;
  end if;
  return public.gem_state_of(uid) || jsonb_build_object('granted', granted);
end;
$$;

-- Gems → Bamboo bundles (1 Gem = 2 Bamboo): 15 → 30, 30 → 60, 60 → 120.
-- { balance, owned, bamboo } where bamboo is what the phone should add (also on a retry of req).
create function public.buy_bamboo(req uuid, gems integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := public.gem_uid_locked();
  done public.gem_ledger;
begin
  select * into done from public.gem_ledger where id = req and user_id = uid;
  if found then
    if done.reason <> 'buy_bamboo' then
      raise exception 'bad_request';
    end if;
    return public.gem_state_of(uid) || jsonb_build_object('bamboo', -done.delta * 2);
  end if;
  if gems not in (15, 30, 60) then
    raise exception 'bad_bundle';
  end if;
  if public.gem_balance_of(uid) < gems then
    raise exception 'not_enough_gems';
  end if;
  insert into public.gem_ledger (id, user_id, delta, reason, ref) values (req, uid, -gems, 'buy_bamboo', (gems * 2)::text);
  return public.gem_state_of(uid) || jsonb_build_object('bamboo', gems * 2);
end;
$$;

-- Buys a shop item with Gems. Owning it already (or a retry of req) charges nothing.
-- { balance, owned }
create function public.buy_item(req uuid, item text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := public.gem_uid_locked();
  price integer;
begin
  select gems into price from public.shop_gem_items where id = item;
  if price is null then
    raise exception 'unknown_item';
  end if;
  if exists (select 1 from public.owned_items where user_id = uid and item_id = item)
     or exists (select 1 from public.gem_ledger where id = req and user_id = uid) then
    return public.gem_state_of(uid);
  end if;
  if public.gem_balance_of(uid) < price then
    raise exception 'not_enough_gems';
  end if;
  insert into public.gem_ledger (id, user_id, delta, reason, ref) values (req, uid, -price, 'buy_item', item);
  insert into public.owned_items (user_id, item_id) values (uid, item);
  return public.gem_state_of(uid);
end;
$$;

revoke all on function public.gem_state() from public, anon;
revoke all on function public.claim_welcome(uuid) from public, anon;
revoke all on function public.claim_streak(uuid, integer) from public, anon;
revoke all on function public.buy_bamboo(uuid, integer) from public, anon;
revoke all on function public.buy_item(uuid, text) from public, anon;
grant execute on function public.gem_state() to authenticated;
grant execute on function public.claim_welcome(uuid) to authenticated;
grant execute on function public.claim_streak(uuid, integer) to authenticated;
grant execute on function public.buy_bamboo(uuid, integer) to authenticated;
grant execute on function public.buy_item(uuid, text) to authenticated;
