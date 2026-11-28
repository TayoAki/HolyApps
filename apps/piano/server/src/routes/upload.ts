import { createWriteStream } from 'node:fs';
import { extname, join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { ReadableStream as WebReadableStream } from 'node:stream/web';
import Busboy from 'busboy';
import { HttpError } from '../errors.js';

export type ReceivedUpload = {
  filePath: string;
  filename?: string;
  mimeType?: string;
  bytes: number;
  fields: Record<string, string>;
};

const EXT_BY_MIME: Record<string, string> = {
  'audio/mp4': '.m4a', 'audio/x-m4a': '.m4a', 'audio/m4a': '.m4a', 'audio/aac': '.aac', 'audio/x-aac': '.aac',
  'audio/mpeg': '.mp3', 'audio/mp3': '.mp3', 'audio/wav': '.wav', 'audio/x-wav': '.wav', 'audio/wave': '.wav',
  'audio/webm': '.webm', 'video/webm': '.webm', 'audio/ogg': '.ogg', 'video/mp4': '.mp4', 'video/quicktime': '.mov',
  'audio/flac': '.flac', 'audio/x-flac': '.flac', 'audio/aiff': '.aiff', 'audio/x-aiff': '.aiff',
  'audio/midi': '.mid', 'audio/x-midi': '.mid', 'application/vnd.recordare.musicxml+xml': '.musicxml', 'application/vnd.recordare.musicxml': '.mxl',
};
const KNOWN_EXT = new Set(['.m4a', '.mp3', '.wav', '.aac', '.mp4', '.webm', '.ogg', '.oga', '.opus', '.mov', '.flac', '.aiff', '.aif', '.caf', '.mid', '.midi', '.musicxml', '.mxl', '.xml']);

function pickExtension(filename: string | undefined, mime: string | undefined): string {
  const ext = filename ? extname(filename).toLowerCase() : '';
  if (KNOWN_EXT.has(ext)) return ext;
  return (mime && EXT_BY_MIME[mime.toLowerCase()]) || '';
}

const tooLarge = (maxBytes: number) =>
  new HttpError(413, 'too_long', `This file is bigger than ${Math.round(maxBytes / 1024 / 1024)} MB. Trim it in Photos, or play it and use Listen.`);

/**
 * Streams a multipart upload to disk: the "file" part goes to `dir`, other parts are text
 * fields. The file is never buffered in memory, and the size limit stops oversized uploads.
 */
export { pickExtension };

export function receiveUpload(req: Request, dir: string, maxBytes: number): Promise<ReceivedUpload> {
  const contentType = req.headers.get('content-type') ?? '';
  if (!/^multipart\/form-data/i.test(contentType)) {
    return Promise.reject(new HttpError(400, 'bad_request', 'Send the song as multipart/form-data with a "file" part.'));
  }
  const declared = Number(req.headers.get('content-length') ?? NaN);
  if (Number.isFinite(declared) && declared > maxBytes + 1024 * 1024) return Promise.reject(tooLarge(maxBytes));
  if (!req.body) return Promise.reject(new HttpError(400, 'bad_request', 'The request has no body.'));

  return new Promise<ReceivedUpload>((resolve, reject) => {
    let settled = false;
    const fail = (err: unknown) => {
      if (settled) return;
      settled = true;
      source.unpipe(bb);
      source.resume();
      reject(err);
    };
    let bb: Busboy.Busboy;
    try {
      bb = Busboy({
        headers: { 'content-type': contentType },
        limits: { files: 1, fileSize: maxBytes, fields: 20, fieldSize: 256 * 1024, parts: 30 },
      });
    } catch {
      reject(new HttpError(400, 'bad_request', 'The multipart body could not be read.'));
      return;
    }
    const source = Readable.fromWeb(req.body as unknown as WebReadableStream<Uint8Array>);
    const fields: Record<string, string> = {};
    let write: Promise<void> | null = null;
    let info: { filePath: string; filename?: string; mimeType?: string } | null = null;
    let bytes = 0;

    bb.on('field', (name, value) => {
      if (name.length <= 40) fields[name] = value;
    });
    bb.on('file', (name, stream, meta) => {
      if (name !== 'file' || write) {
        stream.resume();
        return;
      }
      const filePath = join(dir, `upload${pickExtension(meta.filename, meta.mimeType)}`);
      info = { filePath, ...(meta.filename ? { filename: meta.filename } : {}), ...(meta.mimeType ? { mimeType: meta.mimeType } : {}) };
      stream.on('data', (chunk: Buffer) => {
        bytes += chunk.length;
      });
      stream.on('limit', () => fail(tooLarge(maxBytes)));
      write = pipeline(stream, createWriteStream(filePath));
      write.catch(fail);
    });
    bb.on('error', () => fail(new HttpError(400, 'bad_request', 'The upload was interrupted or malformed.')));
    bb.on('close', () => {
      void (async () => {
        try {
          await write;
        } catch (err) {
          fail(err);
          return;
        }
        if (settled) return;
        if (!info || bytes === 0) {
          fail(new HttpError(400, 'bad_request', 'Attach the song in a multipart part named "file".'));
          return;
        }
        settled = true;
        resolve({ ...info, bytes, fields });
      })();
    });
    source.on('error', () => fail(new HttpError(400, 'bad_request', 'The upload was interrupted.')));
    source.pipe(bb);
  });
}
