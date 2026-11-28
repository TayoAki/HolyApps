/**
 * Pausa API contract. This file is copied exactly to mobile/src/api/contract.ts and
 * server/src/contract.ts. Change both together.
 *
 * All /v1 routes take the header X-App-User-Id (the RevenueCat app user id). JSON in and out
 * except audio uploads (multipart). Errors are { error: { code, message } } with a message
 * written for the user, in their interface language when the request says which one.
 */

export type UiLanguage = 'en' | 'es' | 'pt-BR';
/** BCP 47: 'es', 'pt-BR', 'tl', ... Any language the model understands works for the lifeline. */
export type NativeLanguage = string;
export type Level = 'A1' | 'A2' | 'B1' | 'B2';
export type Area = 'health' | 'home' | 'food' | 'work' | 'money' | 'school' | 'transport' | 'safety' | 'social' | 'phone';

/** Text in each interface language other than English. */
export type Localized = { es: string; 'pt-BR': string };

/** A scenario as the app shows it, already localised to one interface language. */
export type Scenario = {
  id: string;
  title: string;
  titleNative: string;
  area: Area;
  setting: string;
  settingNative: string;
  partnerRole: string;
  partnerName: string;
  characterId: string;
  learnerGoal: string;
  level: 'A1' | 'A2' | 'B1';
  tasks: { id: string; label: string; labelNative: string }[];
  keyPhrases: { en: string; native: string }[];
  openingLine: string;
  openingLineNative: string;
  minutes: number;
  /** A question the partner asks to create one natural freeze (ACT-05). */
  freeze?: string;
  /** SCEN-03: one likely complication, and the date of the real conversation. */
  complication?: string;
  complicationNative?: string;
  when?: string;
  custom?: boolean;
};

/** The bundled catalogue keeps every language; the app localises it (SCEN-01). */
export type CatalogueScenario = {
  id: string;
  area: Area;
  level: 'A1' | 'A2' | 'B1';
  minutes: number;
  characterId: string;
  title: string;
  setting: string;
  partnerRole: string;
  learnerGoal: string;
  openingLine: string;
  freeze?: string;
  tasks: { id: string; label: string; i18n: Localized }[];
  keyPhrases: { en: string; i18n: Localized }[];
  i18n: { title: Localized; setting: Localized; openingLine: Localized };
};

export type Turn = { i: number; role: 'learner' | 'partner'; text: string; lang: string; startMs: number; endMs: number };
export type Lifeline = { nativeText: string; englishText: string; saidBack: boolean };
export type Correction = { said: string; better: string; whyNative: string; kind: 'meaning' | 'grammar' | 'word' };
export type HintOption = { en: string; native: string };
export type SessionEventType = 'lifeline' | 'correction' | 'hint' | 'task_done' | 'mishear_fix' | 'cut_me_off';
export type SessionEvent = { type: SessionEventType; turnIndex: number; payload: unknown };

export type RecapPhrase = { en: string; native: string; source: 'lifeline' | 'correction' | 'key' | 'hint' };
export type Recap = {
  summaryNative: string;
  tasks: { id: string; label: string; done: boolean }[];
  wins: string[];
  fixes: Correction[];
  phrases: RecapPhrase[];
  spokenSec: number;
  learnerTurns: number;
  lifelinesUsed: number;
  /** SCEN-05: short facts to remember for the next free talk. */
  facts: string[];
};

export type SessionKind = 'trial' | 'scenario' | 'custom' | 'free';
/** live: hands-free turns with the partner's own voice. standard: hold to talk, device voice (after the daily limit). */
export type SessionMode = 'live' | 'standard';
export type WaitMode = 'normal' | 'longer' | 'longest';
export type Speed = 0.8 | 0.85 | 0.9 | 1;

export type CreateSessionRequest = {
  kind: SessionKind;
  scenarioId?: string;
  /** Custom scenarios (SCEN-03) and free talk (SCEN-05) send the scenario itself. */
  scenario?: Scenario;
  characterId: string;
  nativeLanguage: NativeLanguage;
  uiLanguage: UiLanguage;
  level: Level;
  speed: Speed;
  mode: SessionMode;
  lifeline: boolean;
  corrections?: 'during' | 'recap';
  /** SCEN-05: topic chip and facts remembered from earlier free talks. */
  topic?: string;
  memory?: string[];
  /** TALK-08 reconnect: the last turns, sent as context. */
  resume?: Turn[];
};

export type PhraseAudio = { url: string; durationMs: number };

export type CreateSessionResponse = {
  sessionId: string;
  mode: SessionMode;
  scenario: Scenario;
  opening: { text: string; textNative: string; audioUrl: string | null };
  voice: { id: string; speed: Speed };
  limits: { maxSessionSec: number; remainingTodaySec: number };
};

/**
 * POST /v1/sessions/:id/turns, multipart. Parts: `audio` (m4a/webm/wav, up to 60 s) or `text`.
 * Fields: force ("1": the learner tapped I'm done or released hold-to-talk), lifelineRequested ("1"),
 * typedLang (BCP 47 of typed text), fix ("1": text replaces the last learner turn, TALK-06),
 * elapsedSec.
 */
export type TurnFields = {
  text?: string;
  typedLang?: string;
  force?: '1';
  lifelineRequested?: '1';
  fix?: '1';
  elapsedSec?: string;
};

export type TurnResponse = {
  turnIndex: number;
  /** false: the learner stopped mid-thought. Keep listening; the next chunk is joined to this one. */
  complete: boolean;
  heardSpeech: boolean;
  learner: { text: string; lang: string; langs: string[] };
  reply?: { text: string; textNative: string; audioUrl: string | null };
  lifeline?: Lifeline;
  /** The pending lifeline was said back in English (the card turns green). */
  lifelineSaidBack?: boolean;
  correction?: Correction;
  hint?: HintOption[];
  taskDone?: string[];
  end?: 'tasks_done' | 'learner_asked' | 'time';
};

export type HintResponse = { options: HintOption[] };

export type CutMeOffRequest = { turnIndex: number };

export type EndSessionRequest = {
  durationSec: number;
  endedBy: 'user' | 'limit' | 'error' | 'partner';
  turns: Turn[];
  events: SessionEvent[];
  spokenSec: number;
};
export type EndSessionResponse = { recap: Recap };

export type ScenariosResponse = { version: number; scenarios: CatalogueScenario[] };

export type CustomScenarioRequest = { description: string; nativeLanguage: NativeLanguage; uiLanguage: UiLanguage; level: Level; when?: string; characterId?: string };
export type CustomScenarioResponse = { scenario: Scenario };

export type PhraseAudioRequest = { text: string; voice: string; speed: Speed };
export type PhraseAudioResponse = PhraseAudio;

export type DrillWord = { text: string; status: 'ok' | 'missed' | 'different' | 'extra' };
export type DrillCheckResponse = {
  heard: string;
  words: DrillWord[];
  match: number;
  /** Never a percentage at A1–A2 (PRAC-03). */
  label: 'clear' | 'almost' | 'try_again';
  tipNative?: string;
};

export type PocketCardRequest = { sessionId?: string; scenario: Scenario; phrases: { en: string; native: string }[]; uiLanguage: UiLanguage; nativeLanguage: NativeLanguage };
export type PocketCard = { title: string; titleNative: string; lines: { en: string; native: string; audioUrl: string | null }[] };
export type PocketCardResponse = { card: PocketCard };

export type TranslateRequest = { text: string; kind: 'word' | 'line'; to: UiLanguage | NativeLanguage; context?: string };
export type TranslateResponse = { translation: string };

export type UsageResponse = { todayLiveSec: number; dailyLiveLimitSec: number; trialConversationUsed: boolean; pro: boolean };

export type FeedbackKind = 'bad_correction' | 'misheard' | 'cut_me_off' | 'too_fast' | 'too_hard' | 'too_easy' | 'didnt_understand' | 'other' | 'rating';
export type FeedbackRequest = { sessionId?: string; turnIndex?: number; kind: FeedbackKind; note?: string; rating?: number };

export type ErrorCode =
  | 'bad_request'
  | 'not_found'
  | 'entitlement_required'
  | 'trial_used'
  | 'daily_live_limit'
  | 'session_over'
  | 'rate_limited'
  | 'model_unavailable'
  | 'audio_unreadable'
  | 'server_error';

export type ApiError = { error: { code: ErrorCode; message: string; fallback?: SessionMode } };
