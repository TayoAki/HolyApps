import { describe, expect, it } from 'vitest';
import {
  ChatRequestSchema,
  CreateAudioJobFieldsSchema,
  CreateLinkJobRequestSchema,
  DevotionalRequestSchema,
  JobStatusSchema,
  parseMarks,
  SermonAnalysisSchema,
  StudyRequestSchema,
  TidyNotesRequestSchema,
} from '../src/schemas.js';
import type { SermonAnalysis } from '../src/contract.js';

const john316 = { book: 43, chapter: 3, verseStart: 16, verseEnd: 16 };

export const sampleAnalysis: SermonAnalysis = {
  title: 'Loved First',
  bigIdea: 'God loved us before we loved him.',
  keyPoints: [{ text: 'Love starts with God.', startMs: 1000 }],
  scripture: [{ ref: john316, note: 'The heart of the gospel.', startMs: 2000 }],
  application: ['Thank God each morning.'],
  questions: ['Where have you seen God’s love this week?'],
  prayer: 'Father, thank you for loving us first.',
  flashcards: [{ type: 'scripture', front: 'John 3:16', back: '', ref: john316 }],
  quiz: [{ question: 'Who loved first?', choices: ['God', 'We did'], answerIndex: 0, explanation: 'The speaker said God loved first.' }],
  weekPlan: [{ day: 1, kind: 'verse', title: 'Sit with the verse', body: 'Read it slowly.', ref: john316 }],
  context: 'sermon',
  language: 'en',
};

describe('multipart fields', () => {
  it('accepts the contract fields and trims optional text', () => {
    const r = CreateAudioJobFieldsSchema.parse({ translation: 'KJV', title: '  Grace  ', language: 'pt-BR', pushToken: 'ExponentPushToken[abc]', noteTitle: 'Grace' });
    expect(r).toMatchObject({ translation: 'KJV', title: 'Grace', language: 'pt-BR', noteTitle: 'Grace' });
  });

  it('requires a translation and a sane language tag', () => {
    expect(CreateAudioJobFieldsSchema.safeParse({}).success).toBe(false);
    expect(CreateAudioJobFieldsSchema.safeParse({ translation: 'KJV', language: 'english please' }).success).toBe(false);
    expect(CreateAudioJobFieldsSchema.safeParse({ translation: '<script>' }).success).toBe(false);
  });

  it('parses marks leniently', () => {
    expect(parseMarks(JSON.stringify([{ tMs: 1200, kind: 'point', text: 'grace' }, { tMs: 5000, kind: 'verse' }]))).toEqual([
      { tMs: 1200, kind: 'point', text: 'grace' },
      { tMs: 5000, kind: 'verse' },
    ]);
    expect(parseMarks('not json')).toEqual([]);
    expect(parseMarks(JSON.stringify([{ tMs: -1, kind: 'x' }]))).toEqual([]);
    expect(parseMarks(undefined)).toEqual([]);
  });
});

describe('link job request', () => {
  it('accepts a URL with an optional trim', () => {
    expect(CreateLinkJobRequestSchema.safeParse({ url: 'https://example.com/feed.xml', translation: 'KJV', startMs: 60_000, endMs: 1_800_000 }).success).toBe(true);
  });
  it('rejects bad URLs and reversed trims', () => {
    expect(CreateLinkJobRequestSchema.safeParse({ url: 'not a url', translation: 'KJV' }).success).toBe(false);
    expect(CreateLinkJobRequestSchema.safeParse({ url: 'https://example.com/a.mp3', translation: 'KJV', startMs: 5000, endMs: 1000 }).success).toBe(false);
    expect(CreateLinkJobRequestSchema.safeParse({ url: 'https://example.com/a.mp3', translation: 'KJV', startMs: -5 }).success).toBe(false);
  });
});

describe('JSON request bodies', () => {
  it('tidy notes', () => {
    expect(TidyNotesRequestSchema.safeParse({ text: 'notes', translation: 'KJV' }).success).toBe(true);
    expect(TidyNotesRequestSchema.safeParse({ text: '   ', translation: 'KJV' }).success).toBe(false);
  });

  it('study', () => {
    expect(StudyRequestSchema.safeParse({ ref: john316, passageText: 'For God so loved…', translation: 'KJV' }).success).toBe(true);
    expect(StudyRequestSchema.safeParse({ ref: { ...john316, book: 70 }, passageText: 'x', translation: 'KJV' }).success).toBe(false);
  });

  it('chat: context variants, last message from the user', () => {
    const base = { translation: 'KJV', messages: [{ role: 'user', content: 'Hi' }] };
    expect(ChatRequestSchema.safeParse({ ...base, context: { kind: 'general' } }).success).toBe(true);
    expect(ChatRequestSchema.safeParse({ ...base, context: { kind: 'sermon', title: 'T', summary: 'S' } }).success).toBe(true);
    expect(ChatRequestSchema.safeParse({ ...base, context: { kind: 'passage', ref: john316, text: '…' } }).success).toBe(true);
    expect(ChatRequestSchema.safeParse({ ...base, context: { kind: 'video' } }).success).toBe(false);
    expect(
      ChatRequestSchema.safeParse({ ...base, context: { kind: 'general' }, messages: [{ role: 'user', content: 'Hi' }, { role: 'assistant', content: 'Hello' }] }).success,
    ).toBe(false);
    expect(ChatRequestSchema.safeParse({ ...base, context: { kind: 'general' }, messages: [] }).success).toBe(false);
  });

  it('devotional dates must be real calendar dates', () => {
    expect(DevotionalRequestSchema.safeParse({ date: '2026-11-29', translation: 'KJV' }).success).toBe(true);
    expect(DevotionalRequestSchema.safeParse({ date: '2026-02-30', translation: 'KJV' }).success).toBe(false);
    expect(DevotionalRequestSchema.safeParse({ date: '29/11/2026', translation: 'KJV' }).success).toBe(false);
  });
});

describe('response schemas', () => {
  it('accept a valid SermonAnalysis and JobStatus', () => {
    expect(SermonAnalysisSchema.safeParse(sampleAnalysis).success).toBe(true);
    const status = { id: 'j', stage: 'done', progress: 1, transcript: [{ startMs: 0, endMs: 10, text: 'x' }], durationMs: 10, result: sampleAnalysis };
    expect(JobStatusSchema.safeParse(status).success).toBe(true);
  });

  it('reject quiz answers that point past the choices and unknown stages', () => {
    const bad = { ...sampleAnalysis, quiz: [{ ...sampleAnalysis.quiz[0]!, answerIndex: 5 }] };
    expect(SermonAnalysisSchema.safeParse(bad).success).toBe(false);
    expect(JobStatusSchema.safeParse({ id: 'j', stage: 'uploading', progress: 0 }).success).toBe(false);
    expect(JobStatusSchema.safeParse({ id: 'j', stage: 'queued', progress: 1.5 }).success).toBe(false);
  });
});
