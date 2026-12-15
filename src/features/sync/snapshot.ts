import { AREA_IDS } from '@/features/brain/areas';
import { validateQuestions } from '@/features/brain/pack/validate';
import type { Ratings } from '@/features/brain/rating';
import { REVIEW_GAPS, REVIEW_MAX, type ReviewItem } from '@/features/brain/review';
import type { Area } from '@/features/brain/types';
import { FED_DAYS_KEEP, KINDS, type Wallet } from '@/features/economy/rules';
import type { EconomyData } from '@/features/economy/store';
import { MILESTONES } from '@/features/gems/rules';
import { itemById, type Equipped, type ItemKind } from '@/features/shop/catalog';
import type { Calibration, Exercise } from '@/features/muscle/types';
import type { TimeBackup } from '@/features/stats/store';
import type { Baseline, Reclaimed } from '@/features/stats/time';

/**
 * Backup snapshots of the phone's stores (pure, unit-tested). They're uploaded to
 * `user_state` a few seconds after a change and read back on a new phone. Reading is defensive:
 * anything that doesn't look right is dropped rather than restored.
 */
export type StateKey = 'brain' | 'muscle' | 'blocker' | 'economy';

export type BrainSnapshot = {
  areas: Area[];
  ratings: Ratings;
  calibrated: boolean;
  fastAnswers: number;
  seen: string[];
  /** Mistake review (added in Phase 4b; missing in older backups). */
  answered?: number;
  review?: ReviewItem[];
};

type Totals = Record<Exercise, { reps: number; full: number }>;

export type MuscleSnapshot = {
  calibration: Calibration;
  checked: Exercise[];
  lastExercise: Exercise;
  totals: Totals;
};

/** scope ("pkg" or "pkg:short") → daily limit in minutes. */
export type BlockerSnapshot = {
  targets: Record<string, number>;
  /** "Before limits" averages and time won back per day (Phase 6b; missing in older backups). */
  time?: TimeBackup;
};

export type Backup = {
  brain?: BrainSnapshot;
  muscle?: MuscleSnapshot;
  blocker?: BlockerSnapshot;
  /** Bamboo wallet (Phase 5a; missing in older backups). */
  economy?: EconomyData;
  /** Newest updated_at across the snapshots (ms), for "Found your backup from …". */
  updatedAt: number;
};

const EXERCISES: Exercise[] = ['squat', 'jack', 'raise'];
const CALIBRATION_KEYS = ['squatDepth', 'squatDrop', 'jackSpread', 'jackArms', 'raiseArms'] as const;

export function brainSnapshot(s: BrainSnapshot): BrainSnapshot {
  return {
    areas: s.areas,
    ratings: s.ratings,
    calibrated: s.calibrated,
    fastAnswers: s.fastAnswers,
    seen: s.seen,
    answered: s.answered ?? 0,
    review: s.review ?? [],
  };
}

export function muscleSnapshot(s: MuscleSnapshot): MuscleSnapshot {
  return { calibration: s.calibration, checked: s.checked, lastExercise: s.lastExercise, totals: s.totals };
}

export function blockerSnapshot(targets: Record<string, number>, time: TimeBackup): BlockerSnapshot {
  return { targets, time: { baselines: time.baselines, phoneBefore: time.phoneBefore, reclaimed: time.reclaimed } };
}

export function economySnapshot(s: EconomyData): EconomyData {
  return {
    wallet: s.wallet,
    fedDays: s.fedDays,
    fedTotal: s.fedTotal,
    earnedTotal: s.earnedTotal,
    freeUntil: s.freeUntil,
    week: s.week,
    claimedDays: s.claimedDays,
    owned: s.owned,
    equipped: s.equipped,
    streak: s.streak,
    milestones: s.milestones,
  };
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

export function readBrain(data: unknown): BrainSnapshot | null {
  if (!isObj(data)) return null;
  const areas = Array.isArray(data.areas) ? data.areas.filter((a): a is Area => AREA_IDS.includes(a as Area)) : [];
  const ratings: Ratings = {};
  if (isObj(data.ratings)) for (const [k, v] of Object.entries(data.ratings)) if (isNum(v)) ratings[k] = v;
  const seen = Array.isArray(data.seen) ? data.seen.filter((x): x is string => typeof x === 'string').slice(-150) : [];
  return {
    areas,
    ratings,
    calibrated: data.calibrated === true,
    fastAnswers: isNum(data.fastAnswers) ? Math.max(0, Math.round(data.fastAnswers)) : 0,
    seen,
    answered: isNum(data.answered) ? Math.max(0, Math.round(data.answered)) : 0,
    review: readReview(data.review),
  };
}

/** Mistake-review items from a backup; anything malformed is dropped. */
function readReview(data: unknown): ReviewItem[] {
  if (!Array.isArray(data)) return [];
  const out: ReviewItem[] = [];
  for (const it of data.slice(-REVIEW_MAX)) {
    if (!isObj(it) || !isObj(it.q) || !isNum(it.due) || !isNum(it.streak)) continue;
    const q = it.q as unknown as ReviewItem['q'];
    if (!AREA_IDS.includes(q.area) || typeof q.id !== 'string' || typeof q.subskill !== 'string') continue;
    try {
      if (validateQuestions([q]).length) continue;
    } catch {
      continue;
    }
    const streak = Math.max(0, Math.min(REVIEW_GAPS.length - 1, Math.round(it.streak)));
    out.push({ q, due: Math.max(0, Math.round(it.due)), streak });
  }
  return out;
}

export function readMuscle(data: unknown): MuscleSnapshot | null {
  if (!isObj(data)) return null;
  const calibration: Calibration = {};
  if (isObj(data.calibration))
    for (const k of CALIBRATION_KEYS) {
      const v = data.calibration[k];
      if (isNum(v)) calibration[k] = v;
    }
  const checked = Array.isArray(data.checked) ? data.checked.filter((e): e is Exercise => EXERCISES.includes(e as Exercise)) : [];
  const lastExercise = EXERCISES.includes(data.lastExercise as Exercise) ? (data.lastExercise as Exercise) : 'squat';
  const totals = {} as Totals;
  for (const ex of EXERCISES) {
    const t = isObj(data.totals) ? data.totals[ex] : undefined;
    totals[ex] = isObj(t) && isNum(t.reps) && isNum(t.full) ? { reps: t.reps, full: t.full } : { reps: 0, full: 0 };
  }
  return { calibration, checked, lastExercise, totals };
}

/** Package name (+ optional ":short"), e.g. "com.instagram.android:short". */
const SCOPE_RE = /^[A-Za-z][\w]*(\.[A-Za-z_][\w]*)+(:short)?$/;

export function readBlocker(data: unknown): BlockerSnapshot | null {
  if (!isObj(data) || !isObj(data.targets)) return null;
  const targets: Record<string, number> = {};
  for (const [scope, v] of Object.entries(data.targets))
    if (SCOPE_RE.test(scope) && isNum(v) && v > 0 && v <= 24 * 60) targets[scope] = Math.round(v);
  const time = readTime(data.time);
  return time ? { targets, time } : { targets };
}

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;

function readTime(data: unknown): TimeBackup | null {
  if (!isObj(data)) return null;
  const perDay = (v: unknown): v is number => isNum(v) && v >= 0 && v <= DAY_MS;
  const baselines: Record<string, Baseline> = {};
  if (isObj(data.baselines))
    for (const [pkg, b] of Object.entries(data.baselines))
      if (SCOPE_RE.test(pkg) && isObj(b) && isNum(b.since) && b.since > 0) baselines[pkg] = { since: b.since, ms: perDay(b.ms) ? b.ms : null };
  const reclaimed: Record<string, Reclaimed> = {};
  if (isObj(data.reclaimed))
    for (const [day, r] of Object.entries(data.reclaimed))
      if (DAY_RE.test(day) && isObj(r) && isNum(r.ms) && Math.abs(r.ms) <= 10 * DAY_MS) reclaimed[day] = { ms: Math.round(r.ms), est: r.est === true };
  return { baselines, phoneBefore: perDay(data.phoneBefore) ? data.phoneBefore : null, reclaimed };
}
const MAX_BAMBOO = 1_000_000;

function readWallet(data: unknown): Wallet | null {
  if (!isObj(data)) return null;
  const w = {} as Wallet;
  for (const k of KINDS) {
    const v = data[k];
    w[k] = isNum(v) ? Math.max(0, Math.min(MAX_BAMBOO, Math.round(v))) : 0;
  }
  return w;
}

export function readEconomy(data: unknown): EconomyData | null {
  if (!isObj(data)) return null;
  const wallet = readWallet(data.wallet);
  if (!wallet) return null;
  const fedDays: Record<string, Wallet> = {};
  if (isObj(data.fedDays)) {
    const days = Object.keys(data.fedDays).filter((d) => DAY_RE.test(d)).sort().slice(-FED_DAYS_KEEP);
    for (const d of days) {
      const w = readWallet(data.fedDays[d]);
      if (w) fedDays[d] = w;
    }
  }
  const count = (v: unknown) => (isNum(v) ? Math.max(0, Math.min(MAX_BAMBOO * 10, Math.round(v))) : 0);
  const owned = readOwned(data.owned);
  const week = isObj(data.week) && typeof data.week.week === 'string' && DAY_RE.test(data.week.week)
    ? { week: data.week.week, count: Math.min(100, count(data.week.count)) }
    : { week: '', count: 0 };
  return {
    wallet,
    fedDays,
    fedTotal: count(data.fedTotal),
    earnedTotal: count(data.earnedTotal),
    freeUntil: isNum(data.freeUntil) && data.freeUntil > 0 ? data.freeUntil : null,
    week,
    claimedDays: Array.isArray(data.claimedDays)
      ? data.claimedDays.filter((d): d is string => typeof d === 'string' && DAY_RE.test(d)).slice(-14)
      : [],
    owned,
    equipped: readEquipped(data.equipped),
    streak:
      isObj(data.streak) && typeof data.streak.lastDay === 'string' && DAY_RE.test(data.streak.lastDay)
        ? { count: Math.min(100_000, count(data.streak.count)), lastDay: data.streak.lastDay }
        : { count: 0, lastDay: null },
    milestones: Array.isArray(data.milestones)
      ? MILESTONES.map((m) => m.days).filter((d) => (data.milestones as unknown[]).includes(d))
      : [],
  };
}

/** Bamboo-bought shop items from a backup: only real items that cost Bamboo. */
function readOwned(data: unknown): string[] {
  if (!Array.isArray(data)) return [];
  const ids = data.filter((id): id is string => typeof id === 'string' && itemById(id)?.currency === 'bamboo');
  return [...new Set(ids)];
}

/**
 * Equipped items from a backup: each must be a real item of the right kind. Gem items can't be
 * checked offline (the server owns them), so they're kept and the shop falls back if not owned.
 */
function readEquipped(data: unknown): Equipped {
  const pick = (kind: ItemKind) => {
    const id = isObj(data) ? data[kind] : null;
    return typeof id === 'string' && itemById(id)?.kind === kind ? id : null;
  };
  return { banner: pick('banner'), frame: pick('frame'), theme: pick('theme'), head: pick('head'), face: pick('face'), neck: pick('neck') };
}

/** Builds a Backup from `user_state` rows (unknown keys and bad data are ignored). */
export function readBackup(rows: { key: string; data: unknown; updated_at: string }[]): Backup {
  const backup: Backup = { updatedAt: 0 };
  for (const row of rows) {
    const t = Date.parse(row.updated_at);
    if (row.key === 'brain') backup.brain = readBrain(row.data) ?? undefined;
    else if (row.key === 'muscle') backup.muscle = readMuscle(row.data) ?? undefined;
    else if (row.key === 'blocker') backup.blocker = readBlocker(row.data) ?? undefined;
    else if (row.key === 'economy') backup.economy = readEconomy(row.data) ?? undefined;
    else continue;
    if (Number.isFinite(t)) backup.updatedAt = Math.max(backup.updatedAt, t);
  }
  return backup;
}

/** True when a backup holds anything worth offering to restore. */
export function hasProgress(b: Backup): boolean {
  const brain = !!b.brain && (b.brain.areas.length > 0 || Object.keys(b.brain.ratings).length > 0);
  const muscle = !!b.muscle && (b.muscle.checked.length > 0 || EXERCISES.some((e) => b.muscle!.totals[e].reps > 0));
  const blocker = !!b.blocker && Object.keys(b.blocker.targets).length > 0;
  const economy = !!b.economy && b.economy.earnedTotal > 0;
  return brain || muscle || blocker || economy;
}
