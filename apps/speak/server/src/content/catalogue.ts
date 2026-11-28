import { z } from 'zod';
import type { CatalogueScenario, Scenario, UiLanguage } from '../contract.js';
import raw from './scenarios.json' with { type: 'json' };

const Loc = z.object({ es: z.string().min(1), 'pt-BR': z.string().min(1) });

export const CatalogueScenarioSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  area: z.enum(['health', 'home', 'food', 'work', 'money', 'school', 'transport', 'safety', 'social', 'phone']),
  level: z.enum(['A1', 'A2', 'B1']),
  minutes: z.number().int().min(2).max(10),
  characterId: z.string(),
  title: z.string().min(3).max(60),
  setting: z.string().min(10).max(240),
  partnerRole: z.string().min(2).max(60),
  learnerGoal: z.string().min(5).max(200),
  openingLine: z.string().min(5).max(160),
  freeze: z.string().max(200).optional(),
  tasks: z.array(z.object({ id: z.string(), label: z.string().min(3).max(80), i18n: Loc })).length(3),
  keyPhrases: z.array(z.object({ en: z.string().min(2).max(100), i18n: Loc })).min(4).max(6),
  i18n: z.object({ title: Loc, setting: Loc, openingLine: Loc }),
});

export const CATALOGUE_VERSION = 1;

let cache: CatalogueScenario[] | null = null;

/** The bundled catalogue (also shipped in the app as mobile/src/content/scenarios.json). */
export function catalogue(): CatalogueScenario[] {
  if (!cache) {
    cache = z.array(CatalogueScenarioSchema).parse(raw as unknown) as CatalogueScenario[];
  }
  return cache;
}

export const findScenario = (id: string) => catalogue().find((s) => s.id === id) ?? null;

/** Projects a catalogue scenario into one interface language. English UI shows no native line. */
export function localize(s: CatalogueScenario, ui: UiLanguage, partnerName: string): Scenario {
  const pick = (en: string, loc: { es: string; 'pt-BR': string }) => (ui === 'en' ? '' : loc[ui] || en);
  return {
    id: s.id,
    title: s.title,
    titleNative: pick(s.title, s.i18n.title),
    area: s.area,
    setting: s.setting,
    settingNative: pick(s.setting, s.i18n.setting),
    partnerRole: s.partnerRole,
    partnerName,
    characterId: s.characterId,
    learnerGoal: s.learnerGoal,
    level: s.level,
    tasks: s.tasks.map((t) => ({ id: t.id, label: t.label, labelNative: pick(t.label, t.i18n) })),
    keyPhrases: s.keyPhrases.map((p) => ({ en: p.en, native: pick(p.en, p.i18n) })),
    openingLine: s.openingLine,
    openingLineNative: pick(s.openingLine, s.i18n.openingLine),
    minutes: s.minutes,
    ...(s.freeze ? { freeze: s.freeze } : {}),
  };
}
