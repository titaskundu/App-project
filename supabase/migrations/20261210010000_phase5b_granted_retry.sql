-- Phase 5b fix: `granted` now means "paid by THIS request id", whether on this call or on an earlier
-- attempt whose answer got lost (timeout, app killed). Before, a retry with the same id answered
-- granted=false, so the phone never showed the welcome / streak card even though the Gems were paid.
-- Grants and ownership stay as they were (create or replace keeps them).

create or replace function public.claim_welcome(req uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := public.gem_uid_locked();
begin
  if not exists (select 1 from public.gem_ledger where user_id = uid and reason = 'welcome') then
    insert into public.gem_ledger (id, user_id, delta, reason) values (req, uid, 20, 'welcome');
  end if;
  return public.gem_state_of(uid) || jsonb_build_object('granted', exists (
    select 1 from public.gem_ledger where id = req and user_id = uid and reason = 'welcome'));
end;
$$;

create or replace function public.claim_streak(req uuid, days integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := public.gem_uid_locked();
  gems integer;
  why text;
begin
  gems := case days when 7 then 5 when 30 then 20 when 100 then 50 else null end;
  if gems is null then
    raise exception 'bad_milestone';
  end if;
  why := 'streak_' || days;
  if not exists (select 1 from public.gem_ledger where user_id = uid and reason = why) then
    insert into public.gem_ledger (id, user_id, delta, reason) values (req, uid, gems, why);
  end if;
  return public.gem_state_of(uid) || jsonb_build_object('granted', exists (
    select 1 from public.gem_ledger where id = req and user_id = uid and reason = why));
end;
$$;
