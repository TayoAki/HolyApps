import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import type { NoteEvent } from '../arranger/index.js';
import { errInfo, type Logger } from '../log.js';

/** Audio → timed note events. Basic Pitch in production, a fake in tests. */
export interface NoteTranscriber {
  /** Loads the model; resolves to the backend in use, or null when audio arranging can't run. */
  init(): Promise<string | null>;
  readonly backend: string | null;
  transcribe(samples: Float32Array, onProgress?: (fraction: number) => void): Promise<NoteEvent[]>;
}

export type BasicPitchOptions = {
  backend: 'auto' | 'tensorflow' | 'wasm' | 'cpu';
  onsetThreshold: number;
  frameThreshold: number;
  minNoteFrames: number;
  log: Logger;
};

/* Minimal structural types for the parts of tfjs and basic-pitch we touch. */
type Tf = {
  setBackend(name: string): Promise<boolean>;
  ready(): Promise<void>;
  getBackend(): string;
  loadGraphModel(handler: unknown): Promise<unknown>;
  engine(): { startScope(): void; endScope(): void };
};
type Tensor = { shape: number[]; array(): Promise<number[][]>; slice(begin: number[], size: number[]): Tensor; dispose(): void };
type BasicPitchClass = new (model: Promise<unknown>) => {
  prepareData(audio: Float32Array): Promise<[Tensor, number]>;
  evaluateSingleFrame(input: Tensor, i: number): Promise<[Tensor, Tensor, Tensor]>;
  unwrapOutput(t: Tensor): Tensor;
};
type BasicPitchModule = {
  BasicPitch: BasicPitchClass;
  outputToNotesPoly(frames: number[][], onsets: number[][], onsetThresh: number, frameThresh: number, minNoteLen: number, inferOnsets: boolean, maxFreq: number | null, minFreq: number | null, melodiaTrick: boolean): unknown;
  addPitchBendsToNoteEvents(contours: number[][], notes: unknown): unknown;
  noteFramesToTime(notes: unknown): { startTimeSeconds: number; durationSeconds: number; pitchMidi: number; amplitude: number }[];
};

const SAMPLE_RATE = 22050;
const ANNOTATIONS_FPS = Math.floor(SAMPLE_RATE / 256);

/**
 * Spotify Basic Pitch (Apache-2.0) under Node with TensorFlow.js. Backend order for "auto":
 * tfjs-node (native, fastest), then the WebAssembly backend, then pure-JS CPU. Measured on a
 * 4-core container for 30 s of audio: tfjs-node 0.9 s, wasm 3.2 s, cpu 37 s (README).
 * Inference runs frame by frame and yields to the event loop between frames, one clip at a time.
 */
export class BasicPitchTranscriber implements NoteTranscriber {
  backend: string | null = null;
  private tf: Tf | null = null;
  private bp: BasicPitchModule | null = null;
  private model: Promise<unknown> | null = null;
  private initPromise: Promise<string | null> | null = null;
  private chain: Promise<unknown> = Promise.resolve();

  constructor(private readonly opts: BasicPitchOptions) {}

  init(): Promise<string | null> {
    this.initPromise ??= this.load().catch((err: unknown) => {
      this.opts.log.error('basic_pitch.init_failed', errInfo(err));
      return null;
    });
    return this.initPromise;
  }

  private async load(): Promise<string | null> {
    const require = createRequire(import.meta.url);
    const tf = require('@tensorflow/tfjs') as Tf;
    const order = this.opts.backend === 'auto' ? ['tensorflow', 'wasm', 'cpu'] : [this.opts.backend];
    let chosen: string | null = null;
    for (const name of order) {
      try {
        if (name === 'tensorflow') require('@tensorflow/tfjs-node');
        if (name === 'wasm') {
          const wasm = require('@tensorflow/tfjs-backend-wasm') as { setWasmPaths(p: string): void };
          wasm.setWasmPaths(join(dirname(require.resolve('@tensorflow/tfjs-backend-wasm/package.json')), 'dist') + '/');
        }
        if (await tf.setBackend(name)) {
          await tf.ready();
          chosen = tf.getBackend();
          break;
        }
      } catch (err) {
        this.opts.log.warn('basic_pitch.backend_unavailable', { backend: name, ...errInfo(err) });
      }
    }
    if (!chosen) return null;
    const bp = require('@spotify/basic-pitch') as BasicPitchModule;
    const modelDir = join(dirname(require.resolve('@spotify/basic-pitch/package.json')), 'model');
    const json = JSON.parse(readFileSync(join(modelDir, 'model.json'), 'utf8')) as {
      modelTopology: unknown;
      format?: string;
      generatedBy?: string;
      convertedBy?: string;
      weightsManifest: { weights: unknown[] }[];
    };
    const weights = readFileSync(join(modelDir, 'group1-shard1of1.bin'));
    const handler = {
      load: async () => ({
        modelTopology: json.modelTopology,
        format: json.format,
        generatedBy: json.generatedBy,
        convertedBy: json.convertedBy,
        weightSpecs: json.weightsManifest[0]!.weights,
        weightData: weights.buffer.slice(weights.byteOffset, weights.byteOffset + weights.byteLength),
      }),
    };
    this.model = tf.loadGraphModel(handler);
    await this.model;
    this.tf = tf;
    this.bp = bp;
    this.backend = chosen;
    return chosen;
  }

  transcribe(samples: Float32Array, onProgress?: (fraction: number) => void): Promise<NoteEvent[]> {
    const run = this.chain.then(() => this.run(samples, onProgress));
    this.chain = run.catch(() => undefined);
    return run;
  }

  private async run(samples: Float32Array, onProgress?: (fraction: number) => void): Promise<NoteEvent[]> {
    if (!(await this.init()) || !this.tf || !this.bp || !this.model) throw new Error('Basic Pitch is not available');
    const tf = this.tf;
    const bp = this.bp;
    const model = new bp.BasicPitch(this.model);
    const frames: number[][] = [];
    const onsets: number[][] = [];
    const contours: number[][] = [];
    const [input, originalLength] = await model.prepareData(samples);
    const total = input.shape[0]!;
    const nOut = Math.floor(originalLength * (ANNOTATIONS_FPS / SAMPLE_RATE));
    let done = 0;
    try {
      for (let i = 0; i < total; i++) {
        onProgress?.(i / total);
        tf.engine().startScope();
        try {
          const [f, o, c] = await model.evaluateSingleFrame(input, i);
          let uf = model.unwrapOutput(f);
          let uo = model.unwrapOutput(o);
          let uc = model.unwrapOutput(c);
          if (done < nOut) {
            const n = uf.shape[0]!;
            if (n + done >= nOut) {
              const keep = nOut - done;
              uf = uf.slice([0, 0], [keep, -1]);
              uo = uo.slice([0, 0], [keep, -1]);
              uc = uc.slice([0, 0], [keep, -1]);
            }
            done += n;
            frames.push(...(await uf.array()));
            onsets.push(...(await uo.array()));
            contours.push(...(await uc.array()));
          }
        } finally {
          tf.engine().endScope();
        }
        // Let HTTP requests (status polls) through between frames.
        await new Promise((r) => setImmediate(r));
      }
    } finally {
      input.dispose();
    }
    onProgress?.(1);
    const notes = bp.noteFramesToTime(
      bp.addPitchBendsToNoteEvents(contours, bp.outputToNotesPoly(frames, onsets, this.opts.onsetThreshold, this.opts.frameThreshold, this.opts.minNoteFrames, true, null, null, false)),
    );
    return notes
      .map((n) => ({ t0: n.startTimeSeconds, t1: n.startTimeSeconds + n.durationSeconds, pitch: n.pitchMidi, amp: n.amplitude }))
      .sort((a, b) => a.t0 - b.t0);
  }
}

/** Used when ENABLE_AUDIO_ARRANGE=false: the app hides file and listen import (spec fallback). */
export class DisabledTranscriber implements NoteTranscriber {
  readonly backend = null;
  async init() {
    return null;
  }
  async transcribe(): Promise<NoteEvent[]> {
    throw new Error('Audio arranging is turned off on this server');
  }
}
