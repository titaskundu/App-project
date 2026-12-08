import type { Area, Question } from '../types';
import { CODING_PACK } from './coding';
import { GK_PACK } from './gk';
import { WORDS_PACK } from './words';

/**
 * Hand-written starter pack bundled with the app: the offline safety net for the areas that
 * can't be generated on the phone. From Phase 4, AI-generated batches downloaded from Supabase
 * take over and this becomes the last resort.
 */
export const STARTER_PACK: Partial<Record<Area, Question[]>> = {
  gk: GK_PACK,
  coding: CODING_PACK,
  words: WORDS_PACK,
};

export { validateQuestions } from './validate';
