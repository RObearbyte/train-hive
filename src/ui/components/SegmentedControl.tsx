import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '../theme';
import { Text } from './Text';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  accessibilityLabel?: string;
}

export interface SegmentedControlProps<T extends string> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
  style,
}: SegmentedControlProps<T>) {
  const { colors, radii, minTouchTarget } = useTheme();
  // With many options each segment is as wide as its word needs, in slightly smaller type.
  const crowded = options.length > 4;
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      style={[styles.row, { borderColor: colors.borderStrong, borderRadius: radii.md }, style]}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityLabel={option.accessibilityLabel ?? option.label}
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            style={[
              styles.segment,
              crowded && styles.crowdedSegment,
              {
                minHeight: minTouchTarget,
                backgroundColor: selected ? colors.primary : 'transparent',
              },
            ]}
          >
            <Text
              variant="button"
              color={selected ? 'onPrimary' : 'text'}
              style={crowded ? styles.crowdedLabel : styles.label}
              // A label never breaks across lines ("Training / s"): it shrinks a little instead.
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', borderWidth: 1.5, overflow: 'hidden' },
  segment: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  label: { fontSize: 17, lineHeight: 22 },
  crowdedSegment: { flexBasis: 'auto', paddingHorizontal: 2 },
  crowdedLabel: { fontSize: 15, lineHeight: 20 },
});
