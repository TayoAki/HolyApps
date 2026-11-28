import { useColorScheme } from 'react-native';

import { useSettings } from '@/src/store/settings';

const light = {
  bg: '#F7F6F2',
  surface: '#FFFFFF',
  surface2: '#EFEEE9',
  ink: '#1B1E1C',
  muted: '#646B67',
  faint: '#9AA19C',
  line: '#E3E1DA',
  accent: '#2C6A4E', // liturgical green
  accentSoft: '#E3EEE7',
  onAccent: '#FFFFFF',
  gold: '#9A6F17',
  goldSoft: '#F6EBCF',
  record: '#D63A2F',
  recordSoft: '#FBE3E0',
  danger: '#B3261E',
  success: '#2E7D4F',
  overlay: 'rgba(15,18,17,0.45)',
  highlight: {
    promise: '#F4DF9A',
    prayer: '#C9DDF5',
    command: '#CDE8D5',
    question: '#F3D2DA',
  },
};

const dark: typeof light = {
  bg: '#0F1211',
  surface: '#171B19',
  surface2: '#1F2522',
  ink: '#ECEFEC',
  muted: '#A0A8A3',
  faint: '#6C756F',
  line: '#29302D',
  accent: '#7BC9A1',
  accentSoft: '#1C3328',
  onAccent: '#0F1211',
  gold: '#E0B65C',
  goldSoft: '#3A3020',
  record: '#FF5A4E',
  recordSoft: '#3D1E1B',
  danger: '#FF6B60',
  success: '#6FCF97',
  overlay: 'rgba(0,0,0,0.6)',
  highlight: {
    promise: '#5C4C1C',
    prayer: '#22384F',
    command: '#1F3D2B',
    question: '#4A2630',
  },
};

export type Palette = typeof light;
export type HighlightColor = keyof Palette['highlight'];

export const HIGHLIGHT_LABELS: Record<HighlightColor, string> = {
  promise: 'Promise',
  prayer: 'Prayer',
  command: 'Command',
  question: 'Question',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32, huge: 48 } as const;
export const radius = { sm: 10, md: 14, lg: 20, xl: 28, pill: 999 } as const;

export const fonts = {
  scripture: 'Literata_400Regular',
  scriptureItalic: 'Literata_400Regular_Italic',
  display: 'Literata_600SemiBold',
};

export function useTheme() {
  const system = useColorScheme();
  const pref = useSettings((s) => s.appearance);
  const scheme = pref === 'system' ? (system ?? 'light') : pref;
  const colors = scheme === 'dark' ? dark : light;
  return { colors, scheme, space, radius, fonts } as const;
}

export const palettes = { light, dark };
