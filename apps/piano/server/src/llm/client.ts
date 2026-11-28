import OpenAI from 'openai';
import { z } from 'zod';
import type { Config, Provider } from '../config.js';
import { errInfo, type Logger } from '../log.js';

export type ChatMsg = { role: 'system' | 'user' | 'assistant'; content: string };

export type JsonRequest<T> = {
  /** Schema name sent to the provider. */
  name: string;
  /** Structural schema; output that fails it is retried once with the errors. */
  schema: z.ZodType<T>;
  messages: ChatMsg[];
  maxTokens: number;
  /** Softer checks (counts, mix of types). Failing ones trigger one retry, then are accepted. */
  quality?: (value: T) => string[];
  signal?: AbortSignal;
  /** Called after each provider response with token counts (for the spend counter). */
  onUsage?: (u: { model: string; inTokens: number; outTokens: number }) => void;
};

export interface LlmClient {
  readonly configured: boolean;
  completeJson<T>(req: JsonRequest<T>): Promise<T>;
}

export class LlmError extends Error {
  constructor(
    readonly code: 'not_configured' | 'invalid_output' | 'provider_error',
    message: string,
    override readonly cause?: unknown,
  ) {
    super(message);
    this.name = 'LlmError';
  }
}

type ProviderClient = { name: Provider; client: OpenAI; model: string };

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

/** Errors worth trying on the fallback provider (outage, quota, auth, unknown model). */
function shouldFallBack(err: unknown): boolean {
  if (err instanceof OpenAI.APIConnectionError) return true;
  if (err instanceof OpenAI.APIError) {
    const s = err.status ?? 0;
    return s === 401 || s === 402 || s === 403 || s === 404 || s === 408 || s === 429 || s >= 500;
  }
  return err instanceof LlmError && err.code === 'provider_error';
}

function rejectsResponseFormat(err: unknown): boolean {
  return err instanceof OpenAI.APIError && err.status === 400 && /response_format|json_schema|structured/i.test(err.message);
}

export class OpenAICompatibleLlm implements LlmClient {
  constructor(
    private readonly providers: ProviderClient[],
    private readonly log: Logger,
  ) {}

  get configured(): boolean {
    return this.providers.length > 0;
  }

  async completeJson<T>(req: JsonRequest<T>): Promise<T> {
    if (!this.configured) throw new LlmError('not_configured', 'No LLM provider is configured (set OPENROUTER_API_KEY or OPENAI_API_KEY).');
    const jsonSchema = toStrictJsonSchema(req.schema);
    let messages = req.messages;
    let accepted: T | undefined;

    for (let attempt = 1; attempt <= 2; attempt++) {
      const { text, finishReason } = await this.call(req.name, jsonSchema, messages, req.maxTokens, req.signal, req.onUsage);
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
          if (attempt === 2) {
            this.log.warn('llm.quality_accepted', { schema: req.name, issues: issues.length });
            return result.data;
          }
          feedback = `Your JSON is valid but does not follow these instructions:\n${issues.map((i) => `- ${i}`).join('\n')}`;
        } else {
          feedback = `Your JSON did not match the required schema:\n${formatIssues(result.error)}`;
        }
      }
      this.log.info('llm.retry', { schema: req.name, attempt });
      messages = [
        ...req.messages,
        { role: 'assistant', content: text.slice(0, 60_000) },
        { role: 'user', content: `${feedback}\nReturn the corrected JSON object only.` },
      ];
    }
    if (accepted !== undefined) return accepted;
    throw new LlmError('invalid_output', `The model did not return valid ${req.name} JSON after a retry.`);
  }

  private async call(name: string, schema: Record<string, unknown>, messages: ChatMsg[], maxTokens: number, signal?: AbortSignal, onUsage?: JsonRequest<unknown>['onUsage']) {
    let lastErr: unknown;
    for (const [i, p] of this.providers.entries()) {
      const started = Date.now();
      try {
        const res = await this.request(p, name, schema, messages, maxTokens, true, signal).catch(async (err: unknown) => {
          if (!rejectsResponseFormat(err)) throw err;
          // Provider/model without structured outputs: ask for a plain JSON object instead.
          const withSchema: ChatMsg[] = [
            ...messages,
            { role: 'user', content: `Respond with a JSON object that matches this JSON Schema:\n${JSON.stringify(schema)}` },
          ];
          return this.request(p, name, schema, withSchema, maxTokens, false, signal);
        });
        const choice = res.choices[0];
        const text = choice?.message?.content ?? '';
        this.log.info('llm.call', {
          schema: name,
          provider: p.name,
          model: res.model ?? p.model,
          ms: Date.now() - started,
          inTokens: res.usage?.prompt_tokens,
          outTokens: res.usage?.completion_tokens,
          finish: choice?.finish_reason ?? null,
        });
        onUsage?.({ model: p.model, inTokens: res.usage?.prompt_tokens ?? 0, outTokens: res.usage?.completion_tokens ?? 0 });
        if (!text.trim()) throw new LlmError('provider_error', 'Empty completion');
        return { text, finishReason: choice?.finish_reason ?? null };
      } catch (err) {
        lastErr = err;
        if (signal?.aborted) throw err;
        const more = i < this.providers.length - 1;
        this.log.warn('llm.error', { schema: name, provider: p.name, ...errInfo(err), fallback: more && shouldFallBack(err) });
        if (!(more && shouldFallBack(err))) break;
      }
    }
    throw lastErr instanceof LlmError ? lastErr : new LlmError('provider_error', 'The language model request failed.', lastErr);
  }

  private request(p: ProviderClient, name: string, schema: Record<string, unknown>, messages: ChatMsg[], maxTokens: number, strict: boolean, signal?: AbortSignal) {
    const params: OpenAI.Chat.Completions.ChatCompletionCreateParamsNonStreaming = {
      model: p.model,
      messages,
      response_format: strict
        ? { type: 'json_schema', json_schema: { name, strict: true, schema } }
        : { type: 'json_object' },
      // OpenAI's current models take max_completion_tokens; OpenRouter accepts max_tokens for every model.
      ...(p.name === 'openai' ? { max_completion_tokens: maxTokens } : { max_tokens: maxTokens }),
      // GPT-5 nano (fallback) is a reasoning model: keep it to a minimal effort for one sentence.
      ...(/gpt-5/.test(p.model) ? (p.name === 'openai' ? { reasoning_effort: 'minimal' as const } : ({ reasoning: { effort: 'minimal' } } as object)) : {}),
    };
    return p.client.chat.completions.create(params, signal ? { signal } : undefined);
  }
}

/** Primary model, then a fallback model on the same provider (OpenRouter: Flash-Lite, then GPT-5 nano). */
export function createLlm(config: Config, log: Logger): OpenAICompatibleLlm {
  const providers: ProviderClient[] = [];
  const apiKey = config.keys[config.llm.provider];
  if (apiKey) {
    const client = new OpenAI({ apiKey, baseURL: config.baseUrls[config.llm.provider], maxRetries: 1, timeout: config.llm.timeoutMs });
    providers.push({ name: config.llm.provider, model: config.llm.model, client });
    if (config.llm.fallbackModel && config.llm.fallbackModel !== config.llm.model) providers.push({ name: config.llm.provider, model: config.llm.fallbackModel, client });
  }
  return new OpenAICompatibleLlm(providers, log);
}
