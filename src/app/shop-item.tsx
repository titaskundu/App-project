import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeIn, SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui/AppText';
import { Chip } from '@/components/ui/Chip';
import { ChunkyButton } from '@/components/ui/ChunkyButton';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useAccount } from '@/features/account/store';
import { BambooChip, BAMBOO_ICON } from '@/features/economy/components/Bamboo';
import { useBambooTotal } from '@/features/economy/store';
import { buyBamboo, buyGemItem, type GemFailure } from '@/features/gems/api';
import { GemChip, GEM_ICON } from '@/features/gems/components/Gem';
import { BUNDLES } from '@/features/gems/rules';
import { useGems } from '@/features/gems/store';
import { Panda, usePanda } from '@/features/panda/components/Panda';
import { buyWithBamboo, equip, unequip, useOwnedIds, useWorn } from '@/features/shop/actions';
import { bannerById, DEFAULT_THEME, frameById, isOutfit, itemById, type ShopItem } from '@/features/shop/catalog';
import { BannerArt, FramedAvatar, ThemeSwatch } from '@/features/shop/components/Art';
import { colors, radius, space } from '@/theme/tokens';

const SLIDE_IN = SlideInDown.duration(260).easing(Easing.out(Easing.cubic));

/**
 * A shop item's sheet (shown over everything, including the tab bar): live preview, price,
 * Buy / Wear. `?id=<item>` for an item, `?bundle=<gems>` for a Gems → Bamboo bundle.
 */
export default function ShopItemScreen() {
  const params = useLocalSearchParams<{ id?: string; bundle?: string }>();
  const insets = useSafeAreaInsets();
  const item = itemById(params.id);
  const bundle = BUNDLES.find((b) => String(b.gems) === params.bundle);
  const close = () => (router.canGoBack() ? router.back() : router.replace('/shop'));

  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View entering={FadeIn.duration(200)} style={[StyleSheet.absoluteFill, styles.backdrop]}>
        <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="Close" onPress={close} />
      </Animated.View>
      <Animated.View entering={SLIDE_IN} style={[styles.sheet, { paddingBottom: insets.bottom + space.md }]} accessibilityViewIsModal>
        <View style={styles.handle} />
        {item ? <ItemSheet item={item} onClose={close} /> : bundle ? <BundleSheet gems={bundle.gems} bamboo={bundle.bamboo} onClose={close} /> : null}
      </Animated.View>
    </View>
  );
}

function failText(why: GemFailure): string {
  if (why.final === 'not_enough_gems') return 'Not enough Gems.';
  if (why.final) return 'That didn’t work. Please try again.';
  return 'No connection right now. It finishes on its own once you’re back online.';
}

function ItemSheet({ item, onClose }: { item: ShopItem; onClose: () => void }) {
  const name = useAccount((s) => s.profile?.displayName ?? '');
  const bamboo = useBambooTotal();
  const gems = useGems((s) => s.balance);
  const owned = useOwnedIds().has(item.id);
  const worn = useWorn();
  const isWorn = worn[item.kind] === item.id || (item.id === DEFAULT_THEME.id && !worn.theme);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const gem = item.currency === 'gems';
  const have = gem ? (gems ?? 0) : bamboo;
  const short = Math.max(0, item.price - have);
  const unit = gem ? 'Gems' : 'Bamboo';

  const buy = async () => {
    setNote(null);
    if (!gem) {
      setAsking(false);
      if (buyWithBamboo(item.id)) {
        equip(item.id);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      } else setNote('Not enough Bamboo.');
      return;
    }
    setBusy(true);
    const res = await buyGemItem(item.id);
    setBusy(false);
    setAsking(false);
    if (res.ok) {
      equip(item.id);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } else setNote(failText(res.why));
  };

  let action;
  if (owned && isWorn) {
    action =
      item.kind === 'theme' ? (
        item.id === DEFAULT_THEME.id ? (
          <ChunkyButton label="In use" tone="neutral" disabled />
        ) : (
          <ChunkyButton label="Back to Cream" tone="neutral" onPress={() => unequip('theme')} />
        )
      ) : (
        <ChunkyButton label="Take it off" tone="neutral" onPress={() => unequip(item.kind)} />
      );
  } else if (owned) {
    action = <ChunkyButton label={item.kind === 'theme' ? 'Use this theme' : 'Wear it'} tone="primary" onPress={() => equip(item.id)} />;
  } else if (gem && gems === null) {
    action = <ChunkyButton label="Gems need internet" tone="neutral" disabled />;
  } else if (short > 0) {
    action = <ChunkyButton label={`Need ${short} more ${unit}`} tone="neutral" disabled />;
  } else {
    action = <ChunkyButton label={`Buy · ${item.price} ${unit}`} tone={gem ? 'gem' : 'bamboo'} onPress={() => setAsking(true)} />;
  }

  return (
    <>
      <View style={styles.body}>
        <Preview item={item} name={name} wornBanner={worn.banner} wornFrame={worn.frame} />
        <View style={styles.titleRow}>
          <AppText variant="heading" style={styles.flex}>
            {item.name}
          </AppText>
          {owned ? (
            <Chip label={isWorn ? 'Wearing' : 'Owned'} icon={isWorn ? 'checkmark' : 'bag-check'} color={colors.primary} bg={colors.primarySoft} />
          ) : gem ? (
            <GemChip amount={item.price} />
          ) : (
            <BambooChip amount={item.price} />
          )}
        </View>
        <AppText color={colors.textMuted}>
          {item.kind === 'banner'
            ? 'A banner behind your profile, in Settings and on your Profile page.'
            : item.kind === 'frame'
              ? 'A frame around your avatar on Home, Settings and your Profile.'
              : item.kind === 'theme'
                ? 'Colors for your Toll screen, the one you see when a limit is reached.'
                : item.kind === 'neck'
                  ? 'For your panda, on Home.'
                  : 'For your panda, on Home and on the Toll screen.'}
        </AppText>
        {!owned && (
          <AppText variant="caption" color={colors.textMuted}>
            {`You have ${gem ? (gems ?? '–') : bamboo} ${unit}.`}
          </AppText>
        )}
        {note && (
          <AppText variant="caption" color={colors.danger}>
            {note}
          </AppText>
        )}
        {action}
        <ChunkyButton label="Close" tone="neutral" onPress={onClose} />
      </View>
      <ConfirmDialog
        visible={asking}
        icon={gem ? GEM_ICON : BAMBOO_ICON}
        title={`Spend ${item.price} ${unit}?`}
        message={`${item.name} is yours to keep, and you'll wear it right away.${gem ? '' : ' Bamboo spent in the shop doesn’t feed the panda.'}`}
        confirmLabel={`Buy · ${item.price} ${unit}`}
        confirmTone={gem ? 'gem' : 'bamboo'}
        busy={busy}
        onConfirm={buy}
        onCancel={() => setAsking(false)}
      />
    </>
  );
}

/** Your panda trying on an outfit (with your other outfits still on). */
function OutfitPreview({ item }: { item: ShopItem }) {
  const panda = usePanda();
  return (
    <View style={styles.previewTheme}>
      <Panda size={180} look={panda.look} worn={{ ...panda.worn, [item.kind]: item.id }} />
    </View>
  );
}

/** The item on your own profile header (banners and frames), a big Toll-screen swatch, or your panda wearing it. */
function Preview({ item, name, wornBanner, wornFrame }: { item: ShopItem; name: string; wornBanner: string | null; wornFrame: string | null }) {
  if (isOutfit(item)) return <OutfitPreview item={item} />;
  if (item.kind === 'theme') {
    return (
      <View style={styles.previewTheme}>
        <ThemeSwatch look={item.look} size={110} />
      </View>
    );
  }
  const banner = item.kind === 'banner' ? item.look : bannerById(wornBanner)?.look;
  const frame = item.kind === 'frame' ? item.look : frameById(wornFrame)?.look;
  return (
    <View>
      <BannerArt look={banner} style={styles.previewBanner} />
      <View style={styles.previewAvatar}>
        <FramedAvatar name={name || 'You'} size={84} frame={frame} />
      </View>
    </View>
  );
}

function BundleSheet({ gems, bamboo, onClose }: { gems: number; bamboo: number; onClose: () => void }) {
  const balance = useGems((s) => s.balance);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; good: boolean } | null>(null);
  const short = balance === null ? null : Math.max(0, gems - balance);

  const buy = async () => {
    setBusy(true);
    const res = await buyBamboo(gems);
    setBusy(false);
    setAsking(false);
    if (res.ok) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setNote({ text: `+${bamboo} Bamboo added. Feed it on the Toll screen when you need time.`, good: true });
    } else setNote({ text: failText(res.why), good: false });
  };

  return (
    <>
      <View style={styles.body}>
        <View style={styles.swap}>
          <View style={styles.swapSide}>
            <Ionicons name={GEM_ICON} size={36} color={colors.gem} />
            <AppText variant="title">{gems}</AppText>
            <AppText variant="micro" uppercase color={colors.textMuted}>
              Gems
            </AppText>
          </View>
          <Ionicons name="arrow-forward" size={28} color={colors.textMuted} />
          <View style={styles.swapSide}>
            <Ionicons name={BAMBOO_ICON} size={36} color={colors.bamboo} />
            <AppText variant="title">{bamboo}</AppText>
            <AppText variant="micro" uppercase color={colors.textMuted}>
              Bamboo
            </AppText>
          </View>
        </View>
        <AppText center color={colors.textMuted}>
          {`${bamboo} Bamboo = ${bamboo} minutes of a limited app, whenever you feed it.`}
        </AppText>
        <AppText variant="caption" center color={colors.textMuted}>
          {balance === null ? 'Gems need internet.' : `You have ${balance} Gems.`}
        </AppText>
        {note && (
          <AppText variant="caption" center color={note.good ? colors.success : colors.danger}>
            {note.text}
          </AppText>
        )}
        {balance === null ? (
          <ChunkyButton label="Gems need internet" tone="neutral" disabled />
        ) : short && short > 0 ? (
          <ChunkyButton label={`Need ${short} more Gems`} tone="neutral" disabled />
        ) : (
          <ChunkyButton label={`Swap ${gems} Gems`} tone="gem" onPress={() => setAsking(true)} />
        )}
        <ChunkyButton label="Close" tone="neutral" onPress={onClose} />
      </View>
      <ConfirmDialog
        visible={asking}
        icon={GEM_ICON}
        title={`Spend ${gems} Gems?`}
        message={`You get ${bamboo} Bamboo (${bamboo} minutes).`}
        confirmLabel={`Swap for ${bamboo} Bamboo`}
        confirmTone="gem"
        busy={busy}
        onConfirm={buy}
        onCancel={() => setAsking(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  backdrop: { backgroundColor: colors.scrim },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: '90%',
    backgroundColor: colors.background,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderWidth: 2,
    borderBottomWidth: 0,
    borderColor: colors.border,
  },
  handle: { alignSelf: 'center', width: 48, height: 5, borderRadius: radius.full, backgroundColor: colors.borderDark, marginTop: space.sm },
  body: { padding: space.md, gap: space.md },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  previewTheme: { alignItems: 'center', paddingVertical: space.sm },
  previewBanner: { height: 110, width: '100%' },
  previewAvatar: { marginTop: -42, marginLeft: space.md },
  swap: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.lg, paddingVertical: space.sm },
  swapSide: { alignItems: 'center', gap: 2 },
});
