import { describe, expect, it } from 'vitest';

import { ACCENT_TOKENS, COMMUNITY_ACCENTS, isCommunityAccent, paletteWithAccent } from './accents';
import { darkColors, lightColors } from './colors';
import { buildStatusColors, TRAINING_DISPLAY_STATUSES } from './status';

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

describe.each(COMMUNITY_ACCENTS.flatMap((a) => [[a, 'light'], [a, 'dark']] as const))(
  'community accent %s (%s)',
  (accent, scheme) => {
    const c = paletteWithAccent(scheme, accent);
    it('main button text and selected chips are readable (4.5:1)', () => {
      expect(ratio(c.onPrimary, c.primary)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(c.onPrimarySoft, c.primarySoft)).toBeGreaterThanOrEqual(4.5);
    });
    it('primary as text (secondary buttons, links) is readable on page and cards', () => {
      for (const surface of [c.surface, c.surfaceRaised, c.background]) {
        expect(ratio(c.primary, surface), surface).toBeGreaterThanOrEqual(4.5);
      }
    });
    it('progress fill stands out from its track (3:1)', () => {
      expect(ratio(c.primary, c.track)).toBeGreaterThanOrEqual(3);
    });
    it('every status label stays readable', () => {
      const status = buildStatusColors(c);
      for (const key of TRAINING_DISPLAY_STATUSES) {
        const { fg, bg } = status[key];
        const surfaces = bg === 'transparent' ? [c.surface, c.surfaceRaised, c.background] : [bg];
        for (const surface of surfaces) expect(ratio(fg, surface), key).toBeGreaterThanOrEqual(4.5);
      }
    });
  },
);

describe('accent presets', () => {
  it('teal is the unchanged default; unknown or null keeps the default', () => {
    expect(paletteWithAccent('light', 'teal')).toBe(lightColors);
    expect(paletteWithAccent('dark', null)).toBe(darkColors);
    expect(paletteWithAccent('light', 'orange')).toBe(lightColors);
    expect(isCommunityAccent('blue')).toBe(true);
    expect(isCommunityAccent('Blue')).toBe(false);
  });
  it('only the four primary tokens change', () => {
    const changed = Object.keys(lightColors).filter(
      (key) => paletteWithAccent('light', 'purple')[key as keyof typeof lightColors] !== lightColors[key as keyof typeof lightColors],
    );
    expect(changed.sort()).toEqual(['onPrimarySoft', 'primary', 'primarySoft']);
    expect(Object.keys(ACCENT_TOKENS)).toEqual([...COMMUNITY_ACCENTS]);
  });
  it('matches the server list in the migration', async () => {
    const fs = await import('node:fs');
    const sql = fs.readFileSync('supabase/migrations/20261208000100_community_appearance.sql', 'utf8');
    const list = /accent in \(([^)]*)\)/.exec(sql)?.[1] ?? '';
    expect(list.split(',').map((s) => s.trim().replace(/'/g, ''))).toEqual([...COMMUNITY_ACCENTS]);
  });
});
