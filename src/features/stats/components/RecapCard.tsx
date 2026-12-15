import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Card } from '@/components/ui/Card';
import { ChunkyButton } from '@/components/ui/ChunkyButton';
import { colors, space } from '@/theme/tokens';

import { formatHm } from '../days';
import { loadAnswers, loadSets } from '../db';
import { isEmptyRecap, recapWeek, weekRecap, type WeekRecap } from '../recap';
import { plural } from '../skills';
import { useStats } from '../store';

/** Home's "last week" card: shown from Monday to Wednesday until it's dismissed. */
export function RecapCard() {
  const today = useStats((s) => s.day);
  const seen = useStats((s) => s.recapSeen);
  const reclaimed = useStats((s) => s.reclaimed);
  const monday = recapWeek(today, seen);
  const [recap, setRecap] = useState<WeekRecap | null>(null);

  // Read when Home opens, not on every change: last week's numbers hardly move anymore.
  useFocusEffect(
    useCallback(() => {
      setRecap(monday ? weekRecap(monday, reclaimed, loadAnswers(), loadSets()) : null);
    }, [monday, reclaimed])
  );

  if (!monday || !recap || recap.monday !== monday || isEmptyRecap(recap)) return null;
  const rows: { icon: keyof typeof Ionicons.glyphMap; color: string; text: string }[] = [];
  if (recap.reclaimed && recap.reclaimed.ms >= 60_000) {
    rows.push({ icon: 'time', color: colors.primary, text: `${recap.reclaimed.est ? 'About ' : ''}${formatHm(recap.reclaimed.ms)} won back` });
  }
  if (recap.bestTopic) {
    rows.push({ icon: 'bulb', color: colors.brain, text: `Best area: ${recap.bestTopic.label}, ${Math.round(recap.bestTopic.accuracy * 100)}% right` });
  } else if (recap.questions > 0) {
    rows.push({ icon: 'bulb', color: colors.brain, text: `${plural(recap.questions, 'question')} answered` });
  }
  if (recap.reps > 0) rows.push({ icon: 'barbell', color: colors.muscle, text: `${plural(recap.reps, 'rep')} done` });

  return (
    <Card tint={colors.primarySoft} style={styles.card}>
      <View style={styles.flex}>
        <AppText variant="label" uppercase color={colors.primaryDark}>
          Last week
        </AppText>
        {rows.map((r) => (
          <View key={r.icon} style={styles.row}>
            <Ionicons name={r.icon} size={18} color={r.color} />
            <AppText style={styles.flex}>{r.text}</AppText>
          </View>
        ))}
      </View>
      <ChunkyButton label="Nice!" size="sm" onPress={() => useStats.setState({ recapSeen: monday })} />
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  card: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.md, paddingHorizontal: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
