import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { MilestoneDays } from './rules';

/**
 * A Gem request waiting for the server. Each has an id made on the phone, so sending it again
 * after a lost answer never charges or pays twice (the server checks the id).
 */
export type PendingGemOp =
  | { id: string; kind: 'welcome' }
  | { id: string; kind: 'streak'; days: MilestoneDays }
  | { id: string; kind: 'bamboo'; gems: number }
  | { id: string; kind: 'item'; item: string };

type GemsState = {
  /** Last balance the server reported (null = never heard from it on this phone). */
  balance: number | null;
  /** Shop items bought with Gems (server's list). */
  owned: string[];
  /** Requests not yet answered by the server (retried on the next foreground). */
  pending: PendingGemOp[];
  /** The welcome gift was asked for on this phone (the server pays it once per account anyway). */
  welcomeAsked: boolean;
  /** Show Home's "welcome gift" card (set when the server just paid it). */
  welcomeCard: boolean;
  /** Streak milestone just paid, for Home's card. */
  streakCard: { days: number; gems: number } | null;
  /** Start over (sign-out / delete account). */
  reset: () => void;
};

const EMPTY = {
  balance: null,
  owned: [],
  pending: [],
  welcomeAsked: false,
  welcomeCard: false,
  streakCard: null,
};

/**
 * Gems as last seen from the server, saved on the phone so the shop can show them offline.
 * The server is the source of truth: features/gems/api.ts refreshes this after every request.
 */
export const useGems = create<GemsState>()(
  persist(
    (set) => ({
      ...EMPTY,
      reset: () => set({ ...EMPTY }),
    }),
    {
      name: 'mms-gems',
      storage: createJSONStorage(() => ({
        getItem: (k) => Storage.getItemSync(k),
        setItem: (k, v) => Storage.setItemSync(k, v),
        removeItem: (k) => {
          Storage.removeItemSync(k);
        },
      })),
      partialize: (s) => ({
        balance: s.balance,
        owned: s.owned,
        pending: s.pending,
        welcomeAsked: s.welcomeAsked,
        welcomeCard: s.welcomeCard,
        streakCard: s.streakCard,
      }),
    }
  )
);
