import { useBrain } from '@/features/brain/store';
import { queueReport } from '@/features/sync/sync';

import { dropQuestions } from './bankDb';

export type ReportReason = 'wrong' | 'unclear' | 'offensive';

/**
 * "Report question": queued for upload like any other event (works offline). The question is
 * also removed from this phone's batches and from mistake review, so it doesn't come back.
 * In the cloud, enough reports hide the question for everyone (see the 4b migration).
 */
export function reportQuestion(questionId: string, reason: ReportReason): void {
  queueReport(questionId, reason);
  dropQuestions([questionId]);
  useBrain.getState().forgetReview(questionId);
}
