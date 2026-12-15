import type { Area } from '@/features/brain/types';

import { addDays, dayStart, mondayOf, weekdayIndex } from './days';
import type { AnswerStat, SetStat } from './rows';
import { AREA_SHORT } from './skills';
import { weekReclaimed, type Reclaimed } from './time';

/** One week in a few numbers, for Home's Monday recap card and the share picture. Pure, unit-tested. */
export type WeekRecap = {
  monday: string;
  reclaimed: Reclaimed | null;
  questions: number;
  /** The area with the best share of right answers (at least 5 answers). */
  bestTopic: { label: string; accuracy: number } | null;
  reps: number;
};

export function weekRecap(monday: string, days: Record<string, Reclaimed>, answers: AnswerStat[], sets: SetStat[]): WeekRecap {
  const from = dayStart(monday);
  const to = dayStart(addDays(monday, 7));
  const mine = answers.filter((a) => a.ts >= from && a.ts < to);
  const areas = new Map<string, { n: number; right: number }>();
  for (const a of mine) {
    const x = areas.get(a.area) ?? { n: 0, right: 0 };
    areas.set(a.area, { n: x.n + 1, right: x.right + (a.correct ? 1 : 0) });
  }
  const best = [...areas.entries()]
    .filter(([, x]) => x.n >= 5)
    .sort(([, a], [, b]) => b.right / b.n - a.right / a.n || b.n - a.n)[0];
  const won = weekReclaimed(monday, days);
  return {
    monday,
    reclaimed: won.days > 0 ? { ms: won.ms, est: won.est } : null,
    questions: mine.length,
    bestTopic: best ? { label: AREA_SHORT[best[0] as Area] ?? best[0], accuracy: best[1].right / best[1].n } : null,
    reps: sets.filter((s) => s.ts >= from && s.ts < to).reduce((n, s) => n + s.reps, 0),
  };
}

export const isEmptyRecap = (r: WeekRecap) => (r.reclaimed?.ms ?? 0) < 60_000 && r.questions === 0 && r.reps === 0;

/** The week to recap on Home: last week, shown Monday to Wednesday until it's dismissed. */
export function recapWeek(today: string, dismissed: string | null): string | null {
  const last = addDays(mondayOf(today), -7);
  return weekdayIndex(today) <= 2 && dismissed !== last ? last : null;
}
