import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { ChunkyButton } from '@/components/ui/ChunkyButton';
import { PandaFace, usePanda } from '@/features/panda/components/Panda';
import { colors, radius, space, type Tone } from '@/theme/tokens';

import type { CoachLine } from '../coach';

/** A row of pill choices (the three tabs, or a small switch inside a card). */
export function Segments<T extends string>({
  items,
  value,
  onChange,
  color = colors.primary,
  small,
}: {
  items: { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
  color?: string;
  small?: boolean;
}) {
  return (
    <View style={styles.segments} accessibilityRole="tablist">
      {items.map((it) => {
        const on = it.id === value;
        return (
          <Pressable
            key={it.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            hitSlop={small ? { top: 8, bottom: 8 } : undefined}
            onPress={() => onChange(it.id)}
            style={[styles.segment, small && styles.small, on && { backgroundColor: colors.surface, borderColor: color }]}>
            <AppText variant="micro" uppercase color={on ? colors.text : colors.textMuted} numberOfLines={1}>
              {it.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

/** The panda's line about your numbers, with a button when there's something to do. */
export function Coach({ line, tone, color }: { line: CoachLine; tone: Tone; color: string }) {
  const panda = usePanda();
  const action = line.action;
  return (
    <View style={styles.coach}>
      <PandaFace size={56} look={panda.look} worn={panda.worn} />
      <View style={[styles.bubble, { borderColor: color }]}>
        <AppText>{line.text}</AppText>
        {action && <ChunkyButton label={action.label} tone={tone} size="sm" style={styles.start} onPress={() => router.push(action.href)} />}
      </View>
    </View>
  );
}

/** Two or three numbers side by side. */
export function Tiles({ items }: { items: { value: string; label: string }[] }) {
  return (
    <View style={styles.tiles}>
      {items.map((t) => (
        <View key={t.label} style={styles.tile} accessible accessibilityLabel={`${t.label}: ${t.value}`}>
          <AppText variant="title">{t.value}</AppText>
          <AppText variant="caption" color={colors.textMuted}>
            {t.label}
          </AppText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  segments: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: radius.full, backgroundColor: colors.surfaceMuted },
  segment: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.sm,
    borderRadius: radius.full,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  small: { minHeight: 36 },
  coach: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  bubble: {
    flex: 1,
    gap: space.sm,
    paddingVertical: 12,
    paddingHorizontal: space.md,
    borderRadius: radius.md,
    borderWidth: 2,
    borderBottomWidth: 4,
    backgroundColor: colors.surface,
  },
  start: { alignSelf: 'flex-start' },
  tiles: { flexDirection: 'row', gap: 12 },
  tile: {
    flex: 1,
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
});
