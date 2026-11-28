import { getRecordingPermissionsAsync, requestRecordingPermissionsAsync, type AudioRecorder } from 'expo-audio';
import { create } from 'zustand';

import type { Correction, CreateSessionResponse, HintOption, Lifeline, Recap, Scenario, SessionEvent, SessionKind, SessionMode, Speed, Turn, TurnResponse } from '@/src/api/contract';
import { api, ApiError } from '@/src/api/client';
import { markActivity, saveConversation, saveFacts, savePhrase, setRecap, type Conversation } from '@/src/db/repo';
import { uid } from '@/src/lib/util';
import { getSettings } from '@/src/store/settings';
import { conversationAudioMode, playbackAudioMode, sayLine, speakDevice, stopPlayback } from '@/src/talk/audio';
import { initialTalk, micShouldBeOn, talkReducer, type TalkEvent, type TalkState } from '@/src/talk/turnState';
import { continueTurn, createVad, shiftTimers, vadConfigFor, vadStep, type VadOutput, type VadState } from '@/src/talk/vad';
import { characterById } from '@/src/content/characters';
import { recentFacts } from '@/src/db/repo';
import { playPhrase } from '@/src/talk/audio';

/**
 * TALK-01..TALK-08: runs one conversation. Patient hands-free turns: the recorder's level feeds
 * the VAD; at a long silence the chunk goes to POST /v1/sessions/:id/turns while the mic keeps
 * listening; if the model says the learner stopped mid-thought, the next chunk is joined to it.
 * The partner's reply plays (server voice, or the phone's voice), then the mic opens again.
 */

export type Line = {
  id: string;
  role: 'partner' | 'learner';
  text: string;
  native?: string;
  audioUrl?: string | null;
  turnIndex?: number;
  correction?: Correction;
  pending?: boolean;
  typed?: boolean;
};

export type LifelineCard = Lifeline & { id: string; phraseSaved: boolean };

type Ui = {
  talk: TalkState;
  sessionId: string | null;
  conversationId: string;
  scenario: Scenario | null;
  lines: Line[];
  lifeline: LifelineCard | null;
  /** The learner tapped "Say it in Spanish": the next turn expects their language. */
  lifelineRequested: boolean;
  hint: { options: HintOption[]; loading: boolean; auto: boolean } | null;
  tasksDone: string[];
  cutMeOffUntil: number;
  helpOffer: boolean;
  noisy: boolean;
  learnerSpoke: boolean;
  elapsedMs: number;
  maxSessionSec: number;
  remainingTodaySec: number;
  micDenied: boolean;
  endedConversationId: string | null;
  errorMessage: string | null;
};

const initialUi = (): Ui => ({
  talk: initialTalk({ inputMode: getSettings().inputMode, mode: 'live' }),
  sessionId: null,
  conversationId: uid(),
  scenario: null,
  lines: [],
  lifeline: null,
  lifelineRequested: false,
  hint: null,
  tasksDone: [],
  cutMeOffUntil: 0,
  helpOffer: false,
  noisy: false,
  learnerSpoke: false,
  elapsedMs: 0,
  maxSessionSec: 720,
  remainingTodaySec: 1800,
  micDenied: false,
  endedConversationId: null,
  errorMessage: null,
});

export const useTalk = create<Ui>(() => initialUi());
/** The VAD output changes ten times a second; kept apart so only the ring re-renders. */
export const useVad = create<{ out: VadOutput | null }>(() => ({ out: null }));

export type EngineOptions = {
  kind: SessionKind;
  scenario: Scenario;
  characterId: string;
  mode: SessionMode;
  topic?: string;
  onPaywall: (reason: string) => void;
  onTrialUsed?: () => void;
};

type Job = { uri: string | null; text?: string; typedLang?: string; final: boolean; fix?: boolean; attempt: number };

export class ConversationEngine {
  private recording = false;
  private vad: VadState | null = null;
  private tickTimer: ReturnType<typeof setInterval> | null = null;
  private clockTimer: ReturnType<typeof setInterval> | null = null;
  private chain: Promise<void> = Promise.resolve();
  private startedAt = 0;
  private spokenMs = 0;
  private turns: Turn[] = [];
  private events: SessionEvent[] = [];
  private extraWait = 1;
  private autoHintDone = false;
  private ended = false;
  private pausedAt: number | null = null;
  private muteAt: number | null = null;
  private lastPartner: { text: string; url: string | null } | null = null;
  private cutOff = false;
  private disposed = false;
  private sessionTurnIndex = 0;
  private lifelineAge = 0;

  constructor(
    private readonly recorder: AudioRecorder,
    private readonly opts: EngineOptions,
  ) {
    useTalk.setState({ ...initialUi(), talk: initialTalk({ inputMode: getSettings().inputMode, mode: opts.mode }), scenario: opts.scenario });
    useVad.setState({ out: null });
  }

  private get ui() {
    return useTalk.getState();
  }

  private dispatch(e: TalkEvent) {
    useTalk.setState((s) => ({ talk: talkReducer(s.talk, e) }));
  }

  private get speed(): Speed {
    return getSettings().speed;
  }

  private vadCfg() {
    return vadConfigFor(getSettings().level, getSettings().wait, this.extraWait);
  }

  private elapsedSec() {
    return this.startedAt ? (Date.now() - this.startedAt) / 1000 : 0;
  }

  /* ------------------------------------------------------------------ start */

  async start(resume?: Turn[]) {
    const s = getSettings();
    this.dispatch({ type: 'reconnecting' });
    useTalk.setState({ errorMessage: null });
    // ACT-04 / TALK-08: never open a session while the permission dialog could be up.
    let mic = await getRecordingPermissionsAsync().catch(() => null);
    if (mic && !mic.granted && mic.canAskAgain) mic = await requestRecordingPermissionsAsync().catch(() => null);
    const micDenied = !mic?.granted;
    useTalk.setState({ micDenied });

    let res: CreateSessionResponse;
    try {
      const memory = this.opts.kind === 'free' ? await recentFacts().catch(() => []) : [];
      res = await api.createSession({
        kind: this.opts.kind,
        ...(this.opts.kind === 'custom' || this.opts.kind === 'free' ? { scenario: this.opts.scenario } : { scenarioId: this.opts.scenario.id }),
        characterId: this.opts.characterId,
        nativeLanguage: s.nativeLanguage,
        uiLanguage: s.uiLanguage,
        level: s.level,
        speed: this.speed,
        mode: this.ui.talk.mode,
        lifeline: s.lifeline,
        corrections: s.corrections,
        ...(this.opts.topic ? { topic: this.opts.topic } : {}),
        ...(memory.length ? { memory } : {}),
        ...(resume?.length ? { resume: resume.slice(-6) } : {}),
      });
    } catch (e) {
      return this.startFailed(e);
    }
    if (this.disposed) return;
    if (!this.startedAt) this.startedAt = Date.now();
    useTalk.setState({ sessionId: res.sessionId, scenario: res.scenario, maxSessionSec: res.limits.maxSessionSec, remainingTodaySec: res.limits.remainingTodaySec });
    this.startClock();
    await conversationAudioMode();
    this.dispatch({ type: 'connected' });
    await this.partnerSays(res.opening.text, res.opening.textNative, res.opening.audioUrl, false);
  }

  private startFailed(e: unknown) {
    const err = e instanceof ApiError ? e : new ApiError('server_error', String(e));
    if (err.code === 'entitlement_required') {
      this.dispose();
      this.opts.onPaywall(this.opts.scenario.title);
      return;
    }
    if (err.code === 'trial_used') {
      this.dispose();
      this.opts.onTrialUsed?.();
      return;
    }
    if (err.code === 'daily_live_limit') {
      this.dispatch({ type: 'limitReached' });
      return;
    }
    useTalk.setState({ errorMessage: err.network ? null : err.message });
    this.dispatch({ type: 'startFailed', code: err.code });
  }

  private startClock() {
    if (this.clockTimer) return;
    this.clockTimer = setInterval(() => {
      if (this.ended || this.pausedAt) return;
      const elapsedMs = Date.now() - this.startedAt;
      useTalk.setState({ elapsedMs });
      const u = this.ui;
      // Hard stop after the limit if the partner never closed the scene.
      if (elapsedMs / 1000 > u.maxSessionSec + 25 && (u.talk.phase === 'listening' || u.talk.phase === 'thinking')) {
        void this.closeAndEnd();
      }
      // ACT-05: fewer than 2 learner turns after 60 s: offer the hint in their language.
      if (!this.autoHintDone && elapsedMs > 60_000 && u.talk.learnerTurns < 2 && u.talk.phase === 'listening' && !u.hint) {
        this.autoHintDone = true;
        void this.requestHint(true);
      }
    }, 1000);
  }

  /* ------------------------------------------------------------------ partner */

  private async partnerSays(text: string, native: string, url: string | null, mayHaveCutIn: boolean) {
    this.lastPartner = { text, url };
    const line: Line = { id: uid(), role: 'partner', text, native, audioUrl: url };
    useTalk.setState((u) => ({ lines: [...u.lines, line], cutMeOffUntil: mayHaveCutIn ? Date.now() + 5000 : 0, helpOffer: false }));
    const startMs = Date.now() - this.startedAt;
    this.turns.push({ i: this.turns.length, role: 'partner', text, lang: 'en', startMs, endMs: startMs });
    this.dispatch({ type: 'partnerSpeaks' });
    await sayLine(text, { url, characterId: this.opts.characterId, speed: this.speed });
    const last = this.turns.at(-1);
    if (last && last.role === 'partner') last.endMs = Date.now() - this.startedAt;
    if (this.disposed || this.ended || this.ui.talk.phase !== 'partner') return;
    this.dispatch({ type: 'partnerDone' });
    if ((this.ui.talk.phase as string) === 'ended') {
      await this.end('partner');
      return;
    }
    await this.listen(true);
  }

  /* ------------------------------------------------------------------ listening */

  /** Opens the mic for a new learner turn (fresh) or keeps the current turn going. */
  private async listen(fresh: boolean) {
    const t = this.ui.talk;
    if (!micShouldBeOn(t) || this.ui.micDenied) {
      if (fresh) this.vad = createVad(Date.now());
      return;
    }
    if (fresh || !this.vad) {
      this.vad = createVad(Date.now());
      useTalk.setState({ learnerSpoke: false, noisy: false });
    }
    await this.startRecording();
  }

  private async startRecording() {
    if (this.recording || this.disposed) return;
    try {
      await this.recorder.prepareToRecordAsync();
      this.recorder.record();
      this.recording = true;
    } catch {
      useTalk.setState({ micDenied: true });
      return;
    }
    if (this.vad) this.vad = continueTurn(this.vad, Date.now());
    if (!this.tickTimer) this.tickTimer = setInterval(() => this.tick(), 100);
  }

  private async stopRecording(): Promise<string | null> {
    if (this.tickTimer) clearInterval(this.tickTimer);
    this.tickTimer = null;
    if (!this.recording) return null;
    this.recording = false;
    try {
      await this.recorder.stop();
      return this.recorder.uri ?? null;
    } catch {
      return null;
    }
  }

  private tick() {
    if (!this.recording || !this.vad) return;
    let metering: number | undefined;
    try {
      metering = this.recorder.getStatus().metering;
    } catch {
      metering = undefined;
    }
    const { state, out } = vadStep(this.vad, metering, Date.now(), this.vadCfg());
    this.vad = state;
    useVad.setState({ out });
    const u = this.ui;
    if (out.event === 'speech_start') {
      useTalk.setState({ learnerSpoke: true, hint: u.hint && !u.hint.loading ? null : u.hint, helpOffer: false });
    }
    if (out.noisy !== u.noisy) useTalk.setState({ noisy: out.noisy });
    if (out.event === 'turn_end' || out.event === 'chunk_full') void this.finishChunk(false);
    else if (out.offerHelp && u.talk.inputMode === 'handsfree') void this.offerHelp();
  }

  /** TALK-02 at 15 s: the partner offers help in character, slowly. */
  private async offerHelp() {
    useTalk.setState({ helpOffer: true });
    if (this.recording) this.recorder.pause();
    const started = Date.now();
    await speakDevice('No rush. Do you want a hint?', characterById(this.opts.characterId), 0.85);
    if (this.disposed || this.ui.talk.phase !== 'listening') return;
    if (this.vad) this.vad = shiftTimers(this.vad, Date.now() - started);
    if (this.recording) this.recorder.record();
  }

  /** A turn boundary: send the chunk. Hands-free keeps listening until the server says it's complete. */
  private async finishChunk(final: boolean) {
    const speechMs = this.vad?.chunkSpeechMs ?? 0;
    const uri = await this.stopRecording();
    const cfg = this.vadCfg();
    const t = this.ui.talk;
    if (!final && (!uri || speechMs < cfg.minSpeechMs)) {
      if (t.phase === 'listening') await this.startRecording();
      return;
    }
    if (final && speechMs < cfg.minSpeechMs && !t.heldText && t.inFlight === 0) {
      // "I'm done" or a release with nothing said: keep listening.
      this.dispatch({ type: 'holdEnd', at: Date.now() });
      if (t.phase === 'listening') await this.listen(false);
      return;
    }
    this.spokenMs += speechMs;
    this.dispatch({ type: 'chunkSent', final, at: Date.now() });
    if (!final && this.ui.talk.inputMode === 'handsfree') {
      if (this.vad) this.vad = continueTurn(this.vad, Date.now());
      await this.startRecording();
    }
    this.enqueue({ uri, final, attempt: 1 });
  }

  private enqueue(job: Job) {
    this.chain = this.chain.then(() => this.upload(job)).catch(() => undefined);
  }

  private async upload(job: Job) {
    const sid = this.ui.sessionId;
    if (!sid || this.ended || this.disposed) return;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), job.attempt === 1 ? 10_000 : 20_000);
    let res: TurnResponse;
    try {
      res = await api.turn(
        sid,
        {
          ...(job.uri ? { audioUri: job.uri } : {}),
          ...(job.text ? { text: job.text } : {}),
          ...(job.typedLang ? { typedLang: job.typedLang } : {}),
          ...(job.final ? { force: '1' as const } : {}),
          ...(job.fix ? { fix: '1' as const } : {}),
          ...(this.ui.lifelineRequested ? { lifelineRequested: '1' as const } : {}),
          elapsedSec: String(Math.round(this.elapsedSec())),
        },
        controller.signal,
      );
    } catch (e) {
      clearTimeout(timer);
      return this.uploadFailed(e, job);
    }
    clearTimeout(timer);
    if (this.ended || this.disposed) return;
    await this.handle(res, job);
  }

  private async uploadFailed(e: unknown, job: Job) {
    if (this.ended || this.disposed) return;
    const err = e instanceof ApiError ? e : new ApiError('server_error', String(e));
    if (err.code === 'daily_live_limit') {
      await this.stopRecording();
      this.dispatch({ type: 'limitReached' });
      return;
    }
    if (err.code === 'session_over') {
      await this.end('limit');
      return;
    }
    if (err.code === 'entitlement_required') {
      await this.end('limit');
      this.opts.onPaywall(this.opts.scenario.title);
      return;
    }
    if (err.code === 'audio_unreadable') {
      this.dispatch({ type: 'nothingHeard' });
      await this.listen(false);
      return;
    }
    // TALK-08: retry once (a slow reply or a model hiccup), then offer standard voice / typing.
    if (job.attempt === 1 && (err.code === 'timeout' || err.code === 'model_unavailable' || err.code === 'server_error')) {
      this.dispatch({ type: 'retry', at: Date.now() });
      this.enqueue({ ...job, attempt: 2 });
      return;
    }
    await this.stopRecording();
    this.dispatch({ type: 'turnFailed', network: err.network, code: err.code, at: Date.now() });
    useTalk.setState({ errorMessage: err.network ? null : err.message });
  }

  private async handle(res: TurnResponse, job: Job) {
    const u = this.ui;
    if (!res.complete) {
      this.dispatch({ type: 'incomplete', text: res.learner.text });
      this.setPendingLearner(res.learner.text);
      if (this.ui.talk.finishPending) await this.finishChunk(true);
      return;
    }
    if (!res.heardSpeech && !res.reply) {
      this.dispatch({ type: 'nothingHeard' });
      if (this.ui.talk.phase === 'listening') await this.listen(false);
      return;
    }
    // A complete turn: the partner answers now; drop the continuation recording.
    await this.stopRecording();
    const startMs = Date.now() - this.startedAt;
    if (res.heardSpeech && res.learner.text) {
      const turnIndex = res.turnIndex;
      this.sessionTurnIndex = turnIndex;
      const pendingId = u.lines.find((l) => l.pending)?.id;
      const learnerLine: Line = { id: pendingId ?? uid(), role: 'learner', text: res.learner.text, turnIndex, typed: !!job.text, ...(res.correction ? { correction: res.correction } : {}) };
      useTalk.setState((s) => ({ lines: pendingId ? s.lines.map((l) => (l.id === pendingId ? learnerLine : l)) : job.fix ? replaceLastLearner(s.lines, learnerLine) : [...s.lines, learnerLine], lifelineRequested: false }));
      if (job.fix) this.turns = dropLastPartner(this.turns);
      this.turns.push({ i: this.turns.length, role: 'learner', text: res.learner.text, lang: res.learner.lang, startMs: Math.max(0, startMs - 3000), endMs: startMs });
      if (res.correction) this.events.push({ type: 'correction', turnIndex, payload: res.correction });
    } else {
      useTalk.setState((s) => ({ lines: s.lines.filter((l) => !l.pending) }));
    }
    if (res.lifelineSaidBack) {
      const cardId = this.ui.lifeline?.id;
      useTalk.setState((s) => ({ lifeline: s.lifeline ? { ...s.lifeline, saidBack: true } : null }));
      // The green "You said it" stays a moment, then the conversation has the screen again.
      setTimeout(() => {
        if (useTalk.getState().lifeline?.id === cardId) useTalk.setState({ lifeline: null });
      }, 7000);
      const ev = [...this.events].reverse().find((e) => e.type === 'lifeline');
      if (ev) (ev.payload as Lifeline).saidBack = true;
    }
    if (res.lifeline) await this.showLifeline(res.lifeline, res.turnIndex);
    if (res.taskDone?.length) {
      useTalk.setState((s) => ({ tasksDone: [...new Set([...s.tasksDone, ...res.taskDone!])] }));
      for (const id of res.taskDone) this.events.push({ type: 'task_done', turnIndex: res.turnIndex, payload: { taskId: id } });
    }
    if (res.hint?.length) useTalk.setState({ hint: { options: res.hint, loading: false, auto: false } });
    this.dispatch({ type: 'reply', heardSpeech: res.heardSpeech, hasReply: !!res.reply, learnerText: res.learner.text, end: !!res.end, at: Date.now() });
    if (res.reply) {
      const mayHaveCutIn = !job.text && !job.final && this.ui.talk.inputMode === 'handsfree';
      // A pending lifeline card stays up until it is said back, or the learner moves on twice.
      if (!res.lifeline && !res.lifelineSaidBack && this.ui.lifeline && !this.ui.lifeline.saidBack) {
        this.lifelineAge++;
        if (this.lifelineAge >= 2) useTalk.setState({ lifeline: null });
      } else this.lifelineAge = 0;
      await this.partnerSays(res.reply.text, res.reply.textNative, res.reply.audioUrl, mayHaveCutIn);
    } else {
      await this.listen(true);
    }
  }

  private setPendingLearner(text: string) {
    useTalk.setState((s) => {
      const existing = s.lines.find((l) => l.pending);
      if (existing) return { lines: s.lines.map((l) => (l.pending ? { ...l, text } : l)) };
      return { lines: [...s.lines, { id: uid(), role: 'learner', text, pending: true }] };
    });
  }

  /** TALK-03: the card slides up, and the phrase is saved to Phrases at once. */
  private async showLifeline(l: Lifeline, turnIndex: number) {
    const card: LifelineCard = { ...l, id: uid(), phraseSaved: false };
    useTalk.setState({ lifeline: card });
    this.events.push({ type: 'lifeline', turnIndex, payload: { ...l } });
    const sc = this.ui.scenario ?? this.opts.scenario;
    try {
      await savePhrase({ en: l.englishText, native: l.nativeText, source: 'lifeline', scenarioId: sc.id, scenarioTitle: sc.title, conversationId: this.ui.conversationId });
      useTalk.setState((s) => ({ lifeline: s.lifeline?.id === card.id ? { ...s.lifeline, phraseSaved: true } : s.lifeline }));
      if (!getSettings().firstPhrase) getSettings().set({ firstPhrase: { en: l.englishText, native: l.nativeText } });
    } catch {
      /* the recap saves it again */
    }
  }

  /* ------------------------------------------------------------------ controls */

  /** TALK-02 "I'm done": end the turn now. */
  async imDone() {
    const t = this.ui.talk;
    if (t.phase !== 'listening') return;
    if (t.inFlight > 0 && !this.recording) {
      this.dispatch({ type: 'finishRequested', at: Date.now() });
      return;
    }
    if (t.inFlight > 0) {
      this.dispatch({ type: 'finishRequested', at: Date.now() });
      return;
    }
    await this.finishChunk(true);
  }

  async holdStart() {
    this.dispatch({ type: 'holdStart' });
    if (!this.ui.talk.holding) return;
    this.vad = createVad(Date.now());
    useTalk.setState({ hint: null });
    await this.startRecording();
  }

  async holdEnd() {
    if (!this.ui.talk.holding) return;
    // Hold to talk turns the patience off: release sends.
    await this.finishChunk(true);
    this.dispatch({ type: 'holdEnd', at: Date.now() });
  }

  async sendTyped(text: string, typedLang?: string) {
    const clean = text.trim();
    if (!clean || this.ui.talk.phase === 'partner' || this.ui.talk.phase === 'thinking') return;
    await this.stopRecording();
    const s = getSettings();
    const native = typedLang && typedLang !== 'en';
    if (native) useTalk.setState({ lifelineRequested: true });
    this.dispatch({ type: 'chunkSent', final: true, at: Date.now() });
    this.setPendingLearner(clean);
    this.enqueue({ uri: null, text: clean, typedLang: typedLang ?? (s.lifeline ? undefined : 'en'), final: true, attempt: 1 });
  }

  /** TALK-06: "That's not what I said" with the corrected words. Never a correction for a mis-hearing. */
  async fixMisheard(lineId: string, text: string) {
    const lines = this.ui.lines;
    const idx = lines.findIndex((l) => l.id === lineId);
    if (idx < 0) return;
    const line = lines[idx]!;
    this.events.push({ type: 'mishear_fix', turnIndex: line.turnIndex ?? 0, payload: { from: line.text, to: text } });
    api.feedback({ sessionId: this.ui.sessionId ?? undefined, turnIndex: line.turnIndex, kind: 'misheard' }).catch(() => {});
    const lastLearner = [...lines].reverse().find((l) => l.role === 'learner' && !l.pending);
    const isLatest = lastLearner?.id === lineId && this.ui.talk.phase === 'listening';
    useTalk.setState((s) => ({
      lines: s.lines.map((l) => (l.id === lineId ? { ...l, text, correction: undefined } : l)).filter((l, i) => !(isLatest && i > idx && l.role === 'partner')),
    }));
    if (isLatest) {
      await this.stopRecording();
      stopPlayback();
      this.dispatch({ type: 'chunkSent', final: true, at: Date.now() });
      this.enqueue({ uri: null, text, final: true, fix: true, attempt: 1 });
    }
  }

  /** TALK-04 */
  async requestHint(auto = false) {
    const sid = this.ui.sessionId;
    const sc = this.ui.scenario ?? this.opts.scenario;
    const fallback = sc.keyPhrases.slice(Math.min(this.ui.tasksDone.length, Math.max(0, sc.keyPhrases.length - 3)), Math.min(this.ui.tasksDone.length, Math.max(0, sc.keyPhrases.length - 3)) + 3);
    useTalk.setState({ hint: { options: [], loading: true, auto } });
    if (!auto) this.events.push({ type: 'hint', turnIndex: this.sessionTurnIndex, payload: { requested: true } });
    // If the model doesn't answer within 2 seconds, show the scenario's key phrases.
    const timer = setTimeout(() => {
      const h = this.ui.hint;
      if (h?.loading) useTalk.setState({ hint: { options: fallback, loading: false, auto } });
    }, 2000);
    try {
      if (!sid) throw new Error('no session');
      const r = await api.hint(sid);
      clearTimeout(timer);
      if (this.ui.hint) useTalk.setState({ hint: { options: r.options, loading: false, auto } });
    } catch {
      clearTimeout(timer);
      if (this.ui.hint?.loading) useTalk.setState({ hint: { options: fallback, loading: false, auto } });
    }
  }

  closeHint() {
    useTalk.setState({ hint: null });
  }

  /** A hint option was played: it counts as a phrase the learner needed. */
  async useHint(o: HintOption) {
    this.events.push({ type: 'hint', turnIndex: this.sessionTurnIndex, payload: o });
    const sc = this.ui.scenario ?? this.opts.scenario;
    await savePhrase({ en: o.en, native: o.native, source: 'hint', scenarioId: sc.id, scenarioTitle: sc.title, conversationId: this.ui.conversationId }).catch(() => {});
    if (this.recording) this.recorder.pause();
    const started = Date.now();
    await speakOrPlay(o.en, this.opts.characterId, true);
    if (this.vad) this.vad = shiftTimers(this.vad, Date.now() - started);
    if (this.recording && this.ui.talk.phase === 'listening') this.recorder.record();
  }

  /** TALK-03 chip: "Say it in Spanish, I'll give you the English." */
  requestLifeline() {
    useTalk.setState({ lifelineRequested: true });
  }

  async toggleMute() {
    const muted = !this.ui.talk.muted;
    this.dispatch({ type: 'mute', on: muted });
    if (muted) {
      this.muteAt = Date.now();
      if (this.recording) this.recorder.pause();
      if (this.tickTimer) clearInterval(this.tickTimer);
      this.tickTimer = null;
    } else {
      if (this.vad && this.muteAt) this.vad = shiftTimers(this.vad, Date.now() - this.muteAt);
      this.muteAt = null;
      if (this.recording) {
        this.recorder.record();
        this.tickTimer = setInterval(() => this.tick(), 100);
      } else if (this.ui.talk.phase === 'listening') await this.listen(false);
    }
  }

  async setInputMode(mode: 'handsfree' | 'hold') {
    getSettings().set({ inputMode: mode });
    this.dispatch({ type: 'inputMode', mode });
    if (mode === 'hold') await this.stopRecording();
    else if (this.ui.talk.phase === 'listening') await this.listen(false);
  }

  /** TALK-06 replay and slow replay of the partner's last line. The mic waits meanwhile. */
  async replay(slow: boolean) {
    const p = this.lastPartner;
    if (!p) return;
    const wasListening = this.ui.talk.phase === 'listening';
    if (this.recording) this.recorder.pause();
    if (this.tickTimer) clearInterval(this.tickTimer);
    this.tickTimer = null;
    const started = Date.now();
    await sayLine(p.text, { url: p.url, characterId: this.opts.characterId, speed: this.speed, slow });
    if (this.disposed) return;
    if (this.vad) this.vad = shiftTimers(this.vad, Date.now() - started);
    if (wasListening && this.ui.talk.phase === 'listening' && this.recording && !this.ui.talk.muted) {
      this.recorder.record();
      this.tickTimer = setInterval(() => this.tick(), 100);
    }
  }

  /** TALK-02 "You cut me off": stop, apologise, wait longer for the rest of the session. */
  async cutMeOff() {
    if (this.ui.talk.phase !== 'partner') return;
    stopPlayback();
    this.cutOff = true;
    this.extraWait *= 1.4;
    const sid = this.ui.sessionId;
    if (sid) api.cutMeOff(sid, { turnIndex: this.sessionTurnIndex }).catch(() => {});
    this.events.push({ type: 'cut_me_off', turnIndex: this.sessionTurnIndex, payload: null });
    const lines = this.ui.lines;
    const lastLearner = [...lines].reverse().find((l) => l.role === 'learner');
    useTalk.setState((s) => ({ lines: s.lines.slice(0, -1), cutMeOffUntil: 0, lifeline: s.lifeline && !s.lifeline.saidBack ? s.lifeline : null }));
    this.turns = dropLastPartner(this.turns);
    this.dispatch({ type: 'cutMeOff' });
    if (lastLearner) {
      useTalk.setState((s) => ({ lines: s.lines.map((l) => (l.id === lastLearner.id ? { ...l, pending: true } : l)), talk: { ...s.talk, heldText: lastLearner.text } }));
    }
    await speakDevice('Sorry, go on.', characterById(this.opts.characterId), 0.9);
    if (this.disposed || this.ended) return;
    this.vad = createVad(Date.now());
    this.vad = { ...this.vad, everSpoke: true, lastVoiceAt: Date.now() };
    await this.startRecording();
  }

  /** App went to the background (TALK-01): pause; within 2 minutes, carry on. */
  async pause() {
    if (this.ended || this.pausedAt) return;
    this.pausedAt = Date.now();
    stopPlayback();
    await this.stopRecording();
    this.dispatch({ type: 'pause' });
  }

  async resume() {
    if (!this.pausedAt) return;
    const away = Date.now() - this.pausedAt;
    this.pausedAt = null;
    this.startedAt += away;
    if (away > 120_000) {
      await this.end('user');
      return;
    }
    this.dispatch({ type: 'resume' });
    if (this.ui.talk.phase === 'listening') await this.listen(true);
  }

  /** TALK-08 reconnect: a new session with the same scenario and the last turns as context. */
  async reconnect() {
    useTalk.setState({ errorMessage: null });
    await this.start(this.turns.length ? this.turns : undefined);
  }

  /** TALK-07 / ACC-03: continue in standard voice (hold to talk, the phone's voice). */
  async switchToStandard() {
    await this.stopRecording();
    stopPlayback();
    this.dispatch({ type: 'switchMode', mode: 'standard' });
    await this.start(this.turns.length ? this.turns : undefined);
  }

  private async closeAndEnd() {
    if (this.ended) return;
    await this.stopRecording();
    await speakDevice("That's all the time we have. Great job today!", characterById(this.opts.characterId), 0.9);
    await this.end('limit');
  }

  /* ------------------------------------------------------------------ end (TALK-10) */

  async end(endedBy: 'user' | 'limit' | 'error' | 'partner'): Promise<string> {
    const conversationId = this.ui.conversationId;
    if (this.ended) return conversationId;
    this.ended = true;
    stopPlayback();
    await this.stopRecording();
    this.stopTimers();
    this.dispatch({ type: 'end' });
    await playbackAudioMode();
    const u = this.ui;
    const sc = u.scenario ?? this.opts.scenario;
    const durationSec = this.startedAt ? (Date.now() - this.startedAt) / 1000 : 0;
    const spokenSec = this.spokenMs / 1000;
    const conv: Conversation = {
      id: conversationId,
      sessionId: u.sessionId,
      kind: this.opts.kind,
      scenario: sc,
      startedAt: this.startedAt || Date.now(),
      durationSec,
      spokenSec,
      learnerTurns: u.talk.learnerTurns,
      lifelines: this.events.filter((e) => e.type === 'lifeline').length,
      tasksDone: u.tasksDone.length,
      tasksTotal: sc.tasks.length,
      turns: this.turns,
      events: this.events,
      recap: null,
      recapStatus: u.sessionId ? 'pending' : 'failed',
      endedBy,
      cutMeOff: this.cutOff,
    };
    await saveConversation(conv).catch(() => {});
    if (u.talk.learnerTurns > 0) await markActivity('conversation', spokenSec).catch(() => {});
    useTalk.setState({ endedConversationId: conversationId });
    if (u.sessionId) void finishRecap(conv);
    return conversationId;
  }

  private stopTimers() {
    if (this.tickTimer) clearInterval(this.tickTimer);
    if (this.clockTimer) clearInterval(this.clockTimer);
    this.tickTimer = null;
    this.clockTimer = null;
  }

  dispose() {
    this.disposed = true;
    this.stopTimers();
    stopPlayback();
    if (this.recording) {
      this.recording = false;
      this.recorder.stop().catch(() => {});
    }
  }
}

async function speakOrPlay(text: string, characterId: string, slow: boolean) {
  await playPhrase(text, { characterId, slow });
}

function replaceLastLearner(lines: Line[], line: Line): Line[] {
  const idx = [...lines].map((l) => l.role).lastIndexOf('learner');
  if (idx < 0) return [...lines, line];
  const out = lines.slice(0, idx + 1);
  out[idx] = { ...line, id: lines[idx]!.id };
  return out;
}

function dropLastPartner(turns: Turn[]): Turn[] {
  const idx = turns.map((t) => t.role).lastIndexOf('partner');
  return idx < 0 ? turns : [...turns.slice(0, idx), ...turns.slice(idx + 1)];
}

/** POST /end, then store the recap; offline, queue it (TALK-10). */
export async function finishRecap(conv: Conversation): Promise<Recap | null> {
  if (!conv.sessionId) return null;
  try {
    const { recap } = await api.endSession(conv.sessionId, {
      durationSec: conv.durationSec,
      endedBy: conv.endedBy as 'user',
      turns: conv.turns,
      events: conv.events,
      spokenSec: conv.spokenSec,
    });
    await setRecap(conv.id, recap, 'done');
    for (const p of recap.phrases.filter((x) => x.source === 'lifeline' || x.source === 'hint')) {
      await savePhrase({ en: p.en, native: p.native, source: p.source === 'lifeline' ? 'lifeline' : p.source === 'hint' ? 'hint' : 'correction', scenarioId: conv.scenario.id, scenarioTitle: conv.scenario.title, conversationId: conv.id }).catch(() => {});
    }
    if (recap.facts.length) await saveFacts(recap.facts).catch(() => {});
    return recap;
  } catch (e) {
    const offline = e instanceof ApiError && e.network;
    await setRecap(conv.id, null, offline ? 'queued' : 'failed');
    return null;
  }
}
