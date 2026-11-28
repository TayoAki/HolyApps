import { existsSync } from 'node:fs';
import { mkdir, rm } from 'node:fs/promises';
import { serve } from '@hono/node-server';
import { createApp } from './app.js';
import { checkFfmpeg } from './audio/ffmpeg.js';
import { loadConfig } from './config.js';
import { buildDeps } from './deps.js';
import { createLogger, errInfo } from './log.js';

// Local development reads .env; in production the platform provides the environment.
if (existsSync('.env')) process.loadEnvFile('.env');

const config = loadConfig();
const log = createLogger(config.logLevel);

async function main() {
  // Privacy: audio from a previous run (for example after a crash) is never kept.
  await rm(config.jobs.tmpDir, { recursive: true, force: true });
  await mkdir(config.jobs.tmpDir, { recursive: true });

  const ffmpeg = await checkFfmpeg(config.ffmpeg);
  if (!ffmpeg) log.error('startup.ffmpeg_missing', { path: config.ffmpeg.ffmpeg });

  if (!config.access.revenueCatSecretKey) {
    log.warn('startup.dev_mode', { reason: 'REVENUECAT_SECRET_KEY is not set: subscription checks are disabled and every X-App-User-Id is allowed' });
  }
  if (!config.keys[config.llm.provider]) log.error('startup.llm_key_missing', { provider: config.llm.provider });
  if (!config.keys[config.transcribe.provider]) log.error('startup.transcribe_key_missing', { provider: config.transcribe.provider });
  if (config.links.allowYouTube) log.warn('startup.youtube_enabled', { note: 'YouTube downloads may conflict with YouTube Terms of Service' });

  const deps = buildDeps(config, log);
  const app = createApp(deps);
  const server = serve({ fetch: app.fetch, port: config.port, hostname: config.host }, (info) => {
    log.info('startup.listening', {
      port: info.port,
      version: config.version,
      llm: `${config.llm.provider}:${config.llm.model}`,
      llmFallback: config.llm.fallback ? `${config.llm.fallback.provider}:${config.llm.fallback.model}` : null,
      transcribe: `${config.transcribe.provider}:${config.transcribe.model}`,
      ffmpeg: ffmpeg ?? 'missing',
      concurrency: config.jobs.concurrency,
    });
  });

  const shutdown = (signal: string) => {
    log.info('shutdown', { signal });
    server.close();
    deps.close();
    // In-memory jobs end with the process; remove their audio.
    void rm(config.jobs.tmpDir, { recursive: true, force: true }).finally(() => process.exit(0));
    setTimeout(() => process.exit(0), 5000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main().catch((err) => {
  log.error('startup.failed', errInfo(err));
  process.exit(1);
});
