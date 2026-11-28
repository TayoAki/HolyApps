import { useColorScheme } from 'react-native';

import { useSettings } from '@/src/store/settings';

/** Offload: warm paper, ink, and an indigo accent. Amber means "needs you", green means done or refunded. */
const light = {
  bg: '#F6F5F1',
  surface: '#FFFFFF',
  surface2: '#EEEDE8',
  ink: '#15161A',
  muted: '#5F6470',
  faint: '#9A9EA8',
  line: '#E2E1DB',
  accent: '#4B4BF0',
  accentSoft: '#ECECFE',
  onAccent: '#FFFFFF',
  warn: '#B4690E',
  warnSoft: '#FCEFD9',
  success: '#1F8A5B',
  successSoft: '#DFF3E8',
  danger: '#C2362B',
  dangerSoft: '#FBE4E1',
  overlay: 'rgba(14,15,18,0.45)',
  file: { pdf: '#D2453B', docx: '#2B63D9', xlsx: '#1F8A5B', pptx: '#D9772B', md: '#5F6470', csv: '#1F8A5B', image: '#7A5AF8', txt: '#5F6470', upload: '#5F6470' },
};

const dark: typeof light = {
  bg: '#0E0F12',
  surface: '#17181D',
  surface2: '#22242B',
  ink: '#F1F1F3',
  muted: '#A3A7B2',
  faint: '#6E727D',
  line: '#2A2C33',
  accent: '#8B8BFF',
  accentSoft: '#23234A',
  onAccent: '#0E0F12',
  warn: '#F0A54A',
  warnSoft: '#3A2A14',
  success: '#4CC38A',
  successSoft: '#163327',
  danger: '#FF7468',
  dangerSoft: '#3D1E1B',
  overlay: 'rgba(0,0,0,0.6)',
  file: { pdf: '#FF7468', docx: '#6E9BFF', xlsx: '#4CC38A', pptx: '#F0A054', md: '#A3A7B2', csv: '#4CC38A', image: '#A895FF', txt: '#A3A7B2', upload: '#A3A7B2' },
};

export type Palette = typeof light;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32, huge: 48 } as const;
export const radius = { sm: 10, md: 14, lg: 18, xl: 26, pill: 999 } as const;

export function useTheme() {
  const system = useColorScheme();
  const pref = useSettings((s) => s.appearance);
  const scheme = pref === 'system' ? (system ?? 'light') : pref;
  const colors = scheme === 'dark' ? dark : light;
  return { colors, scheme, space, radius } as const;
}

export const palettes = { light, dark };
