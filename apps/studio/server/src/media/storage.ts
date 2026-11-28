import { createReadStream } from 'node:fs';
import { copyFile, mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join, normalize, sep } from 'node:path';
import type { Readable } from 'node:stream';
import { hmacB64u, safeEqual } from '../lib/sign.js';

/**
 * Where media bytes live. `LocalDiskMedia` writes under DATA_DIR/media and the server serves
 * it at /media/:assetId with signed, expiring URLs. An S3-compatible adapter (a Railway bucket)
 * implements the same interface: put/get map to PutObject/GetObject, `localPath` downloads to a
 * temp file for ffmpeg, and MediaUrls would return presigned GET and PUT URLs instead.
 */
export interface MediaStore {
  put(key: string, data: Buffer): Promise<void>;
  putFile(key: string, path: string): Promise<void>;
  read(key: string): Promise<Buffer>;
  stream(key: string): Promise<{ stream: Readable; bytes: number }>;
  /** A path ffmpeg can read. */
  localPath(key: string): Promise<string>;
  delete(key: string): Promise<void>;
}

export class LocalDiskMedia implements MediaStore {
  constructor(private readonly root: string) {}

  private path(key: string): string {
    const p = normalize(join(this.root, key));
    if (!p.startsWith(normalize(this.root) + sep)) throw new Error('Invalid media key');
    return p;
  }

  async put(key: string, data: Buffer) {
    const p = this.path(key);
    await mkdir(dirname(p), { recursive: true });
    await writeFile(p, data);
  }

  async putFile(key: string, src: string) {
    const p = this.path(key);
    await mkdir(dirname(p), { recursive: true });
    await copyFile(src, p);
  }

  read(key: string) {
    return readFile(this.path(key));
  }

  async stream(key: string) {
    const p = this.path(key);
    const s = await stat(p);
    return { stream: createReadStream(p), bytes: s.size };
  }

  async localPath(key: string) {
    return this.path(key);
  }

  async delete(key: string) {
    await rm(this.path(key), { force: true });
  }
}

/**
 * Signed URLs for media and uploads. Images and videos are loaded by <Image>/<Video>, which
 * can't send our bearer token, so the URL itself carries a short-lived signature. Expiry is
 * rounded up to the hour so the same asset keeps the same URL for a while (client caching).
 */
export class MediaUrls {
  constructor(
    private readonly secret: string,
    private readonly baseUrl: string,
    private readonly ttlMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  private sign(purpose: string, id: string, e: number) {
    return hmacB64u(this.secret, `${purpose}:${id}:${e}`).slice(0, 32);
  }

  private exp(ttl: number) {
    return Math.ceil((this.now() + ttl) / 3600_000) * 3600;
  }

  media(assetId: string): string {
    const e = this.exp(this.ttlMs);
    return `${this.baseUrl}/media/${assetId}?e=${e}&s=${this.sign('get', assetId, e)}`;
  }

  upload(assetId: string): string {
    const e = Math.ceil((this.now() + 15 * 60_000) / 1000);
    return `${this.baseUrl}/v1/uploads/${assetId}/data?e=${e}&s=${this.sign('put', assetId, e)}`;
  }

  verify(purpose: 'get' | 'put', assetId: string, e: string | undefined, s: string | undefined): boolean {
    if (!e || !s || !/^\d{1,12}$/.test(e)) return false;
    if (Number(e) * 1000 < this.now()) return false;
    return safeEqual(s, this.sign(purpose, assetId, Number(e)));
  }
}
