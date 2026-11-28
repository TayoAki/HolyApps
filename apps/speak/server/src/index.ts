import { existsSync } from 'node:fs';
import { mkdir, rm } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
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
  // Privacy: turn audio is never kept; clear anything left from a crash.
  await rm(config.audio.tmpDir, { recursive: true, force: true });
  await mkdir(config.audio.tmpDir, { recursive: true });
  const ff = spawnSync(config.audio.ffmpeg, ['-version'], { encoding: 'utf8' });
  if (ff.status !== 0) log.error('startup.ffmpeg_missing', { path: config.audio.ffmpeg });
  if (!config.access.revenueCatSecretKey) {
    log.warn('startup.dev_mode', { reason: 'REVENUECAT_SECRET_KEY is not set: X-Dev-Entitlement decides Pro (debug builds only)' });
  }
  if (!config.keys[config.provider]) log.error('startup.ai_key_missing', { provider: config.provider });

  const deps = buildDeps(config, log);
  const app = createApp(deps);
  const server = serve({ fetch: app.fetch, port: config.port, hostname: config.host }, (info) => {
    log.info('startup.listening', { port: info.port, version: config.version, provider: config.provider, turn: config.models.turn, text: config.models.text, tts: config.ttsEnabled ? config.models.tts : 'off' });
  });
  const shutdown = (signal: string) => {
    log.info('shutdown', { signal });
    server.close();
    deps.close();
    void rm(config.audio.tmpDir, { recursive: true, force: true }).finally(() => process.exit(0));
    setTimeout(() => process.exit(0), 5000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main().catch((err) => {
  log.error('startup.failed', errInfo(err));
  process.exit(1);
});
