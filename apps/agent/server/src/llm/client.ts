import OpenAI from 'openai';
import { z } from 'zod';
import { MODEL_PRICES } from '../config.js';
import type { Store } from '../db/store.js';
import { errInfo, type Logger } from '../log.js';

export type ChatMessage = OpenAI.Chat.Completions.ChatCompletionMessageParam;
export type ToolDef = OpenAI.Chat.Completions.ChatCompletionFunctionTool;
export type ToolCallMsg = { id: string; type: 'function'; function: { name: string; arguments: string } };
export type Annotation = { type: string; url_citation?: { url: string; title?: string; content?: string } };

export type CallContext = { purpose: string; userId?: string | null; taskId?: string | null; runId?: string | null };

export type ChatRequest = {
  ctx: CallContext;
  /** Tried in order; the next one is used when a provider fails (outage, quota, unknown model). */
  models: string[];
  messages: ChatMessage[];
  tools?: ToolDef[];
  toolChoice?: 'auto' | 'required' | { type: 'function'; function: { name: string } };
  maxTokens: number;
  responseFormat?: { type: 'json_schema'; json_schema: { name: string; strict: boolean; schema: Record<string, unknown> } } | { type: 'json_object' };
  temperature?: number;
  /** Reasoning effort for models that think before answering (OpenRouter `reasoning.effort`). */
  reasoningEffort?: ReasoningEffort;
  signal?: AbortSignal;
};

export type ReasoningEffort = 'none' | 'low' | 'medium' | 'high';

export type ChatResult = {
  content: string | null;
  toolCalls: ToolCallMsg[];
  annotations: Annotation[];
  citations: string[];
  finishReason: string | null;
  model: string;
  usage: { inTokens: number; outTokens: number; costUsd: number };
};

/** The one interface every model call goes through. Tests pass a fake. */
export interface ModelClient {
  readonly configured: boolean;
  chat(req: ChatRequest): Promise<ChatResult>;
}

export class LlmError extends Error {
  constructor(
    readonly code: 'not_configured' | 'invalid_output' | 'provider_error' | 'busy',
    message: string,
    override readonly cause?: unknown,
  ) {
    super(message);
    this.name = 'LlmError';
  }
}

/* ------------------------------------------------------------ spend guard */

export const utcDay = (t = Date.now()) => new Date(t).toISOString().slice(0, 10);

/**
 * Global spend cap (OPENROUTER_DAILY_USD_CAP): every call's cost is logged in `llm_calls`
 * against its task; when today's total reaches the cap, new model calls are refused with
 * "Service busy, try later", on top of each task's own credit ceiling.
 */
export class SpendGuard {
  constructor(
    private readonly store: Store,
    private readonly capUsd: number,
    private readonly now: () => number = Date.now,
  ) {}

  spentToday(): number {
    return this.store.spendForDay(utcDay(this.now()));
  }

  available(): boolean {
    return this.capUsd <= 0 ? false : this.spentToday() < this.capUsd;
  }

  assertAvailable() {
    if (!this.available()) throw new LlmError('busy', 'Service busy, try later.');
  }

  record(ctx: CallContext, model: string, usage: ChatResult['usage'], ms: number) {
    this.store.insertLlmCall({
      day: utcDay(this.now()),
      user_id: ctx.userId ?? null,
      task_id: ctx.taskId ?? null,
      run_id: ctx.runId ?? null,
      purpose: ctx.purpose,
      model,
      in_tokens: usage.inTokens,
      out_tokens: usage.outTokens,
      cost_usd: usage.costUsd,
      ms,
    });
  }
}

/** Wraps any client with the cap check and per-call cost logging. */
export class GuardedModelClient implements ModelClient {
  constructor(
    private readonly inner: ModelClient,
    private readonly guard: SpendGuard,
    private readonly log: Logger,
  ) {}

  get configured() {
    return this.inner.configured;
  }

  async chat(req: ChatRequest): Promise<ChatResult> {
    this.guard.assertAvailable();
    const started = Date.now();
    const res = await this.inner.chat(req);
    const ms = Date.now() - started;
    this.guard.record(req.ctx, res.model, res.usage, ms);
    this.log.info('llm.call', {
      purpose: req.ctx.purpose,
      model: res.model,
      ms,
      inTokens: res.usage.inTokens,
      outTokens: res.usage.outTokens,
      usd: Number(res.usage.costUsd.toFixed(6)),
      run: req.ctx.runId ?? null,
      finish: res.finishReason,
    });
    return res;
  }
}

/* ------------------------------------------------------------ real client */

export function estimateCost(model: string, inTokens: number, outTokens: number): number {
  const p = MODEL_PRICES[model] ?? MODEL_PRICES[model.replace(/:.*$/, '')];
  if (!p) return (inTokens * 2 + outTokens * 10) / 1e6; // unknown model: assume a pricey one
  return (inTokens * p.in + outTokens * p.out) / 1e6 + (p.request ?? 0);
}

function shouldFallBack(err: unknown): boolean {
  if (err instanceof OpenAI.APIConnectionError) return true;
  if (err instanceof OpenAI.APIError) {
    const s = err.status ?? 0;
    return s === 401 || s === 402 || s === 403 || s === 404 || s === 408 || s === 429 || s >= 500;
  }
  return err instanceof LlmError && err.code === 'provider_error';
}

/** OpenAI-compatible client (OpenRouter by default; OpenAI direct with LLM_PROVIDER=openai). */
export class OpenAICompatibleClient implements ModelClient {
  private readonly client: OpenAI | null;

  constructor(
    opts: { apiKey?: string; baseUrl: string; timeoutMs: number; provider: 'openrouter' | 'openai' },
    private readonly log: Logger,
  ) {
    this.provider = opts.provider;
    this.client = opts.apiKey ? new OpenAI({ apiKey: opts.apiKey, baseURL: opts.baseUrl, maxRetries: 1, timeout: opts.timeoutMs }) : null;
  }

  private readonly provider: 'openrouter' | 'openai';

  get configured() {
    return !!this.client;
  }

  async chat(req: ChatRequest): Promise<ChatResult> {
    if (!this.client) throw new LlmError('not_configured', 'No model provider is configured (set OPENROUTER_API_KEY).');
    let lastErr: unknown;
    for (const [i, model] of req.models.entries()) {
      try {
        const id = this.provider === 'openai' ? model.replace(/^openai\//, '') : model;
        const params: Record<string, unknown> = {
          model: id,
          messages: req.messages,
          ...(req.tools?.length ? { tools: req.tools, tool_choice: req.toolChoice ?? 'auto', parallel_tool_calls: true } : {}),
          ...(req.responseFormat ? { response_format: req.responseFormat } : {}),
          ...(req.temperature !== undefined ? { temperature: req.temperature } : {}),
          ...(req.reasoningEffort ? (this.provider === 'openai' ? { reasoning_effort: req.reasoningEffort } : { reasoning: { effort: req.reasoningEffort } }) : {}),
          ...(this.provider === 'openai' ? { max_completion_tokens: req.maxTokens } : { max_tokens: req.maxTokens, usage: { include: true } }),
        };
        const res = (await this.client.chat.completions.create(params as never, req.signal ? { signal: req.signal } : undefined)) as unknown as OpenAI.Chat.Completions.ChatCompletion & {
          usage?: { prompt_tokens?: number; completion_tokens?: number; cost?: number };
          citations?: string[];
        };
        const choice = res.choices[0];
        const msg = choice?.message as (OpenAI.Chat.Completions.ChatCompletionMessage & { annotations?: Annotation[] }) | undefined;
        const inTokens = res.usage?.prompt_tokens ?? 0;
        const outTokens = res.usage?.completion_tokens ?? 0;
        const reported = typeof res.usage?.cost === 'number' ? res.usage.cost : null;
        const toolCalls = (msg?.tool_calls ?? []).filter((t): t is OpenAI.Chat.Completions.ChatCompletionMessageFunctionToolCall => t.type === 'function') as ToolCallMsg[];
        if (!msg || (!msg.content?.trim() && toolCalls.length === 0)) throw new LlmError('provider_error', 'Empty completion');
        return {
          content: msg.content ?? null,
          toolCalls,
          annotations: msg.annotations ?? [],
          citations: res.citations ?? [],
          finishReason: choice?.finish_reason ?? null,
          model: res.model ?? model,
          usage: { inTokens, outTokens, costUsd: reported ?? estimateCost(model, inTokens, outTokens) },
        };
      } catch (err) {
        lastErr = err;
        if (req.signal?.aborted) throw err;
        const more = i < req.models.length - 1;
        this.log.warn('llm.error', { purpose: req.ctx.purpose, model, ...errInfo(err), fallback: more && shouldFallBack(err) });
        if (!(more && shouldFallBack(err))) break;
      }
    }
    throw lastErr instanceof LlmError ? lastErr : new LlmError('provider_error', 'The model request failed.', lastErr);
  }
}

/* ------------------------------------------------------- structured JSON */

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

/** Loose JSON Schema for tool parameters (validation happens in zod, with errors fed back). */
export function toToolJsonSchema(schema: z.ZodType): Record<string, unknown> {
  const raw = z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any' }) as Record<string, unknown>;
  delete raw.$schema;
  return raw;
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

export type JsonRequest<T> = {
  ctx: CallContext;
  models: string[];
  name: string;
  schema: z.ZodType<T>;
  messages: ChatMessage[];
  maxTokens: number;
  quality?: (value: T) => string[];
  reasoningEffort?: ReasoningEffort;
  signal?: AbortSignal;
};

/** Strict JSON from the model, validated with zod and retried once with the errors (as Kept does). */
export async function completeJson<T>(client: ModelClient, req: JsonRequest<T>): Promise<{ value: T; costUsd: number }> {
  const jsonSchema = toStrictJsonSchema(req.schema);
  let messages = req.messages;
  let accepted: T | undefined;
  let costUsd = 0;
  for (let attempt = 1; attempt <= 2; attempt++) {
    const res = await client.chat({
      ctx: req.ctx,
      models: req.models,
      messages,
      maxTokens: req.maxTokens,
      responseFormat: { type: 'json_schema', json_schema: { name: req.name, strict: true, schema: jsonSchema } },
      ...(req.reasoningEffort ? { reasoningEffort: req.reasoningEffort } : {}),
      ...(req.signal ? { signal: req.signal } : {}),
    });
    costUsd += res.usage.costUsd;
    const text = res.content ?? '';
    let feedback: string;
    const parsed = parseJsonLoose(text);
    if (!parsed.ok) {
      feedback =
        res.finishReason === 'length'
          ? 'Your reply was cut off before the JSON ended. Reply again with the complete JSON object, written more concisely.'
          : 'Your reply was not valid JSON. Reply again with only the JSON object.';
    } else {
      const result = req.schema.safeParse(parsed.value);
      if (result.success) {
        const issues = req.quality?.(result.data) ?? [];
        if (issues.length === 0) return { value: result.data, costUsd };
        accepted = result.data;
        if (attempt === 2) return { value: result.data, costUsd };
        feedback = `Your JSON is valid but does not follow these instructions:\n${issues.map((i) => `- ${i}`).join('\n')}`;
      } else {
        feedback = `Your JSON did not match the required schema:\n${formatIssues(result.error)}`;
      }
    }
    messages = [...req.messages, { role: 'assistant', content: text.slice(0, 60_000) }, { role: 'user', content: `${feedback}\nReturn the corrected JSON object only.` }];
  }
  if (accepted !== undefined) return { value: accepted, costUsd };
  throw new LlmError('invalid_output', `The model did not return valid ${req.name} JSON after a retry.`);
}
