import { useRouter, type Href } from 'expo-router';
import { View } from 'react-native';

import { Card, Icon, Text, useTheme } from '@/ui';

/** A row that opens the race calendar (Events tab, Community tab). */
export function RaceCalendarEntry({ count }: { count?: number }) {
  const router = useRouter();
  const { spacing } = useTheme();
  const detail =
    count === undefined
      ? 'Upcoming races with tiers and a countdown'
      : count === 0
        ? 'No upcoming races yet'
        : `${count} upcoming ${count === 1 ? 'race' : 'races'}`;
  return (
    <Card
      onPress={() => router.push('/races' as Href)}
      accessibilityLabel={`Race calendar. ${detail}`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}
    >
      <Icon name="flag" size={22} color="accentText" />
      <View style={{ flex: 1 }}>
        <Text variant="label">Race calendar</Text>
        <Text variant="caption" color="textMuted">
          {detail}
        </Text>
      </View>
      <Icon name="chevron-right" size={20} color="textMuted" />
    </Card>
  );
}
