import { createReadStream } from 'node:fs';
import OpenAI from 'openai';
import type { Config, Provider } from '../config.js';
import type { RawSegment } from '../audio/merge.js';

export type TranscribeOptions = {
  /** ISO-639-1 hint, e.g. "en". */
  language?: string;
  /** Vocabulary/style hint for Whisper-family models. */
  prompt?: string;
  signal?: AbortSignal;
};

export type ChunkTranscription = { segments: RawSegment[]; text: string; durationSec?: number };

export interface Transcriber {
  readonly configured: boolean;
  readonly provider: Provider;
  readonly model: string;
  transcribeFile(path: string, opts: TranscribeOptions): Promise<ChunkTranscription>;
}

export class TranscriberError extends Error {
  constructor(
    readonly code: 'not_configured' | 'no_timestamps' | 'provider_error',
    message: string,
    override readonly cause?: unknown,
  ) {
    super(message);
    this.name = 'TranscriberError';
  }
}

type VerboseSegment = { start?: number; end?: number; text?: string; no_speech_prob?: number; avg_logprob?: number; compression_ratio?: number };

/**
 * Transcription through an OpenAI-compatible /audio/transcriptions endpoint (OpenAI itself, or
 * OpenRouter's). Segment timestamps are required, so it always asks for verbose_json with
 * segment granularity and fails loudly if the model cannot provide them.
 */
export class OpenAICompatibleTranscriber implements Transcriber {
  constructor(
    private readonly client: OpenAI | null,
    readonly provider: Provider,
    readonly model: string,
  ) {}

  get configured(): boolean {
    return this.client !== null;
  }

  async transcribeFile(path: string, opts: TranscribeOptions): Promise<ChunkTranscription> {
    if (!this.client) throw new TranscriberError('not_configured', `No API key for the ${this.provider} transcription provider.`);
    let res: { text?: string; duration?: number; segments?: VerboseSegment[] };
    try {
      res = (await this.client.audio.transcriptions.create(
        {
          file: createReadStream(path),
          model: this.model,
          response_format: 'verbose_json',
          timestamp_granularities: ['segment'],
          ...(opts.language ? { language: opts.language } : {}),
          ...(opts.prompt ? { prompt: opts.prompt } : {}),
        },
        opts.signal ? { signal: opts.signal } : undefined,
      )) as typeof res;
    } catch (err) {
      if (err instanceof OpenAI.APIError && err.status === 400 && /verbose_json|response_format|timestamp/i.test(err.message)) {
        throw new TranscriberError('no_timestamps', `Model ${this.model} does not return segment timestamps; set TRANSCRIBE_MODEL to one that does.`, err);
      }
      throw new TranscriberError('provider_error', 'Transcription request failed.', err);
    }
    const text = (res.text ?? '').trim();
    if (!Array.isArray(res.segments)) {
      if (!text) return { segments: [], text: '', ...(res.duration !== undefined ? { durationSec: res.duration } : {}) };
      throw new TranscriberError('no_timestamps', `Model ${this.model} returned text without segment timestamps.`);
    }
    const segments: RawSegment[] = res.segments
      .filter((s) => typeof s.start === 'number' && typeof s.end === 'number' && typeof s.text === 'string')
      .map((s) => ({
        startMs: Math.max(0, s.start! * 1000),
        endMs: Math.max(0, s.end! * 1000),
        text: s.text!,
        ...(typeof s.no_speech_prob === 'number' ? { noSpeechProb: s.no_speech_prob } : {}),
        ...(typeof s.avg_logprob === 'number' ? { avgLogprob: s.avg_logprob } : {}),
        ...(typeof s.compression_ratio === 'number' ? { compressionRatio: s.compression_ratio } : {}),
      }));
    return { segments, text, ...(typeof res.duration === 'number' ? { durationSec: res.duration } : {}) };
  }
}

export function createTranscriber(config: Config): OpenAICompatibleTranscriber {
  const { provider, model } = config.transcribe;
  const apiKey = config.keys[provider];
  const client = apiKey
    ? new OpenAI({ apiKey, baseURL: config.baseUrls[provider], maxRetries: 3, timeout: 180_000 })
    : null;
  return new OpenAICompatibleTranscriber(client, provider, model);
}

/** Whisper's language hint is ISO-639-1; BCP-47 "pt-BR" becomes "pt". */
export function whisperLanguage(bcp47: string): string | undefined {
  const primary = bcp47.split('-')[0]?.toLowerCase();
  return primary && /^[a-z]{2}$/.test(primary) ? primary : undefined;
}

/**
 * A short context prompt nudges Whisper to write references as "John 3:16", which the
 * reference parser reads most reliably. Only used for English, since the prompt's language
 * biases the transcript's language.
 */
export function transcriptionPrompt(language: string, title?: string): string | undefined {
  if (whisperLanguage(language) !== 'en') return undefined;
  const t = title ? `${title.replace(/\s+/g, ' ').slice(0, 120)}. ` : '';
  return `${t}A sermon with Bible readings and references such as John 3:16, Romans 8:28-30 and Psalm 23.`;
}
