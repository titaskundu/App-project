import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { ChunkyButton } from '@/components/ui/ChunkyButton';
import { AppIcon, useAppIcons } from '@/features/blocker/components/AppIcon';
import { trackedPackages } from '@/features/blocker/limits';
import { appLabel, useBlocker } from '@/features/blocker/store';
import { colors, space } from '@/theme/tokens';
import { AppBlocker, type InstalledApp } from '@modules/app-blocker';

import { timeLine } from '../coach';
import { addDays, daysUpTo, formatHm, shortDay } from '../days';
import { useStats } from '../store';
import { recentAverage, topApps, trend, weekAgainstWeek, worth } from '../time';
import { useStatsData, useWeekReclaimed } from '../useStatsData';
import { ChartCard, CompareBars, FarmCalendar, Legend, TrendChart, WeekCompareChart } from './Charts';
import { Coach, Segments } from './Parts';

type Scope = 'limited' | 'phone';

/** Time tab: time won back, screen-time graphs and the Bamboo calendar. */
export function TimeTab() {
  const { today, usage, farm } = useStatsData();
  const won = useWeekReclaimed();
  const { apps, targets } = useBlocker();
  const hasAccess = useStats((s) => s.hasAccess);
  const baselines = useStats((s) => s.baselines);
  const phoneBefore = useStats((s) => s.phoneBefore);
  const [scope, setScope] = useState<Scope>('limited');

  const limited = trackedPackages(targets);
  const phone = hasAccess && (scope === 'phone' || limited.length === 0);
  const pkgs = phone ? ('all' as const) : limited;
  const shown = phone ? topApps(today, usage, 5) : limited;
  useAppIcons([...new Set([...limited, ...shown])]);

  // The dashed line only makes sense when every app in the total has a "before".
  const before = limited.map((p) => baselines[p]?.ms ?? null);
  const average = !hasAccess
    ? null
    : phone
      ? phoneBefore
      : limited.length > 0 && before.every((b) => b !== null)
        ? before.reduce((a: number, b) => a + (b as number), 0)
        : null;

  const yesterday = addDays(today, -1);
  const line = trend(yesterday, 30, usage, pkgs);
  const enoughDays = line.filter((p) => p.ms !== null).length >= 3;
  const averaged = line.filter((p) => usage[p.day]?.quality === 'average').map((p) => p.day);
  const changes = limited.flatMap((p) => {
    const was = baselines[p]?.ms;
    const now = recentAverage(today, usage, [p]);
    return hasAccess && was != null && now !== null ? [{ name: nameOf(apps, p), change: now - was }] : [];
  });
  const rows = shown
    .map((p) => ({
      id: p,
      label: nameOf(apps, p),
      icon: <AppIcon pkg={p} label={nameOf(apps, p)} size={36} />,
      now: recentAverage(today, usage, [p]) ?? 0,
      before: phone || !hasAccess ? undefined : baselines[p]?.ms,
    }))
    .sort((a, b) => Math.max(b.now, b.before ?? 0) - Math.max(a.now, a.before ?? 0));
  const hasRows = rows.length > 0 && recentAverage(today, usage, pkgs) !== null;
  const value = won.days > 0 ? worth(won.ms, today) : null;

  return (
    <>
      <Card tint={colors.primarySoft} border={colors.primary} edge={colors.primaryDark} style={styles.hero}>
        <View style={styles.heroHead}>
          <AppText variant="label" uppercase color={colors.primaryDark} style={styles.flex}>
            Won back this week
          </AppText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Share your week as a picture"
            hitSlop={8}
            onPress={() => router.push('/share-week')}
            style={({ pressed }) => [styles.share, pressed && styles.pressed]}>
            <Ionicons name="share-social" size={20} color={colors.primaryDark} />
          </Pressable>
        </View>
        <View style={styles.heroValue}>
          <AppText variant="hero">{won.days > 0 ? formatHm(won.ms) : '–'}</AppText>
          {won.days > 0 && won.est && <Chip label="Estimate" color={colors.primaryDark} bg={colors.surface} />}
        </View>
        <AppText color={colors.text}>
          {won.days === 0
            ? limited.length === 0
              ? 'Set a limit for an app, and the time you win back shows up here.'
              : 'No numbers yet this week. They need blocking or Usage access to be on.'
            : (value ?? 'Nothing won back yet this week. Every minute counts.')}
        </AppText>
        {won.days > 0 && (
          <AppText variant="caption" color={colors.textMuted}>
            {won.est
              ? 'Counted from the minutes you left unused under your limits.'
              : 'Compared with how much you used these apps before you set limits.'}
          </AppText>
        )}
      </Card>

      <Coach
        line={timeLine({ day: today, hasLimits: limited.length > 0, reclaimed: won.days > 0 ? won.ms : null, changes })}
        tone="primary"
        color={colors.primary}
      />

      {!hasAccess && <AccessCard />}
      {hasAccess && limited.length > 0 && (
        <Segments
          items={[
            { id: 'limited', label: 'Limited apps' },
            { id: 'phone', label: 'Whole phone' },
          ]}
          value={scope}
          onChange={setScope}
        />
      )}

      {hasRows ? (
        <>
          <ChartCard title="This week and last week">
            <WeekCompareChart days={weekAgainstWeek(today, usage, pkgs)} today={today} average={average} color={colors.primary} />
            <Legend
              items={[
                { label: 'This week', color: colors.primary },
                { label: 'Last week', color: colors.chartMuted },
                ...(average !== null ? [{ label: `Before limits ${formatHm(average)}`, color: colors.textMuted, dashed: true }] : []),
              ]}
            />
          </ChartCard>

          <ChartCard
            title={phone ? 'Your most used apps' : hasAccess ? 'Before limits and now' : 'Your limited apps'}
            note="Average per day over the last 7 days">
            <CompareBars rows={rows} color={colors.primary} format={formatHm} />
            {!phone && hasAccess && (
              <Legend
                items={[
                  { label: 'Before limits', color: colors.chartMuted },
                  { label: 'Now', color: colors.primary },
                ]}
              />
            )}
          </ChartCard>

          {enoughDays && (
            <ChartCard title="The last 30 days" note={phone ? 'Time on your phone per day' : 'Time in your limited apps per day'}>
              <TrendChart points={line} average={average} color={colors.primary} />
              {average !== null && <Legend items={[{ label: `Before limits ${formatHm(average)}`, color: colors.textMuted, dashed: true }]} />}
              {averaged.length > 0 && (
                <AppText variant="caption" color={colors.textMuted}>
                  {`Up to ${shortDay(averaged[averaged.length - 1])}, Android only kept weekly averages.`}
                </AppText>
              )}
            </ChartCard>
          )}
        </>
      ) : (
        <Card style={styles.empty}>
          <AppText variant="bodyLg">No screen time to show yet</AppText>
          <AppText color={colors.textMuted}>
            {limited.length === 0 ? 'Pick the apps you scroll too much, and their graphs show up here.' : 'Your graphs start after the first full day.'}
          </AppText>
          {limited.length === 0 && <ChunkyButton label="Pick apps" onPress={() => router.push('/blocked-apps')} />}
        </Card>
      )}

      <ChartCard title="Bamboo farmed" note="From questions, exercise and screen-free time">
        <FarmCalendar days={daysUpTo(today, 30)} farm={farm} />
      </ChartCard>
    </>
  );
}

/** Asks for Android's "Usage access". Everything else works without it. */
function AccessCard() {
  return (
    <Card border={colors.primary} edge={colors.primaryDark} style={styles.access}>
      <AppText variant="bodyLg">See your real before and after</AppText>
      <AppText color={colors.textMuted}>
        Android remembers how much you used your apps before you set limits. Turn on Usage access for Mind-Muscle Sync to compare.
      </AppText>
      <AppText variant="caption" color={colors.textMuted}>
        Your minutes per app stay on this phone. Only averages and daily totals go into your backup.
      </AppText>
      <ChunkyButton label="Open settings" onPress={() => AppBlocker.openUsageAccessSettings()} />
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hero: { padding: space.md, gap: space.xs },
  heroHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  heroValue: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  share: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  pressed: { opacity: 0.6 },
  access: { padding: space.md },
  empty: { padding: space.md },
});

/** The blocker's app list leaves out this app itself, so name it here (package from app.json). */
const OWN_PACKAGE = 'com.mindmusclesync.app';
function nameOf(apps: InstalledApp[], pkg: string): string {
  return pkg === OWN_PACKAGE ? 'Mind-Muscle Sync' : appLabel(apps, pkg);
}
