import { describe, expect, it } from '@jest/globals';

import {
  addFed,
  brainPracticeBamboo,
  brainTollBamboo,
  bumpWeek,
  changeCost,
  dayKey,
  FED_DAYS_KEEP,
  idlePile,
  IDLE_MS_PER_BAMBOO,
  limitPrice,
  midnightBonus,
  musclePracticeBamboo,
  muscleTollBamboo,
  paidChanges,
  takePreferring,
  takeProportional,
  total,
  unclaimedDays,
  weekKey,
  type Wallet,
} from '../rules';

const w = (brain: number, muscle: number, neutral: number): Wallet => ({ brain, muscle, neutral });
const DAY = 86_400_000;

describe('earning', () => {
  it('pays 10 + bonus for tolls and 5 + half bonus for practice', () => {
    expect(brainTollBamboo(0)).toBe(10);
    expect(brainTollBamboo(2)).toBe(14);
    expect(brainTollBamboo(50)).toBe(20);
    expect(muscleTollBamboo(5, 5)).toBe(15); // ≥80% full form: +5
    expect(muscleTollBamboo(3, 5)).toBe(12); // ≥50%: +2
    expect(muscleTollBamboo(0, 5)).toBe(10);
    expect(brainPracticeBamboo(0)).toBe(5);
    expect(brainPracticeBamboo(3)).toBe(8);
    expect(brainPracticeBamboo(9)).toBe(10);
    expect(musclePracticeBamboo(5, 5)).toBe(8); // +3
    expect(musclePracticeBamboo(3, 5)).toBe(6); // +1
    expect(musclePracticeBamboo(0, 5)).toBe(5);
  });

  it('grows the idle pile 1 per 10 min up to 60', () => {
    expect(idlePile(0)).toBe(0);
    expect(idlePile(IDLE_MS_PER_BAMBOO - 1)).toBe(0);
    expect(idlePile(IDLE_MS_PER_BAMBOO * 7.5)).toBe(7);
    expect(idlePile(IDLE_MS_PER_BAMBOO * 500)).toBe(60);
  });
});

describe('spending', () => {
  it('takes from each kind in proportion, adding up exactly', () => {
    expect(takeProportional(w(10, 10, 0), 10)).toEqual(w(5, 5, 0));
    expect(takeProportional(w(30, 10, 0), 10)).toEqual(w(8, 2, 0)); // 7.5 / 2.5 → largest remainder
    const t = takeProportional(w(7, 3, 5), 11)!;
    expect(total(t)).toBe(11);
    expect(t.brain).toBeLessThanOrEqual(7);
    expect(t.muscle).toBeLessThanOrEqual(3);
    expect(t.neutral).toBeLessThanOrEqual(5);
    expect(takeProportional(w(1, 1, 1), 3)).toEqual(w(1, 1, 1));
    expect(takeProportional(w(5, 0, 0), 6)).toBeNull();
    expect(takeProportional(w(5, 0, 0), 0)).toEqual(w(0, 0, 0));
  });

  it('a toll feeds what it just earned first', () => {
    expect(takePreferring(w(14, 30, 20), 'brain', 10)).toEqual(w(10, 0, 0));
    // Only 4 Muscle left: the other 6 come proportionally from the rest.
    const t = takePreferring(w(10, 4, 10), 'muscle', 10)!;
    expect(t.muscle).toBe(4);
    expect(total(t)).toBe(10);
    expect(takePreferring(w(2, 0, 0), 'brain', 10)).toBeNull();
  });
});

describe('midnight bonus', () => {
  const day = (usage: Record<string, number>, extra: Record<string, number> = {}) => ({
    day: '2026-12-08',
    targets: { app: 60, 'app:short': 30 },
    usage,
    extra,
  });

  it('1 per 5 unused minutes across limits, max 30', () => {
    expect(midnightBonus(day({ app: 20 * 60_000, 'app:short': 10 * 60_000 }))).toEqual({ unusedMinutes: 60, bamboo: 12 });
    expect(midnightBonus(day({}))).toEqual({ unusedMinutes: 90, bamboo: 18 });
    expect(midnightBonus({ ...day({}), targets: { a: 120, b: 120 } }).bamboo).toBe(30);
  });

  it('a limit that got extra time (or went over) counts 0', () => {
    expect(midnightBonus(day({ app: 90 * 60_000 }, { app: 30 * 60_000 }))).toEqual({ unusedMinutes: 30, bamboo: 6 });
    expect(midnightBonus(day({ app: 80 * 60_000, 'app:short': 40 * 60_000 }))).toEqual({ unusedMinutes: 0, bamboo: 0 });
    expect(midnightBonus({ day: 'x', targets: {}, usage: {}, extra: {} }).bamboo).toBe(0);
  });

  it('time with blocking switched off is not "unused"', () => {
    expect(midnightBonus({ ...day({}), off: 24 * 60 * 60_000 })).toEqual({ unusedMinutes: 0, bamboo: 0 });
    expect(midnightBonus({ ...day({}), off: 10 * 60_000 })).toEqual({ unusedMinutes: 70, bamboo: 14 });
  });

  it('claims each finished day once, never today', () => {
    const days = [{ day: '2026-12-07' }, { day: '2026-12-05' }, { day: '2026-12-08' }].map((d) => ({ ...d, targets: {}, usage: {}, extra: {} }));
    expect(unclaimedDays(days, ['2026-12-05'], '2026-12-08').map((d) => d.day)).toEqual(['2026-12-07']);
    expect(unclaimedDays(days, [], '2026-12-09').map((d) => d.day)).toEqual(['2026-12-05', '2026-12-07', '2026-12-08']);
  });
});

describe('limit changes', () => {
  const before = { 'com.a': 30, 'com.b:short': 15, 'com.b': 60 };

  it('lowering limits and adding apps is free', () => {
    expect(paidChanges(before, { ...before, 'com.a': 15 })).toBe(0);
    expect(paidChanges(before, { ...before, 'com.c': 10 })).toBe(0);
    expect(paidChanges({ 'com.b': 60 }, { 'com.b': 60, 'com.b:short': 10 })).toBe(0);
  });

  it('raising costs one change per started 15 minutes; removing an app is one change', () => {
    expect(paidChanges(before, { ...before, 'com.a': 45 })).toBe(1);
    expect(paidChanges(before, { ...before, 'com.a': 60 })).toBe(2);
    expect(paidChanges(before, { ...before, 'com.a': 31 })).toBe(1);
    expect(paidChanges(before, { 'com.a': 30 })).toBe(1); // com.b gone (both limits) = 1
    expect(paidChanges(before, { 'com.a': 30, 'com.b': 60 })).toBe(1); // dropped the Reels limit
  });

  it('prices rise 30 → 60 → 120 within a week, then reset on Monday', () => {
    expect(changeCost(0, 1)).toBe(30);
    expect(changeCost(1, 1)).toBe(60);
    expect(changeCost(0, 3)).toBe(210);
    expect(changeCost(5, 2)).toBe(240);
    // Wednesday 2026-12-09 → that week's Monday is 2026-12-07.
    const wed = new Date(2026, 11, 9, 15).getTime();
    expect(weekKey(wed)).toBe('2026-12-07');
    expect(weekKey(new Date(2026, 11, 7, 0, 5).getTime())).toBe('2026-12-07');
    expect(weekKey(new Date(2026, 11, 13, 23).getTime())).toBe('2026-12-07'); // Sunday
    expect(bumpWeek({ week: '2026-12-07', count: 1 }, wed, 2)).toEqual({ week: '2026-12-07', count: 3 });
    expect(bumpWeek({ week: '2026-11-30', count: 4 }, wed, 1)).toEqual({ week: '2026-12-07', count: 1 });
  });

  it('is free during the first week after setup', () => {
    const now = new Date(2026, 11, 9, 12).getTime();
    const raise = { ...before, 'com.a': 60 };
    expect(limitPrice(before, raise, now, now + DAY, { week: '', count: 0 })).toMatchObject({ changes: 2, cost: 0, free: true });
    expect(limitPrice(before, raise, now, now - 1, { week: '', count: 0 })).toEqual({ changes: 2, cost: 90, free: false, next: 120 });
    expect(limitPrice(before, raise, now, now - 1, { week: weekKey(now), count: 1 })).toMatchObject({ cost: 180 });
    // Last week's count doesn't carry over.
    expect(limitPrice(before, raise, now, now - 1, { week: '2026-11-30', count: 3 })).toMatchObject({ cost: 90 });
    expect(limitPrice(before, before, now, now - 1, { week: '', count: 0 })).toMatchObject({ changes: 0, cost: 0 });
  });
});

describe('feeding history', () => {
  it('adds up per day and keeps the last 30 days', () => {
    let days: Record<string, Wallet> = {};
    days = addFed(days, '2026-12-08', w(10, 0, 0));
    days = addFed(days, '2026-12-08', w(0, 5, 5));
    expect(days['2026-12-08']).toEqual(w(10, 5, 5));
    const start = new Date(2026, 0, 1).getTime();
    for (let i = 0; i < 40; i++) days = addFed(days, dayKey(start + i * DAY), w(1, 0, 0));
    expect(Object.keys(days)).toHaveLength(FED_DAYS_KEEP);
    expect(days['2026-12-08']).toEqual(w(10, 5, 5)); // newest kept
  });
});
