#!/usr/bin/env node
// Copies @keyleaf/arranger (packages/arranger/src) into the server and the app, the same way
// the API contract is shared: one source of truth, exact copies, checked by tests on both sides.
// The app copy drops the ".js" suffix from relative imports (Metro resolves .ts by extension).
//
//   node scripts/sync-arranger.mjs          copy
//   node scripts/sync-arranger.mjs --check  exit 1 if a copy is out of date
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'packages/arranger/src');
const targets = [
  { dir: join(root, 'server/src/arranger'), transform: (s) => s },
  { dir: join(root, 'mobile/src/arranger'), transform: (s) => s.replace(/(from\s+'\.\/[^']+)\.js'/g, "$1'") },
];
const HEADER = '// GENERATED COPY of packages/arranger/src. Edit there and run `node scripts/sync-arranger.mjs`.\n';
const check = process.argv.includes('--check');
const files = readdirSync(src).filter((f) => f.endsWith('.ts')).sort();
let stale = 0;
for (const t of targets) {
  if (!existsSync(dirname(t.dir))) continue;
  if (!check) {
    rmSync(t.dir, { recursive: true, force: true });
    mkdirSync(t.dir, { recursive: true });
  }
  for (const f of files) {
    const body = HEADER + t.transform(readFileSync(join(src, f), 'utf8'));
    const dest = join(t.dir, f);
    if (check) {
      const cur = existsSync(dest) ? readFileSync(dest, 'utf8') : '';
      if (cur !== body) {
        stale++;
        console.error(`stale: ${dest}`);
      }
    } else writeFileSync(dest, body);
  }
  const digest = createHash('sha256').update(files.map((f) => readFileSync(join(src, f), 'utf8')).join('\n')).digest('hex').slice(0, 12);
  if (!check) console.log(`synced ${files.length} files to ${t.dir} (${digest})`);
}
if (check && stale) process.exit(1);
