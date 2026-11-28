/** ACT-02: languages written in their own name, with the English name under. */
export type LanguageOption = { tag: string; own: string; english: string; flag: string };

export const TOP_LANGUAGES: LanguageOption[] = [
  { tag: 'es', own: 'Español', english: 'Spanish', flag: '🇲🇽' },
  { tag: 'pt-BR', own: 'Português (Brasil)', english: 'Portuguese', flag: '🇧🇷' },
];

/** Lifeline only: the interface stays in English for these. */
export const MORE_LANGUAGES: LanguageOption[] = [
  { tag: 'ht', own: 'Kreyòl ayisyen', english: 'Haitian Creole', flag: '🇭🇹' },
  { tag: 'fr', own: 'Français', english: 'French', flag: '🇫🇷' },
  { tag: 'tl', own: 'Tagalog', english: 'Tagalog', flag: '🇵🇭' },
  { tag: 'vi', own: 'Tiếng Việt', english: 'Vietnamese', flag: '🇻🇳' },
  { tag: 'zh', own: '中文', english: 'Chinese (Mandarin)', flag: '🇨🇳' },
  { tag: 'yue', own: '粵語', english: 'Cantonese', flag: '🇭🇰' },
  { tag: 'ar', own: 'العربية', english: 'Arabic', flag: '🇸🇦' },
  { tag: 'ru', own: 'Русский', english: 'Russian', flag: '🇷🇺' },
  { tag: 'uk', own: 'Українська', english: 'Ukrainian', flag: '🇺🇦' },
  { tag: 'ko', own: '한국어', english: 'Korean', flag: '🇰🇷' },
  { tag: 'hi', own: 'हिन्दी', english: 'Hindi', flag: '🇮🇳' },
  { tag: 'bn', own: 'বাংলা', english: 'Bengali', flag: '🇧🇩' },
  { tag: 'ur', own: 'اردو', english: 'Urdu', flag: '🇵🇰' },
  { tag: 'pa', own: 'ਪੰਜਾਬੀ', english: 'Punjabi', flag: '🇮🇳' },
  { tag: 'gu', own: 'ગુજરાતી', english: 'Gujarati', flag: '🇮🇳' },
  { tag: 'fa', own: 'فارسی / دری', english: 'Persian / Dari', flag: '🇦🇫' },
  { tag: 'ps', own: 'پښتو', english: 'Pashto', flag: '🇦🇫' },
  { tag: 'so', own: 'Soomaali', english: 'Somali', flag: '🇸🇴' },
  { tag: 'am', own: 'አማርኛ', english: 'Amharic', flag: '🇪🇹' },
  { tag: 'ti', own: 'ትግርኛ', english: 'Tigrinya', flag: '🇪🇷' },
  { tag: 'sw', own: 'Kiswahili', english: 'Swahili', flag: '🇰🇪' },
  { tag: 'ne', own: 'नेपाली', english: 'Nepali', flag: '🇳🇵' },
  { tag: 'my', own: 'မြန်မာ', english: 'Burmese', flag: '🇲🇲' },
  { tag: 'pl', own: 'Polski', english: 'Polish', flag: '🇵🇱' },
  { tag: 'ro', own: 'Română', english: 'Romanian', flag: '🇷🇴' },
  { tag: 'tr', own: 'Türkçe', english: 'Turkish', flag: '🇹🇷' },
  { tag: 'ja', own: '日本語', english: 'Japanese', flag: '🇯🇵' },
  { tag: 'it', own: 'Italiano', english: 'Italian', flag: '🇮🇹' },
  { tag: 'id', own: 'Bahasa Indonesia', english: 'Indonesian', flag: '🇮🇩' },
  { tag: 'qu', own: 'Runa Simi', english: 'Quechua', flag: '🇵🇪' },
];

export const ALL_LANGUAGES = [...TOP_LANGUAGES, ...MORE_LANGUAGES];

export function languageOption(tag: string): LanguageOption {
  return ALL_LANGUAGES.find((l) => l.tag === tag) ?? { tag, own: tag, english: tag, flag: '🌐' };
}

/** "Spanish"/"español"/"espanhol" in the interface language, for "Say it in …". */
const NAME_IN_UI: Record<string, Record<'en' | 'es' | 'pt-BR', string>> = {
  es: { en: 'Spanish', es: 'español', 'pt-BR': 'espanhol' },
  'pt-BR': { en: 'Portuguese', es: 'portugués', 'pt-BR': 'português' },
};

export function nativeNameInUi(tag: string, ui: 'en' | 'es' | 'pt-BR'): string {
  return NAME_IN_UI[tag]?.[ui] ?? languageOption(tag).english;
}
