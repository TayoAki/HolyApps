import { z } from 'zod';
import type { DrillCheckResponse, DrillWord, UiLanguage } from '../contract.js';
import type { LlmClient } from '../llm/client.js';
import { pcmToWav } from '../audio/pcm.js';

/**
 * PRAC-02 / PRAC-03: an honest "we heard / try again" check. The audio is transcribed without
 * the target text (passing it would bias the transcript toward success), then diffed word by word.
 * It is not phoneme scoring.
 */

const CONTRACTIONS: Record<string, string> = {
  "i'm": 'i am', "it's": 'it is', "that's": 'that is', "what's": 'what is', "where's": 'where is', "there's": 'there is',
  "don't": 'do not', "doesn't": 'does not', "didn't": 'did not', "can't": 'can not', cannot: 'can not', "won't": 'will not',
  "isn't": 'is not', "aren't": 'are not', "wasn't": 'was not', "i'd": 'i would', "i'll": 'i will', "you're": 'you are',
  "we're": 'we are', "they're": 'they are', "i've": 'i have', "let's": 'let us', "he's": 'he is', "she's": 'she is',
  wanna: 'want to', gonna: 'going to',
};

export function normalizeWords(s: string): string[] {
  const out: string[] = [];
  for (const raw of s.toLowerCase().replace(/[’`]/g, "'").replace(/[^a-z0-9' ]+/g, ' ').split(/\s+/)) {
    const w = raw.replace(/^'+|'+$/g, '');
    if (!w || /^(um+|uh+|er+|hmm+)$/.test(w)) continue;
    out.push(...(CONTRACTIONS[w] ?? w).split(' '));
  }
  return out;
}

/** Marks each target word ok / missed / different, plus extra heard words, via an LCS alignment. */
export function diffWords(target: string, heard: string): { words: DrillWord[]; match: number } {
  const tDisplay = target.split(/\s+/).filter(Boolean);
  const t = normalizeWords(target);
  const h = normalizeWords(heard);
  const dp: number[][] = Array.from({ length: t.length + 1 }, () => new Array<number>(h.length + 1).fill(0));
  for (let i = t.length - 1; i >= 0; i--) for (let j = h.length - 1; j >= 0; j--) dp[i]![j] = t[i] === h[j] ? dp[i + 1]![j + 1]! + 1 : Math.max(dp[i + 1]![j]!, dp[i]![j + 1]!);
  // Matched pairs from the LCS, then each gap between matches pairs target and heard words
  // positionally: paired = "different", leftover target = "missed", leftover heard = "extra".
  const pairs: [number, number][] = [];
  for (let i = 0, j = 0; i < t.length && j < h.length; ) {
    if (t[i] === h[j]) {
      pairs.push([i, j]);
      i++;
      j++;
    } else if (dp[i + 1]![j]! >= dp[i]![j + 1]!) i++;
    else j++;
  }
  const statusT: DrillWord['status'][] = new Array(t.length).fill('missed');
  const extra: string[] = [];
  let pi = 0;
  let pj = 0;
  for (const [mi, mj] of [...pairs, [t.length, h.length] as [number, number]]) {
    const gapT = mi - pi;
    const gapH = mj - pj;
    for (let k = 0; k < gapT; k++) statusT[pi + k] = k < gapH ? 'different' : 'missed';
    for (let k = gapT; k < gapH; k++) extra.push(h[pj + k]!);
    if (mi < t.length) statusT[mi] = 'ok';
    pi = mi + 1;
    pj = mj + 1;
  }
  const ok = statusT.filter((s) => s === 'ok').length;
  const match = t.length ? ok / t.length : 0;

  // Map normalized statuses back onto the words as written (contractions expand to 2 words).
  const words: DrillWord[] = [];
  let k = 0;
  for (const w of tDisplay) {
    const n = normalizeWords(w).length;
    const parts = statusT.slice(k, k + n);
    k += n;
    if (!n) continue;
    const status = parts.every((p) => p === 'ok') ? 'ok' : parts.some((p) => p === 'different') ? 'different' : parts.some((p) => p === 'ok') ? 'different' : 'missed';
    words.push({ text: w, status });
  }
  for (const e of extra.slice(0, 6)) words.push({ text: e, status: 'extra' });
  return { words, match: Number(match.toFixed(2)) };
}

export const labelFor = (match: number): DrillCheckResponse['label'] => (match >= 0.9 ? 'clear' : match >= 0.6 ? 'almost' : 'try_again');

/** Common sounds for Spanish and Portuguese speakers, picked by which words were missed. */
const TIPS: { test: (w: string) => boolean; tip: Record<UiLanguage, (w: string) => string> }[] = [
  {
    test: (w) => /th/.test(w),
    tip: {
      en: (w) => `"th" in "${w}": put your tongue between your teeth and blow softly.`,
      es: (w) => `"th" en "${w}": pon la lengua entre los dientes y sopla suave.`,
      'pt-BR': (w) => `"th" em "${w}": coloque a língua entre os dentes e sopre de leve.`,
    },
  },
  {
    test: (w) => /v/.test(w),
    tip: {
      en: (w) => `"v" in "${w}": touch your top teeth to your lower lip, and use your voice.`,
      es: (w) => `"v" en "${w}": toca el labio de abajo con los dientes de arriba y usa la voz. No es una "b".`,
      'pt-BR': (w) => `"v" em "${w}": encoste os dentes de cima no lábio de baixo e use a voz.`,
    },
  },
  {
    test: (w) => /^(it|is|this|sick|fill|ship|live|his|in|six|bit|sit|six|kid|kids|rich|little|big|give|ticket)$/.test(w),
    tip: {
      en: (w) => `Short "i" in "${w}": shorter and more relaxed than the "i" in "see".`,
      es: (w) => `"i" corta en "${w}": más corta y relajada que la "i" del español.`,
      'pt-BR': (w) => `"i" curto em "${w}": mais curto e relaxado que o "i" do português.`,
    },
  },
  {
    test: (w) => /(ed|[^aeiou]s|[tdkpg])$/.test(w),
    tip: {
      en: (w) => `Say the last sound in "${w}" clearly. Don't add a vowel after it.`,
      es: (w) => `Pronuncia el último sonido de "${w}" claro, sin agregar una vocal al final.`,
      'pt-BR': (w) => `Fale o último som de "${w}" com clareza, sem colocar uma vogal no final ("i").`,
    },
  },
];

export function tipFor(words: DrillWord[], ui: UiLanguage): string | undefined {
  const missed = words.filter((w) => w.status === 'missed' || w.status === 'different').map((w) => w.text.toLowerCase().replace(/[^a-z']/g, ''));
  for (const t of TIPS) {
    const w = missed.find((m) => m && t.test(m));
    if (w) return t.tip[ui](w);
  }
  return undefined;
}

const HeardSchema = z.object({ heard: z.string().max(600) });

export async function transcribe(llm: LlmClient, pcm: Buffer, timeoutMs: number): Promise<string> {
  const out = await llm.completeJson({
    name: 'drill_transcript',
    schema: HeardSchema,
    maxTokens: 200,
    timeoutMs,
    messages: [
      {
        role: 'system',
        content: 'Transcribe exactly what the speaker says, word for word. Do not correct grammar, do not guess missing words, do not translate. If there is no speech, return "". JSON {"heard": "..."}.',
      },
      { role: 'user', content: [{ type: 'input_audio', input_audio: { data: pcmToWav(pcm).toString('base64'), format: 'wav' } }] },
    ],
  });
  return out.heard.trim();
}

export function checkDrill(target: string, heard: string, ui: UiLanguage): DrillCheckResponse {
  const { words, match } = diffWords(target, heard);
  const tip = labelFor(match) === 'clear' ? undefined : tipFor(words, ui);
  return { heard, words, match, label: labelFor(match), ...(tip ? { tipNative: tip } : {}) };
}
