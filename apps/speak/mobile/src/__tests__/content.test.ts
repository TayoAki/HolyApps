/// <reference types="jest" />
import serverCatalogue from '../../../server/src/content/scenarios.json';
import mobileCatalogue from '../content/scenarios.json';

import { en } from '@/src/i18n/en';
import { es } from '@/src/i18n/es';
import { ptBR } from '@/src/i18n/pt-BR';
import { format } from '@/src/i18n/format';
import { CATALOGUE, byArea, firstFive, localize, searchScenarios, todaysSituations } from '@/src/content/catalogue';
import { CHARACTERS } from '@/src/content/characters';
import { nativeNameInUi } from '@/src/content/languages';
import { currentStreak, weekStrip } from '@/src/study/streaks';
import { isDue, newCard, review, STEPS_DAYS } from '@/src/study/srs';
import { diffLocal } from '@/src/study/localCheck';

const placeholders = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');

describe('UI strings in English, Spanish and Portuguese', () => {
  it('every key exists in all three languages, with the same placeholders', () => {
    for (const [lang, dict] of [['es', es], ['pt-BR', ptBR]] as const) {
      for (const k of Object.keys(en) as (keyof typeof en)[]) {
        expect([lang, k, typeof dict[k]]).toEqual([lang, k, 'string']);
        expect([lang, k, placeholders(dict[k])]).toEqual([lang, k, placeholders(en[k])]);
      }
    }
  });

  it('formats placeholders', () => {
    expect(format('Hola {name}, {n} min', { name: 'Ana', n: 3 })).toBe('Hola Ana, 3 min');
    expect(es['conv.stuck'].replace('{lang}', 'español')).toBe('¿Atascado? Dilo en español');
    expect(es['conv.ready']).toBe('Habla cuando quieras. Te espero.');
    expect(nativeNameInUi('es', 'es')).toBe('español');
    expect(nativeNameInUi('pt-BR', 'pt-BR')).toBe('português');
    expect(nativeNameInUi('tl', 'en')).toBe('Tagalog');
  });
});

describe('scenario catalogue (SCEN-01)', () => {
  it('is the same file as the server', () => {
    expect(JSON.stringify(mobileCatalogue)).toBe(JSON.stringify(serverCatalogue));
    expect(CATALOGUE).toHaveLength(40);
  });

  it('localises, searches native titles and orders by the learner\'s situations', () => {
    const p = localize(CATALOGUE[0]!, 'es');
    expect(p.titleNative).toBe('En la farmacia');
    expect(localize(CATALOGUE[0]!, 'en').titleNative).toBe('');
    expect(searchScenarios('farmácia', 'pt-BR')[0]!.id).toBe('pharmacy-cough');
    expect(searchScenarios('landlord', 'es').length).toBeGreaterThan(0);
    expect(searchScenarios('médico', 'es').length).toBeGreaterThan(0);
    expect(byArea('es', ['work'])[0]!.area).toBe('work');
    const today = todaysSituations('es', ['health'], new Set(['pharmacy-cough']), 'A1');
    expect(today[0]!.area).toBe('health');
    expect(today.map((s) => s.id)).not.toContain('pharmacy-cough');
    expect(firstFive('es', ['health', 'home'], 'A1')).toHaveLength(5);
    expect(new Set(CATALOGUE.map((s) => s.characterId)).size).toBeLessThanOrEqual(CHARACTERS.length);
  });
});

describe('spaced review (PRAC-02) and streaks (HOME-03)', () => {
  const day = 86_400_000;
  it('comes back after 1, 3, 7 and 14 days; Again resets', () => {
    const now = new Date(2026, 10, 28, 10).getTime();
    let c = newCard(now);
    expect(isDue(c, now)).toBe(false);
    expect(isDue(c, now + day)).toBe(true);
    const gaps: number[] = [];
    let t = now + day;
    for (let i = 0; i < 4; i++) {
      c = review(c, 'got', t);
      gaps.push(c.intervalDays);
      t = c.dueAt;
    }
    expect(gaps).toEqual([...STEPS_DAYS]);
    expect(review(c, 'again', t).reps).toBe(0);
  });

  it('counts consecutive days with one free day a week', () => {
    expect(currentStreak(['2026-11-26', '2026-11-27', '2026-11-28'], '2026-11-28').days).toBe(3);
    // Today not done yet keeps yesterday's streak.
    expect(currentStreak(['2026-11-26', '2026-11-27'], '2026-11-28').days).toBe(2);
    const frozen = currentStreak(['2026-11-24', '2026-11-26', '2026-11-27'], '2026-11-27');
    expect(frozen.days).toBe(3);
    expect(frozen.frozen).toEqual(['2026-11-25']);
    expect(currentStreak(['2026-11-20'], '2026-11-28').days).toBe(0);
    const strip = weekStrip(['2026-11-23'], '2026-11-28');
    expect(strip).toHaveLength(7);
    expect(strip[0]!.date).toBe('2026-11-23');
    expect(strip[0]!.done).toBe(true);
    expect(strip[5]!.isToday).toBe(true);
  });

  it('checks typed answers word by word', () => {
    expect(diffLocal('I need something for a cough.', 'i need something for a cough').label).toBe('clear');
    expect(diffLocal('I need something for a cough.', 'I need cough').label).toBe('try_again');
  });
});
