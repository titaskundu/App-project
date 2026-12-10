import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { K_CALIBRATION, updateRatings, type Ratings } from './rating';
import { afterAnswer, dropReview, type ReviewItem } from './review';
import type { AnswerRecord, Area, Question } from './types';

/** Local date "YYYY-MM-DD", so daily things reset at the user's midnight. */
export function todayKey(d = new Date()): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

const SEEN_KEEP = 150;

type BrainState = {
  /** Areas picked in the interests quiz (empty = not set up yet). */
  areas: Area[];
  ratings: Ratings;
  /** Recently seen starter-pack question ids (newest last), to avoid repeats. */
  seen: string[];
  calibrated: boolean;
  /** Fast answers so far (become Sparks in Phase 5). */
  fastAnswers: number;
  /** Answers ever given (the mistake-review clock). */
  answered: number;
  /** Mistakes waiting to come back (review.ts). */
  review: ReviewItem[];

  setAreas: (areas: Area[]) => void;
  /** Records an answer: ratings, recently seen, and mistake review (not in calibration). */
  recordAnswer: (a: AnswerRecord, q: Question, calibration?: boolean) => void;
  /** Stops a question from coming back for review (it was reported). */
  forgetReview: (questionId: string) => void;
  setCalibrated: () => void;
  /** Replace progress with a backup (new phone). */
  restore: (b: {
    areas: Area[];
    ratings: Ratings;
    calibrated: boolean;
    fastAnswers: number;
    seen: string[];
    answered?: number;
    review?: ReviewItem[];
  }) => void;
  /** Start over ("Delete my data"). */
  resetProgress: () => void;
};

/**
 * Brain progress, saved on the phone with expo-sqlite's key-value store (synchronous, so it's
 * ready on the first render and works offline).
 */
export const useBrain = create<BrainState>()(
  persist(
    (set) => ({
      areas: [],
      ratings: {},
      seen: [],
      calibrated: false,
      fastAnswers: 0,
      answered: 0,
      review: [],

      setAreas: (areas) => set({ areas }),

      recordAnswer: (a, q, calibration = false) =>
        set((s) => {
          const answered = s.answered + 1;
          return {
            ratings: updateRatings(s.ratings, a, calibration ? K_CALIBRATION : undefined),
            seen: a.area === 'math' || a.area === 'logic' ? s.seen : [...s.seen.filter((id) => id !== a.questionId), a.questionId].slice(-SEEN_KEEP),
            fastAnswers: s.fastAnswers + (a.correct && a.fast ? 1 : 0),
            answered,
            review: calibration ? s.review : afterAnswer(s.review, q, a.correct, answered),
          };
        }),

      forgetReview: (questionId) => set((s) => ({ review: dropReview(s.review, questionId) })),

      setCalibrated: () => set({ calibrated: true }),

      restore: (b) =>
        set({
          areas: b.areas,
          ratings: b.ratings,
          calibrated: b.calibrated,
          fastAnswers: b.fastAnswers,
          seen: b.seen,
          answered: b.answered ?? 0,
          review: b.review ?? [],
        }),

      resetProgress: () =>
        set({
          areas: [],
          ratings: {},
          seen: [],
          calibrated: false,
          fastAnswers: 0,
          answered: 0,
          review: [],
        }),
    }),
    {
      name: 'mms-brain',
      storage: createJSONStorage(() => ({
        getItem: (k) => Storage.getItemSync(k),
        setItem: (k, v) => Storage.setItemSync(k, v),
        removeItem: (k) => {
          Storage.removeItemSync(k);
        },
      })),
      partialize: (s) => ({
        areas: s.areas,
        ratings: s.ratings,
        seen: s.seen,
        calibrated: s.calibrated,
        fastAnswers: s.fastAnswers,
        answered: s.answered,
        review: s.review,
      }),
    }
  )
);
