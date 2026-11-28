import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import type { Config } from '../config.js';
import type { Locale } from '../contract.js';
import { HttpError } from '../errors.js';
import type { ModelClient } from '../llm/client.js';

const run = promisify(execFile);

export async function probeSeconds(path: string): Promise<number> {
  const { stdout } = await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', path], { timeout: 20_000 });
  const n = Number(stdout.trim());
  return Number.isFinite(n) ? n : 0;
}

/** Any recording (m4a from the phone, webm from a browser) → 16 kHz mono 32 kbps MP3. */
export async function toMp3(input: Buffer): Promise<{ mp3: Buffer; seconds: number }> {
  const dir = await mkdtemp(join(tmpdir(), 'offload-voice-'));
  try {
    const src = join(dir, 'in');
    const out = join(dir, 'out.mp3');
    await writeFile(src, input);
    let seconds = 0;
    try {
      seconds = await probeSeconds(src);
    } catch {
      throw new HttpError(400, 'unsupported_file', "That recording couldn't be read. Try again.");
    }
    try {
      await run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', src, '-ac', '1', '-ar', '16000', '-b:a', '32k', out], { timeout: 60_000 });
    } catch {
      throw new HttpError(400, 'unsupported_file', "That recording couldn't be read. Try again.");
    }
    const mp3 = await readFile(out);
    if (!seconds) seconds = await probeSeconds(out).catch(() => 0);
    return { mp3, seconds };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

const NOTHING = /^\s*(\[?(silence|no speech|inaudible|music|noise)\]?|\.+|…)?\s*$/i;

/**
 * ASK-03: transcription through OpenRouter with an audio-input model (Gemini Flash Lite,
 * Voxtral as fallback), the clip as an `input_audio` part, and the app language as the hint.
 */
export async function transcribe(model: ModelClient, config: Config, audio: Buffer, locale: Locale, userId: string): Promise<string> {
  const { mp3, seconds } = await toMp3(audio);
  if (seconds > config.uploads.maxVoiceSec + 2) throw new HttpError(413, 'too_large', `Keep it under ${Math.round(config.uploads.maxVoiceSec / 60)} minutes.`);
  if (seconds > 0 && seconds < 0.4) throw new HttpError(422, 'no_speech', "Didn't catch that. Try again or type it.");
  const lang = locale === 'zh-Hans' ? 'Simplified Chinese (or English)' : 'English (or another language if spoken)';
  const res = await model.chat({
    ctx: { purpose: 'voice', userId },
    models: [config.llm.models.voice, config.llm.models.voiceFallback],
    messages: [
      { role: 'system', content: `Transcribe exactly, no commentary. Expected language: ${lang}. If there is no speech, reply with an empty line.` },
      { role: 'user', content: [{ type: 'input_audio', input_audio: { data: mp3.toString('base64'), format: 'mp3' } }] as never },
    ],
    maxTokens: 1200,
    temperature: 0,
  });
  const text = (res.content ?? '').replace(/^["“]|["”]$/g, '').trim();
  // Models sometimes "hear" a timestamp or a dot in silence or noise; real speech has letters.
  if (!text || NOTHING.test(text) || !/\p{L}/u.test(text)) throw new HttpError(422, 'no_speech', "Didn't catch that. Try again or type it.");
  return text;
}
