/**
 * Countdown to a race in calendar months, weeks and days, counted between calendar dates in the
 * race's own time zone (so "tomorrow" never depends on the time of day). Display only.
 */
import { utcToWallTime } from '@/lib/datetime';

export type Countdown =
  | { state: 'upcoming'; months: number; weeks: number; days: number }
  | { state: 'today' };

type YMD = { y: number; m: number; d: number };

function parse(date: string): YMD {
  const [y, m, d] = date.split('-').map(Number);
  return { y, m, d };
}

function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** `from` plus `months` calendar months; the day is clamped to the month's length (31 Jan + 1 = 28/29 Feb). */
function addMonths(from: YMD, months: number): YMD {
  const index = from.y * 12 + (from.m - 1) + months;
  const y = Math.floor(index / 12);
  const m = (index % 12) + 1;
  return { y, m, d: Math.min(from.d, daysInMonth(y, m)) };
}

function toDayNumber({ y, m, d }: YMD): number {
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000);
}

/** Months, weeks and days from `today` to `target` (both yyyy-MM-dd). Null when the target is earlier. */
export function dateCountdown(today: string, target: string): Countdown | null {
  const from = parse(today);
  const to = parse(target);
  const toNum = toDayNumber(to);
  const total = toNum - toDayNumber(from);
  if (total < 0) return null;
  if (total === 0) return { state: 'today' };
  let months = 0;
  while (toDayNumber(addMonths(from, months + 1)) <= toNum) months += 1;
  const rest = toNum - toDayNumber(addMonths(from, months));
  return { state: 'upcoming', months, weeks: Math.floor(rest / 7), days: rest % 7 };
}

/** The countdown to a race starting at `startsAt`, by calendar dates in `timezone`. */
export function raceCountdown(startsAt: string, timezone: string, now: Date): Countdown | null {
  return dateCountdown(utcToWallTime(now, timezone).date, utcToWallTime(startsAt, timezone).date);
}

function unit(value: number, singular: string): string {
  return `${value} ${value === 1 ? singular : `${singular}s`}`;
}

/** The three numbers for the timer tiles (months, weeks, days), 0 included. */
export function countdownParts(countdown: Extract<Countdown, { state: 'upcoming' }>): {
  value: number;
  label: string;
}[] {
  return [
    { value: countdown.months, label: countdown.months === 1 ? 'month' : 'months' },
    { value: countdown.weeks, label: countdown.weeks === 1 ? 'week' : 'weeks' },
    { value: countdown.days, label: countdown.days === 1 ? 'day' : 'days' },
  ];
}

/** "2 months, 1 week and 3 days to go"; zero parts are left out. "Race day" on the day. */
export function countdownText(countdown: Countdown): string {
  if (countdown.state === 'today') return 'Race day';
  const parts = [
    countdown.months > 0 ? unit(countdown.months, 'month') : null,
    countdown.weeks > 0 ? unit(countdown.weeks, 'week') : null,
    countdown.days > 0 ? unit(countdown.days, 'day') : null,
  ].filter((part): part is string => part !== null);
  const joined =
    parts.length <= 1 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
  return `${joined} to go`;
}
