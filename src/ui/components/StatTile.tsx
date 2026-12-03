import { View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '../theme';
import { Text } from './Text';

export interface StatTileProps {
  value: string;
  label: string;
  /** Orange number, to pick one figure out. */
  highlight?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** One big number with its label, for a row on the navy hero. The parent supplies the spoken sentence. */
export function StatTile({ value, label, highlight = false, style }: StatTileProps) {
  const { spacing } = useTheme();
  return (
    <View style={[{ flex: 1, gap: spacing.xxs }, style]}>
      <Text variant="numeralSm" color={highlight ? 'heroAccent' : 'onHero'} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text variant="overline" color="onHeroMuted">
        {label}
      </Text>
    </View>
  );
}
