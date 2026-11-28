import { z } from 'zod';
import type {
  FlashcardDraft,
  KeyPoint,
  QuizQuestion,
  ScriptureMention,
  ScriptureRef,
  SermonAnalysis,
  TranscriptSegment,
  WeekPlanDay,
  WeekPlanKind,
} from '../contract.js';
import { findReferences, parseRefString } from '../bible/parser.js';
import { formatRef, refKey, refsOverlap } from '../bible/validate.js';
import { countWords } from '../audio/merge.js';
import type { LlmClient } from '../llm/client.js';
import { cardsSystemPrompt, detailsLine, fence, marksBlock, notesSystemPrompt, transcriptBlock } from '../llm/prompts.js';
import { FlashcardTypeSchema, SermonAnalysisSchema, SermonContextSchema, WeekPlanKindSchema, type Mark } from '../schemas.js';

export type AnalysisSource = { kind: 'transcript'; segments: TranscriptSegment[] } | { kind: 'notes'; text: string };

export type AnalysisInput = {
  source: AnalysisSource;
  title?: string;
  preacher?: string;
  translation: string;
  language: string;
  marks: Mark[];
};

export type DetectedRef = { ref: ScriptureRef; segment: number | null; startMs?: number; confidence: 'high' | 'low' };

// ---------------------------------------------------------------------------------------
// Stage 1: deterministic scripture detection

export function detectScripture(source: AnalysisSource): DetectedRef[] {
  const found: DetectedRef[] = [];
  if (source.kind === 'notes') {
    for (const f of findReferences(source.text)) found.push({ ref: f.ref, segment: null, confidence: f.confidence });
  } else {
    // Run over the joined transcript so references split across segments are still found.
    const offsets: number[] = [];
    let text = '';
    source.segments.forEach((s, i) => {
      if (i > 0) text += ' ';
      offsets.push(text.length);
      text += s.text;
    });
    for (const f of findReferences(text)) {
      let lo = 0;
      let hi = offsets.length - 1;
      let seg = 0;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (offsets[mid]! <= f.start) {
          seg = mid;
          lo = mid + 1;
        } else hi = mid - 1;
      }
      found.push({ ref: f.ref, segment: seg, startMs: source.segments[seg]?.startMs, confidence: f.confidence });
    }
  }
  const seen = new Set<string>();
  return found.filter((d) => {
    const k = refKey(d.ref);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

// ---------------------------------------------------------------------------------------
// LLM output shapes (drafts). References are strings here; the server parses and validates them.

const segmentIndex = z.number().int().nullable();

export const NotesDraftSchema = z.object({
  title: z.string().trim().min(1).max(160),
  bigIdea: z.string().trim().min(1).max(800),
  keyPoints: z.array(z.object({ text: z.string().trim().min(1).max(600), segment: segmentIndex })).min(1).max(8),
  scripture: z.array(z.object({ ref: z.string().trim().min(1).max(80), note: z.string().trim().max(400), segment: segmentIndex })).max(40),
  application: z.array(z.string().trim().min(1).max(600)).min(1).max(6),
  questions: z.array(z.string().trim().min(1).max(400)).min(1).max(6),
  prayer: z.string().trim().min(1).max(2000),
  context: SermonContextSchema,
});
export type NotesDraft = z.infer<typeof NotesDraftSchema>;

export const CardsDraftSchema = z.object({
  flashcards: z
    .array(
      z.object({
        type: FlashcardTypeSchema,
        front: z.string().trim().max(400),
        back: z.string().trim().max(800),
        ref: z.string().trim().max(80).nullable(),
        segment: segmentIndex,
      }),
    )
    .min(1)
    .max(16),
  quiz: z
    .array(
      z.object({
        question: z.string().trim().min(1).max(400),
        choices: z.array(z.string().trim().min(1).max(300)).min(2).max(6),
        answerIndex: z.number().int().min(0),
        explanation: z.string().trim().max(600),
        segment: segmentIndex,
      }),
    )
    .min(1)
    .max(10),
  weekPlan: z
    .array(
      z.object({
        day: z.number().int().min(1).max(6),
        kind: WeekPlanKindSchema,
        title: z.string().trim().min(1).max(160),
        body: z.string().trim().min(1).max(2000),
        ref: z.string().trim().max(80).nullable(),
        question: z.string().trim().max(400).nullable(),
      }),
    )
    .min(4)
    .max(7),
});
export type CardsDraft = z.infer<typeof CardsDraftSchema>;

export const WEEK_KINDS: WeekPlanKind[] = ['verse', 'point', 'deeper', 'apply', 'pray', 'recap'];

function sourceWords(source: AnalysisSource): number {
  return source.kind === 'notes' ? countWords([{ text: source.text }]) : countWords(source.segments);
}

function invalidRefs(refs: (string | null)[]): string[] {
  return refs.filter((r): r is string => !!r && !parseRefString(r));
}

export function notesQuality(d: NotesDraft, words: number): string[] {
  const issues: string[] = [];
  const bad = invalidRefs(d.scripture.map((s) => s.ref));
  if (bad.length) issues.push(`These are not valid Bible references (check the chapter and verse numbers): ${bad.join(', ')}. Correct them or remove them.`);
  if (words >= 400 && (d.keyPoints.length < 3 || d.keyPoints.length > 5)) issues.push(`Give 3-5 key points (you gave ${d.keyPoints.length}).`);
  if (d.application.length < 2 || d.application.length > 3) issues.push(`Give 2-3 application steps (you gave ${d.application.length}).`);
  if (d.questions.length !== 3) issues.push(`Give exactly 3 reflection questions (you gave ${d.questions.length}).`);
  return issues;
}

export function cardsQuality(d: CardsDraft, words: number): string[] {
  const issues: string[] = [];
  const short = words < 400;
  if (!short && (d.flashcards.length < 6 || d.flashcards.length > 10)) issues.push(`Give 6-10 flashcards (you gave ${d.flashcards.length}).`);
  const types = new Set(d.flashcards.map((f) => f.type));
  if (!short && types.size < 3) issues.push('Mix all three flashcard types: scripture, point and apply.');
  const badCards = invalidRefs(d.flashcards.filter((f) => f.type === 'scripture').map((f) => f.ref ?? f.front));
  if (badCards.length) issues.push(`Scripture cards need a valid reference in \`ref\`; these are not valid: ${badCards.join(', ')}.`);
  if (d.quiz.length !== 5) issues.push(`Give exactly 5 quiz questions (you gave ${d.quiz.length}).`);
  d.quiz.forEach((q, i) => {
    if (q.answerIndex >= q.choices.length) issues.push(`Quiz question ${i + 1}: answerIndex ${q.answerIndex} does not point at one of its ${q.choices.length} choices.`);
  });
  const kinds = [...d.weekPlan].sort((a, b) => a.day - b.day).map((w) => w.kind);
  if (d.weekPlan.length !== 6 || kinds.some((k, i) => k !== WEEK_KINDS[i])) {
    issues.push(`weekPlan must have exactly 6 days, day 1 to 6, with kinds in this order: ${WEEK_KINDS.join(', ')}.`);
  }
  const verseDay = d.weekPlan.find((w) => w.kind === 'verse');
  if (verseDay && (!verseDay.ref || !parseRefString(verseDay.ref))) issues.push('The "verse" day needs a valid `ref`.');
  const badDays = invalidRefs(d.weekPlan.map((w) => w.ref));
  if (badDays.length) issues.push(`weekPlan refs that are not valid Bible references: ${badDays.join(', ')}.`);
  return issues;
}

// ---------------------------------------------------------------------------------------
// Stage 2 and 3: the two model calls

function sourceBlock(input: AnalysisInput): string {
  return input.source.kind === 'transcript'
    ? transcriptBlock(input.source.segments)
    : `<notes>\nThe listener typed these notes during the message. There is no transcript, so every \`segment\` is null.\n${fence(input.source.text)}\n</notes>`;
}

function detectedBlock(detected: DetectedRef[]): string {
  if (!detected.length) return 'No references were detected automatically.';
  const lines = detected
    .slice(0, 60)
    .map((d) => `- ${formatRef(d.ref)}${d.segment !== null ? ` (segment ${d.segment})` : ''}${d.confidence === 'low' ? ' (uncertain)' : ''}`);
  return `References detected automatically (they may include mistakes; keep the ones the speaker really used, with the same segment):\n${lines.join('\n')}`;
}

export async function writeNotes(llm: LlmClient, input: AnalysisInput, detected: DetectedRef[], signal?: AbortSignal): Promise<NotesDraft> {
  const words = sourceWords(input.source);
  const user = [
    detailsLine(input),
    detectedBlock(detected),
    marksBlock(input.marks, input.source.kind === 'transcript' ? input.source.segments : undefined),
    sourceBlock(input),
  ]
    .filter(Boolean)
    .join('\n\n');
  return llm.completeJson({
    name: 'sermon_notes',
    schema: NotesDraftSchema,
    messages: [
      { role: 'system', content: notesSystemPrompt(input.language) },
      { role: 'user', content: user },
    ],
    maxTokens: 6000,
    quality: (d) => notesQuality(d, words),
    ...(signal ? { signal } : {}),
  });
}

export async function makeCards(llm: LlmClient, input: AnalysisInput, notes: NotesDraft | null, signal?: AbortSignal): Promise<CardsDraft> {
  const words = sourceWords(input.source);
  const notesPart = notes
    ? `Notes already written for this message (build on them so everything agrees):\n${JSON.stringify({
        title: notes.title,
        bigIdea: notes.bigIdea,
        keyPoints: notes.keyPoints,
        scripture: notes.scripture,
        application: notes.application,
      })}`
    : '';
  const user = [detailsLine(input), notesPart, sourceBlock(input)].filter(Boolean).join('\n\n');
  return llm.completeJson({
    name: 'sermon_cards',
    schema: CardsDraftSchema,
    messages: [
      { role: 'system', content: cardsSystemPrompt(input.language) },
      { role: 'user', content: user },
    ],
    maxTokens: 8000,
    quality: (d) => cardsQuality(d, words),
    ...(signal ? { signal } : {}),
  });
}

// ---------------------------------------------------------------------------------------
// Assembly into the contract shape. Every reference is parsed and validated here.

function startOf(input: AnalysisInput, segment: number | null | undefined): number | undefined {
  if (input.source.kind !== 'transcript' || segment === null || segment === undefined) return undefined;
  return input.source.segments[segment]?.startMs;
}

const withStart = <T extends object>(obj: T, key: string, value: number | undefined) =>
  (value === undefined ? obj : { ...obj, [key]: value }) as T;

export function assembleAnalysis(input: AnalysisInput, notes: NotesDraft, cards: CardsDraft, detected: DetectedRef[]): SermonAnalysis {
  // Scripture: the model's list first (it has notes), then confident parser finds it missed.
  const mentions: ScriptureMention[] = [];
  const addMention = (m: ScriptureMention) => {
    if (mentions.some((x) => refKey(x.ref) === refKey(m.ref))) return;
    mentions.push(m);
  };
  for (const s of notes.scripture) {
    const ref = parseRefString(s.ref);
    if (!ref) continue;
    const parserHit = detected.find((d) => refsOverlap(d.ref, ref));
    const startMs = startOf(input, s.segment) ?? parserHit?.startMs;
    addMention(withStart({ ref, ...(s.note ? { note: s.note } : {}) }, 'startMs', startMs));
  }
  for (const d of detected) {
    if (d.confidence !== 'high') continue;
    if (mentions.some((m) => refsOverlap(m.ref, d.ref))) continue;
    addMention(withStart({ ref: d.ref }, 'startMs', d.startMs));
  }
  mentions.sort((a, b) => (a.startMs ?? Infinity) - (b.startMs ?? Infinity));

  const keyPoints: KeyPoint[] = notes.keyPoints.map((k) => withStart({ text: k.text }, 'startMs', startOf(input, k.segment)));

  const flashcards: FlashcardDraft[] = [];
  for (const f of cards.flashcards) {
    const sourceStartMs = startOf(input, f.segment);
    if (f.type === 'scripture') {
      const ref = parseRefString(f.ref ?? '') ?? parseRefString(f.front);
      if (!ref) continue;
      // The app fills the back from its Bible database, so no verse text ever comes from the model.
      flashcards.push(withStart({ type: 'scripture', front: formatRef(ref), back: '', ref }, 'sourceStartMs', sourceStartMs));
    } else {
      if (!f.front || !f.back) continue;
      const ref = f.ref ? parseRefString(f.ref) : null;
      flashcards.push(withStart({ type: f.type, front: f.front, back: f.back, ...(ref ? { ref } : {}) }, 'sourceStartMs', sourceStartMs));
    }
  }

  const quiz: QuizQuestion[] = cards.quiz
    .filter((q) => q.answerIndex < q.choices.length && q.choices.length >= 2)
    .slice(0, 5)
    .map((q) =>
      withStart({ question: q.question, choices: q.choices, answerIndex: q.answerIndex, explanation: q.explanation }, 'sourceStartMs', startOf(input, q.segment)),
    );

  // Week plan: one day per kind, Monday (1) to Saturday (6), in the fixed order.
  const byKind = new Map<WeekPlanKind, CardsDraft['weekPlan'][number]>();
  for (const w of [...cards.weekPlan].sort((a, b) => a.day - b.day)) if (!byKind.has(w.kind)) byKind.set(w.kind, w);
  const ordered = [...cards.weekPlan].sort((a, b) => a.day - b.day);
  const weekPlan: WeekPlanDay[] = [];
  WEEK_KINDS.forEach((kind, i) => {
    const w = byKind.get(kind) ?? (ordered.length === 6 ? ordered[i] : undefined);
    if (!w) return;
    let ref = w.ref ? parseRefString(w.ref) : null;
    if (!ref && kind === 'verse') ref = mentions[0]?.ref ?? null;
    weekPlan.push({
      day: i + 1,
      kind,
      title: w.title,
      body: w.body,
      ...(ref ? { ref } : {}),
      ...(w.question ? { question: w.question } : {}),
    });
  });

  const analysis: SermonAnalysis = {
    title: notes.title || input.title || 'Sermon notes',
    bigIdea: notes.bigIdea,
    keyPoints,
    scripture: mentions.slice(0, 30),
    application: notes.application,
    questions: notes.questions,
    prayer: notes.prayer,
    flashcards: flashcards.slice(0, 10),
    quiz,
    weekPlan,
    context: notes.context,
    language: input.language,
  };
  return SermonAnalysisSchema.parse(analysis);
}

/** Typed notes: both model calls run in parallel to keep the request short. */
export async function analyzeNotes(llm: LlmClient, input: AnalysisInput, signal?: AbortSignal): Promise<SermonAnalysis> {
  const detected = detectScripture(input.source);
  const [notes, cards] = await Promise.all([writeNotes(llm, input, detected, signal), makeCards(llm, input, null, signal)]);
  return assembleAnalysis(input, notes, cards, detected);
}
