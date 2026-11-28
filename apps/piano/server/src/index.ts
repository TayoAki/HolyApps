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
  await rm(config.storage.tmpDir, { recursive: true, force: true });
  await mkdir(config.storage.tmpDir, { recursive: true });
  await mkdir(config.storage.blobDir, { recursive: true });

  const deps = buildDeps(config, log);
  const ffmpeg = await checkFfmpeg(deps.ffmpeg);
  if (!ffmpeg) log.error('startup.ffmpeg_missing', { path: deps.ffmpeg });
  if (config.auth.devSecret) log.warn('startup.dev_auth_secret', { note: 'Set AUTH_SECRET in production' });
  if (!config.access.revenueCatSecretKey) log.warn('startup.dev_access', { note: 'REVENUECAT_SECRET_KEY unset: purchases and sandbox Plus are trusted from the app' });
  if (!config.keys[config.llm.provider]) log.warn('startup.llm_key_missing', { provider: config.llm.provider, note: 'coach tips and titles use rule-based fallbacks' });

  const backend = config.audio.enabled ? await deps.transcriber.init() : null;
  deps.songs.setBackendSpeed(backend);
  if (config.audio.enabled && !backend) log.error('startup.basic_pitch_unavailable', { note: 'audio arranging is off; MIDI, MusicXML and classics still work' });
  await deps.songs.recover().catch((err) => log.error('startup.recover_failed', errInfo(err)));

  // ACC-03: uploaded audio is deleted 24 hours after a song is ready.
  const sweeper = setInterval(() => void deps.songs.sweepAudio().catch((err) => log.error('audio.sweep_failed', errInfo(err))), 10 * 60_000);
  sweeper.unref();
  void deps.songs.sweepAudio().catch(() => undefined);

  const app = createApp(deps);
  const server = serve({ fetch: app.fetch, port: config.port, hostname: config.host }, (info) => {
    log.info('startup.listening', {
      port: info.port,
      version: config.version,
      llm: `${config.llm.provider}:${config.llm.model}`,
      basicPitch: backend ?? 'off',
      ffmpeg: ffmpeg ?? 'missing',
      concurrency: config.jobs.concurrency,
    });
  });

  const shutdown = (signal: string) => {
    log.info('shutdown', { signal });
    clearInterval(sweeper);
    server.close();
    deps.close();
    void rm(config.storage.tmpDir, { recursive: true, force: true }).finally(() => process.exit(0));
    setTimeout(() => process.exit(0), 5000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main().catch((err) => {
  log.error('startup.failed', errInfo(err));
  process.exit(1);
});
