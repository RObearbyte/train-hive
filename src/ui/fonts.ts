import { Barlow_400Regular } from '@expo-google-fonts/barlow/400Regular';
import { Barlow_600SemiBold } from '@expo-google-fonts/barlow/600SemiBold';
import { Barlow_700Bold } from '@expo-google-fonts/barlow/700Bold';
import { BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed/700Bold';
import { BarlowCondensed_700Bold_Italic } from '@expo-google-fonts/barlow-condensed/700Bold_Italic';
import { BarlowCondensed_800ExtraBold } from '@expo-google-fonts/barlow-condensed/800ExtraBold';
import { BarlowCondensed_800ExtraBold_Italic } from '@expo-google-fonts/barlow-condensed/800ExtraBold_Italic';
import { useFonts } from 'expo-font';

import { fonts } from './theme/tokens';

/**
 * Barlow and Barlow Condensed (SIL Open Font License), bundled with the app: nothing is requested
 * from Google at run time. Imported one weight at a time so unused files stay out of the bundle.
 */
const files: Record<(typeof fonts)[keyof typeof fonts], number> = {
  Barlow_400Regular,
  Barlow_600SemiBold,
  Barlow_700Bold,
  BarlowCondensed_700Bold,
  BarlowCondensed_700Bold_Italic,
  BarlowCondensed_800ExtraBold,
  BarlowCondensed_800ExtraBold_Italic,
};

/** True once the fonts are usable, or loading failed (the app then renders with the system font). */
export function useAppFonts(): boolean {
  const [loaded, error] = useFonts(files);
  return loaded || error !== null;
}
