// GENERATED COPY of packages/arranger/src. Edit there and run `node scripts/sync-arranger.mjs`.
import * as TonejsMidi from '@tonejs/midi';
import type { Midi as MidiFile } from '@tonejs/midi';
import { ArrangeError, buildModel } from './analyze.js';
import { barBeats } from './chords.js';
import { extractMelody } from './melody.js';
import { parseKeyName } from './musicxml-read.js';
import type { KeySig, LevelScore, SongModel, TimeSig } from './types.js';

// @tonejs/midi ships CommonJS (Node ESM, Metro) and ESM (Vite); this finds the class in either.
const Midi: typeof MidiFile =
  (TonejsMidi as unknown as { Midi?: typeof MidiFile }).Midi ?? (TonejsMidi as unknown as { default: { Midi: typeof MidiFile } }).default.Midi;

/** MIDI file of a level: tempo, time signature, right and left hand tracks. */
export function toMidi(score: LevelScore, meta: { title?: string } = {}): Uint8Array {
  const midi = new Midi();
  midi.header.setTempo(score.bpm);
  midi.header.timeSignatures.push({ ticks: 0, timeSignature: [score.timeSig.beats, score.timeSig.beatType] });
  midi.header.name = meta.title ?? 'Keyleaf';
  const spb = 60 / score.bpm;
  const tracks: [string, LevelScore['rh']][] = [
    ['Right hand', score.rh],
    ['Left hand', score.lh],
  ];
  for (const [name, events] of tracks) {
    const tr = midi.addTrack();
    tr.name = name;
    tr.instrument.number = 0;
    for (const e of events) {
      for (const p of e.pitches) tr.addNote({ midi: p, time: e.start * spb, duration: e.dur * spb, velocity: name === 'Right hand' ? 0.75 : 0.6 });
    }
  }
  return midi.toArray();
}

export type MidiTrackInfo = {
  index: number;
  name: string;
  instrument: string;
  isDrum: boolean;
  noteCount: number;
  minPitch: number;
  maxPitch: number;
  medianPitch: number;
  /** Average notes sounding together at an onset. */
  polyphony: number;
};

export type ParsedMidi = { midi: MidiFile; tracks: MidiTrackInfo[]; bpm: number; timeSig: TimeSig; durationSec: number; key?: KeySig; title?: string };

/** Reads a MIDI file. Throws ArrangeError('bad_file') when it can't be parsed or has no notes. */
export function readMidi(bytes: Uint8Array | ArrayBuffer): ParsedMidi {
  let midi: MidiFile;
  try {
    midi = new Midi(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes));
  } catch {
    throw new ArrangeError('bad_file', "We couldn't read this file.");
  }
  const tracks: MidiTrackInfo[] = midi.tracks.map((t, index) => {
    const pitches = t.notes.map((n) => n.midi).sort((a, b) => a - b);
    const onsets = new Set(t.notes.map((n) => n.ticks)).size;
    return {
      index,
      name: t.name || `Track ${index + 1}`,
      instrument: t.instrument.percussion ? 'Drums' : (t.instrument.name || 'piano').replace(/^\w/, (c) => c.toUpperCase()),
      isDrum: t.instrument.percussion || t.channel === 9,
      noteCount: t.notes.length,
      minPitch: pitches[0] ?? 0,
      maxPitch: pitches[pitches.length - 1] ?? 0,
      medianPitch: pitches[Math.floor(pitches.length / 2)] ?? 0,
      polyphony: onsets ? t.notes.length / onsets : 0,
    };
  });
  if (!tracks.some((t) => !t.isDrum && t.noteCount > 0)) throw new ArrangeError('bad_file', "We couldn't find any notes in this file.");
  const ts = midi.header.timeSignatures[0]?.timeSignature;
  const ks = midi.header.keySignatures[0];
  return {
    midi,
    tracks,
    bpm: midi.header.tempos[0]?.bpm ?? 120,
    timeSig: ts ? { beats: ts[0]!, beatType: ts[1]! } : { beats: 4, beatType: 4 },
    durationSec: midi.duration,
    ...(ks ? { key: parseKeyName(ks.key, ks.scale) } : {}),
    ...(midi.header.name ? { title: midi.header.name } : {}),
  };
}

/** Pre-selects the melody track: the busiest non-drum track in the treble range (ADD-04). */
export function suggestMelodyTrack(p: ParsedMidi): number {
  const candidates = p.tracks.filter((t) => !t.isDrum && t.noteCount > 0);
  const treble = candidates.filter((t) => t.medianPitch >= 60);
  const pool = treble.length ? treble : candidates;
  return [...pool].sort((a, b) => b.noteCount - a.noteCount)[0]!.index;
}

/** Song model straight from a MIDI file: beats come from ticks, so no beat tracking is needed. */
export function modelFromMidi(p: ParsedMidi, opts: { melodyTrack?: number; tracks?: number[] } = {}): SongModel {
  const ppq = p.midi.header.ppq;
  const use = new Set(opts.tracks ?? p.tracks.filter((t) => !t.isDrum).map((t) => t.index));
  const melodyTrack = opts.melodyTrack ?? suggestMelodyTrack(p);
  use.add(melodyTrack);
  const notes: { id: string; start: number; dur: number; pitch: number; vel: number }[] = [];
  const melodySrc: typeof notes = [];
  p.midi.tracks.forEach((t, ti) => {
    if (!use.has(ti) || p.tracks[ti]!.isDrum) return;
    t.notes.forEach((n, ni) => {
      const note = { id: `t${ti}n${ni}`, start: n.ticks / ppq, dur: Math.max(1 / 16, n.durationTicks / ppq), pitch: n.midi, vel: n.velocity };
      notes.push(note);
      if (ti === melodyTrack) melodySrc.push(note);
    });
  });
  if (!notes.length) throw new ArrangeError('bad_file', "We couldn't find any notes in this file.");
  const info = p.tracks[melodyTrack]!;
  // A chordal melody track (a piano part) needs real melody extraction; a single line uses its top notes.
  const melody =
    info.polyphony > 1.3
      ? extractMelody(melodySrc).map((m) => ({ id: m.src, start: m.start, dur: m.dur, pitch: m.pitch, vel: m.vel }))
      : skyline(melodySrc);
  const ts = p.timeSig;
  const totalBeats = Math.ceil(Math.max(...notes.map((n) => n.start + n.dur)) / barBeats(ts)) * barBeats(ts);
  const beatTimes = Array.from({ length: totalBeats + 1 }, (_, i) => p.midi.header.ticksToSeconds(i * ppq));
  return buildModel({ source: 'midi', notes, melody, timeSig: ts, bpm: p.bpm, beatTimes, ...(p.key ? { key: p.key } : {}) });
}

/** Highest note at each onset. */
export function skyline<T extends { start: number; pitch: number }>(notes: T[]): T[] {
  const by = new Map<number, T>();
  for (const n of notes) {
    const k = Math.round(n.start * 1000) / 1000;
    const prev = by.get(k);
    if (!prev || n.pitch > prev.pitch) by.set(k, n);
  }
  return [...by.values()].sort((a, b) => a.start - b.start);
}
