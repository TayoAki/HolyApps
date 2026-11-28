import { File, UploadType } from 'expo-file-system';

export type UploadSource = { uri: string; name: string; mimeType: string; blob?: Blob };

/**
 * Native upload with a background URL session (keeps going if the phone locks), multipart,
 * file part named "file". Web uses XMLHttpRequest (upload.web.ts).
 */
export async function uploadFile(
  url: string,
  source: UploadSource,
  fields: Record<string, string | undefined>,
  headers: Record<string, string>,
  onProgress?: (fraction: number) => void,
): Promise<{ status: number; body: string }> {
  const parameters = Object.fromEntries(Object.entries(fields).filter(([, v]) => v != null && v !== '')) as Record<string, string>;
  const file = new File(source.uri);
  try {
    const r = await file.upload(url, {
      httpMethod: 'POST',
      uploadType: UploadType.MULTIPART,
      fieldName: 'file',
      mimeType: source.mimeType,
      parameters,
      headers,
      sessionType: 'background',
      onProgress: onProgress ? (p) => p.totalBytes && onProgress(p.bytesSent / p.totalBytes) : undefined,
    });
    return { status: r.status, body: r.body };
  } catch (e) {
    return { status: 0, body: JSON.stringify({ error: { code: 'offline', message: (e as Error).message } }) };
  }
}
