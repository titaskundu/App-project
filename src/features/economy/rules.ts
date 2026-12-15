import { scopePkg } from '@/features/blocker/limits';
import { tollReward } from '@/features/brain/toll';
import { formBonus, muscleReward } from '@/features/muscle/toll';

/**
 * Bamboo rules (Phase 5a, decided with the user 2026-11-14 and 2026-12-08). Pure functions,
 * unit-tested. 1 Bamboo ≈ 1 minute of app time.
 *
 * Bamboo has three kinds inside one number: Brain (earned by Brain tolls/practice), Muscle
 * (Muscle tolls/practice) and neutral (idle farming, the midnight bonus, old banked minutes,
 * later Gems). The kinds only matter for the panda's look (Phase 6).
 */
export type Kind = 'brain' | 'muscle' | 'neutral';
export const KINDS: Kind[] = ['brain', 'muscle', 'neutral'];
export type Wallet = Record<Kind, number>;

export const EMPTY_WALLET: Wallet = { brain: 0, muscle: 0, neutral: 0 };

/** A passed toll's base pay; the toll feeds this much straight away (10 min). */
export const TOLL_BAMBOO = 10;
/** A passed practice round's base pay (half a toll, so tolls stay the best deal). */
export const PRACTICE_BAMBOO = 5;
/** Feeding happens in steps of 10 (10 min), at most 60 at once. */
export const FEED_STEP = 10;
export const FEED_MAX = 60;

/** Idle farming: 1 Bamboo per 10 min of screen-off time (07:00–24:00, stretches of 5+ min; counted natively); the uncollected pile stops at 60. */
export const IDLE_MS_PER_BAMBOO = 10 * 60_000;
export const IDLE_PILE_MAX = 60;

/** Midnight bonus: 1 Bamboo per 5 unused minutes under your limits, at most 30 a day. */
export const MIDNIGHT_MINUTES_PER_BAMBOO = 5;
export const MIDNIGHT_MAX = 30;

/** Limit changes are free for this long after setup. */
export const FREE_DAYS = 7;
/** Raising a limit costs one paid change per started 15 minutes. */
export const LIMIT_STEP_MINUTES = 15;
/** Price of the 1st, 2nd, 3rd… paid change in a week (the last price repeats). */
export const CHANGE_PRICES = [30, 60, 120] as const;

/** How many days of feeding history to keep (the panda's style looks at the last 30). */
export const FED_DAYS_KEEP = 30;

// ---- wallet -------------------------------------------------------------------------------------

export function total(w: Wallet): number {
  return w.brain + w.muscle + w.neutral;
}

export function addWallets(a: Wallet, b: Wallet): Wallet {
  return { brain: a.brain + b.brain, muscle: a.muscle + b.muscle, neutral: a.neutral + b.neutral };
}

export function subWallets(a: Wallet, b: Wallet): Wallet {
  return { brain: a.brain - b.brain, muscle: a.muscle - b.muscle, neutral: a.neutral - b.neutral };
}

export function only(kind: Kind, amount: number): Wallet {
  return { ...EMPTY_WALLET, [kind]: amount };
}

/**
 * What to take from each kind to spend `amount`, in proportion to what's held (largest-remainder
 * rounding, so the parts add up exactly and none goes below zero). null when there isn't enough.
 */
export function takeProportional(w: Wallet, amount: number): Wallet | null {
  const n = Math.round(amount);
  const have = total(w);
  if (n <= 0) return { ...EMPTY_WALLET };
  if (n > have) return null;
  const exact = KINDS.map((k) => (w[k] * n) / have);
  const take = exact.map(Math.floor);
  let left = n - take.reduce((a, b) => a + b, 0);
  // Hand out the rest to the biggest remainders (ties: Brain, then Muscle, then neutral).
  const order = KINDS.map((_, i) => i).sort((a, b) => exact[b] - take[b] - (exact[a] - take[a]) || a - b);
  for (const i of order) {
    if (left <= 0) break;
    if (take[i] < w[KINDS[i]]) {
      take[i] += 1;
      left -= 1;
    }
  }
  return { brain: take[0], muscle: take[1], neutral: take[2] };
}

/** Takes `amount` from one kind first (a toll feeding what it just earned), the rest in proportion. */
export function takePreferring(w: Wallet, kind: Kind, amount: number): Wallet | null {
  const n = Math.round(amount);
  if (n > total(w)) return null;
  const first = Math.min(w[kind], Math.max(0, n));
  const rest = takeProportional(subWallets(w, only(kind, first)), n - first);
  return rest && addWallets(rest, only(kind, first));
}

// ---- earning ------------------------------------------------------------------------------------

/** A passed Brain toll: 10 + 2 per right "Keep going" answer (max +10). */
export function brainTollBamboo(extraCorrect: number): number {
  return tollReward(extraCorrect);
}

/** A passed Muscle toll: 10 + the form bonus (+2 / +5). */
export function muscleTollBamboo(fullReps: number, reps: number): number {
  return muscleReward(fullReps, reps);
}

/** A passed Brain practice round: 5 + 1 per right "Keep going" answer (max +5). */
export function brainPracticeBamboo(extraCorrect: number): number {
  return PRACTICE_BAMBOO + Math.min(5, Math.max(0, Math.round(extraCorrect)));
}

/** A Muscle practice set: 5 + half the toll's form bonus, rounded up (+1 / +3). */
export function musclePracticeBamboo(fullReps: number, reps: number): number {
  return PRACTICE_BAMBOO + Math.ceil(formBonus(fullReps, reps) / 2);
}

/** Bamboo waiting in the idle pile for this much screen-off time. */
export function idlePile(idleMs: number): number {
  return Math.max(0, Math.min(IDLE_PILE_MAX, Math.floor(idleMs / IDLE_MS_PER_BAMBOO)));
}

/** One finished day as the blocker saved it. */
export type DayLike = {
  day: string;
  usage: Record<string, number>;
  extra: Record<string, number>;
  targets: Record<string, number>;
  /** How long blocking was switched off that day (ms). */
  off?: number;
};

/**
 * Midnight bonus for one finished day: unused minutes under every limit (a limit that got extra
 * time that day counts 0), 1 Bamboo per 5 minutes, at most 30. Nothing is counted while blocking
 * is switched off, so that time is treated as used, not as unused.
 */
export function midnightBonus(d: DayLike): { unusedMinutes: number; bamboo: number } {
  let unusedMs = 0;
  for (const [scope, minutes] of Object.entries(d.targets ?? {})) {
    if (!(minutes > 0)) continue;
    if ((d.extra?.[scope] ?? 0) > 0) continue;
    unusedMs += Math.max(0, minutes * 60_000 - (d.usage?.[scope] ?? 0) - (d.off ?? 0));
  }
  const unusedMinutes = Math.floor(unusedMs / 60_000);
  return { unusedMinutes, bamboo: Math.min(MIDNIGHT_MAX, Math.floor(unusedMinutes / MIDNIGHT_MINUTES_PER_BAMBOO)) };
}

// ---- limit changes ------------------------------------------------------------------------------

/**
 * Paid changes between two sets of limits. Free: lowering a limit, adding an app, adding a limit.
 * Paid: removing an app (1), dropping one of an app's limits (1), raising a limit (1 per started
 * 15 minutes).
 */
export function paidChanges(before: Record<string, number>, after: Record<string, number>): number {
  const pkgsAfter = new Set(Object.keys(after).map(scopePkg));
  const removedApps = new Set<string>();
  let n = 0;
  for (const [scope, old] of Object.entries(before)) {
    const pkg = scopePkg(scope);
    const next = after[scope];
    if (!pkgsAfter.has(pkg)) {
      if (!removedApps.has(pkg)) n += 1;
      removedApps.add(pkg);
    } else if (next === undefined) {
      n += 1;
    } else if (next > old) {
      n += Math.ceil((next - old) / LIMIT_STEP_MINUTES);
    }
  }
  return n;
}

/** Bamboo for `changes` more paid changes when `doneThisWeek` were already paid this week. */
export function changeCost(doneThisWeek: number, changes: number): number {
  let cost = 0;
  for (let i = 0; i < changes; i++) cost += CHANGE_PRICES[Math.min(doneThisWeek + i, CHANGE_PRICES.length - 1)];
  return cost;
}

/** Local Monday ("YYYY-MM-DD") of the week `now` falls in; the weekly count resets then. */
export function weekKey(now: number): string {
  const d = new Date(now);
  const back = (d.getDay() + 6) % 7; // Monday = 0
  d.setDate(d.getDate() - back);
  return dayKey(d.getTime());
}

/** Local date "YYYY-MM-DD". */
export function dayKey(now: number): string {
  const d = new Date(now);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export type WeekCount = { week: string; count: number };

export type LimitPrice = {
  /** Paid changes in this edit (0 = nothing that costs). */
  changes: number;
  /** Bamboo it costs now (0 while free). */
  cost: number;
  /** Inside the free days after setup. */
  free: boolean;
  /** What the next paid change would cost after this one (for "next: 60"). */
  next: number;
};

export function limitPrice(
  before: Record<string, number>,
  after: Record<string, number>,
  now: number,
  freeUntil: number,
  week: WeekCount
): LimitPrice {
  const changes = paidChanges(before, after);
  const done = week.week === weekKey(now) ? week.count : 0;
  const free = now < freeUntil;
  if (free || changes === 0) return { changes, cost: 0, free, next: changeCost(done, 1) };
  return { changes, cost: changeCost(done, changes), free, next: changeCost(done + changes, 1) };
}

/** The week count after paying `changes` (starts over in a new week). */
export function bumpWeek(week: WeekCount, now: number, changes: number): WeekCount {
  const key = weekKey(now);
  return { week: key, count: (week.week === key ? week.count : 0) + changes };
}

// ---- feeding history (input for the Phase 6 panda) ----------------------------------------------

/** Adds a feed to the per-day history and keeps the newest FED_DAYS_KEEP days. */
export function addFed(days: Record<string, Wallet>, day: string, fed: Wallet): Record<string, Wallet> {
  const next = { ...days, [day]: addWallets(days[day] ?? EMPTY_WALLET, fed) };
  const keep = Object.keys(next).sort().slice(-FED_DAYS_KEEP);
  return Object.fromEntries(keep.map((k) => [k, next[k]]));
}

/** Unclaimed finished days (before today), oldest first. */
export function unclaimedDays<T extends DayLike>(days: T[], claimed: string[], today: string): T[] {
  const done = new Set(claimed);
  return days.filter((d) => d.day < today && !done.has(d.day)).sort((a, b) => (a.day < b.day ? -1 : 1));
}
