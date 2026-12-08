import { describe, expect, it } from '@jest/globals';

import { createRng } from '@/features/brain/random';
import { afterAnswer, dueReview, dropReview, REVIEW_GAPS, type ReviewItem } from '@/features/brain/review';
import { nextQuestion, type QuestionSource } from '@/features/brain/select';
import type { Difficulty, Question } from '@/features/brain/types';

import {
  bandFor,
  fitsBand,
  needsSwap,
  pickFromBank,
  rowToQuestion,
  shouldPromote,
  SHOWS_PER_QUESTION,
  type BankEntry,
} from '../bank';
import { levelRating, questionElo, questionLevel, retireReason } from '../stats';

function q(id: string, difficulty: Difficulty = 3, subskill = 'geography', area: Question['area'] = 'gk'): Question {
  return {
    id,
    area,
    subskill,
    type: 'mcq',
    prompt: `Question ${id}?`,
    options: ['A', 'B', 'C', 'D'],
    answer: 'A',
    difficulty,
    explanation: 'Because A.',
  };
}

describe('question rating (mirrors the SQL)', () => {
  const base = { aiDifficulty: 3 as Difficulty, nRated: 0, ratingSum: 0 };

  it('starts at the AI guess', () => {
    expect(questionElo({ ...base, n: 0, nCorrect: 0 })).toBe(levelRating(3));
  });

  it('rises when players at 1100 mostly get it wrong, falls when they mostly get it right', () => {
    const hard = questionElo({ ...base, n: 100, nCorrect: 20, nRated: 100, ratingSum: 110000 });
    const easy = questionElo({ ...base, n: 100, nCorrect: 90, nRated: 100, ratingSum: 110000 });
    expect(hard).toBeGreaterThan(1250);
    expect(easy).toBeLessThan(800);
  });

  it('half right at an average of 1100 lands near 1100', () => {
    const elo = questionElo({ ...base, n: 400, nCorrect: 200, nRated: 400, ratingSum: 440000 });
    expect(Math.abs(elo - 1100)).toBeLessThan(10);
  });

  it('a few answers barely move it (the guess counts as 10 answers)', () => {
    const elo = questionElo({ ...base, n: 2, nCorrect: 0, nRated: 2, ratingSum: 2000 });
    expect(elo - levelRating(3)).toBeLessThan(150);
  });

  it('keeps the AI level until 20 answers, then follows the rating', () => {
    expect(questionLevel(3, 19, 1300)).toBe(3);
    expect(questionLevel(3, 20, 1300)).toBe(5);
    expect(questionLevel(3, 50, 600)).toBe(1);
    expect(questionLevel(2, 50, 1110)).toBe(3);
  });
});

describe('retiring questions', () => {
  const ok = { n: 10, nCorrect: 5, choices: {}, reportsWrong: 0, reportsTotal: 0 };
  it('keeps normal questions', () => expect(retireReason(ok)).toBeNull());
  it('retires after 3 "wrong answer" reports or 5 reports', () => {
    expect(retireReason({ ...ok, reportsWrong: 3, reportsTotal: 3 })).toBe('reported wrong');
    expect(retireReason({ ...ok, reportsWrong: 1, reportsTotal: 5 })).toBe('reported');
    expect(retireReason({ ...ok, reportsWrong: 2, reportsTotal: 4 })).toBeNull();
  });
  it('retires when a wrong option beats the right answer after 30 answers', () => {
    expect(retireReason({ ...ok, n: 30, nCorrect: 8, choices: { B: 12, C: 5 } })).toBe('odd answers');
    expect(retireReason({ ...ok, n: 29, nCorrect: 8, choices: { B: 12 } })).toBeNull();
    expect(retireReason({ ...ok, n: 40, nCorrect: 20, choices: { B: 12 } })).toBeNull();
  });
});

describe('batches', () => {
  it('covers the level ± 1, clamped to 1–5', () => {
    expect(bandFor(1000)).toEqual({ lo: 1, hi: 2 }); // level 1
    expect(bandFor(1200)).toEqual({ lo: 2, hi: 4 }); // level 3
    expect(bandFor(2000)).toEqual({ lo: 4, hi: 5 });
    expect(fitsBand(1200, { lo: 2, hi: 4 })).toBe(true);
    expect(fitsBand(1400, { lo: 2, hi: 4 })).toBe(false);
  });

  const band = bandFor(1200);
  const fresh: BankEntry[] = [q('a'), q('b')].map((x) => ({ q: x, shown: 0 }));
  const used: BankEntry[] = fresh.map((e) => ({ ...e, shown: SHOWS_PER_QUESTION }));

  it('needs a swap when empty, used up (every question shown twice) or the level moved', () => {
    expect(needsSwap(fresh, band, 1200)).toBe(false);
    expect(needsSwap([], band, 1200)).toBe(true);
    expect(needsSwap(used, band, 1200)).toBe(true);
    expect(needsSwap([{ ...fresh[0], shown: 2 }, fresh[1]], band, 1200)).toBe(false);
    expect(needsSwap(fresh, band, 1500)).toBe(true);
  });

  it('promotes the next batch only when it helps', () => {
    const next = { entries: fresh, band };
    expect(shouldPromote(null, next, 1200)).toBe(true);
    expect(shouldPromote({ entries: fresh, band }, next, 1200)).toBe(false); // current still fine
    expect(shouldPromote({ entries: used, band }, next, 1200)).toBe(true);
    expect(shouldPromote({ entries: used, band }, null, 1200)).toBe(false);
    // Level moved, but the next batch doesn't fit either: keep the unused current one.
    expect(shouldPromote({ entries: fresh, band }, next, 1500)).toBe(false);
    // ...unless the current one is used up anyway.
    expect(shouldPromote({ entries: used, band }, next, 1500)).toBe(true);
  });

  it('picks the least-shown question, then the closest difficulty and subskill', () => {
    const rng = createRng(1);
    const entries: BankEntry[] = [
      { q: q('shown', 3), shown: 1 },
      { q: q('far', 5), shown: 0 },
      { q: q('close', 3, 'history'), shown: 0 },
      { q: q('exact', 3), shown: 0 },
    ];
    expect(pickFromBank(entries, 'geography', 3, new Set(), rng)?.id).toBe('exact');
    expect(pickFromBank(entries, 'geography', 3, new Set(['exact']), rng)?.id).toBe('close');
    expect(pickFromBank(entries, 'geography', 3, new Set(['shown', 'far', 'close', 'exact']), rng)).toBeNull();
  });

  it('accepts good downloaded rows and rejects bad ones', () => {
    const row = { ...q('gk-b001-0001'), code: null };
    expect(rowToQuestion(row)?.id).toBe('gk-b001-0001');
    expect(rowToQuestion({ ...row, area: 'math' })).toBeNull();
    expect(rowToQuestion({ ...row, answer: 'Z' })).toBeNull();
    expect(rowToQuestion({ ...row, difficulty: 7 })).toBeNull();
    expect(rowToQuestion({ ...row, options: 'A,B' })).toBeNull();
  });
});

describe('mistake review', () => {
  const x = q('x');

  it('brings a mistake back after 2, then 10, then 30 questions, and is done after 3 right', () => {
    let items: ReviewItem[] = afterAnswer([], x, false, 5);
    expect(items).toEqual([{ q: x, due: 7, streak: 0 }]);
    expect(dueReview(items, 6, ['gk'], new Set())).toBeNull();
    expect(dueReview(items, 7, ['gk'], new Set())?.q.id).toBe('x');
    items = afterAnswer(items, x, true, 8);
    expect(items[0]).toMatchObject({ due: 8 + REVIEW_GAPS[1], streak: 1 });
    items = afterAnswer(items, x, true, 20);
    expect(items[0]).toMatchObject({ due: 20 + REVIEW_GAPS[2], streak: 2 });
    items = afterAnswer(items, x, true, 50);
    expect(items).toEqual([]);
  });

  it('a wrong answer starts it over', () => {
    let items = afterAnswer([], x, false, 1);
    items = afterAnswer(items, x, true, 3);
    items = afterAnswer(items, x, false, 13);
    expect(items).toEqual([{ q: x, due: 15, streak: 0 }]);
  });

  it('ignores right answers to questions not in review, skips unpicked areas and dropped ones', () => {
    expect(afterAnswer([], x, true, 1)).toEqual([]);
    const items = afterAnswer([], x, false, 1);
    expect(dueReview(items, 10, ['math'], new Set())).toBeNull();
    expect(dueReview(items, 10, ['gk'], new Set(['x']))).toBeNull();
    expect(dropReview(items, 'x')).toEqual([]);
  });

  it('a due mistake comes before a new question; the cloud source comes before the starter pack', () => {
    const rng = createRng(3);
    const review = afterAnswer([], x, false, 1);
    const fromReview = nextQuestion({ areas: ['gk'], ratings: {}, rng, review, answered: 3 });
    expect(fromReview.id).toBe('x');

    const cloud = q('gk-cloud-1', 1, 'cloudy');
    const source: QuestionSource = { subskills: () => ['cloudy'], pick: () => cloud };
    expect(nextQuestion({ areas: ['gk'], ratings: {}, rng, source }).id).toBe('gk-cloud-1');
    const empty: QuestionSource = { subskills: () => [], pick: () => null };
    expect(nextQuestion({ areas: ['gk'], ratings: {}, rng, source: empty }).id).toMatch(/^gk-\d+$/);
  });
});
