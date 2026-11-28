// GENERATED COPY of packages/arranger/src. Edit there and run `node scripts/sync-arranger.mjs`.
import type { ChordQuality, KeySig, Mode, NoteNames } from './types.js';

export const pc = (pitch: number) => ((pitch % 12) + 12) % 12;

export const STEPS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const;
export type Step = (typeof STEPS)[number];
const STEP_PC: Record<Step, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const SOLFEGE: Record<Step, string> = { C: 'Do', D: 'Re', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' };

/** Major-key fifths for each tonic pitch class (fewest accidentals; F# over Gb). */
const MAJOR_FIFTHS: Record<number, number> = { 0: 0, 7: 1, 2: 2, 9: 3, 4: 4, 11: 5, 6: 6, 1: -5, 8: -4, 3: -3, 10: -2, 5: -1 };

/** Number of sharps (positive) or flats (negative) in the key signature. */
export function keyFifths(key: KeySig): number {
  const majorTonic = key.mode === 'major' ? key.tonic : pc(key.tonic + 3);
  return MAJOR_FIFTHS[majorTonic] ?? 0;
}

const SHARP_ORDER: Step[] = ['F', 'C', 'G', 'D', 'A', 'E', 'B'];
const FLAT_ORDER: Step[] = ['B', 'E', 'A', 'D', 'G', 'C', 'F'];

/** Alteration of each letter in a key signature. */
export function keyAlters(fifths: number): Record<Step, number> {
  const out: Record<Step, number> = { C: 0, D: 0, E: 0, F: 0, G: 0, A: 0, B: 0 };
  if (fifths > 0) for (const s of SHARP_ORDER.slice(0, fifths)) out[s] = 1;
  if (fifths < 0) for (const s of FLAT_ORDER.slice(0, -fifths)) out[s] = -1;
  return out;
}

export type Spelled = { step: Step; alter: number; octave: number };

/** Letter of the key's tonic, spelled the way the key signature does. */
function tonicStep(key: KeySig): Step {
  const alters = keyAlters(keyFifths(key));
  for (const s of STEPS) if (pc(STEP_PC[s] + alters[s]) === key.tonic) return s;
  return 'C';
}

/**
 * Spells a MIDI pitch in a key: diatonic notes use the key signature; the raised leading
 * tone of a minor key uses the 7th letter; other notes are sharps in sharp keys, flats in flat keys.
 */
export function spell(pitch: number, key: KeySig): Spelled {
  const fifths = keyFifths(key);
  const alters = keyAlters(fifths);
  const p = pc(pitch);
  let step: Step | undefined;
  let alter = 0;
  for (const s of STEPS) {
    if (pc(STEP_PC[s] + alters[s]) === p) {
      step = s;
      alter = alters[s];
      break;
    }
  }
  if (!step && key.mode === 'minor' && p === pc(key.tonic - 1)) {
    const t = STEPS.indexOf(tonicStep(key));
    const s7 = STEPS[(t + 6) % 7]!;
    step = s7;
    alter = p - STEP_PC[s7];
    if (alter > 6) alter -= 12;
    if (alter < -6) alter += 12;
  }
  if (!step) {
    const useFlats = fifths < 0;
    for (const s of STEPS) {
      if (useFlats && pc(STEP_PC[s] - 1) === p) {
        step = s;
        alter = -1;
        break;
      }
      if (!useFlats && pc(STEP_PC[s] + 1) === p) {
        step = s;
        alter = 1;
        break;
      }
    }
  }
  step ??= 'C';
  // Octave follows the written letter (B#3 sounds as C4; Cb4 sounds as B3).
  const octave = Math.floor((pitch - (STEP_PC[step] + alter)) / 12) - 1;
  return { step, alter, octave };
}

/** Name shown under a note: "C", "F#", "Bb", or "Do", "Fa#". */
export function noteName(pitch: number, key: KeySig, style: NoteNames): string {
  if (style === 'off') return '';
  const s = spell(pitch, key);
  const acc = s.alter === 1 ? '#' : s.alter === -1 ? 'b' : s.alter === 2 ? 'x' : s.alter === -2 ? 'bb' : '';
  return (style === 'solfege' ? SOLFEGE[s.step] : s.step) + acc;
}

/** Name with octave, e.g. "C4", for hints and the sound check. */
export function pitchLabel(pitch: number, key: KeySig = { tonic: 0, mode: 'major' }): string {
  const s = spell(pitch, key);
  const acc = s.alter === 1 ? '#' : s.alter === -1 ? 'b' : '';
  return `${s.step}${acc}${s.octave}`;
}

export const SCALE: Record<Mode, number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
};

/** Whether a pitch is in the key (natural minor plus the raised 7th). */
export function inKey(pitch: number, key: KeySig): boolean {
  const d = pc(pitch - key.tonic);
  return SCALE[key.mode].includes(d) || (key.mode === 'minor' && d === 11);
}

export const KEY_NAMES_SHARP = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

export function keyLabel(key: KeySig): string {
  const s = spell(key.tonic + 60, key);
  const acc = s.alter === 1 ? '#' : s.alter === -1 ? 'b' : '';
  return `${s.step}${acc} ${key.mode}`;
}

export const CHORD_INTERVALS: Record<ChordQuality, number[]> = {
  maj: [0, 4, 7],
  min: [0, 3, 7],
  '7': [0, 4, 7, 10],
  maj7: [0, 4, 7, 11],
  m7: [0, 3, 7, 10],
  sus4: [0, 5, 7],
  dim: [0, 3, 6],
};

const SUFFIX: Record<ChordQuality, string> = { maj: '', min: 'm', '7': '7', maj7: 'maj7', m7: 'm7', sus4: 'sus4', dim: 'dim' };

export function chordSymbol(root: number, quality: ChordQuality, key: KeySig): string {
  const s = spell(root + 60, key);
  const acc = s.alter === 1 ? '#' : s.alter === -1 ? 'b' : '';
  return `${s.step}${acc}${SUFFIX[quality]}`;
}

/** Triad used at Levels 1-2: sevenths drop the seventh, sus4 becomes major. */
export function triadOf(quality: ChordQuality): 'maj' | 'min' | 'dim' {
  if (quality === 'min' || quality === 'm7') return 'min';
  if (quality === 'dim') return 'dim';
  return 'maj';
}

/** Parses "C", "F#m", "Bb7", "Dsus4", "Edim" into root and quality. */
export function parseChordSymbol(symbol: string): { root: number; quality: ChordQuality } | null {
  const m = /^([A-G])([#b]?)(maj7|m7|m|7|sus4|dim)?$/.exec(symbol.trim());
  if (!m) return null;
  const root = pc(STEP_PC[m[1] as Step] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0));
  const q = m[3] ?? '';
  const quality: ChordQuality = q === 'm' ? 'min' : q === '' ? 'maj' : (q as ChordQuality);
  return { root, quality };
}

export const midiToHz = (pitch: number) => 440 * 2 ** ((pitch - 69) / 12);
