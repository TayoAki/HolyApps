import type { DeckTheme } from '../contract.js';

/** Offload's house style for every file it makes. */
export const BRAND = {
  ink: '#15161A',
  body: '#2A2C33',
  muted: '#5F6470',
  faint: '#9A9EA8',
  line: '#E2E1DB',
  accent: '#4B4BF0',
  accentSoft: '#ECECFE',
  zebra: '#F7F7F5',
  calloutBg: '#F3F3FE',
  success: '#1F8A5B',
  chart: ['#4B4BF0', '#1F8A5B', '#E08A1E', '#C2362B', '#7A5AF8', '#0E9AA7'],
} as const;

export type DeckPalette = {
  bg: string;
  titleBg: string;
  text: string;
  titleText: string;
  muted: string;
  accent: string;
  card: string;
  line: string;
};

/** The three house deck themes (OUT-04 "Change theme" re-renders with another one). */
export const DECK_THEMES: Record<DeckTheme, DeckPalette> = {
  paper: { bg: '#FAF9F6', titleBg: '#15161A', text: '#15161A', titleText: '#FFFFFF', muted: '#5F6470', accent: '#4B4BF0', card: '#FFFFFF', line: '#E2E1DB' },
  slate: { bg: '#1C1F2A', titleBg: '#11131A', text: '#F1F1F3', titleText: '#FFFFFF', muted: '#A3A7B2', accent: '#8B8BFF', card: '#262A37', line: '#343949' },
  cobalt: { bg: '#FFFFFF', titleBg: '#1B3FA6', text: '#101A33', titleText: '#FFFFFF', muted: '#55617A', accent: '#1B3FA6', card: '#F1F4FC', line: '#D9E0F2' },
};
