/**
 * Test audio: a simple additive piano-like synth (inharmonic partials with per-partial decay
 * and a hammer click) and a "band mix" (detuned-saw pad, kick, snare, hats and noise).
 * Used by tests and scripts/make-test-song.ts. Not used by the server at runtime.
 */
export type TimedNote = { time: number; duration: number; midi: number; velocity: number };

export function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function addPianoNote(buf: Float32Array, sr: number, n: TimedNote) {
  const f0 = 440 * 2 ** ((n.midi - 69) / 12);
  const B = 0.0004;
  const tau0 = 1.6 * Math.sqrt(261.6 / f0);
  const rel = 0.12;
  const n0 = Math.floor(n.time * sr);
  const len = Math.floor((n.duration + rel + 0.05) * sr);
  const partials: { w: number; a: number; tau: number; ph: number }[] = [];
  for (let k = 1; k <= 12; k++) {
    const fk = k * f0 * Math.sqrt(1 + B * k * k);
    if (fk > sr / 2 - 500) break;
    partials.push({ w: (2 * Math.PI * fk) / sr, a: (1 / k ** 1.1) * (k === 1 ? 1 : 0.7), tau: tau0 / (1 + 0.35 * (k - 1)), ph: ((k * 0.37) % 1) * 6.283 });
  }
  const r = rng(n.midi * 7919 + n0);
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const att = Math.min(1, t / 0.004);
    const off = t > n.duration ? Math.exp(-(t - n.duration) / (rel / 4)) : 1;
    let s = 0;
    for (const p of partials) s += p.a * Math.exp(-t / p.tau) * Math.sin(p.w * i + p.ph);
    if (t < 0.01) s += (r() * 2 - 1) * 0.3 * (1 - t / 0.01);
    const idx = n0 + i;
    if (idx < buf.length) buf[idx]! += s * att * off * n.velocity * 0.18;
  }
}

export function renderPiano(notes: TimedNote[], seconds: number, sr = 44100): Float32Array {
  const buf = new Float32Array(Math.ceil(seconds * sr));
  for (const n of notes) addPianoNote(buf, sr, n);
  return buf;
}

/** Adds a pad on the given chord tones, drums on every beat and background noise. */
export function bandMix(piano: Float32Array, pad: TimedNote[], beats: number, spb: number, sr = 44100): Float32Array {
  const mix = Float32Array.from(piano);
  const r = rng(42);
  let lp = 0;
  for (const n of pad) {
    const f = 440 * 2 ** ((n.midi - 69) / 12);
    for (let k = 0; k < n.duration * sr; k++) {
      const t = k / sr;
      const env = Math.min(1, t / 0.15) * Math.min(1, (n.duration - t) / 0.1);
      const saw = ((f * t) % 1) * 2 - 1 + (((f * 1.006) * t) % 1) * 2 - 1;
      lp += 0.08 * (saw - lp);
      const idx = Math.floor(n.time * sr) + k;
      if (idx < mix.length) mix[idx]! += lp * env * 0.035;
    }
  }
  for (let b = 0; b < beats; b++) {
    const st = Math.floor(b * spb * sr);
    if (b % 2 === 0) for (let k = 0; k < 0.15 * sr && st + k < mix.length; k++) { const t = k / sr; mix[st + k]! += Math.sin(2 * Math.PI * (50 + 90 * Math.exp(-t / 0.03)) * t) * Math.exp(-t / 0.06) * 0.5; }
    else for (let k = 0; k < 0.12 * sr && st + k < mix.length; k++) mix[st + k]! += (r() * 2 - 1) * Math.exp(-k / sr / 0.04) * 0.25;
    for (const h of [0, 0.5]) { const s2 = Math.floor((b + h) * spb * sr); for (let k = 0; k < 0.03 * sr && s2 + k < mix.length; k++) mix[s2 + k]! += (r() * 2 - 1) * Math.exp(-k / sr / 0.008) * 0.08; }
  }
  let rms = 0;
  for (const v of piano) rms += v * v;
  rms = Math.sqrt(rms / Math.max(1, piano.length));
  for (let i = 0; i < mix.length; i++) mix[i]! += (r() * 2 - 1) * rms * 0.06;
  return mix;
}

/** 16-bit PCM mono WAV, normalised to -1 dBFS. */
export function wavBytes(data: Float32Array, sr = 44100): Buffer {
  let peak = 0;
  for (const v of data) peak = Math.max(peak, Math.abs(v));
  const g = peak > 0 ? 0.89 / peak : 1;
  const b = Buffer.alloc(44 + data.length * 2);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + data.length * 2, 4);
  b.write('WAVE', 8);
  b.write('fmt ', 12);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(sr, 24);
  b.writeUInt32LE(sr * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(data.length * 2, 40);
  for (let i = 0; i < data.length; i++) b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(data[i]! * g * 32767))), 44 + i * 2);
  return b;
}

/** Ode to Joy (Beethoven, public domain): 16 bars, melody an octave up, bass and chord tones. */
export function odeToJoyNotes(bpm: number): { melody: TimedNote[]; accomp: TimedNote[]; pad: TimedNote[]; beats: number } {
  const P: Record<string, number> = { G4: 67, C5: 72, D5: 74, E5: 76, F5: 77, G5: 79 };
  const mel: [string, number][] = [
    ['E5', 1], ['E5', 1], ['F5', 1], ['G5', 1], ['G5', 1], ['F5', 1], ['E5', 1], ['D5', 1],
    ['C5', 1], ['C5', 1], ['D5', 1], ['E5', 1], ['E5', 1.5], ['D5', 0.5], ['D5', 2],
    ['E5', 1], ['E5', 1], ['F5', 1], ['G5', 1], ['G5', 1], ['F5', 1], ['E5', 1], ['D5', 1],
    ['C5', 1], ['C5', 1], ['D5', 1], ['E5', 1], ['D5', 1.5], ['C5', 0.5], ['C5', 2],
    ['D5', 1], ['D5', 1], ['E5', 1], ['C5', 1], ['D5', 1], ['E5', 0.5], ['F5', 0.5], ['E5', 1], ['C5', 1],
    ['D5', 1], ['E5', 0.5], ['F5', 0.5], ['E5', 1], ['D5', 1], ['C5', 1], ['D5', 1], ['G4', 2],
    ['E5', 1], ['E5', 1], ['F5', 1], ['G5', 1], ['G5', 1], ['F5', 1], ['E5', 1], ['D5', 1],
    ['C5', 1], ['C5', 1], ['D5', 1], ['E5', 1], ['D5', 1.5], ['C5', 0.5], ['C5', 2],
  ];
  const C = [48, 52, 55];
  const G = [43, 50, 55, 59];
  const chords = [C, C, G, G, C, C, G, G, C, C, G, G, C, C, G, C, G, G, G, C, G, G, C, G, C, C, G, G, C, C, G, C];
  const spb = 60 / bpm;
  const melody: TimedNote[] = [];
  let t = 0;
  for (const [n, b] of mel) {
    melody.push({ time: t * spb, duration: b * spb * 0.95, midi: P[n]!, velocity: 0.8 });
    t += b;
  }
  const accomp: TimedNote[] = [];
  const pad: TimedNote[] = [];
  chords.forEach((ch, i) => {
    accomp.push({ time: i * 2 * spb, duration: 2 * spb * 0.95, midi: ch[0]!, velocity: 0.6 });
    for (const p of ch.slice(1)) {
      accomp.push({ time: (i * 2 + 1) * spb, duration: spb * 0.9, midi: p, velocity: 0.45 });
      pad.push({ time: i * 2 * spb, duration: 2 * spb, midi: p + 12, velocity: 1 });
    }
  });
  return { melody, accomp, pad, beats: t };
}
