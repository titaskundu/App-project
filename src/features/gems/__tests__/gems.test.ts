import { describe, expect, it } from '@jest/globals';

import { DEFAULT_THEME, ITEMS, itemById, NOTHING_EQUIPPED, outfitById, ownedIds, themeById, wornOf, type Equipped } from '@/features/shop/catalog';

import {
  advanceStreak,
  BUNDLES,
  currentStreak,
  dayKeepsStreak,
  finalErrorOf,
  nextDay,
  nextMilestone,
  NO_STREAK,
  type StreakDay,
} from '../rules';

// Jest runs in Node, but the app's tsconfig has no Node types: declare the two bits used here.
declare const __dirname: string;
declare function require(id: 'fs'): { readFileSync(path: string, encoding: 'utf8'): string; readdirSync(path: string): string[] };

const good = (day: string): StreakDay => ({ day, extra: {}, targets: { 'com.instagram.android:short': 15 } });
const extra = (day: string): StreakDay => ({ day, extra: { 'com.instagram.android:short': 600_000 }, targets: { 'com.instagram.android:short': 15 } });

describe('streak days', () => {
  it('counts a day under limits, not one with extra time or without limits', () => {
    expect(dayKeepsStreak(good('2026-12-01'))).toBe(true);
    expect(dayKeepsStreak(extra('2026-12-01'))).toBe(false);
    expect(dayKeepsStreak({ day: '2026-12-01', extra: {}, targets: {} })).toBe(false);
    // Blocking switched off for a while is fine, for longer it isn't.
    expect(dayKeepsStreak({ ...good('2026-12-01'), off: 15 * 60_000 })).toBe(true);
    expect(dayKeepsStreak({ ...good('2026-12-01'), off: 60 * 60_000 })).toBe(false);
    // Extra time on an app that no longer has a limit still counts as extra time.
    expect(dayKeepsStreak({ day: '2026-12-01', extra: { 'com.x.y': 1 }, targets: { 'com.a.b': 10 } })).toBe(false);
  });

  it('steps calendar days across months and years', () => {
    expect(nextDay('2026-12-09')).toBe('2026-12-10');
    expect(nextDay('2026-12-31')).toBe('2027-01-01');
    expect(nextDay('2028-02-28')).toBe('2028-02-29');
    expect(nextDay('2026-03-29')).toBe('2026-03-30'); // DST change in the EU
  });
});

describe('advanceStreak', () => {
  it('counts days in a row and reports the 7-day milestone once', () => {
    const days = ['01', '02', '03', '04', '05', '06', '07'].map((d) => good(`2026-12-${d}`));
    const r = advanceStreak(NO_STREAK, days, '2026-12-08');
    expect(r.streak).toEqual({ count: 7, lastDay: '2026-12-07' });
    expect(r.reached).toEqual([7]);
    // Running it again with the same days changes nothing.
    expect(advanceStreak(r.streak, days, '2026-12-08')).toEqual({ streak: r.streak, reached: [] });
  });

  it('ignores today and resets on extra time or a missing day', () => {
    const s = { count: 5, lastDay: '2026-12-05' };
    expect(advanceStreak(s, [good('2026-12-06'), good('2026-12-07')], '2026-12-07').streak).toEqual({ count: 6, lastDay: '2026-12-06' });
    expect(advanceStreak(s, [extra('2026-12-06')], '2026-12-08').streak).toEqual({ count: 0, lastDay: '2026-12-06' });
    // 12-06 missing (phone off all day): 12-07 starts again at 1.
    expect(advanceStreak(s, [good('2026-12-07')], '2026-12-08').streak).toEqual({ count: 1, lastDay: '2026-12-07' });
  });

  it('crosses several milestones in one go only when the count passes them', () => {
    const s = { count: 29, lastDay: '2026-12-05' };
    expect(advanceStreak(s, [good('2026-12-06')], '2026-12-07').reached).toEqual([30]);
    expect(advanceStreak({ count: 6, lastDay: '2026-12-05' }, [good('2026-12-06'), good('2026-12-07')], '2026-12-08').reached).toEqual([7]);
  });

  it('shows the streak only while yesterday was counted', () => {
    const s = { count: 4, lastDay: '2026-12-09' };
    expect(currentStreak(s, '2026-12-10')).toBe(4);
    expect(currentStreak(s, '2026-12-11')).toBe(0);
    expect(currentStreak(NO_STREAK, '2026-12-10')).toBe(0);
  });

  it('points at the next unclaimed milestone', () => {
    expect(nextMilestone(4, [])).toEqual({ days: 7, gems: 5, left: 3 });
    expect(nextMilestone(10, [7])).toEqual({ days: 30, gems: 20, left: 20 });
    expect(nextMilestone(3, [7, 30, 100])).toBeNull();
  });
});

describe('bundles and errors', () => {
  it('swaps 1 Gem for 2 Bamboo', () => {
    expect(BUNDLES.map((b) => [b.gems, b.bamboo])).toEqual([
      [15, 30],
      [30, 60],
      [60, 120],
    ]);
  });

  it('tells a "no" from the server apart from no connection', () => {
    expect(finalErrorOf('not_enough_gems')).toBe('not_enough_gems');
    expect(finalErrorOf('P0001: unknown_item')).toBe('unknown_item');
    expect(finalErrorOf('Network request failed')).toBeNull();
    expect(finalErrorOf(undefined)).toBeNull();
  });
});

describe('shop catalog', () => {
  it('has unique ids and sensible prices', () => {
    const ids = ITEMS.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ITEMS.length).toBe(36);
    for (const i of ITEMS) {
      expect(i.id).toMatch(/^[a-z0-9_]{2,40}$/);
      expect(i.id.startsWith(i.kind)).toBe(true);
      expect(i.price).toBeGreaterThan(0);
    }
  });

  it('matches the server price list for Gem items', () => {
    // Every migration that seeds shop_gem_items (5b: banners/frames/themes, 6a: outfits).
    const fs = require('fs');
    const dir = `${__dirname}/../../../../supabase/migrations`;
    const sql = fs.readdirSync(dir).map((f: string) => fs.readFileSync(`${dir}/${f}`, 'utf8')).join('\n');
    const seeded = [...sql.matchAll(/\('([a-z0-9_]+)', '(banner|frame|theme|head|face|neck)', (\d+)\)/g)].map((m) => [m[1], m[2], Number(m[3])]);
    const phone = ITEMS.filter((i) => i.currency === 'gems').map((i) => [i.id, i.kind, i.price]);
    expect(seeded.sort()).toEqual(phone.sort());
  });

  it('only shows worn items that are owned; the default theme is always owned', () => {
    const owned = ownedIds(['banner_dots'], ['frame_violet']);
    expect(owned.has(DEFAULT_THEME.id)).toBe(true);
    const old = { banner: 'banner_dots', frame: 'frame_aurora', theme: 'theme_mint' } as unknown as Equipped; // a 5b backup: no outfit slots
    expect(wornOf(old, ['banner_dots'], ['frame_violet'])).toEqual({
      banner: 'banner_dots',
      frame: null,
      theme: null,
      head: null,
      face: null,
      neck: null,
    });
    expect(wornOf({ ...NOTHING_EQUIPPED, head: 'head_beanie', neck: 'neck_medal' }, ['head_beanie'], []).head).toBe('head_beanie');
    expect(wornOf({ ...NOTHING_EQUIPPED, neck: 'neck_medal' }, [], []).neck).toBeNull();
    expect(outfitById('face_star')?.kind).toBe('face');
    expect(outfitById('banner_dots')).toBeUndefined();
    expect(themeById(null)).toBe(DEFAULT_THEME);
    expect(themeById('banner_dots')).toBe(DEFAULT_THEME);
    expect(itemById('nope')).toBeUndefined();
  });
});
