import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { serve } from '@hono/node-server';
import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { buildDeps } from './deps.js';
import { createLogger, errInfo } from './log.js';

// node:sqlite prints an ExperimentalWarning on Node 22; it is stable enough for one file.
process.removeAllListeners('warning');
process.on('warning', (w) => {
  if (w.name !== 'ExperimentalWarning') console.warn(w);
});

// Local development reads .env; in production the platform provides the environment.
if (existsSync('.env')) process.loadEnvFile('.env');

const config = loadConfig();
const log = createLogger(config.logLevel);

async function main() {
  if (!config.signingSecret) throw new Error('SIGNING_SECRET is required in production');
  await mkdir(config.dataDir, { recursive: true });
  if (config.demoModel) log.warn('startup.demo_model', { note: 'DEMO_MODEL=true: scripted offline model, no AI calls' });
  else if (!config.llm.apiKey) log.error('startup.llm_key_missing', { provider: config.llm.provider });
  if (!config.billing.revenueCatWebhookSecret) log.warn('startup.no_webhook_secret', { devPurchases: config.billing.allowDevPurchases });
  if (!config.auth.googleClientIds.length) log.warn('startup.google_signin_off', { reason: 'GOOGLE_CLIENT_IDS is not set' });

  const deps = buildDeps(config, log);
  const app = createApp(deps);
  await deps.queue.start();
  const tick = setInterval(() => void deps.schedules.tick().catch((err) => log.error('scheduler.failed', errInfo(err))), config.schedulerIntervalMs);
  const server = serve({ fetch: app.fetch, port: config.port, hostname: config.host }, (info) => {
    log.info('startup.listening', { port: info.port, version: config.version, provider: config.llm.provider, auto: config.llm.models.auto, fast: config.llm.models.fast, capUsd: config.llm.dailyUsdCap, data: config.dataDir });
  });

  const shutdown = (signal: string) => {
    log.info('shutdown', { signal });
    clearInterval(tick);
    server.close();
    // Running tasks stay "running" and resume from their checkpoint on the next start.
    void deps.close().finally(() => process.exit(0));
    setTimeout(() => process.exit(0), 8000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main().catch((err) => {
  log.error('startup.failed', errInfo(err));
  process.exit(1);
});
