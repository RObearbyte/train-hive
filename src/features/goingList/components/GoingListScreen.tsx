import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';

import { CopyAttendanceActions } from '@/features/attendance/components/CopyAttendanceActions';
import { useTraining } from '@/features/trainings/hooks/useTrainings';
import { formatDateTime, formatDateTimeRange, isValidTimeZone, utcToWallTime } from '@/lib/datetime';
import { toAppError, userMessage } from '@/lib/errors';
import { reportError } from '@/lib/logger';
import { Banner, Button, Card, EmptyState, ErrorState, Hero, LoadingState, Screen, Text, useTheme } from '@/ui';

import { deliverCsv } from '../api/deliverCsv';
import {
  goingCountsText,
  goingListCsv,
  goingListFileName,
  goingListText,
  goingRows,
  guestNote,
  type GoingRow,
} from '../domain/goingList';
import { useGoingList } from '../hooks/useGuests';
import { GuestBadge } from './GuestBadge';

/**
 * Organizers: who is going right now, each member followed by their +1, with Copy, Share and a CSV
 * file for the venue. Names only. Open before and after the start; it always shows the current
 * answers, not a snapshot.
 */
export function GoingListScreen({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const { spacing, colors } = useTheme();
  const training = useTraining(sessionId);
  const session = training.data ?? null;
  const list = useGoingList(sessionId, true);
  const [fileNotice, setFileNotice] = useState<{ tone: 'success' | 'warning'; message: string } | null>(null);

  const zone = session && isValidTimeZone(session.timezone) ? session.timezone : 'UTC';
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace(`/trainings/${sessionId}`);
  };
  const hero = (
    <Hero
      title="Going list"
      subtitle={
        session ? `${session.title}\n${formatDateTimeRange(session.starts_at, session.ends_at, zone)}` : undefined
      }
      onBack={goBack}
    />
  );

  if (list.isPending) {
    return (
      <Screen hero={hero}>
        <LoadingState message="Loading the going list" style={{ flex: 1 }} />
      </Screen>
    );
  }
  if (!list.data) {
    return (
      <Screen hero={hero}>
        <ErrorState
          message={userMessage(toAppError(list.error).code)}
          onRetry={() => void list.refetch()}
        />
      </Screen>
    );
  }

  const entries = list.data.entries;
  const rows = goingRows(entries);
  const when = session ? formatDateTimeRange(session.starts_at, session.ends_at, zone) : null;
  const text = goingListText({
    title: session?.title ?? null,
    when,
    place: session?.location_name ?? null,
    entries,
  });
  const fileName = goingListFileName(
    session?.title ?? null,
    session ? utcToWallTime(session.starts_at, zone).date : null,
  );
  const max = list.data.max_participants;
  const people = list.data.going_count + list.data.guest_count;

  const downloadCsv = async () => {
    setFileNotice(null);
    try {
      const method = await deliverCsv(fileName, goingListCsv(entries));
      if (method === 'download') setFileNotice({ tone: 'success', message: `Downloaded ${fileName}.` });
    } catch (error) {
      reportError('goingList.csv', error);
      setFileNotice({
        tone: 'warning',
        message: error instanceof Error && error.message ? error.message : 'Could not create the file.',
      });
    }
  };

  const header = (
    <View style={{ gap: spacing.md }}>
      {list.isError ? (
        <Banner
          tone="warning"
          message={`${userMessage(toAppError(list.error).code)} Showing the last list that loaded.`}
          action={{ label: 'Try again', onPress: () => void list.refetch() }}
        />
      ) : null}
      <Card style={{ gap: spacing.xs }}>
        <Text variant="label">{goingCountsText(entries)}</Text>
        {max !== null ? (
          <Text variant="caption" color="textMuted">{`${people} of ${max} places taken. A +1 takes a place.`}</Text>
        ) : null}
        <Text variant="caption" color="textMuted">
          {`Current answers, updated ${formatDateTime(new Date(list.dataUpdatedAt), zone)}. Members can still change their answer until registration closes.`}
        </Text>
      </Card>
      <CopyAttendanceActions text={text} />
      <Button
        label="Download CSV"
        variant="secondary"
        icon="external-link"
        onPress={() => void downloadCsv()}
        fullWidth
      />
      {fileNotice ? <Banner tone={fileNotice.tone} message={fileNotice.message} /> : null}
      <Text variant="caption" color="textMuted">
        The list holds names only (members and their guests). Share it only with people who need it
        for this event, such as the venue.
      </Text>
    </View>
  );

  return (
    <Screen padded={false} hero={hero}>
      <FlatList<GoingRow>
        data={rows}
        keyExtractor={(row) => row.key}
        renderItem={({ item }) => <GoingRowView row={item} />}
        ListHeaderComponent={header}
        ListEmptyComponent={<EmptyState title="Nobody is going yet" message="Members who answer Going appear here." />}
        contentContainerStyle={{ flexGrow: 1, padding: spacing.lg, gap: spacing.sm }}
        refreshControl={
          <RefreshControl
            refreshing={list.isRefetching}
            onRefresh={() => void list.refetch()}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      />
    </Screen>
  );
}

function GoingRowView({ row }: { row: GoingRow }) {
  const { spacing, colors } = useTheme();
  if (row.kind === 'member') {
    return (
      <Card style={{ paddingVertical: spacing.sm }}>
        <Text variant="body">{row.name}</Text>
      </Card>
    );
  }
  return (
    <Card
      style={{
        paddingVertical: spacing.sm,
        marginLeft: spacing.lg,
        borderLeftWidth: 4,
        borderLeftColor: colors.guest,
        gap: spacing.xs,
      }}
      accessibilityLabel={`${row.name}, ${guestNote(row.hostName)}`}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <GuestBadge />
        <Text variant="body" style={{ flex: 1 }}>
          {row.name}
        </Text>
      </View>
      <Text variant="caption" color="textMuted">
        {guestNote(row.hostName)}
      </Text>
    </Card>
  );
}
