import { useColorScheme } from 'react-native';

import { useSettings } from '@/src/store/settings';

/**
 * Proofreel's palette: warm paper and near-black, one coral accent for the button that spends
 * money, and one green that always means "free" (previews, today's allowance, refunds).
 */
const light = {
  bg: '#F6F4F0',
  surface: '#FFFFFF',
  surface2: '#EEEAE3',
  ink: '#17140F',
  muted: '#68625A',
  faint: '#A09A90',
  line: '#E2DDD3',
  accent: '#E04A28',
  accentSoft: '#FCE3DA',
  onAccent: '#FFFFFF',
  free: '#16764B',
  freeSoft: '#DDF1E5',
  gold: '#8A6414',
  goldSoft: '#F5E9CC',
  danger: '#B42318',
  dangerSoft: '#FDE7E4',
  overlay: 'rgba(15,12,8,0.5)',
  /** Over photos and video: always dark, both themes. */
  scrim: 'rgba(0,0,0,0.55)',
  onMedia: '#FFFFFF',
  shimmer: '#E7E2DA',
};

const dark: typeof light = {
  bg: '#0D0C0B',
  surface: '#181614',
  surface2: '#23201D',
  ink: '#F4F1EB',
  muted: '#ABA498',
  faint: '#6F6A61',
  line: '#2E2A26',
  accent: '#FF6A45',
  accentSoft: '#3B1D14',
  onAccent: '#160904',
  free: '#4FD18C',
  freeSoft: '#133222',
  gold: '#E2B75A',
  goldSoft: '#362B15',
  danger: '#FF6B5E',
  dangerSoft: '#3D1A17',
  overlay: 'rgba(0,0,0,0.65)',
  scrim: 'rgba(0,0,0,0.6)',
  onMedia: '#FFFFFF',
  shimmer: '#26231F',
};

export type Palette = typeof light;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32, huge: 48 } as const;
export const radius = { sm: 10, md: 14, lg: 20, xl: 28, pill: 999 } as const;

export const fonts = {
  display: 'SpaceGrotesk_700Bold',
  displayMedium: 'SpaceGrotesk_500Medium',
};

export function useTheme() {
  const system = useColorScheme();
  const pref = useSettings((s) => s.appearance);
  const scheme = pref === 'system' ? (system ?? 'light') : pref;
  const colors = scheme === 'dark' ? dark : light;
  return { colors, scheme, space, radius, fonts } as const;
}

export const palettes = { light, dark };
