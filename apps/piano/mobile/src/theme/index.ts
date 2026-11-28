import { useColorScheme } from 'react-native';

import { useSettings } from '@/src/store/settings';

/** Keyleaf: warm paper, deep ink and a terracotta accent. Practice states use blue (expected) and green (hit). */
const light = {
  bg: '#F6F3EE',
  surface: '#FFFFFF',
  surface2: '#EEE9E1',
  ink: '#1D1B22',
  muted: '#625D69',
  faint: '#9C97A3',
  line: '#E2DCD2',
  accent: '#B4441A',
  accentSoft: '#F7E3D8',
  onAccent: '#FFFFFF',
  gold: '#8E6512',
  goldSoft: '#F5EACB',
  record: '#D63A2F',
  recordSoft: '#FBE3E0',
  danger: '#B3261E',
  success: '#1D7F47',
  successSoft: '#DCF0E3',
  info: '#2F5FE0',
  infoSoft: '#E2E9FD',
  overlay: 'rgba(20,18,24,0.45)',
  /** The sheet music stays on paper in dark mode too (SONG-02). */
  paper: '#FBF8F1',
  keyWhite: '#FFFFFF',
  keyBlack: '#25222A',
  keyLine: '#CFC8BD',
};

const dark: typeof light = {
  bg: '#131116',
  surface: '#1C1A20',
  surface2: '#27242C',
  ink: '#EFEBF2',
  muted: '#A8A2AF',
  faint: '#6F6A76',
  line: '#2F2B34',
  accent: '#F08A5D',
  accentSoft: '#3B241A',
  onAccent: '#131116',
  gold: '#E0B65C',
  goldSoft: '#3A3020',
  record: '#FF5A4E',
  recordSoft: '#3D1E1B',
  danger: '#FF6B60',
  success: '#5FD38F',
  successSoft: '#18321F',
  info: '#86A6FF',
  infoSoft: '#1C2541',
  overlay: 'rgba(0,0,0,0.6)',
  paper: '#FBF8F1',
  keyWhite: '#F4F1EC',
  keyBlack: '#0B0A0D',
  keyLine: '#3A3640',
};

export type Palette = typeof light;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32, huge: 48 } as const;
export const radius = { sm: 10, md: 14, lg: 20, xl: 28, pill: 999 } as const;

export const fonts = {
  display: 'Fraunces_600SemiBold',
  displayRegular: 'Fraunces_400Regular',
};

export function useTheme() {
  const system = useColorScheme();
  const pref = useSettings((s) => s.appearance);
  const scheme = pref === 'system' ? (system ?? 'light') : pref;
  const colors = scheme === 'dark' ? dark : light;
  return { colors, scheme, space, radius, fonts } as const;
}

export const palettes = { light, dark };
