/**
 * Expected-note verification for wait mode (PRAC-02), not free transcription.
 * For each expected pitch: Goertzel power at the fundamental and harmonics 2-3 (2-4 below A2,
 * where phone mics lose the fundamental), compared with the same harmonics a semitone up and
 * down. A note counts when it is above the noise floor (from the sound check) for two hops in a
 * row with a fresh energy rise (an onset). 4,096-sample Hann window, 1,024-sample hop.
 */

export const midiHz = (pitch: number, cents = 0) => 440 * 2 ** ((pitch - 69 + cents / 100) / 12);

/** Goertzel power of `freq` in buf[start..start+n), with a Hann window. */
export function goertzel(buf: Float32Array, start: number, n: number, freq: number, sampleRate: number, window?: Float32Array): number {
  const w = (2 * Math.PI * freq) / sampleRate;
  const coeff = 2 * Math.cos(w);
  let s1 = 0;
  let s2 = 0;
  for (let i = 0; i < n; i++) {
    const x = buf[start + i]! * (window ? window[i]! : 1);
    const s0 = x + coeff * s1 - s2;
    s2 = s1;
    s1 = s0;
  }
  const p = s1 * s1 + s2 * s2 - coeff * s1 * s2;
  return Math.max(0, p) / (n * n);
}

const windows = new Map<number, Float32Array>();
export function hann(n: number): Float32Array {
  let w = windows.get(n);
  if (!w) {
    w = new Float32Array(n);
    for (let i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1));
    windows.set(n, w);
  }
  return w;
}

export function rmsDb(buf: Float32Array, start = 0, n = buf.length): number {
  let s = 0;
  for (let i = start; i < start + n; i++) s += buf[i]! * buf[i]!;
  const rms = Math.sqrt(s / Math.max(1, n));
  return 20 * Math.log10(rms + 1e-9);
}

export type DetectorOptions = {
  sampleRate: number;
  windowSize?: number;
  hop?: number;
  /** Noise floor in dB of harmonic power, from the sound check. */
  noiseFloorDb?: number;
  /** Piano tuning offset in cents (from the sound check). */
  tuningCents?: number;
  /** 0.5 strict .. 2 lenient. */
  sensitivity?: number;
};

export type Detection = { pitch: number; time: number; db: number };

const harmonicsFor = (pitch: number) => (pitch < 45 ? [2, 3, 4] : [1, 2, 3]);
const WEIGHTS = [1, 0.8, 0.6];

export class ExpectedNoteDetector {
  readonly sampleRate: number;
  readonly windowSize: number;
  readonly hop: number;
  noiseFloorDb: number;
  tuningCents: number;
  sensitivity: number;
  private buf: Float32Array;
  private filled = 0;
  private sinceHop = 0;
  private samples = 0;
  private expected: number[] = [];
  /** Per pitch: recent energies (dB), hops above threshold, and whether it already fired. */
  private state = new Map<number, { hist: number[]; above: number; fired: boolean; rose: boolean; cooldown: number }>();

  constructor(opts: DetectorOptions) {
    this.sampleRate = opts.sampleRate;
    this.windowSize = opts.windowSize ?? 4096;
    this.hop = opts.hop ?? 1024;
    this.noiseFloorDb = opts.noiseFloorDb ?? -75;
    this.tuningCents = opts.tuningCents ?? 0;
    this.sensitivity = opts.sensitivity ?? 1;
    this.buf = new Float32Array(this.windowSize);
  }

  /** New expected notes (the cursor moved). Notes still sounding must re-attack to count. */
  setExpected(pitches: number[]) {
    const keep = new Map<number, { hist: number[]; above: number; fired: boolean; rose: boolean; cooldown: number }>();
    for (const p of pitches) {
      const prev = this.state.get(p);
      // Same pitch again (a repeated note): it must be struck again (a new onset) to count.
      keep.set(p, prev ? { hist: prev.hist.slice(-6), above: 0, fired: true, rose: false, cooldown: prev.cooldown } : { hist: [], above: 0, fired: false, rose: false, cooldown: 0 });
    }
    this.expected = [...pitches];
    this.state = keep;
  }

  /** Energy (dB) of a pitch's harmonics in the current window, and its contrast to the semitones beside it. */
  measure(pitch: number): { db: number; contrast: number; fundamentalShare: number } {
    const n = this.windowSize;
    const w = hann(n);
    const hs = harmonicsFor(pitch);
    const power = (p: number, cents: number) => {
      let sum = 0;
      const parts: number[] = [];
      hs.forEach((h, k) => {
        const f = h * midiHz(p, cents);
        if (f >= this.sampleRate / 2 - 200) return;
        const e = goertzel(this.buf, 0, n, f, this.sampleRate, w);
        parts.push(e);
        sum += e * WEIGHTS[k]!;
      });
      return { sum, parts };
    };
    const target = power(pitch, this.tuningCents);
    const below = power(pitch - 1, this.tuningCents).sum;
    const above = power(pitch + 1, this.tuningCents).sum;
    const maxPart = Math.max(...target.parts, 1e-20);
    return {
      db: 10 * Math.log10(target.sum + 1e-20),
      contrast: target.sum / (Math.max(below, above) + 1e-20),
      fundamentalShare: (target.parts[0] ?? 0) / maxPart,
    };
  }

  private append(x: Float32Array) {
    const n = x.length;
    const W = this.windowSize;
    if (n >= W) {
      this.buf.set(x.subarray(n - W));
      this.filled = W;
    } else if (this.filled + n <= W) {
      this.buf.set(x, this.filled);
      this.filled += n;
    } else {
      const overflow = this.filled + n - W;
      this.buf.copyWithin(0, overflow, this.filled);
      this.buf.set(x, W - n);
      this.filled = W;
    }
  }

  /** Feeds microphone samples; returns expected notes that were just heard. */
  push(chunk: Float32Array): Detection[] {
    const out: Detection[] = [];
    let i = 0;
    while (i < chunk.length) {
      const take = Math.min(chunk.length - i, this.hop - this.sinceHop);
      this.append(chunk.subarray(i, i + take));
      i += take;
      this.samples += take;
      this.sinceHop += take;
      if (this.sinceHop >= this.hop) {
        this.sinceHop = 0;
        if (this.filled >= this.windowSize) out.push(...this.analyse());
      }
    }
    return out;
  }

  private analyse(): Detection[] {
    const out: Detection[] = [];
    const t = this.samples / this.sampleRate;
    // 12 dB over the noise floor at sensitivity 1 (6 dB at 2, 18 dB at 0.5).
    const over = 12 - 6 * Math.log2(this.sensitivity);
    for (const p of this.expected) {
      const st = this.state.get(p)!;
      const m = this.measure(p);
      const minRecent = st.hist.length ? Math.min(...st.hist.slice(-6)) : -200;
      st.hist.push(m.db);
      if (st.hist.length > 12) st.hist.shift();
      const loud = m.db > this.noiseFloorDb + over;
      const distinct = m.contrast > 1.6 / Math.sqrt(this.sensitivity);
      const real = p < 45 || m.fundamentalShare > 0.12; // an octave-up note has no fundamental here
      const rising = m.db - minRecent > 6;
      if (m.db < this.noiseFloorDb + over - 6) st.fired = false; // released: may count again
      if (loud && distinct && real) {
        st.above++;
        if (rising) st.rose = true;
      } else {
        st.above = 0;
        st.rose = false;
      }
      if (st.cooldown > 0) {
        // The attack is still sliding into the window: one strike, one hit.
        st.cooldown--;
        st.hist = [m.db];
        st.above = 0;
        st.rose = false;
        continue;
      }
      if (st.above >= 2 && (!st.fired || st.rose)) {
        st.fired = true;
        st.above = 0;
        st.rose = false;
        st.hist = [m.db]; // a further hit needs a new rise from here
        st.cooldown = Math.ceil(this.windowSize / this.hop);
        out.push({ pitch: p, time: t, db: m.db });
      }
    }
    return out;
  }
}

/** Free pitch estimate for the sound check (PRAC-06): best harmonic sum over C2..C7. */
export function estimatePitch(buf: Float32Array, sampleRate: number, lo = 36, hi = 96): { pitch: number; db: number } | null {
  const n = Math.min(buf.length, 4096);
  const start = buf.length - n;
  const w = hann(n);
  let best = -1;
  let bestE = 0;
  for (let p = lo; p <= hi; p++) {
    let e = 0;
    harmonicsFor(p).forEach((h, k) => {
      const f = h * midiHz(p);
      if (f < sampleRate / 2 - 200) e += goertzel(buf, start, n, f, sampleRate, w) * WEIGHTS[k]!;
    });
    if (e > bestE) {
      bestE = e;
      best = p;
    }
  }
  if (best < 0 || bestE <= 0) return null;
  return { pitch: best, db: 10 * Math.log10(bestE + 1e-20) };
}

/** Fine tuning offset in cents around a known note (sound check "Play middle C"). */
export function tuningOffset(buf: Float32Array, sampleRate: number, pitch: number): number {
  const n = Math.min(buf.length, 8192);
  const start = buf.length - n;
  const w = hann(n);
  let best = 0;
  let bestE = -1;
  for (let c = -50; c <= 50; c += 5) {
    let e = 0;
    for (const h of [1, 2, 3]) e += goertzel(buf, start, n, h * midiHz(pitch, c), sampleRate, w);
    if (e > bestE) {
      bestE = e;
      best = c;
    }
  }
  return best;
}
