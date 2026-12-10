import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui/AppText';
import { Chip } from '@/components/ui/Chip';
import { ChunkyButton } from '@/components/ui/ChunkyButton';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { AppIcon, useAppIcons } from '@/features/blocker/components/AppIcon';
import { KIND_ICON } from '@/features/blocker/components/ModeChips';
import { SUGGESTED_PACKAGES, targetsForPicked, trackedPackages } from '@/features/blocker/limits';
import { useBlocker } from '@/features/blocker/store';
import { payForLimitChange } from '@/features/economy/actions';
import { LimitPriceNote, useLimitPrice } from '@/features/economy/components/LimitPriceNote';
import { colors, fonts, modeTones, radius, space } from '@/theme/tokens';

/** Modal list of installed apps. Common distracting apps are listed first. */
export default function PickAppsScreen() {
  const { apps, appsLoaded, loadApps, targets, setTargetSet, shortFormApps } = useBlocker();
  const [selected, setSelected] = useState<Set<string>>(() => new Set(trackedPackages(targets)));
  const [query, setQuery] = useState('');

  useEffect(() => {
    loadApps().catch(() => {});
  }, [loadApps]);

  const sorted = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q
      ? apps.filter((a) => a.label.toLowerCase().includes(q) || a.packageName.includes(q))
      : apps;
    const rank = (pkg: string) => {
      const i = SUGGESTED_PACKAGES.indexOf(pkg);
      return i === -1 ? SUGGESTED_PACKAGES.length : i;
    };
    return [...filtered].sort((a, b) => rank(a.packageName) - rank(b.packageName));
  }, [apps, query]);

  // Icons for every installed app, fetched in one batch (cached as small files after the first time).
  useAppIcons(useMemo(() => apps.map((a) => a.packageName), [apps]));

  const toggle = (pkg: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(pkg)) next.delete(pkg);
      else next.add(pkg);
      return next;
    });

  // Removing apps can cost Bamboo (Phase 5a); adding apps is always free.
  const after = useMemo(() => targetsForPicked(targets, [...selected], shortFormApps), [targets, selected, shortFormApps]);
  const { price, short, bamboo } = useLimitPrice(targets, after);
  const [paying, setPaying] = useState(false);
  const commit = () => {
    if (!payForLimitChange(targets, after)) return;
    setTargetSet([...selected]);
    router.back();
  };
  const save = () => {
    if (price.cost > 0) setPaying(true);
    else commit();
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <AppText variant="title">Pick apps to limit</AppText>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={12} onPress={() => router.back()}>
          <Ionicons name="close" size={28} color={colors.text} />
        </Pressable>
      </View>

      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Search apps"
        placeholderTextColor={colors.textMuted}
        style={styles.search}
      />

      {!appsLoaded ? (
        <ActivityIndicator color={colors.primary} style={styles.loader} />
      ) : (
        <FlatList
          data={sorted}
          keyExtractor={(a) => a.packageName}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => {
            const on = selected.has(item.packageName);
            return (
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                onPress={() => toggle(item.packageName)}
                style={[styles.item, on && styles.itemOn]}>
                <AppIcon pkg={item.packageName} label={item.label} size={44} />
                <View style={styles.flex}>
                  <AppText variant="bodyLg" numberOfLines={1}>
                    {item.label}
                  </AppText>
                  {shortFormApps[item.packageName] && (
                    <Chip
                      label={`Can limit just ${shortFormApps[item.packageName]}`}
                      icon={KIND_ICON.short}
                      color={modeTones.short.dark}
                      bg={modeTones.short.soft}
                    />
                  )}
                </View>
                <Ionicons
                  name={on ? 'checkmark-circle' : 'ellipse-outline'}
                  size={26}
                  color={on ? colors.primary : colors.borderDark}
                />
              </Pressable>
            );
          }}
        />
      )}

      <View style={styles.footer}>
        <LimitPriceNote price={price} short={short} />
        <ChunkyButton
          label={short > 0 ? `Need ${short} more Bamboo` : price.cost > 0 ? `Save · ${price.cost} Bamboo` : `Save (${selected.size})`}
          size="lg"
          disabled={short > 0}
          onPress={save}
        />
      </View>
      <ConfirmDialog
        visible={paying}
        icon="leaf"
        title={`Spend ${price.cost} Bamboo?`}
        message={`Removing apps from your limits costs ${price.cost} Bamboo (you have ${bamboo}). Paid changes get pricier each time this week: the next one costs ${price.next}.`}
        confirmLabel={`Spend ${price.cost}`}
        confirmTone="bamboo"
        cancelLabel="Cancel"
        onConfirm={() => {
          setPaying(false);
          commit();
        }}
        onCancel={() => setPaying(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.md,
    paddingTop: space.md,
  },
  search: {
    margin: space.md,
    height: 52,
    borderRadius: radius.full,
    borderWidth: 2,
    borderTopWidth: 4,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: space.lg,
    fontFamily: fonts.semibold,
    fontSize: 16,
    color: colors.text,
  },
  loader: { marginTop: space.xl },
  list: { paddingHorizontal: space.md, paddingBottom: space.xl, gap: space.sm },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  itemOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  flex: { flex: 1, gap: 4 },
  footer: { padding: space.md, gap: space.sm, borderTopWidth: 2, borderColor: colors.border, backgroundColor: colors.surface },
});
