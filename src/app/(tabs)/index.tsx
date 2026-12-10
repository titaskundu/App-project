import { Ionicons } from '@expo/vector-icons';
import { Redirect, router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { AppState, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { ChunkyButton } from '@/components/ui/ChunkyButton';
import { Screen } from '@/components/ui/Screen';
import { useBrain } from '@/features/brain/store';
import { CompanionHero } from '@/features/companion/components/CompanionHero';
import { PRACTICE_PASS, PRACTICE_QUESTIONS } from '@/features/brain/toll';
import { TodayAppsCard } from '@/features/blocker/components/TodayAppsCard';
import { byUrgency, scopeStatuses, worstLevel } from '@/features/blocker/limits';
import { appLabel, useBlocker } from '@/features/blocker/store';
import { useLiveBlocker } from '@/features/blocker/useLiveBlocker';
import { claimMidnightBonus, collectIdle, dismissBonus, idlePileNow } from '@/features/economy/actions';
import { BAMBOO_ICON } from '@/features/economy/components/Bamboo';
import { IDLE_PILE_MAX, PRACTICE_BAMBOO } from '@/features/economy/rules';
import { useBambooTotal, useEconomy } from '@/features/economy/store';
import { colors, radius, space } from '@/theme/tokens';

/**
 * Home hub: a slim stats bar, the companion hero (Phase 6's 3D panda goes in its stage), then
 * Bamboo cards (idle pile, midnight bonus), "Today's apps" and practice. Hours Reclaimed is a
 * placeholder until Phase 6.
 */
export default function HomeScreen() {
  useLiveBlocker();
  const hasTopics = useBrain((s) => s.areas.length > 0);
  const bamboo = useBambooTotal();
  const line = useCompanionLine(bamboo);
  const pile = useIdlePile();
  const bonus = useEconomy((s) => (s.lastBonus && !s.lastBonus.seen ? s.lastBonus : null));

  // First launch: pick Brain topics (then the level check) before anything else.
  if (!hasTopics) return <Redirect href="/interests?first=1" />;

  return (
    <Screen>
      {/* Slim stats bar (icon + number, like a game's top bar) */}
      <View style={styles.stats}>
        <Stat icon="time" value="0h 0m" label="Hours reclaimed" color={colors.primary} />
        <Stat icon={BAMBOO_ICON} value={String(bamboo)} label="Bamboo" color={colors.bamboo} />
      </View>

      {/* Hero: the companion's stage (the 3D red panda drops in here in Phase 6) */}
      <CompanionHero text={line.text} color={line.color} />

      {bonus && (
        <Card tint={colors.bambooSoft} style={styles.bambooCard}>
          <Ionicons name="moon" size={24} color={colors.bambooDark} />
          <View style={styles.flex}>
            <AppText variant="label" uppercase color={colors.bambooDark}>
              {`+${bonus.bamboo} Bamboo`}
            </AppText>
            <AppText variant="caption" color={colors.text}>
              {`You stayed ${bonus.unusedMinutes} min under your limits ${bonus.day === yesterdayKey() ? 'yesterday' : 'on ' + bonus.day}.`}
            </AppText>
          </View>
          <ChunkyButton label="Nice!" tone="bamboo" size="sm" onPress={dismissBonus} />
        </Card>
      )}
      {pile.amount > 0 && (
        <Card tint={colors.bambooSoft} style={styles.bambooCard}>
          <Ionicons name={BAMBOO_ICON} size={24} color={colors.bambooDark} />
          <View style={styles.flex}>
            <AppText variant="label" uppercase color={colors.bambooDark}>
              {pile.amount >= IDLE_PILE_MAX ? `Pile full · ${pile.amount} Bamboo` : `${pile.amount} Bamboo grew`}
            </AppText>
            <AppText variant="caption" color={colors.text}>
              {pile.amount >= IDLE_PILE_MAX
                ? 'Collect it so it keeps growing.'
                : '1 every 10 min your screen is off (7:00–24:00).'}
            </AppText>
          </View>
          <ChunkyButton label="Collect" tone="bamboo" size="sm" onPress={pile.collect} />
        </Card>
      )}

      {/* Live time used per blocked app */}
      <TodayAppsCard />

      {/* Practice: rounds that earn Bamboo for later */}
      <AppText variant="micro" uppercase color={colors.textMuted} style={styles.sectionLabel}>
        Practice · earn Bamboo for later
      </AppText>
      <PracticeCard
        title="Brain"
        icon="bulb"
        description={`${PRACTICE_QUESTIONS} quick questions. Get ${PRACTICE_PASS} right to earn Bamboo (1 Bamboo = 1 min).`}
        reward={`+${PRACTICE_BAMBOO}`}
        color={colors.brain}
        dark={colors.brainDark}
        soft={colors.brainSoft}
        tone="brain"
        onPress={() => router.push('/brain?mode=practice')}
      />
      <PracticeCard
        title="Muscle"
        icon="barbell"
        description="5 squats, 10 jumping jacks or 8 arm raises, counted by your camera."
        reward={`+${PRACTICE_BAMBOO}`}
        color={colors.muscle}
        dark={colors.muscleDark}
        soft={colors.muscleSoft}
        tone="muscle"
        onPress={() => router.push('/muscle?mode=practice')}
      />
    </Screen>
  );
}

/** What the companion says, from today's state (most important thing first). */
function useCompanionLine(bamboo: number): { text: string; color: string } {
  const { apps, targets, today, accessibilityOn } = useBlocker();
  const pkgs = byUrgency(targets, today);
  if (pkgs.length === 0) return { text: "Pick the apps you scroll too much. I'll keep watch.", color: colors.primary };
  if (!accessibilityOn) return { text: 'Blocking is off! Turn it on in Settings so I can guard your apps.', color: colors.danger };
  const top = pkgs[0];
  const level = worstLevel(scopeStatuses(targets, today, top));
  const name = appLabel(apps, top);
  if (level === 'over') return { text: `${name} is out of time. Pay a quick toll to get back in.`, color: colors.danger };
  if (level === 'near') return { text: `Careful, ${name} is almost out of time.`, color: colors.warn };
  if (bamboo > 0) return { text: `All within limits, and ${bamboo} Bamboo saved. Nice!`, color: colors.brain };
  return { text: 'All within limits. A practice round earns Bamboo for later.', color: colors.brain };
}

function yesterdayKey(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * The idle pile (read from the blocker every 30 s while Home is open), plus the midnight bonus
 * check, both when Home gets focus and when the app comes back to the front.
 */
function useIdlePile(): { amount: number; collect: () => void } {
  const [amount, setAmount] = useState(0);
  useFocusEffect(
    useCallback(() => {
      const check = () => {
        claimMidnightBonus();
        setAmount(idlePileNow());
      };
      check();
      const timer = setInterval(() => setAmount(idlePileNow()), 30_000);
      const sub = AppState.addEventListener('change', (st) => st === 'active' && check());
      return () => {
        clearInterval(timer);
        sub.remove();
      };
    }, [])
  );
  const collect = () => {
    collectIdle();
    setAmount(idlePileNow());
  };
  return { amount, collect };
}

/** One stat in the top bar: a colored icon and a bold number (its name is read out by screen readers). */
function Stat({
  icon,
  value,
  label,
  color,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  value: string;
  label: string;
  color: string;
}) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${label}: ${value}`}>
      <Ionicons name={icon} size={24} color={color} />
      <AppText variant="heading" numberOfLines={1}>
        {value}
      </AppText>
    </View>
  );
}

/** Big colored practice card. Without onPress it's shown dimmed as "coming soon". */
function PracticeCard({
  title,
  icon,
  description,
  reward,
  color,
  dark,
  soft,
  tone,
  onPress,
}: {
  title: string;
  icon: keyof typeof Ionicons.glyphMap;
  description: string;
  reward: string;
  color: string;
  dark: string;
  soft: string;
  tone: 'brain' | 'muscle';
  onPress?: () => void;
}) {
  const disabled = !onPress;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title} practice. ${description}`}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.practice,
        { backgroundColor: soft, borderColor: color, borderBottomColor: dark },
        disabled && styles.dimmed,
        pressed && styles.practicePressed,
      ]}>
      <View style={styles.practiceTop}>
        <View style={[styles.practiceIcon, { backgroundColor: color, borderBottomColor: dark }]}>
          <Ionicons name={icon} size={28} color={colors.textOnColor} />
        </View>
        <View style={styles.flex}>
          <View style={styles.practiceTitle}>
            <AppText variant="heading" color={dark}>
              {title}
            </AppText>
            <Chip
              label={reward}
              icon={disabled ? 'time' : BAMBOO_ICON}
              color={disabled ? dark : colors.bambooDark}
              bg={disabled ? colors.surface : colors.bambooSoft}
            />
          </View>
          <AppText variant="caption" color={colors.text}>
            {description}
          </AppText>
        </View>
      </View>
      {!disabled && (
        <ChunkyButton
          label="Start"
          tone={tone}
          icon={<Ionicons name="play" size={18} color={colors.textOnColor} />}
          onPress={onPress}
        />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  stats: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.sm },
  stat: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40 },
  sectionLabel: { marginTop: space.xs },
  bambooCard: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.sm },
  practice: {
    gap: space.md,
    padding: space.md,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderBottomWidth: 5,
  },
  practicePressed: { borderBottomWidth: 2, marginTop: 3 },
  // A disabled card sits flat (no thick lip), like a pressed one.
  dimmed: { opacity: 0.55, borderBottomWidth: 2, marginTop: 3 },
  practiceTop: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  practiceIcon: {
    width: 56,
    height: 56,
    borderRadius: radius.md,
    borderBottomWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  practiceTitle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
});
