import { Directory, File, Paths } from 'expo-file-system';

import type { UploadSource } from '@/src/api/upload';

/**
 * The user's own copy of a song's audio stays on the phone (ACC-03 "Keep my recordings on this
 * phone"), for "Hear the original" (SONG-04) and "Arrange another part" (LIB-04).
 */
export async function saveLocalAudio(songId: string, source: UploadSource): Promise<string | null> {
  try {
    const dir = new Directory(Paths.document, 'audio');
    if (!dir.exists) dir.create({ intermediates: true });
    const ext = source.name.match(/\.[a-z0-9]{2,5}$/i)?.[0] ?? '.m4a';
    const dest = new File(dir, `${songId}${ext}`);
    if (dest.exists) dest.delete();
    new File(source.uri).copy(dest);
    return dest.uri;
  } catch {
    return null;
  }
}

export async function resolveAudio(ref: string | null): Promise<string | null> {
  if (!ref) return null;
  try {
    return new File(ref).exists ? ref : null;
  } catch {
    return null;
  }
}

export async function audioSource(ref: string | null, name: string): Promise<UploadSource | null> {
  const uri = await resolveAudio(ref);
  return uri ? { uri, name, mimeType: name.endsWith('.wav') ? 'audio/wav' : name.endsWith('.mp3') ? 'audio/mpeg' : 'audio/mp4' } : null;
}

export async function deleteLocalAudio(ref: string | null) {
  if (!ref) return;
  try {
    const f = new File(ref);
    if (f.exists) f.delete();
  } catch {
    /* already gone */
  }
}
