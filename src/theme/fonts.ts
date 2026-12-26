import {
  Cairo_400Regular, Cairo_500Medium, Cairo_600SemiBold, Cairo_700Bold, Cairo_800ExtraBold, Cairo_900Black,
} from '@expo-google-fonts/cairo';
import type { TextStyle } from 'react-native';

/** Loaded once in App.tsx via useFonts(). */
export const cairoAssets = { Cairo_400Regular, Cairo_500Medium, Cairo_600SemiBold, Cairo_700Bold, Cairo_800ExtraBold, Cairo_900Black };

export const fonts = {
  regular: 'Cairo_400Regular',
  medium: 'Cairo_500Medium',
  semibold: 'Cairo_600SemiBold',
  bold: 'Cairo_700Bold',
  extrabold: 'Cairo_800ExtraBold',
  black: 'Cairo_900Black',
} as const;

/**
 * Custom fonts ignore `fontWeight` on Android, so every weight is its own family.
 * AppText calls this to turn `fontWeight: '700'` into `fontFamily: Cairo_700Bold`.
 */
export function fontFor(weight: TextStyle['fontWeight']): string {
  switch (String(weight ?? '400')) {
    case '500': return fonts.medium;
    case '600': return fonts.semibold;
    case '700': case 'bold': return fonts.bold;
    case '800': return fonts.extrabold;
    case '900': return fonts.black;
    default: return fonts.regular;
  }
}
