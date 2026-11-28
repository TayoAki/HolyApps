// GENERATED COPY of packages/arranger/src. Edit there and run `node scripts/sync-arranger.mjs`.
import { estimateBeatGrid, secondsToBeat, type BeatOptions } from './beat.js';
import { barBeats, chordFit, detectChords, harmonyFromMelody } from './chords.js';
import { detectKey } from './key.js';
import { extractMelody } from './melody.js';
import type { ChordSlot, KeySig, NoteEvent, QNote, SongModel, SourceKind, TimeSig } from './types.js';

export class ArrangeError extends Error {
  constructor(
    readonly code: 'no_music' | 'too_noisy' | 'bad_file',
    message: string,
  ) {
    super(message);
    this.name = 'ArrangeError';
  }
}

export type CleanOptions = { ampFloor?: number; minDurSec?: number; minPitch?: number; maxPitch?: number };

/** Drops events under 50 ms, below an amplitude floor or outside the piano range. */
export function cleanEvents(events: NoteEvent[], opts: CleanOptions = {}): NoteEvent[] {
  const floor = opts.ampFloor ?? 0.1;
  const minDur = opts.minDurSec ?? 0.05;
  const lo = opts.minPitch ?? 21;
  const hi = opts.maxPitch ?? 108;
  return events
    .filter((e) => Number.isFinite(e.t0) && Number.isFinite(e.t1) && e.t1 - e.t0 >= minDur && e.amp >= floor && e.pitch >= lo && e.pitch <= hi)
    .map((e) => ({ t0: e.t0, t1: e.t1, pitch: Math.round(e.pitch), amp: Math.min(1, e.amp) }))
    .sort((a, b) => a.t0 - b.t0 || a.pitch - b.pitch);
}

export const q = (x: number, grid: number) => Math.round(x / grid) * grid;
const round4 = (x: number) => Math.round(x * 10000) / 10000;

type BeatNote = { id: string; start: number; dur: number; pitch: number; vel: number };

/** Snaps notes to a grid (16ths by default), dropping duplicates of the same pitch at the same onset. */
export function quantizeNotes<T extends BeatNote>(notes: T[], grid = 0.25): T[] {
  const seen = new Map<string, T>();
  for (const n of notes) {
    const start = Math.max(0, q(n.start, grid));
    const end = Math.max(start + grid, q(n.start + n.dur, grid));
    const k = `${start}:${n.pitch}`;
    const prev = seen.get(k);
    if (prev && prev.vel >= n.vel) continue;
    seen.set(k, { ...n, start: round4(start), dur: round4(end - start) });
  }
  return [...seen.values()].sort((a, b) => a.start - b.start || a.pitch - b.pitch);
}

/** Makes a melody monophonic after quantisation: one note per onset, each ending by the next. */
export function monophonic<T extends { start: number; dur: number; vel: number }>(notes: T[]): T[] {
  const byStart = new Map<number, T>();
  for (const n of notes) {
    const p = byStart.get(n.start);
    if (!p || n.vel > p.vel) byStart.set(n.start, n);
  }
  const s = [...byStart.values()].sort((a, b) => a.start - b.start);
  return s.map((n, i) => {
    const next = s[i + 1];
    return next && n.start + n.dur > next.start ? { ...n, dur: round4(next.start - n.start) } : n;
  });
}

export type BuildInput = {
  source: SourceKind;
  /** Every note (beats). */
  notes: BeatNote[];
  /** Melody notes if known (MIDI melody track, MusicXML top voice, classics). */
  melody?: BeatNote[];
  timeSig: TimeSig;
  bpm: number;
  beatTimes?: number[];
  key?: KeySig;
  chords?: ChordSlot[];
  /** Beat-grid stability from audio analysis (1 for exact files). */
  stability?: number;
  events?: NoteEvent[];
  meanAmp?: number;
};

/** Song model from notes already on a beat grid: key, melody, chords, quantisation and confidence. */
export function buildModel(input: BuildInput): SongModel {
  const ts = input.timeSig;
  const bar = barBeats(ts);
  const full = quantizeNotes(input.notes, 0.25).map((n, i) => ({ ...n, id: n.id || `f${i}` }));
  if (!full.length) throw new ArrangeError('no_music', "We couldn't hear any notes in this clip.");
  // Key from every note plus the melody again (it carries the tune), ending note as a hint.
  const melodyGuess = input.melody ?? extractMelody(full).map((m) => ({ ...m, id: m.src }));
  const lastMel = melodyGuess.length ? [...melodyGuess].sort((a, b) => a.start - b.start)[melodyGuess.length - 1] : undefined;
  const key = input.key ?? detectKey([...full, ...melodyGuess], lastMel ? { finalPitch: lastMel.pitch } : {});
  const fullById = new Map(full.map((n) => [n.id, n]));
  const rawMelody = melodyGuess.map((n) => ({ start: n.start, dur: n.dur, pitch: n.pitch, vel: n.vel, src: n.id }));
  const melody: QNote[] = monophonic(quantizeNotes(rawMelody.map((m) => ({ ...m, id: m.src })), 0.25)).map((m, i) => ({
    id: `m${i}`,
    start: m.start,
    dur: m.dur,
    pitch: m.pitch,
    vel: m.vel,
    ...(fullById.has(m.id) ? { src: m.id } : {}),
  }));
  // The song ends with the bar of its last onset; ringing tails don't add empty bars.
  const lastOnset = Math.max(...full.map((n) => n.start), ...melody.map((n) => n.start));
  const measures = Math.max(1, Math.floor(lastOnset / bar + 1e-9) + 1);
  const total = measures * bar;
  for (const n of full) n.dur = Math.max(0.25, Math.min(n.dur, total - n.start));
  for (const n of melody) n.dur = Math.max(0.25, Math.min(n.dur, total - n.start));
  let chords = input.chords ?? detectChords(full, measures, ts, key);
  let simpleHarmony = false;
  if (!chords.some((c) => c.root !== null)) {
    chords = harmonyFromMelody(melody, measures, ts, key);
    simpleHarmony = true;
  }
  const stability = input.stability ?? 1;
  const fit = chordFit(full, chords, key);
  const ampScore = input.meanAmp === undefined ? 1 : Math.min(1, input.meanAmp / 0.45);
  const confidence = input.source === 'audio' || input.source === 'recording' ? round4(Math.max(0, Math.min(1, ampScore * (0.4 + 0.6 * stability) * (0.55 + 0.45 * fit)))) : 1;
  const beatTimes = input.beatTimes ?? Array.from({ length: measures * bar + 1 }, (_, i) => round4((i * 60) / input.bpm));
  return {
    version: 1,
    source: input.source,
    timeSig: ts,
    bpm: Math.round(input.bpm * 10) / 10,
    beatTimes: beatTimes.map(round4),
    measures,
    key: { tonic: key.tonic, mode: key.mode },
    melody,
    chords,
    full: full.map((n) => ({ id: n.id, start: n.start, dur: n.dur, pitch: n.pitch, vel: Math.round(n.vel * 1000) / 1000 })),
    confidence,
    simpleHarmony,
    ...(input.events ? { events: input.events.map((e) => ({ t0: round4(e.t0), t1: round4(e.t1), pitch: e.pitch, amp: Math.round(e.amp * 1000) / 1000 })) } : {}),
  };
}

/**
 * Basic Pitch often reports overtones (an octave or a twelfth up) as quieter notes.
 * Those that start with a louder note below are turned down, not removed (real doublings exist).
 */
export function suppressHarmonics(events: NoteEvent[]): void {
  const sorted = events;
  for (let i = 0; i < sorted.length; i++) {
    const e = sorted[i]!;
    for (let j = i - 1; j >= 0 && e.t0 - sorted[j]!.t0 < 0.06; j--) check(e, sorted[j]!);
    for (let j = i + 1; j < sorted.length && sorted[j]!.t0 - e.t0 < 0.06; j++) check(e, sorted[j]!);
  }
  function check(e: NoteEvent, f: NoteEvent) {
    const d = e.pitch - f.pitch;
    if ((d === 12 || d === 19) && f.amp >= e.amp && f.t1 >= e.t1 - 0.05) e.amp *= 0.5;
  }
}

export type AnalyzeOptions = BeatOptions & CleanOptions & { source?: SourceKind };

/** Song model from audio note events (Basic Pitch): clean, beat grid, then buildModel. */
export function analyzeEvents(events: NoteEvent[], opts: AnalyzeOptions = {}): SongModel {
  const cleaned = cleanEvents(events, opts);
  if (cleaned.length < 6) throw new ArrangeError('no_music', "We couldn't hear music in this clip.");
  const span = cleaned[cleaned.length - 1]!.t1 - cleaned[0]!.t0;
  // Hundreds of notes a second means noise, not music.
  if (span > 0 && cleaned.length / span > 40) throw new ArrangeError('too_noisy', 'Too noisy to read the notes.');
  suppressHarmonics(cleaned);
  const grid = estimateBeatGrid(cleaned, opts);
  const notes = cleaned.map((e, i) => {
    const start = secondsToBeat(e.t0, grid.beatTimes);
    return { id: `f${i}`, start, dur: Math.max(0.05, secondsToBeat(e.t1, grid.beatTimes) - start), pitch: e.pitch, vel: e.amp };
  });
  const meanAmp = cleaned.reduce((s, e) => s + e.amp, 0) / cleaned.length;
  return buildModel({
    source: opts.source ?? 'audio',
    notes: notes.filter((n) => n.start > -0.5).map((n) => ({ ...n, start: Math.max(0, n.start) })),
    timeSig: grid.timeSig,
    bpm: grid.bpm,
    beatTimes: grid.beatTimes,
    stability: grid.stability,
    events: cleaned,
    meanAmp,
  });
}

/** Re-fits the beat on the device (SONG-05 "The beat is off"), keeping the raw events. */
export function refitBeat(model: SongModel, opts: BeatOptions): SongModel {
  if (!model.events?.length) {
    if (opts.bpm) return { ...model, bpm: opts.bpm };
    return model;
  }
  return analyzeEvents(model.events, { ...opts, source: model.source, ampFloor: 0, minDurSec: 0 });
}
