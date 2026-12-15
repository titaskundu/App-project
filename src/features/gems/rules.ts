/**
 * Gems (Phase 5b): pure rules, unit-tested. The server holds the real balance and enforces the
 * same numbers (supabase/migrations/20261210000000_phase5b.sql); these mirror them for the UI.
 */

/** One-time welcome gift. */
export const WELCOME_GEMS = 20;

/** Gems → Bamboo bundles (1 Gem = 2 Bamboo). */
export const BUNDLES = [
  { gems: 15, bamboo: 30 },
  { gems: 30, bamboo: 60 },
  { gems: 60, bamboo: 120 },
] as const;

/** Under-limit streak milestones, each paid once per account. */
export const MILESTONES = [
  { days: 7, gems: 5 },
  { days: 30, gems: 20 },
  { days: 100, gems: 50 },
] as const;

export type MilestoneDays = (typeof MILESTONES)[number]['days'];

/** The minimal day summary the streak needs (the blocker's `days`, see economy/rules DayLike). */
export type StreakDay = { day: string; extra: Record<string, number>; targets: Record<string, number>; off?: number };

/** Blocking may be off this long in a day (a restart, an app update) without costing the streak. */
export const STREAK_OFF_MAX_MS = 15 * 60_000;

/** Days in a row under every limit; `lastDay` = the newest finished day already counted. */
export type Streak = { count: number; lastDay: string | null };
export const NO_STREAK: Streak = { count: 0, lastDay: null };

/** A finished day keeps the streak if the user had limits, blocking was on, and no limit got extra time. */
export function dayKeepsStreak(d: StreakDay): boolean {
  const hasLimits = Object.values(d.targets ?? {}).some((m) => m > 0);
  const gotExtra = Object.values(d.extra ?? {}).some((ms) => ms > 0);
  return hasLimits && !gotExtra && (d.off ?? 0) <= STREAK_OFF_MAX_MS;
}

/** "2026-12-09" → "2026-12-10" (calendar days, no time zones involved). */
export function nextDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d) + 86_400_000);
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(t.getUTCDate()).padStart(2, '0')}`;
}

/**
 * Adds finished days (before `today`, newer than `lastDay`) to the streak, oldest first. A day
 * missing in between (no summary: the phone was off, or the blocker didn't run) breaks it.
 * Returns the new streak and the milestones crossed on the way.
 */
export function advanceStreak(s: Streak, days: StreakDay[], today: string): { streak: Streak; reached: MilestoneDays[] } {
  const todo = days
    .filter((d) => d.day < today && (s.lastDay === null || d.day > s.lastDay))
    .sort((a, b) => (a.day < b.day ? -1 : 1));
  let { count, lastDay } = s;
  const reached: MilestoneDays[] = [];
  for (const d of todo) {
    if (lastDay !== null && nextDay(lastDay) !== d.day) count = 0;
    const before = count;
    count = dayKeepsStreak(d) ? count + 1 : 0;
    lastDay = d.day;
    for (const m of MILESTONES) if (before < m.days && count >= m.days) reached.push(m.days);
  }
  return { streak: { count, lastDay }, reached };
}

/** The streak as shown today: it only stands if yesterday was counted. */
export function currentStreak(s: Streak, today: string): number {
  return s.lastDay !== null && nextDay(s.lastDay) === today ? s.count : 0;
}

/** The next milestone not yet claimed, for "3 to go for 5 Gems". */
export function nextMilestone(count: number, claimed: number[]): { days: number; gems: number; left: number } | null {
  const m = MILESTONES.find((x) => !claimed.includes(x.days) && x.days > count) ?? MILESTONES.find((x) => !claimed.includes(x.days));
  return m ? { days: m.days, gems: m.gems, left: Math.max(0, m.days - count) } : null;
}

/** Server error codes that mean "no" (as opposed to "no internet, try again later"). */
export const FINAL_ERRORS = [
  'not_enough_gems',
  'unknown_item',
  'bad_bundle',
  'bad_milestone',
  'bad_request',
  // Dev-only test grant (supabase/migrations/20261210020000_dev_gem_grant.sql).
] as const;
export type FinalError = (typeof FINAL_ERRORS)[number];

export function finalErrorOf(message: string | undefined | null): FinalError | null {
  if (!message) return null;
  return FINAL_ERRORS.find((e) => message.includes(e)) ?? null;
}
