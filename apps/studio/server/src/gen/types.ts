import type { Aspect, ComposerMode, Mode, StyleChip } from '../contract.js';

export type FramePlan = { framePrompts: string[]; motionPrompts: string[]; headline: string | null };

export type PlanInput = {
  prompt: string;
  mode: Mode;
  aspect: Aspect;
  styleChips: StyleChip[];
  count: number;
  /** "More like this": new takes around this frame prompt. */
  around?: string;
};

export type ClassifyImage = { kind: 'upload' | 'generated'; dataUrl?: string };
export type ClassifyInput = { prompt: string; motionPrompt?: string; images: ClassifyImage[] };
export type Classification = {
  minors: boolean;
  sexual: boolean;
  violence: boolean;
  realPerson: boolean;
  publicFigure: boolean;
  brandOrCharacter: boolean;
  /** A photo shows a real person's face (routes away from Seedance). */
  realFacePhoto: boolean;
};

export type ImageGenRequest = {
  purpose: 'preview' | 'poster' | 'hd' | 'edit';
  model: string;
  prompt: string;
  aspect: Aspect;
  resolution: string;
  /** Data URLs (or HTTPS URLs) of reference images. */
  references?: string[];
  /** Edits: a transparent PNG marking where the edit applies. */
  markup?: string;
  /** Mock only: the local file of the image being edited or referenced, and its sample. */
  sourcePath?: string;
  sourceMeta?: Record<string, unknown>;
  /** Lets the mock make different-looking takes; ignored by real providers. */
  variant?: number;
  mode?: Mode;
};
export type ImageOut = { bytes: Buffer; contentType: string; costUsd: number; model: string; meta: Record<string, unknown> };

export type VideoSubmit = {
  model: string;
  prompt: string;
  durationS: number;
  resolution: '480p' | '720p';
  aspect: Aspect;
  audio: boolean;
  /** The chosen still as the first frame (always, for renders from a preview or photo). */
  firstFrame?: { dataUrl: string; path: string; meta: Record<string, unknown> };
  seed?: number;
  callbackUrl?: string;
};
export type VideoStatus = 'pending' | 'in_progress' | 'completed' | 'failed' | 'cancelled' | 'expired';
export type VideoPoll = { status: VideoStatus; progress?: number; detail?: string; costUsd?: number; error?: string; declined?: boolean };

/** A provider failure with a sentence that is safe to show (GEN-03). */
export class ProviderError extends Error {
  constructor(
    message: string,
    readonly opts: { declined?: boolean; retryable?: boolean; status?: number; code?: string } = {},
  ) {
    super(message);
    this.name = 'ProviderError';
  }
}

export class SpendCapError extends Error {
  constructor() {
    super('Daily provider spend cap reached');
    this.name = 'SpendCapError';
  }
}

/** Everything the server asks of an AI provider. `mock` and `openrouter` implement it. */
export interface MediaGen {
  readonly name: 'mock' | 'openrouter';
  plan(input: PlanInput): Promise<FramePlan>;
  promptHelp(prompt: string, mode: ComposerMode): Promise<string[]>;
  /** Preflight's model step. Null when the provider has no classifier (rules still apply). */
  classify(input: ClassifyInput): Promise<Classification | null>;
  image(req: ImageGenRequest): Promise<ImageOut>;
  submitVideo(req: VideoSubmit): Promise<{ jobId: string }>;
  pollVideo(jobId: string): Promise<VideoPoll>;
  downloadVideo(jobId: string, outPath: string): Promise<void>;
}
