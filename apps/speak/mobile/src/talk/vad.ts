/**
 * TALK-02 patient turn-taking: a voice-activity detector over the recorder's metering (dBFS,
 * about -160 silence to 0), tuned to wait. Pure TypeScript, no React or Expo, unit-tested.
 *
 * Speech starts above a threshold (an adaptive noise floor plus a margin). A turn only ends
 * after a long silence: TURN_CONFIG.endSilenceMs per level (2.2 s at A1–A2, 1.4 s at B1+),
 * stretched by the "Wait for me" setting and by "You cut me off". While the learner pauses,
 * the screen shows "Take your time" and a slowly filling ring; at 6 s (10 s at B1+) the
 * lifeline chip appears; at 15 s the partner offers help.
 */
import type { Level, WaitMode } from '@/src/api/contract';

/** Remote-config-style constants (one place to tune; a remote override can replace them). */
export const TURN_CONFIG = {
  tickMs: 100,
  /** Readings below this are always silence. */
  floorDb: -58,
  /** Lowest speech threshold, even in a silent room. */
  minThresholdDb: -46,
  /** Speech must be this far above the noise floor. */
  marginDb: 10,
  /** Level must stay above threshold this long to count as speech starting. */
  onsetMs: 100,
  endSilenceMs: { A1: 2200, A2: 2200, B1: 1400, B2: 1400 } as Record<Level, number>,
  waitFactor: { normal: 1, longer: 1.4, longest: 1.9 } as Record<WaitMode, number>,
  /** "You cut me off" raises the wait for the rest of the session. */
  cutMeOffFactor: 1.4,
  /** Chunks with less speech than this are ignored (a click, a breath). */
  minSpeechMs: 200,
  takeYourTimeAfterMs: 500,
  lifelineChipMs: { A1: 6000, A2: 6000, B1: 10000, B2: 10000 } as Record<Level, number>,
  /** Never spoke at all since the partner finished. */
  noSpeechChipMs: 9000,
  helpOfferMs: 15000,
  /** Voice with no pause of at least pauseMs for this long: probably TV or a crowd. */
  noisyMs: 10000,
  pauseMs: 700,
  /** Once speaking, stay "in speech" until the level drops this far below the threshold. */
  hysteresisDb: 6,
  /** Readings used to estimate the noise floor (10th percentile), about 4 s. */
  floorWindow: 40,
  /** One second within this spread is steady noise (a fan), not a voice. */
  steadySpreadDb: 4,
  maxChunkMs: 55000,
} as const;

export type VadConfig = {
  floorDb: number;
  minThresholdDb: number;
  marginDb: number;
  onsetMs: number;
  endSilenceMs: number;
  minSpeechMs: number;
  takeYourTimeAfterMs: number;
  lifelineChipMs: number;
  noSpeechChipMs: number;
  helpOfferMs: number;
  noisyMs: number;
  pauseMs: number;
  hysteresisDb: number;
  floorWindow: number;
  steadySpreadDb: number;
  maxChunkMs: number;
};

export function vadConfigFor(level: Level, wait: WaitMode = 'normal', extraFactor = 1): VadConfig {
  const f = TURN_CONFIG.waitFactor[wait] * extraFactor;
  return {
    floorDb: TURN_CONFIG.floorDb,
    minThresholdDb: TURN_CONFIG.minThresholdDb,
    marginDb: TURN_CONFIG.marginDb,
    onsetMs: TURN_CONFIG.onsetMs,
    endSilenceMs: Math.round(TURN_CONFIG.endSilenceMs[level] * f),
    minSpeechMs: TURN_CONFIG.minSpeechMs,
    takeYourTimeAfterMs: TURN_CONFIG.takeYourTimeAfterMs,
    lifelineChipMs: Math.round(TURN_CONFIG.lifelineChipMs[level] * Math.max(1, f * 0.8)),
    noSpeechChipMs: TURN_CONFIG.noSpeechChipMs,
    helpOfferMs: TURN_CONFIG.helpOfferMs,
    noisyMs: TURN_CONFIG.noisyMs,
    pauseMs: TURN_CONFIG.pauseMs,
    hysteresisDb: TURN_CONFIG.hysteresisDb,
    floorWindow: TURN_CONFIG.floorWindow,
    steadySpreadDb: TURN_CONFIG.steadySpreadDb,
    maxChunkMs: TURN_CONFIG.maxChunkMs,
  };
}

export type VadState = {
  /** When listening began for this learner turn (after the partner finished). */
  listenStartedAt: number;
  /** When the current recording chunk began. */
  chunkStartedAt: number;
  noiseFloorDb: number;
  aboveSince: number | null;
  inSpeech: boolean;
  lastVoiceAt: number | null;
  /** Speech in the current chunk. */
  chunkSpeechMs: number;
  /** Speech anywhere in this learner turn (across chunks). */
  turnSpeechMs: number;
  everSpoke: boolean;
  lastTickAt: number;
  helpOffered: boolean;
  /** Recent readings for the noise-floor estimate. */
  recent: number[];
  /** Start of the current run of voice without a real pause (for the noise warning). */
  runStartedAt: number | null;
  /** turn_end or chunk_full fired; nothing more until continueTurn() starts the next chunk. */
  chunkEnded: boolean;
};

export type VadEvent = 'none' | 'speech_start' | 'turn_end' | 'chunk_full' | 'ignored_blip';

export type VadOutput = {
  event: VadEvent;
  phase: 'waiting' | 'speaking' | 'pausing';
  thresholdDb: number;
  /** 0..1 for the listening ring (follows the voice). */
  level: number;
  /** Silence since the last speech (or since listening began, if nothing yet). */
  silenceMs: number;
  /** 0..1: how far the "Take your time" ring has filled toward the lifeline chip. */
  ringProgress: number;
  takeYourTime: boolean;
  showLifelineChip: boolean;
  /** Fires once per learner turn, at helpOfferMs of silence. */
  offerHelp: boolean;
  noisy: boolean;
};

export function createVad(now: number): VadState {
  return {
    listenStartedAt: now,
    chunkStartedAt: now,
    noiseFloorDb: -60,
    aboveSince: null,
    inSpeech: false,
    lastVoiceAt: null,
    chunkSpeechMs: 0,
    turnSpeechMs: 0,
    everSpoke: false,
    lastTickAt: now,
    helpOffered: false,
    recent: [],
    runStartedAt: null,
    chunkEnded: false,
  };
}

/** 10th percentile of recent readings; with little history, assume a quiet room. */
function noiseFloor(recent: number[], cfg: VadConfig): number {
  if (!recent.length) return -60;
  const sorted = [...recent].sort((a, b) => a - b);
  const p10 = sorted[Math.floor(sorted.length * 0.1)]!;
  let floor = recent.length < 15 ? Math.min(p10, -55) : p10;
  // A steady second (a fan, an engine) becomes the floor at once.
  const last = recent.slice(-10);
  if (last.length === 10) {
    const hi = Math.max(...last);
    const lo = Math.min(...last);
    if (hi - lo <= cfg.steadySpreadDb) floor = Math.max(floor, last.reduce((a, b) => a + b, 0) / last.length);
  }
  return floor;
}

/** After a chunk is sent and the turn continues: keep the silence timer, start a new chunk. */
export function continueTurn(s: VadState, now: number): VadState {
  return { ...s, chunkStartedAt: now, chunkSpeechMs: 0, inSpeech: false, aboveSince: null, lastTickAt: now, runStartedAt: null, chunkEnded: false };
}

/** Shifts every timer by `ms` (the mic was paused for a replay, so silence didn't really pass). */
export function shiftTimers(s: VadState, ms: number): VadState {
  const sh = (t: number | null) => (t === null ? null : t + ms);
  return { ...s, listenStartedAt: s.listenStartedAt + ms, chunkStartedAt: s.chunkStartedAt + ms, lastVoiceAt: sh(s.lastVoiceAt), aboveSince: sh(s.aboveSince), runStartedAt: sh(s.runStartedAt), lastTickAt: s.lastTickAt + ms };
}

export const thresholdFor = (s: VadState, cfg: VadConfig) => Math.max(cfg.minThresholdDb, s.noiseFloorDb + cfg.marginDb);

export function vadStep(prev: VadState, levelDb: number | undefined, now: number, cfg: VadConfig): { state: VadState; out: VadOutput } {
  const db = Number.isFinite(levelDb) ? Math.max(-160, Math.min(0, levelDb as number)) : -160;
  const dt = Math.max(0, Math.min(1000, now - prev.lastTickAt));
  const s: VadState = { ...prev, lastTickAt: now, recent: [...prev.recent.slice(-(cfg.floorWindow - 1)), Math.max(db, cfg.floorDb)] };

  // Noise floor: the quiet gaps between words, so steady hum (a fan, traffic) is not speech.
  s.noiseFloorDb = noiseFloor(s.recent, cfg);
  const threshold = thresholdFor(s, cfg);
  const above = db > cfg.floorDb && db >= (s.inSpeech ? threshold - cfg.hysteresisDb : threshold);
  let event: VadEvent = 'none';

  if (above) {
    s.aboveSince = s.aboveSince ?? now;
    if (!s.inSpeech && now - s.aboveSince >= cfg.onsetMs) {
      s.inSpeech = true;
      if (s.lastVoiceAt === null || now - s.lastVoiceAt >= cfg.pauseMs) s.runStartedAt = s.aboveSince;
      if (!s.everSpoke || (s.lastVoiceAt !== null && now - s.lastVoiceAt > cfg.endSilenceMs / 2)) event = 'speech_start';
      s.everSpoke = true;
      // Credit the onset time as speech.
      s.chunkSpeechMs += now - s.aboveSince;
      s.turnSpeechMs += now - s.aboveSince;
    } else if (s.inSpeech) {
      s.chunkSpeechMs += dt;
      s.turnSpeechMs += dt;
    }
    if (s.inSpeech) s.lastVoiceAt = now;
  } else {
    s.aboveSince = null;
    if (s.inSpeech) s.inSpeech = false;
  }

  const silenceMs = s.lastVoiceAt !== null ? now - s.lastVoiceAt : now - s.listenStartedAt;
  const chunkHasVoice = s.chunkSpeechMs > 0;

  if (s.chunkEnded) {
    // Waiting for the engine to start the next chunk.
  } else if (!s.inSpeech && s.aboveSince === null && chunkHasVoice && s.lastVoiceAt !== null && now - s.lastVoiceAt >= cfg.endSilenceMs) {
    if (s.chunkSpeechMs >= cfg.minSpeechMs) {
      event = 'turn_end';
      s.chunkEnded = true;
    }
    else {
      // Too short to be a word: forget it, keep listening.
      event = 'ignored_blip';
      s.turnSpeechMs = Math.max(0, s.turnSpeechMs - s.chunkSpeechMs);
      s.chunkSpeechMs = 0;
      if (s.turnSpeechMs === 0) {
        s.everSpoke = false;
        s.lastVoiceAt = null;
      }
    }
  } else if (now - s.chunkStartedAt >= cfg.maxChunkMs && chunkHasVoice) {
    event = 'chunk_full';
    s.chunkEnded = true;
  }

  // Voice for 10 s without a single real pause: learners pause, TVs and crowds don't.
  if (!s.inSpeech && s.lastVoiceAt !== null && now - s.lastVoiceAt >= cfg.pauseMs) s.runStartedAt = null;
  const noisy = s.runStartedAt !== null && now - s.runStartedAt >= cfg.noisyMs;

  const helpDue = !s.helpOffered && !s.inSpeech && silenceMs >= cfg.helpOfferMs;
  if (helpDue) s.helpOffered = true;

  const phase = s.inSpeech ? 'speaking' : s.everSpoke ? 'pausing' : 'waiting';
  const chipAt = s.everSpoke ? cfg.lifelineChipMs : cfg.noSpeechChipMs;
  const out: VadOutput = {
    event,
    phase,
    thresholdDb: threshold,
    level: Math.max(0, Math.min(1, (db - cfg.floorDb) / (0 - cfg.floorDb - 18))),
    silenceMs: s.inSpeech ? 0 : silenceMs,
    ringProgress: phase === 'pausing' ? Math.min(1, silenceMs / cfg.lifelineChipMs) : 0,
    takeYourTime: phase === 'pausing' && silenceMs >= cfg.takeYourTimeAfterMs,
    showLifelineChip: !s.inSpeech && silenceMs >= chipAt,
    offerHelp: helpDue,
    noisy,
  };
  return { state: s, out };
}
