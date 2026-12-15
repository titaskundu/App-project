import { EXERCISE_TEXT } from '@/features/muscle/toll';
import type { Exercise } from '@/features/muscle/types';

import { dayNumber, formatHm } from './days';
import { EXERCISE_SHORT, subskillLabel, type TopicScore, type WebPoint } from './skills';

/**
 * The panda's coach line on each Stats tab (Phase 6b): simple rules over the user's own numbers,
 * no AI. One line per day per tab; cheeky but kind, like the lines on Home. Pure, unit-tested.
 */

export type CoachLine = {
  text: string;
  /** A button under the line, when there's something to do about it. */
  action?: { label: string; href: '/brain?mode=practice' | `/muscle?mode=practice&exercise=${Exercise}` };
};

const pick = <T>(list: T[], day: string): T => list[dayNumber(day) % list.length];

/** An app's change in use per day: now minus before its limit (ms). */
export type AppChange = { name: string; change: number };

const FIVE_MIN = 5 * 60_000;

export function timeLine(c: {
  day: string;
  hasLimits: boolean;
  /** Time won back this week so far (ms); null without numbers. */
  reclaimed: number | null;
  changes: AppChange[];
}): CoachLine {
  if (!c.hasLimits) return { text: 'Give me an app to guard first. Then we can watch the hours come back.' };
  const sorted = [...c.changes].sort((a, b) => a.change - b.change);
  const best = sorted[0];
  const worst = sorted[sorted.length - 1];
  const lines: string[] = [];
  if (best && best.change <= -FIVE_MIN) {
    lines.push(`${best.name} gets ${formatHm(-best.change)} less of your day than it used to. It can cope.`);
  }
  if (worst && worst.change >= FIVE_MIN) {
    lines.push(`${worst.name} is sneaking up: ${formatHm(worst.change)} more a day than before. I'm watching it.`);
  }
  if (c.reclaimed !== null && c.reclaimed >= 30 * 60_000) {
    lines.push(`${formatHm(c.reclaimed)} back this week. That's yours now. No refunds.`);
  }
  if (lines.length === 0) {
    lines.push('Too early to brag. Give me a few days of numbers.', 'A quiet week so far. Every minute under the limit counts.');
  }
  return { text: pick(lines, c.day) };
}

export function brainLine(c: { day: string; count: number; topics: TopicScore[] }): CoachLine {
  const action = { label: 'Practice', href: '/brain?mode=practice' } as const;
  if (c.count === 0) return { text: 'No questions in the last 30 days. My brain is getting dusty too. Shall we?', action };
  if (c.topics.length === 0) return { text: "A few more questions and I can tell you what you're good at.", action };
  const weak = c.topics[0];
  const strong = c.topics[c.topics.length - 1];
  const percent = Math.round(weak.accuracy * 100);
  const lines: CoachLine[] = [];
  if (c.topics.length > 1) lines.push({ text: `${subskillLabel(strong.subskill)} is your best topic. I'd copy off you.` });
  if (weak.accuracy < 0.75) {
    lines.push({ text: `${subskillLabel(weak.subskill)} keeps biting back: ${percent}% right. One short round?`, action });
  } else {
    lines.push({ text: `Even your weakest topic, ${subskillLabel(weak.subskill).toLowerCase()}, is at ${percent}%. Show-off.` });
  }
  return pick(lines, c.day);
}

export function muscleLine(c: { day: string; form: WebPoint[]; practice: WebPoint[] }): CoachLine {
  const practice = (ex: string) => ({ label: 'Practice', href: `/muscle?mode=practice&exercise=${ex as Exercise}` }) as const;
  const done = c.form.filter((p) => p.now !== null).sort((a, b) => (a.now ?? 0) - (b.now ?? 0));
  if (done.length === 0) {
    return { text: 'No reps in the last 30 days. I only lift bamboo, so no judging. Five squats?', action: practice('squat') };
  }
  const weakest = done[0];
  const form = weakest.now ?? 1;
  const lines: CoachLine[] = [];
  if (form < 0.8) {
    lines.push({ text: `${weakest.label}: ${weakest.text}. ${EXERCISE_TEXT[weakest.id as Exercise].how}`, action: practice(weakest.id) });
  } else {
    lines.push({ text: `${Math.round(form * 100)}% full form or better on everything you do. Do you give autographs?` });
  }
  const skipped = c.practice.find((p) => !p.now);
  if (skipped) {
    lines.push({ text: `${EXERCISE_SHORT[skipped.id as Exercise]} haven't seen you in a while. They miss you.`, action: practice(skipped.id) });
  }
  return pick(lines, c.day);
}
