import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { AppText } from '@/components/ui/AppText';
import { ChunkyButton } from '@/components/ui/ChunkyButton';
import { Screen } from '@/components/ui/Screen';
import { Panda, usePanda } from '@/features/panda/components/Panda';
import { addDays, formatHm, mondayOf, shortDay } from '@/features/stats/days';
import { weekRecap } from '@/features/stats/recap';
import { plural } from '@/features/stats/skills';
import { useStats } from '@/features/stats/store';
import { worth } from '@/features/stats/time';
import { useStatsData, useWeekReclaimed } from '@/features/stats/useStatsData';
import { colors, radius, space } from '@/theme/tokens';

/**
 * Share picture (Phase 6b): your panda and this week's numbers, made into a PNG on the phone.
 * No app names and no username on it, and it only leaves the phone through Android's share sheet.
 */
export default function ShareWeekScreen() {
  const card = useRef<ComponentRef<typeof View>>(null);
  const panda = usePanda();
  const { answers, sets, today } = useStatsData();
  const reclaimed = useStats((s) => s.reclaimed);
  const won = useWeekReclaimed();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const monday = mondayOf(today);
  const week = weekRecap(monday, reclaimed, answers, sets);
  const counted = won.days > 0;
  const value = counted ? worth(won.ms, today) : null;
  // Nothing counted and nothing practised: no picture worth sharing yet.
  const empty = !counted && week.questions === 0 && week.reps === 0;

  const share = async () => {
    setBusy(true);
    setFailed(false);
    try {
      const uri = await captureRef(card, { format: 'png', quality: 1, result: 'tmpfile' });
      await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Share your week' });
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <View style={styles.head}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          hitSlop={12}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/stats'))}>
          <Ionicons name="chevron-back" size={28} color={colors.text} />
        </Pressable>
        <AppText variant="title">Share your week</AppText>
      </View>

      {/* collapsable={false}: Android may otherwise merge this view away, and there'd be nothing to capture. */}
      <View ref={card} collapsable={false} style={styles.card}>
        <AppText variant="label" uppercase color={colors.primarySoft}>
          {`My week · ${shortDay(monday)} – ${shortDay(addDays(monday, 6))}`}
        </AppText>
        <View style={styles.stage}>
          <View style={styles.disc} />
          <Panda size={190} look={panda.look} worn={panda.worn} motion="none" />
        </View>
        {counted ? (
          <>
            <AppText variant="hero" color={colors.textOnColor} center>
              {formatHm(won.ms)}
            </AppText>
            <AppText variant="bodyLg" color={colors.textOnColor} center>
              won back from my phone
            </AppText>
          </>
        ) : (
          // No time numbers (blocking and Usage access off): never claim "0m won back".
          <AppText variant="title" color={colors.textOnColor} center>
            My week of practice
          </AppText>
        )}
        {value && (
          <AppText color={colors.primarySoft} center>
            {value}
          </AppText>
        )}
        <View style={styles.row}>
          {week.questions > 0 && <Pill icon="bulb" text={plural(week.questions, 'question')} color={colors.brainDark} />}
          {week.reps > 0 && <Pill icon="barbell" text={plural(week.reps, 'rep')} color={colors.muscleDark} />}
        </View>
        <AppText variant="caption" color={colors.primarySoft} center>
          Mind-Muscle Sync
        </AppText>
      </View>

      <AppText variant="caption" color={colors.textMuted} center>
        The picture has no app names and no username.
      </AppText>
      {empty && (
        <AppText color={colors.textMuted} center>
          Nothing to share yet this week. Answer a question or do a set first.
        </AppText>
      )}
      {failed && (
        <AppText color={colors.danger} center>
          That didn&apos;t work. Please try again.
        </AppText>
      )}
      <ChunkyButton
        label={busy ? 'One moment…' : 'Share'}
        disabled={busy || empty}
        icon={<Ionicons name="share-social" size={20} color={colors.textOnColor} />}
        onPress={share}
      />
    </Screen>
  );
}

function Pill({ icon, text, color }: { icon: keyof typeof Ionicons.glyphMap; text: string; color: string }) {
  return (
    <View style={styles.pill}>
      <Ionicons name={icon} size={18} color={color} />
      <AppText variant="label">{text}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  card: { alignItems: 'center', gap: space.sm, padding: space.lg, borderRadius: radius.lg, backgroundColor: colors.primary },
  stage: { width: 220, height: 210, alignItems: 'center', justifyContent: 'flex-end' },
  disc: { position: 'absolute', top: 0, width: 210, height: 210, borderRadius: 105, backgroundColor: colors.primarySoft },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.sm, marginVertical: space.sm },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: space.md,
    minHeight: 40,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
  },
});
