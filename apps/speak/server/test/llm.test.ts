import OpenAI from 'openai';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { OpenAICompatibleLlm, parseJsonLoose, toStrictJsonSchema, LlmError } from '../src/llm/client.js';
import { silentLogger } from '../src/log.js';

type Reply = string | Error;

/** A stand-in for the OpenAI SDK client that returns canned completions in order. */
function fakeClient(replies: Reply[]) {
  const calls: { messages: { role: string; content: string }[]; response_format?: unknown }[] = [];
  const client = {
    chat: {
      completions: {
        create: async (params: { messages: { role: string; content: string }[]; response_format?: unknown }) => {
          calls.push(params);
          const next = replies.shift();
          if (next === undefined) throw new Error('no more replies');
          if (next instanceof Error) throw next;
          return { model: 'fake', choices: [{ message: { content: next }, finish_reason: 'stop' }], usage: { prompt_tokens: 1, completion_tokens: 1 } };
        },
      },
    },
  };
  return { client: client as unknown as OpenAI, calls };
}

const Schema = z.object({ title: z.string().min(1), count: z.number().int().min(1).max(5), items: z.array(z.string()).max(3) });

describe('toStrictJsonSchema', () => {
  it('closes every object, requires every field and strips constraints', () => {
    const s = toStrictJsonSchema(z.object({ a: z.string().min(2), b: z.object({ c: z.number().max(3).nullable() }), d: z.array(z.string()).max(2) }));
    expect(s.additionalProperties).toBe(false);
    expect(s.required).toEqual(['a', 'b', 'd']);
    const json = JSON.stringify(s);
    expect(json).not.toMatch(/minLength|maxItems|maximum|\$schema/);
    const b = (s.properties as Record<string, Record<string, unknown>>).b!;
    expect(b.additionalProperties).toBe(false);
    expect(b.required).toEqual(['c']);
  });
});

describe('parseJsonLoose', () => {
  it('accepts fenced or padded JSON', () => {
    expect(parseJsonLoose('```json\n{"a":1}\n```')).toEqual({ ok: true, value: { a: 1 } });
    expect(parseJsonLoose('Here you go: {"a":2} thanks')).toEqual({ ok: true, value: { a: 2 } });
    expect(parseJsonLoose('nope').ok).toBe(false);
  });
});

describe('completeJson', () => {
  const req = { name: 'test', schema: Schema, messages: [{ role: 'user' as const, content: 'go' }], maxTokens: 100 };

  it('returns valid output on the first try with a strict json_schema format', async () => {
    const { client, calls } = fakeClient([JSON.stringify({ title: 'T', count: 2, items: [] })]);
    const llm = new OpenAICompatibleLlm([{ provider: 'openrouter', client, model: 'm' }], silentLogger, 'test');
    await expect(llm.completeJson(req)).resolves.toEqual({ title: 'T', count: 2, items: [] });
    expect(calls).toHaveLength(1);
    expect(calls[0]!.response_format).toMatchObject({ type: 'json_schema', json_schema: { name: 'test', strict: true } });
  });

  it('retries once with the validation error', async () => {
    const { client, calls } = fakeClient([JSON.stringify({ title: '', count: 9, items: [] }), JSON.stringify({ title: 'Fixed', count: 3, items: ['x'] })]);
    const llm = new OpenAICompatibleLlm([{ provider: 'openrouter', client, model: 'm' }], silentLogger, 'test');
    await expect(llm.completeJson(req)).resolves.toEqual({ title: 'Fixed', count: 3, items: ['x'] });
    expect(calls).toHaveLength(2);
    const feedback = calls[1]!.messages.at(-1)!.content;
    expect(feedback).toContain('did not match the required schema');
    expect(feedback).toContain('count');
  });

  it('gives up after one retry', async () => {
    const { client } = fakeClient(['not json', 'still not json']);
    const llm = new OpenAICompatibleLlm([{ provider: 'openrouter', client, model: 'm' }], silentLogger, 'test');
    await expect(llm.completeJson(req)).rejects.toBeInstanceOf(LlmError);
  });

  it('uses quality feedback for one retry, then accepts', async () => {
    const { client, calls } = fakeClient([JSON.stringify({ title: 'A', count: 1, items: [] }), JSON.stringify({ title: 'A', count: 1, items: [] })]);
    const llm = new OpenAICompatibleLlm([{ provider: 'openrouter', client, model: 'm' }], silentLogger, 'test');
    const out = await llm.completeJson({ ...req, quality: (v) => (v.items.length ? [] : ['add an item']) });
    expect(out.title).toBe('A');
    expect(calls).toHaveLength(2);
    expect(calls[1]!.messages.at(-1)!.content).toContain('add an item');
  });

  it('falls back to the second model when the first is down', async () => {
    const down = new OpenAI.APIConnectionError({ message: 'connection refused' });
    const primary = fakeClient([down]);
    const fallback = fakeClient([JSON.stringify({ title: 'From fallback', count: 1, items: [] })]);
    const llm = new OpenAICompatibleLlm(
      [
        { provider: 'openrouter', client: primary.client, model: 'a' },
        { provider: 'openrouter', client: fallback.client, model: 'b' },
      ],
      silentLogger,
      'test',
    );
    await expect(llm.completeJson(req)).resolves.toMatchObject({ title: 'From fallback' });
  });

  it('reports not_configured without providers', async () => {
    const llm = new OpenAICompatibleLlm([], silentLogger, 'test');
    expect(llm.configured).toBe(false);
    await expect(llm.completeJson(req)).rejects.toMatchObject({ code: 'not_configured' });
  });
});
