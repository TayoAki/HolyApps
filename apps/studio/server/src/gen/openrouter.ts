import { writeFile } from 'node:fs/promises';
import type { ComposerMode } from '../contract.js';
import { errInfo, type Logger } from '../log.js';
import type { LlmClient } from './llm.js';
import {
  classifyMessages,
  ClassificationSchema,
  FramePlanSchema,
  localPlan,
  planMessages,
  PromptHelpSchema,
  promptHelpMessages,
  toClassification,
  toFramePlan,
} from './prompts.js';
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
 * OpenRouter, both media routes (flow-spec "Two OpenRouter routes"):
 * - dedicated endpoints: POST /images (sync) and POST /videos (async job, then poll and
 *   GET /videos/{id}/content) — the default for previews, posters, stills and clips;
 * - chat completions with modalities ["image","text"] — the fallback for previews.
 * The planner, preflight and prompt help use chat completions with a strict JSON schema.
 */
export class OpenRouterGen implements MediaGen {
  readonly name = 'openrouter' as const;

  constructor(
    private readonly opts: {
      apiKey: string;
      baseUrl: string;
      llm: LlmClient;
      previewFallbackModel: string;
      log: Logger;
      fetch?: typeof fetch;
    },
  ) {}

  private get f() {
    return this.opts.fetch ?? fetch;
  }

  private headers(json = true): Record<string, string> {
    return {
      Authorization: `Bearer ${this.opts.apiKey}`,
      ...(json ? { 'Content-Type': 'application/json' } : {}),
      'HTTP-Referer': 'https://proofreel.app',
      'X-Title': 'Proofreel',
    };
  }

  private async post<T>(path: string, body: unknown, timeoutMs: number): Promise<T> {
    let res: Response;
    try {
      res = await this.f(`${this.opts.baseUrl}${path}`, { method: 'POST', headers: this.headers(), body: JSON.stringify(body), signal: AbortSignal.timeout(timeoutMs) });
    } catch (err) {
      throw new ProviderError('The service took too long to answer.', { retryable: true, code: (err as Error).name });
    }
    return this.json<T>(res);
  }

  private async json<T>(res: Response): Promise<T> {
    const text = await res.text();
    let body: unknown = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      /* not JSON */
    }
    if (!res.ok) {
      const msg = (body as { error?: { message?: string } } | null)?.error?.message ?? `HTTP ${res.status}`;
      const declined = res.status === 400 && /moderat|safety|policy|content|prohibit|not allowed|sensitive/i.test(msg);
      this.opts.log.warn('openrouter.http_error', { status: res.status, declined });
      throw new ProviderError(declined ? 'The video service declined this request.' : 'The service had a problem with this request.', {
        declined,
        retryable: res.status === 429 || res.status >= 500,
        status: res.status,
      });
    }
    return body as T;
  }

  /* ----------------------------------------------------------------- text */

  async plan(input: PlanInput): Promise<FramePlan> {
    const fallback = localPlan(input);
    const raw = await this.opts.llm.completeJson({ name: 'frame_plan', schema: FramePlanSchema, messages: planMessages(input), maxTokens: 1800 });
    return toFramePlan(raw, input.count, fallback);
  }

  async promptHelp(prompt: string, mode: ComposerMode): Promise<string[]> {
    const raw = await this.opts.llm.completeJson({ name: 'prompt_help', schema: PromptHelpSchema, messages: promptHelpMessages(prompt, mode), maxTokens: 900 });
    return raw.options;
  }

  async classify(input: ClassifyInput): Promise<Classification | null> {
    const images = input.images.filter((i) => i.dataUrl);
    const messages = [
      ...classifyMessages(input.prompt, input.motionPrompt, images.length),
      {
        role: 'user' as const,
        content: [
          { type: 'text' as const, text: `Prompt: ${input.prompt}${input.motionPrompt ? `\nWhat moves: ${input.motionPrompt}` : ''}` },
          ...images.map((i) => ({ type: 'image_url' as const, image_url: { url: i.dataUrl! } })),
        ],
      },
    ];
    const raw = await this.opts.llm.completeJson({ name: 'preflight', schema: ClassificationSchema, messages, maxTokens: 300 });
    return toClassification(raw);
  }

  /* --------------------------------------------------------------- images */

  async image(req: ImageGenRequest): Promise<ImageOut> {
    try {
      return await this.imageEndpoint(req);
    } catch (err) {
      // PRV-01 fallback: if /images fails for previews, use a chat-completions image model.
      if (req.purpose !== 'preview' || (err instanceof ProviderError && err.opts.declined)) throw err;
      this.opts.log.warn('openrouter.image_fallback', { model: req.model, ...errInfo(err) });
      return this.imageViaChat(req);
    }
  }

  private async imageEndpoint(req: ImageGenRequest): Promise<ImageOut> {
    const body: Record<string, unknown> = {
      model: req.model,
      prompt: req.prompt,
      aspect_ratio: req.aspect,
      resolution: req.resolution,
      response_format: 'b64_json',
    };
    if (req.references?.length) body.input_references = req.references.map((url) => ({ type: 'image_url', image_url: { url } }));
    if (req.markup) body.markup = { type: 'image_url', image_url: { url: req.markup } };
    const started = Date.now();
    const res = await this.post<{ data?: { b64_json?: string; url?: string; media_type?: string }[]; usage?: { cost?: number } }>('/images', body, 120_000);
    const item = res.data?.[0];
    if (!item) throw new ProviderError('The image service returned nothing.', { retryable: true });
    let bytes: Buffer;
    if (item.b64_json) bytes = Buffer.from(item.b64_json, 'base64');
    else if (item.url) bytes = await this.download(item.url);
    else throw new ProviderError('The image service returned nothing.', { retryable: true });
    this.opts.log.info('openrouter.image', { model: req.model, purpose: req.purpose, ms: Date.now() - started, cost: res.usage?.cost ?? null, bytes: bytes.length });
    return { bytes, contentType: item.media_type ?? 'image/jpeg', costUsd: res.usage?.cost ?? 0, model: req.model, meta: {} };
  }

  private async imageViaChat(req: ImageGenRequest): Promise<ImageOut> {
    const model = this.opts.previewFallbackModel;
    const started = Date.now();
    const res = await this.post<{ choices?: { message?: { images?: { image_url?: { url?: string } }[] } }[]; usage?: { cost?: number } }>(
      '/chat/completions',
      {
        model,
        messages: [{ role: 'user', content: req.prompt }],
        modalities: ['image', 'text'],
        image_config: { aspect_ratio: req.aspect },
      },
      120_000,
    );
    const url = res.choices?.[0]?.message?.images?.[0]?.image_url?.url;
    const m = url?.match(/^data:([^;]+);base64,(.+)$/);
    if (!m) throw new ProviderError('Previews are slow right now.', { retryable: true });
    this.opts.log.info('openrouter.image', { model, purpose: req.purpose, ms: Date.now() - started, cost: res.usage?.cost ?? null, route: 'chat' });
    return { bytes: Buffer.from(m[2]!, 'base64'), contentType: m[1]!, costUsd: res.usage?.cost ?? 0, model, meta: {} };
  }

  /** OpenRouter media URLs redirect (302) to signed storage and expire within 24 h: copy at once. */
  private async download(url: string): Promise<Buffer> {
    const res = await this.f(url, { headers: this.headers(false), redirect: 'follow', signal: AbortSignal.timeout(120_000) });
    if (!res.ok) throw new ProviderError('We could not download the result.', { retryable: true, status: res.status });
    return Buffer.from(await res.arrayBuffer());
  }

  /* --------------------------------------------------------------- videos */

  async submitVideo(req: VideoSubmit): Promise<{ jobId: string }> {
    const body: Record<string, unknown> = {
      model: req.model,
      prompt: req.prompt,
      duration: req.durationS,
      resolution: req.resolution,
      aspect_ratio: req.aspect,
      generate_audio: req.audio,
    };
    // Every paid video starts from the still the user picked.
    if (req.firstFrame) body.frame_images = [{ type: 'image_url', image_url: { url: req.firstFrame.dataUrl }, frame_type: 'first_frame' }];
    if (req.seed !== undefined) body.seed = req.seed;
    if (req.callbackUrl) body.callback_url = req.callbackUrl;
    const res = await this.post<{ id?: string; status?: string }>('/videos', body, 60_000);
    if (!res.id) throw new ProviderError('The video service did not accept the job.', { retryable: true });
    this.opts.log.info('openrouter.video_submitted', { model: req.model, duration: req.durationS, resolution: req.resolution, aspect: req.aspect });
    return { jobId: res.id };
  }

  async pollVideo(jobId: string): Promise<VideoPoll> {
    let res: Response;
    try {
      res = await this.f(`${this.opts.baseUrl}/videos/${encodeURIComponent(jobId)}`, { headers: this.headers(false), signal: AbortSignal.timeout(30_000) });
    } catch {
      return { status: 'in_progress', detail: 'poll_failed' };
    }
    if (res.status === 404) return { status: 'expired', error: 'The video service lost this job.' };
    const j = await this.json<{ status?: string; progress?: number; status_detail?: string; usage?: { cost?: number }; error?: string | { message?: string } }>(res);
    const status = (['pending', 'in_progress', 'completed', 'failed', 'cancelled', 'expired'] as const).find((s) => s === j.status) ?? 'in_progress';
    const error = typeof j.error === 'string' ? j.error : j.error?.message;
    const declined = !!error && /moderat|safety|policy|content|sensitive|prohibit/i.test(error);
    return {
      status,
      ...(typeof j.progress === 'number' ? { progress: j.progress > 1 ? j.progress / 100 : j.progress } : {}),
      ...(j.status_detail ? { detail: j.status_detail } : {}),
      ...(typeof j.usage?.cost === 'number' ? { costUsd: j.usage.cost } : {}),
      ...(error ? { error: declined ? 'The video service declined this request.' : 'The video service could not finish this clip.' } : {}),
      ...(declined ? { declined } : {}),
    };
  }

  async downloadVideo(jobId: string, outPath: string): Promise<void> {
    const bytes = await this.download(`${this.opts.baseUrl}/videos/${encodeURIComponent(jobId)}/content?index=0`);
    await writeFile(outPath, bytes);
  }
}
