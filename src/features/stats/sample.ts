import { EXERCISE_ORDER } from '@/features/muscle/toll';
import type { Exercise } from '@/features/muscle/types';

import { addDays, dayStart } from './days';
import type { SetStat } from './rows';

/**
 * Made-up exercise sets for looking at the Muscle tab without doing 300 squats first. They only
 * ever live in memory: never saved, never uploaded, and the screen says "Sample numbers".
 */

/** [days ago, exercise, reps, reps with full form]; the last 60 days, form slowly getting better. */
const SETS: [number, Exercise, number, number][] = [
  [58, 'squat', 5, 2], [55, 'jack', 10, 5], [52, 'squat', 5, 3], [47, 'jack', 12, 7], [45, 'squat', 6, 3],
  [41, 'raise', 8, 6], [38, 'squat', 5, 3], [36, 'jack', 10, 6], [33, 'raise', 8, 7], [31, 'squat', 7, 4],
  [28, 'squat', 5, 4], [26, 'jack', 10, 7], [24, 'squat', 6, 5], [23, 'raise', 8, 8], [21, 'jack', 14, 9],
  [19, 'squat', 8, 7], [17, 'squat', 5, 5], [16, 'jack', 12, 8], [13, 'raise', 10, 9], [12, 'squat', 7, 6],
  [10, 'jack', 10, 7], [9, 'squat', 9, 8], [7, 'squat', 6, 6], [6, 'raise', 8, 8], [5, 'jack', 16, 11],
  [4, 'squat', 5, 4], [3, 'squat', 10, 9], [2, 'jack', 10, 8], [1, 'squat', 7, 7], [0, 'raise', 8, 7],
];

export function sampleSets(today: string): SetStat[] {
  return SETS.map(([ago, exercise, reps, full], i) => ({
    id: `sample-${i}`,
    ts: dayStart(addDays(today, -ago)) + 12 * 3_600_000,
    exercise,
    reps,
    full,
  }));
}

export function totalsOf(sets: SetStat[]): Record<Exercise, { reps: number; full: number }> {
  const out = { squat: { reps: 0, full: 0 }, jack: { reps: 0, full: 0 }, raise: { reps: 0, full: 0 } };
  for (const ex of EXERCISE_ORDER) {
    for (const s of sets) {
      if (s.exercise !== ex) continue;
      out[ex].reps += s.reps;
      out[ex].full += s.full;
    }
  }
  return out;
}
