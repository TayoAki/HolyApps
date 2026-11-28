import type { Aspect, Mode, Tier } from '../contract.js';
import type { Config } from '../config.js';

/**
 * Tier-to-model routing (CRE-03: people choose a tier, the server picks the model). Kept in
 * config so models can change without an app release.
 */

export const MODEL_NAMES: Record<string, string> = {
  'x-ai/grok-imagine-video-1.5-lite': 'Grok Imagine 1.5 Lite',
  'x-ai/grok-imagine-video-1.5': 'Grok Imagine 1.5',
  'google/veo-3.1-fast': 'Veo 3.1 Fast',
  'google/veo-3.1-lite': 'Veo 3.1 Lite',
  'bytedance/seedance-2.0': 'Seedance 2.0',
  'bytedance/seedance-2.0-mini': 'Seedance 2.0 Mini',
  'black-forest-labs/flux-3-image-klein': 'FLUX.3 Klein',
  'google/gemini-3.1-flash-lite-image': 'Gemini 3.1 Flash Lite Image',
  'bytedance-seed/seedream-5-0-flash': 'Seedream 5.0 Flash',
  'bytedance-seed/seedream-5-5': 'Seedream 5.5',
  'openai/gpt-image-2.6-flare': 'GPT Image 2.6',
  'openai/gpt-6-luna': 'GPT-6 Luna',
};

export const modelName = (id: string) => MODEL_NAMES[id] ?? id.split('/').pop() ?? id;

/** Shapes each video model accepts (from GET /api/v1/videos/models, 2026-11-28). */
const VIDEO_ASPECTS: Record<string, Aspect[]> = {
  'x-ai/grok-imagine-video-1.5-lite': ['16:9', '9:16', '1:1', '3:4'],
  'x-ai/grok-imagine-video-1.5': ['16:9', '9:16', '1:1', '3:4'],
  'google/veo-3.1-fast': ['16:9', '9:16'],
  'google/veo-3.1-lite': ['16:9', '9:16'],
  'bytedance/seedance-2.0': ['1:1', '3:4', '9:16', '16:9'],
  'bytedance/seedance-2.0-mini': ['1:1', '3:4', '9:16', '16:9'],
};
const VIDEO_DURATIONS: Record<string, number[]> = {
  'google/veo-3.1-fast': [4, 6, 8],
  'google/veo-3.1-lite': [4, 6, 8],
};
/** Models that refuse realistic faces. */
const NO_REAL_FACES = new Set(['bytedance/seedance-2.0', 'bytedance/seedance-2.0-mini']);

/** USD per second of output, rounded up from OpenRouter's listed prices (for the spend cap). */
const VIDEO_USD_PER_S: Record<string, Partial<Record<'480p' | '720p', number>>> = {
  'x-ai/grok-imagine-video-1.5-lite': { '480p': 0.02, '720p': 0.03 },
  'x-ai/grok-imagine-video-1.5': { '480p': 0.08, '720p': 0.14 },
  'google/veo-3.1-fast': { '720p': 0.1 },
  'google/veo-3.1-lite': { '720p': 0.05 },
  'bytedance/seedance-2.0': { '480p': 0.08, '720p': 0.16 },
  'bytedance/seedance-2.0-mini': { '480p': 0.04, '720p': 0.08 },
};
const IMAGE_USD: Record<string, number> = {
  'black-forest-labs/flux-3-image-klein': 0.01,
  'google/gemini-3.1-flash-lite-image': 0.035,
  'bytedance-seed/seedream-5-0-flash': 0.02,
  'bytedance-seed/seedream-5-5': 0.035,
  'openai/gpt-image-2.6-flare': 0.05,
};
export const LLM_CALL_USD = 0.002;

export function estimateVideoUsd(model: string, resolution: '480p' | '720p', durationS: number, withFrame: boolean): number {
  const rate = VIDEO_USD_PER_S[model]?.[resolution] ?? 0.2;
  return rate * durationS + (withFrame ? 0.01 : 0);
}
export const estimateImageUsd = (model: string) => IMAGE_USD[model] ?? 0.06;

export type VideoRoute = { tier: Tier; model: string; resolution: '480p' | '720p'; providerAspect: Aspect; note?: string };

const nearest = (aspect: Aspect, allowed: Aspect[]): Aspect => {
  if (allowed.includes(aspect)) return aspect;
  if (aspect === '4:5' && allowed.includes('3:4')) return '3:4';
  if (aspect === '3:4' && allowed.includes('9:16')) return '9:16';
  return allowed.includes('9:16') ? '9:16' : allowed[0]!;
};

export function videoRoute(models: Config['gen']['models'], o: { tier: Tier; aspect: Aspect; durationS: number; realFace: boolean; hasStill: boolean }): VideoRoute {
  const resolution: VideoRoute['resolution'] = o.tier === 'draft' ? '480p' : '720p';
  let model: string;
  let note: string | undefined;
  if (!o.hasStill && o.tier !== 'best') {
    model = models.videoText; // the user skipped previews: text to video
  } else if (o.tier === 'draft') model = models.videoDraft;
  else if (o.tier === 'standard') model = models.videoStandard;
  else {
    const wide = (VIDEO_ASPECTS[models.videoBestWide] ?? []).includes(o.aspect) && (VIDEO_DURATIONS[models.videoBestWide] ?? [o.durationS]).includes(o.durationS);
    model = wide ? models.videoBestWide : models.videoBest;
  }
  if (o.realFace && NO_REAL_FACES.has(model)) {
    note = `Real faces go to ${modelName(models.videoFace)} for this one. Same price.`;
    model = models.videoFace;
  }
  return { tier: o.tier, model, resolution, providerAspect: nearest(o.aspect, VIDEO_ASPECTS[model] ?? ['9:16', '16:9', '1:1']), ...(note ? { note } : {}) };
}

export function imageModel(models: Config['gen']['models'], purpose: 'preview' | 'hd', mode: Mode): string {
  if (mode === 'poster') return models.poster; // Seedream renders headline text correctly
  return purpose === 'preview' ? models.preview : models.hd;
}
