import type { QuestionSource } from '@/features/brain/select';
import type { Area } from '@/features/brain/types';

import { bankSubskills, isBankArea, pickFromBank, shouldPromote } from './bank';
import { getBatch, noteShown, promote } from './bankDb';

/**
 * The Brain session's view of the downloaded batches (works fully offline).
 * Call `rotateBanks` when a session starts: if a batch is used up (or the level moved) and the
 * next one is already on the phone, it's swapped in right away, without internet.
 */
export function rotateBanks(areas: Area[], ratingOf: (area: Area) => number): void {
  for (const area of areas) {
    if (!isBankArea(area)) continue;
    if (shouldPromote(getBatch(area, 'current'), getBatch(area, 'next'), ratingOf(area))) promote(area);
  }
}

export const bankSource: QuestionSource = {
  subskills: (area) => (isBankArea(area) ? bankSubskills(getBatch(area, 'current')?.entries ?? []) : []),
  pick: (area, subskill, difficulty, seen, rng) => {
    if (!isBankArea(area)) return null;
    const entries = getBatch(area, 'current')?.entries ?? [];
    return pickFromBank(entries, subskill, difficulty, seen, rng);
  },
};

/** Call after a question is shown (any source; only cloud questions are counted). */
export function noteQuestionShown(area: Area, id: string): void {
  if (isBankArea(area)) noteShown(area, id);
}
