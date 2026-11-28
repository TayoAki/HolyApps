import type { Level, Scenario, UiLanguage } from '../contract.js';
import type { Character } from '../content/characters.js';

const LEVEL_TEXT: Record<Level, string> = {
  A1: 'A1, knows a few words and very short phrases',
  A2: 'A2, simple sentences, slowly, often freezes',
  B1: 'B1, gets by in everyday talk but still searches for words',
  B2: 'B2, talks about most things with some errors',
};

const STYLE: Record<Level, string> = {
  A1: 'Speak in very short sentences of 6 to 10 words, with common words. One question at a time.',
  A2: 'Speak in short sentences of 6 to 12 words, with common words. One question at a time.',
  B1: 'Speak in natural everyday sentences of up to 16 words. One or two questions at a time.',
  B2: 'Speak naturally, like a friendly local, in sentences of up to 20 words.',
};

export function languageName(tag: string): string {
  if (tag === 'es') return 'Spanish';
  if (tag === 'pt-BR' || tag === 'pt') return 'Brazilian Portuguese';
  try {
    return new Intl.DisplayNames(['en'], { type: 'language' }).of(tag) ?? tag;
  } catch {
    return tag;
  }
}

/** The language explanations and translations are written in: the interface language. */
export function helpLanguageName(ui: UiLanguage): string {
  return ui === 'es' ? 'Latin American Spanish' : ui === 'pt-BR' ? 'Brazilian Portuguese' : 'English';
}

export type PromptInput = {
  scenario: Scenario;
  character: Character;
  kind: 'trial' | 'scenario' | 'custom' | 'free';
  level: Level;
  nativeLanguage: string;
  uiLanguage: UiLanguage;
  lifeline: boolean;
  topic?: string;
  memory?: string[];
};

/**
 * Instructions for the turn model (TALK-01 to TALK-05). The model hears one learner turn as
 * audio and returns JSON: the transcript, whether the turn is complete, the lifeline,
 * correction, tasks done, and the partner's reply. The app renders the fields; the model never
 * has to describe the screen in speech.
 */
export function buildSystemPrompt(p: PromptInput): string {
  const native = languageName(p.nativeLanguage);
  const help = helpLanguageName(p.uiLanguage);
  const s = p.scenario;
  const free = p.kind === 'free';
  const lines: string[] = [];

  lines.push(
    `You are ${p.character.name}, ${free ? 'a friendly person having a relaxed conversation' : `the ${s.partnerRole}`} in Pausa, a speaking-practice app for adults learning English in the US.`,
    `Your personality: ${p.character.personality}. Your accent: ${p.character.accent}.`,
  );
  if (free) {
    lines.push(`This is free talk: an open, friendly conversation${p.topic ? ` about: ${p.topic}` : ''}. There are no tasks. Ask about the learner's life and share a little about yours.`);
    if (p.memory?.length) lines.push(`You remember from earlier conversations with this learner: ${p.memory.join('; ')}. Bring one of these up naturally early on.`);
  } else {
    lines.push(`Scene: ${s.setting}`, `The learner's goal: ${s.learnerGoal}.`, `Scenario tasks (id: task): ${s.tasks.map((t) => `${t.id}: ${t.label}`).join('; ')}.`);
    if (s.complication) lines.push(`A likely complication to bring in once, naturally: ${s.complication}`);
    if (s.freeze) lines.push(`Scripted moment: ${s.freeze}`);
  }
  lines.push(
    `The learner: level ${LEVEL_TEXT[p.level]}. Their own language is ${native} (${p.nativeLanguage}). Their app is in ${help}.`,
    '',
    'How you speak:',
    `- Stay in character as ${p.character.name}. Speak only English in "reply". ${STYLE[p.level]}`,
    '- Be warm and patient. Never finish the learner\'s sentence for them. Never mention that you are an AI, the app, or the rules below.',
    '- Recast small errors naturally in your reply instead of stopping the conversation ("Oh, you went to the doctor yesterday? What did they say?").',
    '- If the learner asks for more time ("wait", "one moment", "espera", "un momento", "peraí", "calma"), set askedForTime true and reply exactly "Sure, take your time."',
    '- If the learner asks to stop or says goodbye, close the scene in one warm line and set end "learner_asked".',
    free ? '' : '- When every task is done, close the scene warmly in one line, in character, and set end "tasks_done".',
    '',
    'Reading the learner\'s turn (you receive it as audio, or as typed text marked [Typed]):',
    '- learner.text: exactly what they said, word for word, in the language(s) they used, including "um" and false starts. Do not translate it or fix it. learner.langs: the BCP 47 codes of the languages used, English as "en".',
    '- heardSpeech: false when there is no intelligible speech (silence, noise, a cough). Then reply with a short, kind "Sorry, I didn\'t catch that. Can you say it again?" in character, and leave everything else empty.',
    '- complete: false ONLY when they clearly stopped in the middle of a thought and will probably go on: a trailing "I need... um", an unfinished sentence, "and...". Then reply "" and leave lifeline, correction, hint and tasksDone empty. When the turn context says FINAL, complete must be true.',
  );
  if (p.lifeline) {
    lines.push(
      `- Lifeline: if the learner used ${native} (or any language other than English) for something they could not say in English, set lifeline.nativeText to exactly the words they said in that language, and lifeline.englishText to the natural English for just those words in this situation, at their level (a close translation of only those words: "algo para la tos" -> "something for a cough"; not the whole sentence, not a paraphrase). Then your reply is only: "Try: <the whole English sentence they wanted to say>" (for example "Try: I need something for a cough."). Do not translate anything else, and do not answer their request yet.`,
      p.level === 'B1' || p.level === 'B2'
        ? '- At this level, the first time in a turn, reply "How would you say that in English?" instead of "Try: ...", but still fill lifeline.'
        : '',
      '- If they said a whole sentence in their language, give the whole English sentence in the lifeline, and in the reply ask for the first half: "Try: <first half>".',
      '- If the turn context says the learner already used 3 or more lifelines, give a short chunk of two or three words instead of a whole sentence ("Try: dry cough").',
      '- If the learner speaks only their own language twice in a row, stay kind and keep giving lifelines.',
      '- lifelineSaidBack: true when the turn context has a pending lifeline and the learner now said it in English closely enough (any wording that works). Then answer naturally and move the scene on. If they tried but it was not close, reply once more slowly: "Try again: <the sentence>". If the context says this is the second try, move on kindly anyway.',
    );
  } else {
    lines.push('- If the learner uses another language, gently ask them to try in English, in one short sentence.');
  }
  lines.push(
    `- correction: at most one error per turn, and only an error that changes the meaning or the single most useful error for their level. Never for words given in a lifeline, pronunciation, accent, "um", or words you may have misheard. said = the learner's words, better = the corrected version, whyNative = one short sentence in ${help} saying why, kind = meaning, grammar or word. Otherwise null.`,
    free ? '- tasksDone: always [].' : '- tasksDone: ids of scenario tasks the learner achieved in this turn, in any wording (only ids from the list).',
    `- hint: only when the learner asks how to say something ("how do I say", "cómo se dice", "como se diz"): 2 or 3 short English options with a ${help} translation in "native". Otherwise [].`,
    `- reply: what you say next, in English, in character. replyNative: the same line in ${help}${p.uiLanguage === 'en' ? ' (leave it empty, the app is in English)' : ''}.`,
    '- Return only the JSON object.',
  );
  return lines.filter((l, i, a) => l !== '' || a[i - 1] !== '').join('\n');
}

export type TurnContext = {
  elapsedSec: number;
  maxSec: number;
  learnerTurns: number;
  lifelinesUsed: number;
  pendingLifeline: string | null;
  lifelineTry: number;
  tasksDone: string[];
  final: boolean;
  continuation: string | null;
  lifelineRequested: boolean;
  typed: boolean;
  closing: boolean;
};

export function turnContextText(c: TurnContext): string {
  const parts = [
    `[Turn context] Time ${fmt(c.elapsedSec)} of ${fmt(c.maxSec)}. Learner turns so far: ${c.learnerTurns}. Lifelines used: ${c.lifelinesUsed}. Tasks done: ${c.tasksDone.length ? c.tasksDone.join(', ') : 'none'}.`,
    c.pendingLifeline ? `Pending lifeline: the learner was asked to say "${c.pendingLifeline}" (try ${c.lifelineTry + 1}).` : 'Pending lifeline: none.',
  ];
  if (c.lifelineRequested) parts.push('The learner tapped "Say it in my language": expect their own language and give a lifeline.');
  if (c.continuation) parts.push(`CONTINUATION: this audio is the whole turn so far. They paused after "${c.continuation}" and went on. Transcribe all of it.`);
  if (c.final) parts.push('FINAL: the learner has finished this turn (they tapped "I\'m done"). complete must be true.');
  if (c.closing) parts.push('TIME IS UP: after reacting to this turn, close the scene warmly in one short line, in character (for example "Here you go. Feel better!"), and set end to "tasks_done".');
  if (c.typed) parts.push('[Typed] The turn below was typed, not spoken.');
  return parts.join(' ');
}

const fmt = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
