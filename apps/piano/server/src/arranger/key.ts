// GENERATED COPY of packages/arranger/src. Edit there and run `node scripts/sync-arranger.mjs`.
import { pc } from './theory.js';
import type { KeySig, Mode } from './types.js';

/** Krumhansl-Kessler key profiles (probe-tone ratings). */
const PROFILES: Record<Mode, number[]> = {
  major: [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88],
  minor: [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17],
};

function pearson(a: number[], b: number[]): number {
  const n = a.length;
  const ma = a.reduce((s, x) => s + x, 0) / n;
  const mb = b.reduce((s, x) => s + x, 0) / n;
  let num = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < n; i++) {
    const x = a[i]! - ma;
    const y = b[i]! - mb;
    num += x * y;
    da += x * x;
    db += y * y;
  }
  return da && db ? num / Math.sqrt(da * db) : 0;
}

/** Duration- (and amplitude-) weighted pitch-class histogram. */
export function pitchClassHistogram(notes: { pitch: number; dur: number; vel?: number }[]): number[] {
  const h = new Array<number>(12).fill(0);
  for (const n of notes) h[pc(n.pitch)]! += Math.max(0, n.dur) * (n.vel ?? 1);
  return h;
}

export type KeyEstimate = KeySig & { score: number; runnerUp: number };

const IN_SCALE: Record<Mode, number[]> = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 9, 10, 11] };

/**
 * Best of 24 keys by correlation with the Krumhansl-Kessler profiles, minus a penalty for
 * energy outside the key's scale, plus a small bonus when the melody ends on the tonic.
 */
export function detectKey(notes: { pitch: number; dur: number; vel?: number }[], opts: { finalPitch?: number } = {}): KeyEstimate {
  const h = pitchClassHistogram(notes);
  const total = h.reduce((s, x) => s + x, 0);
  if (total === 0) return { tonic: 0, mode: 'major', score: 0, runnerUp: 0 };
  const scores: { tonic: number; mode: Mode; score: number }[] = [];
  for (const mode of ['major', 'minor'] as Mode[]) {
    for (let tonic = 0; tonic < 12; tonic++) {
      const rotated = PROFILES[mode].map((_, i) => PROFILES[mode][pc(i - tonic)]!);
      let outside = 0;
      for (let i = 0; i < 12; i++) if (!IN_SCALE[mode].includes(pc(i - tonic))) outside += h[i]!;
      let score = pearson(h, rotated) - 2 * (outside / total);
      if (opts.finalPitch !== undefined && pc(opts.finalPitch) === tonic) score += 0.06;
      scores.push({ tonic, mode, score });
    }
  }
  scores.sort((a, b) => b.score - a.score);
  const best = scores[0]!;
  return { tonic: best.tonic, mode: best.mode, score: best.score, runnerUp: scores[1]!.score };
}
