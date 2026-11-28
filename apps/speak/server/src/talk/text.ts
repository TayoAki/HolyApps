import { z } from 'zod';
import type {
  Correction,
  CustomScenarioRequest,
  EndSessionRequest,
  HintOption,
  PocketCard,
  Recap,
  RecapPhrase,
  Scenario,
  UiLanguage,
} from '../contract.js';
import type { Character } from '../content/characters.js';
import type { LlmClient } from '../llm/client.js';
import { helpLanguageName, languageName } from './prompts.js';
import type { Session } from './sessions.js';

/* ------------------------------------------------------------------ hints (TALK-04) */

const HintSchema = z.object({ options: z.array(z.object({ en: z.string().min(2).max(160), native: z.string().max(200) })).min(1).max(3) });

/** The scenario's key phrases for the current task: the fallback when the model is slow. */
export function keyPhraseHints(s: Session): HintOption[] {
  const phrases = s.scenario.keyPhrases;
  if (!phrases.length) return [{ en: 'Can you say that again, please?', native: '' }];
  const offset = Math.min(s.tasksDone.size, Math.max(0, phrases.length - 2));
  return phrases.slice(offset, offset + 3).map((p) => ({ en: p.en, native: p.native }));
}

export async function hintFor(llm: LlmClient, s: Session, timeoutMs: number): Promise<HintOption[]> {
  const nextTask = s.scenario.tasks.find((t) => !s.tasksDone.has(t.id));
  const lastPartner = [...s.history].reverse().find((h) => h.role === 'partner')?.text ?? s.scenario.openingLine;
  const help = helpLanguageName(s.uiLanguage);
  const out = await llm.completeJson({
    name: 'hint',
    schema: HintSchema,
    maxTokens: 300,
    timeoutMs,
    messages: [
      {
        role: 'system',
        content: `You help an adult English learner (level ${s.level}) answer in a roleplay. Give 2 or 3 short, natural things they could say next, at their level (A1-A2: 4 to 9 words). Each option: "en" in English and "native" in ${help}${s.uiLanguage === 'en' ? ' (leave empty)' : ''}. Return JSON.`,
      },
      {
        role: 'user',
        content: `Situation: ${s.scenario.setting}\n${nextTask ? `Their next task: ${nextTask.label}\n` : ''}Recent lines:\n${s.history
          .slice(-6)
          .map((h) => `${h.role === 'partner' ? s.character.name : 'Learner'}: ${h.text}`)
          .join('\n')}\nThe partner just said: "${lastPartner}"`,
      },
    ],
  });
  return out.options;
}

/* ------------------------------------------------------------------ recap (TALK-10) */

const RecapDraftSchema = z.object({
  summaryNative: z.string().min(3).max(400),
  wins: z.array(z.string().min(3).max(200)).max(2),
  fixes: z.array(z.object({ said: z.string().max(300), better: z.string().max(300), whyNative: z.string().max(400), kind: z.enum(['meaning', 'grammar', 'word']) })).max(3),
  facts: z.array(z.string().max(200)).max(5),
});

const SHORT_SUMMARY: Record<UiLanguage, string> = {
  en: 'A short one. Try again and say a little more each time.',
  es: 'Fue corta. Inténtalo otra vez y di un poco más cada vez.',
  'pt-BR': 'Foi curtinha. Tente de novo e fale um pouco mais a cada vez.',
};

export function recapPhrases(s: Session, req: EndSessionRequest): RecapPhrase[] {
  const out: RecapPhrase[] = [];
  const seen = new Set<string>();
  const add = (p: RecapPhrase) => {
    const k = p.en.toLowerCase().replace(/[^a-z ]/g, '').trim();
    if (!k || seen.has(k)) return;
    seen.add(k);
    out.push(p);
  };
  for (const l of s.lifelines) add({ en: l.englishText, native: l.nativeText, source: 'lifeline' });
  for (const e of req.events) {
    if (e.type === 'lifeline') {
      const p = e.payload as { englishText?: string; nativeText?: string } | null;
      if (p?.englishText) add({ en: p.englishText, native: p.nativeText ?? '', source: 'lifeline' });
    }
    if (e.type === 'hint') {
      const p = e.payload as { en?: string; native?: string } | null;
      if (p?.en) add({ en: p.en, native: p.native ?? '', source: 'hint' });
    }
  }
  // Corrections are often fragments ("son has"); they live in the recap's fixes, not in Phrases.
  for (const k of s.scenario.keyPhrases.slice(0, out.length < 2 ? 2 : 1)) add({ en: k.en, native: k.native, source: 'key' });
  return out.slice(0, 8);
}

export async function buildRecap(llm: LlmClient, s: Session, req: EndSessionRequest, timeoutMs: number): Promise<Recap> {
  const clientDone = new Set(req.events.filter((e) => e.type === 'task_done').map((e) => String((e.payload as { taskId?: string } | null)?.taskId ?? '')));
  const tasks = s.scenario.tasks.map((t) => ({ id: t.id, label: t.label, done: s.tasksDone.has(t.id) || clientDone.has(t.id) }));
  const learnerTurns = Math.max(s.learnerTurns, req.turns.filter((t) => t.role === 'learner').length);
  const base: Recap = {
    summaryNative: SHORT_SUMMARY[s.uiLanguage],
    tasks,
    wins: [],
    fixes: [],
    phrases: recapPhrases(s, req),
    spokenSec: Math.round(req.spokenSec),
    learnerTurns,
    lifelinesUsed: Math.max(s.lifelines.length, req.events.filter((e) => e.type === 'lifeline').length),
    facts: [],
  };
  // Very short session: no fixes, no model call (TALK-10).
  if (learnerTurns < 2) return base;

  const help = helpLanguageName(s.uiLanguage);
  const transcript = (req.turns.length ? req.turns.map((t) => ({ role: t.role, text: t.text })) : s.history)
    .slice(-60)
    .map((t) => `${t.role === 'partner' ? s.character.name : 'Learner'}: ${t.text}`)
    .join('\n');
  const held: Correction[] = [...s.heldCorrections, ...s.shownCorrections];
  const draft = await llm.completeJson({
    name: 'recap',
    schema: RecapDraftSchema,
    maxTokens: 900,
    timeoutMs,
    messages: [
      {
        role: 'system',
        content: `You write the end-of-conversation recap for an adult English learner (level ${s.level}, own language ${languageName(s.nativeLanguage)}). Be warm, specific and honest; no scores.
- summaryNative: one or two sentences in ${help} about what they managed in this conversation.
- wins: one or two specific things they did well, in ${help} ("You asked about the price without help").
- fixes: up to 3 of the most useful errors from the learner's lines (never "um", accent or mis-hearings). said = their words, better = a natural correct version, whyNative = one short sentence in ${help}. Prefer the errors listed as noticed. If nothing is worth fixing, [].
- facts: ${s.kind === 'free' ? 'up to 4 short facts the learner shared about their life (in English, third person: "Has a daughter who started school"), to remember next time.' : '[]'}`,
      },
      {
        role: 'user',
        content: `Situation: ${s.scenario.title}. Tasks: ${tasks.map((t) => `${t.label} (${t.done ? 'done' : 'not done'})`).join('; ')}.\nLifelines used: ${s.lifelines.map((l) => `"${l.nativeText}" -> "${l.englishText}"`).join('; ') || 'none'}.\nErrors noticed during the conversation: ${held.map((c) => `"${c.said}" -> "${c.better}"`).join('; ') || 'none'}.\nTranscript:\n${transcript}`,
      },
    ],
  });
  return { ...base, summaryNative: draft.summaryNative, wins: draft.wins, fixes: draft.fixes, facts: s.kind === 'free' ? draft.facts : [] };
}

/* ------------------------------------------------------------------ translate (TALK-06) */

const TranslateSchema = z.object({ translation: z.string().min(1).max(600) });

export async function translate(llm: LlmClient, text: string, kind: 'word' | 'line', to: string, context: string | undefined, timeoutMs: number): Promise<string> {
  const target = languageName(to);
  const out = await llm.completeJson({
    name: 'translate',
    schema: TranslateSchema,
    maxTokens: 200,
    timeoutMs,
    messages: [
      {
        role: 'system',
        content:
          kind === 'word'
            ? `Give the meaning of one English word or short phrase for a beginner, in ${target}, in at most 8 words: the translation, then a very short gloss if useful. JSON {"translation": "..."}.`
            : `Translate the English line into natural, simple ${target}${to === 'es' ? ' (Latin American, tú)' : to === 'pt-BR' ? ' (Brazilian, você)' : ''}. JSON {"translation": "..."}.`,
      },
      { role: 'user', content: context ? `Line: ${context}\nTranslate: ${text}` : text },
    ],
  });
  return out.translation.trim();
}

/* ---------------------------------------------------------- custom scenario (SCEN-03) */

const CustomDraftSchema = z.object({
  title: z.string().min(3).max(60),
  titleNative: z.string().max(80),
  area: z.enum(['health', 'home', 'food', 'work', 'money', 'school', 'transport', 'safety', 'social', 'phone']),
  setting: z.string().min(10).max(300),
  settingNative: z.string().max(400),
  partnerRole: z.string().min(2).max(60),
  learnerGoal: z.string().min(5).max(200),
  openingLine: z.string().min(5).max(160),
  openingLineNative: z.string().max(200),
  complication: z.string().max(240),
  complicationNative: z.string().max(300),
  tasks: z.array(z.object({ label: z.string().min(3).max(80), labelNative: z.string().max(120) })).min(2).max(3),
  keyPhrases: z.array(z.object({ en: z.string().min(2).max(120), native: z.string().max(160) })).min(3).max(5),
});

export async function customScenario(llm: LlmClient, req: CustomScenarioRequest, character: Character, timeoutMs: number): Promise<Scenario> {
  const help = helpLanguageName(req.uiLanguage);
  const draft = await llm.completeJson({
    name: 'custom_scenario',
    schema: CustomDraftSchema,
    maxTokens: 1400,
    timeoutMs,
    quality: (d) => [
      ...(d.tasks.length !== 3 ? ['Give exactly 3 tasks.'] : []),
      ...(d.keyPhrases.length !== 5 ? ['Give exactly 5 key phrases.'] : []),
    ],
    messages: [
      {
        role: 'system',
        content: `You turn a real situation an adult English learner has coming up into a short roleplay to practise it, for Pausa (US newcomers, level ${req.level}). They describe it in their own words, possibly in ${languageName(req.nativeLanguage)}.
Write: title (2 to 5 English words), setting (two short second-person sentences: where they are and who they talk to), partnerRole (lowercase job, e.g. "landlord"), learnerGoal, openingLine (the partner's first line, under 14 words), complication (one likely complication the partner may raise, e.g. "The landlord may say he can't come until next week"), exactly 3 tasks (short imperatives under 7 words), exactly 5 key phrases at the level, and an area.
Every *Native field is in ${help}${req.uiLanguage === 'en' ? ' (repeat the English)' : ''}.
Practise the conversation only. Never give medical, legal or immigration advice, never diagnose, never promise outcomes. If the request is unsafe or not a conversation, make it a polite conversation asking for help from the right person.`,
      },
      { role: 'user', content: `What's coming up${req.when ? ` (on ${req.when})` : ''}: ${req.description}` },
    ],
  });
  const loc = (en: string, native: string) => (req.uiLanguage === 'en' ? '' : native || en);
  return {
    id: `custom-${Date.now().toString(36)}`,
    title: draft.title,
    titleNative: loc(draft.title, draft.titleNative),
    area: draft.area,
    setting: draft.setting,
    settingNative: loc(draft.setting, draft.settingNative),
    partnerRole: draft.partnerRole,
    partnerName: character.name,
    characterId: character.id,
    learnerGoal: draft.learnerGoal,
    level: req.level === 'B2' ? 'B1' : req.level,
    tasks: draft.tasks.slice(0, 3).map((t, i) => ({ id: `t${i + 1}`, label: t.label, labelNative: loc(t.label, t.labelNative) })),
    keyPhrases: draft.keyPhrases.slice(0, 5).map((p) => ({ en: p.en, native: loc(p.en, p.native) })),
    openingLine: draft.openingLine,
    openingLineNative: loc(draft.openingLine, draft.openingLineNative),
    minutes: 5,
    complication: draft.complication,
    complicationNative: loc(draft.complication, draft.complicationNative),
    ...(req.when ? { when: req.when } : {}),
    custom: true,
  };
}

/* ------------------------------------------------------------------ pocket card (SCEN-07) */

const PocketDraftSchema = z.object({
  title: z.string().min(3).max(60),
  titleNative: z.string().max(80),
  lines: z.array(z.object({ en: z.string().min(2).max(140), native: z.string().max(180) })).min(3).max(5),
});

export async function pocketCard(llm: LlmClient, scenario: Scenario, phrases: { en: string; native: string }[], ui: UiLanguage, timeoutMs: number): Promise<Omit<PocketCard, 'lines'> & { lines: { en: string; native: string }[] }> {
  const help = helpLanguageName(ui);
  return llm.completeJson({
    name: 'pocket_card',
    schema: PocketDraftSchema,
    maxTokens: 700,
    timeoutMs,
    quality: (d) => (d.lines.length !== 5 ? ['Give exactly 5 lines.'] : []),
    messages: [
      {
        role: 'system',
        content: `Make a pocket card: the 5 English lines an adult beginner most needs for this real situation, in the order they will need them, short enough to read at a counter. Prefer the learner's own phrases when they fit. Title like "Pharmacy: cough medicine". "native" and "titleNative" in ${help}${ui === 'en' ? ' (leave empty)' : ''}. JSON.`,
      },
      {
        role: 'user',
        content: `Situation: ${scenario.title}. ${scenario.setting}\nTasks: ${scenario.tasks.map((t) => t.label).join('; ')}\nTheir phrases: ${phrases.map((p) => p.en).join(' | ') || 'none'}\nKey phrases: ${scenario.keyPhrases.map((p) => p.en).join(' | ')}`,
      },
    ],
  });
}
