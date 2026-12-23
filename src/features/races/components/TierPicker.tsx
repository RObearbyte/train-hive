import { Pressable, View } from 'react-native';

import { Icon, Text, useTheme } from '@/ui';

import { RACE_TIERS, tierInfo } from '../domain/tiers';

export interface TierPickerProps {
  label: string;
  value: string;
  onChange: (tier: string) => void;
  error?: string;
}

/** Three choices A / B / C, each with its colour swatch, letter, name and a check when selected. */
export function TierPicker({ label, value, onChange, error }: TierPickerProps) {
  const { colors, radii, spacing, minTouchTarget } = useTheme();
  return (
    <View style={{ alignSelf: 'stretch', gap: spacing.xs }}>
      <Text variant="label">{label}</Text>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={label}
        style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}
      >
        {RACE_TIERS.map((tier) => {
          const info = tierInfo(tier);
          const selected = value === tier;
          return (
            <Pressable
              key={tier}
              onPress={() => onChange(tier)}
              accessibilityRole="radio"
              accessibilityLabel={`${info.label}, ${info.description}`}
              accessibilityState={{ selected }}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing.sm,
                minHeight: minTouchTarget,
                paddingLeft: spacing.xs,
                paddingRight: spacing.md,
                borderRadius: radii.pill,
                borderWidth: selected ? 2 : 1,
                borderColor: selected ? colors.primary : colors.borderStrong,
                backgroundColor: selected || pressed ? colors.primarySoft : colors.surface,
              })}
            >
              <View
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: radii.pill,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: colors[info.fill],
                }}
              >
                {selected ? (
                  <Icon name="check" size={16} color={info.onFill} />
                ) : (
                  <Text variant="label" color={info.onFill}>
                    {tier}
                  </Text>
                )}
              </View>
              <View>
                <Text variant="label" color={selected ? 'onPrimarySoft' : 'text'}>
                  {info.label}
                </Text>
                <Text variant="caption" color={selected ? 'onPrimarySoft' : 'textMuted'}>
                  {info.description}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
      {error ? (
        <View
          style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}
          accessibilityLiveRegion="polite"
        >
          <Icon name="alert" size={16} color="danger" />
          <Text variant="caption" color="danger" style={{ flex: 1 }}>
            {error}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
