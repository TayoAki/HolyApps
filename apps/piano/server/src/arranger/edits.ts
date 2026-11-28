// GENERATED COPY of packages/arranger/src. Edit there and run `node scripts/sync-arranger.mjs`.
import { barBeats, chordSlotBeats, detectChords } from './chords.js';
import type { ChordSlot, Edit, QNote, SongModel } from './types.js';

const round4 = (x: number) => Math.round(x * 10000) / 10000;

function setChord(chords: ChordSlot[], start: number, len: number, root: ChordSlot['root'], quality: ChordSlot['quality']): ChordSlot[] {
  const end = start + len;
  const out: ChordSlot[] = [];
  for (const c of chords) {
    const cEnd = c.start + c.dur;
    if (cEnd <= start + 1e-6 || c.start >= end - 1e-6) {
      out.push(c);
      continue;
    }
    if (c.start < start - 1e-6) out.push({ ...c, dur: round4(start - c.start) });
    if (cEnd > end + 1e-6) out.push({ ...c, start: end, dur: round4(cEnd - end) });
  }
  out.push({ start, dur: len, root, quality });
  out.sort((a, b) => a.start - b.start);
  // Merge neighbours that are the same chord again.
  const merged: ChordSlot[] = [];
  for (const c of out) {
    const last = merged[merged.length - 1];
    if (last && last.root === c.root && last.quality === c.quality && Math.abs(last.start + last.dur - c.start) < 1e-6) last.dur = round4(last.dur + c.dur);
    else merged.push({ ...c });
  }
  return merged;
}

/**
 * Applies note fixes (SONG-05) in order. Melody fixes also change the full-transcription note
 * they came from, so every level agrees. Returns a new model; the input is not changed.
 */
export function applyEdits(model: SongModel, edits: Edit[]): SongModel {
  let melody: QNote[] = model.melody.map((n) => ({ ...n }));
  let full: QNote[] = model.full.map((n) => ({ ...n }));
  let chords = model.chords.map((c) => ({ ...c }));
  let bpm = model.bpm;
  let measures = model.measures;
  const bar = barBeats(model.timeSig);

  const linked = (id: string): QNote[] => {
    const m = melody.find((n) => n.id === id);
    const f = full.find((n) => n.id === id || (m?.src && n.id === m.src));
    const alsoMelody = f ? melody.filter((n) => n.src === f.id && n !== m) : [];
    return [m, f, ...alsoMelody].filter((x): x is QNote => !!x);
  };

  for (const e of edits) {
    switch (e.op) {
      case 'pitch':
        for (const n of linked(e.noteId)) n.pitch = Math.max(21, Math.min(108, n.pitch + e.delta));
        break;
      case 'duration':
        for (const n of linked(e.noteId)) n.dur = round4(Math.max(0.25, n.dur + e.delta));
        break;
      case 'delete': {
        const ids = new Set(linked(e.noteId).map((n) => n.id));
        melody = melody.filter((n) => !ids.has(n.id));
        full = full.filter((n) => !ids.has(n.id));
        break;
      }
      case 'add': {
        const fid = `fx_${e.id}`;
        full.push({ id: fid, start: e.start, dur: e.dur, pitch: e.pitch, vel: 0.7 });
        melody = melody.filter((n) => Math.abs(n.start - e.start) > 1e-6);
        melody.push({ id: e.id, start: e.start, dur: e.dur, pitch: e.pitch, vel: 0.7, src: fid });
        break;
      }
      case 'chord': {
        const len = chordSlotBeats(model.timeSig);
        const start = Math.floor(e.start / len + 1e-9) * len;
        chords = setChord(chords, start, len, e.root, e.quality);
        break;
      }
      case 'shift': {
        const move = (n: QNote) => ({ ...n, start: round4(n.start + e.beats) });
        melody = melody.map(move).filter((n) => n.start >= 0);
        full = full.map(move).filter((n) => n.start >= 0);
        const end = Math.max(0, ...full.map((n) => n.start + n.dur), ...melody.map((n) => n.start + n.dur));
        measures = Math.max(1, Math.ceil((end - 1e-6) / bar));
        // Bar lines moved, so chords are found again on the new half bars.
        chords = detectChords(full, measures, model.timeSig, model.key);
        break;
      }
      case 'tempo':
        bpm = Math.max(30, Math.min(260, e.bpm));
        break;
    }
  }
  melody.sort((a, b) => a.start - b.start);
  // Keep the melody a single line: a lengthened note stops at the next one.
  melody = melody.map((n, i) => {
    const next = melody[i + 1];
    return next && n.start + n.dur > next.start ? { ...n, dur: round4(Math.max(0.25, next.start - n.start)) } : n;
  });
  full.sort((a, b) => a.start - b.start || a.pitch - b.pitch);
  const end = Math.max(0, ...full.map((n) => n.start + n.dur), ...melody.map((n) => n.start + n.dur));
  measures = Math.max(measures, Math.ceil((end - 1e-6) / bar));
  return { ...model, melody, full, chords, bpm, measures };
}
