// GENERATED COPY of packages/arranger/src. Edit there and run `node scripts/sync-arranger.mjs`.
import { pc } from './theory.js';
import type { NoteEvent, TimeSig } from './types.js';

export type BeatGrid = {
  /** Seconds of each beat; index 0 is the first bar line (bar 1, beat 1). */
  beatTimes: number[];
  bpm: number;
  timeSig: TimeSig;
  /** 0..1: 1 means perfectly even beats that line up with the onsets. */
  stability: number;
};

export type BeatOptions = {
  fps?: number;
  minBpm?: number;
  maxBpm?: number;
  /** Centre of the tempo prior. */
  priorBpm?: number;
  /** Width of the tempo prior in octaves. */
  priorOctaves?: number;
  /** Force a tempo (from "tap along", SONG-05). */
  bpm?: number;
  /** Force a meter. */
  beatsPerBar?: number;
  /** Move the bar lines by this many beats (SONG-05 "Shift by half a beat" uses 0.5). */
  phaseShiftBeats?: number;
};

const FPS = 100;

/** Onset-strength curve built from note onsets (amplitude, length and bass weighted), Gaussian-smoothed. */
export function onsetEnvelope(events: NoteEvent[], fps = FPS): Float64Array {
  const end = events.reduce((m, e) => Math.max(m, e.t1), 0);
  const n = Math.ceil(end * fps) + fps;
  const raw = new Float64Array(n);
  for (const e of events) {
    const i = Math.round(e.t0 * fps);
    if (i < 0 || i >= n) continue;
    const len = Math.min(1, (e.t1 - e.t0) / 0.5);
    raw[i]! += e.amp * (0.6 + 0.4 * len) * (e.pitch < 55 ? 1.5 : 1);
  }
  const sigma = 1.5;
  const k: number[] = [];
  for (let d = -5; d <= 5; d++) k.push(Math.exp(-(d * d) / (2 * sigma * sigma)));
  const env = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    if (!raw[i]) continue;
    for (let d = -5; d <= 5; d++) {
      const j = i + d;
      if (j >= 0 && j < n) env[j]! += raw[i]! * k[d + 5]!;
    }
  }
  return env;
}

/** Tempo by autocorrelation of the onset curve with a log-Gaussian prior. Returns BPM and period in frames. */
export function estimateTempo(env: Float64Array, opts: BeatOptions = {}): { bpm: number; period: number; strength: number } {
  const fps = opts.fps ?? FPS;
  const minBpm = opts.minBpm ?? 60;
  const maxBpm = opts.maxBpm ?? 180;
  const prior = opts.priorBpm ?? 110;
  const width = opts.priorOctaves ?? 0.6;
  const lo = Math.floor((60 * fps) / maxBpm);
  const hi = Math.ceil((60 * fps) / minBpm);
  const n = env.length;
  const ac = new Float64Array(hi * 2 + 2);
  for (let lag = lo - 1; lag <= Math.min(hi + 1, n - 1); lag++) {
    let s = 0;
    for (let i = 0; i + lag < n; i++) s += env[i]! * env[i + lag]!;
    ac[lag] = s / Math.max(1, n - lag);
  }
  let best = lo;
  let bestScore = -Infinity;
  for (let lag = lo; lag <= hi; lag++) {
    const bpm = (60 * fps) / lag;
    const w = Math.exp(-0.5 * (Math.log2(bpm / prior) / width) ** 2);
    const score = ac[lag]! * w;
    if (score > bestScore) {
      bestScore = score;
      best = lag;
    }
  }
  // Parabolic refinement of the peak.
  const a = ac[best - 1] ?? 0;
  const b = ac[best] ?? 0;
  const c = ac[best + 1] ?? 0;
  const denom = a - 2 * b + c;
  const offset = denom !== 0 ? Math.max(-0.5, Math.min(0.5, (0.5 * (a - c)) / denom)) : 0;
  const period = best + offset;
  const energy = ac[0] || env.reduce((s, x) => s + x * x, 0) / Math.max(1, n);
  return { bpm: (60 * fps) / period, period, strength: energy > 0 ? Math.min(1, b / energy) : 0 };
}

/** Dynamic-programming beat tracker (Ellis 2007): beats land on onsets while keeping an even period. */
export function trackBeats(env: Float64Array, period: number, tightness = 20): number[] {
  const n = env.length;
  if (n === 0) return [];
  let max = 0;
  for (const v of env) max = Math.max(max, v);
  const local = Float64Array.from(env, (v) => (max > 0 ? v / max : 0));
  const score = new Float64Array(n);
  const back = new Int32Array(n).fill(-1);
  const minBack = Math.max(1, Math.round(period / 2));
  const maxBack = Math.round(period * 2);
  for (let t = 0; t < n; t++) {
    let bestPrev = -1;
    let bestVal = -Infinity;
    for (let tau = t - maxBack; tau <= t - minBack; tau++) {
      if (tau < 0) continue;
      const pen = Math.log((t - tau) / period);
      const v = score[tau]! - tightness * pen * pen;
      if (v > bestVal) {
        bestVal = v;
        bestPrev = tau;
      }
    }
    score[t] = local[t]! + (bestPrev >= 0 ? Math.max(0, bestVal) : 0);
    back[t] = bestPrev >= 0 && bestVal > 0 ? bestPrev : -1;
  }
  // Start from the best score in the last period.
  let t = n - 1;
  let bestEnd = -Infinity;
  for (let i = Math.max(0, n - Math.round(period)); i < n; i++) {
    if (score[i]! > bestEnd) {
      bestEnd = score[i]!;
      t = i;
    }
  }
  const beats: number[] = [];
  while (t >= 0) {
    beats.push(t);
    t = back[t]!;
  }
  return beats.reverse();
}

/** Seconds → fractional beat index on a beat grid, extrapolating past either end. */
export function secondsToBeat(t: number, beatTimes: number[]): number {
  const n = beatTimes.length;
  if (n === 0) return 0;
  if (n === 1) return t - beatTimes[0]!;
  if (t <= beatTimes[0]!) return (t - beatTimes[0]!) / (beatTimes[1]! - beatTimes[0]!);
  if (t >= beatTimes[n - 1]!) return n - 1 + (t - beatTimes[n - 1]!) / (beatTimes[n - 1]! - beatTimes[n - 2]!);
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (beatTimes[mid]! <= t) lo = mid;
    else hi = mid;
  }
  return lo + (t - beatTimes[lo]!) / (beatTimes[lo + 1]! - beatTimes[lo]!);
}

/** Fractional beat → seconds on a beat grid. */
export function beatToSeconds(b: number, beatTimes: number[]): number {
  const n = beatTimes.length;
  if (n === 0) return b;
  if (n === 1) return beatTimes[0]! + b;
  const i = Math.max(0, Math.min(n - 2, Math.floor(b)));
  const t0 = beatTimes[i]!;
  const t1 = beatTimes[i + 1]!;
  return t0 + (b - i) * (t1 - t0);
}

function cosine(a: number[], b: number[]): number {
  let ab = 0;
  let aa = 0;
  let bb = 0;
  for (let i = 0; i < a.length; i++) {
    ab += a[i]! * b[i]!;
    aa += a[i]! * a[i]!;
    bb += b[i]! * b[i]!;
  }
  return aa && bb ? ab / Math.sqrt(aa * bb) : 0;
}

/**
 * Meter and bar phase: compares 3/4 and 4/4 by how much accents (bass notes, long notes,
 * harmony changes) repeat at the bar period. Returns beats per bar and the index of a downbeat.
 */
export function chooseMeter(events: NoteEvent[], beats: number[]): { beatsPerBar: number; phase: number; contrast: number } {
  const nb = beats.length;
  if (nb < 6) return { beatsPerBar: 4, phase: 0, contrast: 0 };
  const period = (beats[nb - 1]! - beats[0]!) / (nb - 1);
  const tol = Math.min(0.08, period * 0.2);
  const accent = new Array<number>(nb).fill(0);
  const chroma = Array.from({ length: nb }, () => new Array<number>(12).fill(0));
  // Bass accent: onsets in the lowest voice (within a fourth of the lowest note sounding
  // nearby). Chord tones and harmonics on weak beats don't count.
  const lowest = new Array<number>(nb).fill(128);
  for (const e of events) {
    const b0 = Math.max(0, Math.floor(secondsToBeat(e.t0, beats)) - 2);
    const b1 = Math.min(nb - 1, Math.floor(secondsToBeat(e.t1 - 1e-3, beats)) + 2);
    for (let b = b0; b <= b1; b++) lowest[b] = Math.min(lowest[b]!, e.pitch);
  }
  for (const e of events) {
    const bi = Math.round(secondsToBeat(e.t0, beats));
    if (bi >= 0 && bi < nb && Math.abs(beats[bi]! - e.t0) < tol && e.pitch <= lowest[bi]! + 5) {
      accent[bi]! += e.amp * (0.5 + Math.min(2, e.t1 - e.t0) / 2);
    }
    const b0 = Math.max(0, Math.floor(secondsToBeat(e.t0, beats)));
    const b1 = Math.min(nb - 1, Math.floor(secondsToBeat(e.t1 - 1e-3, beats)));
    for (let b = b0; b <= b1; b++) chroma[b]![pc(e.pitch)]! += e.amp * (e.pitch < 55 ? 1.5 : 1);
  }
  const meanAcc = accent.reduce((s, x) => s + x, 0) / nb || 1;
  // Harmony changes are measured between two-beat windows, so a new chord on a bar line counts
  // and melody notes moving every beat do not.
  const win = (from: number, to: number) => {
    const v = new Array<number>(12).fill(0);
    for (let b = Math.max(0, from); b < Math.min(nb, to); b++) for (let p = 0; p < 12; p++) v[p]! += chroma[b]![p]!;
    return v;
  };
  const strength = accent.map((a, i) => {
    const change = i >= 2 ? 1 - cosine(win(i - 2, i), win(i, i + 2)) : 0;
    return (0.6 * a) / meanAcc + 2.5 * change;
  });
  let best = { beatsPerBar: 4, phase: 0, contrast: -Infinity };
  const results: { m: number; p: number; c: number }[] = [];
  for (const m of [4, 3]) {
    for (let p = 0; p < m; p++) {
      let on = 0;
      let onN = 0;
      let off = 0;
      let offN = 0;
      for (let i = 0; i < nb; i++) {
        if ((((i - p) % m) + m) % m === 0) {
          on += strength[i]!;
          onN++;
        } else {
          off += strength[i]!;
          offN++;
        }
      }
      results.push({ m, p, c: on / Math.max(1, onN) - off / Math.max(1, offN) });
    }
  }
  const best4 = results.filter((r) => r.m === 4).sort((a, b) => b.c - a.c)[0]!;
  const best3 = results.filter((r) => r.m === 3).sort((a, b) => b.c - a.c)[0]!;
  const pick = best3.c > best4.c * 1.25 + 0.1 ? best3 : best4;
  best = { beatsPerBar: pick.m, phase: pick.p, contrast: pick.c };
  return best;
}

/** Full beat grid for audio note events: tempo, beats, meter and the first bar line. */
export function estimateBeatGrid(events: NoteEvent[], opts: BeatOptions = {}): BeatGrid {
  const fps = opts.fps ?? FPS;
  if (events.length === 0) return { beatTimes: [0, 0.5], bpm: 120, timeSig: { beats: 4, beatType: 4 }, stability: 0 };
  const env = onsetEnvelope(events, fps);
  const tempo = opts.bpm ? { bpm: opts.bpm, period: (60 * fps) / opts.bpm } : estimateTempo(env, opts);
  const frames = trackBeats(env, tempo.period);
  let beats = frames.map((f) => f / fps);
  const periodSec = tempo.period / fps;
  const firstOnset = events.reduce((m, e) => Math.min(m, e.t0), Infinity);
  const lastEnd = events.reduce((m, e) => Math.max(m, e.t1), 0);
  if (beats.length < 2) beats = [Math.max(0, firstOnset)];
  // Drop leading beats tracked before the music starts, then extend both ends with the period.
  while (beats.length > 2 && beats[1]! < firstOnset - periodSec * 0.4) beats.shift();
  while (beats[0]! > firstOnset + periodSec * 0.4) beats.unshift(beats[0]! - periodSec);
  while (beats[beats.length - 1]! < lastEnd) beats.push(beats[beats.length - 1]! + periodSec);

  const meter = opts.beatsPerBar ? { beatsPerBar: opts.beatsPerBar, phase: 0 } : chooseMeter(events, beats);
  const m = meter.beatsPerBar;
  const firstBeat = Math.round(secondsToBeat(firstOnset, beats));
  const shift = opts.phaseShiftBeats ?? 0;
  const intShift = Math.trunc(shift);
  let d = meter.phase + intShift;
  while (d > firstBeat) d -= m;
  while (d + m <= firstBeat) d += m;
  while (d < 0) {
    beats.unshift(beats[0]! - periodSec);
    d++;
  }
  beats = beats.slice(d);
  const frac = shift - intShift;
  if (frac !== 0) beats = beats.map((b) => b + frac * periodSec);
  // Even out the grid tail so the last bar is complete.
  while ((beats.length - 1) % m !== 0) beats.push(beats[beats.length - 1]! + periodSec);

  const intervals: number[] = [];
  for (let i = 1; i < beats.length; i++) intervals.push(beats[i]! - beats[i - 1]!);
  const mean = intervals.reduce((s, x) => s + x, 0) / Math.max(1, intervals.length);
  const sd = Math.sqrt(intervals.reduce((s, x) => s + (x - mean) ** 2, 0) / Math.max(1, intervals.length));
  // How much of the onset energy sits on the 16th grid.
  let onGrid = 0;
  let total = 0;
  for (const e of events) {
    const b = secondsToBeat(e.t0, beats) * 4;
    const dev = Math.abs(b - Math.round(b)) / 4;
    total += e.amp;
    if (dev * mean < 0.045) onGrid += e.amp;
  }
  const stability = Math.max(0, Math.min(1, (1 - sd / (mean || 1)) * (total ? 0.4 + (0.6 * onGrid) / total : 0)));
  const bpm = Math.round((60 / (mean || 0.5)) * 10) / 10;
  return { beatTimes: beats, bpm, timeSig: { beats: m, beatType: 4 }, stability };
}
