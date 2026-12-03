import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/ui';

/** Two columns side by side on wide web windows: the main one takes three fifths. */
export function Columns({ main, side }: { main: ReactNode; side: ReactNode }) {
  const { spacing } = useTheme();
  const column = { gap: spacing.lg, minWidth: 0 } as const;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.lg }}>
      <View style={[column, { flex: 3 }]}>{main}</View>
      <View style={[column, { flex: 2 }]}>{side}</View>
    </View>
  );
}
