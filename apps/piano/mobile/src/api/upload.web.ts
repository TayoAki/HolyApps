import type { UploadSource } from './upload';

export type { UploadSource };

/** Web: multipart upload with XMLHttpRequest for progress events. */
export function uploadFile(
  url: string,
  source: UploadSource,
  fields: Record<string, string | undefined>,
  headers: Record<string, string>,
  onProgress?: (fraction: number) => void,
): Promise<{ status: number; body: string }> {
  return new Promise((resolve) => {
    const fd = new FormData();
    for (const [k, v] of Object.entries(fields)) if (v != null && v !== '') fd.append(k, v);
    const run = async () => {
      const blob = source.blob ?? (await (await fetch(source.uri)).blob());
      fd.append('file', blob, source.name);
      const xhr = new XMLHttpRequest();
      xhr.open('POST', url);
      for (const [k, v] of Object.entries(headers)) xhr.setRequestHeader(k, v);
      xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
      xhr.onload = () => resolve({ status: xhr.status, body: xhr.responseText });
      xhr.onerror = () => resolve({ status: 0, body: JSON.stringify({ error: { code: 'offline', message: 'Network error' } }) });
      xhr.send(fd);
    };
    run().catch((e: Error) => resolve({ status: 0, body: JSON.stringify({ error: { code: 'offline', message: e.message } }) }));
  });
}
