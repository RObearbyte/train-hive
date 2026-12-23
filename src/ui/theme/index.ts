import { createContext, createElement, useContext, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { paletteWithAccent } from './accents';
import { brand, type ColorPalette } from './colors';
import { buildStatusColors, type StatusColorMap } from './status';
import { elevation, fonts, MIN_TOUCH_TARGET, radii, spacing, typography } from './tokens';

export * from './accents';
export * from './colors';
export * from './status';
export * from './tokens';

export interface Theme {
  scheme: 'light' | 'dark';
  colors: ColorPalette;
  /** The raw brand hues, for drawing the mark. Never use them for text. */
  brandColors: typeof brand;
  status: StatusColorMap;
  spacing: typeof spacing;
  radii: typeof radii;
  typography: typeof typography;
  fonts: typeof fonts;
  elevation: typeof elevation;
  minTouchTarget: number;
}

export function makeTheme(scheme: 'light' | 'dark', accent: string | null = null): Theme {
  const colors = paletteWithAccent(scheme, accent);
  return {
    scheme,
    colors,
    brandColors: brand,
    status: buildStatusColors(colors),
    spacing,
    radii,
    typography,
    fonts,
    elevation,
    minTouchTarget: MIN_TOUCH_TARGET,
  };
}

export const lightTheme: Theme = makeTheme('light');
export const darkTheme: Theme = makeTheme('dark');

// One theme object per (scheme, accent), so components get a stable reference.
const cache = new Map<string, Theme>();
function themeFor(scheme: 'light' | 'dark', accent: string | null): Theme {
  if (accent === null) return scheme === 'dark' ? darkTheme : lightTheme;
  const key = `${scheme}:${accent}`;
  let theme = cache.get(key);
  if (!theme) {
    theme = makeTheme(scheme, accent);
    cache.set(key, theme);
  }
  return theme;
}

const AccentContext = createContext<string | null>(null);

/** Applies a community's accent preset (`communities.accent`; null = default) to every `useTheme()` below it. */
export function AccentProvider({ accent, children }: { accent: string | null; children: ReactNode }) {
  return createElement(AccentContext.Provider, { value: accent }, children);
}

/** Theme driven by the system color scheme and the current community's accent. */
export function useTheme(): Theme {
  const scheme = useColorScheme();
  const accent = useContext(AccentContext);
  return themeFor(scheme === 'dark' ? 'dark' : 'light', accent);
}
