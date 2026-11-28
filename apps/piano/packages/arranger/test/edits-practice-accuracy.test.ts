import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { analyzeEvents, ArrangeError, buildModel, refitBeat } from '../src/analyze.js';
import { CLASSICS_MANIFEST, CLASSICS, classicById, classicModel, parseLine } from '../src/classics.js';
import { applyEdits } from '../src/edits.js';
import { buildLevel } from '../src/levels.js';
import { firstLine, practiceSteps, stepTime } from '../src/practice.js';
import type { NoteEvent, SongModel } from '../src/types.js';
import { corrupt, noteF1, odeToJoy, toEvents } from './helpers.js';

function odeModel(): SongModel {
  const ref = odeToJoy().map((n, i) => ({ id: `r${i}`, ...n }));
  return buildModel({ source: 'midi', notes: ref, melody: ref.filter((n) => n.hand === 'rh'), timeSig: { beats: 4, beatType: 4 }, bpm: 120 });
}
const melodyRef = () => odeToJoy().filter((n) => n.hand === 'rh');

describe('note fixes (SONG-05)', () => {
  const model = odeModel();
  const first = model.melody[0]!;
  it('a pitch fix on the melody changes every level', () => {
    const fixed = applyEdits(model, [{ op: 'pitch', noteId: first.id, delta: 1 }]);
    expect(fixed.melody[0]!.pitch).toBe(first.pitch + 1);
    expect(fixed.full.find((n) => n.id === first.src)!.pitch).toBe(first.pitch + 1);
    const l4 = buildLevel(fixed, 4);
    expect(l4.rh[0]!.pitches).toContain(first.pitch + 1);
    expect(model.melody[0]!.pitch).toBe(first.pitch); // input untouched
  });
  it('deletes and adds notes', () => {
    const del = applyEdits(model, [{ op: 'delete', noteId: first.id }]);
    expect(del.melody[0]!.start).toBe(1);
    expect(del.full.some((n) => n.id === first.src)).toBe(false);
    const add = applyEdits(del, [{ op: 'add', id: 'u1', start: 0, dur: 1, pitch: 72 }]);
    expect(add.melody[0]).toMatchObject({ id: 'u1', start: 0, pitch: 72 });
    expect(buildLevel(add, 1).rh[0]!.srcIds).toEqual(['u1']);
  });
  it('lengthening a note stops it at the next one', () => {
    const long = applyEdits(model, [{ op: 'duration', noteId: first.id, delta: 3 }]);
    expect(long.melody[0]!.dur).toBe(1);
  });
  it('a chord fix changes the Level 2 left hand', () => {
    const fixed = applyEdits(model, [{ op: 'chord', start: 0, root: 9, quality: 'min' }]);
    const l2 = buildLevel(fixed, 2);
    expect(l2.chords[0]!.symbol).toBe('Am');
    expect(l2.lh[0]!.pitches[0]! % 12).toBe(9);
  });
  it('shifting by half a beat moves notes and re-finds chords', () => {
    const shifted = applyEdits(model, [{ op: 'shift', beats: 0.5 }]);
    expect(shifted.melody[0]!.start).toBe(0.5);
    expect(shifted.chords.length).toBeGreaterThan(0);
  });
  it('changes the tempo for playback only', () => {
    expect(applyEdits(model, [{ op: 'tempo', bpm: 80 }]).bpm).toBe(80);
  });
});

describe('practice steps', () => {
  const model = odeModel();
  it('lists right-hand steps at Level 1 with the melody marked', () => {
    const l1 = buildLevel(model, 1);
    const steps = practiceSteps(l1, 'right');
    expect(steps).toHaveLength(l1.rh.length);
    expect(steps[0]).toMatchObject({ index: 0, measure: 1, beat: 0, hands: ['right'] });
    expect(steps[0]!.melody).toBe(steps[0]!.pitches[0]);
  });
  it('merges both hands at the same onset', () => {
    const l3 = buildLevel(model, 3);
    const steps = practiceSteps(l3, 'both');
    expect(steps[0]!.hands).toContain('left');
    expect(steps[0]!.hands).toContain('right');
    expect(steps[0]!.melody).toBe(Math.max(...steps[0]!.pitches));
    expect(practiceSteps(l3, 'left').every((s) => s.melody === null)).toBe(true);
  });
  it('limits steps to a passage and times them', () => {
    const l1 = buildLevel(model, 1);
    const line = firstLine(l1);
    expect(line).toEqual({ from: 1, to: 4 });
    const steps = practiceSteps(l1, 'right', line);
    expect(steps.every((s) => s.measure >= 1 && s.measure <= 4)).toBe(true);
    expect(stepTime(steps[4]!, steps[0]!, 120, 50)).toBeCloseTo(4, 6);
  });
});

describe('analysis errors', () => {
  it('rejects silence and noise', () => {
    expect(() => analyzeEvents([])).toThrow(ArrangeError);
    const noise: NoteEvent[] = Array.from({ length: 800 }, (_, i) => ({ t0: i * 0.01, t1: i * 0.01 + 0.08, pitch: 40 + (i % 50), amp: 0.5 }));
    try {
      analyzeEvents(noise);
      throw new Error('expected an error');
    } catch (e) {
      expect((e as ArrangeError).code).toBe('too_noisy');
    }
  });
});

describe('melody accuracy on messy transcriptions', () => {
  it('Level 1 melody F1 >= 0.8 with harmonics, dropped and spurious notes', () => {
    const ev = corrupt(toEvents(odeToJoy(), 116, { jitterMs: 12 }), 5, { harmonics: 0.3, drop: 0.03, spurious: 1.5 });
    const model = analyzeEvents(ev);
    expect(model.timeSig.beats).toBe(4);
    const s = noteF1(melodyRef(), model.melody, 0.26);
    expect(s.f1).toBeGreaterThanOrEqual(0.8);
    const l1 = buildLevel(model, 1);
    const l1Melody = l1.rh.map((e) => ({ start: e.start, pitch: e.pitches[0]! - l1.transpose }));
    expect(noteF1(melodyRef(), l1Melody, 0.26, true).f1).toBeGreaterThanOrEqual(0.8);
    expect(model.confidence).toBeGreaterThan(0.3);
  });
});

/** Real Basic Pitch output (tfjs-node, 2026-11-28) on our synthesised 30 s clips of Ode to Joy at 128 BPM. */
describe('Basic Pitch fixtures', () => {
  const load = (f: string) => JSON.parse(readFileSync(new URL(`./fixtures/${f}.basic-pitch.json`, import.meta.url), 'utf8')) as NoteEvent[];
  for (const [name, minF1] of [
    ['ode-piano', 0.9],
    ['ode-band', 0.85],
  ] as const) {
    it(`${name}: tempo, meter, key and melody`, () => {
      const model = analyzeEvents(load(name));
      expect(Math.abs(model.bpm - 128)).toBeLessThan(2);
      expect(model.timeSig.beats).toBe(4);
      expect(model.key).toEqual({ tonic: 0, mode: 'major' });
      expect(model.measures).toBeGreaterThanOrEqual(16);
      const s = noteF1(melodyRef(), model.melody, 0.13);
      expect(s.f1).toBeGreaterThanOrEqual(minF1);
      const l1 = buildLevel(model, 1);
      const l1Melody = l1.rh.map((e) => ({ start: e.start, pitch: e.pitches[0]! - l1.transpose }));
      expect(noteF1(melodyRef(), l1Melody, 0.26, true).f1).toBeGreaterThanOrEqual(minF1);
      const firstChord = model.chords[0]!;
      expect(firstChord.root).toBe(0);
    });
  }
  it('re-fits the beat from kept events', () => {
    const model = analyzeEvents(load('ode-piano'));
    const refit = refitBeat(model, { bpm: 64 });
    expect(refit.bpm).toBeCloseTo(64, 0);
    expect(refit.measures).toBeLessThan(model.measures);
  });
});

describe('classics', () => {
  it('has a licence and source for every piece', () => {
    expect(CLASSICS_MANIFEST).toHaveLength(CLASSICS.length);
    for (const m of CLASSICS_MANIFEST) {
      expect(m.licence).toMatch(/public domain/i);
      expect(m.source.length).toBeGreaterThan(10);
      expect(m.levelsFree).toEqual([1, 2]);
    }
  });
  it('checks bar lines in the notation', () => {
    expect(() => parseLine('C4 C4 C4 | C4', { beats: 4, beatType: 4 })).toThrow(/Bar line/);
    expect(parseLine('C4:3~ | C4:3 D4', { beats: 3, beatType: 4 })).toEqual([
      { start: 0, dur: 6, pitch: 60 },
      { start: 6, dur: 1, pitch: 62 },
    ]);
  });
  it('arranges Minuet in G in 3/4 and G major', () => {
    const m = classicModel(classicById('minuet-in-g')!);
    expect(m.timeSig).toEqual({ beats: 3, beatType: 4 });
    expect(m.key).toEqual({ tonic: 7, mode: 'major' });
    expect(m.measures).toBe(16);
    expect(m.confidence).toBe(1);
  });
});
