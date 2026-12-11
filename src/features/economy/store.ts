import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { NO_STREAK, type Streak } from '@/features/gems/rules';
import { NOTHING_EQUIPPED, type Equipped } from '@/features/shop/catalog';

import { EMPTY_WALLET, type Wallet, type WeekCount } from './rules';

/** The last midnight bonus, shown once on Home. */
export type LastBonus = { day: string; unusedMinutes: number; bamboo: number; seen: boolean };

/** What's backed up to the account (see sync/snapshot.ts). */
export type EconomyData = {
  wallet: Wallet;
  /** Bamboo fed per local day (last 30 days): the Phase 6 panda's style comes from this. */
  fedDays: Record<string, Wallet>;
  fedTotal: number;
  earnedTotal: number;
  /** Limit changes are free until then (ms); null until first set. */
  freeUntil: number | null;
  /** Paid limit changes this week. */
  week: WeekCount;
  /** Finished days whose midnight bonus was already given. */
  claimedDays: string[];
  /** Shop items bought with Bamboo (Gem items are kept by the server, see features/gems). */
  owned: string[];
  /** What's worn: banner and frame on the profile, theme on the Toll screen. */
  equipped: Equipped;
  /** Days in a row under every limit (Phase 5b Gem milestones). */
  streak: Streak;
  /** Streak milestones (7/30/100) already sent to the server for their Gems. */
  milestones: number[];
};

type EconomyState = EconomyData & {
  lastBonus: LastBonus | null;
  /** Old banked practice minutes were turned into Bamboo (once). */
  migrated: boolean;
  /** Replace with a backup (new phone). */
  restore: (d: EconomyData) => void;
  /** Start over (sign-out / delete account). The free-days end stays, so signing out can't restart it. */
  reset: () => void;
};

export const EMPTY_ECONOMY: EconomyData = {
  wallet: { ...EMPTY_WALLET },
  fedDays: {},
  fedTotal: 0,
  earnedTotal: 0,
  freeUntil: null,
  week: { week: '', count: 0 },
  claimedDays: [],
  owned: [],
  equipped: { ...NOTHING_EQUIPPED },
  streak: { ...NO_STREAK },
  milestones: [],
};

/**
 * The Bamboo wallet, saved on the phone (kv-store: synchronous, ready on the first render, works
 * offline). Changes go through economy/actions.ts, which also queues them for upload.
 */
export const useEconomy = create<EconomyState>()(
  persist(
    (set) => ({
      ...EMPTY_ECONOMY,
      lastBonus: null,
      migrated: false,
      restore: (d) => set((s) => ({ ...d, freeUntil: d.freeUntil ?? s.freeUntil, lastBonus: null })),
      reset: () => set((s) => ({ ...EMPTY_ECONOMY, freeUntil: s.freeUntil, lastBonus: null, migrated: true })),
    }),
    {
      name: 'mms-economy',
      storage: createJSONStorage(() => ({
        getItem: (k) => Storage.getItemSync(k),
        setItem: (k, v) => Storage.setItemSync(k, v),
        removeItem: (k) => {
          Storage.removeItemSync(k);
        },
      })),
      partialize: (s) => ({
        wallet: s.wallet,
        fedDays: s.fedDays,
        fedTotal: s.fedTotal,
        earnedTotal: s.earnedTotal,
        freeUntil: s.freeUntil,
        week: s.week,
        claimedDays: s.claimedDays,
        owned: s.owned,
        equipped: s.equipped,
        streak: s.streak,
        milestones: s.milestones,
        lastBonus: s.lastBonus,
        migrated: s.migrated,
      }),
    }
  )
);

/** Bamboo held right now. */
export function useBambooTotal(): number {
  return useEconomy((s) => s.wallet.brain + s.wallet.muscle + s.wallet.neutral);
}
