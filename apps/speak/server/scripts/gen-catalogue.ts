/**
 * One-off: writes src/content/scenarios.json from src/content/seeds.ts with the authoring model
 * (claude-sonnet-5.5 on OpenRouter), 8 scenarios per call. The pharmacy scenario is hand-written
 * (src/content/pharmacy.json). Review the output by hand before shipping, then copy it to
 * mobile/src/content/scenarios.json.  Run: OPENROUTER_API_KEY=... npm run gen:catalogue
 */
import { writeFileSync, readFileSync } from 'node:fs';
import { z } from 'zod';
import { loadConfig } from '../src/config.js';
import { CatalogueScenarioSchema } from '../src/content/catalogue.js';
import { characterById } from '../src/content/characters.js';
import { SEEDS } from '../src/content/seeds.js';
import { createLlm, openAiClient } from '../src/llm/client.js';
import { createLogger } from '../src/log.js';

if (process.env.NODE_ENV !== 'test') {
  try {
    process.loadEnvFile('.env');
  } catch {
    /* no .env */
  }
}
const config = loadConfig();
const log = createLogger('info');
const key = config.keys.openrouter;
if (!key) throw new Error('OPENROUTER_API_KEY is required');
const llm = createLlm({ client: openAiClient(key, config.baseUrls.openrouter, 180_000), provider: 'openrouter', models: [config.models.author], log, purpose: 'author' });

const Loc = z.object({ es: z.string(), 'pt-BR': z.string() });
const Draft = z.object({
  scenarios: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      setting: z.string(),
      partnerRole: z.string(),
      learnerGoal: z.string(),
      openingLine: z.string(),
      freeze: z.string(),
      tasks: z.array(z.object({ id: z.string(), label: z.string(), i18n: Loc })),
      keyPhrases: z.array(z.object({ en: z.string(), i18n: Loc })),
      i18n: z.object({ title: Loc, setting: Loc, openingLine: Loc }),
    }),
  ),
});

const SYSTEM = `You write roleplay situations for Pausa, a speaking-practice app for adult Spanish- and Portuguese-speaking newcomers in the US who are beginners in English (CEFR A1 to B1).
Adult, calm, practical. Real US everyday life. No cartoons, no jokes at the learner's expense, no immigration-status questions. Police and 911 scenes are clearly practice.
For each seed write:
- title: 2 to 5 words, English, sentence case ("Tell your landlord the heater is broken" is too long; "Broken heater" is right).
- setting: two short sentences in second person ("You're at ... You need ...") plus who will talk to you.
- partnerRole: the job of the person they talk to, lowercase ("pharmacist", "landlord").
- learnerGoal: one line.
- openingLine: the partner's first line, in character, short (under 14 words), easy for the level.
- freeze: one instruction for the partner to ask, at a natural moment, one question beginners usually can't answer straight away (format: After ..., ask: "...").
- tasks: exactly 3, ids t1 t2 t3, each a short imperative under 7 words ("Ask for cough medicine").
- keyPhrases: exactly 5 short, natural lines the learner may need, at the level.
- i18n: natural Latin American Spanish (neutral, "tú") and Brazilian Portuguese ("você") for title, setting, openingLine, every task label and every key phrase. Translate meaning, not word for word.
Levels: A1 = very short, common words; A2 = simple sentences; B1 = everyday fluent sentences.`;

const hand = CatalogueScenarioSchema.parse(JSON.parse(readFileSync(new URL('../src/content/pharmacy.json', import.meta.url), 'utf8')));
const seeds = SEEDS.filter((s) => s.id !== hand.id);
const out: z.infer<typeof CatalogueScenarioSchema>[] = [hand];

for (let i = 0; i < seeds.length; i += 8) {
  const batch = seeds.slice(i, i + 8);
  const user = batch
    .map((s) => `- id ${s.id} | area ${s.area} | level ${s.level} | partner: ${characterById(s.characterId).name} (${characterById(s.characterId).personality}) | ${s.brief}`)
    .join('\n');
  const draft = await llm.completeJson({
    name: 'catalogue_batch',
    schema: Draft,
    maxTokens: 12_000,
    messages: [
      { role: 'system', content: SYSTEM },
      { role: 'user', content: `Write these ${batch.length} scenarios, in this order:\n${user}` },
    ],
    quality: (d) => (d.scenarios.length === batch.length ? [] : [`Return exactly ${batch.length} scenarios.`]),
  });
  for (const seed of batch) {
    const d = draft.scenarios.find((x) => x.id === seed.id);
    if (!d) throw new Error(`missing ${seed.id}`);
    out.push(
      CatalogueScenarioSchema.parse({
        ...d,
        id: seed.id,
        area: seed.area,
        level: seed.level,
        minutes: seed.minutes,
        characterId: seed.characterId,
        tasks: d.tasks.slice(0, 3).map((t, k) => ({ ...t, id: `t${k + 1}` })),
        keyPhrases: d.keyPhrases.slice(0, 5),
      }),
    );
  }
  console.log(`wrote ${out.length}/${SEEDS.length}`);
}
writeFileSync(new URL('../src/content/scenarios.json', import.meta.url), JSON.stringify(out, null, 1) + '\n');
console.log('done');
