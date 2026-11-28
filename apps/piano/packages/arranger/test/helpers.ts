import type { NoteEvent } from '../src/types.js';

export type RefNote = { start: number; dur: number; pitch: number; vel: number; hand: 'rh' | 'lh' };

export function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

const P: Record<string, number> = { G4: 67, A4: 69, B4: 71, C5: 72, D5: 74, E5: 76, F5: 77, G5: 79 };

/** Ode to Joy (Beethoven, public domain): melody an octave up, bass on half bars, chord tones after. */
export function odeToJoy(): RefNote[] {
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
  const out: RefNote[] = [];
  let t = 0;
  for (const [n, b] of mel) {
    out.push({ start: t, dur: b * 0.95, pitch: P[n]!, vel: 0.8, hand: 'rh' });
    t += b;
  }
  chords.forEach((ch, i) => {
    out.push({ start: i * 2, dur: 1.9, pitch: ch[0]!, vel: 0.6, hand: 'lh' });
    for (const p of ch.slice(1)) out.push({ start: i * 2 + 1, dur: 0.9, pitch: p, vel: 0.45, hand: 'lh' });
  });
  return out.sort((a, b) => a.start - b.start || a.pitch - b.pitch);
}

/** Beat notes to timed events at a tempo, with optional timing jitter (ms) and an offset. */
export function toEvents(notes: { start: number; dur: number; pitch: number; vel: number }[], bpm: number, opts: { jitterMs?: number; seed?: number; offsetSec?: number } = {}): NoteEvent[] {
  const r = rng(opts.seed ?? 7);
  const spb = 60 / bpm;
  const off = opts.offsetSec ?? 0;
  return notes.map((n) => {
    const j = opts.jitterMs ? ((r() * 2 - 1) * opts.jitterMs) / 1000 : 0;
    const t0 = off + n.start * spb + j;
    return { t0, t1: t0 + n.dur * spb, pitch: n.pitch, amp: n.vel };
  });
}

/** Adds Basic-Pitch-like mistakes: octave harmonics, dropped notes and short spurious notes. */
export function corrupt(events: NoteEvent[], seed = 3, opts: { harmonics?: number; drop?: number; spurious?: number } = {}): NoteEvent[] {
  const r = rng(seed);
  const out: NoteEvent[] = [];
  for (const e of events) {
    if (r() < (opts.drop ?? 0.03)) continue;
    out.push(e);
    if (r() < (opts.harmonics ?? 0.25)) out.push({ ...e, pitch: e.pitch + 12, amp: e.amp * 0.45 });
  }
  const end = events.reduce((m, e) => Math.max(m, e.t1), 0);
  const n = Math.round(end * (opts.spurious ?? 1));
  for (let i = 0; i < n; i++) {
    const t0 = r() * end;
    out.push({ t0, t1: t0 + 0.06 + r() * 0.1, pitch: 40 + Math.floor(r() * 50), amp: 0.12 + r() * 0.15 });
  }
  return out.sort((a, b) => a.t0 - b.t0);
}

/** Note F1: onset within `tol` beats and the same pitch (or pitch class when `chroma`). */
export function noteF1(ref: { start: number; pitch: number }[], est: { start: number; pitch: number }[], tol = 0.13, chroma = false) {
  const used = new Set<number>();
  let tp = 0;
  for (const rn of ref) {
    let best = -1;
    let bd = Infinity;
    est.forEach((e, i) => {
      if (used.has(i)) return;
      const same = chroma ? (e.pitch - rn.pitch) % 12 === 0 : e.pitch === rn.pitch;
      const d = Math.abs(e.start - rn.start);
      if (same && d <= tol && d < bd) {
        bd = d;
        best = i;
      }
    });
    if (best >= 0) {
      used.add(best);
      tp++;
    }
  }
  const p = est.length ? tp / est.length : 0;
  const rc = ref.length ? tp / ref.length : 0;
  return { tp, precision: p, recall: rc, f1: p + rc ? (2 * p * rc) / (p + rc) : 0 };
}
