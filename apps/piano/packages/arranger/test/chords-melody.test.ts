import { describe, expect, it } from 'vitest';
import { detectChords, harmonyFromMelody } from '../src/chords.js';
import { extractMelody } from '../src/melody.js';
import { odeToJoy, noteF1 } from './helpers.js';

const C = { tonic: 0, mode: 'major' as const };
const n = (start: number, dur: number, pitch: number, vel = 0.7, id = `${start}:${pitch}`) => ({ id, start, dur, pitch, vel });

describe('chords', () => {
  it('finds block chords per half bar', () => {
    const notes = [
      ...[48, 52, 55].map((p) => n(0, 2, p)), // C
      ...[53, 57, 60].map((p) => n(2, 2, p)), // F
      ...[43, 47, 50, 53].map((p) => n(4, 2, p)), // G7
      ...[45, 48, 52].map((p) => n(6, 2, p)), // Am
    ];
    const slots = detectChords(notes, 2, { beats: 4, beatType: 4 }, C);
    expect(slots.map((s) => [s.start, s.root, s.quality])).toEqual([
      [0, 0, 'maj'],
      [2, 5, 'maj'],
      [4, 7, '7'],
      [6, 9, 'min'],
    ]);
  });

  it('is not fooled by a passing note', () => {
    const notes = [...[48, 52, 55].map((p) => n(0, 4, p, 0.6)), n(0, 1, 72), n(1, 0.5, 74, 0.5), n(1.5, 0.5, 76), n(2, 2, 79)];
    const slots = detectChords(notes, 1, { beats: 4, beatType: 4 }, C);
    expect(slots).toHaveLength(1);
    expect(slots[0]).toMatchObject({ root: 0, quality: 'maj', dur: 4 });
  });

  it('follows the harmony of Ode to Joy', () => {
    const ref = odeToJoy().map((x, i) => ({ ...x, id: `r${i}` }));
    const slots = detectChords(ref, 16, { beats: 4, beatType: 4 }, C);
    const at = (b: number) => slots.find((s) => b >= s.start && b < s.start + s.dur)!;
    expect(at(0).root).toBe(0); // C
    expect(at(4).root).toBe(7); // G
    expect(at(30).root).toBe(0); // last half bar of line 2: C
  });

  it('derives I-IV-V from a melody alone', () => {
    const melody = [n(0, 1, 60), n(1, 1, 64), n(2, 1, 67), n(3, 1, 64), n(4, 1, 65), n(5, 1, 69), n(6, 2, 72), n(8, 1, 71), n(9, 1, 74), n(10, 2, 67)];
    const slots = harmonyFromMelody(melody, 3, { beats: 4, beatType: 4 }, C);
    expect(slots.map((s) => s.root)).toEqual([0, 5, 7]);
  });
});

describe('melody', () => {
  it('takes the top line over an accompaniment', () => {
    const ref = odeToJoy().map((x, i) => ({ ...x, id: `r${i}` }));
    const mel = extractMelody(ref);
    const truth = ref.filter((x) => x.hand === 'rh');
    const s = noteF1(truth, mel, 0.05);
    expect(s.f1).toBeGreaterThan(0.97);
    // Monophonic: no overlaps.
    for (let i = 1; i < mel.length; i++) expect(mel[i]!.start).toBeGreaterThanOrEqual(mel[i - 1]!.start + mel[i - 1]!.dur - 1e-9);
  });

  it('ignores octave ghosts of the melody', () => {
    const notes = [n(0, 1, 72, 0.8), n(0, 1, 84, 0.35), n(1, 1, 74, 0.8), n(1, 1, 86, 0.35), n(2, 1, 76, 0.8), n(2, 1, 88, 0.3)];
    expect(extractMelody(notes).map((m) => m.pitch)).toEqual([72, 74, 76]);
  });

  it('avoids wild leaps to stray loud notes', () => {
    const notes = [n(0, 1, 72), n(1, 1, 74), n(2, 1, 76), n(2, 0.2, 95, 0.75), n(3, 1, 77)];
    expect(extractMelody(notes).map((m) => m.pitch)).toEqual([72, 74, 76, 77]);
  });

  it('merges a re-triggered short note into the held one', () => {
    const notes = [n(0, 0.2, 72), n(0.2, 0.8, 72, 0.5), n(1, 1, 74)];
    const m = extractMelody(notes);
    expect(m.map((x) => [x.start, x.pitch])).toEqual([
      [0, 72],
      [1, 74],
    ]);
  });
});
