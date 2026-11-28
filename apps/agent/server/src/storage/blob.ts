import { createHmac, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join, normalize, sep } from 'node:path';

/**
 * File storage behind a small interface. LocalDiskBlobStore keeps files under DATA_DIR/blobs
 * and the API serves them at /blob/<key>?exp=&sig= (HMAC-signed, expiring).
 *
 * S3: implement BlobStore with @aws-sdk/client-s3 (PutObject / GetObject / DeleteObject) and
 * return presigned GET URLs from `signedUrl` (@aws-sdk/s3-request-presigner). Callers never
 * build URLs themselves, so nothing else changes.
 */
export interface BlobStore {
  put(key: string, data: Buffer | Uint8Array, mime: string): Promise<void>;
  get(key: string): Promise<Buffer>;
  exists(key: string): Promise<boolean>;
  delete(key: string): Promise<void>;
  deletePrefix(prefix: string): Promise<void>;
  /** A URL anyone can GET until it expires. `download` sets Content-Disposition: attachment. */
  signedUrl(key: string, opts: { ttlSec: number; mime: string; filename?: string; download?: boolean }): string;
}

const KEY_RE = /^[a-zA-Z0-9][a-zA-Z0-9._\-/]{0,300}$/;

export function assertKey(key: string) {
  if (!KEY_RE.test(key) || key.includes('..') || key.includes('//')) throw new Error('invalid blob key');
}

export class UrlSigner {
  constructor(private readonly secret: string) {
    if (!secret) throw new Error('SIGNING_SECRET is required');
  }

  sign(payload: string): string {
    return createHmac('sha256', this.secret).update(payload).digest('base64url');
  }

  verify(payload: string, sig: string): boolean {
    const expected = Buffer.from(this.sign(payload));
    const got = Buffer.from(sig);
    return expected.length === got.length && timingSafeEqual(expected, got);
  }
}

/** Query string for a signed blob URL; the signature covers key, expiry, type, name and mode. */
export function blobQuery(signer: UrlSigner, key: string, exp: number, mime: string, filename: string, download: boolean): string {
  const payload = [key, exp, mime, filename, download ? '1' : '0'].join('\n');
  const q = new URLSearchParams({ exp: String(exp), t: mime, n: filename, d: download ? '1' : '0', sig: signer.sign(payload) });
  return q.toString();
}

export function verifyBlobQuery(signer: UrlSigner, key: string, q: URLSearchParams, now = Date.now()): { ok: true; mime: string; filename: string; download: boolean } | { ok: false; reason: 'expired' | 'bad_signature' } {
  const exp = Number(q.get('exp'));
  const mime = q.get('t') ?? 'application/octet-stream';
  const filename = q.get('n') ?? '';
  const download = q.get('d') === '1';
  const sig = q.get('sig') ?? '';
  const payload = [key, exp, mime, filename, download ? '1' : '0'].join('\n');
  if (!signer.verify(payload, sig)) return { ok: false, reason: 'bad_signature' };
  if (!Number.isFinite(exp) || exp * 1000 < now) return { ok: false, reason: 'expired' };
  return { ok: true, mime, filename, download };
}

export class LocalDiskBlobStore implements BlobStore {
  constructor(
    private readonly root: string,
    private readonly publicBaseUrl: string,
    private readonly signer: UrlSigner,
    private readonly now: () => number = Date.now,
  ) {}

  private path(key: string): string {
    assertKey(key);
    const p = normalize(join(this.root, key));
    if (!p.startsWith(normalize(this.root) + sep)) throw new Error('invalid blob key');
    return p;
  }

  async put(key: string, data: Buffer | Uint8Array, _mime: string) {
    const p = this.path(key);
    await mkdir(dirname(p), { recursive: true });
    await writeFile(p, data);
  }

  async get(key: string) {
    return readFile(this.path(key));
  }

  async exists(key: string) {
    try {
      await stat(this.path(key));
      return true;
    } catch {
      return false;
    }
  }

  async delete(key: string) {
    await rm(this.path(key), { force: true });
  }

  async deletePrefix(prefix: string) {
    await rm(this.path(prefix.replace(/\/$/, '')), { recursive: true, force: true });
  }

  signedUrl(key: string, opts: { ttlSec: number; mime: string; filename?: string; download?: boolean }) {
    assertKey(key);
    const exp = Math.floor(this.now() / 1000) + opts.ttlSec;
    return `${this.publicBaseUrl}/blob/${key}?${blobQuery(this.signer, key, exp, opts.mime, opts.filename ?? '', !!opts.download)}`;
  }
}
