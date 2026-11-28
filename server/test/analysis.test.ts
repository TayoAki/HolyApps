import { describe, expect, it } from 'vitest';
import { assembleAnalysis, cardsQuality, detectScripture, notesQuality, type AnalysisInput } from '../src/analysis/sermon.js';
import { formatRef } from '../src/bible/validate.js';
import { SermonAnalysisSchema } from '../src/schemas.js';
import type { TranscriptSegment } from '../src/contract.js';
import { cardsDraft, notesDraft } from './helpers.js';

const segments: TranscriptSegment[] = [
  { startMs: 0, endMs: 5000, text: 'Turn with me to John chapter three,' },
  { startMs: 5000, endMs: 9000, text: 'verse sixteen. And later Romans 8:28.' },
  { startMs: 9000, endMs: 15000, text: 'Love is patient, as First Corinthians thirteen says. Mark 4 too.' },
];

const input: AnalysisInput = { source: { kind: 'transcript', segments }, translation: 'KJV', language: 'en', marks: [] };

describe('detectScripture', () => {
  it('finds references across segment boundaries and maps them to segment times', () => {
    const found = detectScripture(input.source);
    expect(found.map((d) => [formatRef(d.ref), d.segment, d.startMs, d.confidence])).toEqual([
      ['John 3:16', 0, 0, 'high'],
      ['Romans 8:28', 1, 5000, 'high'],
      ['1 Corinthians 13', 2, 9000, 'high'],
      ['Mark 4', 2, 9000, 'low'],
    ]);
  });

  it('works on typed notes without times', () => {
    const found = detectScripture({ kind: 'notes', text: 'Main text: Phil 4:6-7. Also Ps 23.' });
    expect(found.map((d) => [formatRef(d.ref), d.segment])).toEqual([
      ['Philippians 4:6-7', null],
      ['Psalm 23', null],
    ]);
  });
});

describe('assembleAnalysis', () => {
  const detected = detectScripture(input.source);
  const result = assembleAnalysis(input, notesDraft, cardsDraft, detected);

  it('produces a contract-valid SermonAnalysis', () => {
    expect(SermonAnalysisSchema.safeParse(result).success).toBe(true);
    expect(result.language).toBe('en');
    expect(result.keyPoints.map((k) => k.startMs)).toEqual([0, 5000, 9000]);
  });

  it('keeps only valid references and adds confident parser finds the model missed', () => {
    expect(result.scripture.map((s) => [formatRef(s.ref), s.startMs])).toEqual([
      ['John 3:16', 0],
      ['Romans 8:28', 5000], // the model gave no segment: the parser's time is used
      ['1 Corinthians 13', 9000], // found by the parser only
    ]);
    // "Hezekiah 3:5" was dropped; the low-confidence "Mark 4" was not added.
    expect(result.scripture.find((s) => s.ref.book === 41)).toBeUndefined();
    expect(result.scripture[0]!.note).toBe('The heart of the gospel.');
  });

  it('never returns verse text on scripture cards', () => {
    const scriptureCards = result.flashcards.filter((f) => f.type === 'scripture');
    expect(scriptureCards).toEqual([{ type: 'scripture', front: 'John 3:16', back: '', ref: { book: 43, chapter: 3, verseStart: 16, verseEnd: 16 }, sourceStartMs: 0 }]);
    expect(result.flashcards).toHaveLength(3);
  });

  it('drops broken quiz questions', () => {
    expect(result.quiz).toHaveLength(1);
    expect(result.quiz[0]!.sourceStartMs).toBe(0);
  });

  it('orders the week plan Monday to Saturday and fills the verse day', () => {
    expect(result.weekPlan.map((w) => [w.day, w.kind])).toEqual([
      [1, 'verse'],
      [2, 'point'],
      [3, 'deeper'],
      [4, 'apply'],
      [5, 'pray'],
      [6, 'recap'],
    ]);
    expect(result.weekPlan[0]!.ref).toEqual({ book: 43, chapter: 3, verseStart: 16, verseEnd: 16 });
    expect(result.weekPlan[2]!.ref).toEqual({ book: 45, chapter: 8, verseStart: 28, verseEnd: 30 });
    expect(result.weekPlan[1]!.question).toBe('Where did you see it?');
    expect(result.weekPlan[0]!.question).toBeUndefined();
  });
});

describe('quality checks that drive the retry', () => {
  it('reports invalid references and counts', () => {
    const issues = notesQuality(notesDraft, 1000);
    expect(issues.join(' ')).toContain('Hezekiah 3:5');
    const cardIssues = cardsQuality(cardsDraft, 1000).join(' ');
    expect(cardIssues).toContain('6-10 flashcards');
    expect(cardIssues).toContain('exactly 5 quiz questions');
    expect(cardIssues).toContain('answerIndex 4');
    expect(cardIssues).toContain('Fake 1:1');
    expect(cardIssues).toContain('"verse" day needs a valid');
  });
});
