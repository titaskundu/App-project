import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { colors, space } from '@/theme/tokens';

import { priceOfLimitChange } from '../actions';
import type { LimitPrice } from '../rules';
import { useBambooTotal, useEconomy } from '../store';
import { BAMBOO_ICON } from './Bamboo';

/** The price of changing limits from `before` to `after`, and how much Bamboo is missing. */
export function useLimitPrice(before: Record<string, number>, after: Record<string, number>) {
  const bamboo = useBambooTotal();
  // Re-read when the week count or free days change.
  useEconomy((s) => s.week.count + (s.freeUntil ?? 0));
  const price = priceOfLimitChange(before, after);
  return { price, bamboo, short: Math.max(0, price.cost - bamboo) };
}

function shortDate(ms: number): string {
  return new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

/** One line above a Save button: free, what it costs, or how much is missing. */
export function LimitPriceNote({ price, short }: { price: LimitPrice; short: number }) {
  const freeUntil = useEconomy((s) => s.freeUntil);
  if (price.changes === 0) return null;
  let text: string;
  let color: string = colors.bambooDark;
  if (price.free) {
    text = `Free change: limits are free to change until ${freeUntil ? shortDate(freeUntil) : 'next week'}.`;
  } else if (short > 0) {
    text = `This change costs ${price.cost} Bamboo. You need ${short} more.`;
    color = colors.dangerDark;
  } else {
    text = `This change costs ${price.cost} Bamboo. The next paid change this week costs ${price.next}.`;
  }
  return (
    <View style={styles.row} accessible accessibilityLabel={text}>
      <Ionicons name={BAMBOO_ICON} size={16} color={color} />
      <AppText variant="caption" color={color} style={styles.flex}>
        {text}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  flex: { flex: 1 },
});
