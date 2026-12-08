import type { Difficulty } from '@/features/brain/types';

/**
 * How a cloud question's difficulty is learned from real answers. The database does this in
 * triggers (supabase/migrations/20261208000000_phase4b.sql); this is the same math in
 * TypeScript so it can be unit-tested and tuned. Keep the two in sync.
 */
export const PRIOR_WEIGHT = 10;
export const ANSWERS_BEFORE_RELEVEL = 20;
export const ODD_ANSWERS_AFTER = 30;

/** A level's rating: 1 → 900 … 5 → 1300 (same as the app's questionRating). */
export function levelRating(d: number): number {
  return 800 + d * 100;
}

export type QuestionCounts = {
  aiDifficulty: Difficulty;
  /** Answers so far. */
  n: number;
  nCorrect: number;
  /** Answers that came with the player's rating, and the sum of those ratings. */
  nRated: number;
  ratingSum: number;
};

/**
 * The question's rating: the rating of a player who'd get it right half the time.
 *   est = average player rating + 400 × log10(wrong share / right share)
 * blended with the AI's guess while there are few answers (the guess counts as 10 answers).
 */
export function questionElo(c: QuestionCounts): number {
  const guess = levelRating(c.aiDifficulty);
  if (c.n <= 0) return guess;
  const p = Math.min(0.97, Math.max(0.03, (c.nCorrect + 0.5) / (c.n + 1)));
  const avg = c.nRated > 0 ? c.ratingSum / c.nRated : 1000;
  const est = avg + 400 * Math.log10((1 - p) / p);
  return (PRIOR_WEIGHT * guess + c.n * est) / (PRIOR_WEIGHT + c.n);
}

/** The level the question is picked at: the AI's guess until 20 answers, then from its rating. */
export function questionLevel(aiDifficulty: Difficulty, n: number, elo: number): Difficulty {
  if (n < ANSWERS_BEFORE_RELEVEL) return aiDifficulty;
  return Math.min(5, Math.max(1, Math.round((elo - 800) / 100))) as Difficulty;
}

/**
 * Why a question should be hidden, or null to keep it:
 *  - 3+ "wrong answer" reports, or 5+ reports of any kind;
 *  - after 30+ answers, one wrong option is picked more often than the right answer
 *    (the answer key is probably wrong).
 */
export function retireReason(r: {
  n: number;
  nCorrect: number;
  /** Wrong option text → times picked. */
  choices: Record<string, number>;
  reportsWrong: number;
  reportsTotal: number;
}): string | null {
  if (r.reportsWrong >= 3) return 'reported wrong';
  if (r.reportsTotal >= 5) return 'reported';
  const topWrong = Math.max(0, ...Object.values(r.choices));
  if (r.n >= ODD_ANSWERS_AFTER && topWrong > r.nCorrect) return 'odd answers';
  return null;
}
