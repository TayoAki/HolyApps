// GENERATED COPY of packages/arranger/src. Edit there and run `node scripts/sync-arranger.mjs`.
import { q } from './analyze.js';
import { barBeats, chordSlotBeats } from './chords.js';
import { CHORD_INTERVALS, chordSymbol, inKey, keyFifths, pc, spell, STEPS, triadOf } from './theory.js';
import type { ChordSlot, ChordSymbol, KeySig, Level, LevelOptions, LevelScore, QNote, ScoreEvent, SongModel } from './types.js';

export const LEVEL_INFO: Record<Level, { name: string; caption: string }> = {
  1: { name: 'First notes', caption: 'Melody only, right hand, easy key, note names' },
  2: { name: 'Easy', caption: 'Adds one left-hand note per bar' },
  3: { name: 'Both hands', caption: 'Original key, melody with left-hand chords' },
  4: { name: 'Full', caption: 'Closest to the recording' },
};

const round4 = (x: number) => Math.round(x * 10000) / 10000;

/** Level 1 range: C4 to G5. */
export const L1_LOW = 60;
export const L1_HIGH = 79;

const EASY_KEYS: Record<'major' | 'minor', number[]> = { major: [0, 7, 5, 2], minor: [9, 4, 2] };

/**
 * Transposition (semitones) to the easiest key that fits C4-G5: C, G, F or D major; A, E or D
 * minor. Weighs notes outside the range, sharps or flats in the signature, and the distance moved.
 */
export function easiestTransposition(melody: { pitch: number }[], key: KeySig): number {
  if (!melody.length) return 0;
  let best = 0;
  let bestCost = Infinity;
  for (const tonic of EASY_KEYS[key.mode]) {
    const base = pc(tonic - key.tonic);
    for (const t of [base - 24, base - 12, base, base + 12]) {
      let out = 0;
      for (const n of melody) {
        const p = n.pitch + t;
        if (p < L1_LOW) out += L1_LOW - p;
        if (p > L1_HIGH) out += p - L1_HIGH;
      }
      const fifths = Math.abs(keyFifths({ tonic, mode: key.mode }));
      const cost = out / melody.length * 4 + fifths * 0.6 + Math.abs(t) * 0.05 + (base === 0 ? -0.4 : 0);
      if (cost < bestCost - 1e-9) {
        bestCost = cost;
        best = t;
      }
    }
  }
  return best;
}

/** Octave shift (only) that best fits a range, for "keep original key". */
function octaveFit(melody: { pitch: number }[], lo: number, hi: number): number {
  let best = 0;
  let bestOut = Infinity;
  for (const t of [-24, -12, 0, 12, 24]) {
    let out = 0;
    for (const n of melody) out += Math.max(0, lo - (n.pitch + t)) + Math.max(0, n.pitch + t - hi);
    if (out < bestOut || (out === bestOut && Math.abs(t) < Math.abs(best))) {
      bestOut = out;
      best = t;
    }
  }
  return best;
}

function foldInto(p: number, lo: number, hi: number): number {
  while (p < lo) p += 12;
  while (p > hi) p -= 12;
  return p;
}

/** Diatonic index (letter steps from C-1) of a pitch spelled in a key. */
function diatonicIndex(pitch: number, key: KeySig): number {
  const s = spell(pitch, key);
  return (s.octave + 1) * 7 + STEPS.indexOf(s.step);
}

/**
 * Five-finger positions: a line is split into stretches that fit under five fingers (five
 * letter names); within each, the thumb sits on the lowest note (right hand) or the little
 * finger does (left hand).
 */
export function fingerLine(pitches: number[], key: KeySig, hand: 'right' | 'left' = 'right'): number[] {
  const d = pitches.map((p) => diatonicIndex(p, key));
  const fingers = new Array<number>(pitches.length).fill(1);
  let i = 0;
  while (i < d.length) {
    let lo = d[i]!;
    let hi = d[i]!;
    let j = i + 1;
    while (j < d.length && Math.max(hi, d[j]!) - Math.min(lo, d[j]!) <= 4) {
      lo = Math.min(lo, d[j]!);
      hi = Math.max(hi, d[j]!);
      j++;
    }
    for (let k = i; k < j; k++) fingers[k] = hand === 'right' ? d[k]! - lo + 1 : 5 - (d[k]! - lo);
    i = j;
  }
  return fingers.map((f) => Math.max(1, Math.min(5, f)));
}

/** Chord in effect at a beat. */
export function chordAt(chords: ChordSlot[], beat: number): ChordSlot | null {
  for (const c of chords) if (beat >= c.start - 1e-6 && beat < c.start + c.dur - 1e-6) return c;
  return null;
}

/** Chord spans cut at bar lines and slot boundaries (half bars in 4/4). */
function chordSpans(model: SongModel): { start: number; dur: number; chord: ChordSlot | null }[] {
  const bar = barBeats(model.timeSig);
  const slot = chordSlotBeats(model.timeSig);
  const total = model.measures * bar;
  const out: { start: number; dur: number; chord: ChordSlot | null }[] = [];
  for (let s = 0; s < total - 1e-6; s += slot) out.push({ start: s, dur: Math.min(slot, total - s), chord: chordAt(model.chords, s) });
  return out;
}

type Line = { start: number; dur: number; pitch: number; src: string; vel: number };

/** Melody on an 8th grid. Level 1 also cuts notes at bar lines and at the next beat after an off-beat start. */
function melodyOnEighths(melody: QNote[], bar: number, total: number, strict: boolean): Line[] {
  const byStart = new Map<number, Line>();
  for (const n of melody) {
    if (n.dur < 0.25 - 1e-6) continue;
    const start = q(n.start, 0.5);
    const end = Math.max(start + 0.5, q(n.start + n.dur, 0.5));
    const prev = byStart.get(start);
    if (prev && prev.vel >= n.vel) continue;
    byStart.set(start, { start, dur: end - start, pitch: n.pitch, src: n.id, vel: n.vel });
  }
  const notes = [...byStart.values()].sort((a, b) => a.start - b.start).filter((n) => n.start < total - 1e-6);
  return notes.map((n, i) => {
    let end = n.start + n.dur;
    const next = notes[i + 1];
    if (next) end = Math.min(end, next.start);
    end = Math.min(end, total);
    if (strict) {
      end = Math.min(end, (Math.floor(n.start / bar + 1e-9) + 1) * bar);
      if (n.start % 1 !== 0 && end > Math.ceil(n.start)) end = Math.ceil(n.start);
    }
    return { ...n, dur: round4(Math.max(0.5, end - n.start)) };
  });
}

function rootIn(root: number, lo: number, hi: number): number {
  let p = lo + pc(root - lo);
  while (p > hi) p -= 12;
  return p;
}

function symbols(model: SongModel, t: number, key: KeySig, triads: boolean): ChordSymbol[] {
  const out: ChordSymbol[] = [];
  let last = '';
  for (const c of model.chords) {
    if (c.root === null || c.quality === null) {
      last = '';
      continue;
    }
    const quality = triads ? triadOf(c.quality) : c.quality;
    const root = pc(c.root + t);
    const symbol = chordSymbol(root, quality, key);
    if (symbol !== last) out.push({ start: c.start, symbol, root, quality });
    last = symbol;
  }
  return out;
}

/** Splits full notes into hands (Viterbi over split points), at most 5 notes per hand within a 9th. */
export function splitHands(full: QNote[], melodyIds: Set<string>): { rh: QNote[][]; lh: QNote[][] } {
  const clusters = new Map<number, QNote[]>();
  for (const n of full) {
    const c = clusters.get(n.start) ?? [];
    c.push(n);
    clusters.set(n.start, c);
  }
  const starts = [...clusters.keys()].sort((a, b) => a - b);
  const groups = starts.map((s) => clusters.get(s)!.sort((a, b) => a.pitch - b.pitch));
  const centroid = (ns: QNote[]) => (ns.length ? ns.reduce((s, n) => s + n.pitch, 0) / ns.length : null);
  type Cell = { cost: number; prev: number; rc: number | null; lc: number | null };
  const table: Cell[][] = [];
  groups.forEach((g, k) => {
    const melIdx = g.findIndex((n) => melodyIds.has(n.id));
    const row: Cell[] = [];
    for (let s = 0; s <= g.length; s++) {
      const lh = g.slice(0, s);
      const rh = g.slice(s);
      let cost = 0;
      if (melIdx >= 0 && s > melIdx) cost += 50;
      for (const hand of [lh, rh]) {
        if (hand.length > 1) {
          const span = hand[hand.length - 1]!.pitch - hand[0]!.pitch;
          if (span > 14) cost += (span - 14) * 0.8;
        }
        if (hand.length > 5) cost += (hand.length - 5) * 2;
      }
      for (const n of rh) if (n.pitch < 55) cost += 0.4;
      for (const n of lh) if (n.pitch > 64) cost += 0.4;
      const rc = centroid(rh);
      const lc = centroid(lh);
      if (k === 0) {
        row.push({ cost, prev: -1, rc, lc });
        continue;
      }
      let best = Infinity;
      let bestJ = 0;
      let bestRc: number | null = rc;
      let bestLc: number | null = lc;
      table[k - 1]!.forEach((p, j) => {
        let c = p.cost + cost;
        if (rc !== null && p.rc !== null) c += Math.abs(rc - p.rc) * 0.04;
        if (lc !== null && p.lc !== null) c += Math.abs(lc - p.lc) * 0.04;
        if (c < best) {
          best = c;
          bestJ = j;
          bestRc = rc ?? p.rc;
          bestLc = lc ?? p.lc;
        }
      });
      row.push({ cost: best, prev: bestJ, rc: bestRc, lc: bestLc });
    }
    table.push(row);
  });
  const rh: QNote[][] = [];
  const lh: QNote[][] = [];
  if (!groups.length) return { rh, lh };
  const last = table[table.length - 1]!;
  let s = 0;
  last.forEach((c, i) => {
    if (c.cost < last[s]!.cost) s = i;
  });
  const choice = new Array<number>(groups.length);
  for (let k = groups.length - 1; k >= 0; k--) {
    choice[k] = s;
    s = table[k]![s]!.prev;
  }
  groups.forEach((g, k) => {
    const sp = choice[k]!;
    let r = g.slice(sp);
    let l = g.slice(0, sp);
    if (r.length) {
      const top = r[r.length - 1]!.pitch;
      r = r.filter((n) => top - n.pitch <= 14);
      if (r.length > 5) {
        const keep = new Set([r[r.length - 1]!, ...r.slice(0, -1).sort((a, b) => b.vel - a.vel).slice(0, 4)]);
        r = r.filter((n) => keep.has(n));
      }
    }
    if (l.length) {
      const bottom = l[0]!.pitch;
      l = l.filter((n) => n.pitch - bottom <= 14);
      if (l.length > 5) {
        const keep = new Set([l[0]!, ...l.slice(1).sort((a, b) => b.vel - a.vel).slice(0, 4)]);
        l = l.filter((n) => keep.has(n));
      }
    }
    if (r.length) rh.push(r);
    if (l.length) lh.push(l);
  });
  return { rh, lh };
}

/** One voice per hand: each onset becomes a chord lasting until the hand's next onset. */
function homophonic(groups: QNote[][], total: number, t: number): ScoreEvent[] {
  return groups.map((g, i) => {
    const start = g[0]!.start;
    const next = groups[i + 1]?.[0]?.start ?? total;
    const maxDur = Math.max(...g.map((n) => n.dur));
    const dur = round4(Math.max(0.25, Math.min(maxDur, next - start, total - start)));
    const uniq = [...new Map(g.map((n) => [n.pitch + t, n])).values()].sort((a, b) => a.pitch - b.pitch);
    return { start, dur, pitches: uniq.map((n) => n.pitch + t), srcIds: uniq.map((n) => n.id) };
  });
}

export function difficultyOf(score: Pick<LevelScore, 'rh' | 'lh' | 'measures' | 'timeSig' | 'bpm' | 'key'>): number {
  const seconds = (score.measures * barBeats(score.timeSig) * 60) / (score.bpm || 100);
  const onsets = score.rh.length + score.lh.length;
  const nps = onsets / Math.max(1, seconds);
  let span = 0;
  let notes = 0;
  let acc = 0;
  for (const e of [...score.rh, ...score.lh]) {
    if (e.pitches.length > 1) span = Math.max(span, e.pitches[e.pitches.length - 1]! - e.pitches[0]!);
    for (const p of e.pitches) {
      notes++;
      if (!inKey(p, score.key)) acc++;
    }
  }
  const chordy = notes / Math.max(1, onsets);
  const d = 1 + nps * 1.3 + Math.max(0, span - 7) * 0.12 + (acc / Math.max(1, notes)) * 5 + (score.lh.length ? 0.8 : 0) + (chordy - 1) * 0.9 + Math.abs(keyFifths(score.key)) * 0.15;
  return Math.round(Math.max(1, Math.min(10, d)) * 10) / 10;
}

/** Builds one of the four level scores from a song model (SONG-03). */
export function buildLevel(source: SongModel, level: Level, opts: LevelOptions = {}): LevelScore {
  // Levels 1-2 write fast 16th-note music in an 8/x meter at double note values (3/8 becomes 3/4),
  // so the 8th grid keeps the tune. Bar count, and how it sounds, stay the same.
  const short = source.melody.filter((n) => n.dur <= 0.25 + 1e-6).length;
  const beatScale = level <= 2 && source.timeSig.beatType >= 8 && short > source.melody.length * 0.35 ? 2 : 1;
  const model = beatScale === 1 ? source : augment(source, beatScale);
  const bar = barBeats(model.timeSig);
  const total = model.measures * bar;
  const easy = level <= 2;
  const noteNames = opts.noteNames ?? (easy ? 'letters' : 'off');
  const fingering = opts.fingering ?? easy;
  const chordSymbols = opts.chordSymbols ?? (level === 2 || level === 3);

  let t: number;
  if (opts.transpose !== undefined) t = opts.transpose;
  else if (easy && !opts.keepOriginalKey) t = easiestTransposition(model.melody, model.key);
  else if (easy) t = octaveFit(model.melody, L1_LOW, L1_HIGH);
  else t = 0;
  const key: KeySig = { tonic: pc(model.key.tonic + t), mode: model.key.mode };

  let rh: ScoreEvent[] = [];
  let lh: ScoreEvent[] = [];

  if (level <= 3) {
    const line = melodyOnEighths(model.melody, bar, total, level === 1 || level === 2);
    rh = line.map((n) => ({
      start: n.start,
      dur: n.dur,
      pitches: [easy ? foldInto(n.pitch + t, L1_LOW, L1_HIGH) : n.pitch + t],
      srcIds: [n.src],
    }));
  }

  if (level === 2) {
    const spans = chordSpans(model);
    for (let m = 0; m < model.measures; m++) {
      const inBar = spans.filter((s) => s.start >= m * bar - 1e-6 && s.start < (m + 1) * bar - 1e-6);
      const roots = inBar.map((s) => (s.chord?.root ?? null));
      if (roots.every((r) => r === null)) continue;
      if (roots.every((r) => r === roots[0])) {
        const r = rootIn(roots[0]! + t, 48, 59);
        lh.push({ start: m * bar, dur: round4(Math.min(bar, total - m * bar)), pitches: [r], srcIds: [`chord:${inBar[0]!.chord!.start}`] });
      } else {
        for (const s of inBar) {
          if (s.chord?.root == null) continue;
          lh.push({ start: s.start, dur: round4(s.dur), pitches: [rootIn(s.chord.root + t, 48, 59)], srcIds: [`chord:${s.chord.start}`] });
        }
      }
    }
  }

  if (level === 3) {
    const slow = model.bpm < 80;
    for (const s of chordSpans(model)) {
      const c = s.chord;
      if (!c || c.root === null || c.quality === null) continue;
      const r = rootIn(c.root + t, 43, 55);
      const tri = CHORD_INTERVALS[triadOf(c.quality)];
      const src = `chord:${c.start}`;
      if (slow) {
        const pattern = [r, r + 7, r + 12, r + 7];
        for (let k = 0; k * 0.5 < s.dur - 1e-6; k++) {
          lh.push({ start: round4(s.start + k * 0.5), dur: 0.5, pitches: [pattern[k % 4]!], srcIds: [src] });
        }
      } else {
        const melodyHere = rh.filter((e) => e.start < s.start + s.dur && e.start + e.dur > s.start).map((e) => e.pitches[0]!);
        const lowestMel = melodyHere.length ? Math.min(...melodyHere) : 127;
        let pitches = tri.map((iv) => r + iv);
        if (pitches[pitches.length - 1]! >= lowestMel - 1) pitches = r - 12 >= 36 ? [r - 12, r - 5] : [r, r + 7];
        lh.push({ start: s.start, dur: round4(s.dur), pitches, srcIds: pitches.map(() => src) });
      }
    }
  }

  if (level === 4) {
    const melodyIds = new Set(model.melody.map((m) => m.src).filter((x): x is string => !!x));
    const hands = splitHands(model.full, melodyIds);
    rh = homophonic(hands.rh, total, t);
    lh = homophonic(hands.lh, total, t);
  }

  if (fingering) {
    const singles = rh.filter((e) => e.pitches.length === 1);
    const f = fingerLine(singles.map((e) => e.pitches[0]!), key, 'right');
    singles.forEach((e, i) => (e.fingers = [f[i]!]));
  }

  const chords = chordSymbols ? symbols(model, t, key, easy) : [];
  const base = { rh, lh, measures: model.measures, timeSig: model.timeSig, bpm: model.bpm, key };
  return {
    level,
    timeSig: model.timeSig,
    bpm: model.bpm,
    measures: model.measures,
    key,
    transpose: t,
    beatScale,
    rh,
    lh,
    chords,
    noteNames,
    fingering,
    chordSymbols,
    difficulty: difficultyOf(base),
    simpleLeftHand: model.simpleHarmony && (level === 2 || level === 3),
  };
}

/** Doubles note values (and the tempo number) without changing the sound or the bar count. */
function augment(model: SongModel, k: number): SongModel {
  const sc = <T extends { start: number; dur: number }>(n: T): T => ({ ...n, start: n.start * k, dur: n.dur * k });
  return {
    ...model,
    timeSig: { beats: model.timeSig.beats, beatType: model.timeSig.beatType / k },
    bpm: model.bpm * k,
    melody: model.melody.map(sc),
    full: model.full.map(sc),
    chords: model.chords.map(sc),
  };
}

/** All four levels at once. */
export function buildLevels(model: SongModel, opts: LevelOptions = {}): LevelScore[] {
  return ([1, 2, 3, 4] as Level[]).map((l) => buildLevel(model, l, opts));
}
