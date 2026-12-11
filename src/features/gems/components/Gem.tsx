import { Ionicons } from '@expo/vector-icons';
import type { StyleProp, ViewStyle } from 'react-native';

import { Chip } from '@/components/ui/Chip';
import { colors } from '@/theme/tokens';

/** Gems' icon everywhere. */
export const GEM_ICON: keyof typeof Ionicons.glyphMap = 'diamond';

/** "+20 Gems" / "35 Gems" as a violet chip. */
export function GemChip({ amount, plus, style }: { amount: number; plus?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <Chip
      label={`${plus && amount > 0 ? '+' : ''}${amount} ${amount === 1 ? 'Gem' : 'Gems'}`}
      icon={GEM_ICON}
      color={colors.gemDark}
      bg={colors.gemSoft}
      style={style}
    />
  );
}
