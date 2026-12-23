import { useRouter, type Href } from 'expo-router';
import { View } from 'react-native';

import { courseLine } from '@/features/trainings/domain/events';
import { useCommunityTrainings, useSubtypeLabel } from '@/features/trainings/hooks/useTrainings';
import { formatDateTimeRange, isValidTimeZone } from '@/lib/datetime';
import { userMessage } from '@/lib/errors';
import { useNow } from '@/lib/useNow';
import { Banner, Card, EmptyState, ErrorState, Hero, Icon, LoadingState, Screen, Text, useTheme } from '@/ui';

import { groupByMonth, upcomingRaces, type CalendarRace } from '../domain/calendar';
import { countdownParts, countdownText, raceCountdown } from '../domain/countdown';
import { tierInfo } from '../domain/tiers';
import { TierBadge } from './TierBadge';

/** Race calendar for every member: upcoming races by month with tier, place, date, course and a countdown. */
export function RaceCalendarScreen() {
  const router = useRouter();
  const { spacing } = useTheme();
  const now = useNow();
  const trainings = useCommunityTrainings(now);
  const races = upcomingRaces([...trainings.upcoming, ...trainings.past], now);
  const months = groupByMonth(races);

  const leave = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/trainings' as Href);
  };

  let body;
  if (trainings.isLoading) {
    body = <LoadingState message="Loading the race calendar" />;
  } else if (trainings.error && races.length === 0) {
    body = (
      <ErrorState
        message={userMessage(trainings.error.code, trainings.error.field)}
        onRetry={trainings.refetch}
      />
    );
  } else if (races.length === 0) {
    body = (
      <EmptyState
        title="No races planned"
        message="Races your organizers add show up here with a countdown."
      />
    );
  } else {
    body = (
      <View style={{ gap: spacing.xl }}>
        {trainings.error ? (
          <Banner
            tone="warning"
            message={userMessage(trainings.error.code, trainings.error.field)}
            action={{ label: 'Try again', onPress: trainings.refetch }}
          />
        ) : null}
        <TierLegend />
        {months.map((month) => (
          <View key={month.key} style={{ gap: spacing.md }}>
            <Text variant="heading">{month.label}</Text>
            {month.races.map((race) => (
              <RaceRow
                key={race.id}
                race={race}
                now={now}
                onPress={() => router.push(`/trainings/${race.id}` as Href)}
              />
            ))}
          </View>
        ))}
      </View>
    );
  }

  return (
    <Screen
      scroll
      onRefresh={trainings.refetch}
      refreshing={trainings.isRefetching}
      hero={<Hero title="Race calendar" subtitle="Upcoming races of your community" onBack={leave} />}
    >
      {body}
    </Screen>
  );
}

function TierLegend() {
  const { spacing } = useTheme();
  return (
    <View
      style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, alignItems: 'center' }}
      accessibilityLabel="Tiers: A tier, main goal race. B tier, important race. C tier, training or fun race."
      accessible
    >
      {(['A', 'B', 'C'] as const).map((tier) => (
        <View key={tier} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
          <TierBadge tier={tier} />
          <Text variant="caption" color="textMuted">
            {tierInfo(tier).description}
          </Text>
        </View>
      ))}
    </View>
  );
}

function RaceRow({ race, now, onPress }: { race: CalendarRace; now: Date; onPress: () => void }) {
  const { colors, spacing, radii } = useTheme();
  const subtypeText = useSubtypeLabel();
  const zone = isValidTimeZone(race.timezone) ? race.timezone : 'UTC';
  const when = formatDateTimeRange(race.starts_at, race.ends_at, zone);
  const course = courseLine(race);
  const params = [subtypeText('race', race.event_subtype), course].filter(Boolean).join(' · ');
  const countdown = raceCountdown(race.starts_at, zone, now) ?? { state: 'today' as const };
  const tierLabel = race.race_tier ? tierInfo(race.race_tier).label : 'No tier';

  return (
    <Card
      onPress={onPress}
      accessibilityLabel={`${tierLabel}. ${race.title}. ${when}. ${race.location_name}. ${params}. ${countdownText(countdown)}`}
      accessibilityHint="Opens the race"
      style={{
        gap: spacing.md,
        borderLeftWidth: 6,
        borderLeftColor: race.race_tier ? colors[tierInfo(race.race_tier).fill] : colors.border,
      }}
    >
      <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' }}>
        <TierBadge tier={race.race_tier} size="lg" />
        <View style={{ flex: 1, gap: spacing.xxs }}>
          <Text variant="cardTitle" numberOfLines={2}>
            {race.title}
          </Text>
          <Text variant="label" color="accentText">
            {when}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
            <Icon name="map-pin" size={16} color="textMuted" />
            <Text style={{ flex: 1 }} numberOfLines={2}>
              {race.location_name}
            </Text>
          </View>
          {params ? (
            <Text variant="caption" color="textMuted">
              {params}
            </Text>
          ) : null}
        </View>
      </View>
      {countdown.state === 'today' ? (
        <View
          style={{
            padding: spacing.sm,
            borderRadius: radii.md,
            backgroundColor: colors.accent,
            alignItems: 'center',
          }}
        >
          <Text variant="button" color="onAccent">
            Race day
          </Text>
        </View>
      ) : (
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          {countdownParts(countdown).map((part) => (
            <View
              key={part.label}
              style={{
                flex: 1,
                alignItems: 'center',
                paddingVertical: spacing.xs,
                borderRadius: radii.md,
                backgroundColor: colors.background,
              }}
            >
              <Text variant="numeralSm">{part.value}</Text>
              <Text variant="overline" color="textMuted">
                {part.label}
              </Text>
            </View>
          ))}
        </View>
      )}
    </Card>
  );
}
