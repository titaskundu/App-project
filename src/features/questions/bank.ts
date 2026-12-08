import { validateQuestions } from '@/features/brain/pack/validate';
import type { Rng } from '@/features/brain/random';
import { difficultyFor } from '@/features/brain/rating';
import type { Area, Difficulty, Question } from '@/features/brain/types';

/**
 * Rules for the downloaded question batches (pure, unit-tested). The phone keeps one batch
 * per cloud area ("current") plus the next one, downloaded early ("next"), so a swap never
 * needs internet at toll time.
 */
export const BANK_AREAS = ['gk', 'coding', 'words'] as const satisfies readonly Area[];
export type BankArea = (typeof BANK_AREAS)[number];

export function isBankArea(a: Area): a is BankArea {
  return (BANK_AREAS as readonly Area[]).includes(a);
}

/** Questions per downloaded batch. */
export const BATCH_SIZE = 300;
/** A batch is swapped once every question in it has been shown this many times. */
export const SHOWS_PER_QUESTION = 2;
/** Ids of questions already had that are sent with a download, so new batches skip them. */
export const HAD_KEEP = 3000;

/** The difficulty range a batch covers: the player's level ± 1. */
export type Band = { lo: Difficulty; hi: Difficulty };

export function bandFor(rating: number): Band {
  const d = difficultyFor(rating);
  return { lo: Math.max(1, d - 1) as Difficulty, hi: Math.min(5, d + 1) as Difficulty };
}

/** Does the player's current level still fit this batch? */
export function fitsBand(rating: number, band: Band): boolean {
  const d = difficultyFor(rating);
  return d >= band.lo && d <= band.hi;
}

export type BankEntry = { q: Question; shown: number };

export function allShown(entries: BankEntry[]): boolean {
  return entries.every((e) => e.shown >= SHOWS_PER_QUESTION);
}

/** Time for a new batch: it's empty, every question was shown twice, or the level moved out of it. */
export function needsSwap(entries: BankEntry[], band: Band, rating: number): boolean {
  return entries.length === 0 || allShown(entries) || !fitsBand(rating, band);
}

/**
 * Swap to the downloaded next batch? Only if the current one needs it and the next one is a
 * better fit (it suits the level, or the current one is used up / empty anyway).
 */
export function shouldPromote(
  current: { entries: BankEntry[]; band: Band } | null,
  next: { entries: BankEntry[]; band: Band } | null,
  rating: number
): boolean {
  if (!next || next.entries.length === 0) return false;
  if (!current) return true;
  if (!needsSwap(current.entries, current.band, rating)) return false;
  return fitsBand(rating, next.band) || current.entries.length === 0 || allShown(current.entries);
}

/**
 * The best question from a batch: least shown first, then closest to the wanted difficulty,
 * preferring the wanted subskill; ties are random. Questions already in this session are
 * skipped. Null when nothing is left (the caller falls back to the starter pack).
 */
export function pickFromBank(
  entries: BankEntry[],
  subskill: string,
  difficulty: Difficulty,
  seen: Set<string>,
  rng: Rng
): Question | null {
  const candidates = entries.filter((e) => !seen.has(e.q.id));
  if (!candidates.length) return null;
  const score = (e: BankEntry) =>
    e.shown * 3 + Math.abs(e.q.difficulty - difficulty) * 2 + (e.q.subskill === subskill ? 0 : 1);
  const best = Math.min(...candidates.map(score));
  return rng.pick(candidates.filter((e) => score(e) === best)).q;
}

/** Subskills present in a batch. */
export function bankSubskills(entries: BankEntry[]): string[] {
  return [...new Set(entries.map((e) => e.q.subskill))];
}

const isStr = (v: unknown): v is string => typeof v === 'string';

/** A downloaded row as a Question, or null if anything about it looks wrong. */
export function rowToQuestion(row: Record<string, unknown>): Question | null {
  const { id, area, subskill, type, prompt, code, options, answer, explanation, difficulty } = row;
  if (!isStr(id) || !isStr(area) || !isBankArea(area as Area) || !isStr(subskill)) return null;
  if ((type !== 'mcq' && type !== 'numeric') || !isStr(prompt) || !isStr(answer) || !isStr(explanation)) return null;
  if (typeof difficulty !== 'number' || ![1, 2, 3, 4, 5].includes(difficulty)) return null;
  if (options != null && !(Array.isArray(options) && options.every(isStr))) return null;
  if (code != null && !isStr(code)) return null;
  const q: Question = {
    id,
    area: area as Area,
    subskill,
    type,
    prompt,
    answer,
    explanation,
    difficulty: difficulty as Difficulty,
    ...(options ? { options: options as string[] } : {}),
    ...(code ? { code } : {}),
  };
  return validateQuestions([q]).length ? null : q;
}
