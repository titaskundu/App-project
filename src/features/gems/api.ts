import { randomUUID } from 'expo-crypto';
import { AppState } from 'react-native';

import { AppBlocker } from '@modules/app-blocker';

import { earnBamboo } from '@/features/economy/actions';
import { dayKey } from '@/features/economy/rules';
import { useEconomy } from '@/features/economy/store';
import { supabase } from '@/features/sync/supabase';
import { isAccountReady, onAccountReady } from '@/features/sync/sync';

import { advanceStreak, finalErrorOf, MILESTONES, type FinalError, type MilestoneDays } from './rules';
import { useGems, type PendingGemOp } from './store';

/**
 * Gems talk to the server (supabase/migrations/20261210000000_phase5b.sql). Every request gets a
 * phone-made id and waits in `pending` until the server answers, so a lost answer is simply sent
 * again later (the server recognises the id and doesn't charge or pay twice).
 */

const TIMEOUT_MS = 15_000;

/** Why a Gem request didn't go through. */
export type GemFailure =
  /** The server said no (e.g. not enough Gems). The request is dropped. */
  | { final: FinalError }
  /** No answer (offline, signed out, timeout). It stays queued and finishes on its own later. */
  | { final: null };

type GemStateRow = { balance?: unknown; owned?: unknown; granted?: unknown; bamboo?: unknown };

class GemError extends Error {
  constructor(
    message: string,
    readonly final: FinalError | null
  ) {
    super(message);
  }
}

async function rpc(fn: string, args: Record<string, unknown>): Promise<GemStateRow> {
  if (!supabase || !isAccountReady()) throw new GemError('offline', null);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const { data, error } = await supabase.rpc(fn, args).abortSignal(ctrl.signal);
    if (error) throw new GemError(error.message, finalErrorOf(error.message));
    return (data ?? {}) as GemStateRow;
  } catch (e) {
    if (e instanceof GemError) throw e;
    throw new GemError(e instanceof Error ? e.message : String(e), null);
  } finally {
    clearTimeout(timer);
  }
}

/** Saves the balance and owned items the server reported. */
function applyState(row: GemStateRow): void {
  const balance = typeof row.balance === 'number' && Number.isFinite(row.balance) ? Math.max(0, Math.round(row.balance)) : null;
  const owned = Array.isArray(row.owned) ? row.owned.filter((x): x is string => typeof x === 'string') : null;
  useGems.setState((s) => ({ balance: balance ?? s.balance, owned: owned ?? s.owned }));
}

function dropOp(id: string): void {
  useGems.setState((s) => ({ pending: s.pending.filter((p) => p.id !== id) }));
}

/** Sends one queued request. Throws GemError when it didn't go through. */
async function send(op: PendingGemOp): Promise<GemStateRow> {
  let row: GemStateRow;
  try {
    if (op.kind === 'welcome') row = await rpc('claim_welcome', { req: op.id });
    else if (op.kind === 'streak') row = await rpc('claim_streak', { req: op.id, days: op.days });
    else if (op.kind === 'bamboo') row = await rpc('buy_bamboo', { req: op.id, gems: op.gems });
    else row = await rpc('buy_item', { req: op.id, item: op.item });
  } catch (e) {
    // A "no" from the server is final: forget the request. Anything else: try again later.
    if (e instanceof GemError && e.final) dropOp(op.id);
    throw e;
  }
  applyState(row);
  if (op.kind === 'welcome' && row.granted === true) useGems.setState({ welcomeCard: true });
  if (op.kind === 'streak' && row.granted === true) {
    const m = MILESTONES.find((x) => x.days === op.days);
    if (m) useGems.setState({ streakCard: { days: m.days, gems: m.gems } });
  }
  if (op.kind === 'bamboo') {
    const bamboo = typeof row.bamboo === 'number' ? Math.max(0, Math.round(row.bamboo)) : 0;
    // The same request can be answered twice (a retry raced the first send): only the first
    // answer, while the request is still queued, adds the Bamboo. Check + drop + add run together.
    const stillQueued = useGems.getState().pending.some((p) => p.id === op.id);
    dropOp(op.id);
    if (stillQueued && bamboo > 0) earnBamboo('neutral', bamboo, 'gems', { gems: op.gems, req: op.id });
  } else {
    dropOp(op.id);
  }
  return row;
}

let flushing: Promise<void> | null = null;

/** Sends everything queued, then refreshes the balance. Safe to call any time. */
export function flushGems(): Promise<void> {
  if (flushing) return flushing;
  flushing = (async () => {
    try {
      for (const op of [...useGems.getState().pending]) {
        try {
          await send(op);
        } catch (e) {
          if (!(e instanceof GemError) || !e.final) return; // offline: stop, retry later
        }
      }
      applyState(await rpc('gem_state', {}));
    } catch {
      // offline: the cached balance stays
    } finally {
      flushing = null;
    }
  })();
  return flushing;
}

/** Queues a request and sends it now. Resolves with the server's answer or why it failed. */
async function request(op: PendingGemOp): Promise<{ ok: true; row: GemStateRow } | { ok: false; why: GemFailure }> {
  useGems.setState((s) => ({ pending: [...s.pending, op] }));
  await flushing?.catch(() => {});
  try {
    const row = await send(op);
    return { ok: true, row };
  } catch (e) {
    return { ok: false, why: { final: e instanceof GemError ? e.final : null } };
  }
}

/** Gems → Bamboo bundle. On success the Bamboo is already in the wallet. */
export async function buyBamboo(gems: number) {
  return request({ id: randomUUID(), kind: 'bamboo', gems });
}

/** Buys a shop item with Gems. */
export async function buyGemItem(item: string) {
  return request({ id: randomUUID(), kind: 'item', item });
}

/** Asks for the welcome gift once per phone (the server pays it once per account). */
export function askWelcome(): void {
  const s = useGems.getState();
  if (s.welcomeAsked) return;
  useGems.setState({ welcomeAsked: true, pending: [...s.pending, { id: randomUUID(), kind: 'welcome' }] });
}

/**
 * Counts finished days into the under-limit streak (from the blocker's day summaries) and queues
 * the Gems for any milestone reached. Call with the midnight bonus check.
 */
export function updateStreak(now = Date.now()): void {
  let days;
  try {
    days = AppBlocker.getEconomy().days;
  } catch {
    return;
  }
  const e = useEconomy.getState();
  const { streak, reached } = advanceStreak(e.streak, days, dayKey(now));
  const fresh = reached.filter((d) => !e.milestones.includes(d));
  if (streak.count === e.streak.count && streak.lastDay === e.streak.lastDay && fresh.length === 0) return;
  useEconomy.setState({ streak, milestones: [...e.milestones, ...fresh] });
  if (fresh.length) {
    const ops: PendingGemOp[] = fresh.map((days: MilestoneDays) => ({ id: randomUUID(), kind: 'streak', days }));
    useGems.setState((s) => ({ pending: [...s.pending, ...ops] }));
    void flushGems();
  }
}

let started = false;

/** Starts Gem syncing once (root layout): on sign-in and whenever the app comes to the front. */
export function startGems(): void {
  if (started) return;
  started = true;
  onAccountReady(() => {
    askWelcome();
    void flushGems();
  });
  AppState.addEventListener('change', (s) => {
    if (s === 'active') void flushGems();
  });
}
