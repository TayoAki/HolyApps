/**
 * Waveform peaks and loudness for "Pick the part" (ADD-05), shared by native and web decoders.
 * Pre-selection (launch heuristic from the spec): the loudest sustained 45 seconds after the
 * first 20% of the song, which is usually the chorus.
 */
export type AudioSummary = { durationSec: number; peaks: number[]; loudness: number[]; loudnessHop: number };

export function summarise(samples: Float32Array, sampleRate: number, bins = 120): AudioSummary {
  const durationSec = samples.length / sampleRate;
  const per = Math.max(1, Math.floor(samples.length / bins));
  const peaks: number[] = [];
  for (let b = 0; b < bins; b++) {
    let m = 0;
    const end = Math.min(samples.length, (b + 1) * per);
    for (let i = b * per; i < end; i += 4) m = Math.max(m, Math.abs(samples[i]!));
    peaks.push(m);
  }
  const top = Math.max(...peaks, 1e-6);
  const hop = 0.5;
  const n = Math.floor(sampleRate * hop);
  const loudness: number[] = [];
  for (let i = 0; i + n <= samples.length; i += n) {
    let s = 0;
    for (let j = i; j < i + n; j += 8) s += samples[j]! * samples[j]!;
    loudness.push(Math.sqrt(s / (n / 8)));
  }
  return { durationSec, peaks: peaks.map((p) => p / top), loudness, loudnessHop: hop };
}

export function suggestPart(sum: Pick<AudioSummary, 'durationSec' | 'loudness' | 'loudnessHop'>, lengthSec = 45): { startSec: number; endSec: number } {
  const d = sum.durationSec;
  if (d <= lengthSec + 5) return { startSec: 0, endSec: d };
  const win = Math.round(lengthSec / sum.loudnessHop);
  const from = Math.floor((d * 0.2) / sum.loudnessHop);
  let best = from;
  let bestE = -1;
  for (let i = from; i + win <= sum.loudness.length; i++) {
    let e = 0;
    for (let j = i; j < i + win; j++) e += sum.loudness[j]!;
    if (e > bestE) {
      bestE = e;
      best = i;
    }
  }
  const startSec = Math.min(best * sum.loudnessHop, Math.max(0, d - lengthSec));
  return { startSec, endSec: Math.min(d, startSec + lengthSec) };
}
