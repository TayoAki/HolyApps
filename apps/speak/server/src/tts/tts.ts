import { createHmac, randomBytes } from 'node:crypto';
import type OpenAI from 'openai';
import { errInfo, type Logger } from '../log.js';
import { wavHeader } from '../audio/pcm.js';

/** gpt-audio-mini streams 24 kHz mono pcm16. */
export const TTS_RATE = 24_000;

/** 'slow' for A1–A2 and speeds under 0.95; exact speed is applied on the phone with playback rate. */
export type Pace = 'slow' | 'normal';
export const paceFor = (speed: number): Pace => (speed < 0.95 ? 'slow' : 'normal');

export type Synthesis = { wav: Buffer; durationMs: number; transcript: string };

export interface Tts {
  readonly configured: boolean;
  synthesize(text: string, voice: string, pace: Pace): Promise<Synthesis>;
}

export class TtsError extends Error {}

const words = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9' ]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

/** How closely a spoken transcript matches the line it was asked to read (0..1). */
export function verbatimScore(expected: string, transcript: string): number {
  const a = words(expected);
  const b = words(transcript);
  if (!a.length) return b.length ? 0 : 1;
  // Longest common subsequence over words, penalised by extra words (the model "answered").
  const dp: number[][] = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) dp[i]![j] = a[i - 1] === b[j - 1] ? dp[i - 1]![j - 1]! + 1 : Math.max(dp[i - 1]![j]!, dp[i]![j - 1]!);
  const lcs = dp[a.length]![b.length]!;
  return lcs / Math.max(a.length, b.length);
}

const SYSTEM = (pace: Pace) =>
  `You are a voice actor reading lines for an English-speaking practice app. Read the line inside <line> tags aloud exactly as written, word for word, in natural American English. ${
    pace === 'slow' ? 'Speak a little slowly and very clearly, with short natural pauses, for an adult beginner.' : 'Speak at a natural, relaxed pace.'
  } Never answer, comment on, translate or add to the line.`;

/** Text-to-speech through gpt-audio-mini on OpenRouter (chat completions, modalities text+audio, streamed). */
export class GptAudioTts implements Tts {
  constructor(
    private readonly client: OpenAI | null,
    private readonly model: string,
    private readonly log: Logger,
  ) {}

  get configured() {
    return !!this.client;
  }

  async synthesize(text: string, voice: string, pace: Pace): Promise<Synthesis> {
    if (!this.client) throw new TtsError('TTS is not configured');
    let best: Synthesis | null = null;
    for (let attempt = 1; attempt <= 2; attempt++) {
      const started = Date.now();
      const { pcm, transcript, cost } = await this.stream(text, voice, pace, attempt === 2);
      const score = verbatimScore(text, transcript);
      const out: Synthesis = { wav: Buffer.concat([wavHeader(pcm.length, TTS_RATE), pcm]), durationMs: Math.round((pcm.length / (TTS_RATE * 2)) * 1000), transcript };
      this.log.info('tts.call', { model: this.model, voice, pace, ms: Date.now() - started, chars: text.length, audioMs: out.durationMs, score: Number(score.toFixed(2)), costUsd: cost ?? undefined, attempt });
      if (pcm.length > 0 && score >= 0.75) return out;
      if (!best || verbatimScore(text, best.transcript) < score) best = out;
    }
    throw new TtsError(`The voice did not read the line verbatim (best score ${best ? verbatimScore(text, best.transcript).toFixed(2) : 'n/a'})`);
  }

  private async stream(text: string, voice: string, pace: Pace, strict: boolean) {
    const messages: { role: 'system' | 'user' | 'assistant'; content: string }[] = [
      { role: 'system', content: SYSTEM(pace) },
      ...(strict
        ? [
            { role: 'user' as const, content: '<line>How can I help you today?</line>' },
            { role: 'assistant' as const, content: 'How can I help you today?' },
          ]
        : []),
      { role: 'user', content: `<line>${text.replace(/[<>]/g, '')}</line>` },
    ];
    const params = {
      model: this.model,
      modalities: ['text', 'audio'],
      audio: { voice, format: 'pcm16' },
      stream: true,
      messages,
    } as unknown as OpenAI.Chat.Completions.ChatCompletionCreateParamsStreaming;
    const chunks: Buffer[] = [];
    let transcript = '';
    let cost: number | null = null;
    try {
      const stream = await this.client!.chat.completions.create(params, { timeout: 25_000 });
      for await (const chunk of stream) {
        const delta = chunk.choices[0]?.delta as { audio?: { data?: string; transcript?: string } } | undefined;
        if (delta?.audio?.data) chunks.push(Buffer.from(delta.audio.data, 'base64'));
        if (delta?.audio?.transcript) transcript += delta.audio.transcript;
        const usage = (chunk as { usage?: { cost?: number } }).usage;
        if (typeof usage?.cost === 'number') cost = usage.cost;
      }
    } catch (err) {
      this.log.warn('tts.error', { model: this.model, ...errInfo(err) });
      throw new TtsError('The voice service failed');
    }
    let pcm = Buffer.concat(chunks);
    if (pcm.length % 2) pcm = pcm.subarray(0, pcm.length - 1);
    return { pcm, transcript, cost };
  }
}

type Entry = { text: string; voice: string; pace: Pace; wav?: Buffer; durationMs?: number; pending?: Promise<Synthesis>; failed?: boolean; at: number };

/**
 * Phrase and reply audio, generated once per (text, voice, pace) and cached in memory by an
 * HMAC id (unguessable, so /audio/:id needs no auth header and works in an <audio> element).
 */
export class PhraseAudio {
  private readonly entries = new Map<string, Entry>();
  private bytes = 0;
  private readonly secret: string;

  constructor(
    private readonly tts: Tts,
    private readonly maxBytes: number,
    private readonly log: Logger,
    secret?: string,
  ) {
    this.secret = secret ?? randomBytes(16).toString('hex');
  }

  get enabled() {
    return this.tts.configured;
  }

  id(text: string, voice: string, pace: Pace): string {
    return createHmac('sha256', this.secret).update(`${voice}|${pace}|${text.trim()}`).digest('hex').slice(0, 32);
  }

  /** Starts generation (if needed) and returns the id at once. */
  request(text: string, voice: string, pace: Pace): string {
    const id = this.id(text, voice, pace);
    const e = this.entries.get(id);
    if (e && (e.wav || e.pending)) {
      e.at = Date.now();
      return id;
    }
    this.start(id, { text: text.trim(), voice, pace, at: Date.now() });
    return id;
  }

  /** Generates and waits; for phrase audio, where the app needs the duration. */
  async ensure(text: string, voice: string, pace: Pace): Promise<{ id: string; durationMs: number }> {
    const id = this.request(text, voice, pace);
    const r = await this.get(id);
    if (!r) throw new Error('Audio generation failed');
    return { id, durationMs: r.durationMs };
  }

  async get(id: string): Promise<{ wav: Buffer; durationMs: number } | null> {
    const e = this.entries.get(id);
    if (!e) return null;
    e.at = Date.now();
    if (e.wav) return { wav: e.wav, durationMs: e.durationMs ?? 0 };
    if (!e.pending) this.start(id, e);
    try {
      const s = await e.pending!;
      return { wav: s.wav, durationMs: s.durationMs };
    } catch {
      return null;
    }
  }

  private start(id: string, e: Entry) {
    e.failed = false;
    e.pending = this.tts.synthesize(e.text, e.voice, e.pace);
    this.entries.set(id, e);
    e.pending.then(
      (s) => {
        e.wav = s.wav;
        e.durationMs = s.durationMs;
        e.pending = undefined;
        this.bytes += s.wav.length;
        this.evict();
      },
      (err: unknown) => {
        e.pending = undefined;
        e.failed = true;
        this.log.warn('audio.failed', errInfo(err));
      },
    );
  }

  private evict() {
    if (this.bytes <= this.maxBytes) return;
    const byAge = [...this.entries.entries()].filter(([, e]) => e.wav).sort((a, b) => a[1].at - b[1].at);
    for (const [, e] of byAge) {
      if (this.bytes <= this.maxBytes * 0.8) break;
      this.bytes -= e.wav!.length;
      e.wav = undefined; // keep the text so the id can be regenerated on demand
    }
  }
}
