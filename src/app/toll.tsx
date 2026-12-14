import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui/AppText';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { ChunkyButton } from '@/components/ui/ChunkyButton';
import { BONUS_PER_EXTRA, questionCount, TOLL_MINUTES } from '@/features/brain/toll';
import { AppIcon, useAppIcons } from '@/features/blocker/components/AppIcon';
import { UsageRing } from '@/features/blocker/components/UsageRing';
import { formatDuration, isShortScope } from '@/features/blocker/limits';
import { FORM_BONUS, MUSCLE_TOLL_MINUTES, repsFor } from '@/features/muscle/toll';
import { scopeLabel, useBlocker } from '@/features/blocker/store';
import { feedBamboo } from '@/features/economy/actions';
import { BAMBOO_ICON } from '@/features/economy/components/Bamboo';
import { FEED_MAX, FEED_STEP } from '@/features/economy/rules';
import { useBambooTotal } from '@/features/economy/store';
import { PandaFace, usePanda } from '@/features/panda/components/Panda';
import { useWorn } from '@/features/shop/actions';
import { themeById } from '@/features/shop/catalog';
import { colors, modeTones, radius, space } from '@/theme/tokens';
import { AppBlocker } from '@modules/app-blocker';

const MAX_FORM_BONUS = Math.max(...FORM_BONUS.map((b) => b.minutes));

/**
 * The Toll screen, opened by the blocker popup (mindmusclesync://toll?pkg=…&scope=…) when a
 * limit is reached. scope is the app ("pkg") or its Reels/Shorts ("pkg:short").
 * Ways to unlock: feed saved Bamboo (1 Bamboo = 1 min), a Brain toll, a Muscle toll.
 *
 * One fixed screen, no scrolling: a hero (the app inside its usage ring, with the panda) takes
 * the free space, and the two tolls sit below as identical rows, so neither looks like the
 * "main" option.
 */
export default function TollScreen() {
  const params = useLocalSearchParams<{ pkg?: string; scope?: string }>();
  const pkg = params.pkg ?? '';
  const scope = params.scope || pkg;
  const { apps, loadApps, refresh, today, targets, shortFormApps } = useBlocker();
  const bamboo = useBambooTotal();
  // Shop theme (Phase 5b): page background and a soft disc behind the app's ring.
  const theme = themeById(useWorn().theme).look;
  const panda = usePanda();
  const name = scopeLabel(apps, shortFormApps, scope);
  const used = today?.usage[scope] ?? 0;
  const count = isShortScope(scope) ? (today?.counts[scope] ?? 0) : 0;
  const tollsToday = Object.values(today?.tolls ?? {}).reduce((a, b) => a + b, 0);
  const questions = questionCount(tollsToday);
  const limit = targets[scope];
  const kind = isShortScope(scope) ? 'short' : 'app';
  const ratio = limit ? used / (limit * 60_000) : 1;
  useAppIcons(pkg ? [pkg] : []);

  useEffect(() => {
    refresh();
    loadApps().catch(() => {});
  }, [refresh, loadApps, scope]);

  const leave = useCallback(() => {
    AppBlocker.goHome();
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, []);

  // Android back button: go to the home screen rather than back into the blocked app.
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        leave();
        return true;
      });
      return () => sub.remove();
    }, [leave])
  );

  const unlock = (minutes: number, countToll: boolean) => {
    AppBlocker.grantMinutes(scope, minutes, countToll);
    refresh();
    if (pkg) AppBlocker.openApp(pkg);
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  // Feeding: the blocker gets the minutes from feedBamboo, so this only reopens the app.
  const feed = (amount: number) => {
    if (!feedBamboo(scope, amount)) return;
    refresh();
    if (pkg) AppBlocker.openApp(pkg);
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <View style={[styles.spot, { backgroundColor: theme.spot, borderColor: theme.edge }]}>
            <UsageRing size={150} stroke={10} rings={[{ ratio, color: modeTones[kind].color }]}>
              <AppIcon pkg={pkg} label={name} size={68} />
            </UsageRing>
            <View style={styles.panda}>
              <PandaFace size={56} look={panda.look} worn={panda.worn} />
            </View>
          </View>
          <AppText variant="title" center>
            Time for a quick break!
          </AppText>
          <View style={styles.chips}>
            <Chip
              label={limit ? `${formatDuration(used)} of ${limit} min` : formatDuration(used)}
              icon={kind === 'short' ? 'film' : 'phone-portrait'}
              color={modeTones[kind].dark}
              bg={modeTones[kind].soft}
            />
            {count > 0 && <Chip label={`${count} watched`} icon="eye" color={colors.textMuted} bg={colors.surfaceMuted} />}
            {tollsToday > 0 && (
              <Chip label={`Toll ${tollsToday + 1} today`} icon="trending-up" color={colors.textMuted} bg={colors.surfaceMuted} />
            )}
          </View>
          <AppText center color={colors.textMuted}>
            {`${name} is over its limit. Pay a quick toll to unlock more time.`}
          </AppText>
        </View>

        {bamboo >= FEED_STEP && <FeedCard bamboo={bamboo} onFeed={feed} />}

        <View style={styles.options}>
          <AppText variant="micro" uppercase color={colors.textMuted}>
            Choose your toll
          </AppText>
          <TollRow
            tone="brain"
            icon="bulb"
            title="Brain"
            task={`${questions} quick questions from your topics`}
            bonus={`+${BONUS_PER_EXTRA} Bamboo per extra answer`}
            minutes={TOLL_MINUTES}
            onPress={() => router.push({ pathname: '/brain', params: { mode: 'toll', pkg, scope } })}
          />
          <TollRow
            tone="muscle"
            icon="barbell"
            title="Muscle"
            task={`${repsFor('squat', tollsToday)} squats, ${repsFor('jack', tollsToday)} jumping jacks or ${repsFor('raise', tollsToday)} arm raises`}
            bonus={`Up to +${MAX_FORM_BONUS} Bamboo for good form`}
            minutes={MUSCLE_TOLL_MINUTES}
            onPress={() => router.push({ pathname: '/muscle', params: { mode: 'toll', pkg, scope } })}
          />
        </View>

        <Pressable accessibilityRole="button" hitSlop={8} onPress={leave} style={styles.notNow}>
          <AppText variant="label" uppercase color={colors.textMuted}>
            Not now · go home
          </AppText>
        </Pressable>
        {__DEV__ && (
          <Pressable accessibilityRole="button" onPress={() => unlock(5, true)} style={styles.dev}>
            <AppText variant="caption" color={colors.textMuted}>
              DEV ONLY · SKIP TOLL (+5 MIN)
            </AppText>
          </Pressable>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

/** Feed saved Bamboo instead of paying a toll: pick 10, 20… (up to what you hold, max 60). */
function FeedCard({ bamboo, onFeed }: { bamboo: number; onFeed: (amount: number) => void }) {
  const most = Math.min(FEED_MAX, Math.floor(bamboo / FEED_STEP) * FEED_STEP);
  const [amount, setAmount] = useState(FEED_STEP);
  const n = Math.min(amount, most);
  return (
    <Card tint={colors.bambooSoft} style={styles.feed}>
      <View style={styles.feedTop}>
        <Ionicons name={BAMBOO_ICON} size={24} color={colors.bambooDark} />
        <View style={styles.flex}>
          <AppText variant="label" uppercase color={colors.bambooDark}>
            {`${bamboo} Bamboo saved`}
          </AppText>
          <AppText variant="caption" color={colors.text}>
            Skip the toll: 1 Bamboo = 1 minute
          </AppText>
        </View>
      </View>
      <View style={styles.feedRow}>
        <StepButton icon="remove" label="Less" disabled={n <= FEED_STEP} onPress={() => setAmount(Math.max(FEED_STEP, n - FEED_STEP))} />
        <ChunkyButton label={`Feed ${n} · +${n} min`} tone="bamboo" size="sm" style={styles.flex} onPress={() => onFeed(n)} />
        <StepButton icon="add" label="More" disabled={n >= most} onPress={() => setAmount(Math.min(most, n + FEED_STEP))} />
      </View>
    </Card>
  );
}

function StepButton({ icon, label, disabled, onPress }: { icon: 'add' | 'remove'; label: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label} Bamboo`}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={6}
      onPress={onPress}
      style={({ pressed }) => [styles.step, disabled && styles.stepDisabled, pressed && styles.stepPressed]}>
      <Ionicons name={icon} size={22} color={disabled ? colors.textMuted : colors.bambooDark} />
    </Pressable>
  );
}

/** One way to pay the toll: a full-width chunky row. Brain and Muscle share it, so they match. */
function TollRow({
  tone,
  icon,
  title,
  task,
  bonus,
  minutes,
  onPress,
}: {
  tone: 'brain' | 'muscle';
  icon: 'bulb' | 'barbell';
  title: string;
  task: string;
  bonus: string;
  minutes: number;
  onPress: () => void;
}) {
  const c =
    tone === 'brain'
      ? { color: colors.brain, dark: colors.brainDark, soft: colors.brainSoft }
      : { color: colors.muscle, dark: colors.muscleDark, soft: colors.muscleSoft };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title} toll: ${task}. Unlocks ${minutes} minutes`}
      onPressIn={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: c.soft, borderColor: c.color, borderBottomColor: c.dark },
        pressed && styles.rowPressed,
      ]}>
      <View style={[styles.rowIcon, { backgroundColor: c.color, borderBottomColor: c.dark }]}>
        <Ionicons name={icon} size={30} color={colors.textOnColor} />
      </View>
      <View style={styles.flex}>
        <View style={styles.rowHead}>
          <AppText variant="heading" color={c.dark} style={styles.flex}>
            {title}
          </AppText>
          <View style={[styles.reward, { backgroundColor: c.color }]}>
            <AppText variant="label" color={colors.textOnColor}>{`+${minutes} min`}</AppText>
          </View>
        </View>
        <AppText color={colors.text}>{task}</AppText>
        <AppText variant="caption" color={colors.textMuted}>
          {bonus}
        </AppText>
      </View>
      <Ionicons name="chevron-forward" size={22} color={c.dark} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  // Fills the screen when it fits (flexGrow) and scrolls on short screens instead of overlapping.
  content: { flexGrow: 1, padding: space.md, gap: space.md },
  // The hero takes the free space, so the options sit low, within thumb reach.
  hero: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: space.sm },
  // Soft disc behind the ring, in the theme's colors.
  spot: { padding: 10, borderRadius: radius.full, borderWidth: 2 },
  panda: {
    position: 'absolute',
    right: 0,
    bottom: 2,
    width: 64,
    height: 64,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.sm },
  feed: { gap: space.sm, paddingVertical: space.sm },
  feedTop: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  feedRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  step: {
    width: 52,
    height: 52,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: colors.bamboo,
    borderBottomColor: colors.bambooDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepPressed: { borderBottomWidth: 2, marginTop: 2 },
  stepDisabled: { borderColor: colors.border, borderBottomColor: colors.border, borderBottomWidth: 2, marginTop: 2 },
  options: { gap: space.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderBottomWidth: 6,
  },
  rowPressed: { borderBottomWidth: 2, marginTop: 4 },
  rowIcon: {
    width: 60,
    height: 60,
    borderRadius: radius.md,
    borderBottomWidth: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  reward: { paddingHorizontal: space.sm, paddingVertical: 4, borderRadius: radius.full },
  notNow: { alignSelf: 'center', minHeight: 52, justifyContent: 'center', paddingHorizontal: space.lg },
  dev: { alignSelf: 'center', padding: space.xs },
});
