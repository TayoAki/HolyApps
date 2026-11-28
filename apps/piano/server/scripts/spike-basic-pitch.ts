/**
 * Basic Pitch spike (re-runnable): wall time per backend for a clip and note accuracy against
 * the source MIDI, raw and after the arranger.
 *   npm run make:test-song -- /tmp/kl
 *   npm run spike -- /tmp/kl/ode-to-joy-piano.wav /tmp/kl/ode-to-joy.mid [tensorflow|wasm|cpu]
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { analyzeEvents, buildLevel } from '../src/arranger/index.js';
import { decodeForTranscription, resolveFfmpeg } from '../src/audio/ffmpeg.js';
import { silentLogger } from '../src/log.js';
import { BasicPitchTranscriber } from '../src/transcribe/basicPitch.js';

const [wav, mid, backend = 'auto'] = process.argv.slice(2);
if (!wav || !mid) {
  console.error('usage: spike <wav> <mid> [backend]');
  process.exit(2);
}
const { Midi } = createRequire(import.meta.url)('@tonejs/midi') as typeof import('@tonejs/midi');

function f1(ref: { t: number; p: number }[], est: { t: number; p: number }[], tol: number, chroma = false) {
  const used = new Set<number>();
  let tp = 0;
  for (const r of ref) {
    let best = -1;
    let bd = Infinity;
    est.forEach((e, i) => {
      const same = chroma ? (e.p - r.p) % 12 === 0 : e.p === r.p;
      const d = Math.abs(e.t - r.t);
      if (!used.has(i) && same && d <= tol && d < bd) {
        bd = d;
        best = i;
      }
    });
    if (best >= 0) {
      used.add(best);
      tp++;
    }
  }
  const p = tp / Math.max(1, est.length);
  const rc = tp / Math.max(1, ref.length);
  return { precision: +p.toFixed(3), recall: +rc.toFixed(3), f1: +(p + rc ? (2 * p * rc) / (p + rc) : 0).toFixed(3) };
}

const t = new BasicPitchTranscriber({ backend: backend as 'auto', onsetThreshold: 0.5, frameThreshold: 0.3, minNoteFrames: 11, log: silentLogger });
const t0 = performance.now();
const used = await t.init();
const tInit = performance.now();
const samples = await decodeForTranscription(resolveFfmpeg(), wav, 0, 30_000);
const tDec = performance.now();
const events = await t.transcribe(samples);
const tBp = performance.now();
const model = analyzeEvents(events);
const l1 = buildLevel(model, 1);
const tArr = performance.now();

const midi = new Midi(readFileSync(mid));
const all = midi.tracks.flatMap((tr) => tr.notes.filter((n) => n.time < 30).map((n) => ({ t: n.time, p: n.midi })));
const melody = midi.tracks[0]!.notes.filter((n) => n.time < 30).map((n) => ({ t: n.time, p: n.midi }));
const spb = 60 / model.bpm;
const modelMelody = model.melody.map((n) => ({ t: model.beatTimes[0]! + n.start * spb, p: n.pitch }));
const l1Melody = l1.rh.map((e) => ({ t: model.beatTimes[0]! + e.start * spb, p: e.pitches[0]! - l1.transpose }));
console.log(
  JSON.stringify(
    {
      backend: used,
      audioSec: +(samples.length / 22050).toFixed(1),
      initMs: Math.round(tInit - t0),
      decodeMs: Math.round(tDec - tInit),
      basicPitchMs: Math.round(tBp - tDec),
      arrangeMs: Math.round(tArr - tBp),
      rssMB: Math.round(process.memoryUsage().rss / 1e6),
      notes: events.length,
      tempo: model.bpm,
      key: model.key,
      confidence: model.confidence,
      allNotes: f1(all, events.map((e) => ({ t: e.t0, p: e.pitch })), 0.05),
      melody: f1(melody, modelMelody, 0.06),
      level1Melody: f1(melody, l1Melody, 0.12, true),
    },
    null,
    1,
  ),
);
