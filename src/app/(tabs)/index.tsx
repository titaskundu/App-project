import { Ionicons } from '@expo/vector-icons';
import { Redirect, router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { ChunkyButton } from '@/components/ui/ChunkyButton';
import { Screen } from '@/components/ui/Screen';
import { useBrain } from '@/features/brain/store';
import { CompanionHero, MASCOT_SIZE } from '@/features/companion/components/CompanionHero';
import { PRACTICE_PASS, PRACTICE_QUESTIONS } from '@/features/brain/toll';
import { TodayAppsCard } from '@/features/blocker/components/TodayAppsCard';
import { byUrgency, scopeStatuses, worstLevel } from '@/features/blocker/limits';
import { appLabel, useBlocker } from '@/features/blocker/store';
import { useLiveBlocker } from '@/features/blocker/useLiveBlocker';
import { claimMidnightBonus, collectIdle, dismissBonus, idlePileNow } from '@/features/economy/actions';
import { BAMBOO_ICON } from '@/features/economy/components/Bamboo';
import { dayKey, IDLE_PILE_MAX, PRACTICE_BAMBOO } from '@/features/economy/rules';
import { useBambooTotal, useEconomy } from '@/features/economy/store';
import { updateStreak } from '@/features/gems/api';
import { GEM_ICON } from '@/features/gems/components/Gem';
import { currentStreak, nextMilestone } from '@/features/gems/rules';
import { useGems } from '@/features/gems/store';
import { useAccount } from '@/features/account/store';
import { RecapCard } from '@/features/stats/components/RecapCard';
import { formatHm } from '@/features/stats/days';
import { useRefreshStats, useWeekReclaimed } from '@/features/stats/useStatsData';
import { Panda, usePanda } from '@/features/panda/components/Panda';
import { useDailyHello } from '@/features/panda/useDailyHello';
import { pandaLine, patLine, type LineTone } from '@/features/panda/lines';
import { useWorn } from '@/features/shop/actions';
import { frameById } from '@/features/shop/catalog';
import { FramedAvatar } from '@/features/shop/components/Art';
import { colors, radius, space } from '@/theme/tokens';

/**
 * Home hub: a slim stats bar, the companion hero (the red panda: look from feeding, outfits, a line), then
 * Gem cards (welcome gift, streak), Bamboo cards (idle pile, midnight bonus), "Today's apps" and
 * practice. The top bar has your framed avatar (opens Profile), the time won back this week (opens
 * Stats), Bamboo and Gems. Early in the week a card sums up the last one.
 */
export default function HomeScreen() {
  useLiveBlocker();
  useRefreshStats();
  const won = useWeekReclaimed();
  const hasTopics = useBrain((s) => s.areas.length > 0);
  const bamboo = useBambooTotal();
  const panda = usePanda();
  const line = useCompanionLine(bamboo, panda.look.mood, panda.now);
  const pat = usePat();
  const hello = useDailyHello(hasTopics);
  const pile = useIdlePile();
  const bonus = useEconomy((s) => (s.lastBonus && !s.lastBonus.seen ? s.lastBonus : null));
  const gems = useGems((s) => s.balance);
  const welcome = useGems((s) => s.welcomeCard);
  const streakCard = useGems((s) => s.streakCard);
  const streak = useEconomy((s) => s.streak);
  const milestones = useEconomy((s) => s.milestones);
  const days = pile.today ? currentStreak(streak, pile.today) : 0;
  const next = nextMilestone(days, milestones);
  const name = useAccount((s) => s.profile?.displayName ?? '');
  const frame = frameById(useWorn().frame)?.look;

  // First launch: pick Brain topics (then the level check) before anything else.
  if (!hasTopics) return <Redirect href="/interests?first=1" />;

  return (
    <Screen>
      {/* Slim stats bar (icon + number, like a game's top bar) */}
      <View style={styles.stats}>
        <Pressable accessibilityRole="button" accessibilityLabel="Your profile" hitSlop={8} onPress={() => router.push('/profile')}>
          <FramedAvatar name={name || 'You'} size={40} frame={frame} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityHint="Opens your stats"
          hitSlop={8}
          onPress={() => router.navigate({ pathname: '/stats', params: { tab: 'time' } })}>
          <Stat icon="time" value={won.days > 0 ? formatHm(won.ms) : '–'} label="Time won back this week" color={colors.primary} />
        </Pressable>
        <Stat icon={BAMBOO_ICON} value={String(bamboo)} label="Bamboo" color={colors.bamboo} />
        <Stat icon={GEM_ICON} value={gems === null ? '–' : String(gems)} label="Gems" color={colors.gem} />
      </View>

      {/* Hero: the red panda on its stage, with what it has to say */}
      <CompanionHero
        text={pat.text ?? line.text}
        color={pat.text ? colors.primary : line.color}
        mascot={
          <Panda
            size={MASCOT_SIZE}
            look={panda.look}
            worn={panda.worn}
            cue={streakCard ? { act: 'starEyes', id: `streak-${streakCard.days}` } : hello ? { act: 'wave', id: hello } : null}
            say={pat.text ? { text: pat.text, id: `pat-${pat.count}` } : { text: line.text, id: line.text }}
            onPat={pat.tap}
          />
        }
      />

      <RecapCard />
      {welcome && (
        <Card tint={colors.gemSoft} style={styles.bambooCard}>
          <Ionicons name="gift" size={24} color={colors.gemDark} />
          <View style={styles.flex}>
            <AppText variant="label" uppercase color={colors.gemDark}>
              {'+20 Gems · welcome gift'}
            </AppText>
            <AppText variant="caption" color={colors.text}>
              Spend them on banners, frames and themes in the Shop.
            </AppText>
          </View>
          <ChunkyButton
            label="Shop"
            tone="gem"
            size="sm"
            onPress={() => {
              useGems.setState({ welcomeCard: false });
              router.navigate('/shop');
            }}
          />
        </Card>
      )}
      {streakCard && (
        <Card tint={colors.gemSoft} style={styles.bambooCard}>
          <Ionicons name="flame" size={24} color={colors.gemDark} />
          <View style={styles.flex}>
            <AppText variant="label" uppercase color={colors.gemDark}>
              {`+${streakCard.gems} Gems`}
            </AppText>
            <AppText variant="caption" color={colors.text}>
              {`${streakCard.days} days in a row under all your limits!`}
            </AppText>
          </View>
          <ChunkyButton label="Nice!" tone="gem" size="sm" onPress={() => useGems.setState({ streakCard: null })} />
        </Card>
      )}
      {days > 0 && (
        <View
          style={styles.streak}
          accessible
          accessibilityLabel={`${days}-day streak under your limits.${next ? ` ${next.left} more days for ${next.gems} Gems.` : ''}`}>
          <Ionicons name="flame" size={20} color={colors.spark} />
          <AppText variant="label" style={styles.flex}>
            {`${days}-day streak`}
          </AppText>
          {next && <Chip label={`${next.left} to go · +${next.gems}`} icon={GEM_ICON} color={colors.gemDark} bg={colors.gemSoft} />}
        </View>
      )}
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

const TONE_COLOR: Record<LineTone, string> = {
  primary: colors.primary,
  danger: colors.danger,
  warn: colors.warn,
  brain: colors.brain,
};

/** What the panda says, from today's state (features/panda/lines.ts picks the line). */
function useCompanionLine(bamboo: number, mood: Parameters<typeof pandaLine>[0]['mood'], now: number): { text: string; color: string } {
  const { apps, targets, today, accessibilityOn } = useBlocker();
  const pkgs = byUrgency(targets, today);
  const top = pkgs[0];
  const line = pandaLine({
    hasTargets: pkgs.length > 0,
    blockingOn: accessibilityOn,
    top: top ? { name: appLabel(apps, top), level: worstLevel(scopeStatuses(targets, today, top)) } : null,
    mood,
    bamboo,
    hour: new Date(now).getHours(),
    day: dayKey(now),
  });
  return { text: line.text, color: TONE_COLOR[line.tone] };
}

/** Tapping the panda: a short reaction line for 3 s (a new one each tap). */
function usePat(): { text: string | null; count: number; tap: () => void } {
  const [count, setCount] = useState(0);
  const [showing, setShowing] = useState(false);
  useEffect(() => {
    if (!showing) return;
    const t = setTimeout(() => setShowing(false), 3000);
    return () => clearTimeout(t);
  }, [showing, count]);
  return {
    text: showing ? patLine(count) : null,
    count,
    tap: () => {
      setCount((c) => c + 1);
      setShowing(true);
    },
  };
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
function useIdlePile(): { amount: number; today: string | null; collect: () => void } {
  const [amount, setAmount] = useState(0);
  // Today's date, read in the check (not during render), for the streak row.
  const [today, setToday] = useState<string | null>(null);
  useFocusEffect(
    useCallback(() => {
      const check = () => {
        claimMidnightBonus();
        updateStreak();
        setToday(dayKey(Date.now()));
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
  return { amount, today, collect };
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
  streak: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    minHeight: 48,
    borderRadius: radius.full,
    backgroundColor: colors.sparkSoft,
  },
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
