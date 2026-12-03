import type { TextStyle, ViewStyle } from 'react-native';

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radii = {
  sm: 4,
  md: 6,
  lg: 8,
  xl: 12,
  pill: 999,
} as const;

/** Minimum touch target in points (WCAG / platform guidance). */
export const MIN_TOUCH_TARGET = 44;

/**
 * Font family names, one per weight and style (custom fonts do not synthesise them reliably).
 * The files are bundled and registered under these names in `ui/fonts.ts`. Never add `fontWeight`
 * on top of one of these: pick another family instead.
 */
export const fonts = {
  text: 'Barlow_400Regular',
  textSemi: 'Barlow_600SemiBold',
  textBold: 'Barlow_700Bold',
  display: 'BarlowCondensed_700Bold',
  displayItalic: 'BarlowCondensed_700Bold_Italic',
  displayHeavy: 'BarlowCondensed_800ExtraBold',
  displayHeavyItalic: 'BarlowCondensed_800ExtraBold_Italic',
} as const;

export type TextVariant =
  | 'giant'
  | 'numeral'
  | 'numeralSm'
  | 'display'
  | 'title'
  | 'heading'
  | 'cardTitle'
  | 'button'
  | 'body'
  | 'label'
  | 'caption'
  | 'overline';

export type TypeStyle = Pick<
  TextStyle,
  'fontFamily' | 'fontSize' | 'lineHeight' | 'letterSpacing' | 'textTransform' | 'paddingRight'
>;

/** Italic condensed glyphs lean past their box on Android: a hair of right padding keeps them whole. */
const italicCaps = { textTransform: 'uppercase', paddingRight: 2 } as const;

// Line heights leave room above capitals for diacritics (Ă, Î, Ș, Ț).
export const typography: Record<TextVariant, TypeStyle> = {
  giant: { fontFamily: fonts.displayHeavyItalic, fontSize: 62, lineHeight: 66, ...italicCaps },
  numeral: { fontFamily: fonts.displayHeavy, fontSize: 56, lineHeight: 60 },
  numeralSm: { fontFamily: fonts.displayHeavy, fontSize: 40, lineHeight: 44 },
  display: { fontFamily: fonts.displayHeavyItalic, fontSize: 44, lineHeight: 48, ...italicCaps },
  title: { fontFamily: fonts.displayHeavyItalic, fontSize: 32, lineHeight: 38, ...italicCaps },
  heading: { fontFamily: fonts.displayHeavyItalic, fontSize: 22, lineHeight: 28, ...italicCaps },
  cardTitle: { fontFamily: fonts.display, fontSize: 23, lineHeight: 28, textTransform: 'uppercase' },
  button: { fontFamily: fonts.displayItalic, fontSize: 19, lineHeight: 24, ...italicCaps },
  body: { fontFamily: fonts.text, fontSize: 16, lineHeight: 22 },
  label: { fontFamily: fonts.textSemi, fontSize: 15, lineHeight: 20 },
  caption: { fontFamily: fonts.text, fontSize: 13, lineHeight: 18 },
  overline: { fontFamily: fonts.textBold, fontSize: 12, lineHeight: 16, letterSpacing: 1, textTransform: 'uppercase' },
};

/** How far the system font size may enlarge a variant: large display sizes grow less so layouts hold. */
export const maxFontScale: Record<TextVariant, number> = {
  giant: 1.15,
  numeral: 1.2,
  numeralSm: 1.3,
  display: 1.2,
  title: 1.35,
  heading: 1.5,
  cardTitle: 1.5,
  button: 1.4,
  body: 1.6,
  label: 1.6,
  caption: 1.6,
  overline: 1.6,
};

export type ElevationLevel = 'none' | 'low' | 'medium';

export const elevation: Record<ElevationLevel, ViewStyle> = {
  none: {},
  low: {
    shadowColor: '#000000',
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  medium: {
    shadowColor: '#000000',
    shadowOpacity: 0.14,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
};
