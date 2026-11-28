// GENERATED COPY of packages/arranger/src. Edit there and run `node scripts/sync-arranger.mjs`.
import { buildModel } from './analyze.js';
import { barBeats } from './chords.js';
import { parseChordSymbol } from './theory.js';
import type { ChordSlot, KeySig, SongModel, TimeSig } from './types.js';

/**
 * Free classics (LIB-02). Every piece is a public-domain composition whose melody and harmony
 * were typed in for Keyleaf from the tune itself (not copied from any modern edition). The
 * encodings are released under CC0. See CLASSICS_MANIFEST for per-piece source and licence.
 *
 * Line format: notes separated by spaces, "E4" (a quarter note), "E4:0.5" (beats), "r:1" (rest),
 * "F#4:3~" (tied to the next note of the same pitch), "|" at bar lines (checked).
 * Chords: "C:4 G7:2 Am:2", "N" for no chord.
 */
export type ClassicTheme = 'holiday' | 'first' | 'famous';

export type ClassicPiece = {
  id: string;
  title: string;
  composer: string;
  year: string;
  theme: ClassicTheme;
  genres: string[];
  key: KeySig;
  timeSig: TimeSig;
  bpm: number;
  melody: string;
  chords: string;
  /** Left-hand part for Level 4; generated from the chords when absent. */
  accomp?: string;
};

export type ClassicManifestEntry = {
  id: string;
  title: string;
  composer: string;
  year: string;
  theme: ClassicTheme;
  source: string;
  licence: string;
  levelsFree: number[];
};

const C_MAJOR: KeySig = { tonic: 0, mode: 'major' };
const FOUR: TimeSig = { beats: 4, beatType: 4 };
const THREE: TimeSig = { beats: 3, beatType: 4 };

export const CLASSICS: ClassicPiece[] = [
  {
    id: 'ode-to-joy',
    title: 'Ode to Joy',
    composer: 'Ludwig van Beethoven',
    year: '1824',
    theme: 'first',
    genres: ['classical'],
    key: C_MAJOR,
    timeSig: FOUR,
    bpm: 100,
    melody:
      'E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | E4:1.5 D4:0.5 D4:2 | E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4:1.5 C4:0.5 C4:2 | ' +
      'D4 D4 E4 C4 | D4 E4:0.5 F4:0.5 E4 C4 | D4 E4:0.5 F4:0.5 E4 D4 | C4 D4 G3:2 | E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4:1.5 C4:0.5 C4:2',
    chords: 'C:4 | G:4 | C:4 | G:4 | C:4 | G:4 | C:4 | G:2 C:2 | G:2 C:2 | G:2 C:2 | G:2 C:2 | C:2 G:2 | C:4 | G:4 | C:4 | G:2 C:2',
  },
  {
    id: 'twinkle-twinkle',
    title: 'Twinkle, Twinkle, Little Star',
    composer: 'Traditional (French melody)',
    year: '1761',
    theme: 'first',
    genres: ['classical'],
    key: C_MAJOR,
    timeSig: FOUR,
    bpm: 100,
    melody:
      'C4 C4 G4 G4 | A4 A4 G4:2 | F4 F4 E4 E4 | D4 D4 C4:2 | G4 G4 F4 F4 | E4 E4 D4:2 | G4 G4 F4 F4 | E4 E4 D4:2 | ' +
      'C4 C4 G4 G4 | A4 A4 G4:2 | F4 F4 E4 E4 | D4 D4 C4:2',
    chords: 'C:4 | F:2 C:2 | F:2 C:2 | G:2 C:2 | C:2 F:2 | C:2 G:2 | C:2 F:2 | C:2 G:2 | C:4 | F:2 C:2 | F:2 C:2 | G:2 C:2',
  },
  {
    id: 'mary-had-a-little-lamb',
    title: 'Mary Had a Little Lamb',
    composer: 'Traditional',
    year: '1830',
    theme: 'first',
    genres: ['classical'],
    key: C_MAJOR,
    timeSig: FOUR,
    bpm: 104,
    melody: 'E4 D4 C4 D4 | E4 E4 E4:2 | D4 D4 D4:2 | E4 G4 G4:2 | E4 D4 C4 D4 | E4 E4 E4 E4 | D4 D4 E4 D4 | C4:4',
    chords: 'C:4 | C:4 | G:4 | C:4 | C:4 | C:4 | G:4 | C:4',
  },
  {
    id: 'minuet-in-g',
    title: 'Minuet in G',
    composer: 'Christian Petzold',
    year: '1725',
    theme: 'first',
    genres: ['classical'],
    key: { tonic: 7, mode: 'major' },
    timeSig: THREE,
    bpm: 112,
    melody:
      'D5 G4:0.5 A4:0.5 B4:0.5 C5:0.5 | D5 G4 G4 | E5 C5:0.5 D5:0.5 E5:0.5 F#5:0.5 | G5 G4 G4 | ' +
      'C5 D5:0.5 C5:0.5 B4:0.5 A4:0.5 | B4 C5:0.5 B4:0.5 A4:0.5 G4:0.5 | F#4 G4:0.5 A4:0.5 B4:0.5 G4:0.5 | A4:3 | ' +
      'D5 G4:0.5 A4:0.5 B4:0.5 C5:0.5 | D5 G4 G4 | E5 C5:0.5 D5:0.5 E5:0.5 F#5:0.5 | G5 G4 G4 | ' +
      'C5 D5:0.5 C5:0.5 B4:0.5 A4:0.5 | B4 C5:0.5 B4:0.5 A4:0.5 G4:0.5 | A4 B4:0.5 A4:0.5 G4:0.5 F#4:0.5 | G4:3',
    chords: 'G:3 | G:3 | C:3 | G:3 | C:3 | G:3 | D:3 | D:3 | G:3 | G:3 | C:3 | G:3 | C:3 | G:3 | D:3 | G:3',
    accomp:
      'G3:2 A3 | B3:3 | C4:3 | B3:3 | A3:3 | G3:3 | D4 B3 G3 | D4 D3 C4 | ' +
      'B3:2 A3 | G3:3 | C4:3 | B3:3 | A3:3 | G3:3 | D4 D3:2 | G3:3',
  },
  {
    id: 'fur-elise',
    title: 'Für Elise (opening)',
    composer: 'Ludwig van Beethoven',
    year: '1810',
    theme: 'famous',
    genres: ['classical'],
    key: { tonic: 9, mode: 'minor' },
    timeSig: { beats: 3, beatType: 8 },
    bpm: 72,
    melody:
      'r:1 E5:0.25 D#5:0.25 | E5:0.25 D#5:0.25 E5:0.25 B4:0.25 D5:0.25 C5:0.25 | A4:0.5 r:0.25 C4:0.25 E4:0.25 A4:0.25 | ' +
      'B4:0.5 r:0.25 E4:0.25 G#4:0.25 B4:0.25 | C5:0.5 r:0.25 E4:0.25 E5:0.25 D#5:0.25 | E5:0.25 D#5:0.25 E5:0.25 B4:0.25 D5:0.25 C5:0.25 | ' +
      'A4:0.5 r:0.25 C4:0.25 E4:0.25 A4:0.25 | B4:0.5 r:0.25 E4:0.25 C5:0.25 B4:0.25 | A4:1.5',
    chords: 'Am:1.5 | Am:1.5 | Am:1.5 | E:1.5 | Am:1.5 | Am:1.5 | Am:1.5 | E:1.5 | Am:1.5',
    accomp:
      'r:1.5 | r:1.5 | A2:0.25 E3:0.25 A3:0.25 r:0.75 | E2:0.25 E3:0.25 G#3:0.25 r:0.75 | A2:0.25 E3:0.25 A3:0.25 r:0.75 | r:1.5 | ' +
      'A2:0.25 E3:0.25 A3:0.25 r:0.75 | E2:0.25 E3:0.25 G#3:0.25 r:0.75 | A2:0.25 E3:0.25 A3:1',
  },
  {
    id: 'canon-in-d',
    title: 'Canon in D (theme)',
    composer: 'Johann Pachelbel',
    year: 'c. 1690',
    theme: 'famous',
    genres: ['classical', 'film'],
    key: { tonic: 2, mode: 'major' },
    timeSig: FOUR,
    bpm: 66,
    melody:
      'F#5:2 E5:2 | D5:2 C#5:2 | B4:2 A4:2 | B4:2 C#5:2 | D5:2 C#5:2 | B4:2 A4:2 | G4:2 F#4:2 | G4:2 E4:2 | ' +
      'D5 F#5 A5 G5 | F#5 D5 F#5 E5 | D5 B4 D5 A4 | G4 B4 A4 G4',
    chords: 'D:2 A:2 | Bm:2 F#m:2 | G:2 D:2 | G:2 A:2 | D:2 A:2 | Bm:2 F#m:2 | G:2 D:2 | G:2 A:2 | D:2 A:2 | Bm:2 F#m:2 | G:2 D:2 | G:2 A:2',
  },
  {
    id: 'jingle-bells',
    title: 'Jingle Bells',
    composer: 'James Lord Pierpont',
    year: '1857',
    theme: 'holiday',
    genres: ['holiday'],
    key: C_MAJOR,
    timeSig: FOUR,
    bpm: 120,
    melody:
      'E4 E4 E4:2 | E4 E4 E4:2 | E4 G4 C4:1.5 D4:0.5 | E4:4 | F4 F4 F4:1.5 F4:0.5 | F4 E4 E4 E4:0.5 E4:0.5 | E4 D4 D4 E4 | D4:2 G4:2 | ' +
      'E4 E4 E4:2 | E4 E4 E4:2 | E4 G4 C4:1.5 D4:0.5 | E4:4 | F4 F4 F4:1.5 F4:0.5 | F4 E4 E4 E4:0.5 E4:0.5 | G4 G4 F4 D4 | C4:4',
    chords: 'C:4 | C:4 | C:4 | C:4 | F:4 | C:4 | G:4 | G:4 | C:4 | C:4 | C:4 | C:4 | F:4 | C:4 | G:4 | C:4',
  },
  {
    id: 'silent-night',
    title: 'Silent Night',
    composer: 'Franz Xaver Gruber',
    year: '1818',
    theme: 'holiday',
    genres: ['holiday', 'worship'],
    key: C_MAJOR,
    timeSig: THREE,
    bpm: 96,
    melody:
      'G4:1.5 A4:0.5 G4 | E4:3 | G4:1.5 A4:0.5 G4 | E4:3 | D5:2 D5 | B4:3 | C5:2 C5 | G4:3 | ' +
      'A4:2 A4 | C5:1.5 B4:0.5 A4 | G4:1.5 A4:0.5 G4 | E4:3 | A4:2 A4 | C5:1.5 B4:0.5 A4 | G4:1.5 A4:0.5 G4 | E4:3 | ' +
      'D5:2 D5 | F5:1.5 D5:0.5 B4 | C5:3 | E5:3 | C5:1.5 G4:0.5 E4 | G4:1.5 F4:0.5 D4 | C4:3',
    chords: 'C:3 | C:3 | C:3 | C:3 | G:3 | G:3 | C:3 | C:3 | F:3 | F:3 | C:3 | C:3 | F:3 | F:3 | C:3 | C:3 | G:3 | G:3 | C:3 | C:3 | C:3 | G:3 | C:3',
  },
  {
    id: 'deck-the-halls',
    title: 'Deck the Halls',
    composer: 'Traditional (Welsh)',
    year: '1794',
    theme: 'holiday',
    genres: ['holiday'],
    key: { tonic: 7, mode: 'major' },
    timeSig: FOUR,
    bpm: 112,
    melody:
      'D5:1.5 C5:0.5 B4 A4 | G4 A4 B4 G4 | A4:0.5 B4:0.5 C5:0.5 A4:0.5 B4:1.5 A4:0.5 | G4 F#4 G4:2 | ' +
      'D5:1.5 C5:0.5 B4 A4 | G4 A4 B4 G4 | A4:0.5 B4:0.5 C5:0.5 A4:0.5 B4:1.5 A4:0.5 | G4 F#4 G4:2',
    chords: 'G:4 | G:4 | D:2 G:2 | D:2 G:2 | G:4 | G:4 | D:2 G:2 | D:2 G:2',
  },
];

export const CLASSICS_SOURCE = 'Melody and harmony typed in for Keyleaf from the public-domain tune; no modern edition was copied.';
export const CLASSICS_LICENCE = 'Composition in the public domain. Keyleaf encoding released under CC0 1.0.';

export const CLASSICS_MANIFEST: ClassicManifestEntry[] = CLASSICS.map((c) => ({
  id: c.id,
  title: c.title,
  composer: c.composer,
  year: c.year,
  theme: c.theme,
  source: CLASSICS_SOURCE,
  licence: CLASSICS_LICENCE,
  levelsFree: [1, 2],
}));

const STEP_PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** Parses a line of the classics notation into notes (beats). Throws on a bad token or a misplaced bar line. */
export function parseLine(src: string, ts: TimeSig): { start: number; dur: number; pitch: number | null }[] {
  const bar = barBeats(ts);
  const out: { start: number; dur: number; pitch: number | null; tie: boolean }[] = [];
  let pos = 0;
  for (const tok of src.trim().split(/\s+/)) {
    if (tok === '|') {
      if (Math.abs(pos / bar - Math.round(pos / bar)) > 1e-6) throw new Error(`Bar line at beat ${pos} is not on a bar (${src.slice(0, 40)}…)`);
      continue;
    }
    const m = /^(r|[A-G][#b]?-?\d)(?::(\d+(?:\.\d+)?))?(~)?$/.exec(tok);
    if (!m) throw new Error(`Bad token "${tok}"`);
    const dur = m[2] ? Number(m[2]) : 1;
    let pitch: number | null = null;
    if (m[1] !== 'r') {
      const pm = /^([A-G])([#b]?)(-?\d)$/.exec(m[1]!)!;
      pitch = (Number(pm[3]) + 1) * 12 + STEP_PC[pm[1]!]! + (pm[2] === '#' ? 1 : pm[2] === 'b' ? -1 : 0);
    }
    const prev = out[out.length - 1];
    if (prev && prev.tie && prev.pitch === pitch) {
      prev.dur += dur;
      prev.tie = !!m[3];
    } else out.push({ start: pos, dur, pitch, tie: !!m[3] });
    pos += dur;
  }
  return out.map(({ start, dur, pitch }) => ({ start, dur, pitch }));
}

export function parseChords(src: string, ts: TimeSig): ChordSlot[] {
  const bar = barBeats(ts);
  const out: ChordSlot[] = [];
  let pos = 0;
  for (const tok of src.trim().split(/\s+/)) {
    if (tok === '|') {
      if (Math.abs(pos / bar - Math.round(pos / bar)) > 1e-6) throw new Error(`Chord bar line at beat ${pos} is not on a bar`);
      continue;
    }
    const [sym, d] = tok.split(':');
    const dur = d ? Number(d) : bar;
    const parsed = sym === 'N' ? null : parseChordSymbol(sym!);
    if (sym !== 'N' && !parsed) throw new Error(`Bad chord "${tok}"`);
    const last = out[out.length - 1];
    if (last && parsed && last.root === parsed.root && last.quality === parsed.quality) last.dur += dur;
    else out.push({ start: pos, dur, root: parsed?.root ?? null, quality: parsed?.quality ?? null });
    pos += dur;
  }
  return out;
}

/** Oom-pah accompaniment from chords (root on the first beat, chord tones after) for Level 4. */
function generatedAccomp(chords: ChordSlot[]): { start: number; dur: number; pitch: number }[] {
  const out: { start: number; dur: number; pitch: number }[] = [];
  for (const c of chords) {
    if (c.root === null || c.quality === null) continue;
    const root = 43 + ((c.root - 43 + 120) % 12); // G2..F#3
    const third = root + (c.quality === 'min' || c.quality === 'm7' || c.quality === 'dim' ? 3 : 4);
    const fifth = root + (c.quality === 'dim' ? 6 : 7);
    for (let b = 0; b < c.dur - 1e-6; b += 1) {
      const start = c.start + b;
      if (b % 2 === 0) out.push({ start, dur: 1, pitch: root });
      else {
        out.push({ start, dur: 1, pitch: third });
        out.push({ start, dur: 1, pitch: fifth });
      }
    }
  }
  return out;
}

export function classicById(id: string): ClassicPiece | undefined {
  return CLASSICS.find((c) => c.id === id);
}

/** Song model of a bundled classic (exact notes, confidence 1). */
export function classicModel(piece: ClassicPiece): SongModel {
  const melodyNotes = parseLine(piece.melody, piece.timeSig).filter((n): n is { start: number; dur: number; pitch: number } => n.pitch !== null);
  const chords = parseChords(piece.chords, piece.timeSig);
  const accomp = piece.accomp
    ? parseLine(piece.accomp, piece.timeSig).filter((n): n is { start: number; dur: number; pitch: number } => n.pitch !== null)
    : generatedAccomp(chords);
  const melody = melodyNotes.map((n, i) => ({ id: `cm${i}`, start: n.start, dur: n.dur, pitch: n.pitch, vel: 0.8 }));
  const notes = [...melody, ...accomp.map((n, i) => ({ id: `ca${i}`, start: n.start, dur: n.dur, pitch: n.pitch, vel: 0.6 }))];
  return buildModel({ source: 'classic', notes, melody, timeSig: piece.timeSig, bpm: piece.bpm, key: piece.key, chords });
}
