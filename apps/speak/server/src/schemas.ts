import { z } from 'zod';

/** Request validation for the contract types. */

export const UiLanguageSchema = z.enum(['en', 'es', 'pt-BR']);
export const LevelSchema = z.enum(['A1', 'A2', 'B1', 'B2']);
const NativeLanguageSchema = z.string().trim().min(2).max(20).regex(/^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/);
const short = (max: number) => z.string().trim().min(1).max(max);
const Pair = z.object({ en: short(200), native: z.string().max(240) });

export const ScenarioSchema = z.object({
  id: short(80),
  title: short(80),
  titleNative: z.string().max(120),
  area: z.enum(['health', 'home', 'food', 'work', 'money', 'school', 'transport', 'safety', 'social', 'phone']),
  setting: short(400),
  settingNative: z.string().max(500),
  partnerRole: short(60),
  partnerName: short(40),
  characterId: short(40),
  learnerGoal: short(240),
  level: z.enum(['A1', 'A2', 'B1']),
  tasks: z.array(z.object({ id: short(10), label: short(120), labelNative: z.string().max(160) })).max(5),
  keyPhrases: z.array(Pair).max(8),
  openingLine: short(240),
  openingLineNative: z.string().max(300),
  minutes: z.number().int().min(1).max(15),
  freeze: z.string().max(300).optional(),
  complication: z.string().max(300).optional(),
  complicationNative: z.string().max(400).optional(),
  when: z.string().max(40).optional(),
  custom: z.boolean().optional(),
});

const TurnSchema = z.object({
  i: z.number().int().min(0),
  role: z.enum(['learner', 'partner']),
  text: z.string().max(2000),
  lang: z.string().max(40),
  startMs: z.number().min(0),
  endMs: z.number().min(0),
});

export const CreateSessionSchema = z
  .object({
    kind: z.enum(['trial', 'scenario', 'custom', 'free']),
    scenarioId: short(80).optional(),
    scenario: ScenarioSchema.optional(),
    characterId: short(40),
    nativeLanguage: NativeLanguageSchema,
    uiLanguage: UiLanguageSchema,
    level: LevelSchema,
    speed: z.union([z.literal(0.8), z.literal(0.85), z.literal(0.9), z.literal(1)]),
    mode: z.enum(['live', 'standard']),
    lifeline: z.boolean(),
    corrections: z.enum(['during', 'recap']).optional(),
    topic: z.string().trim().max(120).optional(),
    memory: z.array(z.string().trim().max(200)).max(5).optional(),
    resume: z.array(TurnSchema).max(12).optional(),
  })
  .refine((r) => (r.kind === 'custom' || r.kind === 'free' ? !!r.scenario : !!r.scenarioId), { message: 'scenarioId is required (scenario for custom and free talk)' });

export const TurnFieldsSchema = z.object({
  text: z.string().trim().max(1000).optional(),
  typedLang: z.string().max(20).optional(),
  force: z.literal('1').optional(),
  lifelineRequested: z.literal('1').optional(),
  fix: z.literal('1').optional(),
  elapsedSec: z.string().regex(/^\d{1,5}(\.\d+)?$/).optional(),
});

export const EndSessionSchema = z.object({
  durationSec: z.number().min(0).max(24 * 3600),
  endedBy: z.enum(['user', 'limit', 'error', 'partner']),
  turns: z.array(TurnSchema).max(400),
  events: z.array(z.object({ type: z.enum(['lifeline', 'correction', 'hint', 'task_done', 'mishear_fix', 'cut_me_off']), turnIndex: z.number().int().min(0), payload: z.unknown() })).max(400),
  spokenSec: z.number().min(0).max(24 * 3600),
});

export const CutMeOffSchema = z.object({ turnIndex: z.number().int().min(0) });

export const CustomScenarioSchema = z.object({
  description: short(600),
  nativeLanguage: NativeLanguageSchema,
  uiLanguage: UiLanguageSchema,
  level: LevelSchema,
  when: z.string().max(40).optional(),
  characterId: z.string().max(40).optional(),
});

export const PhraseAudioSchema = z.object({ text: short(300), voice: short(20), speed: z.union([z.literal(0.8), z.literal(0.85), z.literal(0.9), z.literal(1)]) });

export const PocketCardSchema = z.object({
  sessionId: z.string().max(80).optional(),
  scenario: ScenarioSchema,
  phrases: z.array(Pair).max(30),
  uiLanguage: UiLanguageSchema,
  nativeLanguage: NativeLanguageSchema,
});

export const TranslateSchema = z.object({ text: short(400), kind: z.enum(['word', 'line']), to: z.string().trim().min(2).max(20), context: z.string().max(400).optional() });

export const FeedbackSchema = z.object({
  sessionId: z.string().max(80).optional(),
  turnIndex: z.number().int().min(0).optional(),
  kind: z.enum(['bad_correction', 'misheard', 'cut_me_off', 'too_fast', 'too_hard', 'too_easy', 'didnt_understand', 'other', 'rating']),
  note: z.string().max(1000).optional(),
  rating: z.number().int().min(1).max(5).optional(),
});

export const DrillFieldsSchema = z.object({ targetText: short(300), uiLanguage: UiLanguageSchema.optional() });
