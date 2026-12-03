import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { View } from 'react-native';

import { formatCount, formatPercent, ofCount, spokenPercent } from '@/features/statistics/domain/format';
import type { useMyStatistics } from '@/features/statistics/hooks/useStatistics';
import { reportError } from '@/lib/logger';
import { StatTile, Text, useTheme } from '@/ui';

/**
 * Three of my numbers for the last 30 days on the Home hero. Decoration on top of the feed: while
 * loading, on error or with no finalized event yet it shows nothing and Home works as before.
 */
export function HomeStats({ stats }: { stats: ReturnType<typeof useMyStatistics> }) {
  const { colors, spacing } = useTheme();
  const { refetch, isStale } = stats;

  // Numbers marked stale by an attendance or RSVP change refetch when Home is shown again.
  useFocusEffect(
    useCallback(() => {
      if (isStale) refetch().catch((error: unknown) => reportError('home.statistics', error));
    }, [isStale, refetch]),
  );

  const data = stats.data;
  if (!data || data.eligible === 0) return null;

  return (
    <View
      accessible
      accessibilityLabel={`Last 30 days: attendance ${spokenPercent(data.attendance_rate)}, attended ${ofCount(data.attended, data.eligible)}, confirmed RSVPs ${formatCount(data.confirmed_rsvps)}`}
      style={{ gap: spacing.sm, borderTopWidth: 2, borderTopColor: colors.heroAccent, paddingTop: spacing.sm }}
    >
      <View style={{ flexDirection: 'row', gap: spacing.md }}>
        <StatTile value={formatPercent(data.attendance_rate)} label="Attendance" />
        <StatTile value={formatCount(data.attended)} label="Attended" />
        <StatTile value={formatCount(data.confirmed_rsvps)} label="Going RSVPs" highlight />
      </View>
      <Text variant="caption" color="onHeroMuted">
        Last 30 days
      </Text>
    </View>
  );
}
