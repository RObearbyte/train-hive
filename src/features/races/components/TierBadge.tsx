import { View } from 'react-native';

import type { RaceTier } from '@/lib/database.types';
import { Text, useTheme } from '@/ui';

import { tierInfo } from '../domain/tiers';

export interface TierBadgeProps {
  tier: RaceTier | null;
  /** `sm` for cards, `lg` for the calendar's leading block. */
  size?: 'sm' | 'lg';
}

/** The tier as a filled chip with its letter and name (never colour alone). Null tier: "No tier". */
export function TierBadge({ tier, size = 'sm' }: TierBadgeProps) {
  const { colors, radii, spacing, fonts } = useTheme();
  if (tier === null) {
    return (
      <View
        accessible
        accessibilityRole="text"
        accessibilityLabel="Race tier not set"
        style={{
          alignSelf: 'flex-start',
          paddingHorizontal: spacing.sm,
          paddingVertical: spacing.xxs + 1,
          borderRadius: radii.pill,
          borderWidth: 1,
          borderColor: colors.borderStrong,
        }}
      >
        <Text variant="caption" color="textMuted">
          No tier
        </Text>
      </View>
    );
  }
  const info = tierInfo(tier);
  if (size === 'lg') {
    return (
      <View
        accessible
        accessibilityRole="text"
        accessibilityLabel={`${info.label}, ${info.description}`}
        style={{
          width: 56,
          minHeight: 56,
          borderRadius: radii.lg,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors[info.fill],
        }}
      >
        <Text variant="numeralSm" color={info.onFill}>
          {tier}
        </Text>
        <Text variant="overline" color={info.onFill}>
          tier
        </Text>
      </View>
    );
  }
  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={`${info.label}, ${info.description}`}
      style={{
        alignSelf: 'flex-start',
        paddingHorizontal: spacing.sm,
        paddingVertical: spacing.xxs + 1,
        borderRadius: radii.pill,
        backgroundColor: colors[info.fill],
      }}
    >
      <Text variant="caption" color={info.onFill} style={{ fontFamily: fonts.textBold }}>
        {info.label}
      </Text>
    </View>
  );
}
