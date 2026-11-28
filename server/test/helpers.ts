import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { JsonRequest, LlmClient } from '../src/llm/client.js';
import type { ChunkTranscription, Transcriber, TranscribeOptions } from '../src/transcribe/transcriber.js';
import type { CardsDraft, NotesDraft } from '../src/analysis/sermon.js';

type Handler = (req: JsonRequest<unknown>) => unknown;

/** LLM stand-in: answers per schema name, validating like the real client does. */
export class FakeLlm implements LlmClient {
  readonly configured = true;
  readonly calls: string[] = [];
  constructor(private readonly handlers: Record<string, Handler>) {}
  async completeJson<T>(req: JsonRequest<T>): Promise<T> {
    this.calls.push(req.name);
    const h = this.handlers[req.name];
    if (!h) throw new Error(`FakeLlm has no handler for ${req.name}`);
    return req.schema.parse(await h(req as JsonRequest<unknown>));
  }
}

export class FakeTranscriber implements Transcriber {
  readonly configured = true;
  readonly provider = 'openai' as const;
  readonly model = 'fake-whisper';
  readonly files: string[] = [];
  constructor(private readonly respond: (path: string, opts: TranscribeOptions) => ChunkTranscription) {}
  async transcribeFile(path: string, opts: TranscribeOptions): Promise<ChunkTranscription> {
    this.files.push(path);
    return this.respond(path, opts);
  }
}

export const notesDraft: NotesDraft = {
  title: 'Loved First',
  bigIdea: 'God loved us first, so we can love others.',
  keyPoints: [
    { text: 'Love starts with God.', segment: 0 },
    { text: 'God works for good.', segment: 1 },
    { text: 'Love is patient.', segment: 2 },
  ],
  scripture: [
    { ref: 'John 3:16', note: 'The heart of the gospel.', segment: 0 },
    { ref: 'Hezekiah 3:5', note: 'Invented by the model.', segment: 1 },
    { ref: 'Romans 8:28', note: 'God works in all things.', segment: null },
  ],
  application: ['Thank God each morning.', 'Be patient with one person this week.'],
  questions: ['Where did you see love?', 'Who needs patience from you?', 'What does loved first mean to you?'],
  prayer: 'Father, thank you for loving us first. Help us love others well.',
  context: 'sermon',
};

export const cardsDraft: CardsDraft = {
  flashcards: [
    { type: 'scripture', front: 'John 3:16', back: 'For God so loved the world…', ref: 'John 3:16', segment: 0 },
    { type: 'scripture', front: 'Fake 1:1', back: '', ref: 'Fake 1:1', segment: null },
    { type: 'point', front: 'Who loved first?', back: 'God did.', ref: null, segment: 0 },
    { type: 'apply', front: 'A coworker is rude.', back: 'Answer with patience.', ref: null, segment: 2 },
  ],
  quiz: [
    { question: 'Who loved first?', choices: ['God', 'We did', 'Nobody'], answerIndex: 0, explanation: 'The speaker said God loved first.', segment: 0 },
    { question: 'Broken', choices: ['a', 'b'], answerIndex: 4, explanation: '', segment: null },
  ],
  weekPlan: [
    { day: 2, kind: 'point', title: 'Loved first', body: 'Think about it.', ref: null, question: 'Where did you see it?' },
    { day: 1, kind: 'verse', title: 'Key verse', body: 'Sit with it.', ref: null, question: null },
    { day: 3, kind: 'deeper', title: 'Go deeper', body: 'Read it.', ref: 'Romans 8:28-30', question: null },
    { day: 4, kind: 'apply', title: 'Check in', body: 'How did it go?', ref: null, question: 'Did you thank God?' },
    { day: 5, kind: 'pray', title: 'Pray it', body: 'Pray this.', ref: null, question: null },
    { day: 6, kind: 'recap', title: 'Recap', body: 'Take the quiz.', ref: null, question: 'What stuck?' },
  ],
};

const toneDirs: string[] = [];

/** Generates a mono test tone with ffmpeg; returns its path. Remove with cleanupTones(). */
export function makeTone(seconds: number, name = 'tone.m4a'): string {
  const dir = mkdtempSync(join(tmpdir(), 'kept-test-'));
  toneDirs.push(dir);
  const path = join(dir, name);
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', `sine=frequency=440:duration=${seconds}`, '-ac', '1', '-c:a', 'aac', '-b:a', '32k', path]);
  return path;
}

export function cleanupTones(): void {
  for (const dir of toneDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
}
