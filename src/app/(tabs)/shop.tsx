import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { Screen } from '@/components/ui/Screen';
import { useAccount } from '@/features/account/store';
import { BAMBOO_ICON } from '@/features/economy/components/Bamboo';
import { useBambooTotal } from '@/features/economy/store';
import { flushGems } from '@/features/gems/api';
import { GEM_ICON } from '@/features/gems/components/Gem';
import { BUNDLES } from '@/features/gems/rules';
import { useGems } from '@/features/gems/store';
import { Panda, usePanda } from '@/features/panda/components/Panda';
import { useOwnedIds, useWorn } from '@/features/shop/actions';
import { itemsOf, OUTFIT_SLOTS, type OutfitSlot, type ShopItem } from '@/features/shop/catalog';
import { ItemArt } from '@/features/shop/components/Art';
import { colors, radius, space } from '@/theme/tokens';

type Tab = 'panda' | 'banner' | 'frame' | 'theme' | 'bundles';
const TABS: { id: Tab; label: string }[] = [
  { id: 'panda', label: 'Panda' },
  { id: 'banner', label: 'Banners' },
  { id: 'frame', label: 'Frames' },
  { id: 'theme', label: 'Themes' },
  { id: 'bundles', label: 'Bamboo' },
];

/**
 * The shop: panda outfits (Phase 6a), banners and frames for the profile, themes for the Toll
 * screen, and Gems → Bamboo bundles. Tapping anything opens /shop-item (preview, price, Buy / Wear).
 */
export default function ShopScreen() {
  const [tab, setTab] = useState<Tab>('panda');
  const bamboo = useBambooTotal();
  const gems = useGems((s) => s.balance);
  const pendingGems = useGems((s) => s.pending.some((p) => p.kind === 'bamboo' || p.kind === 'item'));
  const owned = useOwnedIds();
  const worn = useWorn();
  const name = useAccount((s) => s.profile?.displayName ?? '');

  // Fresh Gem balance whenever the shop is opened.
  useFocusEffect(
    useCallback(() => {
      void flushGems();
    }, [])
  );

  return (
    <Screen>
      <View style={styles.head}>
        <AppText variant="title">Shop</AppText>
        <View style={styles.balances}>
          <Balance icon={BAMBOO_ICON} color={colors.bambooDark} bg={colors.bambooSoft} value={String(bamboo)} label="Bamboo" />
          <Balance icon={GEM_ICON} color={colors.gemDark} bg={colors.gemSoft} value={gems === null ? '–' : String(gems)} label="Gems" />
        </View>
      </View>
      {pendingGems && (
        <Card tint={colors.gemSoft}>
          <AppText variant="caption" color={colors.gemDark}>
            A Gem purchase is waiting for the internet. It finishes on its own once you&apos;re back online.
          </AppText>
        </Card>
      )}

      <View style={styles.tabs} accessibilityRole="tablist">
        {TABS.map((t) => {
          const on = tab === t.id;
          return (
            <Pressable
              key={t.id}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              onPress={() => setTab(t.id)}
              style={[styles.tab, on && styles.tabOn]}>
              <AppText variant="micro" uppercase color={on ? colors.primary : colors.textMuted} numberOfLines={1}>
                {t.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      {tab === 'bundles' ? (
        <View style={styles.list}>
          <AppText color={colors.textMuted}>Swap Gems for Bamboo: 1 Gem = 2 Bamboo = 2 minutes. Needs internet.</AppText>
          {BUNDLES.map((b) => (
            <Pressable
              key={b.gems}
              accessibilityRole="button"
              accessibilityLabel={`${b.gems} Gems for ${b.bamboo} Bamboo`}
              onPress={() => router.push({ pathname: '/shop-item', params: { bundle: String(b.gems) } })}
              style={({ pressed }) => [styles.bundle, pressed && styles.pressed]}>
              <View style={styles.bundleSide}>
                <Ionicons name={GEM_ICON} size={22} color={colors.gem} />
                <AppText variant="heading">{b.gems}</AppText>
              </View>
              <Ionicons name="arrow-forward" size={20} color={colors.textMuted} />
              <View style={styles.bundleSide}>
                <Ionicons name={BAMBOO_ICON} size={22} color={colors.bamboo} />
                <AppText variant="heading">{b.bamboo}</AppText>
              </View>
              <View style={styles.flex} />
              <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
            </Pressable>
          ))}
          <AppText variant="caption" color={colors.textMuted}>
            Earn Gems: 20 as a welcome gift, and for staying under all your limits 7, 30 and 100 days in a row. Gem packs come later.
          </AppText>
        </View>
      ) : tab === 'panda' ? (
        <PandaTab name={name} owned={owned} worn={worn} />
      ) : (
        <View style={styles.grid}>
          {itemsOf(tab).map((item) => (
            <ItemTile
              key={item.id}
              item={item}
              name={name}
              owned={owned.has(item.id)}
              worn={worn[item.kind] === item.id}
              onPress={() => router.push({ pathname: '/shop-item', params: { id: item.id } })}
            />
          ))}
        </View>
      )}
    </Screen>
  );
}

const SLOT_LABEL: Record<OutfitSlot, string> = { head: 'Hats', face: 'Glasses', neck: 'Neck' };

/** Panda outfits: your panda wearing what you have on, then one row of items per slot. */
function PandaTab({ name, owned, worn }: { name: string; owned: Set<string>; worn: ReturnType<typeof useWorn> }) {
  const panda = usePanda();
  return (
    <View style={styles.list}>
      <Card style={styles.pandaCard}>
        <Panda size={120} look={panda.look} worn={panda.worn} />
        <AppText variant="caption" color={colors.textMuted} style={styles.flex}>
          Dress up your panda. Outfits show on Home and on the Toll screen.
        </AppText>
      </Card>
      {OUTFIT_SLOTS.map((slot) => (
        <View key={slot} style={styles.list}>
          <AppText variant="micro" uppercase color={colors.textMuted}>
            {SLOT_LABEL[slot]}
          </AppText>
          <View style={styles.grid}>
            {itemsOf(slot).map((item) => (
              <ItemTile
                key={item.id}
                item={item}
                name={name}
                owned={owned.has(item.id)}
                worn={worn[item.kind] === item.id}
                onPress={() => router.push({ pathname: '/shop-item', params: { id: item.id } })}
              />
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

function Balance({ icon, color, bg, value, label }: { icon: keyof typeof Ionicons.glyphMap; color: string; bg: string; value: string; label: string }) {
  return (
    <View style={[styles.balance, { backgroundColor: bg }]} accessible accessibilityLabel={`${label}: ${value}`}>
      <Ionicons name={icon} size={18} color={color} />
      <AppText variant="label" color={colors.text}>
        {value}
      </AppText>
    </View>
  );
}

/** One item in the grid: its art, name, and price (or Owned / Wearing). */
function ItemTile({ item, name, owned, worn, onPress }: { item: ShopItem; name: string; owned: boolean; worn: boolean; onPress: () => void }) {
  const gem = item.currency === 'gems';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.name}. ${worn ? 'Wearing' : owned ? 'Owned' : `${item.price} ${gem ? 'Gems' : 'Bamboo'}`}`}
      onPress={onPress}
      style={({ pressed }) => [styles.tile, worn && styles.tileWorn, pressed && styles.pressed]}>
      <View style={styles.tileArt}>
        <ItemArt item={item} name={name} size="tile" />
      </View>
      <AppText variant="label" numberOfLines={1}>
        {item.name}
      </AppText>
      {worn ? (
        <Chip label="Wearing" icon="checkmark" color={colors.primary} bg={colors.primarySoft} />
      ) : owned ? (
        <Chip label="Owned" icon="bag-check" color={colors.textMuted} bg={colors.surfaceMuted} />
      ) : (
        <Chip
          label={String(item.price)}
          icon={gem ? GEM_ICON : BAMBOO_ICON}
          color={gem ? colors.gemDark : colors.bambooDark}
          bg={gem ? colors.gemSoft : colors.bambooSoft}
        />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  balances: { flexDirection: 'row', gap: space.sm },
  balance: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: space.sm + 2, paddingVertical: 6, borderRadius: radius.full },
  tabs: { flexDirection: 'row', gap: space.xs, backgroundColor: colors.surfaceMuted, padding: space.xs, borderRadius: radius.full },
  tab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 44, borderRadius: radius.full },
  tabOn: { backgroundColor: colors.surface, borderBottomWidth: 3, borderBottomColor: colors.primarySoft },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tile: {
    width: '48.5%',
    gap: space.sm,
    padding: space.sm + 2,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: colors.border,
  },
  tileWorn: { borderColor: colors.primary, borderBottomColor: colors.primaryDark },
  tileArt: { height: 76, alignItems: 'center', justifyContent: 'center' },
  pressed: { borderBottomWidth: 2, marginTop: 3 },
  list: { gap: space.sm },
  pandaCard: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  bundle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 68,
    paddingHorizontal: space.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: colors.gem,
    borderBottomColor: colors.gemDark,
  },
  bundleSide: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
