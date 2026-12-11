-- Testing aid: lets allow-listed tester accounts add Gems to themselves from the app (a dev-build-only
-- button in the Shop). The app hides the button in release builds, but that alone protects nothing
-- (anyone can call an RPC), so the server only pays accounts listed in gem_testers.
--
-- gem_testers has row-level security on and no policies: phones can't read or change it. Add or
-- remove testers with the Supabase CLI / SQL editor only, e.g.
--   insert into public.gem_testers (user_id, note) values ('<auth user id>', 'my test phone');
-- Remove every tester (or drop this function) before launch.

create table public.gem_testers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  note text check (note is null or length(note) <= 100),
  added_at timestamptz not null default now()
);
alter table public.gem_testers enable row level security;
revoke all on table public.gem_testers from anon, authenticated;

alter table public.gem_ledger drop constraint gem_ledger_reason_check;
alter table public.gem_ledger add constraint gem_ledger_reason_check check (reason in (
  'welcome', 'streak_7', 'streak_30', 'streak_100', 'buy_bamboo', 'buy_item', 'dev_grant'
));

-- Adds 1–1000 test Gems. Same request id again = no second payment. { balance, owned }
create function public.dev_grant_gems(req uuid, gems integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := public.gem_uid_locked();
begin
  if not exists (select 1 from public.gem_testers where user_id = uid) then
    raise exception 'not_a_tester';
  end if;
  if gems is null or gems < 1 or gems > 1000 then
    raise exception 'bad_amount';
  end if;
  if exists (select 1 from public.gem_ledger where id = req) then
    if not exists (select 1 from public.gem_ledger where id = req and user_id = uid and reason = 'dev_grant') then
      raise exception 'bad_request';
    end if;
  else
    insert into public.gem_ledger (id, user_id, delta, reason) values (req, uid, gems, 'dev_grant');
  end if;
  return public.gem_state_of(uid);
end;
$$;

revoke all on function public.dev_grant_gems(uuid, integer) from public, anon;
grant execute on function public.dev_grant_gems(uuid, integer) to authenticated;
