/**
 * The race calendar: the community's races that have not ended and are not cancelled, soonest
 * first, grouped by month in each race's own time zone. Pure; `now` is for display only.
 */
import type { TrainingSession } from '@/lib/database.types';

import { sessionEndInstant } from '@/features/trainings/domain/status';

export type CalendarRace = Pick<
  TrainingSession,
  | 'id'
  | 'title'
  | 'event_kind'
  | 'event_subtype'
  | 'status'
  | 'starts_at'
  | 'ends_at'
  | 'timezone'
  | 'location_name'
  | 'address'
  | 'distance_km'
  | 'elevation_gain_m'
  | 'obstacle_count'
  | 'race_tier'
>;

export function upcomingRaces<T extends CalendarRace>(sessions: readonly T[], now: Date): T[] {
  const nowMs = now.getTime();
  return sessions
    .filter(
      (s) => s.event_kind === 'race' && s.status !== 'cancelled' && sessionEndInstant(s) > nowMs,
    )
    .sort(
      (a, b) =>
        new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime() || a.id.localeCompare(b.id),
    );
}

export type RaceMonth<T> = { key: string; label: string; races: T[] };

/** Groups races (already sorted) by month, e.g. { key: '2027-03', label: 'March 2027' }. */
export function groupByMonth<T extends CalendarRace>(races: readonly T[], locale?: string): RaceMonth<T>[] {
  const groups: RaceMonth<T>[] = [];
  for (const race of races) {
    const date = new Date(race.starts_at);
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: race.timezone,
      year: 'numeric',
      month: '2-digit',
    }).formatToParts(date);
    const year = parts.find((p) => p.type === 'year')?.value ?? '';
    const month = parts.find((p) => p.type === 'month')?.value ?? '';
    const key = `${year}-${month}`;
    let group = groups.find((g) => g.key === key);
    if (!group) {
      const label = new Intl.DateTimeFormat(locale ?? 'en-GB', {
        timeZone: race.timezone,
        month: 'long',
        year: 'numeric',
      }).format(date);
      group = { key, label, races: [] };
      groups.push(group);
    }
    group.races.push(race);
  }
  return groups;
}
