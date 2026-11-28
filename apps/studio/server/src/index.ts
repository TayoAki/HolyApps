import { existsSync } from 'node:fs';
import { serve } from '@hono/node-server';
import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { buildDeps } from './deps.js';
import { createLogger, errInfo } from './log.js';

// Local development reads .env; in production the platform provides the environment.
if (existsSync('.env')) process.loadEnvFile('.env');

const config = loadConfig();
const log = createLogger(config.logLevel);

async function main() {
  const deps = await buildDeps(config, log);
  if (!(await deps.ctx.ffmpeg.available())) log.error('startup.ffmpeg_missing', { path: config.ffmpeg.ffmpeg });
  if (config.gen.provider === 'openrouter') {
    log.warn('startup.live_provider', { cap: config.gen.openrouter.dailyUsdCap, note: 'Real OpenRouter calls cost money; the daily cap refuses new jobs once reached.' });
  }
  if (!config.revenueCat.webhookAuth) log.warn('startup.revenuecat_webhook_open', { note: 'REVENUECAT_WEBHOOK_AUTH is not set: the RevenueCat webhook rejects every call.' });
  if (config.revenueCat.allowSandbox) log.warn('startup.sandbox_purchases', { note: 'POST /v1/dev/sandbox-purchase is enabled (never in production).' });
  await deps.worker.start();
  const app = createApp(deps);
  const server = serve({ fetch: app.fetch, port: config.port, hostname: config.host }, (info) => {
    log.info('startup.listening', { port: info.port, version: config.version, provider: config.gen.provider, db: config.dbPath });
  });

  const shutdown = (signal: string) => {
    log.info('shutdown', { signal });
    server.close();
    deps.close();
    setTimeout(() => process.exit(0), 500).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main().catch((err) => {
  log.error('startup.failed', errInfo(err));
  process.exit(1);
});
