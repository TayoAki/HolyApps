// Sanity checks for the bundled Bible: every curated daily verse and sample-sermon reference exists.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';

const db = new DatabaseSync(new URL('../assets/bible/kjv.db', import.meta.url).pathname, { readOnly: true });
const src = readFileSync(new URL('../src/bible/db.ts', import.meta.url), 'utf8');
const daily = [...src.matchAll(/\[(\d+), (\d+), (\d+), (\d+)\]/g)].map((m) => m.slice(1).map(Number));
let bad = 0;
const q = db.prepare('SELECT count(*) AS n FROM verses WHERE id BETWEEN ? AND ?');
for (const [b, c, vs, ve] of daily) {
  const n = q.get(b * 1e6 + c * 1e3 + vs, b * 1e6 + c * 1e3 + ve).n;
  if (n !== ve - vs + 1) {
    bad++;
    console.error(`Missing verses: ${b} ${c}:${vs}-${ve}`);
  }
}
console.log(`${daily.length} daily verse refs checked, ${bad} problems`);
process.exit(bad ? 1 : 0);
