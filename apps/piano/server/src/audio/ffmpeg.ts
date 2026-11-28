import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';

/** ffmpeg from `ffmpeg-static` (spec), falling back to the system binary. */
export function resolveFfmpeg(override?: string): string {
  if (override) return override;
  try {
    const p = createRequire(import.meta.url)('ffmpeg-static') as string | null;
    if (p) return p;
  } catch {
    /* not installed */
  }
  return 'ffmpeg';
}

export class FfmpegError extends Error {
  constructor(message: string, readonly stderrTail: string) {
    super(message);
    this.name = 'FfmpegError';
  }
}

function run(cmd: string, args: string[], timeoutMs: number, opts: { allowFail?: boolean; binary?: boolean } = {}): Promise<{ stdout: Buffer; stderr: string; code: number | null }> {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    const chunks: Buffer[] = [];
    let stderr = '';
    const timer = setTimeout(() => child.kill('SIGKILL'), timeoutMs);
    child.stdout.on('data', (d: Buffer) => chunks.push(d));
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', (d: string) => {
      stderr += d;
      if (stderr.length > 64 * 1024) stderr = stderr.slice(-64 * 1024);
    });
    child.on('error', (err) => {
      clearTimeout(timer);
      reject(new FfmpegError(`${cmd} failed to start: ${err.message}`, ''));
    });
    child.on('close', (code, signal) => {
      clearTimeout(timer);
      if (code === 0 || opts.allowFail) resolve({ stdout: Buffer.concat(chunks), stderr, code });
      else reject(new FfmpegError(`${cmd} exited with ${signal ?? code}`, stderr.slice(-2000)));
    });
  });
}

export async function checkFfmpeg(path: string): Promise<string | null> {
  try {
    const { stdout } = await run(path, ['-hide_banner', '-version'], 10_000);
    return stdout.toString('utf8').split('\n')[0] ?? 'ffmpeg';
  } catch {
    return null;
  }
}

export type ProbeResult = { format: string; durationSec: number; hasAudio: boolean };

/** Reads format, duration and whether there is an audio stream, from `ffmpeg -i` (no ffprobe needed). */
export async function probe(ffmpeg: string, file: string): Promise<ProbeResult> {
  const { stderr } = await run(ffmpeg, ['-hide_banner', '-i', file], 30_000, { allowFail: true });
  const fmt = /Input #0, ([^,]+(?:,[^,:]+)*?), from/.exec(stderr)?.[1] ?? '';
  const d = /Duration: (\d+):(\d+):(\d+(?:\.\d+)?)/.exec(stderr);
  const durationSec = d ? Number(d[1]) * 3600 + Number(d[2]) * 60 + Number(d[3]) : 0;
  return { format: fmt, durationSec, hasAudio: /Stream #\d+:\d+.*: Audio:/.test(stderr) };
}

/**
 * Decodes and trims to mono 22,050 Hz float samples for Basic Pitch, in one ffmpeg pass.
 * Loudness is left alone; Basic Pitch is robust to level.
 */
export async function decodeForTranscription(ffmpeg: string, file: string, startMs?: number | null, endMs?: number | null): Promise<Float32Array> {
  const args = ['-hide_banner', '-v', 'error'];
  if (startMs && startMs > 0) args.push('-ss', (startMs / 1000).toFixed(3));
  args.push('-i', file);
  if (endMs && endMs > (startMs ?? 0)) args.push('-t', ((endMs - (startMs ?? 0)) / 1000).toFixed(3));
  args.push('-vn', '-ac', '1', '-ar', '22050', '-f', 'f32le', 'pipe:1');
  const { stdout } = await run(ffmpeg, args, 5 * 60_000);
  const copy = new Uint8Array(stdout.byteLength - (stdout.byteLength % 4));
  copy.set(stdout.subarray(0, copy.byteLength));
  return new Float32Array(copy.buffer);
}

export function sha256(data: Float32Array | Buffer): string {
  return createHash('sha256').update(data instanceof Float32Array ? Buffer.from(data.buffer, data.byteOffset, data.byteLength) : data).digest('hex');
}

/** Root-mean-square level of the samples, to tell silence from music before running the model. */
export function rms(samples: Float32Array): number {
  let s = 0;
  for (let i = 0; i < samples.length; i++) s += samples[i]! * samples[i]!;
  return samples.length ? Math.sqrt(s / samples.length) : 0;
}
