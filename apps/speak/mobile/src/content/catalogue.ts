import type { Area, CatalogueScenario, Scenario, UiLanguage } from '@/src/api/contract';
import { characterById } from '@/src/content/characters';
import raw from '@/src/content/scenarios.json';

/** SCEN-01: the bundled catalogue (40 situations, works offline). Same file as the server's. */
export const CATALOGUE = raw as CatalogueScenario[];

export const AREAS: Area[] = ['health', 'home', 'food', 'work', 'money', 'school', 'transport', 'safety', 'social', 'phone'];

/** Projects a catalogue scenario into the interface language. English UI shows no native line. */
export function localize(s: CatalogueScenario, ui: UiLanguage): Scenario {
  const pick = (en: string, loc: { es: string; 'pt-BR': string }) => (ui === 'en' ? '' : loc[ui] || en);
  return {
    id: s.id,
    title: s.title,
    titleNative: pick(s.title, s.i18n.title),
    area: s.area,
    setting: s.setting,
    settingNative: pick(s.setting, s.i18n.setting),
    partnerRole: s.partnerRole,
    partnerName: characterById(s.characterId).name,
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

export function catalogueScenario(id: string, ui: UiLanguage): Scenario | null {
  const s = CATALOGUE.find((x) => x.id === id);
  return s ? localize(s, ui) : null;
}

/** Search English and native titles (SCEN-01). */
export function searchScenarios(q: string, ui: UiLanguage): Scenario[] {
  const n = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const needle = n(q.trim());
  if (!needle) return [];
  return CATALOGUE.filter((s) =>
    [s.title, s.i18n.title.es, s.i18n.title['pt-BR'], s.partnerRole, s.setting, s.i18n.setting.es, s.i18n.setting['pt-BR'], s.area].some((f) => n(f).includes(needle)),
  ).map((s) => localize(s, ui));
}

/** The user's areas first, then the rest, each with its scenarios (easiest first). */
export function byArea(ui: UiLanguage, preferred: Area[]): { area: Area; scenarios: Scenario[] }[] {
  const order = [...preferred.filter((a) => AREAS.includes(a)), ...AREAS.filter((a) => !preferred.includes(a))];
  const rank = { A1: 0, A2: 1, B1: 2 } as const;
  return order.map((area) => ({
    area,
    scenarios: CATALOGUE.filter((s) => s.area === area)
      .sort((a, b) => rank[a.level] - rank[b.level])
      .map((s) => localize(s, ui)),
  }));
}

/**
 * HOME-01: today's situation from the ACT-03 situations, in order, skipping ones already done,
 * nearest the learner's level first; plus two alternatives.
 */
export function todaysSituations(ui: UiLanguage, preferred: Area[], doneIds: Set<string>, level: string): Scenario[] {
  const rank = { A1: 0, A2: 1, B1: 2, B2: 3 } as Record<string, number>;
  const me = rank[level] ?? 1;
  const areas = preferred.length ? preferred : (['health', 'home', 'work'] as Area[]);
  const pool = CATALOGUE.filter((s) => !doneIds.has(s.id));
  const scored = pool
    .map((s) => {
      const ai = areas.indexOf(s.area);
      return { s, score: (ai < 0 ? 10 : ai) * 3 + Math.abs(rank[s.level]! - me) };
    })
    .sort((a, b) => a.score - b.score);
  return scored.slice(0, 3).map((x) => localize(x.s, ui));
}

/** The first five situations for the plan summary (ACT-06). */
export function firstFive(ui: UiLanguage, preferred: Area[], level: string): Scenario[] {
  const rank = { A1: 0, A2: 1, B1: 2, B2: 3 } as Record<string, number>;
  const me = rank[level] ?? 1;
  const areas = [...preferred, ...AREAS.filter((a) => !preferred.includes(a))];
  const out: Scenario[] = [];
  for (const a of areas) {
    const best = CATALOGUE.filter((s) => s.area === a).sort((x, y) => Math.abs(rank[x.level]! - me) - Math.abs(rank[y.level]! - me))[0];
    if (best) out.push(localize(best, ui));
    if (out.length === 5) break;
  }
  return out;
}
