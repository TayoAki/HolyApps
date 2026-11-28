import { describe, expect, it } from 'vitest';
import { diffWords, labelFor, normalizeWords, tipFor, checkDrill } from '../src/drills/check.js';
import { verbatimScore, paceFor } from '../src/tts/tts.js';
import { buildSystemPrompt, turnContextText, languageName } from '../src/talk/prompts.js';
import { sentenceToSayBack, newSession } from '../src/talk/sessions.js';
import { joinPcm, pcmSeconds, voicedSeconds, wavHeader } from '../src/audio/pcm.js';
import { catalogue, localize } from '../src/content/catalogue.js';
import { CHARACTERS, characterById } from '../src/content/characters.js';
import { SEEDS } from '../src/content/seeds.js';

describe('drill word diff (PRAC-03)', () => {
  it('normalises case, punctuation, fillers and contractions', () => {
    expect(normalizeWords("Um, I'm  coughing!")).toEqual(['i', 'am', 'coughing']);
    expect(normalizeWords("It’s a DRY cough.")).toEqual(['it', 'is', 'a', 'dry', 'cough']);
  });

  it('marks ok, missed, different and extra words', () => {
    const { words, match } = diffWords('I need something for a cough.', 'I need some for a cuff please');
    expect(words.map((w) => `${w.text}:${w.status}`)).toEqual(['I:ok', 'need:ok', 'something:different', 'for:ok', 'a:ok', 'cough.:different', 'please:extra']);
    expect(match).toBeCloseTo(4 / 6, 2);
    expect(diffWords('Is it dry?', '').words.every((w) => w.status === 'missed')).toBe(true);
    expect(diffWords("It's a dry cough", 'it is a dry cough').match).toBe(1);
  });

  it('labels without percentages and picks a sound tip', () => {
    expect([labelFor(1), labelFor(0.7), labelFor(0.2)]).toEqual(['clear', 'almost', 'try_again']);
    expect(tipFor([{ text: 'throat', status: 'missed' }], 'es')).toMatch(/lengua entre los dientes/);
    expect(tipFor([{ text: 'very', status: 'different' }], 'pt-BR')).toMatch(/lábio/);
    expect(checkDrill('Thank you', 'thank you', 'en').tipNative).toBeUndefined();
  });
});

describe('phrase audio checks', () => {
  it('scores how verbatim a voice read its line', () => {
    expect(verbatimScore('Hi there, what can I help you with today?', 'Hi there, what can I help you with today?')).toBe(1);
    expect(verbatimScore('algo para la tos', 'Claro, te puedo sugerir algunas cosas para la tos y mucho más')).toBeLessThan(0.5);
    expect(paceFor(0.85)).toBe('slow');
    expect(paceFor(1)).toBe('normal');
  });
});

describe('turn instructions', () => {
  const cat = catalogue().find((s) => s.id === 'pharmacy-cough')!;
  const scenario = localize(cat, 'es', 'Ana');
  const base = { scenario, character: characterById('ana'), kind: 'trial' as const, level: 'A1' as const, nativeLanguage: 'es', uiLanguage: 'es' as const, lifeline: true };

  it('carries the scenario, tasks, freeze, level style and the lifeline rule', () => {
    const p = buildSystemPrompt(base);
    expect(p).toContain('You are Ana, the pharmacist');
    expect(p).toContain('t1: Ask for cough medicine');
    expect(p).toContain('dry cough, or are you coughing stuff up');
    expect(p).toContain('6 to 10 words');
    expect(p).toContain('lifeline.nativeText to exactly the words they said');
    expect(p).toContain('whyNative = one short sentence in Latin American Spanish');
    expect(p).toContain('Sure, take your time.');
  });

  it('B1 asks before giving the answer; no lifeline asks to try English; free talk uses memory', () => {
    expect(buildSystemPrompt({ ...base, level: 'B1' })).toContain('How would you say that in English?');
    expect(buildSystemPrompt({ ...base, lifeline: false })).toContain('gently ask them to try in English');
    const free = buildSystemPrompt({ ...base, kind: 'free', topic: 'your family', memory: ['Has a daughter who started school'] });
    expect(free).toContain('free talk');
    expect(free).toContain('daughter who started school');
    expect(free).not.toContain('t1:');
  });

  it('turn context flags continuation, FINAL and time', () => {
    const t = turnContextText({ elapsedSec: 75, maxSec: 180, learnerTurns: 2, lifelinesUsed: 1, pendingLifeline: 'I need something for a cough', lifelineTry: 0, tasksDone: ['t1'], final: true, continuation: 'I need um', lifelineRequested: false, typed: false, closing: true });
    expect(t).toContain('Time 1:15 of 3:00');
    expect(t).toContain('CONTINUATION');
    expect(t).toContain('FINAL');
    expect(t).toContain('TIME IS UP');
    expect(languageName('tl')).toBe('Filipino');
  });

  it('extracts the line to say back from "Try: ..."', () => {
    expect(sentenceToSayBack('Try: I need something for a cough.', 'x')).toBe('I need something for a cough.');
    expect(sentenceToSayBack('Try again: "dry cough"', 'x')).toBe('dry cough');
    expect(sentenceToSayBack('How would you say that in English?', 'something for a cough')).toBe('something for a cough');
  });

  it('new sessions start with the opening line, or the resumed turns', () => {
    const req = { kind: 'scenario' as const, scenarioId: 'pharmacy-cough', characterId: 'tom', nativeLanguage: 'es', uiLanguage: 'en' as const, level: 'A2' as const, speed: 1 as const, mode: 'live' as const, lifeline: true };
    const s = newSession(req, 'u', 720, 0);
    expect(s.character.id).toBe('ana'); // scenarios keep their own partner
    expect(s.history).toEqual([{ role: 'partner', text: 'Hi there, what can I help you with today?' }]);
    expect(s.scenario.titleNative).toBe('');
    const r = newSession({ ...req, resume: [{ i: 0, role: 'partner', text: 'Hi', lang: 'en', startMs: 0, endMs: 1 }, { i: 1, role: 'learner', text: 'Hello', lang: 'en', startMs: 1, endMs: 2 }] }, 'u', 720, 0);
    expect(r.history).toHaveLength(2);
    expect(r.learnerTurns).toBe(1);
  });
});

describe('pcm helpers', () => {
  it('joins chunks with a gap and finds voiced time', () => {
    const tone = Buffer.alloc(16_000 * 2);
    for (let i = 0; i < 16_000; i++) tone.writeInt16LE(Math.round(Math.sin(i / 10) * 5000), i * 2);
    const silent = Buffer.alloc(16_000 * 2);
    expect(pcmSeconds(joinPcm(tone, silent, 0.5))).toBeCloseTo(2.5, 2);
    expect(voicedSeconds(tone)).toBeGreaterThan(0.9);
    expect(voicedSeconds(silent)).toBe(0);
    const h = wavHeader(100, 16_000);
    expect(h.toString('ascii', 0, 4)).toBe('RIFF');
    expect(h.readUInt32LE(24)).toBe(16_000);
  });
});

describe('catalogue and characters', () => {
  it('has a scenario for every seed, partners that exist, and 4 per area', () => {
    const ids = catalogue().map((s) => s.id);
    expect(ids).toEqual(SEEDS.map((s) => s.id));
    const charIds = new Set(CHARACTERS.map((c) => c.id));
    for (const s of catalogue()) expect(charIds.has(s.characterId)).toBe(true);
    const byArea = new Map<string, number>();
    for (const s of catalogue()) byArea.set(s.area, (byArea.get(s.area) ?? 0) + 1);
    expect([...byArea.values()].every((n) => n === 4)).toBe(true);
    expect(CHARACTERS).toHaveLength(6);
    expect(new Set(CHARACTERS.map((c) => c.voice)).size).toBe(6);
  });

  it('localises to Portuguese', () => {
    const s = localize(catalogue()[0]!, 'pt-BR', 'Ana');
    expect(s.titleNative).toBe('Na farmácia');
    expect(s.tasks[0]!.labelNative).toBe('Peça um remédio para tosse');
  });
});

describe('shared files', () => {
  it('contract.ts and characters.ts are identical in the app and the server', async () => {
    const { readFileSync } = await import('node:fs');
    const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');
    expect(read('../../mobile/src/api/contract.ts')).toBe(read('../src/contract.ts'));
    expect(read('../../mobile/src/content/characters.ts')).toBe(read('../src/content/characters.ts'));
    expect(read('../../mobile/src/content/scenarios.json')).toBe(read('../src/content/scenarios.json'));
  });
});
