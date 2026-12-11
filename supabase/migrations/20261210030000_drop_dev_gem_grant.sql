-- Removes the testing aid from 20261210020000_dev_gem_grant.sql: the dev_grant_gems function (which
-- could add Gems) and the gem_testers allow-list. After this, Gems can only come from the welcome
-- gift and streak milestones again.
--
-- 'dev_grant' stays an allowed ledger reason only so the test rows already in the owner's ledger
-- remain valid. Nothing can write it any more: phones have no insert rights on gem_ledger and no
-- function uses that reason.

drop function if exists public.dev_grant_gems(uuid, integer);
drop table if exists public.gem_testers;
