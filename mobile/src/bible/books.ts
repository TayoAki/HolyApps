export type Book = {
  id: number;
  name: string;
  /** Short display name for chips, e.g. "1 Cor". */
  short: string;
  testament: 'OT' | 'NT';
  chapters: number;
  /** Lowercase aliases without the numeric prefix handled separately. */
  aliases: string[];
};

type Seed = [name: string, short: string, chapters: number, aliases: string[]];

// Canon order (Protestant, KJV versification). Index + 1 = book id.
const SEED: Seed[] = [
  ['Genesis', 'Gen', 50, ['gen', 'ge', 'gn']],
  ['Exodus', 'Exod', 40, ['exod', 'exo', 'ex']],
  ['Leviticus', 'Lev', 27, ['lev', 'le', 'lv']],
  ['Numbers', 'Num', 36, ['num', 'nu', 'nm', 'nb']],
  ['Deuteronomy', 'Deut', 34, ['deut', 'deu', 'de', 'dt']],
  ['Joshua', 'Josh', 24, ['josh', 'jos', 'jsh']],
  ['Judges', 'Judg', 21, ['judg', 'jdg', 'jg', 'jdgs']],
  ['Ruth', 'Ruth', 4, ['rth', 'ru']],
  ['1 Samuel', '1 Sam', 31, ['1 samuel', '1 sam', '1 sa', '1 sm']],
  ['2 Samuel', '2 Sam', 24, ['2 samuel', '2 sam', '2 sa', '2 sm']],
  ['1 Kings', '1 Kgs', 22, ['1 kings', '1 kgs', '1 ki', '1 kin']],
  ['2 Kings', '2 Kgs', 25, ['2 kings', '2 kgs', '2 ki', '2 kin']],
  ['1 Chronicles', '1 Chr', 29, ['1 chronicles', '1 chron', '1 chr', '1 ch']],
  ['2 Chronicles', '2 Chr', 36, ['2 chronicles', '2 chron', '2 chr', '2 ch']],
  ['Ezra', 'Ezra', 10, ['ezr', 'ez']],
  ['Nehemiah', 'Neh', 13, ['neh', 'ne']],
  ['Esther', 'Esth', 10, ['esth', 'est', 'es']],
  ['Job', 'Job', 42, ['jb']],
  ['Psalms', 'Ps', 150, ['psalm', 'psalms', 'pslm', 'psa', 'psm', 'pss', 'ps']],
  ['Proverbs', 'Prov', 31, ['prov', 'pro', 'prv', 'pr']],
  ['Ecclesiastes', 'Eccl', 12, ['eccles', 'eccle', 'eccl', 'ecc', 'ec', 'qoh']],
  ['Song of Solomon', 'Song', 8, ['song of songs', 'song of solomon', 'song', 'sos', 'so', 'canticles']],
  ['Isaiah', 'Isa', 66, ['isa', 'is']],
  ['Jeremiah', 'Jer', 52, ['jer', 'je', 'jr']],
  ['Lamentations', 'Lam', 5, ['lam', 'la']],
  ['Ezekiel', 'Ezek', 48, ['ezek', 'eze', 'ezk']],
  ['Daniel', 'Dan', 12, ['dan', 'da', 'dn']],
  ['Hosea', 'Hos', 14, ['hos', 'ho']],
  ['Joel', 'Joel', 3, ['jl']],
  ['Amos', 'Amos', 9, ['am']],
  ['Obadiah', 'Obad', 1, ['obad', 'ob']],
  ['Jonah', 'Jonah', 4, ['jnh', 'jon']],
  ['Micah', 'Mic', 7, ['mic', 'mc']],
  ['Nahum', 'Nah', 3, ['nah', 'na']],
  ['Habakkuk', 'Hab', 3, ['hab', 'hb']],
  ['Zephaniah', 'Zeph', 3, ['zeph', 'zep', 'zp']],
  ['Haggai', 'Hag', 2, ['hag', 'hg']],
  ['Zechariah', 'Zech', 14, ['zech', 'zec', 'zc']],
  ['Malachi', 'Mal', 4, ['mal', 'ml']],
  ['Matthew', 'Matt', 28, ['matt', 'mat', 'mt']],
  ['Mark', 'Mark', 16, ['mrk', 'mar', 'mk', 'mr']],
  ['Luke', 'Luke', 24, ['luk', 'lk']],
  ['John', 'John', 21, ['joh', 'jhn', 'jn']],
  ['Acts', 'Acts', 28, ['act', 'ac']],
  ['Romans', 'Rom', 16, ['rom', 'ro', 'rm']],
  ['1 Corinthians', '1 Cor', 16, ['1 corinthians', '1 cor', '1 co']],
  ['2 Corinthians', '2 Cor', 13, ['2 corinthians', '2 cor', '2 co']],
  ['Galatians', 'Gal', 6, ['gal', 'ga']],
  ['Ephesians', 'Eph', 6, ['eph', 'ephes']],
  ['Philippians', 'Phil', 4, ['phil', 'php', 'pp']],
  ['Colossians', 'Col', 4, ['col', 'co']],
  ['1 Thessalonians', '1 Thess', 5, ['1 thessalonians', '1 thess', '1 thes', '1 th']],
  ['2 Thessalonians', '2 Thess', 3, ['2 thessalonians', '2 thess', '2 thes', '2 th']],
  ['1 Timothy', '1 Tim', 6, ['1 timothy', '1 tim', '1 ti']],
  ['2 Timothy', '2 Tim', 4, ['2 timothy', '2 tim', '2 ti']],
  ['Titus', 'Titus', 3, ['tit', 'ti']],
  ['Philemon', 'Phlm', 1, ['philem', 'phlm', 'phm', 'pm']],
  ['Hebrews', 'Heb', 13, ['heb']],
  ['James', 'Jas', 5, ['jas', 'jm']],
  ['1 Peter', '1 Pet', 5, ['1 peter', '1 pet', '1 pe', '1 pt']],
  ['2 Peter', '2 Pet', 3, ['2 peter', '2 pet', '2 pe', '2 pt']],
  ['1 John', '1 John', 5, ['1 john', '1 jn', '1 jhn', '1 jo']],
  ['2 John', '2 John', 1, ['2 john', '2 jn', '2 jhn', '2 jo']],
  ['3 John', '3 John', 1, ['3 john', '3 jn', '3 jhn', '3 jo']],
  ['Jude', 'Jude', 1, ['jud', 'jd']],
  ['Revelation', 'Rev', 22, ['revelation', 'revelations', 'rev', 're', 'apocalypse']],
];

export const BOOKS: Book[] = SEED.map(([name, short, chapters, aliases], i) => ({
  id: i + 1,
  name,
  short,
  testament: i < 39 ? 'OT' : 'NT',
  chapters,
  aliases: Array.from(new Set([name.toLowerCase(), short.toLowerCase(), ...aliases])),
}));

export const bookById = (id: number): Book => {
  const b = BOOKS[id - 1];
  if (!b) throw new Error(`Unknown book id ${id}`);
  return b;
};

/** Alias → book id, longest aliases first so "1 john" wins over "john". */
export const ALIAS_INDEX: [alias: string, id: number][] = BOOKS.flatMap((b) => b.aliases.map((a) => [a, b.id] as [string, number])).sort(
  (a, b) => b[0].length - a[0].length,
);
