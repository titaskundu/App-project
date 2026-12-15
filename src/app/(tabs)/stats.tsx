import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';

import { AppText } from '@/components/ui/AppText';
import { Screen } from '@/components/ui/Screen';
import { useLiveBlocker } from '@/features/blocker/useLiveBlocker';
import { Segments } from '@/features/stats/components/Parts';
import { BrainTab, MuscleTab } from '@/features/stats/components/SkillTabs';
import { TimeTab } from '@/features/stats/components/TimeTab';
import { retryFill } from '@/features/stats/fill';
import { useRefreshStats } from '@/features/stats/useStatsData';
import { colors } from '@/theme/tokens';

type Tab = 'time' | 'brain' | 'muscle';
const TABS: { id: Tab; label: string }[] = [
  { id: 'time', label: 'Time' },
  { id: 'brain', label: 'Brain' },
  { id: 'muscle', label: 'Muscle' },
];
const TAB_COLOR: Record<Tab, string> = { time: colors.primary, brain: colors.brain, muscle: colors.muscle };

/** Stats (Phase 6b): `?tab=time|brain|muscle`. The numbers come from features/stats. */
export default function StatsScreen() {
  const params = useLocalSearchParams<{ tab?: string }>();
  const tab = TABS.find((t) => t.id === params.tab)?.id ?? 'time';
  useLiveBlocker(10_000);
  useRefreshStats();
  useEffect(retryFill, []);

  return (
    // A new key per tab starts each one at the top instead of at the last tab's scroll position.
    <Screen key={tab}>
      <AppText variant="title">Your progress</AppText>
      <Segments items={TABS} value={tab} onChange={(id) => router.setParams({ tab: id })} color={TAB_COLOR[tab]} />
      {tab === 'time' ? <TimeTab /> : tab === 'brain' ? <BrainTab /> : <MuscleTab />}
    </Screen>
  );
}
