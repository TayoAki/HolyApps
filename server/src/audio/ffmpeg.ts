import { spawn } from 'node:child_process';
import { parseSilences, type Silence } from './chunks.js';

export type FfmpegPaths = { ffmpeg: string; ffprobe: string };

export type ProbeResult = {
  formatName: string;
  durationSec: number;
  hasAudio: boolean;
  sizeBytes?: number;
};

export class FfmpegError extends Error {
  constructor(message: string, readonly stderrTail: string) {
    super(message);
    this.name = 'FfmpegError';
  }
}

type RunResult = { stdout: string; stderr: string };

function run(cmd: string, args: string[], opts: { timeoutMs: number; onStdoutLine?: (line: string) => void; keepStderr?: boolean }): Promise<RunResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    let lineBuf = '';
    const maxStderr = opts.keepStderr ? 20 * 1024 * 1024 : 64 * 1024;
    const timer = setTimeout(() => child.kill('SIGKILL'), opts.timeoutMs);
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (d: string) => {
      if (opts.onStdoutLine) {
        lineBuf += d;
        let nl: number;
        while ((nl = lineBuf.indexOf('\n')) >= 0) {
          opts.onStdoutLine(lineBuf.slice(0, nl));
          lineBuf = lineBuf.slice(nl + 1);
        }
      } else if (stdout.length < 4 * 1024 * 1024) {
        stdout += d;
      }
    });
    child.stderr.on('data', (d: string) => {
      stderr += d;
      if (stderr.length > maxStderr) stderr = stderr.slice(-maxStderr);
    });
    child.on('error', (err) => {
      clearTimeout(timer);
      reject(new FfmpegError(`${cmd} failed to start: ${err.message}`, ''));
    });
    child.on('close', (code, signal) => {
      clearTimeout(timer);
      if (code === 0) resolve({ stdout, stderr });
      else reject(new FfmpegError(`${cmd} exited with ${signal ?? code}`, stderr.slice(-2000)));
    });
  });
}

export async function checkFfmpeg(paths: FfmpegPaths): Promise<string | null> {
  try {
    const { stdout } = await run(paths.ffmpeg, ['-hide_banner', '-version'], { timeoutMs: 10_000 });
    await run(paths.ffprobe, ['-hide_banner', '-version'], { timeoutMs: 10_000 });
    return stdout.split('\n')[0] ?? 'ffmpeg';
  } catch {
    return null;
  }
}

export async function probe(paths: FfmpegPaths, file: string): Promise<ProbeResult> {
  const { stdout } = await run(
    paths.ffprobe,
    ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', file],
    { timeoutMs: 60_000 },
  );
  const data = JSON.parse(stdout) as {
    format?: { format_name?: string; duration?: string; size?: string };
    streams?: { codec_type?: string; duration?: string }[];
  };
  const streams = data.streams ?? [];
  const audio = streams.filter((s) => s.codec_type === 'audio');
  const duration = Number(data.format?.duration ?? audio[0]?.duration ?? NaN);
  return {
    formatName: data.format?.format_name ?? '',
    durationSec: Number.isFinite(duration) ? duration : 0,
    hasAudio: audio.length > 0,
    ...(data.format?.size ? { sizeBytes: Number(data.format.size) } : {}),
  };
}

export type NormalizeOptions = {
  input: string;
  output: string;
  /** Trim, in seconds from the start of the input. */
  startSec?: number;
  durationSec?: number;
  bitrateKbps: number;
  /** Total expected output seconds, for progress reporting. */
  expectedSec?: number;
  onProgress?: (fraction: number) => void;
  timeoutMs: number;
};

/**
 * One decode pass: mono, 16 kHz, constant-bitrate MP3, plus silence detection for choosing
 * chunk boundaries. Video and extra streams are dropped.
 */
export async function normalizeAudio(paths: FfmpegPaths, opts: NormalizeOptions): Promise<{ silences: Silence[] }> {
  const args = ['-nostdin', '-hide_banner', '-y'];
  if (opts.startSec && opts.startSec > 0) args.push('-ss', opts.startSec.toFixed(3));
  args.push('-i', opts.input);
  if (opts.durationSec && opts.durationSec > 0) args.push('-t', opts.durationSec.toFixed(3));
  args.push(
    '-map', '0:a:0', '-vn', '-sn', '-dn',
    '-ac', '1', '-ar', '16000',
    '-af', 'silencedetect=noise=-35dB:d=0.4',
    '-c:a', 'libmp3lame', '-b:a', `${opts.bitrateKbps}k`,
    '-progress', 'pipe:1', '-nostats', '-loglevel', 'info',
    opts.output,
  );
  const expectedUs = (opts.expectedSec ?? 0) * 1e6;
  const { stderr } = await run(paths.ffmpeg, args, {
    timeoutMs: opts.timeoutMs,
    keepStderr: true,
    onStdoutLine: (line) => {
      if (!opts.onProgress || expectedUs <= 0) return;
      const m = /^out_time_(?:us|ms)=(\d+)/.exec(line);
      if (m) opts.onProgress(Math.min(1, Number(m[1]) / expectedUs));
    },
  });
  return { silences: parseSilences(stderr) };
}

/** Copies a slice of the normalised MP3 without re-encoding (frame-accurate, about 36 ms). */
export async function cutChunk(paths: FfmpegPaths, input: string, output: string, startSec: number, endSec: number): Promise<void> {
  await run(
    paths.ffmpeg,
    [
      '-nostdin', '-hide_banner', '-loglevel', 'error', '-y',
      '-ss', startSec.toFixed(3), '-i', input, '-t', (endSec - startSec).toFixed(3),
      '-c', 'copy', '-map', '0:a:0', output,
    ],
    { timeoutMs: 120_000 },
  );
}

/** ffprobe format names for the upload types the app sends (m4a, mp3, wav, aac, mp4, webm, ogg). */
const ACCEPTED_FORMATS = ['mov,mp4,m4a,3gp,3g2,mj2', 'mp3', 'wav', 'aac', 'matroska,webm', 'ogg'];

export function isAcceptedFormat(formatName: string): boolean {
  return ACCEPTED_FORMATS.some((f) => formatName === f || f.split(',').includes(formatName));
}
