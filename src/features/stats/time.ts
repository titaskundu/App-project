import { dayKey, midnightBonus, type DayLike } from '@/features/economy/rules';

import { addDays, dayNumber, dayStart, daysUpTo, mondayOf, weekDays } from './days';

/**
 * Screen-time rules for the Time tab (Phase 6b). Pure, unit-tested.
 *
 * Time won back = how much an app was used per day *before it got a limit*, minus how much it's
 * used now. Both numbers come from Android's own usage history, so they compare like with like
 * (whole app; Android can't tell Reels apart). Without that history: unused minutes under the
 * limit, shown as an estimate.
 */

const DAY_MS = 86_400_000;
const HALF_DAY_MS = DAY_MS / 2;

export type Bucket = { start: number; end: number; apps: Record<string, number> };

/** An app's "before limits" average. `ms` is null when Android had no older history for it. */
export type Baseline = {
  /** When the app was first limited (ms). */
  since: number;
  /** Average use per day before that (ms). */
  ms: number | null;
};

/** A period counts as "before" when at least this share of it was before the limit. */
const BEFORE_SHARE = 0.85;
/** Only the newest periods before the limit: how the app was used lately, not half a year ago. */
const MAX_PERIODS = 3;
const MIN_PERIOD_DAYS = 5;

/** Periods (almost) entirely before `since`, newest first. */
function periodsBefore(buckets: Bucket[], since: number): Bucket[] {
  return buckets
    .filter((b) => {
      const len = b.end - b.start;
      return len >= MIN_PERIOD_DAYS * DAY_MS && (Math.min(b.end, since) - b.start) / len >= BEFORE_SHARE;
    })
    .sort((a, b) => b.start - a.start);
}

/**
 * Average use per day before `since`: from up to 3 months, else from weeks. `sum` picks what to
 * count in one period (one app, or the whole phone). Periods without any use (app not installed
 * yet) are skipped. Null without usable history.
 */
export function averageBefore(
  months: Bucket[],
  weeks: Bucket[],
  since: number,
  sum: (apps: Record<string, number>) => number
): number | null {
  for (const list of [months, weeks]) {
    const used = periodsBefore(list, since)
      .filter((b) => sum(b.apps) > 0)
      .slice(0, MAX_PERIODS);
    if (used.length === 0) continue;
    const ms = used.reduce((n, b) => n + sum(b.apps), 0);
    const days = used.reduce((n, b) => n + (b.end - b.start) / DAY_MS, 0);
    return Math.round(ms / days);
  }
  return null;
}

export const appIn = (pkg: string) => (apps: Record<string, number>) => apps[pkg] ?? 0;
export const allApps = (apps: Record<string, number>) => Object.values(apps).reduce((a, b) => a + b, 0);

/** exact = Android's log; blocker = our own count (limited apps only); average = a weekly average. */
export type UsageQuality = 'exact' | 'blocker' | 'average';
/** One day's use per app, and how good the numbers are. */
export type UsageDay = { apps: Record<string, number>; quality: UsageQuality };
export type Usage = Record<string, UsageDay>;
export type Pkgs = string[] | 'all';

/** Days filled from weekly averages: for the trend line before Android's exact log starts. */
export function daysFromWeeks(weeks: Bucket[], firstExact: string): Record<string, Record<string, number>> {
  const out: Record<string, Record<string, number>> = {};
  for (const w of weeks) {
    const len = (w.end - w.start) / DAY_MS;
    if (len < MIN_PERIOD_DAYS) continue;
    const avg = Object.fromEntries(Object.entries(w.apps).map(([p, ms]) => [p, Math.round(ms / len)]));
    for (let day = dayKey(w.start); dayStart(day) < w.end && day < firstExact; day = addDays(day, 1)) out[day] = avg;
  }
  return out;
}

/** The share of the waking day (7:00–24:00) that has passed, so this morning isn't all "saved". */
export function dayShare(now: number): number {
  const d = new Date(now);
  const h = d.getHours() + d.getMinutes() / 60;
  return Math.max(0, Math.min(1, (h - 7) / 17));
}

export type Reclaimed = {
  ms: number;
  /** Counted from unused limit minutes, not from the old average. */
  est: boolean;
};

/**
 * Time won back on one day, over the apps that had a limit. More use than before counts as minus.
 * `share` < 1 is for today: only that much of the old average has come due so far.
 * Null when nothing can be said (no limits that day, or no numbers).
 */
export function reclaimedOn(
  day: string,
  pkgs: string[],
  baselines: Record<string, Baseline>,
  used: UsageDay | undefined,
  summary: DayLike | undefined,
  share = 1
): Reclaimed | null {
  const end = dayStart(addDays(day, 1));
  const known = pkgs.filter((p) => baselines[p] && baselines[p].ms !== null && baselines[p].since < end);
  if (known.length > 0 && used?.quality === 'exact') {
    const ms = known.reduce((n, p) => n + (baselines[p].ms as number) * share - (used.apps[p] ?? 0), 0);
    return { ms: Math.round(ms), est: false };
  }
  if (!summary || Object.keys(summary.targets ?? {}).length === 0) return null;
  // Days saved before the blocker noted its "off" time: nothing counted usually means it was off.
  if (summary.off === undefined && !Object.values(summary.usage ?? {}).some((ms) => ms > 0)) return null;
  // Blocking off for most of the day: too little was counted to estimate anything.
  if ((summary.off ?? 0) >= HALF_DAY_MS) return null;
  // Unused minutes under the limits; an app with both limits counts once (its whole-app one).
  const targets = Object.fromEntries(
    Object.entries(summary.targets).filter(([scope]) => !scope.endsWith(':short') || !(scope.slice(0, -6) in summary.targets))
  );
  const unused = midnightBonus({ ...summary, targets }).unusedMinutes * 60_000;
  return { ms: Math.round(unused * share), est: true };
}

/** A week's total, never below 0. `est` when any day in it is an estimate. */
export function weekReclaimed(monday: string, days: Record<string, Reclaimed>): Reclaimed & { days: number } {
  const list = weekDays(monday)
    .map((d) => days[d])
    .filter((r): r is Reclaimed => !!r);
  return { ms: Math.max(0, list.reduce((n, r) => n + r.ms, 0)), est: list.some((r) => r.est), days: list.length };
}

/** Use on one day (ms) of these apps ('all' = every app); null for days without numbers. */
export function usageOn(day: string, usage: Usage, pkgs: Pkgs): number | null {
  const u = usage[day];
  if (!u || (pkgs === 'all' && u.quality === 'blocker')) return null;
  return pkgs === 'all' ? allApps(u.apps) : pkgs.reduce((n, p) => n + (u.apps[p] ?? 0), 0);
}

export type WeekDayPair = { day: string; now: number | null; before: number | null };

/** This week next to last week, Monday to Sunday (`now` is null for days still to come). */
export function weekAgainstWeek(today: string, usage: Usage, pkgs: Pkgs): WeekDayPair[] {
  return weekDays(mondayOf(today)).map((day) => ({
    day,
    now: day > today ? null : usageOn(day, usage, pkgs),
    before: usageOn(addDays(day, -7), usage, pkgs),
  }));
}

/** Use per day over the last `n` days, oldest first. */
export function trend(today: string, n: number, usage: Usage, pkgs: Pkgs): { day: string; ms: number | null }[] {
  return daysUpTo(today, n).map((day) => ({ day, ms: usageOn(day, usage, pkgs) }));
}

/** Average use per finished day over the last 7 (today left out: it isn't over). Null without days. */
export function recentAverage(today: string, usage: Usage, pkgs: Pkgs): number | null {
  const list = daysUpTo(addDays(today, -1), 7)
    .map((d) => usageOn(d, usage, pkgs))
    .filter((x): x is number => x !== null);
  return list.length ? list.reduce((a, b) => a + b, 0) / list.length : null;
}

/** The apps used most over the last 7 finished days. */
export function topApps(today: string, usage: Usage, n: number): string[] {
  const sum: Record<string, number> = {};
  for (const d of daysUpTo(addDays(today, -1), 7)) {
    const u = usage[d];
    if (!u || u.quality === 'blocker') continue;
    for (const [p, ms] of Object.entries(u.apps)) sum[p] = (sum[p] ?? 0) + ms;
  }
  return Object.entries(sum)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([p]) => p);
}

// ---- what the time is worth ---------------------------------------------------------------------

/** Things time can be swapped for: minutes each, "one of it", "several of it". */
const WORTH: [min: number, one: string, many: string][] = [
  [4, 'a song with your eyes closed', 'songs with your eyes closed'],
  [25, 'a power nap', 'power naps'],
  [30, 'a good walk', 'good walks'],
  [45, 'a home-cooked dinner', 'home-cooked dinners'],
  [105, 'a football match, half-time included', 'football matches, half-time included'],
  [120, 'a whole film', 'whole films'],
  [300, 'a whole book', 'whole books'],
];

/** "That's 3 good walks.": one comparison that fits (1 to 6 of something), changing daily. */
export function worth(ms: number, day: string): string | null {
  const min = Math.floor(ms / 60_000);
  if (min < WORTH[0][0]) return null;
  const fits = WORTH.filter(([m]) => min >= m && min < 7 * m);
  // Very large totals: count books.
  const [m, one, many] = fits.length ? fits[dayNumber(day) % fits.length] : WORTH[WORTH.length - 1];
  const n = Math.floor(min / m);
  return `That's ${n === 1 ? one : `${n} ${many}`}.`;
}
