import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type {
  Correction,
  CreateSessionRequest,
  HintOption,
  Lifeline,
  Scenario,
  SessionKind,
  SessionMode,
  Speed,
  TurnResponse,
  UiLanguage,
  Level,
} from '../contract.js';
import { characterById, type Character } from '../content/characters.js';
import { findScenario, localize } from '../content/catalogue.js';
import { HttpError } from '../errors.js';
import type { ChatMsg, LlmClient } from '../llm/client.js';
import { LlmError } from '../llm/client.js';
import { errInfo, userTag, type Logger } from '../log.js';
import { joinPcm, pcmSeconds, pcmToWav } from '../audio/pcm.js';
import { buildSystemPrompt, turnContextText } from './prompts.js';
import { msg } from './messages.js';

export const TurnOutputSchema = z.object({
  learner: z.object({ text: z.string().max(2000), langs: z.array(z.string().max(20)).max(4) }),
  heardSpeech: z.boolean(),
  complete: z.boolean(),
  askedForTime: z.boolean(),
  lifeline: z.object({ nativeText: z.string().max(300), englishText: z.string().max(300) }).nullable(),
  lifelineSaidBack: z.boolean(),
  correction: z
    .object({ said: z.string().max(300), better: z.string().max(300), whyNative: z.string().max(400), kind: z.enum(['meaning', 'grammar', 'word']) })
    .nullable(),
  hint: z.array(z.object({ en: z.string().max(200), native: z.string().max(240) })).max(3),
  tasksDone: z.array(z.string().max(10)).max(5),
  end: z.enum(['tasks_done', 'learner_asked']).nullable(),
  reply: z.string().max(600),
  replyNative: z.string().max(800),
});
export type TurnOutput = z.infer<typeof TurnOutputSchema>;

type HistoryItem = { role: 'learner' | 'partner'; text: string };

export type Session = {
  id: string;
  userId: string;
  kind: SessionKind;
  mode: SessionMode;
  scenario: Scenario;
  character: Character;
  nativeLanguage: string;
  uiLanguage: UiLanguage;
  level: Level;
  speed: Speed;
  lifelineOn: boolean;
  corrections: 'during' | 'recap';
  topic?: string;
  memory?: string[];
  system: string;
  createdAt: number;
  lastActivityAt: number;
  maxSec: number;
  history: HistoryItem[];
  learnerTurns: number;
  lifelines: Lifeline[];
  pendingLifeline: string | null;
  lifelineTry: number;
  lastCorrectionTurn: number;
  shownCorrections: Correction[];
  heldCorrections: Correction[];
  hints: HintOption[];
  tasksDone: Set<string>;
  /** Audio of an incomplete turn, joined to the next chunk. Dropped once the turn completes. */
  pending: { pcm: Buffer; text: string } | null;
  /** Text of a turn the partner cut off ("You cut me off"), continued by the next chunk. */
  cutOffPrefix: string | null;
  ended: boolean;
  closingSent: boolean;
};

export type TurnInput = {
  pcm?: Buffer;
  text?: string;
  typedLang?: string;
  force: boolean;
  lifelineRequested: boolean;
  fix: boolean;
  elapsedSec?: number;
};

const MAX_HISTORY = 24;
const MAX_JOINED_SEC = 55;

/** Sessions live in memory for SESSION_TTL_HOURS (turn text and events only, never audio). */
export class SessionStore {
  private readonly sessions = new Map<string, Session>();
  private readonly timer: NodeJS.Timeout;
  constructor(
    private readonly ttlMs: number,
    private readonly now: () => number = Date.now,
  ) {
    this.timer = setInterval(() => this.sweep(), 10 * 60_000);
    this.timer.unref();
  }
  put(s: Session) {
    this.sessions.set(s.id, s);
  }
  get(id: string, userId: string): Session | null {
    const s = this.sessions.get(id);
    return s && s.userId === userId ? s : null;
  }
  byUser(userId: string): Session[] {
    return [...this.sessions.values()].filter((s) => s.userId === userId);
  }
  deleteUser(userId: string): number {
    let n = 0;
    for (const [id, s] of this.sessions) {
      if (s.userId === userId) {
        this.sessions.delete(id);
        n++;
      }
    }
    return n;
  }
  private sweep() {
    const now = this.now();
    for (const [id, s] of this.sessions) if (now - s.lastActivityAt > this.ttlMs) this.sessions.delete(id);
  }
  close() {
    clearInterval(this.timer);
  }
}

export function resolveScenario(req: CreateSessionRequest, character: Character): Scenario {
  if (req.kind === 'custom' || req.kind === 'free') {
    if (!req.scenario) throw new HttpError(400, 'bad_request', msg(req.uiLanguage, 'badRequest'));
    return { ...req.scenario, partnerName: character.name, characterId: character.id };
  }
  const cat = findScenario(req.scenarioId ?? '');
  if (!cat) throw new HttpError(404, 'not_found', msg(req.uiLanguage, 'noScenario'));
  return localize(cat, req.uiLanguage, character.name);
}

export function newSession(req: CreateSessionRequest, userId: string, maxSec: number, now: number): Session {
  const requested = req.kind === 'custom' || req.kind === 'free' ? req.characterId : (findScenario(req.scenarioId ?? '')?.characterId ?? req.characterId);
  const character = characterById(req.kind === 'scenario' || req.kind === 'trial' ? requested : req.characterId);
  const scenario = resolveScenario(req, character);
  const history: HistoryItem[] = [];
  for (const t of req.resume ?? []) history.push({ role: t.role, text: t.text });
  if (!history.length) history.push({ role: 'partner', text: scenario.openingLine });
  return {
    id: `ses_${randomUUID()}`,
    userId,
    kind: req.kind,
    mode: req.mode,
    scenario,
    character,
    nativeLanguage: req.nativeLanguage,
    uiLanguage: req.uiLanguage,
    level: req.level,
    speed: req.speed,
    lifelineOn: req.lifeline,
    corrections: req.corrections ?? 'during',
    ...(req.topic ? { topic: req.topic } : {}),
    ...(req.memory?.length ? { memory: req.memory } : {}),
    system: buildSystemPrompt({
      scenario,
      character,
      kind: req.kind,
      level: req.level,
      nativeLanguage: req.nativeLanguage,
      uiLanguage: req.uiLanguage,
      lifeline: req.lifeline,
      ...(req.topic ? { topic: req.topic } : {}),
      ...(req.memory?.length ? { memory: req.memory } : {}),
    }),
    createdAt: now,
    lastActivityAt: now,
    maxSec,
    history,
    learnerTurns: (req.resume ?? []).filter((t) => t.role === 'learner').length,
    lifelines: [],
    pendingLifeline: null,
    lifelineTry: 0,
    lastCorrectionTurn: -10,
    shownCorrections: [],
    heldCorrections: [],
    hints: [],
    tasksDone: new Set(),
    pending: null,
    cutOffPrefix: null,
    ended: false,
    closingSent: false,
  };
}

const primaryLang = (langs: string[]) => {
  const uniq = [...new Set(langs.map((l) => l.trim()).filter(Boolean))];
  if (!uniq.length) return 'en';
  return uniq.length === 1 ? uniq[0]! : uniq.join('+');
};

/** Pulls "X" out of "Try: X" / "Try again: X" so the app knows what to listen for. */
export function sentenceToSayBack(reply: string, fallback: string): string {
  const m = /try(?: again)?\s*:\s*["“]?([^"”]+?)["”]?\s*$/i.exec(reply.trim());
  return (m?.[1] ?? fallback).trim();
}

/**
 * One learner turn (TALK-02, TALK-03, TALK-05): build the messages, call the audio model,
 * then apply the rules the model can't be trusted with alone (correction rate limit, task ids,
 * pending lifelines, the semantic "not finished yet" join).
 */
export async function runTurn(s: Session, input: TurnInput, llm: LlmClient, log: Logger, now: number, timeoutMs: number): Promise<TurnResponse> {
  if (s.ended) throw new HttpError(409, 'session_over', msg(s.uiLanguage, 'sessionOver'));
  const elapsedSec = Math.max(input.elapsedSec ?? 0, (now - s.createdAt) / 1000);
  if (elapsedSec > s.maxSec + 60) throw new HttpError(409, 'session_over', msg(s.uiLanguage, 'sessionOver'));

  // TALK-06: a typed fix replaces the last learner line; no correction is given for it.
  if (input.fix && input.text) {
    const last = [...s.history].reverse().find((h) => h.role === 'learner');
    if (last) last.text = input.text;
    const lastPartner = s.history.at(-1);
    if (lastPartner?.role === 'partner') s.history.pop();
    s.learnerTurns = Math.max(0, s.learnerTurns - 1);
    s.pending = null;
  }

  let pcm = input.pcm;
  let continuation: string | null = s.cutOffPrefix;
  if (pcm && s.pending) {
    continuation = [s.cutOffPrefix, s.pending.text].filter(Boolean).join(' ') || null;
    pcm = pcmSeconds(s.pending.pcm) + pcmSeconds(pcm) > MAX_JOINED_SEC ? pcm : joinPcm(s.pending.pcm, pcm);
  }
  const typed = !pcm && !!input.text;
  const closing = !s.closingSent && elapsedSec >= s.maxSec - 15;

  const context = turnContextText({
    elapsedSec,
    maxSec: s.maxSec,
    learnerTurns: s.learnerTurns,
    lifelinesUsed: s.lifelines.length,
    pendingLifeline: s.pendingLifeline,
    lifelineTry: s.lifelineTry,
    tasksDone: [...s.tasksDone],
    final: input.force || typed || (!!pcm && !!s.pending && pcmSeconds(pcm) >= MAX_JOINED_SEC - 1),
    continuation,
    lifelineRequested: input.lifelineRequested,
    typed,
    closing,
  });

  const messages: ChatMsg[] = [{ role: 'system', content: s.system }];
  for (const h of s.history.slice(-MAX_HISTORY)) messages.push(h.role === 'partner' ? { role: 'assistant', content: h.text } : { role: 'user', content: h.text });
  if (pcm) {
    messages.push({ role: 'user', content: [{ type: 'text', text: context }, { type: 'input_audio', input_audio: { data: pcmToWav(pcm).toString('base64'), format: 'wav' } }] });
  } else {
    messages.push({ role: 'user', content: `${context}\n${input.text ?? ''}` });
  }

  let out: TurnOutput;
  try {
    out = await llm.completeJson({ name: 'learner_turn', schema: TurnOutputSchema, messages, maxTokens: 700, timeoutMs });
  } catch (err) {
    log.warn('turn.model_failed', { sid: s.id.slice(-8), ...errInfo(err) });
    if (err instanceof LlmError) throw new HttpError(502, 'model_unavailable', msg(s.uiLanguage, 'modelUnavailable'));
    throw err;
  }
  s.lastActivityAt = now;

  const learnerText = (typed ? (input.text ?? '') : out.learner.text).trim();
  const langs = typed ? [input.typedLang ?? 'en'] : out.learner.langs;

  // Nothing heard: don't count the turn; keep any earlier chunk waiting.
  if (!typed && (!out.heardSpeech || !learnerText)) {
    return {
      turnIndex: s.learnerTurns,
      complete: true,
      heardSpeech: false,
      learner: { text: '', lang: 'en', langs: [] },
      reply: { text: out.reply || "Sorry, I didn't catch that. Can you say it again?", textNative: out.replyNative, audioUrl: null },
    };
  }

  const final = input.force || typed;
  if (!out.complete && !final && pcm) {
    s.pending = { pcm, text: learnerText };
    return { turnIndex: s.learnerTurns, complete: false, heardSpeech: true, learner: { text: learnerText, lang: primaryLang(langs), langs } };
  }

  // Complete turn.
  s.pending = null;
  s.cutOffPrefix = null;
  const turnIndex = s.learnerTurns;
  s.learnerTurns++;
  s.history.push({ role: 'learner', text: learnerText });

  const res: TurnResponse = { turnIndex, complete: true, heardSpeech: true, learner: { text: learnerText, lang: primaryLang(langs), langs } };

  // Lifeline (TALK-03).
  if (s.pendingLifeline && out.lifelineSaidBack) {
    res.lifelineSaidBack = true;
    const last = s.lifelines.at(-1);
    if (last) last.saidBack = true;
    s.pendingLifeline = null;
    s.lifelineTry = 0;
  } else if (s.pendingLifeline && !out.lifeline) {
    s.lifelineTry++;
    if (s.lifelineTry >= 2) {
      s.pendingLifeline = null;
      s.lifelineTry = 0;
    }
  }
  if (out.lifeline && s.lifelineOn && out.lifeline.englishText.trim()) {
    const l: Lifeline = { nativeText: out.lifeline.nativeText.trim() || learnerText, englishText: out.lifeline.englishText.trim(), saidBack: false };
    s.lifelines.push(l);
    s.pendingLifeline = sentenceToSayBack(out.reply, l.englishText);
    s.lifelineTry = 0;
    res.lifeline = l;
  }

  // Corrections (TALK-05): at most one every two learner turns, never on a lifeline turn,
  // and only during the conversation if the learner wants them there. The rest wait for the recap.
  if (out.correction && out.correction.better.trim() && out.correction.better.trim() !== out.correction.said.trim()) {
    const allowed = s.corrections === 'during' && !res.lifeline && turnIndex - s.lastCorrectionTurn >= 2;
    if (allowed) {
      res.correction = out.correction;
      s.shownCorrections.push(out.correction);
      s.lastCorrectionTurn = turnIndex;
    } else if (!res.lifeline) {
      s.heldCorrections.push(out.correction);
    }
  }

  const validTasks = new Set(s.scenario.tasks.map((t) => t.id));
  const newTasks = out.tasksDone.filter((t) => validTasks.has(t) && !s.tasksDone.has(t));
  newTasks.forEach((t) => s.tasksDone.add(t));
  if (newTasks.length) res.taskDone = newTasks;
  if (out.hint.length) {
    res.hint = out.hint;
    s.hints.push(...out.hint);
  }

  let reply = out.reply.trim();
  if (!reply) reply = res.lifeline ? `Try: ${res.lifeline.englishText}` : "Sorry, could you say that again?";
  if (out.askedForTime) reply = 'Sure, take your time.';
  s.history.push({ role: 'partner', text: reply });
  res.reply = { text: reply, textNative: out.replyNative.trim(), audioUrl: null };

  const allDone = validTasks.size > 0 && s.tasksDone.size === validTasks.size;
  if (out.end) res.end = out.end;
  else if (closing) res.end = 'time';
  else if (allDone && s.kind !== 'free' && /bye|feel better|have a (good|great|nice)|take care|see you|you're all set|you are all set/i.test(reply)) res.end = 'tasks_done';
  if (closing) s.closingSent = true;

  log.info('turn.done', {
    sid: s.id.slice(-8),
    uid: userTag(s.userId),
    idx: turnIndex,
    audioSec: pcm ? Number(pcmSeconds(pcm).toFixed(1)) : 0,
    joined: !!continuation,
    lifeline: !!res.lifeline,
    saidBack: !!res.lifelineSaidBack,
    correction: !!res.correction,
    tasks: newTasks.length,
    end: res.end ?? null,
  });
  return res;
}

/** "You cut me off" (TALK-02): drop the partner's last reply and let the next chunk continue the turn. */
export function cutMeOff(s: Session) {
  const last = s.history.at(-1);
  if (last?.role !== 'partner') return;
  s.history.pop();
  const learner = s.history.at(-1);
  if (learner?.role === 'learner') {
    s.history.pop();
    s.learnerTurns = Math.max(0, s.learnerTurns - 1);
    s.cutOffPrefix = learner.text;
  }
}
