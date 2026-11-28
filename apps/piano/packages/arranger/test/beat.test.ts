import { describe, expect, it } from 'vitest';
import { beatToSeconds, estimateBeatGrid, estimateTempo, onsetEnvelope, secondsToBeat } from '../src/beat.js';
import { odeToJoy, toEvents } from './helpers.js';

describe('beat grid', () => {
  it('finds a steady 128 BPM, 4/4, with bar 1 on the first note', () => {
    const ev = toEvents(odeToJoy(), 128, { offsetSec: 0.31 });
    const g = estimateBeatGrid(ev);
    expect(g.bpm).toBeGreaterThan(126);
    expect(g.bpm).toBeLessThan(130);
    expect(g.timeSig).toEqual({ beats: 4, beatType: 4 });
    expect(Math.abs(g.beatTimes[0]! - 0.31)).toBeLessThan(0.03);
    // Every bar line is within 30 ms of where it should be.
    for (let b = 0; b < 64; b += 4) expect(Math.abs(g.beatTimes[b]! - (0.31 + (b * 60) / 128))).toBeLessThan(0.03);
    expect(g.stability).toBeGreaterThan(0.8);
  });

  it('copes with human timing (+-15 ms)', () => {
    const ev = toEvents(odeToJoy(), 100, { jitterMs: 15, seed: 11 });
    const g = estimateBeatGrid(ev);
    expect(Math.abs(g.bpm - 100)).toBeLessThan(2);
    expect(g.timeSig.beats).toBe(4);
    expect(Math.abs(g.beatTimes[0]!)).toBeLessThan(0.04);
  });

  it('prefers the beat over half or double time in the usual range', () => {
    const env = onsetEnvelope(toEvents(odeToJoy(), 90));
    const t = estimateTempo(env);
    expect(Math.abs(t.bpm - 90)).toBeLessThan(2);
  });

  it('detects 3/4 from a waltz accompaniment', () => {
    const notes: { start: number; dur: number; pitch: number; vel: number }[] = [];
    const roots = [48, 53, 55, 48, 45, 50, 55, 48];
    for (let bar = 0; bar < 16; bar++) {
      const r = roots[bar % roots.length]!;
      notes.push({ start: bar * 3, dur: 2.8, pitch: r - 12, vel: 0.8 });
      notes.push({ start: bar * 3 + 1, dur: 0.9, pitch: r + 4, vel: 0.35 }, { start: bar * 3 + 1, dur: 0.9, pitch: r + 7, vel: 0.35 });
      notes.push({ start: bar * 3 + 2, dur: 0.9, pitch: r + 4, vel: 0.35 }, { start: bar * 3 + 2, dur: 0.9, pitch: r + 7, vel: 0.35 });
      notes.push({ start: bar * 3, dur: 2, pitch: r + 24, vel: 0.7 }, { start: bar * 3 + 2, dur: 1, pitch: r + 26, vel: 0.6 });
    }
    const g = estimateBeatGrid(toEvents(notes, 108));
    expect(g.timeSig.beats).toBe(3);
    expect(Math.abs(g.bpm - 108)).toBeLessThan(3);
    expect(Math.abs(g.beatTimes[0]!)).toBeLessThan(0.04);
  });

  it('puts a one-beat pickup at the end of bar 1', () => {
    const ode = odeToJoy().map((n) => ({ ...n, start: n.start + 1 }));
    const pickup = [{ start: 0, dur: 0.9, pitch: 67, vel: 0.8 }, ...ode];
    const g = estimateBeatGrid(toEvents(pickup, 120, { offsetSec: 1 }));
    // The pickup note (t = 1 s) sits on beat 4 of bar 1 (index 3), so bar 1 starts 1.5 s earlier.
    expect(Math.abs(secondsToBeat(1, g.beatTimes) - 3)).toBeLessThan(0.1);
  });

  it('uses a forced tempo and phase shift', () => {
    const ev = toEvents(odeToJoy(), 120);
    const g = estimateBeatGrid(ev, { bpm: 120, phaseShiftBeats: 0.5 });
    expect(Math.abs(g.beatTimes[0]! - 0.25)).toBeLessThan(0.03);
  });

  it('converts between seconds and beats', () => {
    const grid = [0, 0.5, 1, 1.6, 2.2];
    expect(secondsToBeat(0.75, grid)).toBeCloseTo(1.5, 6);
    expect(secondsToBeat(1.9, grid)).toBeCloseTo(3.5, 6);
    expect(secondsToBeat(2.5, grid)).toBeCloseTo(4.5, 6);
    expect(secondsToBeat(-0.25, grid)).toBeCloseTo(-0.5, 6);
    for (const b of [0, 0.3, 1.5, 2.25, 3.9]) expect(secondsToBeat(beatToSeconds(b, grid), grid)).toBeCloseTo(b, 6);
  });
});
