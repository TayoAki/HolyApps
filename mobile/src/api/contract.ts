/**
 * API contract between the Kept app and its AI backend (`/server`).
 * The server keeps an identical copy at server/src/contract.ts. Change both together.
 *
 * Rules that both sides rely on:
 * - The model never returns verse TEXT, only references. The app renders verse text
 *   from its bundled Bible database, so a hallucinated quote can never reach a user.
 * - Every reference the server returns has been validated against canonical
 *   chapter/verse counts (book ids 1-66, Protestant canon order, KJV versification).
 * - All times are milliseconds from the start of the audio.
 */

export const API_VERSION = 'v1';

/** Book ids follow canon order: 1 = Genesis … 40 = Matthew … 66 = Revelation. */
export type ScriptureRef = {
  book: number;
  chapter: number;
  verseStart: number;
  /** Inclusive. Equal to verseStart for a single verse. */
  verseEnd: number;
};

export type TranscriptSegment = { startMs: number; endMs: number; text: string };

export type KeyPoint = { text: string; startMs?: number };

export type ScriptureMention = {
  ref: ScriptureRef;
  /** Why the preacher used it, in one sentence. Never the verse text itself. */
  note?: string;
  startMs?: number;
};

export type FlashcardType = 'scripture' | 'point' | 'apply';

export type FlashcardDraft = {
  type: FlashcardType;
  front: string;
  back: string;
  /** For scripture cards the back is filled in by the app from the Bible database. */
  ref?: ScriptureRef;
  sourceStartMs?: number;
};

export type QuizQuestion = {
  question: string;
  choices: string[];
  answerIndex: number;
  explanation: string;
  sourceStartMs?: number;
};

export type WeekPlanKind = 'verse' | 'point' | 'deeper' | 'apply' | 'pray' | 'recap';

export type WeekPlanDay = {
  /** 1 = Monday … 6 = Saturday, relative to the sermon date. */
  day: number;
  kind: WeekPlanKind;
  title: string;
  body: string;
  ref?: ScriptureRef;
  question?: string;
};

export type SermonAnalysis = {
  title: string;
  bigIdea: string;
  keyPoints: KeyPoint[];
  scripture: ScriptureMention[];
  application: string[];
  questions: string[];
  prayer: string;
  flashcards: FlashcardDraft[];
  quiz: QuizQuestion[];
  weekPlan: WeekPlanDay[];
  /** Detected context, used to tune prompts (Bible Note does this). */
  context: 'sermon' | 'bible_study' | 'devotional' | 'other';
  language: string;
};

export type JobStage =
  | 'queued'
  | 'fetching' // link imports: downloading the media
  | 'preparing' // normalising and splitting audio
  | 'transcribing'
  | 'finding_scripture'
  | 'writing_notes'
  | 'making_cards'
  | 'done'
  | 'failed';

export type JobErrorCode =
  | 'no_speech'
  | 'too_short'
  | 'too_long'
  | 'unsupported_link'
  | 'fetch_failed'
  | 'transcription_failed'
  | 'analysis_failed'
  | 'not_subscribed'
  | 'rate_limited'
  | 'server_error';

export type JobStatus = {
  id: string;
  stage: JobStage;
  /** 0..1 across the whole job. */
  progress: number;
  /** Rough seconds remaining, when the server can estimate it. */
  etaSeconds?: number;
  error?: { code: JobErrorCode; message: string };
  /** Present once transcription finishes, even if analysis later fails. */
  transcript?: TranscriptSegment[];
  durationMs?: number;
  /** Present when stage === 'done'. */
  result?: SermonAnalysis;
};

/** POST /v1/sermons/jobs (multipart/form-data) */
export type CreateAudioJobFields = {
  /** Audio file part name: "file". */
  title?: string;
  preacher?: string;
  translation: string; // e.g. "KJV"
  language?: string; // BCP-47, default "en"
  /** JSON string of {tMs:number, kind:string, text?:string}[] typed during recording. */
  marks?: string;
  /** Optional Expo push token; the server sends "Your notes are ready" when the job finishes. */
  pushToken?: string;
  /** Optional note title for the push message. */
  noteTitle?: string;
};

/** POST /v1/sermons/jobs/link (application/json) */
export type CreateLinkJobRequest = {
  url: string;
  /** Optional trim, e.g. skip worship before the sermon. */
  startMs?: number;
  endMs?: number;
  translation: string;
  language?: string;
  pushToken?: string;
  noteTitle?: string;
};

export type CreateJobResponse = { jobId: string; status: JobStatus };

/** POST /v1/notes/tidy: turns typed notes into the same structure as a recorded sermon. */
export type TidyNotesRequest = { text: string; translation: string; language?: string };
export type TidyNotesResponse = { result: SermonAnalysis };

/** POST /v1/study */
export type StudyRequest = {
  ref: ScriptureRef;
  /** The passage text from the app's Bible DB, so the model reads the same words the user sees. */
  passageText: string;
  translation: string;
  language?: string;
};
export type StudyResponse = {
  title: string;
  context: string;
  meaning: string;
  keyWords: { word: string; note: string }[];
  crossReferences: { ref: ScriptureRef; note: string }[];
  application: string;
  reflectionQuestions: string[];
  prayer: string;
  /** Format the app should lay out. SOAP = Scripture, Observation, Application, Prayer. */
  format: 'sections';
};

export type ChatRole = 'user' | 'assistant';
export type ChatMessage = { role: ChatRole; content: string };

export type ChatContext =
  | { kind: 'sermon'; title: string; summary: string; transcript?: string }
  | { kind: 'passage'; ref: ScriptureRef; text: string }
  | { kind: 'general' };

/** POST /v1/chat */
export type ChatRequest = {
  messages: ChatMessage[];
  context: ChatContext;
  translation: string;
  language?: string;
  /** Optional: what the user shared in onboarding, only if they consented. */
  tradition?: string;
};
export type ChatResponse = {
  reply: string;
  /** References mentioned in the reply, validated. The app renders them as chips. */
  verses: ScriptureRef[];
  /** Up to 3 follow-up suggestions. */
  followUps: string[];
  /** True when the server detected crisis language and replied with support resources. */
  safety?: boolean;
};

/** POST /v1/devotional */
export type DevotionalRequest = {
  /** ISO date (yyyy-mm-dd) in the user's time zone. */
  date: string;
  translation: string;
  language?: string;
  /** Optional theme from the user's latest sermon so the teaching connects to it. */
  sermonTheme?: string;
};
export type DevotionalResponse = {
  ref: ScriptureRef;
  teachingTitle: string;
  teaching: string;
  prayer: string;
  reflectionQuestion: string;
};

export type ApiError = { error: { code: JobErrorCode | 'bad_request' | 'not_found'; message: string } };
