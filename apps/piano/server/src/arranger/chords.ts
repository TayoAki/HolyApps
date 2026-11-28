// GENERATED COPY of packages/arranger/src. Edit there and run `node scripts/sync-arranger.mjs`.
import { CHORD_INTERVALS, inKey, pc } from './theory.js';
import type { ChordQuality, ChordSlot, KeySig, TimeSig } from './types.js';

type BeatNote = { start: number; dur: number; pitch: number; vel: number };

export const QUALITIES: ChordQuality[] = ['maj', 'min', '7', 'maj7', 'm7', 'sus4', 'dim'];
const QUALITY_BIAS: Record<ChordQuality, number> = { maj: 1, min: 1, '7': 0.97, maj7: 0.955, m7: 0.965, sus4: 0.9, dim: 0.9 };

/** Length of one chord slot in beats: half a bar in 4/4 and 2/4, a whole bar otherwise. */
export function chordSlotBeats(ts: TimeSig): number {
  const bar = barBeats(ts);
  return bar % 2 === 0 && bar >= 4 ? bar / 2 : bar;
}

/** Bar length in quarter-note beats. */
export function barBeats(ts: TimeSig): number {
  return (ts.beats * 4) / ts.beatType;
}

const DIATONIC: Record<'major' | 'minor', [number, ChordQuality[]][]> = {
  major: [[0, ['maj', 'maj7']], [2, ['min', 'm7']], [4, ['min', 'm7']], [5, ['maj', 'maj7']], [7, ['maj', '7', 'sus4']], [9, ['min', 'm7']], [11, ['dim']]],
  minor: [[0, ['min', 'm7']], [2, ['dim']], [3, ['maj', 'maj7']], [5, ['min', 'm7']], [7, ['min', 'maj', '7']], [8, ['maj', 'maj7']], [10, ['maj', '7']]],
};

function isDiatonic(root: number, q: ChordQuality, key: KeySig): boolean {
  const d = pc(root - key.tonic);
  return DIATONIC[key.mode].some(([deg, qs]) => deg === d && qs.includes(q));
}

type Template = { root: number; quality: ChordQuality; vec: number[] };
const TEMPLATES: Template[] = [];
for (let root = 0; root < 12; root++) {
  for (const quality of QUALITIES) {
    const vec = new Array<number>(12).fill(0);
    CHORD_INTERVALS[quality].forEach((iv, i) => {
      vec[pc(root + iv)] = i === 0 ? 1.15 : 1;
    });
    const norm = Math.sqrt(vec.reduce((s, x) => s + x * x, 0));
    TEMPLATES.push({ root, quality, vec: vec.map((x) => x / norm) });
  }
}

/** Duration- and loudness-weighted pitch-class vector of one slot, with extra weight on the bass note. */
export function slotChroma(notes: BeatNote[], start: number, len: number): { chroma: number[]; bass: number | null; energy: number } {
  const chroma = new Array<number>(12).fill(0);
  let lowest: number | null = null;
  let energy = 0;
  for (const n of notes) {
    const ov = Math.min(n.start + n.dur, start + len) - Math.max(n.start, start);
    if (ov <= 0) continue;
    const w = ov * n.vel;
    chroma[pc(n.pitch)]! += w;
    energy += w;
    if (ov >= len * 0.2 && (lowest === null || n.pitch < lowest)) lowest = n.pitch;
  }
  if (lowest !== null) chroma[pc(lowest)]! += energy * 0.35;
  return { chroma, bass: lowest === null ? null : pc(lowest), energy };
}

function chordScore(chroma: number[], bass: number | null, t: Template, key: KeySig): number {
  const norm = Math.sqrt(chroma.reduce((s, x) => s + x * x, 0));
  if (!norm) return 0;
  let dot = 0;
  for (let i = 0; i < 12; i++) dot += (chroma[i]! / norm) * t.vec[i]!;
  let s = dot * QUALITY_BIAS[t.quality];
  if (isDiatonic(t.root, t.quality, key)) s += 0.04;
  if (bass !== null && bass === t.root) s += 0.05;
  return s;
}

/**
 * Chords per half bar: template matching (major, minor, 7, maj7, m7, sus4, dim) smoothed with
 * Viterbi and a change penalty. Consecutive equal slots are merged.
 */
export function detectChords(notes: BeatNote[], measures: number, ts: TimeSig, key: KeySig, opts: { changePenalty?: number } = {}): ChordSlot[] {
  const len = chordSlotBeats(ts);
  const total = measures * barBeats(ts);
  const nSlots = Math.max(1, Math.ceil(total / len));
  const changePenalty = opts.changePenalty ?? 0.12;
  const N = TEMPLATES.length; // index N = no chord
  const emissions: number[][] = [];
  for (let k = 0; k < nSlots; k++) {
    const { chroma, bass, energy } = slotChroma(notes, k * len, len);
    const row = TEMPLATES.map((t) => (energy > 0 ? chordScore(chroma, bass, t, key) : 0));
    row.push(energy > 0 ? 0.05 : 0.1);
    emissions.push(row);
  }
  // Viterbi
  let prev = emissions[0]!.slice();
  const back: Int32Array[] = [];
  for (let k = 1; k < nSlots; k++) {
    let bestPrev = 0;
    for (let s = 1; s <= N; s++) if (prev[s]! > prev[bestPrev]!) bestPrev = s;
    const cur = new Array<number>(N + 1);
    const bp = new Int32Array(N + 1);
    for (let s = 0; s <= N; s++) {
      const stay = prev[s]!;
      const change = prev[bestPrev]! - changePenalty;
      if (stay >= change) {
        cur[s] = stay + emissions[k]![s]!;
        bp[s] = s;
      } else {
        cur[s] = change + emissions[k]![s]!;
        bp[s] = bestPrev;
      }
    }
    back.push(bp);
    prev = cur;
  }
  let s = 0;
  for (let i = 1; i <= N; i++) if (prev[i]! > prev[s]!) s = i;
  const path = new Array<number>(nSlots);
  path[nSlots - 1] = s;
  for (let k = nSlots - 1; k > 0; k--) {
    s = back[k - 1]![s]!;
    path[k - 1] = s;
  }
  const slots: ChordSlot[] = [];
  for (let k = 0; k < nSlots; k++) {
    const idx = path[k]!;
    const t = idx < N ? TEMPLATES[idx]! : null;
    const root = t ? t.root : null;
    const quality = t ? t.quality : null;
    const last = slots[slots.length - 1];
    if (last && last.root === root && last.quality === quality) last.dur += len;
    else slots.push({ start: k * len, dur: len, root, quality });
  }
  const end = slots[slots.length - 1];
  if (end && end.start + end.dur > total) end.dur = total - end.start;
  return slots;
}

/** Mean template fit of the chosen chords (0..1), part of the confidence score. */
export function chordFit(notes: BeatNote[], slots: ChordSlot[], key: KeySig): number {
  let sum = 0;
  let w = 0;
  for (const sl of slots) {
    if (sl.root === null || sl.quality === null) continue;
    const { chroma, bass, energy } = slotChroma(notes, sl.start, sl.dur);
    if (!energy) continue;
    const t = TEMPLATES.find((x) => x.root === sl.root && x.quality === sl.quality)!;
    sum += Math.min(1, chordScore(chroma, bass, t, key)) * sl.dur;
    w += sl.dur;
  }
  return w ? sum / w : 0;
}

/** Simple harmony from a melody alone (I, IV, V, vi), for songs where no chords can be found. */
export function harmonyFromMelody(melody: BeatNote[], measures: number, ts: TimeSig, key: KeySig): ChordSlot[] {
  const bar = barBeats(ts);
  const degrees: [number, ChordQuality][] =
    key.mode === 'major' ? [[0, 'maj'], [5, 'maj'], [7, 'maj'], [9, 'min']] : [[0, 'min'], [5, 'min'], [7, 'maj'], [3, 'maj']];
  const slots: ChordSlot[] = [];
  for (let m = 0; m < measures; m++) {
    const { chroma, energy } = slotChroma(melody, m * bar, bar);
    let best: [number, ChordQuality] = degrees[0]!;
    let bestS = -Infinity;
    for (const [deg, q] of degrees) {
      const root = pc(key.tonic + deg);
      let s = 0;
      for (const iv of CHORD_INTERVALS[q]) s += chroma[pc(root + iv)]!;
      s -= deg === 0 ? -0.01 : 0; // ties go to the tonic
      if (s > bestS) {
        bestS = s;
        best = [deg, q];
      }
    }
    const root = pc(key.tonic + best[0]);
    const quality: ChordQuality = energy > 0 ? best[1] : key.mode === 'major' ? 'maj' : 'min';
    const r = energy > 0 ? root : key.tonic;
    const last = slots[slots.length - 1];
    if (last && last.root === r && last.quality === quality) last.dur += bar;
    else slots.push({ start: m * bar, dur: bar, root: r, quality });
  }
  return slots;
}

export { inKey };
