/**
 * TALK-01 / TALK-02 / TALK-07 / TALK-08: the conversation's turn state, as a pure reducer.
 * The engine (engine.ts) performs the side effects (recording, uploads, playback) and feeds
 * events in; the screen renders from this state. No React or Expo here, so it is unit-tested.
 */
import type { SessionMode } from '@/src/api/contract';

export type TalkPhase =
  | 'connecting' // creating the session
  | 'partner' // the partner is speaking (mic off)
  | 'listening' // the mic is open, waiting for or hearing the learner
  | 'thinking' // a finished turn was sent; waiting for the reply
  | 'paused' // app in the background or the user paused
  | 'lost' // the connection dropped mid-conversation (TALK-08)
  | 'failed' // couldn't start (TALK-08)
  | 'limit' // daily live limit reached (ACC-03)
  | 'ended';

export type TalkState = {
  phase: TalkPhase;
  /** Where to go back to after a pause. */
  resumeTo: TalkPhase | null;
  muted: boolean;
  inputMode: 'handsfree' | 'hold';
  mode: SessionMode;
  holding: boolean;
  /** Chunks uploaded while the learner may still be talking (hands-free). */
  inFlight: number;
  /** The learner tapped I'm done while a chunk was in flight: finish as soon as it returns. */
  finishPending: boolean;
  /** What the learner has said so far in an unfinished turn (shown as their caption). */
  heldText: string;
  thinkingSince: number | null;
  retried: boolean;
  /** The partner closed the scene; end after it finishes speaking. */
  closing: boolean;
  learnerTurns: number;
  errorCode: string | null;
};

export type TalkEvent =
  | { type: 'connected' }
  | { type: 'startFailed'; code: string }
  | { type: 'partnerDone' }
  | { type: 'chunkSent'; final: boolean; at: number }
  | { type: 'finishRequested'; at: number }
  | { type: 'incomplete'; text: string }
  | { type: 'reply'; heardSpeech: boolean; hasReply: boolean; learnerText: string; end: boolean; at: number }
  | { type: 'nothingHeard' }
  | { type: 'turnFailed'; network: boolean; code: string; at: number }
  | { type: 'retry'; at: number }
  | { type: 'limitReached' }
  | { type: 'switchMode'; mode: SessionMode }
  | { type: 'reconnecting' }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'mute'; on: boolean }
  | { type: 'inputMode'; mode: 'handsfree' | 'hold' }
  | { type: 'holdStart' }
  | { type: 'holdEnd'; at: number }
  | { type: 'partnerSpeaks' }
  | { type: 'cutMeOff' }
  | { type: 'end' };

export function initialTalk(opts: { inputMode: 'handsfree' | 'hold'; mode: SessionMode }): TalkState {
  return {
    phase: 'connecting',
    resumeTo: null,
    muted: false,
    // Standard voice always uses hold to talk (TALK-07).
    inputMode: opts.mode === 'standard' ? 'hold' : opts.inputMode,
    mode: opts.mode,
    holding: false,
    inFlight: 0,
    finishPending: false,
    heldText: '',
    thinkingSince: null,
    retried: false,
    closing: false,
    learnerTurns: 0,
    errorCode: null,
  };
}

export function talkReducer(s: TalkState, e: TalkEvent): TalkState {
  if (s.phase === 'ended' && e.type !== 'end') return s;
  switch (e.type) {
    case 'connected':
      return { ...s, phase: 'partner', errorCode: null };
    case 'startFailed':
      return { ...s, phase: 'failed', errorCode: e.code };
    case 'partnerSpeaks':
      return { ...s, phase: 'partner', thinkingSince: null };
    case 'partnerDone':
      if (s.closing) return { ...s, phase: 'ended' };
      if (s.phase !== 'partner') return s;
      return { ...s, phase: 'listening', heldText: s.heldText, retried: false };
    case 'chunkSent':
      if (e.final) return { ...s, phase: 'thinking', inFlight: s.inFlight + 1, thinkingSince: e.at, holding: false, finishPending: false };
      return { ...s, inFlight: s.inFlight + 1 };
    case 'finishRequested':
      // "I'm done" while a chunk is still on its way: finish when it comes back.
      if (s.inFlight > 0) return { ...s, finishPending: true, phase: 'thinking', thinkingSince: e.at };
      return s;
    case 'incomplete':
      return { ...s, inFlight: Math.max(0, s.inFlight - 1), heldText: e.text, phase: s.phase === 'paused' ? 'paused' : s.finishPending ? 'thinking' : 'listening' };
    case 'nothingHeard':
      return { ...s, inFlight: Math.max(0, s.inFlight - 1), phase: s.phase === 'paused' ? 'paused' : s.finishPending ? 'thinking' : 'listening', thinkingSince: s.finishPending ? s.thinkingSince : null };
    case 'reply':
      return {
        ...s,
        inFlight: Math.max(0, s.inFlight - 1),
        finishPending: false,
        heldText: '',
        thinkingSince: null,
        retried: false,
        learnerTurns: s.learnerTurns + (e.heardSpeech && e.learnerText ? 1 : 0),
        closing: s.closing || e.end,
        phase: e.hasReply ? 'partner' : 'listening',
      };
    case 'turnFailed':
      if (e.network) return { ...s, inFlight: 0, finishPending: false, phase: 'lost', errorCode: e.code, thinkingSince: null };
      // Model trouble: keep "thinking" so the screen can retry once, then offer standard voice.
      return { ...s, inFlight: Math.max(0, s.inFlight - 1), errorCode: e.code, phase: 'thinking', thinkingSince: s.thinkingSince ?? e.at };
    case 'retry':
      return { ...s, retried: true, inFlight: s.inFlight + 1, phase: 'thinking', thinkingSince: e.at };
    case 'limitReached':
      return { ...s, phase: 'limit', inFlight: 0, finishPending: false, thinkingSince: null };
    case 'switchMode':
      return { ...s, mode: e.mode, inputMode: e.mode === 'standard' ? 'hold' : s.inputMode, phase: 'connecting', errorCode: null, retried: false };
    case 'reconnecting':
      return { ...s, phase: 'connecting', errorCode: null };
    case 'pause':
      if (s.phase === 'paused' || s.phase === 'connecting' || s.phase === 'failed') return s;
      return { ...s, phase: 'paused', resumeTo: s.phase === 'thinking' ? 'thinking' : 'listening', holding: false };
    case 'resume':
      if (s.phase !== 'paused') return s;
      return { ...s, phase: s.resumeTo ?? 'listening', resumeTo: null };
    case 'mute':
      return { ...s, muted: e.on };
    case 'inputMode':
      return { ...s, inputMode: s.mode === 'standard' ? 'hold' : e.mode, holding: false };
    case 'holdStart':
      if (s.phase !== 'listening' || s.inputMode !== 'hold') return s;
      return { ...s, holding: true };
    case 'holdEnd':
      return { ...s, holding: false };
    case 'cutMeOff':
      return { ...s, phase: 'listening', closing: false };
    case 'end':
      return { ...s, phase: 'ended' };
    default:
      return s;
  }
}

/** Whether the microphone should be recording right now. */
export function micShouldBeOn(s: TalkState): boolean {
  if (s.muted || s.phase !== 'listening') return false;
  return s.inputMode === 'handsfree' || s.holding;
}

/** Whether "I'm done" should be offered (hands-free, while the learner is mid-turn). */
export function canFinish(s: TalkState, learnerHasSpoken: boolean): boolean {
  return s.inputMode === 'handsfree' && s.phase === 'listening' && !s.muted && (learnerHasSpoken || s.heldText.length > 0 || s.inFlight > 0);
}

export type ThinkingStage = 'none' | 'dots' | 'still' | 'retry' | 'offerStandard';

/** TALK-08: dots after 2 s, "Still thinking…" after 5 s, one retry at 10 s, then offer standard voice. */
export function thinkingStage(s: TalkState, now: number): ThinkingStage {
  if (s.phase !== 'thinking' || s.thinkingSince === null) return 'none';
  const t = now - s.thinkingSince;
  if (t >= 10_000) return s.retried ? (t >= 20_000 || s.errorCode ? 'offerStandard' : 'still') : 'retry';
  if (s.errorCode && s.retried) return 'offerStandard';
  if (t >= 5_000) return 'still';
  if (t >= 2_000) return 'dots';
  return 'none';
}
