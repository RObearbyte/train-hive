import { useRouter, type Href } from 'expo-router';
import { View } from 'react-native';

import { workoutLogHref } from '@/features/notifications/components/routes';
import { deviceTimeZone, formatShortDate } from '@/lib/datetime';
import { reportError } from '@/lib/logger';
import { Banner, Card, Divider, ErrorState, LoadingState, Screen, Text, useTheme, Hero } from '@/ui';

import {
  LIFT_RECORDS_HELP,
  RECORDS_PRIVACY_NOTE,
  RUNNING_RECORDS_HELP,
  hasLiftRecords,
  hasRunningRecords,
  liftRows,
  runningRows,
  type LiftRow,
} from '../domain/personalRecords';
import { workoutLogErrorMessage } from '../domain/workoutLog';
import { useMyPersonalRecords } from '../hooks/useWorkoutLogs';

/** "Personal bests": my running bests and lift records, each linked to the log it comes from. */
export function PersonalBestsScreen() {
  const router = useRouter();
  const { spacing } = useTheme();
  const query = useMyPersonalRecords();
  const zone = deviceTimeZone() ?? 'UTC';
  const dateText = (iso: string) => formatShortDate(iso, zone);

  const leave = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/profile' as Href);
  };

  let body;
  if (query.isPending) {
    body = <LoadingState message="Loading your personal bests" />;
  } else if (!query.data) {
    body = (
      <ErrorState
        title="Could not load your personal bests"
        message={workoutLogErrorMessage(query.error)}
        onRetry={() => {
          query.refetch().catch((error: unknown) => reportError('workoutLogs.recordsRetry', error));
        }}
      />
    );
  } else {
    const records = query.data;
    const running = runningRows(records.running);
    const lifts = liftRows(records, dateText);
    body = (
      <View style={{ gap: spacing.lg }}>
        {query.isError ? (
          <Banner tone="warning" message={`${workoutLogErrorMessage(query.error)} Showing the records that loaded.`} />
        ) : null}

        <View style={{ gap: spacing.sm }}>
          <Text variant="heading" accessibilityRole="header">
            Running
          </Text>
          {hasRunningRecords(records.running) ? null : (
            <Text color="textMuted">No running records yet. Log a run or a race with its distance and time.</Text>
          )}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}>
            {running.map((row) => {
              const record = row.record;
              const meta = record ? `${record.event_title}, ${dateText(record.event_starts_at)}` : 'No record yet';
              return (
                <Card
                  key={row.key}
                  onPress={record ? () => router.push(workoutLogHref(record.session_id)) : undefined}
                  accessibilityLabel={record ? `${row.spoken}. ${meta}. Opens the log` : row.spoken}
                  testID={`record-${row.key}`}
                  style={{ flexGrow: 1, flexBasis: 140, gap: spacing.xxs }}
                >
                  <Text variant="overline" color="accentText">
                    {row.label}
                  </Text>
                  <Text variant="numeralSm">{row.value}</Text>
                  {row.detail ? <Text variant="caption">{row.detail}</Text> : null}
                  <Text variant="caption" color="textMuted">
                    {meta}
                  </Text>
                </Card>
              );
            })}
          </View>
          <Text variant="caption" color="textMuted">
            {RUNNING_RECORDS_HELP}
          </Text>
        </View>

        <View style={{ gap: spacing.sm }}>
          <Text variant="heading" accessibilityRole="header">
            Lifts
          </Text>
          {hasLiftRecords(records) ? null : (
            <Text color="textMuted">
              No lift records yet. After you save a strength log with heavy sets of 1 to 3 reps, answer Yes for the sets that
              were a maximal effort.
            </Text>
          )}
          <Card style={{ gap: spacing.md }}>
            {lifts.map((row, index) => (
              <View key={row.lift} style={{ gap: spacing.md }}>
                {index > 0 ? <Divider /> : null}
                <LiftRecordRow row={row} dateText={dateText} />
              </View>
            ))}
          </Card>
          <Text variant="caption" color="textMuted">
            {LIFT_RECORDS_HELP}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <Screen
      hero={<Hero title="Personal bests" subtitle={RECORDS_PRIVACY_NOTE} onBack={leave} />}
      scroll
      onRefresh={() => {
        query.refetch().catch((error: unknown) => reportError('workoutLogs.recordsRefresh', error));
      }}
      refreshing={query.isRefetching}
    >
      {body}
    </Screen>
  );
}

function LiftRecordRow({ row, dateText }: { row: LiftRow; dateText: (iso: string) => string }) {
  const { spacing } = useTheme();
  return (
    <View accessible accessibilityLabel={row.spoken} style={{ gap: spacing.xs }}>
      <Text variant="cardTitle">{row.label}</Text>
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        {row.cells.map((cell) => (
          <View key={cell.reps} style={{ flex: 1, gap: 2 }}>
            <Text variant="overline" color="textMuted">
              {cell.label}
            </Text>
            <Text variant="numeralSm" style={{ fontSize: 30, lineHeight: 34 }}>
              {cell.record ? cell.value.replace(/ kg$/, '') : cell.value}
              {cell.record ? <Text variant="label"> kg</Text> : null}
            </Text>
            <Text variant="caption" color="textMuted">
              {cell.record ? dateText(cell.record.achieved_at) : ' '}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}
