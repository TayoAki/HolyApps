// Builds assets/bible/kjv.db from the public-domain King James Version text in the
// MIT-licensed `bible-kjv` package (devDependency). Run: npm run build:bible
//
// Output schema (read-only in the app):
//   books(id, name, testament, chapters)
//   verses(id, book, chapter, verse, text)   id = book*1_000_000 + chapter*1_000 + verse
//   verses_fts  FTS5 index over verses.text (porter stemming)
// The verse id is translation independent, so highlights survive a translation switch.
import { DatabaseSync } from 'node:sqlite';
import { existsSync, mkdirSync, readFileSync, rmSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = dirname(dirname(fileURLToPath(import.meta.url)));
const pkgDir = dirname(require.resolve('bible-kjv/package.json'));
const resources = join(pkgDir, 'dist', 'resources');
const books = JSON.parse(readFileSync(join(pkgDir, 'dist', 'content', 'books.json'), 'utf8'));

if (books.length !== 66) throw new Error(`Expected 66 books, found ${books.length}`);

const outDir = join(root, 'assets', 'bible');
const out = join(outDir, 'kjv.db');
mkdirSync(outDir, { recursive: true });
if (existsSync(out)) rmSync(out);

const clean = (s) =>
  s
    .replace(/<RF>.*?<Rf>/g, '') // translator footnotes
    .replace(/<[^>]+>/g, '') // red-letter and italics markers
    .replace(/¶\s*/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const db = new DatabaseSync(out);
db.exec(`
  PRAGMA journal_mode = DELETE;
  CREATE TABLE books (id INTEGER PRIMARY KEY, name TEXT NOT NULL, testament TEXT NOT NULL, chapters INTEGER NOT NULL);
  CREATE TABLE verses (id INTEGER PRIMARY KEY, book INTEGER NOT NULL, chapter INTEGER NOT NULL, verse INTEGER NOT NULL, text TEXT NOT NULL);
  CREATE UNIQUE INDEX verses_bcv ON verses(book, chapter, verse);
  CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
`);

const insBook = db.prepare('INSERT INTO books (id, name, testament, chapters) VALUES (?, ?, ?, ?)');
const insVerse = db.prepare('INSERT INTO verses (id, book, chapter, verse, text) VALUES (?, ?, ?, ?, ?)');

let verseCount = 0;
db.exec('BEGIN');
books.forEach((b, i) => {
  const id = i + 1;
  // The package numbers book folders from 1 in canon order.
  const dir = join(resources, String(id));
  const chapterFiles = readdirSync(dir).filter((f) => f.endsWith('.json'));
  if (chapterFiles.length !== b.chapters) {
    throw new Error(`${b.name}: expected ${b.chapters} chapters, found ${chapterFiles.length}`);
  }
  insBook.run(id, b.name, id <= 39 ? 'OT' : 'NT', b.chapters);
  for (let c = 1; c <= b.chapters; c++) {
    const verses = JSON.parse(readFileSync(join(dir, `${c}.json`), 'utf8'));
    verses.forEach((t, vi) => {
      const v = vi + 1;
      insVerse.run(id * 1_000_000 + c * 1_000 + v, id, c, v, clean(t));
      verseCount++;
    });
  }
});
db.exec('COMMIT');

db.exec(`
  CREATE VIRTUAL TABLE verses_fts USING fts5(text, content='verses', content_rowid='id', tokenize='porter unicode61');
  INSERT INTO verses_fts(rowid, text) SELECT id, text FROM verses;
  INSERT INTO verses_fts(verses_fts) VALUES ('optimize');
`);
const meta = db.prepare('INSERT INTO meta (key, value) VALUES (?, ?)');
meta.run('translation', 'KJV');
meta.run('name', 'King James Version');
meta.run('license', 'Public domain in the United States. Text from the MIT-licensed bible-kjv package.');
meta.run('verses', String(verseCount));
db.exec('VACUUM');
db.close();

console.log(`Wrote ${out}: ${books.length} books, ${verseCount} verses`);
if (verseCount !== 31102) console.warn(`Note: the KJV usually has 31,102 verses; got ${verseCount}.`);
