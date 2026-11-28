import { spawn } from 'node:child_process';

export const PCM_RATE = 16_000;
const BYTES_PER_SEC = PCM_RATE * 2;

/** Decodes any audio file ffmpeg can read to 16 kHz mono signed 16-bit PCM. */
export function decodeToPcm(ffmpeg: string, filePath: string, maxSec: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const args = ['-hide_banner', '-loglevel', 'error', '-nostdin', '-i', filePath, '-t', String(maxSec), '-ac', '1', '-ar', String(PCM_RATE), '-f', 's16le', 'pipe:1'];
    const p = spawn(ffmpeg, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    const chunks: Buffer[] = [];
    let err = '';
    p.stdout.on('data', (c: Buffer) => chunks.push(c));
    p.stderr.on('data', (c: Buffer) => {
      err += c.toString().slice(0, 500);
    });
    p.on('error', reject);
    p.on('close', (code) => {
      if (code === 0) resolve(Buffer.concat(chunks));
      else reject(new Error(`ffmpeg exited ${code}: ${err.trim()}`));
    });
  });
}

export const pcmSeconds = (pcm: Buffer, rate = PCM_RATE) => pcm.length / (rate * 2);

/** Joins two chunks of a learner turn with a short gap so the model hears the pause. */
export function joinPcm(a: Buffer, b: Buffer, gapSec = 0.4): Buffer {
  return Buffer.concat([a, Buffer.alloc(Math.round(gapSec * BYTES_PER_SEC) & ~1), b]);
}

/** Seconds of signal above a quiet threshold: a rough "did they say anything" check. */
export function voicedSeconds(pcm: Buffer, rate = PCM_RATE, threshold = 900): number {
  const frame = Math.round(rate * 0.02);
  let voiced = 0;
  for (let off = 0; off + frame * 2 <= pcm.length; off += frame * 2) {
    let sum = 0;
    for (let i = 0; i < frame; i++) {
      const s = pcm.readInt16LE(off + i * 2);
      sum += s * s;
    }
    if (Math.sqrt(sum / frame) > threshold) voiced++;
  }
  return (voiced * frame) / rate;
}

export function wavHeader(dataBytes: number, rate: number, channels = 1, bits = 16): Buffer {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0);
  h.writeUInt32LE(36 + dataBytes, 4);
  h.write('WAVE', 8);
  h.write('fmt ', 12);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(channels, 22);
  h.writeUInt32LE(rate, 24);
  h.writeUInt32LE((rate * channels * bits) / 8, 28);
  h.writeUInt16LE((channels * bits) / 8, 32);
  h.writeUInt16LE(bits, 34);
  h.write('data', 36);
  h.writeUInt32LE(dataBytes, 40);
  return h;
}

export const pcmToWav = (pcm: Buffer, rate = PCM_RATE) => Buffer.concat([wavHeader(pcm.length, rate), pcm]);
