import { dayKey, total, type Wallet } from '@/features/economy/rules';

/**
 * The panda's look (Phase 6a), from the Bamboo feeding history the economy keeps (`fedDays`).
 * Pure, unit-tested.
 *
 * - Style: the Brain share of Brain + Muscle Bamboo fed over the last 30 days. Neutral Bamboo (idle,
 *   Gems, bonuses) never changes the style.
 * - Mood: today's feeding. Nothing fed → proud; some extra time → full; a lot → grumpy (the
 *   style is hidden until tomorrow, so there's one grumpy image for every style).
 */

export type PandaStyle = 'sage' | 'brainy' | 'zen' | 'sporty' | 'muscular';
export type PandaMood = 'proud' | 'full' | 'grumpy';
export type PandaLook = { style: PandaStyle; mood: PandaMood };

export const STYLES: PandaStyle[] = ['sage', 'brainy', 'zen', 'sporty', 'muscular'];
export const STYLE_DAYS = 30;
/** Bamboo fed today from which the panda turns grumpy (3 feeds of 10, e.g. three tolls). */
export const GRUMPY_AT = 30;

/** Day keys (YYYY-MM-DD) of the last `days` days, today included. */
export function lastDays(now: number, days: number): string[] {
  const out: string[] = [];
  const d = new Date(now);
  for (let i = 0; i < days; i++) {
    out.push(dayKey(d.getTime()));
    d.setDate(d.getDate() - 1);
  }
  return out;
}

/** Brain share (0–1) of Brain + Muscle Bamboo fed over the last 30 days, or null if none was fed. */
export function brainShare(fedDays: Record<string, Wallet>, now: number): number | null {
  let brain = 0;
  let muscle = 0;
  for (const day of lastDays(now, STYLE_DAYS)) {
    const fed = fedDays[day];
    if (!fed) continue;
    brain += Math.max(0, fed.brain || 0);
    muscle += Math.max(0, fed.muscle || 0);
  }
  return brain + muscle > 0 ? brain / (brain + muscle) : null;
}

export function styleOf(fedDays: Record<string, Wallet>, now: number): PandaStyle {
  const share = brainShare(fedDays, now);
  if (share === null) return 'zen';
  if (share >= 0.8) return 'sage';
  if (share >= 0.6) return 'brainy';
  if (share > 0.4) return 'zen';
  if (share > 0.2) return 'sporty';
  return 'muscular';
}

export function moodOf(fedDays: Record<string, Wallet>, now: number): PandaMood {
  const today = fedDays[dayKey(now)];
  const fed = today ? total(today) : 0;
  if (fed <= 0) return 'proud';
  return fed >= GRUMPY_AT ? 'grumpy' : 'full';
}

export function lookOf(fedDays: Record<string, Wallet>, now: number): PandaLook {
  return { style: styleOf(fedDays, now), mood: moodOf(fedDays, now) };
}

/** The image for a look: `proud_sage`, `full_zen`, …, or `grumpy` for every style. */
export type PandaImageKey = `${'proud' | 'full'}_${PandaStyle}` | 'grumpy';

export function imageKey(look: PandaLook): PandaImageKey {
  return look.mood === 'grumpy' ? 'grumpy' : `${look.mood}_${look.style}`;
}
