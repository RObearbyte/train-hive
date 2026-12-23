import { describe, expect, it } from 'vitest';

import { darkColors, lightColors } from '@/ui/theme/colors';

import { groupByMonth, upcomingRaces, type CalendarRace } from './calendar';
import { countdownParts, countdownText, dateCountdown, raceCountdown } from './countdown';
import { isRaceTier, RACE_TIERS, tierInfo } from './tiers';

function luminance(hex: string): number {
  const channel = (i: number) => {
    const c = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(0) + 0.7152 * channel(1) + 0.0722 * channel(2);
}
function ratio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe('race tiers', () => {
  it('has A, B, C with labels and readable text on each fill in both themes', () => {
    expect(RACE_TIERS).toEqual(['A', 'B', 'C']);
    for (const palette of [lightColors, darkColors]) {
      for (const tier of RACE_TIERS) {
        const info = tierInfo(tier);
        expect(info.label).toBe(`${tier} tier`);
        expect(ratio(palette[info.onFill], palette[info.fill]), tier).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
  it('A is red, B yellow, C light blue (hue check)', () => {
    const hue = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const d = max - min;
      if (max === r) return (60 * ((g - b) / d) + 360) % 360;
      if (max === g) return 60 * ((b - r) / d + 2);
      return 60 * ((r - g) / d + 4);
    };
    for (const palette of [lightColors, darkColors]) {
      const a = hue(palette.tierA);
      expect(a < 15 || a > 345).toBe(true);
      expect(hue(palette.tierB)).toBeGreaterThan(35);
      expect(hue(palette.tierB)).toBeLessThan(60);
      expect(hue(palette.tierC)).toBeGreaterThan(190);
      expect(hue(palette.tierC)).toBeLessThan(220);
    }
  });
  it('recognises tiers', () => {
    expect(isRaceTier('A')).toBe(true);
    expect(isRaceTier('a')).toBe(false);
    expect(isRaceTier(null)).toBe(false);
  });
});

describe('countdown', () => {
  it('counts calendar months, then weeks and days', () => {
    expect(dateCountdown('2027-01-10', '2027-03-20')).toEqual({ state: 'upcoming', months: 2, weeks: 1, days: 3 });
    expect(dateCountdown('2027-01-10', '2027-01-11')).toEqual({ state: 'upcoming', months: 0, weeks: 0, days: 1 });
    expect(dateCountdown('2027-01-10', '2027-01-24')).toEqual({ state: 'upcoming', months: 0, weeks: 2, days: 0 });
    expect(dateCountdown('2027-01-10', '2027-02-10')).toEqual({ state: 'upcoming', months: 1, weeks: 0, days: 0 });
    expect(dateCountdown('2026-12-23', '2028-12-23')).toEqual({ state: 'upcoming', months: 24, weeks: 0, days: 0 });
  });
  it('clamps month ends (31 Jan -> 28 Feb is one month)', () => {
    expect(dateCountdown('2027-01-31', '2027-02-28')).toEqual({ state: 'upcoming', months: 1, weeks: 0, days: 0 });
    expect(dateCountdown('2027-01-31', '2027-02-27')).toEqual({ state: 'upcoming', months: 0, weeks: 3, days: 6 });
    expect(dateCountdown('2028-01-31', '2028-03-01')).toEqual({ state: 'upcoming', months: 1, weeks: 0, days: 1 });
  });
  it('race day and the past', () => {
    expect(dateCountdown('2027-05-01', '2027-05-01')).toEqual({ state: 'today' });
    expect(dateCountdown('2027-05-02', '2027-05-01')).toBeNull();
  });
  it('uses calendar dates in the race time zone', () => {
    // 23:30 UTC on 9 Jan is already 10 Jan in Bucharest: the race on 11 Jan is 1 day away.
    expect(
      raceCountdown('2027-01-11T06:00:00Z', 'Europe/Bucharest', new Date('2027-01-09T23:30:00Z')),
    ).toEqual({ state: 'upcoming', months: 0, weeks: 0, days: 1 });
  });
  it('texts', () => {
    expect(countdownText({ state: 'today' })).toBe('Race day');
    expect(countdownText({ state: 'upcoming', months: 2, weeks: 1, days: 3 })).toBe(
      '2 months, 1 week and 3 days to go',
    );
    expect(countdownText({ state: 'upcoming', months: 1, weeks: 0, days: 0 })).toBe('1 month to go');
    expect(countdownText({ state: 'upcoming', months: 0, weeks: 2, days: 1 })).toBe('2 weeks and 1 day to go');
    expect(countdownParts({ state: 'upcoming', months: 1, weeks: 0, days: 2 })).toEqual([
      { value: 1, label: 'month' },
      { value: 0, label: 'weeks' },
      { value: 2, label: 'days' },
    ]);
  });
});

function race(overrides: Partial<CalendarRace>): CalendarRace {
  return {
    id: 'r1',
    title: 'Race',
    event_kind: 'race',
    event_subtype: 'trail_running',
    status: 'confirmed',
    starts_at: '2027-03-01T08:00:00Z',
    ends_at: null,
    timezone: 'Europe/Bucharest',
    location_name: 'Brasov',
    address: null,
    distance_km: 21.1,
    elevation_gain_m: 900,
    obstacle_count: null,
    race_tier: 'A',
    ...overrides,
  };
}

describe('race calendar', () => {
  const now = new Date('2027-02-01T12:00:00Z');
  it('keeps races that have not ended and are not cancelled, soonest first', () => {
    const list = [
      race({ id: 'later', starts_at: '2027-05-01T08:00:00Z' }),
      race({ id: 'training', event_kind: 'training', race_tier: null }),
      race({ id: 'cancelled', status: 'cancelled' }),
      race({ id: 'past', starts_at: '2027-01-01T08:00:00Z' }),
      race({ id: 'running', starts_at: '2027-02-01T11:00:00Z' }),
      race({ id: 'soon' }),
    ];
    expect(upcomingRaces(list, now).map((r) => r.id)).toEqual(['running', 'soon', 'later']);
  });
  it('groups by month in the race time zone', () => {
    const groups = groupByMonth([
      race({ id: 'a', starts_at: '2027-02-28T23:30:00Z' }), // 1 March in Bucharest
      race({ id: 'b', starts_at: '2027-03-15T08:00:00Z' }),
      race({ id: 'c', starts_at: '2027-04-15T08:00:00Z' }),
    ]);
    expect(groups.map((g) => [g.key, g.label, g.races.map((r) => r.id)])).toEqual([
      ['2027-03', 'March 2027', ['a', 'b']],
      ['2027-04', 'April 2027', ['c']],
    ]);
  });
});
