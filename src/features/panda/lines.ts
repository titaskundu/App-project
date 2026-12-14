import type { PandaMood } from './look';

/**
 * What the panda says on Home (Phase 6a): cheeky but kind. Pure, unit-tested.
 *
 * The most important situation wins (blocking off → an app over its limit → near it → a lot of
 * extra time → the time of day …). Within a situation the line changes once a day, not on every
 * render, so it doesn't flicker.
 */

export type LineTone = 'primary' | 'danger' | 'warn' | 'brain';
export type PandaLine = { text: string; tone: LineTone };

export type LineContext = {
  /** Any blocked apps set up. */
  hasTargets: boolean;
  /** The blocker's Accessibility service is on. */
  blockingOn: boolean;
  /** The most urgent app and how close it is to its limit. */
  top: { name: string; level: 'over' | 'near' | 'ok' } | null;
  mood: PandaMood;
  bamboo: number;
  /** Local hour, 0–23. */
  hour: number;
  /** Today's date key, picks the line of the day. */
  day: string;
};

const NO_TARGETS = [
  "Pick the apps you scroll too much. I'll guard them with my life. Well, with my tail.",
  "Nothing to guard yet. Pick a few apps and I'll keep an eye on them.",
];
const BLOCKING_OFF = [
  "Blocking is off! Turn it back on in Settings. I can't guard anything with my paws tied.",
  'Blocking is off, so your apps are running wild. Turn it on in Settings.',
];
const OVER = [
  (n: string) => `${n} is out of time. A quick toll and you're back in.`,
  (n: string) => `${n} is closed for today. Unless you pay the toll. I accept squats.`,
  (n: string) => `${n} is out of time. Your brain or your legs, your choice.`,
];
const NEAR = [
  (n: string) => `Careful, ${n} is almost out of time.`,
  (n: string) => `${n} is nearly empty. Just saying.`,
  (n: string) => `A few more minutes of ${n} and I'm closing the doors.`,
];
const GRUMPY = [
  "That's a lot of extra time today. I'm not mad. I'm just chewing loudly.",
  'Three helpings of extra time? My tummy and I need a break.',
  'I ate so much bamboo today. Maybe put the phone down for a bit?',
];
const FULL = [
  'Mmm, bamboo. Earned fair and square.',
  'Full tummy, happy panda. Let’s keep it at that today.',
  "That extra time was tasty. Let's not make it a buffet.",
];
const MORNING = [
  'Morning! Fresh limits, clean slate. Let’s keep it that way.',
  'Good morning! Today’s scroll time is all yours. Spend it wisely.',
];
const NIGHT = [
  "It's late. Your apps will still be there tomorrow. So will I.",
  'Bedtime soon? Scrolling counts sheep badly.',
];
const SAVED = [
  (b: number) => `All within limits, and ${b} Bamboo saved. Look at you!`,
  (b: number) => `${b} Bamboo in the bank and every app under its limit. Proud of you.`,
];
const CALM = [
  'All within limits. A practice round earns Bamboo for later.',
  'Every app under its limit. I could get used to this.',
];

/** What the panda says for a moment when you tap it. */
const PATS = [
  'Hehe, that tickles!',
  'Careful, I bite. Bamboo, mostly.',
  'Pats accepted. Bamboo also accepted.',
  'I was napping. With my eyes open.',
  'Boop! Okay, back to guarding.',
];

export function patLine(n: number): string {
  return PATS[((n % PATS.length) + PATS.length) % PATS.length];
}

/** A small stable hash, so the same day picks the same line. */
function pick<T>(list: readonly T[], seed: string): T {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  return list[Math.abs(h) % list.length];
}

export function pandaLine(c: LineContext): PandaLine {
  if (!c.hasTargets) return { text: pick(NO_TARGETS, c.day), tone: 'primary' };
  if (!c.blockingOn) return { text: pick(BLOCKING_OFF, c.day), tone: 'danger' };
  if (c.top?.level === 'over') return { text: pick(OVER, c.day + c.top.name)(c.top.name), tone: 'danger' };
  if (c.top?.level === 'near') return { text: pick(NEAR, c.day + c.top.name)(c.top.name), tone: 'warn' };
  if (c.mood === 'grumpy') return { text: pick(GRUMPY, c.day), tone: 'warn' };
  if (c.mood === 'full') return { text: pick(FULL, c.day), tone: 'brain' };
  if (c.hour >= 22 || c.hour < 5) return { text: pick(NIGHT, c.day), tone: 'primary' };
  if (c.hour < 11) return { text: pick(MORNING, c.day), tone: 'brain' };
  if (c.bamboo > 0) return { text: pick(SAVED, c.day)(c.bamboo), tone: 'brain' };
  return { text: pick(CALM, c.day), tone: 'brain' };
}
