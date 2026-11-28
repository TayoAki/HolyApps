/**
 * Generates src/bible/canon.json: the 66-book Protestant canon with KJV versification.
 *
 * Verse counts come from the MIT-licensed `bible-kjv` package (a devDependency), whose
 * dist/resources/<book>/<chapter>.json files are arrays of verses. Only the counts are
 * written out; no verse text is copied. Abbreviations are maintained here by hand.
 *
 * Run with: npm run gen:canon
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const pkgJsonPath = require.resolve('bible-kjv/package.json');
const pkgDir = dirname(pkgJsonPath);
const pkg = JSON.parse(readFileSync(pkgJsonPath, 'utf8')) as { version: string; license: string };
const resources = join(pkgDir, 'dist', 'resources');

/** Common abbreviations per book id. Names come from the package's books.json. */
const ABBREVIATIONS: Record<number, string[]> = {
  1: ['Gen', 'Ge', 'Gn'],
  2: ['Exod', 'Exo', 'Ex'],
  3: ['Lev', 'Le', 'Lv'],
  4: ['Num', 'Nu', 'Nm', 'Nb'],
  5: ['Deut', 'Deu', 'Dt'],
  6: ['Josh', 'Jos', 'Jsh'],
  7: ['Judg', 'Jdg', 'Jg', 'Jdgs'],
  8: ['Rth', 'Ru'],
  9: ['1 Sam', '1 Sa', '1 Sm', '1Sam', 'I Sam', '1st Samuel', 'First Samuel'],
  10: ['2 Sam', '2 Sa', '2 Sm', '2Sam', 'II Sam', '2nd Samuel', 'Second Samuel'],
  11: ['1 Kgs', '1 Ki', '1Kgs', 'I Kings', '1st Kings', 'First Kings'],
  12: ['2 Kgs', '2 Ki', '2Kgs', 'II Kings', '2nd Kings', 'Second Kings'],
  13: ['1 Chron', '1 Chr', '1Chr', 'I Chronicles', '1st Chronicles', 'First Chronicles'],
  14: ['2 Chron', '2 Chr', '2Chr', 'II Chronicles', '2nd Chronicles', 'Second Chronicles'],
  15: ['Ezr'],
  16: ['Neh', 'Ne'],
  17: ['Esth', 'Est', 'Es'],
  18: ['Jb'],
  19: ['Psalm', 'Ps', 'Psa', 'Pss', 'Psm', 'Pslm'],
  20: ['Prov', 'Pro', 'Prv', 'Pr'],
  21: ['Eccl', 'Eccles', 'Ecc', 'Ec', 'Qoheleth'],
  22: ['Song of Songs', 'Song of Sol', 'Song', 'Canticles', 'SOS', 'Sng'],
  23: ['Isa', 'Is'],
  24: ['Jer', 'Je', 'Jr'],
  25: ['Lam', 'La'],
  26: ['Ezek', 'Eze', 'Ezk'],
  27: ['Dan', 'Da', 'Dn'],
  28: ['Hos', 'Ho'],
  29: ['Jl'],
  30: ['Am'],
  31: ['Obad', 'Ob'],
  32: ['Jon', 'Jnh'],
  33: ['Mic', 'Mc'],
  34: ['Nah', 'Na'],
  35: ['Hab', 'Hb'],
  36: ['Zeph', 'Zep', 'Zp'],
  37: ['Hag', 'Hg'],
  38: ['Zech', 'Zec', 'Zc'],
  39: ['Mal', 'Ml'],
  40: ['Matt', 'Mat', 'Mt'],
  41: ['Mrk', 'Mar', 'Mk', 'Mr'],
  42: ['Luk', 'Lk'],
  43: ['Jhn', 'Joh', 'Jn'],
  44: ['Act', 'Ac'],
  45: ['Rom', 'Ro', 'Rm'],
  46: ['1 Cor', '1 Co', '1Cor', 'I Corinthians', '1st Corinthians', 'First Corinthians'],
  47: ['2 Cor', '2 Co', '2Cor', 'II Corinthians', '2nd Corinthians', 'Second Corinthians'],
  48: ['Gal', 'Ga'],
  49: ['Eph', 'Ephes'],
  50: ['Phil', 'Php', 'Pp'],
  51: ['Col'],
  52: ['1 Thess', '1 Thes', '1 Th', '1Thess', 'I Thessalonians', '1st Thessalonians', 'First Thessalonians'],
  53: ['2 Thess', '2 Thes', '2 Th', '2Thess', 'II Thessalonians', '2nd Thessalonians', 'Second Thessalonians'],
  54: ['1 Tim', '1 Tm', '1Tim', 'I Timothy', '1st Timothy', 'First Timothy'],
  55: ['2 Tim', '2 Tm', '2Tim', 'II Timothy', '2nd Timothy', 'Second Timothy'],
  56: ['Tit', 'Ti'],
  57: ['Philem', 'Phlm', 'Phm'],
  58: ['Heb'],
  59: ['Jas', 'Jm'],
  60: ['1 Pet', '1 Pe', '1 Pt', '1Pet', 'I Peter', '1st Peter', 'First Peter'],
  61: ['2 Pet', '2 Pe', '2 Pt', '2Pet', 'II Peter', '2nd Peter', 'Second Peter'],
  62: ['1 Jn', '1 Jhn', '1 Joh', '1Jn', 'I John', '1st John', 'First John'],
  63: ['2 Jn', '2 Jhn', '2 Joh', '2Jn', 'II John', '2nd John', 'Second John'],
  64: ['3 Jn', '3 Jhn', '3 Joh', '3Jn', 'III John', '3rd John', 'Third John'],
  65: ['Jud', 'Jd'],
  66: ['Rev', 'Re', 'Rv', 'Revelations', 'Apocalypse'],
};

type BookEntry = { name: string; chapters: number };
const books = JSON.parse(readFileSync(join(pkgDir, 'dist', 'content', 'books.json'), 'utf8')) as BookEntry[];

if (books.length !== 66) throw new Error(`Expected 66 books, found ${books.length}`);

let totalVerses = 0;
let totalChapters = 0;
const out = books.map((b, i) => {
  const id = i + 1;
  const dir = join(resources, String(id));
  const files = readdirSync(dir).filter((f) => /^\d+\.json$/.test(f));
  if (files.length !== b.chapters) {
    throw new Error(`${b.name}: books.json says ${b.chapters} chapters but found ${files.length} files`);
  }
  const verses: number[] = [];
  for (let c = 1; c <= b.chapters; c++) {
    const arr = JSON.parse(readFileSync(join(dir, `${c}.json`), 'utf8')) as unknown;
    if (!Array.isArray(arr) || arr.length === 0) throw new Error(`${b.name} ${c}: not a verse array`);
    verses.push(arr.length);
  }
  totalVerses += verses.reduce((a, n) => a + n, 0);
  totalChapters += b.chapters;
  const abbreviations = ABBREVIATIONS[id];
  if (!abbreviations) throw new Error(`No abbreviations for book ${id}`);
  return { id, name: b.name, abbreviations, chapters: b.chapters, verses };
});

// KJV versification sanity checks.
if (totalChapters !== 1189) throw new Error(`Expected 1189 chapters, got ${totalChapters}`);
if (totalVerses !== 31102) throw new Error(`Expected 31102 verses, got ${totalVerses}`);

const header = {
  source: `bible-kjv@${pkg.version} (${pkg.license}), verse counts only`,
  versification: 'KJV',
  canon: 'Protestant, 66 books',
  totalChapters,
  totalVerses,
};

// One book per line keeps diffs readable.
const lines = out.map((b) => '    ' + JSON.stringify(b));
const json =
  '{\n' +
  Object.entries(header)
    .map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`)
    .join('\n') +
  '\n  "books": [\n' +
  lines.join(',\n') +
  '\n  ]\n}\n';

const target = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'bible', 'canon.json');
writeFileSync(target, json);
console.log(`Wrote ${target}: ${out.length} books, ${totalChapters} chapters, ${totalVerses} verses.`);
