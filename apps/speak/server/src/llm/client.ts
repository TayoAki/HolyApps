import OpenAI from 'openai';
import { z } from 'zod';
import { errInfo, type Logger } from '../log.js';

export type ContentPart =
  | { type: 'text'; text: string }
  | { type: 'input_audio'; input_audio: { data: string; format: 'wav' | 'mp3' } };
export type ChatMsg =
  | { role: 'system' | 'assistant'; content: string }
  | { role: 'user'; content: string | ContentPart[] };

export type JsonRequest<T> = {
  /** Schema name sent to the provider; also how test fakes route requests. */
  name: string;
  /** Structural schema; output that fails it is retried once with the errors. */
  schema: z.ZodType<T>;
  messages: ChatMsg[];
  maxTokens: number;
  /** Softer checks. Failing ones trigger one retry, then are accepted. */
  quality?: (value: T) => string[];
  signal?: AbortSignal;
  /** Total time budget for this request, including the retry and fallback. */
  timeoutMs?: number;
};

export type JsonResult<T> = { value: T; model: string; costUsd: number | null; ms: number };

export interface LlmClient {
  readonly configured: boolean;
  completeJson<T>(req: JsonRequest<T>): Promise<T>;
}

export class LlmError extends Error {
  constructor(
    readonly code: 'not_configured' | 'invalid_output' | 'provider_error' | 'timeout',
    message: string,
    override readonly cause?: unknown,
  ) {
    super(message);
    this.name = 'LlmError';
  }
}

const CONSTRAINT_KEYS = new Set([
  'minLength', 'maxLength', 'minItems', 'maxItems', 'minimum', 'maximum', 'exclusiveMinimum',
  'exclusiveMaximum', 'pattern', 'format', 'default', '$schema', 'multipleOf', 'minProperties', 'maxProperties',
]);

/**
 * JSON Schema for strict structured output: every object closed and fully required, and
 * numeric/length constraints removed (providers support different subsets; zod checks them).
 */
export function toStrictJsonSchema(schema: z.ZodType): Record<string, unknown> {
  const raw = z.toJSONSchema(schema, { io: 'output', unrepresentable: 'any' }) as Record<string, unknown>;
  const walk = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(walk);
    if (!node || typeof node !== 'object') return node;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
      if (CONSTRAINT_KEYS.has(k)) continue;
      out[k] = k === 'properties' ? Object.fromEntries(Object.entries(v as object).map(([pk, pv]) => [pk, walk(pv)])) : walk(v);
    }
    if (out.type === 'object' && out.properties) {
      out.additionalProperties = false;
      out.required = Object.keys(out.properties as object);
    }
    return out;
  };
  return walk(raw) as Record<string, unknown>;
}

/** Parses model output that should be JSON, tolerating code fences or stray text around it. */
export function parseJsonLoose(text: string): { ok: true; value: unknown } | { ok: false } {
  const trimmed = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try {
    return { ok: true, value: JSON.parse(trimmed) };
  } catch {
    const a = trimmed.indexOf('{');
    const b = trimmed.lastIndexOf('}');
    if (a >= 0 && b > a) {
      try {
        return { ok: true, value: JSON.parse(trimmed.slice(a, b + 1)) };
      } catch {
        /* fall through */
      }
    }
    return { ok: false };
  }
}

export function formatIssues(error: z.ZodError, max = 12): string {
  return error.issues
    .slice(0, max)
    .map((i) => `- ${i.path.length ? i.path.join('.') : '(root)'}: ${i.message}`)
    .join('\n');
}

/** Errors worth trying on the fallback model (outage, quota, unknown model, timeouts). */
function shouldFallBack(err: unknown): boolean {
  if (err instanceof OpenAI.APIConnectionError) return true;
  if (err instanceof OpenAI.APIError) {
    const s = err.status ?? 0;
    return s === 400 || s === 402 || s === 403 || s === 404 || s === 408 || s === 429 || s >= 500;
  }
  return err instanceof LlmError && (err.code === 'provider_error' || err.code === 'timeout');
}

function rejectsResponseFormat(err: unknown): boolean {
  return err instanceof OpenAI.APIError && err.status === 400 && /response_format|json_schema|structured/i.test(err.message);
}

type Target = { client: OpenAI; model: string; provider: string };

/**
 * JSON completions over an OpenAI-compatible API (OpenRouter by default), with a fallback
 * model, one retry on invalid output, and per-call cost logging (OpenRouter returns usage.cost).
 */
export class OpenAICompatibleLlm implements LlmClient {
  constructor(
    private readonly targets: Target[],
    private readonly log: Logger,
    private readonly purpose: string,
  ) {}

  get configured(): boolean {
    return this.targets.length > 0;
  }

  async completeJson<T>(req: JsonRequest<T>): Promise<T> {
    if (!this.configured) throw new LlmError('not_configured', 'No AI provider is configured (set OPENROUTER_API_KEY).');
    const jsonSchema = toStrictJsonSchema(req.schema);
    let messages = req.messages;
    let accepted: T | undefined;
    const deadline = req.timeoutMs ? Date.now() + req.timeoutMs : undefined;

    for (let attempt = 1; attempt <= 2; attempt++) {
      const { text, finishReason } = await this.call(req.name, jsonSchema, messages, req.maxTokens, req.signal, deadline);
      let feedback: string;
      const parsed = parseJsonLoose(text);
      if (!parsed.ok) {
        feedback =
          finishReason === 'length'
            ? 'Your reply was cut off before the JSON ended. Reply again with the complete JSON object, written more concisely.'
            : 'Your reply was not valid JSON. Reply again with only the JSON object.';
      } else {
        const result = req.schema.safeParse(parsed.value);
        if (result.success) {
          const issues = req.quality?.(result.data) ?? [];
          if (issues.length === 0) return result.data;
          accepted = result.data;
          if (attempt === 2 || (deadline && deadline - Date.now() < 1500)) {
            this.log.warn('llm.quality_accepted', { schema: req.name, issues: issues.length });
            return result.data;
          }
          feedback = `Your JSON is valid but does not follow these instructions:\n${issues.map((i) => `- ${i}`).join('\n')}`;
        } else {
          feedback = `Your JSON did not match the required schema:\n${formatIssues(result.error)}`;
        }
      }
      this.log.info('llm.retry', { schema: req.name, attempt });
      // Keep audio out of the retry: the first answer already carries the transcript.
      messages = [
        ...req.messages,
        { role: 'assistant', content: text.slice(0, 60_000) },
        { role: 'user', content: `${feedback}\nReturn the corrected JSON object only.` },
      ];
    }
    if (accepted !== undefined) return accepted;
    throw new LlmError('invalid_output', `The model did not return valid ${req.name} JSON after a retry.`);
  }

  private async call(name: string, schema: Record<string, unknown>, messages: ChatMsg[], maxTokens: number, signal?: AbortSignal, deadline?: number) {
    let lastErr: unknown;
    for (const [i, t] of this.targets.entries()) {
      const started = Date.now();
      const remaining = deadline ? deadline - started : undefined;
      if (remaining !== undefined && remaining < 500) {
        lastErr = new LlmError('timeout', 'Out of time');
        break;
      }
      try {
        const res = await this.request(t, name, schema, messages, maxTokens, true, signal, remaining).catch(async (err: unknown) => {
          if (!rejectsResponseFormat(err)) throw err;
          const withSchema: ChatMsg[] = [...messages, { role: 'user', content: `Respond with a JSON object that matches this JSON Schema:\n${JSON.stringify(schema)}` }];
          return this.request(t, name, schema, withSchema, maxTokens, false, signal, remaining);
        });
        const choice = res.choices[0];
        const text = choice?.message?.content ?? '';
        const usage = res.usage as (OpenAI.CompletionUsage & { cost?: number }) | undefined;
        this.log.info('llm.call', {
          purpose: this.purpose,
          schema: name,
          model: res.model ?? t.model,
          ms: Date.now() - started,
          inTokens: usage?.prompt_tokens,
          outTokens: usage?.completion_tokens,
          costUsd: typeof usage?.cost === 'number' ? Number(usage.cost.toFixed(6)) : undefined,
          finish: choice?.finish_reason ?? null,
        });
        if (!text.trim()) throw new LlmError('provider_error', 'Empty completion');
        return { text, finishReason: choice?.finish_reason ?? null };
      } catch (err) {
        lastErr = err instanceof OpenAI.APIUserAbortError && !signal?.aborted ? new LlmError('timeout', 'The model took too long.', err) : err;
        if (signal?.aborted) throw err;
        const more = i < this.targets.length - 1;
        this.log.warn('llm.error', { purpose: this.purpose, schema: name, model: t.model, ...errInfo(err), fallback: more && shouldFallBack(lastErr) });
        if (!(more && shouldFallBack(lastErr))) break;
      }
    }
    throw lastErr instanceof LlmError ? lastErr : new LlmError('provider_error', 'The language model request failed.', lastErr);
  }

  private request(t: Target, name: string, schema: Record<string, unknown>, messages: ChatMsg[], maxTokens: number, strict: boolean, signal?: AbortSignal, timeoutMs?: number) {
    const params: OpenAI.Chat.Completions.ChatCompletionCreateParamsNonStreaming = {
      model: t.model,
      messages: messages as OpenAI.Chat.Completions.ChatCompletionMessageParam[],
      response_format: strict ? { type: 'json_schema', json_schema: { name, strict: true, schema } } : { type: 'json_object' },
      ...(t.provider === 'openai' ? { max_completion_tokens: maxTokens } : { max_tokens: maxTokens }),
    };
    return t.client.chat.completions.create(params, { ...(signal ? { signal } : {}), ...(timeoutMs ? { timeout: timeoutMs } : {}) });
  }
}

export function openAiClient(apiKey: string, baseURL: string, timeoutMs: number): OpenAI {
  return new OpenAI({ apiKey, baseURL, maxRetries: 1, timeout: timeoutMs });
}

export function createLlm(opts: { client: OpenAI | null; provider: string; models: string[]; log: Logger; purpose: string }): OpenAICompatibleLlm {
  const targets: Target[] = opts.client ? opts.models.filter(Boolean).map((model) => ({ client: opts.client!, model, provider: opts.provider })) : [];
  return new OpenAICompatibleLlm(targets, opts.log, opts.purpose);
}
