import { View } from 'react-native';

import { Text, useTheme } from '@/ui';

/** The golden "+1" badge of a guest. Always the text "+1", never colour alone. */
export function GuestBadge() {
  const { colors, radii, spacing } = useTheme();
  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel="Guest, plus one"
      style={{
        alignSelf: 'flex-start',
        paddingHorizontal: spacing.sm,
        paddingVertical: spacing.xxs,
        borderRadius: radii.pill,
        backgroundColor: colors.guest,
      }}
    >
      <Text variant="label" color="onGuest">
        +1
      </Text>
    </View>
  );
}
