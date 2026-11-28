import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import type { Aspect } from '../contract.js';

const run = promisify(execFile);

export type FfmpegPaths = { ffmpeg: string; ffprobe: string };

/** The corner mark for Free exports (RES-02), a 360x96 transparent PNG. */
export const MARK_PNG = fileURLToPath(new URL('../../assets/mark.png', import.meta.url));
export const AI_METADATA = 'AI-generated with Proofreel';

export const ASPECT_RATIO: Record<Aspect, number> = { '9:16': 9 / 16, '4:5': 4 / 5, '1:1': 1, '16:9': 16 / 9, '3:4': 3 / 4 };

/** Output size for a shape, with the short side at `short` px (even numbers for H.264). */
export function sizeFor(aspect: Aspect, short: number): { w: number; h: number } {
  const r = ASPECT_RATIO[aspect];
  const even = (n: number) => Math.round(n / 2) * 2;
  return r < 1 ? { w: even(short), h: even(short / r) } : { w: even(short * r), h: even(short) };
}

export class Ffmpeg {
  constructor(private readonly paths: FfmpegPaths) {}

  private async ff(args: string[], timeoutMs = 120_000) {
    await run(this.paths.ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { timeout: timeoutMs, maxBuffer: 8 * 1024 * 1024 });
  }

  async available(): Promise<boolean> {
    try {
      await run(this.paths.ffmpeg, ['-version'], { timeout: 5000 });
      return true;
    } catch {
      return false;
    }
  }

  async probe(path: string): Promise<{ w: number; h: number; durationMs: number | null; video: boolean }> {
    const { stdout } = await run(this.paths.ffprobe, ['-v', 'error', '-print_format', 'json', '-show_streams', '-show_format', path], { timeout: 20_000 });
    const j = JSON.parse(stdout) as { streams?: { codec_type?: string; width?: number; height?: number }[]; format?: { duration?: string; format_name?: string } };
    const v = j.streams?.find((s) => s.codec_type === 'video');
    const dur = j.format?.duration ? Math.round(Number(j.format.duration) * 1000) : null;
    const still = /image2|jpeg_pipe|png_pipe|webp_pipe|mjpeg/.test(j.format?.format_name ?? '');
    return { w: v?.width ?? 0, h: v?.height ?? 0, durationMs: still ? null : dur, video: !!v && !still };
  }

  /** Crop to a shape and scale; `variant` makes different-looking takes from one image (mock tiles). */
  async stillToAspect(input: string, output: string, aspect: Aspect, opts: { short?: number; variant?: number } = {}) {
    const { w, h } = sizeFor(aspect, opts.short ?? 720);
    const r = ASPECT_RATIO[aspect];
    const v = (opts.variant ?? 0) % 4;
    const zoom = [1, 1.18, 1.32, 1.12][v]!;
    const fx = [0.5, 0.35, 0.5, 0.65][v]!;
    const fy = [0.5, 0.4, 0.62, 0.3][v]!;
    const filters = [
      `crop='min(iw,ih*${r})':'min(ih,iw/${r})'`,
      `crop=iw/${zoom}:ih/${zoom}:(iw-iw/${zoom})*${fx}:(ih-ih/${zoom})*${fy}`,
      `scale=${w}:${h}`,
      // Never mirror: posters and signs would read backwards.
      v === 1 ? 'eq=saturation=0.9:gamma=1.05' : v === 3 ? 'eq=saturation=1.25:brightness=0.03' : v === 2 ? 'eq=contrast=1.08' : 'null',
    ];
    await this.ff(['-i', input, '-vf', filters.join(','), '-q:v', '3', '-frames:v', '1', output]);
    return { w, h };
  }

  /** Re-encode an image as a JPEG no larger than `maxSide` (uploads, images sent to models). */
  async toJpeg(input: string, output: string, maxSide = 2048) {
    await this.ff(['-i', input, '-vf', `scale='if(gt(iw,ih),min(${maxSide},iw),-2)':'if(gt(iw,ih),-2,min(${maxSide},ih))'`, '-q:v', '3', '-frames:v', '1', output]);
  }

  /** Fit a sample clip to a shape, length and height (mock renders). Loops short clips. */
  async clipToAspect(input: string, output: string, aspect: Aspect, durationS: number, short: number, audio: boolean) {
    const { w, h } = sizeFor(aspect, short);
    const r = ASPECT_RATIO[aspect];
    await this.ff([
      '-stream_loop', '-1', '-i', input, '-t', String(durationS),
      '-vf', `crop='min(iw,ih*${r})':'min(ih,iw/${r})',scale=${w}:${h},fps=24`,
      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '26', '-pix_fmt', 'yuv420p',
      ...(audio ? ['-c:a', 'aac', '-b:a', '96k'] : ['-an']),
      '-movflags', '+faststart', output,
    ], 180_000);
    return { w, h };
  }

  /** A slow push-in on a still (mock renders of a still that has no sample clip). */
  async kenBurns(input: string, output: string, aspect: Aspect, durationS: number, short: number) {
    const { w, h } = sizeFor(aspect, short);
    const r = ASPECT_RATIO[aspect];
    const frames = durationS * 24;
    await this.ff([
      '-loop', '1', '-i', input, '-t', String(durationS),
      '-vf', `crop='min(iw,ih*${r})':'min(ih,iw/${r})',scale=${w * 2}:${h * 2},zoompan=z='1+0.12*on/${frames}':d=1:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=${w}x${h}:fps=24`,
      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '26', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', output,
    ], 180_000);
    return { w, h };
  }

  /** Free exports: a small corner mark, plus AI-generated metadata on every export. */
  async exportVideo(input: string, output: string, opts: { watermark: boolean; w: number; h: number }) {
    const meta = ['-metadata', `comment=${AI_METADATA}`, '-metadata', 'description=AI-generated'];
    if (!opts.watermark) {
      await this.ff(['-i', input, '-c', 'copy', ...meta, '-movflags', '+faststart', output]);
      return;
    }
    const mw = Math.max(80, Math.round(opts.w * 0.26));
    const mh = Math.round((mw * 96) / 360);
    const mx = Math.round(opts.w * 0.03);
    await this.ff([
      '-i', input, '-i', MARK_PNG,
      '-filter_complex', `[1]scale=${mw}:${mh}[m];[0][m]overlay=x=W-w-${mx}:y=H-h-${mx}`,
      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p', '-c:a', 'copy', ...meta, '-movflags', '+faststart', output,
    ], 180_000);
  }

  async exportImage(input: string, output: string, opts: { watermark: boolean; w: number; h: number }) {
    if (!opts.watermark) {
      await this.ff(['-i', input, '-q:v', '2', '-metadata', `comment=${AI_METADATA}`, '-frames:v', '1', output]);
      return;
    }
    const mw = Math.max(80, Math.round(opts.w * 0.26));
    const mh = Math.round((mw * 96) / 360);
    const mx = Math.round(opts.w * 0.03);
    await this.ff(['-i', input, '-i', MARK_PNG, '-filter_complex', `[1]scale=${mw}:${mh}[m];[0][m]overlay=x=W-w-${mx}:y=H-h-${mx}`, '-q:v', '2', '-frames:v', '1', output]);
  }

  /** RES-03: a refunded clip stays as a low-res, marked reference. */
  async lowResReference(input: string, output: string) {
    await this.ff([
      '-i', input, '-i', MARK_PNG,
      '-filter_complex', `[0]scale=-2:360[v];[1]scale=180:48[m];[v][m]overlay=x=(W-w)/2:y=(H-h)/2`,
      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '32', '-pix_fmt', 'yuv420p', '-an', '-movflags', '+faststart', output,
    ], 120_000);
  }

  async posterFrame(input: string, output: string, atS = 0.4) {
    await this.ff(['-ss', String(atS), '-i', input, '-frames:v', '1', '-q:v', '3', output]);
  }

  /** The last frame of a clip, for extending it (RES-05). */
  async lastFrame(input: string, output: string) {
    await this.ff(['-sseof', '-0.1', '-i', input, '-frames:v', '1', '-q:v', '2', '-update', '1', output]);
  }

  /** Joins two clips of the same size (extend). */
  async concat(a: string, b: string, output: string, audio: boolean) {
    const filter = audio ? '[0:v][0:a][1:v][1:a]concat=n=2:v=1:a=1[v][a]' : '[0:v][1:v]concat=n=2:v=1:a=0[v]';
    await this.ff(['-i', a, '-i', b, '-filter_complex', filter, '-map', '[v]', ...(audio ? ['-map', '[a]'] : []), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', output], 180_000);
  }
}
