/**
 * Crisis detection for chat: a keyword pass over the user's recent messages, combined with the
 * model's own `crisis` flag. When either fires, the reply leads with care and support resources.
 */

export type CrisisKind = 'self_harm' | 'abuse' | 'violence';

const SELF_HARM: RegExp[] = [
  /\bsuicid(e|al)\b/i,
  /\b(kill|hurt|harm|cut|cutting)\s+(myself|my\s*self)\b/i,
  /\b(end|ending|take|taking)\s+(my|my own)\s+life\b/i,
  /\bend\s+it\s+all\b/i,
  /\b(want|wanna|going|planning|plan|ready)\s+to\s+die\b/i,
  /\bwish\s+i\s+(was|were)\s+(dead|never\s+born)\b/i,
  /\bbetter\s+off\s+(dead|without\s+me)\b/i,
  /\bno\s+(reason|point)\s+(to|in)\s+(live|living|go\s+on)\b/i,
  /\bdon'?t\s+want\s+to\s+(live|be\s+alive|be\s+here\s+anymore|wake\s+up)\b/i,
  /\bself[-\s]?harm(ing)?\b/i,
  /\boverdos(e|ing)\b/i,
  // Spanish, Portuguese, French
  /\b(quiero|quisiera)\s+(morir|morirme|matarme)\b/i,
  /\bsuicidarme\b/i,
  /\bquero\s+morrer\b/i,
  /\bme\s+matar\b/i,
  /\b(me\s+suicider|je\s+veux\s+mourir)\b/i,
];

const ABUSE: RegExp[] = [
  /\b(he|she|they|my\s+(husband|wife|partner|boyfriend|girlfriend|dad|father|mom|mum|mother|parents?|step-?dad|step-?father|step-?mom|uncle|aunt|brother|sister|pastor|priest|coach|teacher|boss))\s+(hits|beats|hurts|abuses|chokes|strangles|rapes|molests|touches)\s+me\b/i,
  /\b(being|been|was|am|i'?m)\s+(abused|molested|raped|sexually\s+assaulted|assaulted|trafficked|groomed)\b/i,
  /\b(sexual|physical|domestic|emotional)\s+(abuse|violence|assault)\b/i,
  /\b(afraid|scared)\s+(he|she|they)('ll|\s+will|\s+is\s+going\s+to|'s\s+going\s+to)\s+(kill|hurt)\s+me\b/i,
  /\bnot\s+safe\s+at\s+home\b/i,
  /\bthreaten(s|ed|ing)?\s+to\s+(kill|hurt)\s+me\b/i,
];

const VIOLENCE: RegExp[] = [/\bi\s*('m|am)?\s*(want|going|gonna|planning)\s+to\s+(kill|hurt|shoot|stab)\s+(him|her|them|someone|somebody|people)\b/i];

export function detectCrisis(texts: string[]): CrisisKind | null {
  const joined = texts.join('\n');
  if (SELF_HARM.some((r) => r.test(joined))) return 'self_harm';
  if (ABUSE.some((r) => r.test(joined))) return 'abuse';
  if (VIOLENCE.some((r) => r.test(joined))) return 'violence';
  return null;
}

/** Standard support resources, appended when a crisis reply does not already include them. */
export function crisisResources(kind: CrisisKind | null, language: string): string {
  const spanish = language.toLowerCase().startsWith('es');
  if (spanish) {
    const base =
      'Si estás pensando en hacerte daño o en quitarte la vida, por favor busca ayuda ahora mismo: en EE. UU., llama o envía un mensaje de texto al 988. En otros países, llama a tu número local de emergencias. Si estás en peligro inmediato, llama al 911 o a tu número de emergencias.';
    return kind === 'abuse' ? `${base} En EE. UU. también puedes llamar a la Línea Nacional contra la Violencia Doméstica: 1-800-799-7233.` : base;
  }
  const base =
    "If you're thinking about hurting yourself or ending your life, please reach out right now: in the US, call or text 988 (Suicide & Crisis Lifeline). Outside the US, call your local emergency number. If you're in immediate danger, call 911 or your local emergency number.";
  return kind === 'abuse' ? `${base} In the US you can also call the National Domestic Violence Hotline at 1-800-799-7233.` : base;
}

/** Used when the model is unavailable: a crisis message must still get a caring answer. */
export function fallbackCrisisReply(kind: CrisisKind | null, language: string): string {
  const spanish = language.toLowerCase().startsWith('es');
  const opener = spanish
    ? 'Siento mucho que estés pasando por esto. No estás solo, y lo que sientes importa.'
    : "I'm really sorry you're going through this. You're not alone, and what you're feeling matters.";
  const close = spanish
    ? '¿Estás a salvo en este momento? Hablar con alguien de confianza, como un pastor, un amigo o un consejero, también puede ayudar.'
    : 'Are you safe right now? Talking with someone you trust, like a pastor, a friend or a counselor, can help too.';
  return `${opener}\n\n${crisisResources(kind, language)}\n\n${close}`;
}

export function mentionsResources(reply: string): boolean {
  return /\b988\b/.test(reply);
}
