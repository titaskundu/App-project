import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { dayKey } from '@/features/economy/rules';

import { clearStatsDb } from './db';
import type { Baseline, Reclaimed } from './time';

/**
 * The small part of Stats that's backed up to the account (inside the 'blocker' snapshot): each
 * app's "before limits" average and one time-won-back total per finished day. Minutes per app per
 * day stay on this phone (db.ts).
 */
export type TimeBackup = {
  /** pkg → its average use per day before its first limit. Set once, never changed later. */
  baselines: Record<string, Baseline>;
  /** The same for the whole phone (ms per day); null when unknown. */
  phoneBefore: number | null;
  /** Finished days only. */
  reclaimed: Record<string, Reclaimed>;
};

type StatsState = TimeBackup & {
  /** The first refresh ran: limits found after that are new ones (their "before" ends then). */
  started: boolean;
  /** The last day read from Android's usage log (read again next time, it may not have been over). */
  exactThrough: string | null;
  /** The account whose history was already added to stats.db. */
  filledFor: string | null;
  /** Monday of the last recap that was dismissed. */
  recapSeen: string | null;

  // Not saved:
  /** Goes up when stats.db changes, so screens read it again. */
  version: number;
  /** Today's date, kept fresh by refreshStats. */
  day: string;
  /** Today's time won back so far. */
  todayReclaimed: Reclaimed | null;
  /** Android's "Usage access" is on. */
  hasAccess: boolean;

  bump: () => void;
  restore: (b: TimeBackup) => void;
  /** Sign-out: forget the account's numbers. The averages stay, like the limits they belong to. */
  reset: () => void;
};

const KEEP_DAYS = 400;

/** Adds finished days and keeps the newest KEEP_DAYS. */
export function mergeReclaimed(old: Record<string, Reclaimed>, add: Record<string, Reclaimed>): Record<string, Reclaimed> {
  const all = { ...old, ...add };
  const keep = Object.keys(all).sort().slice(-KEEP_DAYS);
  return Object.fromEntries(keep.map((k) => [k, all[k]]));
}

export const useStats = create<StatsState>()(
  persist(
    (set) => ({
      baselines: {},
      phoneBefore: null,
      reclaimed: {},
      started: false,
      exactThrough: null,
      filledFor: null,
      recapSeen: null,
      version: 0,
      day: dayKey(Date.now()),
      todayReclaimed: null,
      hasAccess: false,

      bump: () => set((s) => ({ version: s.version + 1 })),
      restore: (b) =>
        set((s) => ({
          baselines: { ...s.baselines, ...b.baselines },
          phoneBefore: b.phoneBefore ?? s.phoneBefore,
          reclaimed: mergeReclaimed(s.reclaimed, b.reclaimed),
        })),
      reset: () => {
        clearStatsDb();
        set((s) => ({
          reclaimed: {},
          exactThrough: null,
          filledFor: null,
          recapSeen: null,
          todayReclaimed: null,
          version: s.version + 1,
        }));
      },
    }),
    {
      name: 'mms-stats',
      storage: createJSONStorage(() => ({
        getItem: (k) => Storage.getItemSync(k),
        setItem: (k, v) => Storage.setItemSync(k, v),
        removeItem: (k) => {
          Storage.removeItemSync(k);
        },
      })),
      partialize: (s) => ({
        baselines: s.baselines,
        phoneBefore: s.phoneBefore,
        reclaimed: s.reclaimed,
        started: s.started,
        exactThrough: s.exactThrough,
        filledFor: s.filledFor,
        recapSeen: s.recapSeen,
      }),
    }
  )
);
