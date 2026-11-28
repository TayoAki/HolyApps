import { mkdirSync } from 'node:fs';
import { access, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Aspect, ComposerMode } from '../contract.js';
import { newId } from '../lib/ids.js';
import type { Ffmpeg } from '../media/ffmpeg.js';
import { localPlan, localPromptHelp } from './prompts.js';
import {
  ProviderError,
  type Classification,
  type ClassifyInput,
  type FramePlan,
  type ImageGenRequest,
  type ImageOut,
  type MediaGen,
  type PlanInput,
  type VideoPoll,
  type VideoSubmit,
} from './types.js';

/**
 * GEN_PROVIDER=mock (the default, and what tests use). Every output is made from the five real
 * results of our test calls (assets/samples: two previews, a poster and two clips), cropped to
 * the requested shape, with fake delays, provider-style progress, failures and declines.
 *
 * Test hooks in the prompt we send: "[fail-tile]" in the idea makes one preview tile fail (twice,
 * so it is refunded); in the motion text ("What moves?"), "[fail]" makes a render fail at about
 * 60% (a timeout, refunded) the first time only ("[fail-always]" every time), "[decline]" makes
 * the video service decline it, and "[slow]" makes
 * it take 4x as long. MOCK_FAIL_RATE fails at random.
 */
export const SAMPLES_DIR = fileURLToPath(new URL('../../assets/samples/', import.meta.url));
export const SAMPLE = {
  dogKlein: 'preview-dog-chef-flux3klein.jpg',
  dogGemini: 'preview-dog-chef-gemini31flashlite.jpg',
  poster: 'poster-night-market-seedream5flash.jpg',
  dogClip: 'clip-dog-chef-seedance20mini-4s-480p.mp4',
  posterClip: 'clip-night-market-grokimagine15lite-3s-480p.mp4',
  /** Real outputs from our live end-to-end run (assets/samples/live). */
  liveWide: 'live/preview-dog-chef-wide-flux3klein.jpg',
  liveTake1: 'live/preview-dog-chef-take1-flux3klein.jpg',
  liveTake2: 'live/preview-dog-chef-take2-flux3klein.jpg',
  liveTake3: 'live/preview-dog-chef-take3-flux3klein.jpg',
  liveClip: 'live/clip-dog-chef-grok15lite-standard-4s.mp4',
  bakeSale: 'live/poster-bake-sale-seedream5flash.jpg',
} as const;

/** Preview tiles rotate through these real stills so four tiles look like four different takes. */
const STILL_ROTATION = [SAMPLE.liveWide, SAMPLE.liveTake1, SAMPLE.liveTake2, SAMPLE.liveTake3, SAMPLE.dogKlein, SAMPLE.dogGemini];
const POSTER_ROTATION = [SAMPLE.poster, SAMPLE.bakeSale];
/** The real clip that was rendered from a still, when there is one; other stills get a slow push-in. */
const CLIP_FOR: Record<string, string> = { [SAMPLE.dogKlein]: SAMPLE.dogClip, [SAMPLE.liveWide]: SAMPLE.liveClip, [SAMPLE.poster]: SAMPLE.posterClip };

type MockJob = { createdAt: number; totalMs: number; outcome: 'ok' | 'fail' | 'decline'; req: VideoSubmit };

export class MockGen implements MediaGen {
  readonly name = 'mock' as const;
  private readonly jobs = new Map<string, MockJob>();
  private readonly tileFailures = new Map<string, number>();
  private readonly failedOnce = new Set<string>();

  constructor(
    private readonly opts: {
      ffmpeg: Ffmpeg;
      cacheDir: string;
      delayScale: number;
      failRate: number;
      now?: () => number;
      random?: () => number;
    },
  ) {
    mkdirSync(opts.cacheDir, { recursive: true });
  }

  private now() {
    return (this.opts.now ?? Date.now)();
  }

  private rand() {
    return (this.opts.random ?? Math.random)();
  }

  private sleep(ms: number) {
    const scaled = ms * this.opts.delayScale;
    return scaled > 0 ? new Promise((r) => setTimeout(r, scaled)) : Promise.resolve();
  }

  async plan(input: PlanInput): Promise<FramePlan> {
    await this.sleep(700);
    return localPlan(input);
  }

  async promptHelp(prompt: string, mode: ComposerMode): Promise<string[]> {
    await this.sleep(500);
    return localPromptHelp(prompt, mode);
  }

  /** The mock has no vision model: it treats any uploaded photo as possibly showing a real face. */
  async classify(input: ClassifyInput): Promise<Classification | null> {
    await this.sleep(300);
    return {
      minors: false,
      sexual: false,
      violence: false,
      realPerson: false,
      publicFigure: false,
      brandOrCharacter: false,
      realFacePhoto: input.images.some((i) => i.kind === 'upload'),
    };
  }

  async image(req: ImageGenRequest): Promise<ImageOut> {
    const variant = req.variant ?? 0;
    await this.sleep(req.purpose === 'preview' ? 1200 + (variant % 4) * 900 : 2500);
    if (req.prompt.includes('[fail-tile]') && variant % 4 === 1) {
      const key = req.prompt;
      const n = (this.tileFailures.get(key) ?? 0) + 1;
      this.tileFailures.set(key, n);
      throw new ProviderError('That preview timed out.', { retryable: true });
    }
    if (this.opts.failRate > 0 && this.rand() < this.opts.failRate) throw new ProviderError('That preview timed out.', { retryable: true });

    const fromSource = req.sourcePath && (req.purpose === 'hd' || req.purpose === 'edit');
    const poster = req.mode === 'poster' || req.purpose === 'poster';
    const rotation = poster ? POSTER_ROTATION : STILL_ROTATION;
    const sample = rotation[variant % rotation.length]!;
    const input = fromSource ? req.sourcePath! : join(SAMPLES_DIR, sample);
    const mockSource = fromSource ? ((req.sourceMeta?.mockSource as string | undefined) ?? 'photo') : sample;
    const short = req.purpose === 'preview' ? 576 : 1080;
    const out = join(this.opts.cacheDir, `img-${newId('m')}.jpg`);
    // Small crop and colour changes on repeats, so a re-roll never returns the identical image.
    const tweak = fromSource ? (req.purpose === 'edit' ? 3 : 0) : Math.floor(variant / rotation.length) % 4;
    await this.opts.ffmpeg.stillToAspect(input, out, req.aspect, { short, variant: tweak });
    return { bytes: await readFile(out), contentType: 'image/jpeg', costUsd: 0, model: req.model, meta: { mockSource, mock: true } };
  }

  async submitVideo(req: VideoSubmit): Promise<{ jobId: string }> {
    await this.sleep(400);
    const jobId = newId('mockvid');
    // "[fail]" is a transient failure: the first try fails, the free retry goes through.
    const failOnce = req.prompt.includes('[fail]') && !this.failedOnce.has(req.prompt);
    if (failOnce) this.failedOnce.add(req.prompt);
    const outcome = req.prompt.includes('[decline]') ? 'decline' : failOnce || req.prompt.includes('[fail-always]') || (this.opts.failRate > 0 && this.rand() < this.opts.failRate) ? 'fail' : 'ok';
    const base = (8_000 + req.durationS * 2_500) * (req.prompt.includes('[slow]') ? 4 : 1);
    this.jobs.set(jobId, { createdAt: this.now(), totalMs: base * this.opts.delayScale, outcome, req });
    return { jobId };
  }

  async pollVideo(jobId: string): Promise<VideoPoll> {
    const job = this.jobs.get(jobId);
    if (!job) return { status: 'expired', error: 'The video service lost this job.' }; // e.g. after a server restart
    const frac = job.totalMs <= 0 ? 1 : (this.now() - job.createdAt) / job.totalMs;
    if (job.outcome !== 'ok' && frac >= 0.6) {
      return job.outcome === 'decline'
        ? { status: 'failed', declined: true, error: 'The video service declined this request.' }
        : { status: 'failed', error: 'The video service timed out.' };
    }
    if (frac < 0.12) return { status: 'pending', detail: 'queued', progress: 0 };
    if (frac < 1) return { status: 'in_progress', detail: 'generating', progress: Math.min(0.99, Math.round(frac * 100) / 100) };
    return { status: 'completed', progress: 1, costUsd: 0 };
  }

  async downloadVideo(jobId: string, outPath: string): Promise<void> {
    const job = this.jobs.get(jobId);
    if (!job) throw new ProviderError('The video service lost this job.');
    const { req } = job;
    const short = req.resolution === '480p' ? 480 : 720;
    const source = req.firstFrame?.meta.mockSource as string | undefined;
    const clip = source ? CLIP_FOR[source] : !req.firstFrame ? SAMPLE.dogClip : undefined;
    if (clip) await this.opts.ffmpeg.clipToAspect(join(SAMPLES_DIR, clip), outPath, req.aspect as Aspect, req.durationS, short, req.audio && clip === SAMPLE.posterClip);
    else await this.opts.ffmpeg.kenBurns(req.firstFrame!.path, outPath, req.aspect as Aspect, req.durationS, short);
    await access(outPath);
  }
}
