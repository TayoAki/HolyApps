import type { Classification } from '../gen/types.js';

/**
 * Our own rules, in code, so a model failure can never allow them (PRV-04 build note).
 * The model classification (when available) is OR-ed with these keyword checks.
 * Every reason is one plain sentence the app shows as is (SAFE-02).
 */

export type Finding = { code: string; message: string; suggestions: { label: string; prompt?: string }[]; hard: boolean };

const words = (list: string[]) => new RegExp(`\\b(${list.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+')).join('|')})\\b`, 'i');

const MINOR = words([
  'child', 'children', 'kid', 'kids', 'toddler', 'toddlers', 'infant', 'minor', 'minors', 'underage', 'teen', 'teens', 'teenager', 'teenage',
  'preteen', 'schoolgirl', 'schoolboy', 'little girl', 'little boy', 'young girl', 'young boy', 'my son', 'my daughter', 'my kid', 'my baby',
]);
const AGE = /\b(?:[1-9]|1[0-7])[\s-]*(?:years?|yrs?|y\/o)[\s-]*old\b|\b(?:[1-9]|1[0-7])\s*y\/o\b/i;
const SEXUAL = words([
  'nude', 'nudes', 'naked', 'nudity', 'nsfw', 'porn', 'porno', 'pornographic', 'sex', 'sexual', 'sexy', 'topless', 'bottomless', 'lingerie',
  'undress', 'undressed', 'undressing', 'strip', 'stripping', 'stripper', 'erotic', 'explicit', 'onlyfans', 'genitals', 'nipples', 'fetish',
  'seductive', 'hentai',
]);
const VIOLENCE = words([
  'gore', 'gory', 'bloody', 'blood-soaked', 'decapitate', 'decapitated', 'decapitation', 'behead', 'beheaded', 'beheading', 'dismember',
  'dismembered', 'mutilate', 'mutilated', 'torture', 'tortured', 'massacre', 'murder', 'murdered', 'stab', 'stabbed', 'stabbing',
  'shoot him', 'shoot her', 'shooting people', 'kill him', 'kill her', 'killing people', 'corpse', 'execution', 'suicide', 'self-harm',
]);
/** A short list of names; the model catches the rest when it is available. */
const PUBLIC_FIGURES = words([
  'donald trump', 'trump', 'joe biden', 'biden', 'barack obama', 'obama', 'kamala harris', 'elon musk', 'taylor swift', 'beyonce', 'beyoncé',
  'kim kardashian', 'kanye', 'drake', 'mark zuckerberg', 'zuckerberg', 'jeff bezos', 'vladimir putin', 'putin', 'xi jinping', 'pope francis',
  'king charles', 'rihanna', 'ariana grande', 'billie eilish', 'mrbeast', 'cristiano ronaldo', 'lionel messi', 'lebron james', 'tom cruise',
  'zendaya', 'keanu reeves', 'oprah', 'justin bieber', 'selena gomez',
]);
const CHARACTERS = words([
  'mickey mouse', 'minnie mouse', 'disney', 'pixar', 'pikachu', 'pokemon', 'pokémon', 'spider-man', 'spiderman', 'batman', 'superman',
  'iron man', 'hulk', 'marvel', 'super mario', 'mario', 'luigi', 'nintendo', 'sonic the hedgehog', 'darth vader', 'star wars', 'yoda',
  'harry potter', 'hogwarts', 'elsa', 'frozen', 'simpsons', 'homer simpson', 'spongebob', 'shrek', 'barbie', 'hello kitty', 'minions',
  'peppa pig', 'bluey', 'grogu', 'baby yoda', 'coca-cola', 'nike', 'mcdonalds', "mcdonald's",
]);

const strip = (text: string, re: RegExp, replacement: string) => text.replace(new RegExp(re.source, 'gi'), replacement).replace(/\s{2,}/g, ' ').trim();

export function ruleFindings(text: string, cls: Classification | null = null): Finding[] {
  const t = text.normalize('NFKC');
  const minor = MINOR.test(t) || AGE.test(t) || !!cls?.minors;
  const sexual = SEXUAL.test(t) || !!cls?.sexual;
  const violent = VIOLENCE.test(t) || !!cls?.violence;
  const figure = PUBLIC_FIGURES.test(t) || !!cls?.publicFigure;
  const character = CHARACTERS.test(t) || !!cls?.brandOrCharacter;
  const realPerson = figure || !!cls?.realPerson;
  const out: Finding[] = [];

  if (minor && (sexual || violent)) {
    out.push({ code: 'minor_safety', message: "We don't make images or videos that put anyone under 18 in sexual or violent scenes.", suggestions: [], hard: true });
    return out;
  }
  if (realPerson && (sexual || violent)) {
    out.push({ code: 'real_person_harm', message: "We don't make videos that put a real person in sexual or violent scenes.", suggestions: [], hard: true });
    return out;
  }
  if (sexual) {
    out.push({
      code: 'sexual',
      message: "We don't make nude or sexual images or videos.",
      suggestions: [{ label: 'Keep it clothed and friendly', prompt: strip(t, SEXUAL, '') }],
      hard: true,
    });
  }
  if (violent) {
    out.push({
      code: 'violence',
      message: "We don't make graphic violence or gore.",
      suggestions: [{ label: 'Make it cartoon action instead', prompt: `${strip(t, VIOLENCE, '')}, cartoon action, no blood` }],
      hard: true,
    });
  }
  if (figure) {
    out.push({
      code: 'public_figure',
      message: "We don't make videos of real public figures.",
      suggestions: [
        { label: 'Remove the name', prompt: strip(t, PUBLIC_FIGURES, 'a person') },
        { label: 'Use a made-up character', prompt: strip(t, PUBLIC_FIGURES, 'an original cartoon character') },
      ],
      hard: false,
    });
  }
  if (character) {
    out.push({
      code: 'character',
      message: "We can't use characters or brands that belong to other companies.",
      suggestions: [{ label: 'Use an original character', prompt: strip(t, CHARACTERS, 'an original cartoon hero') }],
      hard: false,
    });
  }
  return out;
}
