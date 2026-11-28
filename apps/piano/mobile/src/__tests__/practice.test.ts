/// <reference types="jest" />
import { buildLevel, classicById, classicModel, practiceSteps, type PracticeStep } from '@/src/arranger';
import { estimatePitch, ExpectedNoteDetector, goertzel, midiHz, rmsDb, tuningOffset } from '@/src/practice/detector';
import { sectionStars, starsFor, WaitEngine, weakestRun } from '@/src/practice/engine';
import { keyToPitch, pitchToKeyLabel } from '@/src/practice/keymap';

const SR = 44100;

/** Piano-like tone: a few decaying partials with slight inharmonicity, plus optional noise. */
function tone(pitches: number[], seconds: number, opts: { cents?: number; noise?: number; gain?: number; delay?: number } = {}): Float32Array {
  const n = Math.round(seconds * SR);
  const out = new Float32Array(n);
  let seed = 7;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
  const start = Math.round((opts.delay ?? 0) * SR);
  for (const p of pitches) {
    const f0 = midiHz(p, opts.cents ?? 0);
    for (let k = 1; k <= 6; k++) {
      const fk = k * f0 * Math.sqrt(1 + 0.0004 * k * k);
      const a = (opts.gain ?? 0.2) / k;
      for (let i = start; i < n; i++) out[i]! += a * Math.exp(-(i - start) / SR / (1.2 / k)) * Math.sin((2 * Math.PI * fk * (i - start)) / SR);
    }
  }
  if (opts.noise) for (let i = 0; i < n; i++) out[i]! += rnd() * opts.noise;
  return out;
}

function feed(d: ExpectedNoteDetector, buf: Float32Array, block = 512) {
  const hits: number[] = [];
  for (let i = 0; i < buf.length; i += block) for (const h of d.push(buf.subarray(i, i + block))) hits.push(h.pitch);
  return hits;
}

describe('Goertzel detector (expected notes only)', () => {
  it('measures power at the right frequency', () => {
    const buf = tone([69], 0.2);
    expect(goertzel(buf, 0, 4096, 440, SR)).toBeGreaterThan(goertzel(buf, 0, 4096, 466, SR) * 5);
  });

  it('hears the expected note, once', () => {
    const d = new ExpectedNoteDetector({ sampleRate: SR, noiseFloorDb: -90 });
    d.setExpected([60]);
    expect(feed(d, tone([60], 0.6))).toEqual([60]);
  });

  it('does not accept a semitone off, an octave up, or noise', () => {
    for (const [played, noise] of [
      [61, 0],
      [72, 0],
      [null, 0.05],
    ] as const) {
      const d = new ExpectedNoteDetector({ sampleRate: SR, noiseFloorDb: -60 });
      d.setExpected([60]);
      const buf = played === null ? tone([], 0.6, { noise }) : tone([played], 0.6);
      expect(feed(d, buf)).toEqual([]);
    }
  });

  it('hears a chord note by note and works over room noise', () => {
    const d = new ExpectedNoteDetector({ sampleRate: SR, noiseFloorDb: -60 });
    d.setExpected([60, 64, 67]);
    expect(feed(d, tone([60, 64, 67], 0.7, { noise: 0.003 })).sort()).toEqual([60, 64, 67]);
  });

  it('uses harmonics for low notes where the fundamental is weak', () => {
    const d = new ExpectedNoteDetector({ sampleRate: SR, noiseFloorDb: -90 });
    d.setExpected([40]);
    expect(feed(d, tone([40], 0.8))).toEqual([40]);
  });

  it('needs a new onset to count a repeated note', () => {
    const d = new ExpectedNoteDetector({ sampleRate: SR, noiseFloorDb: -90 });
    d.setExpected([64]);
    const first = tone([64], 0.5);
    expect(feed(d, first)).toEqual([64]);
    d.setExpected([64]);
    // The same note keeps ringing: no second hit…
    const ring = tone([64], 0.4, { gain: 0.02 });
    expect(feed(d, ring)).toEqual([]);
    // …until it is struck again.
    expect(feed(d, tone([64], 0.5, { gain: 0.25 }))).toEqual([64]);
  });

  it('follows a flat piano with the tuning offset', () => {
    const flat = tone([60], 0.6, { cents: -40 });
    expect(tuningOffset(flat, SR, 60)).toBeLessThanOrEqual(-30);
    const d = new ExpectedNoteDetector({ sampleRate: SR, noiseFloorDb: -90, tuningCents: -40 });
    d.setExpected([60]);
    expect(feed(d, flat)).toEqual([60]);
  });

  it('estimates the pitch for the sound check, and the level', () => {
    expect(estimatePitch(tone([60], 0.2), SR)?.pitch).toBe(60);
    expect(estimatePitch(tone([67], 0.2), SR)?.pitch).toBe(67);
    expect(rmsDb(new Float32Array(1000))).toBeLessThan(-150);
    expect(rmsDb(tone([60], 0.1))).toBeGreaterThan(-30);
  });
});

const step = (i: number, pitches: number[], measure = 1, melody: number | null = Math.max(...pitches)): PracticeStep => ({
  index: i,
  measure,
  beat: i % 4,
  at: i,
  dur: 1,
  pitches,
  hands: pitches.map(() => 'right'),
  melody,
});

describe('wait mode engine', () => {
  it('waits for each note, moves on, and finishes', () => {
    const e = new WaitEngine([step(0, [64]), step(1, [62]), step(2, [60])], { input: 'touch', now: 0 });
    expect(e.noteOn(60, 100)).toEqual([{ type: 'wrong', step: 0, pitch: 60 }]);
    expect(e.noteOn(64, 200).map((x) => x.type)).toEqual(['hit', 'step']);
    expect(e.index).toBe(1);
    e.noteOn(62, 300);
    const end = e.noteOn(60, 400);
    expect(end.map((x) => x.type)).toEqual(['hit', 'done']);
    const s = e.summary(400);
    expect(s).toMatchObject({ expected: 3, hit: 3, wrong: 1 });
    expect(s.stars).toBe(2);
  });

  it('never marks a wrong note from the microphone, and accepts a chord with the melody and half the rest', () => {
    const e = new WaitEngine([step(0, [48, 52, 55, 72]), step(1, [74])], { input: 'mic', now: 0 });
    expect(e.noteOn(61, 10)).toEqual([]);
    expect(e.required(e.current!).need).toBe(3);
    e.noteOn(48, 20);
    e.noteOn(52, 30);
    expect(e.index).toBe(0); // melody not heard yet
    expect(e.noteOn(72, 40).map((x) => x.type)).toEqual(['hit', 'step']);
  });

  it('needs every note of a chord on MIDI or the on-screen keys', () => {
    const e = new WaitEngine([step(0, [60, 64, 67])], { input: 'midi', now: 0 });
    e.noteOn(60, 1);
    e.noteOn(67, 2);
    expect(e.finished).toBe(false);
    e.noteOn(64, 3);
    expect(e.finished).toBe(true);
  });

  it('shows a hint after 4 s and "not hearing it" after 8 s; tap moves on', () => {
    const e = new WaitEngine([step(0, [60]), step(1, [62])], { input: 'mic', now: 0 });
    expect(e.hintLevel(3000)).toBe(0);
    expect(e.hintLevel(4500)).toBe(1);
    expect(e.hintLevel(8500)).toBe(2);
    expect(e.skip(9000).map((x) => x.type)).toEqual(['step']);
    const s = e.summary(9000);
    expect(s.hints).toBe(1);
    expect(s.skips).toBe(1);
    expect(s.bars[0]).toMatchObject({ measure: 1, expected: 1, hit: 0, waitsOver2s: 1 });
  });

  it('loops a passage and counts clean passes', () => {
    const e = new WaitEngine([step(0, [60]), step(1, [62])], { input: 'touch', loop: true, now: 0 });
    e.noteOn(60, 1);
    const wrap = e.noteOn(62, 2);
    expect(wrap.find((x) => x.type === 'loop')).toEqual({ type: 'loop', count: 1, clean: true });
    expect(e.index).toBe(0);
    e.noteOn(61, 3);
    e.noteOn(60, 4);
    e.noteOn(62, 5);
    expect(e.loops).toBe(2);
    expect(e.cleanPasses).toBe(1);
    expect(e.finished).toBe(false);
  });

  it('counts a streak of 8', () => {
    const steps = Array.from({ length: 9 }, (_, i) => step(i, [60 + i]));
    const e = new WaitEngine(steps, { input: 'touch', now: 0 });
    const events = steps.flatMap((s, i) => e.noteOn(s.pitches[0]!, i * 100));
    expect(events.find((x) => x.type === 'streak')).toEqual({ type: 'streak', count: 8 });
  });

  it('plays the first line of a real Level 1 score', () => {
    const l1 = buildLevel(classicModel(classicById('ode-to-joy')!), 1);
    const steps = practiceSteps(l1, 'right', { from: 1, to: 4 });
    const e = new WaitEngine(steps, { input: 'touch', now: 0 });
    steps.forEach((s, i) => e.noteOn(s.pitches[0]!, i * 500));
    expect(e.finished).toBe(true);
    expect(e.summary(steps.length * 500).stars).toBe(3);
  });
});

describe('summary helpers', () => {
  it('gives stars and finds weak bars', () => {
    expect(starsFor(1, 0)).toBe(3);
    expect(starsFor(0.85, 2)).toBe(2);
    expect(starsFor(0.4, 0)).toBe(1);
    const bars = [
      { measure: 1, expected: 4, hit: 4, waitsOver2s: 0, wrong: 0, meanLateMs: 200 },
      { measure: 2, expected: 4, hit: 4, waitsOver2s: 0, wrong: 0, meanLateMs: 200 },
      { measure: 3, expected: 4, hit: 2, waitsOver2s: 2, wrong: 0, meanLateMs: 2500 },
      { measure: 4, expected: 4, hit: 3, waitsOver2s: 1, wrong: 0, meanLateMs: 1500 },
    ];
    expect(weakestRun(bars)).toEqual({ from: 3, to: 4 });
    expect(sectionStars(bars)).toEqual({ '1-4': 2 });
  });
});

describe('computer keyboard', () => {
  it('maps the home row to a piano octave', () => {
    expect(keyToPitch('a', 0)).toBe(60);
    expect(keyToPitch('w', 0)).toBe(61);
    expect(keyToPitch('k', 0)).toBe(72);
    expect(keyToPitch('a', -1)).toBe(48);
    expect(keyToPitch('q', 0)).toBeNull();
    expect(pitchToKeyLabel(64, 0)).toBe('D');
  });
});

describe('play-through scoring', () => {
  it('grades timing and wrong keys', () => {
    const { PlayAlongScorer } = jest.requireActual('@/src/practice/engine') as typeof import('@/src/practice/engine');
    const steps = [step(0, [60]), step(1, [62]), step(2, [64]), step(3, [65])];
    const s = new PlayAlongScorer(steps, { input: 'midi', bpm: 60, tempoPct: 100 });
    expect(s.noteOn(60, 0.05).result).toBe('on_time'); // 50 ms
    expect(s.noteOn(62, 1.12).result).toBe('close'); // 120 ms
    expect(s.noteOn(70, 2).result).toBe('wrong');
    expect(s.noteOn(64, 2.5).result).toBe('wrong'); // 500 ms late
    const sum = s.summary(4);
    expect(sum).toMatchObject({ expected: 4, hit: 2, onTime: 1, close: 1, wrong: 2 });
    expect(sum.stars).toBe(1);
    const mic = new PlayAlongScorer(steps, { input: 'mic', bpm: 60, tempoPct: 100 });
    expect(mic.noteOn(70, 0).result).toBe('ignored');
  });
});
