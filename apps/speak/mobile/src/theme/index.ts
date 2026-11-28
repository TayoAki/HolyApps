import { createContext, useContext } from 'react';
import { useColorScheme } from 'react-native';

import { useSettings } from '@/src/store/settings';

/** Calm, adult palette: warm paper, deep lagoon teal, amber for the lifeline. No cartoons. */
const light = {
  bg: '#F6F4EF',
  surface: '#FFFFFF',
  surface2: '#EDEAE3',
  ink: '#1B1D22',
  muted: '#5E636D',
  faint: '#9A9FA8',
  line: '#E1DDD4',
  accent: '#1E6A72',
  accentSoft: '#DCECEC',
  onAccent: '#FFFFFF',
  /** Lifeline and "Say it in your language". */
  gold: '#A85A16',
  goldSoft: '#F7E8D8',
  record: '#C2412F',
  recordSoft: '#F9E3DE',
  danger: '#B3261E',
  success: '#2E7D57',
  successSoft: '#DDF0E4',
  overlay: 'rgba(15,17,20,0.45)',
};

const dark: typeof light = {
  bg: '#0F1215',
  surface: '#171B20',
  surface2: '#20252C',
  ink: '#ECEEF1',
  muted: '#A3A9B3',
  faint: '#6B717B',
  line: '#2A3038',
  accent: '#6CC3C9',
  accentSoft: '#173336',
  onAccent: '#0F1215',
  gold: '#F0A35E',
  goldSoft: '#3A2A1C',
  record: '#FF6B5A',
  recordSoft: '#3D201C',
  danger: '#FF6B60',
  success: '#6FCF97',
  successSoft: '#1B3326',
  overlay: 'rgba(0,0,0,0.6)',
};

export type Palette = typeof light;

/** Each life area gets a quiet two-tone card instead of a photo. */
export const AREA_TONES: Record<string, { light: [string, string]; dark: [string, string] }> = {
  health: { light: ['#DCECEC', '#B9D9DA'], dark: ['#173336', '#1F4448'] },
  home: { light: ['#EFE5D6', '#E2CFB4'], dark: ['#2E2820', '#3B3226'] },
  food: { light: ['#F4E1D6', '#E8C6B1'], dark: ['#33241C', '#422E23'] },
  work: { light: ['#E1E5EF', '#C7CFE2'], dark: ['#1E2330', '#283045'] },
  money: { light: ['#E2EDDF', '#C6DDBF'], dark: ['#1C2A1C', '#263A26'] },
  school: { light: ['#EDE3EE', '#DAC6DC'], dark: ['#2A1F2C', '#382A3A'] },
  transport: { light: ['#E3EAF0', '#C9D8E3'], dark: ['#1C252D', '#26333E'] },
  safety: { light: ['#ECE6DF', '#D8CCBF'], dark: ['#29241F', '#363029'] },
  social: { light: ['#F2E6E4', '#E3CBC7'], dark: ['#2E2121', '#3C2B2A'] },
  phone: { light: ['#E6E8E4', '#CFD4CC'], dark: ['#21241F', '#2C3029'] },
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32, huge: 48 } as const;
export const radius = { sm: 10, md: 14, lg: 20, xl: 28, pill: 999 } as const;

export const fonts = {
  display: 'Fraunces_600SemiBold',
  displayRegular: 'Fraunces_400Regular',
};

/** The conversation is dark by default (TALK-01): screens can force a scheme for their subtree. */
export const ForcedScheme = createContext<'light' | 'dark' | null>(null);

export function useTheme() {
  const system = useColorScheme();
  const pref = useSettings((s) => s.appearance);
  const forced = useContext(ForcedScheme);
  const scheme = forced ?? (pref === 'system' ? (system ?? 'light') : pref);
  const colors = scheme === 'dark' ? dark : light;
  return { colors, scheme, space, radius, fonts } as const;
}

export const palettes = { light, dark };
