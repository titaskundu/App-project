import { describe, expect, it } from '@jest/globals';

import { dayKey, type Wallet } from '@/features/economy/rules';
import { OUTFITS } from '@/features/shop/catalog';

import { wornImage } from '../art';
import { PANDA_ART } from '../art.generated';
import { pandaLine, type LineContext } from '../lines';
import { brainShare, imageKey, lastDays, lookOf, moodOf, styleOf } from '../look';

const NOW = new Date(2026, 11, 11, 15, 0).getTime();
const TODAY = dayKey(NOW);
const daysAgo = (n: number) => {
  const d = new Date(NOW);
  d.setDate(d.getDate() - n);
  return dayKey(d.getTime());
};
const w = (brain: number, muscle: number, neutral = 0): Wallet => ({ brain, muscle, neutral });

describe('panda style', () => {
  it('lists the last 30 days, today first, across a month end', () => {
    const days = lastDays(NOW, 30);
    expect(days).toHaveLength(30);
    expect(days[0]).toBe(TODAY);
    expect(days[29]).toBe('2026-11-12');
  });

  it('starts zen when nothing was fed, and ignores neutral Bamboo', () => {
    expect(brainShare({}, NOW)).toBeNull();
    expect(styleOf({}, NOW)).toBe('zen');
    expect(styleOf({ [TODAY]: w(0, 0, 50) }, NOW)).toBe('zen');
  });

  it('follows the Brain share of the last 30 days', () => {
    expect(styleOf({ [TODAY]: w(80, 20) }, NOW)).toBe('sage');
    expect(styleOf({ [TODAY]: w(79, 21) }, NOW)).toBe('brainy');
    expect(styleOf({ [TODAY]: w(60, 40) }, NOW)).toBe('brainy');
    expect(styleOf({ [TODAY]: w(50, 50) }, NOW)).toBe('zen');
    expect(styleOf({ [TODAY]: w(40, 60) }, NOW)).toBe('sporty');
    expect(styleOf({ [TODAY]: w(20, 80) }, NOW)).toBe('muscular');
    expect(styleOf({ [TODAY]: w(0, 10) }, NOW)).toBe('muscular');
  });

  it('forgets feeding older than 30 days', () => {
    const fed = { [daysAgo(29)]: w(0, 10), [daysAgo(30)]: w(500, 0) };
    expect(styleOf(fed, NOW)).toBe('muscular');
    expect(brainShare({ [daysAgo(30)]: w(10, 0) }, NOW)).toBeNull();
  });
});

describe('panda mood', () => {
  it('is proud with nothing fed today, full with some, grumpy from 30', () => {
    expect(moodOf({}, NOW)).toBe('proud');
    expect(moodOf({ [daysAgo(1)]: w(50, 0) }, NOW)).toBe('proud');
    expect(moodOf({ [TODAY]: w(10, 0) }, NOW)).toBe('full');
    expect(moodOf({ [TODAY]: w(10, 9, 10) }, NOW)).toBe('full');
    expect(moodOf({ [TODAY]: w(10, 10, 10) }, NOW)).toBe('grumpy');
  });

  it('picks one image per look, and one grumpy image for every style', () => {
    expect(imageKey(lookOf({}, NOW))).toBe('proud_zen');
    expect(imageKey(lookOf({ [TODAY]: w(10, 0) }, NOW))).toBe('full_sage');
    expect(imageKey({ style: 'sporty', mood: 'grumpy' })).toBe('grumpy');
    expect(imageKey({ style: 'sage', mood: 'grumpy' })).toBe('grumpy');
  });
});

describe('panda lines', () => {
  const base: LineContext = {
    hasTargets: true,
    blockingOn: true,
    top: { name: 'Instagram', level: 'ok' },
    mood: 'proud',
    bamboo: 0,
    hour: 15,
    day: TODAY,
  };

  it('puts the most important thing first', () => {
    expect(pandaLine({ ...base, hasTargets: false }).tone).toBe('primary');
    expect(pandaLine({ ...base, blockingOn: false, top: { name: 'Instagram', level: 'over' } }).tone).toBe('danger');
    const over = pandaLine({ ...base, top: { name: 'Instagram', level: 'over' }, mood: 'grumpy' });
    expect(over.tone).toBe('danger');
    expect(over.text).toContain('Instagram');
    expect(pandaLine({ ...base, top: { name: 'YouTube', level: 'near' } }).text).toContain('YouTube');
    expect(pandaLine({ ...base, mood: 'grumpy' }).tone).toBe('warn');
    expect(pandaLine({ ...base, mood: 'full' }).tone).toBe('brain');
  });

  it('greets by time of day when all is calm, then mentions saved Bamboo', () => {
    expect(pandaLine({ ...base, hour: 23 }).text).toMatch(/late|Bedtime/);
    expect(pandaLine({ ...base, hour: 3 }).text).toMatch(/late|Bedtime/);
    expect(pandaLine({ ...base, hour: 8 }).text).toMatch(/[Mm]orning/);
    expect(pandaLine({ ...base, bamboo: 42 }).text).toContain('42 Bamboo');
  });

  it('keeps the same line all day and can change on another day', () => {
    const a = pandaLine({ ...base, mood: 'full' }).text;
    expect(pandaLine({ ...base, mood: 'full' }).text).toBe(a);
    const texts = new Set(Array.from({ length: 20 }, (_, i) => pandaLine({ ...base, mood: 'full', day: daysAgo(i) }).text));
    expect(texts.size).toBeGreaterThan(1);
  });
});

describe('fitted outfits', () => {
  it('has a layer for every outfit on every pose, inside the panda image', () => {
    const poses = Object.keys(PANDA_ART) as (keyof typeof PANDA_ART)[];
    expect(poses.length).toBe(11);
    for (const item of OUTFITS)
      for (const pose of poses) {
        const img = wornImage(item.id, pose);
        if (!img) throw new Error(`${item.id} has no layer for ${pose}: run npm run panda`);
        expect(img.x >= 0 && img.y >= 0 && img.x + img.w <= 768 && img.y + img.h <= 768).toBe(true);
      }
  });
});
