import { readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { HttpError } from '../errors.js';
import { newId } from '../lib/ids.js';
import type { AssetKind, AssetRow } from '../store/types.js';
import type { Ctx } from './ctx.js';

const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic', 'video/mp4': 'mp4', 'application/json': 'json' };
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

/** Every output is copied into our storage at once (OpenRouter URLs expire within 24 h). */
export class AssetService {
  constructor(private readonly ctx: Ctx) {}

  private key(userId: string, id: string, contentType: string) {
    return `${userId}/${id}.${EXT[contentType] ?? 'bin'}`;
  }

  url(id: string): string {
    return this.ctx.urls.media(id);
  }

  private base(userId: string, kind: AssetKind, contentType: string, extra: Partial<AssetRow>): AssetRow {
    const now = this.ctx.now();
    return {
      id: newId('ast', now),
      userId,
      kind,
      storageKey: null,
      contentType,
      w: null,
      h: null,
      durationMs: null,
      bytes: null,
      watermarked: false,
      ideaId: null,
      previewId: null,
      mode: null,
      prompt: null,
      chargedPreviews: 0,
      favorite: false,
      deletedAt: null,
      createdAt: now,
      meta: {},
      ...extra,
    };
  }

  async saveBytes(userId: string, kind: AssetKind, bytes: Buffer, contentType: string, extra: Partial<AssetRow> = {}): Promise<AssetRow> {
    const row = this.base(userId, kind, contentType, extra);
    row.storageKey = this.key(userId, row.id, contentType);
    await this.ctx.media.put(row.storageKey, bytes);
    row.bytes = bytes.length;
    await this.fillDims(row);
    await this.ctx.store.assets.insert(row);
    return row;
  }

  async saveFile(userId: string, kind: AssetKind, path: string, contentType: string, extra: Partial<AssetRow> = {}): Promise<AssetRow> {
    const row = this.base(userId, kind, contentType, extra);
    row.storageKey = this.key(userId, row.id, contentType);
    await this.ctx.media.putFile(row.storageKey, path);
    row.bytes = (await readFile(path)).length;
    await this.fillDims(row);
    await this.ctx.store.assets.insert(row);
    return row;
  }

  private async fillDims(row: AssetRow) {
    try {
      const p = await this.ctx.ffmpeg.probe(await this.ctx.media.localPath(row.storageKey!));
      row.w = p.w || null;
      row.h = p.h || null;
      row.durationMs = p.durationMs;
    } catch {
      /* dims stay unknown */
    }
  }

  async path(asset: AssetRow): Promise<string> {
    if (!asset.storageKey) throw new Error('asset has no file');
    return this.ctx.media.localPath(asset.storageKey);
  }

  /** A JPEG data URL of an image asset, at most `maxSide` px (first frames, references). */
  async dataUrl(asset: AssetRow, maxSide = 1280): Promise<string> {
    const out = join(this.ctx.tmpDir, `${newId('du')}.jpg`);
    try {
      await this.ctx.ffmpeg.toJpeg(await this.path(asset), out, maxSide);
      return `data:image/jpeg;base64,${(await readFile(out)).toString('base64')}`;
    } finally {
      await rm(out, { force: true });
    }
  }

  /* -------------------------------------------------------------- uploads */

  async createUpload(userId: string, contentType: string, bytes: number) {
    if (bytes > MAX_UPLOAD_BYTES * 3) throw new HttpError(413, 'bad_request', 'That photo is too large. Pick one under 30 MB.');
    const row = this.base(userId, 'upload', contentType, { meta: { pending: true, declaredBytes: bytes } });
    await this.ctx.store.assets.insert(row);
    return { assetId: row.id, putUrl: this.ctx.urls.upload(row.id) };
  }

  /** Receives the PUT body. Re-encodes to JPEG (no larger than 2048 px), which also drops EXIF and GPS. */
  async receiveUpload(assetId: string, body: Buffer): Promise<void> {
    const asset = await this.ctx.store.assets.get(assetId);
    if (!asset || asset.kind !== 'upload' || !asset.meta.pending) throw new HttpError(404, 'not_found', 'That upload link has expired.');
    if (body.length === 0) throw new HttpError(400, 'bad_request', 'The photo was empty.');
    if (body.length > MAX_UPLOAD_BYTES * 3) throw new HttpError(413, 'bad_request', 'That photo is too large.');
    const raw = join(this.ctx.tmpDir, `${assetId}.src`);
    const out = join(this.ctx.tmpDir, `${assetId}.jpg`);
    await writeFile(raw, body);
    try {
      await this.ctx.ffmpeg.toJpeg(raw, out, 2048);
    } catch {
      throw new HttpError(400, 'bad_request', "We couldn't read that photo. Try a JPEG or PNG.");
    } finally {
      await rm(raw, { force: true });
    }
    const key = this.key(asset.userId, asset.id, 'image/jpeg');
    await this.ctx.media.putFile(key, out);
    const p = await this.ctx.ffmpeg.probe(out);
    await rm(out, { force: true });
    await this.ctx.store.assets.update(asset.id, { storageKey: key, contentType: 'image/jpeg', w: p.w, h: p.h, bytes: body.length, meta: { uploaded: true } });
  }

  async completeUpload(userId: string, assetId: string) {
    const asset = await this.ctx.store.assets.get(assetId);
    if (!asset || asset.userId !== userId || asset.kind !== 'upload') throw new HttpError(404, 'not_found', 'That photo is gone. Add it again.');
    if (!asset.storageKey) throw new HttpError(409, 'conflict', 'The photo has not finished uploading.');
    return { assetId: asset.id, w: asset.w ?? 0, h: asset.h ?? 0, url: this.url(asset.id) };
  }
}
