import OpenAI from 'openai';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { completeJson, estimateCost, GuardedModelClient, LlmError, OpenAICompatibleClient, SpendGuard, toStrictJsonSchema, utcDay } from '../src/llm/client.js';
import { Store } from '../src/db/store.js';
import { silentLogger } from '../src/log.js';
import { loadConfig } from '../src/config.js';
import { FakeModel } from './helpers.js';

describe('structured JSON', () => {
  const Schema = z.object({ title: z.string().min(3), n: z.number().int() });

  it('retries once with the validation errors, then succeeds', async () => {
    const model = new FakeModel({ plan: (req, n) => (n === 1 ? { content: '{"title":"x","n":1.5}' } : (expect(String(req.messages.at(-1)!.content)).toContain('did not match'), { content: '```json\n{"title":"Okay","n":2}\n```' })) });
    const r = await completeJson(model, { ctx: { purpose: 'plan' }, models: ['m'], name: 't', schema: Schema, messages: [{ role: 'user', content: 'go' }], maxTokens: 100 });
    expect(r.value).toEqual({ title: 'Okay', n: 2 });
    expect(r.costUsd).toBeCloseTo(0.004);
  });

  it('gives up after one retry', async () => {
    const model = new FakeModel({ plan: () => ({ content: 'not json' }) });
    await expect(completeJson(model, { ctx: { purpose: 'plan' }, models: ['m'], name: 't', schema: Schema, messages: [], maxTokens: 10 })).rejects.toBeInstanceOf(LlmError);
  });

  it('makes a strict schema: closed objects, everything required, no numeric constraints', () => {
    const s = toStrictJsonSchema(z.object({ a: z.string().max(3), b: z.object({ c: z.number().min(1) }).optional() })) as { additionalProperties: boolean; required: string[]; properties: Record<string, { maxLength?: number }> };
    expect(s.additionalProperties).toBe(false);
    expect(s.required).toEqual(['a', 'b']);
    expect(s.properties.a!.maxLength).toBeUndefined();
  });
});

describe('spend guard (OPENROUTER_DAILY_USD_CAP)', () => {
  it('logs every call’s cost and refuses calls once today’s total reaches the cap', async () => {
    const store = Store.open(':memory:');
    const guard = new SpendGuard(store, 0.005);
    const model = new GuardedModelClient(new FakeModel({ run: () => ({ content: 'x', costUsd: 0.003 }) }), guard, silentLogger);
    await model.chat({ ctx: { purpose: 'run', runId: 'r1', taskId: 't1' }, models: ['openai/gpt-6.1-terra'], messages: [], maxTokens: 10 });
    expect(guard.spentToday()).toBeCloseTo(0.003);
    await model.chat({ ctx: { purpose: 'run' }, models: ['m'], messages: [], maxTokens: 10 });
    await expect(model.chat({ ctx: { purpose: 'run' }, models: ['m'], messages: [], maxTokens: 10 })).rejects.toMatchObject({ code: 'busy' });
    const rows = store.sql.all<{ purpose: string; run_id: string | null; day: string }>('SELECT purpose, run_id, day FROM llm_calls');
    expect(rows[0]).toEqual({ purpose: 'run', run_id: 'r1', day: utcDay() });
  });

  it('a cap of 0 turns AI off', () => {
    expect(new SpendGuard(Store.open(':memory:'), 0).available()).toBe(false);
  });

  it('estimates cost from the price table when a response has none', () => {
    expect(estimateCost('openai/gpt-6-luna', 10_000, 2_000)).toBeCloseTo(0.002);
    expect(estimateCost('perplexity/sonar', 1000, 500)).toBeCloseTo(0.0065);
  });
});

describe('OpenAI-compatible client', () => {
  it('falls back to the next model on a provider error and reads the reported cost', async () => {
    const c = new OpenAICompatibleClient({ apiKey: 'k', baseUrl: 'http://x', timeoutMs: 1000, provider: 'openrouter' }, silentLogger);
    const seen: string[] = [];
    (c as unknown as { client: { chat: { completions: { create: (p: { model: string }) => Promise<unknown> } } } }).client = {
      chat: {
        completions: {
          create: async (p) => {
            seen.push(p.model);
            if (p.model === 'anthropic/claude-sonnet-5.5') throw new OpenAI.APIError(503, { error: { message: 'down' } }, 'down', new Headers());
            return { model: p.model, choices: [{ message: { role: 'assistant', content: 'hi' }, finish_reason: 'stop' }], usage: { prompt_tokens: 10, completion_tokens: 5, cost: 0.0123 } };
          },
        },
      },
    };
    const r = await c.chat({ ctx: { purpose: 'run' }, models: ['anthropic/claude-sonnet-5.5', 'openai/gpt-6.2-sol'], messages: [], maxTokens: 10 });
    expect(seen).toEqual(['anthropic/claude-sonnet-5.5', 'openai/gpt-6.2-sol']);
    expect(r.usage.costUsd).toBe(0.0123);
  });

  it('every model id comes from config', () => {
    const cfg = loadConfig({ MODEL_FAST: 'x/y' });
    expect(cfg.llm.modeModels).toEqual({ auto: ['openai/gpt-6.1-terra'], fast: ['x/y'], best: ['anthropic/claude-sonnet-5.5', 'openai/gpt-6.2-sol'] });
    expect(cfg.llm.models.search).toBe('perplexity/sonar');
  });
});

describe('privacy routing', () => {
  it("keeps the user's own files on OpenAI models: Best with files runs on its OpenAI fallback", async () => {
    const { runModelsFor } = await import('../src/agent/runtime.js');
    const cfg = loadConfig({});
    expect(runModelsFor(cfg, 'best', false)).toEqual(['anthropic/claude-sonnet-5.5', 'openai/gpt-6.2-sol']);
    expect(runModelsFor(cfg, 'best', true)).toEqual(['openai/gpt-6.2-sol']);
    expect(runModelsFor(cfg, 'auto', true)).toEqual(['openai/gpt-6.1-terra']);
    // A non-OpenAI override with files falls back to the Auto chain's OpenAI model.
    expect(runModelsFor(loadConfig({ MODEL_FAST: 'x/y' }), 'fast', true)).toEqual(['openai/gpt-6.1-terra']);
  });
});

describe('planner speed', () => {
  it('sends the planner reasoning effort (OpenRouter reasoning.effort; none by default)', async () => {
    expect(loadConfig({}).llm.planReasoningEffort).toBe('none');
    const c = new OpenAICompatibleClient({ apiKey: 'k', baseUrl: 'http://x', timeoutMs: 1000, provider: 'openrouter' }, silentLogger);
    const bodies: Record<string, unknown>[] = [];
    (c as unknown as { client: unknown }).client = {
      chat: { completions: { create: async (p: Record<string, unknown>) => (bodies.push(p), { model: 'm', choices: [{ message: { role: 'assistant', content: '{"title":"Okay","n":1}' }, finish_reason: 'stop' }], usage: { prompt_tokens: 1, completion_tokens: 1, cost: 0.001 } }) } },
    };
    await completeJson(c, { ctx: { purpose: 'plan' }, models: ['m'], name: 't', schema: z.object({ title: z.string(), n: z.number() }), messages: [], maxTokens: 50, reasoningEffort: 'none' });
    expect(bodies[0]!.reasoning).toEqual({ effort: 'none' });
    await c.chat({ ctx: { purpose: 'run' }, models: ['m'], messages: [], maxTokens: 10 });
    expect(bodies[1]!.reasoning).toBeUndefined();
  });
});
