/**
 * Live check of the two model features with real OpenRouter calls (costs a fraction of a cent).
 *   OPENROUTER_API_KEY=... npm run smoke
 * Prints each answer, its source (model or template) and the estimated spend.
 */
import { CoachService } from '../src/coach/tip.js';
import { loadConfig } from '../src/config.js';
import type { CoachTipRequest } from '../src/contract.js';
import { AiBudget } from '../src/llm/budget.js';
import { createLlm } from '../src/llm/client.js';
import { createLogger } from '../src/log.js';
import { TitleService } from '../src/meta/title.js';
import { SqliteStore } from '../src/store/db.js';

const config = loadConfig({ ...process.env, DATA_DIR: '/tmp/keyleaf-smoke' });
const log = createLogger('warn');
const store = new SqliteStore(':memory:');
const llm = createLlm(config, log);
const budget = new AiBudget(store, 0.05);
const coach = new CoachService(llm, budget, store, log);
const titles = new TitleService(llm, budget, log);

const sessions: CoachTipRequest[] = [
  {
    songId: 'smoke-1', level: 1, mode: 'wait', input: 'mic', hands: 'right', tempoPct: 70, minutes: 4.5,
    bars: [
      { measure: 1, expected: 4, hit: 4, waitsOver2s: 0, wrong: 0, meanLateMs: 180 },
      { measure: 2, expected: 4, hit: 4, waitsOver2s: 0, wrong: 0, meanLateMs: 220 },
      { measure: 3, expected: 5, hit: 3, waitsOver2s: 2, wrong: 0, meanLateMs: 950 },
      { measure: 4, expected: 3, hit: 2, waitsOver2s: 1, wrong: 0, meanLateMs: 700 },
    ],
  },
  {
    songId: 'smoke-2', level: 3, mode: 'wait', input: 'midi', hands: 'both', tempoPct: 60, minutes: 7,
    bars: Array.from({ length: 8 }, (_, i) => ({ measure: 9 + i, expected: 8, hit: i === 3 || i === 4 ? 5 : 8, waitsOver2s: i === 3 ? 2 : 0, wrong: i === 4 ? 3 : 0, meanLateMs: i === 3 ? 800 : 150 })),
  },
  {
    songId: 'smoke-3', level: 2, mode: 'wait', input: 'touch', hands: 'right', tempoPct: 90, minutes: 2,
    bars: Array.from({ length: 4 }, (_, i) => ({ measure: 1 + i, expected: 6, hit: 6, waitsOver2s: 0, wrong: 0, meanLateMs: 120 })),
  },
];

for (const s of sessions) {
  const started = Date.now();
  const r = await coach.tip(s);
  console.log(`coach ${s.songId} (${Date.now() - started} ms) [${r.source}] ${JSON.stringify(r)}`);
}
if (!process.argv.includes('--coach-only')) for (const fileName of ['01 - LiSA - Gurenge (TV size) [piano cover].mp3', 'ytmp3_Kenshi Yonezu KICK BACK official audio HQ.m4a', 'Voice Memo 14.m4a']) {
  const started = Date.now();
  const r = await titles.clean({ fileName });
  console.log(`title "${fileName}" (${Date.now() - started} ms) → ${JSON.stringify(r)}`);
}
console.log(`estimated spend: $${(await store.spendOn(new Date().toISOString().slice(0, 10))).toFixed(6)}`);
store.close();
