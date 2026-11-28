/**
 * zod schemas mirroring src/contract.ts. Requests are validated with these, and responses are
 * checked against them before they leave the server. The type assertions at the bottom fail
 * the typecheck if a schema drifts from the contract.
 */
import { z } from 'zod';
import type * as C from './contract.js';

const MAX_SHORT = 200;

export const LanguageSchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/, 'language must be a BCP-47 tag such as "en" or "pt-BR"');

export const TranslationSchema = z
  .string()
  .trim()
  .min(1)
  .max(30)
  .regex(/^[A-Za-z0-9][A-Za-z0-9 ._-]*$/, 'translation must be a short code such as "KJV"');

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : undefined));

export const PushTokenSchema = z.string().trim().max(300);

// ---------------------------------------------------------------------------------------
// Shared shapes

export const ScriptureRefSchema = z.object({
  book: z.number().int().min(1).max(66),
  chapter: z.number().int().min(1).max(150),
  verseStart: z.number().int().min(1).max(176),
  verseEnd: z.number().int().min(1).max(176),
});

const ms = z.number().int().min(0);

export const TranscriptSegmentSchema = z.object({ startMs: ms, endMs: ms, text: z.string() });
export const KeyPointSchema = z.object({ text: z.string().min(1), startMs: ms.optional() });
export const ScriptureMentionSchema = z.object({ ref: ScriptureRefSchema, note: z.string().optional(), startMs: ms.optional() });
export const FlashcardTypeSchema = z.enum(['scripture', 'point', 'apply']);
export const FlashcardDraftSchema = z.object({
  type: FlashcardTypeSchema,
  front: z.string().min(1),
  back: z.string(),
  ref: ScriptureRefSchema.optional(),
  sourceStartMs: ms.optional(),
});
export const QuizQuestionSchema = z
  .object({
    question: z.string().min(1),
    choices: z.array(z.string().min(1)).min(2).max(6),
    answerIndex: z.number().int().min(0),
    explanation: z.string(),
    sourceStartMs: ms.optional(),
  })
  .refine((q) => q.answerIndex < q.choices.length, { message: 'answerIndex must point at one of the choices' });
export const WeekPlanKindSchema = z.enum(['verse', 'point', 'deeper', 'apply', 'pray', 'recap']);
export const WeekPlanDaySchema = z.object({
  day: z.number().int().min(1).max(6),
  kind: WeekPlanKindSchema,
  title: z.string().min(1),
  body: z.string().min(1),
  ref: ScriptureRefSchema.optional(),
  question: z.string().optional(),
});
export const SermonContextSchema = z.enum(['sermon', 'bible_study', 'devotional', 'other']);
export const SermonAnalysisSchema = z.object({
  title: z.string().min(1),
  bigIdea: z.string().min(1),
  keyPoints: z.array(KeyPointSchema),
  scripture: z.array(ScriptureMentionSchema),
  application: z.array(z.string()),
  questions: z.array(z.string()),
  prayer: z.string(),
  flashcards: z.array(FlashcardDraftSchema),
  quiz: z.array(QuizQuestionSchema),
  weekPlan: z.array(WeekPlanDaySchema),
  context: SermonContextSchema,
  language: z.string(),
});

export const JobStageSchema = z.enum([
  'queued', 'fetching', 'preparing', 'transcribing', 'finding_scripture', 'writing_notes', 'making_cards', 'done', 'failed',
]);
export const JobErrorCodeSchema = z.enum([
  'no_speech', 'too_short', 'too_long', 'unsupported_link', 'fetch_failed', 'transcription_failed',
  'analysis_failed', 'not_subscribed', 'rate_limited', 'server_error',
]);
export const JobStatusSchema = z.object({
  id: z.string(),
  stage: JobStageSchema,
  progress: z.number().min(0).max(1),
  etaSeconds: z.number().int().min(0).optional(),
  error: z.object({ code: JobErrorCodeSchema, message: z.string() }).optional(),
  transcript: z.array(TranscriptSegmentSchema).optional(),
  durationMs: ms.optional(),
  result: SermonAnalysisSchema.optional(),
});
export const CreateJobResponseSchema = z.object({ jobId: z.string(), status: JobStatusSchema });

// ---------------------------------------------------------------------------------------
// Requests

export const MarkSchema = z.object({
  tMs: z.number().min(0),
  kind: z.string().trim().min(1).max(40),
  text: z.string().max(1000).optional(),
});
export const MarksSchema = z.array(MarkSchema).max(500);
export type Mark = z.infer<typeof MarkSchema>;

/** Multipart text fields of POST /v1/sermons/jobs. `marks` stays a JSON string, as in the contract. */
export const CreateAudioJobFieldsSchema = z.object({
  title: optionalText(MAX_SHORT),
  preacher: optionalText(MAX_SHORT),
  translation: TranslationSchema,
  language: LanguageSchema.optional(),
  marks: z.string().max(200_000).optional(),
  pushToken: PushTokenSchema.optional(),
  noteTitle: optionalText(MAX_SHORT),
});

/** Parses the marks JSON string. Malformed marks are ignored rather than failing the upload. */
export function parseMarks(raw: string | undefined): Mark[] {
  if (!raw) return [];
  try {
    const parsed = MarksSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}

export const CreateLinkJobRequestSchema = z
  .object({
    url: z.string().trim().max(2048).url(),
    startMs: ms.optional(),
    endMs: ms.optional(),
    translation: TranslationSchema,
    language: LanguageSchema.optional(),
    pushToken: PushTokenSchema.optional(),
    noteTitle: optionalText(MAX_SHORT),
  })
  .refine((r) => r.startMs === undefined || r.endMs === undefined || r.endMs > r.startMs, {
    message: 'endMs must be after startMs',
    path: ['endMs'],
  });

export const TidyNotesRequestSchema = z.object({
  text: z.string().trim().min(1).max(50_000),
  translation: TranslationSchema,
  language: LanguageSchema.optional(),
});

export const StudyRequestSchema = z.object({
  ref: ScriptureRefSchema,
  passageText: z.string().trim().min(1).max(20_000),
  translation: TranslationSchema,
  language: LanguageSchema.optional(),
});

export const ChatMessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().trim().min(1).max(8000),
});
export const ChatContextSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('sermon'),
    title: z.string().max(MAX_SHORT),
    summary: z.string().max(10_000),
    transcript: z.string().max(400_000).optional(),
  }),
  z.object({ kind: z.literal('passage'), ref: ScriptureRefSchema, text: z.string().max(20_000) }),
  z.object({ kind: z.literal('general') }),
]);
export const ChatRequestSchema = z.object({
  messages: z
    .array(ChatMessageSchema)
    .min(1)
    .max(60)
    .refine((m) => m.at(-1)?.role === 'user', { message: 'the last message must be from the user' }),
  context: ChatContextSchema,
  translation: TranslationSchema,
  language: LanguageSchema.optional(),
  tradition: optionalText(80),
});

export const IsoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'date must be yyyy-mm-dd')
  .refine((d) => {
    const t = Date.parse(`${d}T00:00:00Z`);
    return Number.isFinite(t) && new Date(t).toISOString().startsWith(d) && d >= '2000-01-01' && d <= '2100-12-31';
  }, 'date must be a real calendar date');

export const DevotionalRequestSchema = z.object({
  date: IsoDateSchema,
  translation: TranslationSchema,
  language: LanguageSchema.optional(),
  sermonTheme: optionalText(300),
});

// Responses that are not part of SermonAnalysis
export const StudyResponseSchema = z.object({
  title: z.string().min(1),
  context: z.string(),
  meaning: z.string(),
  keyWords: z.array(z.object({ word: z.string(), note: z.string() })),
  crossReferences: z.array(z.object({ ref: ScriptureRefSchema, note: z.string() })),
  application: z.string(),
  reflectionQuestions: z.array(z.string()),
  prayer: z.string(),
  format: z.literal('sections'),
});
export const ChatResponseSchema = z.object({
  reply: z.string().min(1),
  verses: z.array(ScriptureRefSchema),
  followUps: z.array(z.string()).max(3),
  safety: z.boolean().optional(),
});
export const DevotionalResponseSchema = z.object({
  ref: ScriptureRefSchema,
  teachingTitle: z.string().min(1),
  teaching: z.string().min(1),
  prayer: z.string().min(1),
  reflectionQuestion: z.string().min(1),
});
export const HealthResponseSchema = z.object({ ok: z.literal(true), version: z.string() });

// ---------------------------------------------------------------------------------------
// Compile-time checks that the schemas match the contract exactly.

type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
function assertSame<T extends true>(): T | undefined {
  return undefined;
}

assertSame<Same<z.infer<typeof ScriptureRefSchema>, C.ScriptureRef>>();
assertSame<Same<z.infer<typeof TranscriptSegmentSchema>, C.TranscriptSegment>>();
assertSame<Same<z.infer<typeof KeyPointSchema>, C.KeyPoint>>();
assertSame<Same<z.infer<typeof ScriptureMentionSchema>, C.ScriptureMention>>();
assertSame<Same<z.infer<typeof FlashcardDraftSchema>, C.FlashcardDraft>>();
assertSame<Same<z.infer<typeof QuizQuestionSchema>, C.QuizQuestion>>();
assertSame<Same<z.infer<typeof WeekPlanDaySchema>, C.WeekPlanDay>>();
assertSame<Same<z.infer<typeof SermonAnalysisSchema>, C.SermonAnalysis>>();
assertSame<Same<z.infer<typeof JobStageSchema>, C.JobStage>>();
assertSame<Same<z.infer<typeof JobErrorCodeSchema>, C.JobErrorCode>>();
assertSame<Same<z.infer<typeof JobStatusSchema>, C.JobStatus>>();
assertSame<Same<z.infer<typeof CreateJobResponseSchema>, C.CreateJobResponse>>();
assertSame<Same<z.input<typeof CreateLinkJobRequestSchema>, C.CreateLinkJobRequest>>();
assertSame<Same<z.input<typeof CreateAudioJobFieldsSchema>, C.CreateAudioJobFields>>();
assertSame<Same<z.input<typeof TidyNotesRequestSchema>, C.TidyNotesRequest>>();
assertSame<Same<z.input<typeof StudyRequestSchema>, C.StudyRequest>>();
assertSame<Same<z.input<typeof ChatRequestSchema>, C.ChatRequest>>();
assertSame<Same<z.input<typeof DevotionalRequestSchema>, C.DevotionalRequest>>();
assertSame<Same<z.infer<typeof StudyResponseSchema>, C.StudyResponse>>();
assertSame<Same<z.infer<typeof ChatResponseSchema>, C.ChatResponse>>();
assertSame<Same<z.infer<typeof DevotionalResponseSchema>, C.DevotionalResponse>>();
