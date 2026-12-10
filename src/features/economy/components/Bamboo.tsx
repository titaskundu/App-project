import { Ionicons } from '@expo/vector-icons';
import type { StyleProp, ViewStyle } from 'react-native';

import { Chip } from '@/components/ui/Chip';
import { colors } from '@/theme/tokens';

/** Bamboo's icon everywhere (Ionicons has no bamboo; a leaf reads as "plant food"). */
export const BAMBOO_ICON: keyof typeof Ionicons.glyphMap = 'leaf';

/** "+14 Bamboo" / "30 Bamboo" as a green chip. */
export function BambooChip({ amount, plus, style }: { amount: number; plus?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <Chip
      label={`${plus && amount > 0 ? '+' : ''}${amount} Bamboo`}
      icon={BAMBOO_ICON}
      color={colors.bambooDark}
      bg={colors.bambooSoft}
      style={style}
    />
  );
}
