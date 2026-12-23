import { Pressable, View } from 'react-native';

import { DiscussionChip } from '@/features/eventFeed/components/DiscussionChip';
import { NeedsAttendanceCue } from '@/features/attendance/components/AttendanceEntryPoint';
import { TierBadge } from '@/features/races/components/TierBadge';
import { tierInfo } from '@/features/races/domain/tiers';
import { RsvpControl } from '@/features/rsvp/components/RsvpControl';
import type { RsvpResponse, TrainingSession } from '@/lib/database.types';
import {
  formatDateTimeRange,
  formatSessionWhen,
  formatShortDate,
  isValidTimeZone,
  relativeDayLabel,
  utcToWallTime,
} from '@/lib/datetime';
import { Card, Divider, Icon, ProgressBar, StatusBadge, Tag, Text, statusMeta, useTheme } from '@/ui';

import { cancellationReasonLine } from '../domain/cancellation';
import { courseLine, kindInfo } from '../domain/events';
import {
  cardAccessibilityLabel,
  isProvisional,
  myRsvpText,
  participationLines,
  statusBadgeLabel,
} from '../domain/presentation';
import { deriveDisplayStatus, participationSummary } from '../domain/status';
import { useSubtypeLabel } from '../hooks/useTrainings';
import { GoingAvatars } from './GoingAvatars';
import { KindChip } from './KindChip';

export interface TrainingCardProps {
  session: TrainingSession;
  myResponse: RsvpResponse;
  /** For display only (Today / Tomorrow, Finalizing). */
  now: Date;
  onPress: () => void;
  /** Show the one-tap answer under the summary. Off for past sessions. */
  showRsvp?: boolean;
  /** Larger "when" line for the featured card on Home. */
  featured?: boolean;
  /** Organizer cue: confirmed, over, attendance not finalized. Display only. */
  needsAttendance?: boolean;
  /** Home feed list: no progress bar, course line or need / spots details (the details screen has them). */
  compact?: boolean;
}

/**
 * The five answers, top to bottom: When? Where? How many? Will it happen?
 * Am I going? The summary is one button that opens the details; the RSVP
 * control sits below it as its own control, so neither is nested in the other.
 */
export function TrainingCard({
  session,
  myResponse,
  now,
  onPress,
  showRsvp = true,
  featured = false,
  needsAttendance = false,
  compact = false,
}: TrainingCardProps) {
  const { spacing, radii } = useTheme();
  const subtypeText = useSubtypeLabel();

  const zone = isValidTimeZone(session.timezone) ? session.timezone : 'UTC';
  const status = deriveDisplayStatus(session, now);
  const summary = participationSummary(session);
  const when = formatSessionWhen(session.starts_at, zone, now);
  const badgeLabel = statusBadgeLabel(status, summary);
  const lines = participationLines(summary, status);
  const course = courseLine(session);
  const cancellationLine = cancellationReasonLine(session);
  const participation = [lines.count, lines.need, lines.spots]
    .filter((part): part is string => part !== null)
    .join(', ');

  return (
    <Card accent={!featured}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityHint="Opens the event details"
        accessibilityLabel={cardAccessibilityLabel({
          title: `${kindInfo(session.event_kind).label}${session.event_kind === 'race' && session.race_tier ? `, ${tierInfo(session.race_tier).label}` : ''}: ${session.title}`,
          when: formatDateTimeRange(session.starts_at, session.ends_at, zone),
          location: session.location_name,
          participation,
          statusLabel: `${badgeLabel ?? statusMeta[status].label}${isProvisional(status) ? ', not final' : ''}`,
          myRsvp: myRsvpText(myResponse),
        }) + (needsAttendance ? '. Needs attendance' : '')}
        style={({ pressed }) => ({
          gap: spacing.md,
          opacity: pressed ? 0.7 : 1,
          borderRadius: radii.md,
        })}
      >
        {/* When */}
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm }}>
          <View style={{ flex: 1, gap: spacing.xs }}>
            {featured ? (
              <>
                <Tag label={relativeDayLabel(session.starts_at, zone, now) ?? formatShortDate(session.starts_at, zone)} />
                <Text variant="numeral" accessibilityRole="text">
                  {utcToWallTime(session.starts_at, zone).time}
                </Text>
              </>
            ) : (
              <Text variant="overline" color="accentText">
                {when}
              </Text>
            )}
            <Text variant="cardTitle">{session.title}</Text>
          </View>
          <Icon name="chevron-right" size={20} color="textMuted" />
        </View>

        {/* Where and what */}
        <View style={{ gap: spacing.xs }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <Icon name="map-pin" size={18} color="textMuted" />
            <Text style={{ flex: 1 }} numberOfLines={2}>
              {session.location_name}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
            <KindChip
              kind={session.event_kind}
              subtypeText={subtypeText(session.event_kind, session.event_subtype)}
            />
            {session.event_kind === 'race' ? <TierBadge tier={session.race_tier} /> : null}
          </View>
          {course && !compact ? (
            <Text variant="label" color="textMuted">
              {course}
            </Text>
          ) : null}
        </View>

        {/* How many */}
        <View style={{ gap: spacing.xs }}>
          {featured ? (
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: spacing.sm }}>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', flexShrink: 1 }}>
                <Text variant="numeralSm">{summary.going}</Text>
                <Text variant="cardTitle">{summary.max === null ? ' going' : `/${summary.max} in`}</Text>
              </View>
              <GoingAvatars sessionId={session.id} />
            </View>
          ) : null}
          {!compact && (summary.min !== null || summary.max !== null) ? (
            <ProgressBar
              value={summary.going}
              target={summary.max ?? Math.max(summary.min ?? 0, summary.going)}
              minimum={summary.min ?? undefined}
              unit={summary.min === null ? 'going' : 'confirmed'}
              showText={false}
            />
          ) : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.md }}>
            {featured ? null : <Text variant="label">{lines.count}</Text>}
            {lines.need && !compact ? <Text color="textMuted">{lines.need}</Text> : null}
            {lines.spots && !compact ? <Text color="textMuted">{lines.spots}</Text> : null}
          </View>
        </View>

        {/* Will it happen */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm }}>
          <StatusBadge status={status} label={badgeLabel} />
          {isProvisional(status) ? (
            <Text variant="caption" color="textMuted">
              Not final yet
            </Text>
          ) : null}
          {needsAttendance ? <NeedsAttendanceCue /> : null}
        </View>
        {cancellationLine !== null ? (
          <Text variant="label" color="textMuted" numberOfLines={2}>
            {cancellationLine}
          </Text>
        ) : null}

        {/* Am I going (as text when there is no control below) */}
        {showRsvp ? null : (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <Icon
              name={
                myResponse === 'going' ? 'check' : myResponse === 'not_going' ? 'close' : 'circle'
              }
              size={18}
              color="textMuted"
            />
            <Text variant="label" color="textMuted">
              {myRsvpText(myResponse)}
            </Text>
          </View>
        )}
      </Pressable>

      {/* Discussion cue: its own button (opens the feed), outside the card button; nothing without posts. */}
      <DiscussionChip sessionId={session.id} />

      {showRsvp ? (
        <View style={{ gap: spacing.md, marginTop: spacing.md }}>
          <Divider />
          <RsvpControl session={session} myResponse={myResponse} now={now} />
        </View>
      ) : null}
    </Card>
  );
}
