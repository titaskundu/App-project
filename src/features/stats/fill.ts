import { answersBefore } from '@/features/brain/history';
import { pending } from '@/features/sync/outboxDb';
import { supabase } from '@/features/sync/supabase';
import { onAccountReady, useSync } from '@/features/sync/sync';

import { addRows, firstAnswerAt } from './db';
import { useStats } from './store';

/**
 * Fills stats.db once per account with what happened before this feature, or on an older phone:
 * the account's uploaded answers, exercise sets and Bamboo, and rows still waiting to upload.
 * Rows keep their id, so nothing counts twice. Offline it's tried again next time.
 */
const SOURCES: { table: string; columns: string }[] = [
  { table: 'answers', columns: 'id, ts, mode, area, subskill, difficulty, correct, ms, fast' },
  { table: 'toll_events', columns: 'id, ts, kind, detail' },
  { table: 'bamboo_events', columns: 'id, ts, source, brain, muscle, neutral, detail' },
];
const PAGE = 1000;

let filling = false;

async function fill(): Promise<void> {
  const userId = useSync.getState().userId;
  if (!supabase || !userId || filling || useStats.getState().filledFor === userId) return;
  filling = true;
  try {
    for (const item of pending(5000)) addRows(item.table, [item.payload]);
    for (const { table, columns } of SOURCES) {
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await supabase
          .from(table)
          .select(columns)
          .order('ts')
          .order('id')
          .range(from, from + PAGE - 1);
        if (error) throw new Error(error.message);
        // Signed out (or switched account) while loading: these rows aren't for this phone anymore.
        if (useSync.getState().userId !== userId) return;
        const rows = (data ?? []) as unknown as Record<string, unknown>[];
        if (!addRows(table, rows)) throw new Error('Could not save');
        if (rows.length < PAGE) break;
      }
    }
    addOldAnswers();
    useStats.setState((s) => ({ filledFor: userId, version: s.version + 1 }));
  } catch (e) {
    // Offline or a hiccup: the next launch or foreground tries again.
    if (__DEV__) console.warn('[stats] fill', e);
  } finally {
    filling = false;
  }
}

/** Answers from before uploads existed are only in the phone's own history. */
function addOldAnswers(): void {
  const before = firstAnswerAt() ?? Date.now();
  addRows(
    'answers',
    answersBefore(before - 1000).map((a) => ({ ...a, id: `local-${a.id}`, ts: new Date(a.ts).toISOString(), correct: a.correct === 1, fast: a.fast === 1 }))
  );
}

/** Once, from the root layout. */
export function startStats(): void {
  onAccountReady(() => void fill());
}

/** Tries the fill again if it hasn't worked yet (Stats opens). */
export function retryFill(): void {
  void fill();
}
