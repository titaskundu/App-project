import { dayKey } from '@/features/economy/rules';

/**
 * Turns the rows the app uploads (and can read back from the account) into Stats rows. New events,
 * rows still waiting to upload and the account's history all have this one shape, and each keeps
 * its id, so filling Stats twice never counts anything twice. Pure, unit-tested.
 */

/** Bamboo that was really earned. Not counted: fed, spent, bought with Gems, moved over in 5a. */
export const EARNED_SOURCES = ['brain_toll', 'brain_practice', 'muscle_toll', 'muscle_practice', 'idle', 'midnight'] as const;

export type AnswerStat = {
  id: string;
  ts: number;
  mode: string;
  area: string;
  subskill: string;
  difficulty: number;
  correct: boolean;
  ms: number;
  fast: boolean;
};
export type SetStat = { id: string; ts: number; exercise: string; reps: number; full: number };
/** Where a day's Bamboo came from. */
export type FarmKind = 'brain' | 'muscle' | 'idle' | 'midnight';
export type FarmStat = { id: string; ts: number; day: string; kind: FarmKind; amount: number };

export type StatRow =
  | { type: 'answer'; row: AnswerStat }
  | { type: 'set'; row: SetStat }
  | { type: 'farm'; row: FarmStat };

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** The Stats row for an uploaded row, or null when Stats doesn't use it. */
export function statRow(table: string, p: Record<string, unknown>): StatRow | null {
  const id = typeof p.id === 'string' ? p.id : '';
  const ts = typeof p.ts === 'string' ? Date.parse(p.ts) : NaN;
  if (!id || !Number.isFinite(ts)) return null;
  const detail = (typeof p.detail === 'object' && p.detail !== null ? p.detail : {}) as Record<string, unknown>;

  if (table === 'answers') {
    const ms = num(p.ms);
    const difficulty = num(p.difficulty);
    if (typeof p.area !== 'string' || typeof p.subskill !== 'string' || ms === null || difficulty === null) return null;
    return {
      type: 'answer',
      row: {
        id,
        ts,
        mode: String(p.mode ?? ''),
        area: p.area,
        subskill: p.subskill,
        difficulty,
        correct: p.correct === true,
        ms,
        fast: p.fast === true,
      },
    };
  }
  if (table === 'toll_events') {
    const reps = num(detail.reps);
    if (p.kind !== 'muscle' || typeof detail.exercise !== 'string' || !reps || reps <= 0) return null;
    const full = Math.min(reps, Math.max(0, num(detail.fullReps) ?? 0));
    return { type: 'set', row: { id, ts, exercise: detail.exercise, reps, full } };
  }
  if (table === 'bamboo_events') {
    const source = String(p.source ?? '');
    if (!(EARNED_SOURCES as readonly string[]).includes(source)) return null;
    const amount = (num(p.brain) ?? 0) + (num(p.muscle) ?? 0) + (num(p.neutral) ?? 0);
    if (amount <= 0) return null;
    // The midnight bonus is for the day it rewards, not the morning it was handed out.
    const day = source === 'midnight' && typeof detail.day === 'string' && DAY_RE.test(detail.day) ? detail.day : dayKey(ts);
    const kind: FarmKind = source.startsWith('brain') ? 'brain' : source.startsWith('muscle') ? 'muscle' : (source as 'idle' | 'midnight');
    return { type: 'farm', row: { id, ts, day, kind, amount } };
  }
  return null;
}

export type FarmDay = Record<FarmKind, number> & { total: number };

/** Earned Bamboo per day, split by where it came from. */
export function farmByDay(rows: Pick<FarmStat, 'day' | 'kind' | 'amount'>[]): Record<string, FarmDay> {
  const out: Record<string, FarmDay> = {};
  for (const r of rows) {
    const d = (out[r.day] ??= { brain: 0, muscle: 0, idle: 0, midnight: 0, total: 0 });
    d[r.kind] += r.amount;
    d.total += r.amount;
  }
  return out;
}

/** Heatmap shade: 0 (nothing), 1 (1–14), 2 (15–29), 3 (30–59), 4 (60+). */
export function shade(total: number): 0 | 1 | 2 | 3 | 4 {
  if (total <= 0) return 0;
  if (total < 15) return 1;
  if (total < 30) return 2;
  return total < 60 ? 3 : 4;
}
