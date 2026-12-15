import { AREAS } from '@/features/brain/areas';
import { K_CALIBRATION, START_RATING, updateRatings, type Ratings } from '@/features/brain/rating';
import type { Area, Difficulty } from '@/features/brain/types';
import { EXERCISE_ORDER, EXERCISES } from '@/features/muscle/toll';
import type { Exercise } from '@/features/muscle/types';

import { addDays, dayStart, mondayOf } from './days';
import type { AnswerStat, SetStat } from './rows';

/**
 * Numbers for the Brain and Muscle tabs (Phase 6b). Pure, unit-tested. A web graph compares the
 * last 30 days (solid) with the 30 days before (dashed).
 */

const WINDOW = 30;

/** One corner of a web graph: `now` and `before` are 0–1 (null = nothing to show). */
export type WebPoint = { id: string; label: string; now: number | null; before: number | null; text: string };

/** Short corner labels (the full area names don't fit around a graph). */
export const AREA_SHORT: Record<Area, string> = {
  math: 'Math',
  logic: 'Logic',
  gk: 'Knowledge',
  coding: 'Coding',
  words: 'Words',
};

/** "odd-one-out" → "Odd one out" */
export function subskillLabel(id: string): string {
  const s = id.replace(/-/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** A rating as 0–1: 800 (easy questions) … 1400 (the hardest ones). */
export function levelShare(rating: number): number {
  return Math.max(0.05, Math.min(1, (rating - 800) / 600));
}

/** A rating in words. */
export function levelWord(rating: number): string {
  if (rating < 950) return 'Warming up';
  if (rating < 1050) return 'Solid';
  if (rating < 1150) return 'Strong';
  return rating < 1250 ? 'Sharp' : 'Expert';
}

/** What the ratings were at `until`, by going through the old answers again. */
export function ratingsAt(answers: AnswerStat[], until: number): Ratings {
  let r: Ratings = {};
  for (const a of [...answers].sort((x, y) => x.ts - y.ts)) {
    if (a.ts >= until) break;
    const answer = {
      questionId: '',
      area: a.area as Area,
      subskill: a.subskill,
      difficulty: Math.max(1, Math.min(5, a.difficulty)) as Difficulty,
      correct: a.correct,
      ms: a.ms,
      fast: a.fast,
    };
    r = updateRatings(r, answer, a.mode === 'calibration' ? K_CALIBRATION : undefined);
  }
  return r;
}

type Span = { from: number; to: number };
function spans(today: string): { now: Span; before: Span } {
  const mid = dayStart(addDays(today, 1 - WINDOW));
  return {
    now: { from: mid, to: dayStart(addDays(today, 1)) },
    before: { from: dayStart(addDays(today, 1 - 2 * WINDOW)), to: mid },
  };
}
const within = <T extends { ts: number }>(list: T[], s: Span) => list.filter((x) => x.ts >= s.from && x.ts < s.to);

/** Both amounts as shares of the biggest one in the whole graph. */
function scaled(values: { now: number; before: number }[]): { now: number; before: number | null }[] {
  const max = Math.max(...values.flatMap((v) => [v.now, v.before])) || 1;
  const anyBefore = values.some((v) => v.before > 0);
  return values.map((v) => ({ now: v.now / max, before: anyBefore ? v.before / max : null }));
}

export type BrainMode = 'level' | 'practice';
export type Corner = { key: string; label: string };

/**
 * The web's corners: one per picked area, or the areas' topics when fewer than 3 areas are picked
 * (a web needs at least 3 corners) or when one area is opened (`zoom`).
 */
export function brainCorners(areas: Area[], ratings: Ratings, answers: AnswerStat[], zoom: Area | null): Corner[] {
  const topics = (area: Area): Corner[] => {
    const ids = new Set<string>();
    for (const k of Object.keys(ratings)) if (k.startsWith(`${area}/`)) ids.add(k.slice(area.length + 1));
    for (const a of answers) if (a.area === area) ids.add(a.subskill);
    return [...ids].sort().map((s) => ({ key: `${area}/${s}`, label: subskillLabel(s) }));
  };
  if (zoom) return topics(zoom);
  const picked = AREAS.filter((a) => areas.includes(a.id));
  if (picked.length >= 3) return picked.map((a) => ({ key: a.id, label: AREA_SHORT[a.id] }));
  return picked.flatMap((a) => topics(a.id));
}

const inCorner = (a: AnswerStat, key: string) => a.area === key || `${a.area}/${a.subskill}` === key;

export function brainWeb(corners: Corner[], mode: BrainMode, ratings: Ratings, answers: AnswerStat[], today: string): WebPoint[] {
  const s = spans(today);
  if (mode === 'level') {
    const old = ratingsAt(answers, s.now.from);
    return corners.map((c) => {
      const now = ratings[c.key];
      const before = old[c.key];
      return {
        id: c.key,
        label: c.label,
        now: now === undefined ? null : levelShare(now),
        before: before === undefined ? null : levelShare(before),
        text: now === undefined ? 'No answers yet' : levelWord(now),
      };
    });
  }
  const now = within(answers, s.now);
  const before = within(answers, s.before);
  const counts = corners.map((c) => ({
    now: now.filter((a) => inCorner(a, c.key)).length,
    before: before.filter((a) => inCorner(a, c.key)).length,
  }));
  const shares = scaled(counts);
  return corners.map((c, i) => ({ id: c.key, label: c.label, ...shares[i], text: plural(counts[i].now, 'question') }));
}

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export type MuscleMode = 'form' | 'practice';
export const EXERCISE_SHORT: Record<Exercise, string> = { squat: 'Squats', jack: 'Jacks', raise: 'Raises' };

const sum = (sets: SetStat[], ex: string, k: 'reps' | 'full') =>
  sets.filter((x) => x.exercise === ex).reduce((n, x) => n + x[k], 0);

export function muscleWeb(mode: MuscleMode, sets: SetStat[], today: string): WebPoint[] {
  const s = spans(today);
  const now = within(sets, s.now);
  const before = within(sets, s.before);
  if (mode === 'form') {
    const form = (list: SetStat[], ex: Exercise) => {
      const reps = sum(list, ex, 'reps');
      return reps > 0 ? sum(list, ex, 'full') / reps : null;
    };
    return EXERCISE_ORDER.map((ex) => {
      const f = form(now, ex);
      const text = f === null ? 'No reps yet' : `${Math.round(f * 100)}% full form`;
      return { id: ex, label: EXERCISE_SHORT[ex], now: f, before: form(before, ex), text };
    });
  }
  // Reps measured in "tolls" of that exercise, so 10 jacks weigh as much as 5 squats.
  const tolls = (list: SetStat[], ex: Exercise) => sum(list, ex, 'reps') / EXERCISES[ex].base;
  const shares = scaled(EXERCISE_ORDER.map((ex) => ({ now: tolls(now, ex), before: tolls(before, ex) })));
  return EXERCISE_ORDER.map((ex, i) => ({
    id: ex,
    label: EXERCISE_SHORT[ex],
    ...shares[i],
    text: plural(sum(now, ex, 'reps'), 'rep'),
  }));
}

export type BrainSummary = { count: number; accuracy: number | null; medianMs: number | null };

/** Share of answers that were right, and the usual (median) answer time, over the last 30 days. */
export function brainSummary(answers: AnswerStat[], today: string): BrainSummary {
  const now = within(answers, spans(today).now);
  if (now.length === 0) return { count: 0, accuracy: null, medianMs: null };
  const times = now.map((a) => a.ms).sort((a, b) => a - b);
  return {
    count: now.length,
    accuracy: now.filter((a) => a.correct).length / now.length,
    medianMs: times[Math.floor(times.length / 2)],
  };
}

export function muscleSummary(sets: SetStat[], today: string): { reps: number; form: number | null } {
  const now = within(sets, spans(today).now);
  const reps = now.reduce((n, x) => n + x.reps, 0);
  return { reps, form: reps > 0 ? now.reduce((n, x) => n + x.full, 0) / reps : null };
}

export type WeekCountBar = { monday: string; n: number };

/** Totals per Monday-based week for the last `weeks` weeks, oldest first. */
export function perWeek(rows: { ts: number; n: number }[], today: string, weeks: number): WeekCountBar[] {
  const first = addDays(mondayOf(today), -7 * (weeks - 1));
  return Array.from({ length: weeks }, (_, i) => {
    const monday = addDays(first, 7 * i);
    const span = { from: dayStart(monday), to: dayStart(addDays(monday, 7)) };
    return { monday, n: within(rows, span).reduce((n, r) => n + r.n, 0) };
  });
}

export type TopicScore = { area: Area; subskill: string; answers: number; accuracy: number; rating: number };

/** Topics with enough answers in the last 30 days to say something, weakest first. */
export function topicScores(areas: Area[], ratings: Ratings, answers: AnswerStat[], today: string, min = 10): TopicScore[] {
  const by = new Map<string, AnswerStat[]>();
  for (const a of within(answers, spans(today).now)) {
    if (!areas.includes(a.area as Area)) continue;
    const key = `${a.area}/${a.subskill}`;
    const list = by.get(key);
    if (list) list.push(a);
    else by.set(key, [a]);
  }
  return [...by.entries()]
    .filter(([, list]) => list.length >= min)
    .map(([key, list]) => ({
      area: list[0].area as Area,
      subskill: list[0].subskill,
      answers: list.length,
      accuracy: list.filter((a) => a.correct).length / list.length,
      rating: ratings[key] ?? START_RATING,
    }))
    .sort((a, b) => a.rating - b.rating || a.accuracy - b.accuracy);
}
