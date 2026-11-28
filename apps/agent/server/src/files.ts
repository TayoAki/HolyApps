import { randomBytes } from 'node:crypto';
import type { FileKind, FileRef, FileResponse } from './contract.js';
import { newId, type FileRow, type Store } from './db/store.js';
import { HttpError } from './errors.js';
import type { BlobStore } from './storage/blob.js';
import { MIME, type Rendered } from './render/index.js';
import { pdfText, rasterizePdf } from './render/raster.js';
import type { Logger } from './log.js';

const VIEW_TTL = 15 * 60;

export type Sniffed = { kind: FileKind; mime: string; ext: string };

const EXT_MIME: Record<string, Sniffed> = {
  pdf: { kind: 'pdf', mime: MIME.pdf, ext: 'pdf' },
  docx: { kind: 'docx', mime: MIME.docx, ext: 'docx' },
  xlsx: { kind: 'xlsx', mime: MIME.xlsx, ext: 'xlsx' },
  pptx: { kind: 'pptx', mime: MIME.pptx, ext: 'pptx' },
  csv: { kind: 'csv', mime: MIME.csv, ext: 'csv' },
  md: { kind: 'md', mime: MIME.md, ext: 'md' },
  markdown: { kind: 'md', mime: MIME.md, ext: 'md' },
  txt: { kind: 'txt', mime: MIME.txt, ext: 'txt' },
  jpg: { kind: 'image', mime: MIME.jpeg, ext: 'jpg' },
  jpeg: { kind: 'image', mime: MIME.jpeg, ext: 'jpg' },
  png: { kind: 'image', mime: MIME.png, ext: 'png' },
  heic: { kind: 'image', mime: 'image/heic', ext: 'heic' },
  heif: { kind: 'image', mime: 'image/heic', ext: 'heic' },
};

export function extOf(name: string): string {
  const m = /\.([a-z0-9]{1,8})$/i.exec(name.trim());
  return m ? m[1]!.toLowerCase() : '';
}

/**
 * What a file really is, from its bytes (and the extension for the zip-based Office formats).
 * Throws a 415-style HttpError with copy that says what to do (ASK-02).
 */
export function sniff(name: string, buf: Buffer): Sniffed {
  const ext = extOf(name);
  const head = buf.subarray(0, 16);
  const isZip = head[0] === 0x50 && head[1] === 0x4b && head[2] === 0x03 && head[3] === 0x04;
  if (head.subarray(0, 4).toString('latin1') === '%PDF') return EXT_MIME.pdf!;
  if (head[0] === 0x89 && head.subarray(1, 4).toString('latin1') === 'PNG') return EXT_MIME.png!;
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return EXT_MIME.jpg!;
  const ftyp = head.subarray(4, 12).toString('latin1');
  if (/^ftyp(heic|heix|mif1|msf1|hevc)/.test(ftyp)) return EXT_MIME.heic!;
  if (isZip) {
    if (ext === 'docx' || ext === 'xlsx' || ext === 'pptx') return EXT_MIME[ext]!;
    throw new HttpError(415, 'unsupported_file', `Can't read .${ext || 'zip'} files yet. Export to PDF and try again.`);
  }
  if (ext === 'csv' || ext === 'txt' || ext === 'md' || ext === 'markdown') {
    const sample = buf.subarray(0, 8192);
    if (sample.includes(0)) throw new HttpError(415, 'unsupported_file', "That file doesn't look like text. Export it as CSV or PDF and try again.");
    return EXT_MIME[ext]!;
  }
  throw new HttpError(415, 'unsupported_file', `Can't read .${ext || 'this kind of'} files yet. Export to PDF and try again.`);
}

export function safeName(name: string, fallback = 'file'): string {
  const cleaned = name
    .replace(/[\u0000-\u001f\u007f/\\:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
  return cleaned || fallback;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Expenses.xlsx" made in Nov 2026 → "Expenses-Nov-2026.xlsx" (OUT-06). */
export function shareName(name: string, createdAt: number): string {
  const ext = extOf(name);
  const base = ext ? name.slice(0, -(ext.length + 1)) : name;
  const d = new Date(createdAt);
  const stamp = `${MONTHS[d.getUTCMonth()]}-${d.getUTCFullYear()}`;
  const slug = base.replace(/\s+/g, '-').replace(/-+/g, '-');
  return `${slug.includes(stamp) ? slug : `${slug}-${stamp}`}${ext ? `.${ext}` : ''}`;
}

export class FileService {
  constructor(
    private readonly deps: { store: Store; blobs: BlobStore; log: Logger; publicBaseUrl: string },
  ) {}

  private dir(userId: string, fileId: string) {
    return `u/${userId}/${fileId}`;
  }

  async saveUpload(userId: string, name: string, buf: Buffer): Promise<FileRow> {
    const s = sniff(name, buf);
    const id = newId('fil');
    const fname = safeName(name, `upload.${s.ext}`);
    const dir = this.dir(userId, id);
    const key = `${dir}/original.${s.ext}`;
    await this.deps.blobs.put(key, buf, s.mime);
    let pages: number | null = s.kind === 'image' ? 1 : null;
    const previewKeys: string[] = [];
    if (s.kind === 'pdf') {
      try {
        const { pngs, pageCount } = await rasterizePdf(buf, { maxPages: 1, width: 480 });
        pages = pageCount;
        if (pngs[0]) {
          await this.deps.blobs.put(`${dir}/p1.png`, pngs[0], MIME.png);
          previewKeys.push(`${dir}/p1.png`);
        }
      } catch (err) {
        this.deps.log.warn('upload.pdf_preview_failed', { err: (err as Error).name });
        try {
          pages = (await pdfText(buf, 1)).pageCount;
        } catch {
          throw new HttpError(415, 'unsupported_file', "We couldn't open that PDF. It may be damaged or password-protected.");
        }
      }
    }
    const row: FileRow = {
      id,
      user_id: userId,
      task_id: null,
      run_id: null,
      run_version: null,
      origin: 'upload',
      kind: s.kind,
      name: fname,
      mime: s.mime,
      size: buf.length,
      pages,
      storage_key: key,
      pdf_key: null,
      preview_keys_json: JSON.stringify(previewKeys),
      data_key: null,
      text_key: null,
      link_token: null,
      link_created_at: null,
      supersedes_id: null,
      hidden: 0,
      created_at: Date.now(),
    };
    this.deps.store.insertFile(row);
    return row;
  }

  /** Copies a bundled sample (ACT-06 "Use a sample") into the user's uploads. */
  async copySample(userId: string, sample: { name: string; data: Buffer }): Promise<FileRow> {
    return this.saveUpload(userId, sample.name, sample.data);
  }

  async saveOutput(opts: { userId: string; taskId: string; runId: string; version: number; kind: FileKind; name: string; rendered: Rendered; supersedesId?: string | null; hidden?: boolean }): Promise<FileRow> {
    const { blobs, store } = this.deps;
    const id = newId('fil');
    const dir = this.dir(opts.userId, id);
    const ext = extOf(opts.name) || (opts.kind === 'image' ? 'png' : opts.kind);
    const key = `${dir}/file.${ext}`;
    await blobs.put(key, opts.rendered.buffer, opts.rendered.mime);
    let pdfKey: string | null = null;
    if (opts.rendered.pdf && opts.kind !== 'pdf') {
      pdfKey = `${dir}/twin.pdf`;
      await blobs.put(pdfKey, opts.rendered.pdf, MIME.pdf);
    }
    const previewKeys: string[] = [];
    for (const [i, png] of opts.rendered.previews.entries()) {
      const k = `${dir}/p${i + 1}.png`;
      await blobs.put(k, png, MIME.png);
      previewKeys.push(k);
    }
    let dataKey: string | null = null;
    if (opts.rendered.data) {
      dataKey = `${dir}/data.json`;
      await blobs.put(dataKey, Buffer.from(JSON.stringify(opts.rendered.data)), 'application/json');
    }
    let textKey: string | null = null;
    if (opts.rendered.text) {
      textKey = `${dir}/text.${opts.kind === 'xlsx' || opts.kind === 'csv' ? 'csv' : 'md'}`;
      await blobs.put(textKey, Buffer.from(opts.rendered.text, 'utf8'), opts.kind === 'xlsx' ? MIME.csv : MIME.md);
    }
    const row: FileRow = {
      id,
      user_id: opts.userId,
      task_id: opts.taskId,
      run_id: opts.runId,
      run_version: opts.version,
      origin: 'output',
      kind: opts.kind,
      name: safeName(opts.name),
      mime: opts.rendered.mime,
      size: opts.rendered.buffer.length,
      pages: opts.rendered.pageCount || null,
      storage_key: key,
      pdf_key: pdfKey,
      preview_keys_json: JSON.stringify(previewKeys),
      data_key: dataKey,
      text_key: textKey,
      link_token: null,
      link_created_at: null,
      supersedes_id: opts.supersedesId ?? null,
      hidden: opts.hidden ? 1 : 0,
      created_at: Date.now(),
    };
    store.insertFile(row);
    return row;
  }

  /** Replaces a file's rendering in place (OUT-04 "Change theme"). */
  async replaceRendering(file: FileRow, rendered: Rendered): Promise<void> {
    const { blobs, store } = this.deps;
    const dir = this.dir(file.user_id, file.id);
    await blobs.put(file.storage_key, rendered.buffer, rendered.mime);
    if (rendered.pdf && file.pdf_key) await blobs.put(file.pdf_key, rendered.pdf, MIME.pdf);
    const previewKeys: string[] = [];
    for (const [i, png] of rendered.previews.entries()) {
      const k = `${dir}/p${i + 1}.png`;
      await blobs.put(k, png, MIME.png);
      previewKeys.push(k);
    }
    if (file.data_key && rendered.data) await blobs.put(file.data_key, Buffer.from(JSON.stringify(rendered.data)), 'application/json');
    store.updateFile(file.id, { size: rendered.buffer.length, preview_keys_json: JSON.stringify(previewKeys), pages: rendered.pageCount || null });
  }

  previewUrl(f: FileRow): string | null {
    const keys = JSON.parse(f.preview_keys_json) as string[];
    if (keys[0]) return this.deps.blobs.signedUrl(keys[0], { ttlSec: VIEW_TTL, mime: MIME.png });
    if (f.kind === 'image' && f.mime !== 'image/heic') return this.deps.blobs.signedUrl(f.storage_key, { ttlSec: VIEW_TTL, mime: f.mime });
    return null;
  }

  ref(f: FileRow, taskTitle: string | null = null): FileRef {
    return {
      id: f.id,
      name: f.name,
      mime: f.mime,
      kind: f.kind as FileKind,
      size: f.size,
      pages: f.pages,
      origin: f.origin === 'output' ? 'output' : 'upload',
      taskId: f.task_id,
      taskTitle,
      runVersion: f.run_version,
      createdAt: new Date(f.created_at).toISOString(),
      previewUrl: this.previewUrl(f),
      linkActive: !!f.link_token,
    };
  }

  async readData<T>(f: FileRow): Promise<T | null> {
    if (!f.data_key) return null;
    try {
      return JSON.parse((await this.deps.blobs.get(f.data_key)).toString('utf8')) as T;
    } catch {
      return null;
    }
  }

  async readText(f: FileRow): Promise<string | null> {
    if (!f.text_key) return null;
    try {
      return (await this.deps.blobs.get(f.text_key)).toString('utf8');
    } catch {
      return null;
    }
  }

  async view(f: FileRow, taskTitle: string | null, versions: FileRow[]): Promise<FileResponse> {
    const { blobs } = this.deps;
    const name = shareName(f.name, f.created_at);
    const keys = JSON.parse(f.preview_keys_json) as string[];
    const pages = keys.length ? keys.map((k) => blobs.signedUrl(k, { ttlSec: VIEW_TTL, mime: MIME.png })) : f.kind === 'image' && f.mime !== 'image/heic' ? [blobs.signedUrl(f.storage_key, { ttlSec: VIEW_TTL, mime: f.mime })] : [];
    const data = await this.readData<Record<string, unknown>>(f);
    const isDoc = f.kind === 'pdf' || f.kind === 'docx' || f.kind === 'md';
    let doc = isDoc ? (data as FileResponse['doc']) : null;
    if (doc && f.task_id) {
      // Chart images inside the document, by chartId.
      const charts = this.deps.store.filesForTask(f.task_id).filter((x) => x.kind === 'image' && x.origin === 'output');
      const chartUrls: Record<string, string> = {};
      for (const c of charts) chartUrls[c.name.replace(/\.png$/, '')] = blobs.signedUrl(c.storage_key, { ttlSec: VIEW_TTL, mime: MIME.png });
      doc = { ...doc, chartUrls };
    }
    const pdfKey = f.kind === 'pdf' ? f.storage_key : f.pdf_key;
    return {
      file: this.ref(f, taskTitle),
      url: blobs.signedUrl(f.storage_key, { ttlSec: VIEW_TTL, mime: f.mime, filename: name, download: true }),
      pages,
      pdfUrl: pdfKey ? blobs.signedUrl(pdfKey, { ttlSec: VIEW_TTL, mime: MIME.pdf, filename: name.replace(/\.[a-z]+$/i, '.pdf') }) : null,
      csvUrl: f.kind === 'xlsx' && f.text_key ? blobs.signedUrl(f.text_key, { ttlSec: VIEW_TTL, mime: MIME.csv, filename: name.replace(/\.xlsx$/i, '.csv'), download: true }) : f.kind === 'csv' ? blobs.signedUrl(f.storage_key, { ttlSec: VIEW_TTL, mime: MIME.csv, filename: name, download: true }) : null,
      doc,
      table: f.kind === 'xlsx' || f.kind === 'csv' ? (data as FileResponse['table']) : null,
      deck: f.kind === 'pptx' ? (data as FileResponse['deck']) : null,
      markdown: isDoc ? await this.readText(f) : null,
      versions: versions.map((v) => ({ id: v.id, runVersion: v.run_version ?? 1, createdAt: new Date(v.created_at).toISOString() })),
    };
  }

  createLink(f: FileRow): string {
    const token = f.link_token ?? randomBytes(18).toString('base64url');
    if (!f.link_token) this.deps.store.updateFile(f.id, { link_token: token, link_created_at: Date.now() });
    return `${this.deps.publicBaseUrl}/s/${token}`;
  }

  revokeLink(f: FileRow) {
    this.deps.store.updateFile(f.id, { link_token: null, link_created_at: null });
  }

  async delete(f: FileRow) {
    await this.deps.blobs.deletePrefix(this.dir(f.user_id, f.id));
    this.deps.store.deleteFile(f.id);
  }

  async read(f: FileRow): Promise<Buffer> {
    return this.deps.blobs.get(f.storage_key);
  }
}
