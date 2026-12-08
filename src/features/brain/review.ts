import type { Area, Question } from './types';

/**
 * Mistake review (spaced repetition, decided 2026-12-08). A question answered wrong comes back
 * after about 2 more questions, then 10, then 30. Each right answer pushes it further out; after
 * 3 right in a row it's done. A wrong answer starts it over. Pure, unit-tested.
 *
 * "Questions" are counted with a running answer counter (`answered`), not by time, so a
 * mistake comes back after the same amount of practice however the sessions are spread out.
 */
export const REVIEW_GAPS = [2, 10, 30] as const;
/** Most mistakes kept for review (the oldest are dropped). */
export const REVIEW_MAX = 100;

export type ReviewItem = {
  /** The whole question, so it can come back even after its batch is gone. */
  q: Question;
  /** Shown again once `answered` reaches this. */
  due: number;
  /** Right answers in a row since the last mistake. */
  streak: number;
};

/**
 * The review list after answering `q`. `answered` = answers so far, including this one.
 */
export function afterAnswer(items: ReviewItem[], q: Question, correct: boolean, answered: number): ReviewItem[] {
  const i = items.findIndex((it) => it.q.id === q.id);
  if (!correct) {
    const item: ReviewItem = { q, due: answered + REVIEW_GAPS[0], streak: 0 };
    const rest = i >= 0 ? items.filter((_, j) => j !== i) : items;
    return [...rest, item].slice(-REVIEW_MAX);
  }
  if (i < 0) return items;
  const streak = items[i].streak + 1;
  if (streak >= REVIEW_GAPS.length) return items.filter((_, j) => j !== i);
  const next = [...items];
  next[i] = { ...items[i], streak, due: answered + REVIEW_GAPS[streak] };
  return next;
}

/**
 * The mistake to show now, if one is due: the most overdue one in an area the player still has
 * picked, skipping `skip` (e.g. the question just shown).
 */
export function dueReview(items: ReviewItem[], answered: number, areas: Area[], skip: Set<string>): ReviewItem | null {
  let best: ReviewItem | null = null;
  for (const it of items) {
    if (it.due > answered || skip.has(it.q.id) || !areas.includes(it.q.area)) continue;
    if (!best || it.due < best.due) best = it;
  }
  return best;
}

/** Removes a question from review (e.g. after it was reported). */
export function dropReview(items: ReviewItem[], id: string): ReviewItem[] {
  return items.filter((it) => it.q.id !== id);
}
