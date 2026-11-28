import type { UploadSource } from '@/src/api/upload';

/** Web preview: the picked file is kept in IndexedDB so "Hear the original" survives a reload. */
const DB = 'keyleaf-audio';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore('files');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const r = fn(db.transaction('files', mode).objectStore('files'));
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

const urls = new Map<string, string>();

export async function saveLocalAudio(songId: string, source: UploadSource): Promise<string | null> {
  try {
    const blob = source.blob ?? (await (await fetch(source.uri)).blob());
    await tx('readwrite', (s) => s.put({ blob, name: source.name, type: source.mimeType }, songId));
    return `idb:${songId}`;
  } catch {
    return null;
  }
}

async function load(ref: string): Promise<{ blob: Blob; name: string; type: string } | null> {
  if (!ref.startsWith('idb:')) return null;
  try {
    return ((await tx('readonly', (s) => s.get(ref.slice(4)))) as { blob: Blob; name: string; type: string } | undefined) ?? null;
  } catch {
    return null;
  }
}

export async function resolveAudio(ref: string | null): Promise<string | null> {
  if (!ref) return null;
  if (urls.has(ref)) return urls.get(ref)!;
  const rec = await load(ref);
  if (!rec) return null;
  const url = URL.createObjectURL(rec.blob);
  urls.set(ref, url);
  return url;
}

export async function audioSource(ref: string | null, name: string): Promise<UploadSource | null> {
  if (!ref) return null;
  const rec = await load(ref);
  return rec ? { uri: (await resolveAudio(ref))!, name: rec.name || name, mimeType: rec.type, blob: rec.blob } : null;
}

export async function deleteLocalAudio(ref: string | null) {
  if (!ref?.startsWith('idb:')) return;
  try {
    await tx('readwrite', (s) => s.delete(ref.slice(4)));
  } catch {
    /* gone */
  }
}
