/**
 * Community accent presets. An organizer picks one; it replaces the four "primary" tokens
 * (main buttons, selected chips, progress, confirmed status) for that community, in both themes.
 * Every pair keeps WCAG AA (checked by `accents.test.ts`). The keys are stored in
 * `communities.accent` (null = the default teal); keep them in step with the migration's check.
 */
import { darkColors, lightColors, type ColorPalette } from './colors';

export type CommunityAccent = 'teal' | 'blue' | 'green' | 'purple' | 'magenta' | 'navy';

export const COMMUNITY_ACCENTS: readonly CommunityAccent[] = ['teal', 'blue', 'green', 'purple', 'magenta', 'navy'];

export const DEFAULT_ACCENT: CommunityAccent = 'teal';

type PrimaryTokens = Pick<ColorPalette, 'primary' | 'onPrimary' | 'primarySoft' | 'onPrimarySoft'>;

const pick = (c: ColorPalette): PrimaryTokens => ({
  primary: c.primary,
  onPrimary: c.onPrimary,
  primarySoft: c.primarySoft,
  onPrimarySoft: c.onPrimarySoft,
});

export const ACCENT_TOKENS: Record<CommunityAccent, { label: string; light: PrimaryTokens; dark: PrimaryTokens }> = {
  teal: { label: 'Teal', light: pick(lightColors), dark: pick(darkColors) },
  blue: {
    label: 'Blue',
    light: { primary: '#1F5FA8', onPrimary: '#FFFFFF', primarySoft: '#E0EBF7', onPrimarySoft: '#174A85' },
    dark: { primary: '#7FB2EA', onPrimary: '#0D1A2B', primarySoft: '#1D3B5E', onPrimarySoft: '#B9D6F5' },
  },
  green: {
    label: 'Green',
    light: { primary: '#2E7D32', onPrimary: '#FFFFFF', primarySoft: '#E3F1E4', onPrimarySoft: '#225E26' },
    dark: { primary: '#7BCB80', onPrimary: '#0D1A2B', primarySoft: '#1E4422', onPrimarySoft: '#BDE5C0' },
  },
  purple: {
    label: 'Purple',
    light: { primary: '#6B3FA0', onPrimary: '#FFFFFF', primarySoft: '#EEE6F7', onPrimarySoft: '#542F80' },
    dark: { primary: '#B99AE6', onPrimary: '#0D1A2B', primarySoft: '#3A2A55', onPrimarySoft: '#DCCBF5' },
  },
  magenta: {
    label: 'Magenta',
    light: { primary: '#A8326E', onPrimary: '#FFFFFF', primarySoft: '#F7E4EE', onPrimarySoft: '#842656' },
    dark: { primary: '#EE8DBE', onPrimary: '#0D1A2B', primarySoft: '#4D2238', onPrimarySoft: '#F6C9DF' },
  },
  navy: {
    label: 'Navy',
    light: { primary: '#14263D', onPrimary: '#FFFFFF', primarySoft: '#E3E8EE', onPrimarySoft: '#14263D' },
    dark: { primary: '#AFC3DA', onPrimary: '#0D1A2B', primarySoft: '#22374F', onPrimarySoft: '#D3E0EE' },
  },
};

export function isCommunityAccent(value: unknown): value is CommunityAccent {
  return typeof value === 'string' && (COMMUNITY_ACCENTS as readonly string[]).includes(value);
}

/** The palette for a scheme with a community accent applied (unknown or null = the default). */
export function paletteWithAccent(scheme: 'light' | 'dark', accent: string | null | undefined): ColorPalette {
  const base = scheme === 'dark' ? darkColors : lightColors;
  if (!isCommunityAccent(accent) || accent === DEFAULT_ACCENT) return base;
  return { ...base, ...ACCENT_TOKENS[accent][scheme] };
}
