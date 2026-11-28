import type { JsonRequest, LlmClient } from '../src/llm/client.js';
import type { Pace, Synthesis, Tts } from '../src/tts/tts.js';
import { wavHeader } from '../src/audio/pcm.js';
import type { TurnOutput } from '../src/talk/sessions.js';

type Handler = (req: JsonRequest<unknown>) => unknown;

/** LLM stand-in: answers per schema name, validating like the real client does. */
export class FakeLlm implements LlmClient {
  readonly configured = true;
  readonly calls: JsonRequest<unknown>[] = [];
  constructor(private readonly handlers: Record<string, Handler>) {}
  async completeJson<T>(req: JsonRequest<T>): Promise<T> {
    this.calls.push(req as JsonRequest<unknown>);
    const h = this.handlers[req.name];
    if (!h) throw new Error(`FakeLlm has no handler for ${req.name}`);
    return req.schema.parse(await h(req as JsonRequest<unknown>));
  }
  names() {
    return this.calls.map((c) => c.name);
  }
}

export class FakeTts implements Tts {
  readonly configured = true;
  readonly calls: { text: string; voice: string; pace: Pace }[] = [];
  async synthesize(text: string, voice: string, pace: Pace): Promise<Synthesis> {
    this.calls.push({ text, voice, pace });
    const pcm = Buffer.alloc(24_000 * 2); // one second of silence at 24 kHz
    return { wav: Buffer.concat([wavHeader(pcm.length, 24_000), pcm]), durationMs: 1000, transcript: text };
  }
}

/** A mono 16 kHz WAV: `voiced` seconds of a 220 Hz tone (loud enough to count as voice), then silence. */
export function makeWav(voiced: number, silence = 0, amp = 6000): Buffer {
  const rate = 16_000;
  const n = Math.round((voiced + silence) * rate);
  const pcm = Buffer.alloc(n * 2);
  for (let i = 0; i < Math.round(voiced * rate); i++) pcm.writeInt16LE(Math.round(Math.sin((2 * Math.PI * 220 * i) / rate) * amp), i * 2);
  return Buffer.concat([wavHeader(pcm.length, rate), pcm]);
}

export function turnOut(over: Partial<TurnOutput> = {}): TurnOutput {
  return {
    learner: { text: 'Hello', langs: ['en'] },
    heardSpeech: true,
    complete: true,
    askedForTime: false,
    lifeline: null,
    lifelineSaidBack: false,
    correction: null,
    hint: [],
    tasksDone: [],
    end: null,
    reply: 'Hi! How can I help?',
    replyNative: '¡Hola! ¿En qué te ayudo?',
    ...over,
  };
}

export function form(fields: Record<string, string>, audio?: Buffer): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.append(k, v);
  if (audio) fd.append('audio', new Blob([new Uint8Array(audio)], { type: 'audio/wav' }), 'turn.wav');
  return fd;
}
