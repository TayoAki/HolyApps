import { describe, expect, it } from 'vitest';
import { analyzeEvents, buildModel } from '../src/analyze.js';
import { barBeats } from '../src/chords.js';
import { buildLevel, buildLevels, easiestTransposition, fingerLine, L1_HIGH, L1_LOW, splitHands } from '../src/levels.js';
import { classicById, classicModel } from '../src/classics.js';
import { inKey, keyFifths, triadOf } from '../src/theory.js';
import type { LevelScore, SongModel } from '../src/types.js';
import { odeToJoy, toEvents } from './helpers.js';

function odeModel(transpose = 0): SongModel {
  const ref = odeToJoy().map((n, i) => ({ id: `r${i}`, ...n, pitch: n.pitch + transpose }));
  return buildModel({ source: 'midi', notes: ref, melody: ref.filter((n) => n.hand === 'rh'), timeSig: { beats: 4, beatType: 4 }, bpm: 128 });
}

const crossesBar = (e: { start: number; dur: number }, bar: number) => Math.floor(e.start / bar + 1e-9) !== Math.floor((e.start + e.dur - 1e-6) / bar);

describe('Level 1: First notes', () => {
  const model = odeModel(3); // E-flat major: Level 1 should move to an easy key
  const l1 = buildLevel(model, 1);
  it('is the melody only, in the right hand', () => {
    expect(l1.lh).toHaveLength(0);
    expect(l1.rh.length).toBeGreaterThan(50);
    expect(l1.rh.every((e) => e.pitches.length === 1)).toBe(true);
  });
  it('is in an easy key and fits C4 to G5', () => {
    expect([0, 7, 5, 2]).toContain(l1.key.tonic);
    expect(Math.abs(keyFifths(l1.key))).toBeLessThanOrEqual(2);
    for (const e of l1.rh) {
      expect(e.pitches[0]).toBeGreaterThanOrEqual(L1_LOW);
      expect(e.pitches[0]).toBeLessThanOrEqual(L1_HIGH);
    }
  });
  it('is on an 8th grid, with no notes across bar lines or across a beat from an off-beat', () => {
    const bar = barBeats(l1.timeSig);
    for (const e of l1.rh) {
      expect((e.start * 2) % 1).toBe(0);
      expect((e.dur * 2) % 1).toBe(0);
      expect(crossesBar(e, bar)).toBe(false);
      if (e.start % 1 !== 0) expect(e.start + e.dur).toBeLessThanOrEqual(Math.ceil(e.start) + 1e-9);
    }
  });
  it('has note names and fingering on by default', () => {
    expect(l1.noteNames).toBe('letters');
    expect(l1.fingering).toBe(true);
    for (const e of l1.rh) {
      expect(e.fingers?.[0]).toBeGreaterThanOrEqual(1);
      expect(e.fingers?.[0]).toBeLessThanOrEqual(5);
    }
  });
  it('keeps the original key when asked, and obeys an explicit transposition', () => {
    expect(buildLevel(model, 1, { keepOriginalKey: true }).key.tonic).toBe(3);
    expect(buildLevel(model, 1, { transpose: -3 }).key.tonic).toBe(0);
  });
});

describe('easiest key', () => {
  it('moves E-flat major to C or D and leaves C major alone', () => {
    const mel = [63, 65, 67, 68, 70, 72, 74, 75].map((pitch) => ({ pitch }));
    expect([0, 2]).toContain((((easiestTransposition(mel, { tonic: 3, mode: 'major' }) + 3) % 12) + 12) % 12);
    expect(easiestTransposition([60, 64, 67, 72].map((pitch) => ({ pitch })), { tonic: 0, mode: 'major' })).toBe(0);
  });
  it('moves a high melody down an octave', () => {
    expect(easiestTransposition([84, 86, 88, 91].map((pitch) => ({ pitch })), { tonic: 0, mode: 'major' })).toBe(-12);
  });
  it('sends minor keys to A, E or D minor', () => {
    const t = easiestTransposition([66, 68, 69, 71, 73, 74, 76].map((pitch) => ({ pitch })), { tonic: 6, mode: 'minor' });
    expect([9, 4, 2]).toContain((((6 + t) % 12) + 12) % 12);
  });
});

describe('Level 2: Easy', () => {
  const model = odeModel();
  const l2 = buildLevel(model, 2);
  const l1 = buildLevel(model, 1);
  it('has the same right hand as Level 1', () => {
    expect(l2.rh.map((e) => [e.start, e.pitches])).toEqual(l1.rh.map((e) => [e.start, e.pitches]));
  });
  it('adds one or two left-hand root notes per bar between C3 and C4', () => {
    const bar = barBeats(l2.timeSig);
    for (let m = 0; m < l2.measures; m++) {
      const inBar = l2.lh.filter((e) => e.start >= m * bar && e.start < (m + 1) * bar);
      expect(inBar.length).toBeGreaterThanOrEqual(1);
      expect(inBar.length).toBeLessThanOrEqual(2);
      for (const e of inBar) {
        expect(e.pitches).toHaveLength(1);
        expect(e.pitches[0]).toBeGreaterThanOrEqual(48);
        expect(e.pitches[0]).toBeLessThanOrEqual(60);
        expect([2, 4]).toContain(e.dur);
      }
    }
  });
  it('shows triad chord symbols', () => {
    expect(l2.chords.length).toBeGreaterThan(3);
    for (const c of l2.chords) expect(triadOf(c.quality)).toBe(c.quality === 'dim' ? 'dim' : c.quality);
    expect(l2.chords[0]!.symbol).toBe('C');
  });
});

describe('Level 3: Both hands', () => {
  const model = odeModel(2); // D major
  const l3 = buildLevel(model, 3);
  it('stays in the original key', () => {
    expect(l3.key.tonic).toBe(2);
    expect(l3.transpose).toBe(0);
  });
  it('plays block chords on beats 1 and 3 at this tempo', () => {
    expect(l3.lh.length).toBeGreaterThan(0);
    for (const e of l3.lh) {
      expect(e.start % 2).toBe(0);
      expect(e.pitches.length).toBeGreaterThanOrEqual(2);
      expect(e.pitches[e.pitches.length - 1]! - e.pitches[0]!).toBeLessThanOrEqual(12);
    }
  });
  it('uses broken 1-5-8 patterns for slow songs', () => {
    const slow = buildLevel({ ...model, bpm: 66 }, 3);
    const first = slow.lh.slice(0, 4).map((e) => e.pitches[0]! - slow.lh[0]!.pitches[0]!);
    expect(first).toEqual([0, 7, 12, 7]);
    expect(slow.lh.every((e) => e.dur === 0.5)).toBe(true);
  });
  it('keeps dotted rhythms on an 8th grid', () => {
    expect(l3.rh.some((e) => e.dur === 1.5)).toBe(true);
    for (const e of l3.rh) expect((e.start * 2) % 1).toBe(0);
  });
});

describe('Level 4: Full', () => {
  const model = odeModel();
  const l4 = buildLevel(model, 4);
  it('keeps the melody in the right hand and the bass in the left', () => {
    const mel = new Set(model.melody.map((m) => m.src));
    for (const e of l4.lh) for (const id of e.srcIds) expect(mel.has(id)).toBe(false);
    expect(l4.lh.some((e) => e.pitches.includes(48))).toBe(true);
  });
  it('has at most 5 notes per hand within a 9th, on a 16th grid', () => {
    for (const e of [...l4.rh, ...l4.lh]) {
      expect(e.pitches.length).toBeLessThanOrEqual(5);
      expect(e.pitches[e.pitches.length - 1]! - e.pitches[0]!).toBeLessThanOrEqual(14);
      expect((e.start * 4) % 1).toBe(0);
    }
  });
  it('splits a wide chord at one onset between the hands', () => {
    const notes = [36, 43, 48, 64, 67, 72, 76].map((p, i) => ({ id: `n${i}`, start: 0, dur: 1, pitch: p, vel: 0.6 }));
    const { rh, lh } = splitHands(notes, new Set(['n6']));
    expect(rh[0]!.map((n) => n.pitch)).toEqual([64, 67, 72, 76]);
    expect(lh[0]!.map((n) => n.pitch)).toEqual([36, 43, 48]);
  });
});

describe('all levels', () => {
  const model = odeModel();
  const levels = buildLevels(model);
  it('have the same number of bars', () => {
    expect(new Set(levels.map((l) => l.measures)).size).toBe(1);
  });
  it('get harder level by level', () => {
    const d = levels.map((l) => l.difficulty);
    expect(d[0]).toBeLessThan(d[2]!);
    expect(d[1]).toBeLessThan(d[3]!);
    expect(d[0]).toBeGreaterThanOrEqual(1);
    expect(d[3]).toBeLessThanOrEqual(10);
  });
  it('never put an event past the last bar', () => {
    for (const l of levels) {
      const end = l.measures * barBeats(l.timeSig);
      for (const e of [...l.rh, ...l.lh]) expect(e.start + e.dur).toBeLessThanOrEqual(end + 1e-9);
    }
  });
});

describe('16th-note music in 3/8 (Für Elise)', () => {
  const model = classicModel(classicById('fur-elise')!);
  it('writes Levels 1-2 in 3/4 at double values so the tune survives the 8th grid', () => {
    const l1 = buildLevel(model, 1);
    expect(l1.beatScale).toBe(2);
    expect(l1.timeSig).toEqual({ beats: 3, beatType: 4 });
    expect(l1.measures).toBe(model.measures);
    expect(l1.rh.slice(0, 8).map((e) => e.pitches[0]! - l1.transpose)).toEqual([76, 75, 76, 75, 76, 71, 74, 72]);
    expect(buildLevel(model, 3).beatScale).toBe(1);
  });
});

describe('fingering', () => {
  it('puts the thumb on the lowest note of a five-finger position', () => {
    const C = { tonic: 0, mode: 'major' as const };
    expect(fingerLine([60, 62, 64, 65, 67, 65, 64, 62, 60], C)).toEqual([1, 2, 3, 4, 5, 4, 3, 2, 1]);
    expect(fingerLine([60, 62, 64, 65, 67, 69, 71, 72], C).every((f) => f >= 1 && f <= 5)).toBe(true);
    expect(fingerLine([48, 50, 52], C, 'left')).toEqual([5, 4, 3]);
  });
});

describe('from audio events', () => {
  it('produces four playable levels from timed notes', () => {
    const m = analyzeEvents(toEvents(odeToJoy(), 112, { jitterMs: 10 }));
    expect(m.measures).toBe(16);
    expect(m.key).toEqual({ tonic: 0, mode: 'major' });
    const ls = buildLevels(m);
    const scored = (l: LevelScore) => l.rh.length + l.lh.length;
    expect(ls.map(scored).every((n) => n > 40)).toBe(true);
    for (const e of ls[0]!.rh) expect(inKey(e.pitches[0]!, ls[0]!.key)).toBe(true);
  });
});
