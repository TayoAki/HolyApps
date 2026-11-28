/**
 * SCEN-04: six adult partners. A character is a voice, a base speed and a personality block in
 * the instructions. Copied to mobile/src/content/characters.ts; keep ids and voices in sync.
 */
export type Character = {
  id: string;
  name: string;
  /** gpt-audio-mini voice. */
  voice: string;
  accent: 'US general' | 'Southern' | 'New York' | 'Latino English';
  personality: string;
  /** Multiplier on the learner's chosen speed (Ana is slower, Marcus faster). */
  pace: number;
  /** expo-speech fallback settings. */
  device: { pitch: number; rate: number };
};

export const CHARACTERS: Character[] = [
  { id: 'ana', name: 'Ana', voice: 'coral', accent: 'US general', personality: 'patient and warm, speaks slowly and clearly', pace: 0.9, device: { pitch: 1.05, rate: 0.85 } },
  { id: 'marcus', name: 'Marcus', voice: 'ash', accent: 'New York', personality: 'friendly and quick, talks fast like a real New Yorker', pace: 1.05, device: { pitch: 0.9, rate: 1.0 } },
  { id: 'grace', name: 'Grace', voice: 'shimmer', accent: 'Southern', personality: 'kind and chatty, a gentle Southern manner', pace: 0.95, device: { pitch: 1.1, rate: 0.9 } },
  { id: 'luis', name: 'Luis', voice: 'verse', accent: 'Latino English', personality: 'relaxed and encouraging, grew up in Texas speaking Spanish at home', pace: 0.95, device: { pitch: 0.95, rate: 0.9 } },
  { id: 'priya', name: 'Priya', voice: 'sage', accent: 'US general', personality: 'professional and precise, polite office manner', pace: 1, device: { pitch: 1.0, rate: 0.95 } },
  { id: 'tom', name: 'Tom', voice: 'echo', accent: 'US general', personality: 'calm and older, a little formal, never in a hurry', pace: 0.9, device: { pitch: 0.85, rate: 0.85 } },
];

export const DEFAULT_CHARACTER = CHARACTERS[0]!;
export const characterById = (id: string | undefined) => CHARACTERS.find((c) => c.id === id) ?? DEFAULT_CHARACTER;
export const VOICES = new Set(CHARACTERS.map((c) => c.voice));
