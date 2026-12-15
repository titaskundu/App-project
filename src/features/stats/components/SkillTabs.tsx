import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Card } from '@/components/ui/Card';
import { ChunkyButton } from '@/components/ui/ChunkyButton';
import { AREA_IDS, areaTitle } from '@/features/brain/areas';
import { useBrain } from '@/features/brain/store';
import type { Area } from '@/features/brain/types';
import { EXERCISE_ORDER } from '@/features/muscle/toll';
import { useMuscle } from '@/features/muscle/store';
import { colors, space } from '@/theme/tokens';

import { brainLine, muscleLine } from '../coach';
import {
  brainCorners,
  brainSummary,
  brainWeb,
  EXERCISE_SHORT,
  muscleSummary,
  muscleWeb,
  perWeek,
  topicScores,
  type BrainMode,
  type MuscleMode,
} from '../skills';
import { sampleSets, totalsOf } from '../sample';
import { useStatsData } from '../useStatsData';
import { ChartCard, CompareBars, Legend, showsBefore, TopicBars, WebGraph, WeekColumns } from './Charts';
import { Coach, Segments, Tiles } from './Parts';

const WEEKS = 8;
/** More corners than this and the labels run into each other: show the most practiced ones. */
const MAX_CORNERS = 8;
const percent = (share: number | null) => (share === null ? '–' : `${Math.round(share * 100)}%`);

const webLegend = (color: string, before: boolean) => [
  { label: 'Last 30 days', color },
  ...(before ? [{ label: '30 days before', color: colors.textMuted, dashed: true }] : []),
];

/** Brain tab: the web of your areas, right answers, speed and questions per week. */
export function BrainTab() {
  const { answers, today } = useStatsData();
  const areas = useBrain((s) => s.areas);
  const ratings = useBrain((s) => s.ratings);
  const [mode, setMode] = useState<BrainMode>('level');
  const [open, setOpen] = useState<Area | null>(null);

  const sum = brainSummary(answers, today);
  let corners = brainCorners(areas, ratings, answers, null);
  const areaWeb = corners.every((c) => AREA_IDS.includes(c.key as Area));
  const trimmed = corners.length > MAX_CORNERS;
  if (trimmed) {
    const count = (key: string) => answers.filter((a) => `${a.area}/${a.subskill}` === key).length;
    const top = new Set([...corners].sort((a, b) => count(b.key) - count(a.key)).slice(0, MAX_CORNERS).map((c) => c.key));
    corners = corners.filter((c) => top.has(c.key)); // Topics of one area stay next to each other.
  }
  const points = brainWeb(corners, mode, ratings, answers, today);
  const topics = open && areaWeb ? brainWeb(brainCorners(areas, ratings, answers, open), mode, ratings, answers, today) : [];
  const weeks = perWeek(
    answers.map((a) => ({ ts: a.ts, n: 1 })),
    today,
    WEEKS
  );

  if (answers.length === 0) {
    return (
      <Card style={styles.card}>
        <AppText variant="bodyLg">No questions answered yet</AppText>
        <AppText color={colors.textMuted}>Play one round and your web graph starts here.</AppText>
        <ChunkyButton label="Practice" tone="brain" onPress={() => router.push('/brain?mode=practice')} />
      </Card>
    );
  }

  return (
    <>
      <Coach line={brainLine({ day: today, count: sum.count, topics: topicScores(areas, ratings, answers, today) })} tone="brain" color={colors.brain} />

      <ChartCard
        title={areaWeb ? 'Your areas compared' : trimmed ? `Your ${MAX_CORNERS} most practiced topics` : 'Your topics compared'}
        note={mode === 'level' ? 'Further out means harder questions answered right' : 'Further out means more questions'}>
        <Segments
          small
          color={colors.brain}
          items={[
            { id: 'level', label: 'Level' },
            { id: 'practice', label: 'Practice' },
          ]}
          value={mode}
          onChange={setMode}
        />
        {points.length >= 3 ? (
          <>
            <WebGraph
              points={points}
              color={colors.brain}
              picked={open}
              onPick={areaWeb ? (id) => setOpen(id === open ? null : (id as Area)) : undefined}
            />
            <Legend items={webLegend(colors.brain, showsBefore(points))} />
          </>
        ) : (
          <TopicBars points={points} color={colors.brain} />
        )}
        {areaWeb && !open && (
          <AppText variant="caption" color={colors.textMuted}>
            Tap an area to see its topics.
          </AppText>
        )}
        {open && areaWeb && (
          <>
            <AppText variant="label">{areaTitle(open)}</AppText>
            {topics.length > 0 ? (
              <TopicBars points={[...topics].sort((a, b) => (b.now ?? 0) - (a.now ?? 0))} color={colors.brain} />
            ) : (
              <AppText color={colors.textMuted}>No questions from this area yet.</AppText>
            )}
          </>
        )}
      </ChartCard>

      <Tiles
        items={[
          { value: percent(sum.accuracy), label: 'right, last 30 days' },
          { value: sum.medianMs === null ? '–' : `${(sum.medianMs / 1000).toFixed(1)} s`, label: 'per answer, usually' },
        ]}
      />

      <ChartCard title="Questions per week">
        <WeekColumns weeks={weeks} color={colors.brain} unit="questions" />
      </ChartCard>
    </>
  );
}

/** Muscle tab: the web of the three exercises, form, reps per week and all-time totals. */
export function MuscleTab() {
  const { sets: mySets, today } = useStatsData();
  const myTotals = useMuscle((s) => s.totals);
  const [sample, setSample] = useState(false);
  const sets = sample ? sampleSets(today) : mySets;
  const totals = sample ? totalsOf(sets) : myTotals;
  const [mode, setMode] = useState<MuscleMode>('form');
  const form = muscleWeb('form', sets, today);
  const practice = muscleWeb('practice', sets, today);
  const points = mode === 'form' ? form : practice;
  const sum = muscleSummary(sets, today);
  const allTime = EXERCISE_ORDER.reduce((n, ex) => n + totals[ex].reps, 0);
  const weeks = perWeek(
    sets.map((s) => ({ ts: s.ts, n: s.reps })),
    today,
    WEEKS
  );

  if (sets.length === 0 && allTime === 0) {
    return (
      <Card style={styles.card}>
        <AppText variant="bodyLg">No reps yet</AppText>
        <AppText color={colors.textMuted}>Do one short set and your web graph starts here.</AppText>
        <ChunkyButton label="Practice" tone="muscle" onPress={() => router.push('/muscle?mode=practice')} />
        <ChunkyButton label="Show sample numbers" tone="neutral" onPress={() => setSample(true)} />
      </Card>
    );
  }

  return (
    <>
      {sample && (
        <Card tint={colors.sparkSoft} style={styles.sample}>
          <AppText variant="label" style={styles.flex}>
            Sample numbers, not yours
          </AppText>
          <ChunkyButton label="Hide" tone="neutral" size="sm" onPress={() => setSample(false)} />
        </Card>
      )}
      <Coach line={muscleLine({ day: today, form, practice })} tone="muscle" color={colors.muscle} />

      <ChartCard
        title="Your exercises compared"
        note={mode === 'form' ? 'Further out means more reps with full form' : 'Further out means more reps (10 jacks count like 5 squats)'}>
        <Segments
          small
          color={colors.muscle}
          items={[
            { id: 'form', label: 'Form' },
            { id: 'practice', label: 'Practice' },
          ]}
          value={mode}
          onChange={setMode}
        />
        <WebGraph points={points} color={colors.muscle} />
        <Legend items={webLegend(colors.muscle, showsBefore(points))} />
      </ChartCard>

      <Tiles
        items={[
          { value: percent(sum.form), label: 'full form, last 30 days' },
          { value: String(sum.reps), label: 'reps, last 30 days' },
        ]}
      />

      <ChartCard title="Reps per week">
        <WeekColumns weeks={weeks} color={colors.muscle} unit="reps" />
      </ChartCard>

      <ChartCard title="All your reps so far">
        <CompareBars
          rows={EXERCISE_ORDER.map((ex) => ({ id: ex, label: EXERCISE_SHORT[ex], now: totals[ex].reps }))}
          color={colors.muscle}
          format={String}
        />
      </ChartCard>
    </>
  );
}

const styles = StyleSheet.create({
  card: { padding: space.md },
  flex: { flex: 1 },
  sample: { flexDirection: 'row', alignItems: 'center', paddingVertical: space.sm, paddingHorizontal: space.md },
});
