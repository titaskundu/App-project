import Storage from 'expo-sqlite/kv-store';

import { AppBlocker } from '@modules/app-blocker';

import { todayKey } from '@/features/brain/store';
import type { BambooSource } from '@/features/sync/outbox';
import { queueBambooEvent } from '@/features/sync/sync';

import {
  addFed,
  addWallets,
  bumpWeek,
  dayKey,
  FREE_DAYS,
  idlePile,
  limitPrice,
  midnightBonus,
  only,
  subWallets,
  takePreferring,
  takeProportional,
  total,
  TOLL_BAMBOO,
  unclaimedDays,
  type Kind,
  type LimitPrice,
  type Wallet,
} from './rules';
import { useEconomy } from './store';

/**
 * Everything that changes the Bamboo wallet. Each change is saved on the phone at once and queued
 * for upload (bamboo_events), so it all works offline.
 */

function record(source: BambooSource, delta: Wallet, extra: { scope?: string; minutes?: number; detail?: Record<string, unknown> } = {}) {
  try {
    queueBambooEvent({ source, delta, ...extra });
  } catch {
    // Syncing is a nice-to-have; never let it break a toll.
  }
}

/** Adds earned Bamboo of one kind. */
export function earnBamboo(kind: Kind, amount: number, source: BambooSource, detail?: Record<string, unknown>): void {
  const n = Math.max(0, Math.round(amount));
  if (n === 0) return;
  useEconomy.setState((s) => ({ wallet: addWallets(s.wallet, only(kind, n)), earnedTotal: s.earnedTotal + n }));
  record(source, only(kind, n), { detail });
}

/** Moves `taken` out of the wallet as food for `scope` (1 Bamboo = 1 minute today). */
function feedTaken(scope: string, taken: Wallet, countToll: boolean): void {
  const n = total(taken);
  const day = dayKey(Date.now());
  useEconomy.setState((s) => ({
    wallet: subWallets(s.wallet, taken),
    fedDays: addFed(s.fedDays, day, taken),
    fedTotal: s.fedTotal + n,
  }));
  AppBlocker.grantMinutes(scope, n, countToll);
  record('feed', subWallets({ brain: 0, muscle: 0, neutral: 0 }, taken), { scope, minutes: n });
}

/**
 * Feeds `amount` Bamboo to a scope (Toll screen, "Feed more"): taken from all kinds in proportion
 * to what's held. Returns false when there isn't enough.
 */
export function feedBamboo(scope: string, amount: number): boolean {
  const taken = takeProportional(useEconomy.getState().wallet, amount);
  if (!taken || total(taken) === 0) return false;
  feedTaken(scope, taken, false);
  return true;
}

/**
 * A passed toll: earns its Bamboo, then feeds the standard 10 straight away from what it just
 * earned (so a Brain toll feeds Brain Bamboo). Counts as a toll (the next one gets bigger).
 */
export function payTollWithBamboo(scope: string, kind: Kind, earned: number, source: BambooSource, detail?: Record<string, unknown>): void {
  earnBamboo(kind, earned, source, detail);
  if (!scope) return;
  const taken = takePreferring(useEconomy.getState().wallet, kind, Math.min(TOLL_BAMBOO, earned));
  if (taken) feedTaken(scope, taken, true);
}

/**
 * Spends Bamboo on something that isn't time (a shop item): taken in proportion from all kinds,
 * and not counted as fed, so it doesn't shape the panda. Returns false when there isn't enough.
 */
export function spendBamboo(amount: number, source: BambooSource, detail?: Record<string, unknown>): boolean {
  const n = Math.max(0, Math.round(amount));
  if (n === 0) return true;
  const taken = takeProportional(useEconomy.getState().wallet, n);
  if (!taken) return false;
  useEconomy.setState((s) => ({ wallet: subWallets(s.wallet, taken) }));
  record(source, subWallets({ brain: 0, muscle: 0, neutral: 0 }, taken), { detail });
  return true;
}

/** Bamboo waiting in the idle pile right now. */
export function idlePileNow(): number {
  try {
    return idlePile(AppBlocker.getEconomy().idleMs);
  } catch {
    return 0;
  }
}

/** Collects the idle pile; returns how much was collected. */
export function collectIdle(): number {
  const pile = idlePileNow();
  if (pile <= 0) return 0;
  AppBlocker.takeIdle(pile);
  earnBamboo('neutral', pile, 'idle');
  return pile;
}

/**
 * Gives the midnight bonus for finished days not yet claimed (the blocker keeps the last 7).
 * Remembers the newest one for Home's "yesterday" card. Returns the Bamboo given.
 */
export function claimMidnightBonus(now = Date.now()): number {
  let days;
  try {
    days = AppBlocker.getEconomy().days;
  } catch {
    return 0;
  }
  const s = useEconomy.getState();
  const todo = unclaimedDays(days, s.claimedDays, dayKey(now));
  if (todo.length === 0) return 0;
  let given = 0;
  let last: { day: string; unusedMinutes: number; bamboo: number } | null = null;
  for (const d of todo) {
    const b = midnightBonus(d);
    if (b.bamboo > 0) earnBamboo('neutral', b.bamboo, 'midnight', { day: d.day, unusedMinutes: b.unusedMinutes });
    given += b.bamboo;
    last = { day: d.day, ...b };
  }
  useEconomy.setState((st) => ({
    claimedDays: [...st.claimedDays, ...todo.map((d) => d.day)].slice(-14),
    lastBonus: last && last.bamboo > 0 ? { ...last, seen: false } : st.lastBonus,
  }));
  return given;
}

export function dismissBonus(): void {
  useEconomy.setState((s) => (s.lastBonus ? { lastBonus: { ...s.lastBonus, seen: true } } : {}));
}

/** What changing limits from `before` to `after` costs right now. */
export function priceOfLimitChange(before: Record<string, number>, after: Record<string, number>, now = Date.now()): LimitPrice {
  const s = useEconomy.getState();
  return limitPrice(before, after, now, s.freeUntil ?? now + FREE_DAYS * 86_400_000, s.week);
}

/**
 * Pays for a limit change (call right before saving it). Free changes cost nothing. Returns false
 * when there isn't enough Bamboo (then don't save).
 */
export function payForLimitChange(before: Record<string, number>, after: Record<string, number>, now = Date.now()): boolean {
  const price = priceOfLimitChange(before, after, now);
  if (price.changes === 0 || price.free) return true;
  const taken = takeProportional(useEconomy.getState().wallet, price.cost);
  if (!taken) return false;
  useEconomy.setState((s) => ({ wallet: subWallets(s.wallet, taken), week: bumpWeek(s.week, now, price.changes) }));
  record('limit_change', subWallets({ brain: 0, muscle: 0, neutral: 0 }, taken), { detail: { changes: price.changes } });
  return true;
}

/**
 * Once per launch (root layout): starts the free days for a new setup and turns today's old
 * banked practice minutes into neutral Bamboo (one time, Phase 5a migration).
 */
export function initEconomy(bankedMinutesToday: number, now = Date.now()): void {
  const s = useEconomy.getState();
  if (s.freeUntil === null) useEconomy.setState({ freeUntil: now + FREE_DAYS * 86_400_000 });
  if (!s.migrated) {
    useEconomy.setState({ migrated: true });
    if (bankedMinutesToday > 0) earnBamboo('neutral', bankedMinutesToday, 'migration');
  }
}

/** Today's banked practice minutes from before Phase 5a (read once from the old Brain store data). */
export function oldBankedMinutes(): number {
  try {
    const raw = Storage.getItemSync('mms-brain');
    const bank = raw ? (JSON.parse(raw) as { state?: { bank?: { day?: string; minutes?: number } } }).state?.bank : undefined;
    return bank && bank.day === todayKey() && typeof bank.minutes === 'number' ? Math.max(0, Math.round(bank.minutes)) : 0;
  } catch {
    return 0;
  }
}
