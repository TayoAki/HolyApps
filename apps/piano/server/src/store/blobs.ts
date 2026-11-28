import { copyFile, mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve, sep } from 'node:path';

/**
 * File storage behind one interface. DiskBlobStore writes under DATA_DIR/blobs (a Railway
 * volume in production) and the API streams files to their owners. An S3BlobStore would
 * implement the same five methods with PutObject / GetObject / DeleteObject(s), and `get`
 * could become a presigned URL redirect.
 */
export interface BlobStore {
  put(key: string, data: Buffer | Uint8Array | string): Promise<void>;
  /** Moves (or copies) a local file into the store. */
  putFile(key: string, path: string): Promise<void>;
  get(key: string): Promise<Buffer | null>;
  /** Local path for tools like ffmpeg; S3 would download to a temp file. */
  localPath(key: string): Promise<string | null>;
  delete(key: string): Promise<void>;
  deletePrefix(prefix: string): Promise<void>;
}

export class DiskBlobStore implements BlobStore {
  constructor(private readonly root: string) {}

  private path(key: string): string {
    if (!/^[\w./-]+$/.test(key) || key.includes('..')) throw new Error(`Bad blob key: ${key}`);
    const p = resolve(this.root, key);
    if (!p.startsWith(resolve(this.root) + sep)) throw new Error(`Bad blob key: ${key}`);
    return p;
  }

  async put(key: string, data: Buffer | Uint8Array | string) {
    const p = this.path(key);
    await mkdir(dirname(p), { recursive: true });
    await writeFile(p, data);
  }

  async putFile(key: string, path: string) {
    const p = this.path(key);
    await mkdir(dirname(p), { recursive: true });
    try {
      await rename(path, p);
    } catch {
      await copyFile(path, p);
      await rm(path, { force: true });
    }
  }

  async get(key: string) {
    try {
      return await readFile(this.path(key));
    } catch {
      return null;
    }
  }

  async localPath(key: string) {
    try {
      const p = this.path(key);
      await stat(p);
      return p;
    } catch {
      return null;
    }
  }

  async delete(key: string) {
    await rm(this.path(key), { force: true });
  }

  async deletePrefix(prefix: string) {
    const clean = prefix.replace(/\/+$/, '');
    await rm(join(this.root, this.path(clean).slice(resolve(this.root).length + 1)), { recursive: true, force: true });
  }
}
