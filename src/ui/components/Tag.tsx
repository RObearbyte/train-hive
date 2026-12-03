import { View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '../theme';
import { Text } from './Text';

export interface TagProps {
  label: string;
  style?: StyleProp<ViewStyle>;
}

/** Slanted orange label ("Tomorrow"): navy text on the Ember Orange fill. */
export function Tag({ label, style }: TagProps) {
  const { colors, spacing } = useTheme();
  return (
    <View style={[{ alignSelf: 'flex-start', paddingHorizontal: spacing.md, paddingVertical: spacing.xxs }, style]}>
      <View
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          left: spacing.xxs,
          right: spacing.xxs,
          backgroundColor: colors.accent,
          transform: [{ skewX: '-8deg' }],
        }}
      />
      <Text variant="button" color="onAccent" style={{ fontSize: 16, lineHeight: 20 }}>
        {label}
      </Text>
    </View>
  );
}
