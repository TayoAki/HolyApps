/** One short live call per AI feature, to check provider response shapes: tsx scripts/probe.ts */
import { loadConfig } from '../src/config.js';
import { Store } from '../src/db/store.js';
import { GuardedModelClient, OpenAICompatibleClient, SpendGuard, completeJson } from '../src/llm/client.js';
import { createLogger } from '../src/log.js';
import { PlanJsonSchema } from '../src/agent/planner.js';
import { PLANNER_SYSTEM, plannerUser } from '../src/agent/prompts.js';
import { toolDefs } from '../src/agent/tools.js';
import { sampleReceipts } from '../src/templates/samples.js';
import { toMp3 } from '../src/voice/transcribe.js';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

process.env.OPENROUTER_API_KEY ||= 'sk-or-proxy-injected';
const config = loadConfig();
const log = createLogger('warn');
const store = Store.open(':memory:');
const guard = new SpendGuard(store, 0.2);
const model = new GuardedModelClient(new OpenAICompatibleClient({ apiKey: config.llm.apiKey, baseUrl: config.llm.baseUrl, timeoutMs: 60_000, provider: 'openrouter' }, log), guard, log);
const what = process.argv[2] ?? 'all';
const t0 = Date.now();
if (what === 'all' || what === 'plan') {
  const s = Date.now();
  const r = await completeJson(model, { ctx: { purpose: 'plan' }, models: [config.llm.models.plan], name: 'task_plan', schema: PlanJsonSchema, reasoningEffort: config.llm.planReasoningEffort, messages: [{ role: 'system', content: PLANNER_SYSTEM }, { role: 'user', content: plannerUser({ prompt: 'Compare Notion and Asana pricing for a 10-person team', inputs: [], links: [], outputLanguage: 'auto', locale: 'en', workType: null }) }], maxTokens: 1200 });
  console.log('PLAN', Date.now() - s, 'ms', JSON.stringify(r.value).slice(0, 500));
}
if (what === 'all' || what === 'tools') {
  const r = await model.chat({ ctx: { purpose: 'run' }, models: [config.llm.models.fast], messages: [{ role: 'system', content: 'You are an agent. Use tools.' }, { role: 'user', content: 'Plan step 1: search for "Notion Plus price per seat". Call the tool with step 1.' }], tools: toolDefs(['web_search', 'finish']), maxTokens: 300 });
  console.log('TOOLS', JSON.stringify(r.toolCalls), r.usage);
}
if (what === 'all' || what === 'search') {
  const r = await model.chat({ ctx: { purpose: 'web_search' }, models: [config.llm.models.search], messages: [{ role: 'system', content: 'Search the web and answer in under 60 words with citations [1].' }, { role: 'user', content: 'Notion Plus plan price per seat 2026' }], maxTokens: 200 });
  console.log('SEARCH', r.content?.slice(0, 300), '\nannotations', JSON.stringify(r.annotations).slice(0, 600), '\ncitations', r.citations.slice(0, 3), r.usage);
}
if (what === 'all' || what === 'vision') {
  const img = sampleReceipts(config.fonts)[2]!;
  const r = await model.chat({ ctx: { purpose: 'vision' }, models: [config.llm.models.vision], messages: [{ role: 'system', content: 'Transcribe all text. End with RECEIPT_JSON: {"merchant":"","date":"YYYY-MM-DD","currency":"USD","subtotal":0,"tax":0,"tip":0,"total":0,"category":""}' }, { role: 'user', content: [{ type: 'image_url', image_url: { url: `data:image/png;base64,${img.data.toString('base64')}` } }] }], maxTokens: 400 });
  console.log('VISION', r.content, r.usage);
}
if (what === 'all' || what === 'voice') {
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'sine=frequency=300:duration=1', '-ac', '1', '/tmp/claude-0/-home-user-HolyApps/50400d0a-b7e5-5592-9e39-3d3e682a1707/scratchpad/tone.m4a']);
  const { mp3 } = await toMp3(readFileSync('/tmp/claude-0/-home-user-HolyApps/50400d0a-b7e5-5592-9e39-3d3e682a1707/scratchpad/tone.m4a'));
  const r = await model.chat({ ctx: { purpose: 'voice' }, models: [config.llm.models.voice, config.llm.models.voiceFallback], messages: [{ role: 'system', content: 'Transcribe exactly, no commentary. If there is no speech, reply with an empty line.' }, { role: 'user', content: [{ type: 'input_audio', input_audio: { data: mp3.toString('base64'), format: 'mp3' } }] as never }], maxTokens: 100, temperature: 0 });
  console.log('VOICE', JSON.stringify(r.content), r.model, r.usage);
}
console.log('TOTAL USD', guard.spentToday().toFixed(5), 'in', Date.now() - t0, 'ms');
