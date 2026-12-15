import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { AppState } from 'react-native';

import { addDays, mondayOf } from './days';
import { loadAnswers, loadFarm, loadSets, loadUsage } from './db';
import { refreshStats } from './refresh';
import { farmByDay } from './rows';
import { useStats } from './store';
import { weekReclaimed, type Reclaimed } from './time';

/** Everything the Stats tab draws, read from stats.db; `version` changes when the data does. */
function readAll(today: string, version: number) {
  return {
    version,
    answers: loadAnswers(),
    sets: loadSets(),
    farm: farmByDay(loadFarm(addDays(today, -31))),
    usage: loadUsage(addDays(today, -35)),
  };
}

export function useStatsData() {
  const version = useStats((s) => s.version);
  const today = useStats((s) => s.day);
  const data = useMemo(() => readAll(today, version), [today, version]);
  return { ...data, today };
}

/** Keeps the numbers fresh while a screen is open: on focus, every minute, and when the app returns. */
export function useRefreshStats() {
  useFocusEffect(
    useCallback(() => {
      void refreshStats();
      const timer = setInterval(() => void refreshStats(), 61_000);
      // Coming back may mean Usage access was just turned on: read right away.
      const sub = AppState.addEventListener('change', (st) => {
        if (st === 'active') void refreshStats(true);
      });
      return () => {
        clearInterval(timer);
        sub.remove();
      };
    }, [])
  );
}

/** Time won back this week, today so far included. `days` 0 = nothing to show yet. */
export function useWeekReclaimed(): Reclaimed & { days: number } {
  const today = useStats((s) => s.day);
  const reclaimed = useStats((s) => s.reclaimed);
  const live = useStats((s) => s.todayReclaimed);
  return weekReclaimed(mondayOf(today), live ? { ...reclaimed, [today]: live } : reclaimed);
}
