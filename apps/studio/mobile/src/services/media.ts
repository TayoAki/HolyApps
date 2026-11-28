import { Directory, File, Paths } from 'expo-file-system';
import * as Haptics from 'expo-haptics';
import { Asset, requestPermissionsAsync } from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

/**
 * RES-02 Save and Share. On a phone the export is downloaded first (that file has the corner
 * mark on Free), then saved to Photos or handed to the share sheet. The web preview downloads
 * the file or uses the browser's share sheet.
 */

const ext = (kind: 'video' | 'image') => (kind === 'video' ? 'mp4' : 'jpg');
const mime = (kind: 'video' | 'image') => (kind === 'video' ? 'video/mp4' : 'image/jpeg');

async function download(url: string, name: string, kind: 'video' | 'image'): Promise<File> {
  const dir = new Directory(Paths.cache, 'exports');
  if (!dir.exists) dir.create({ intermediates: true });
  const file = new File(dir, `${name}.${ext(kind)}`);
  if (file.exists) file.delete();
  return File.downloadFileAsync(url, file);
}

async function webDownload(url: string, name: string, kind: 'video' | 'image') {
  const blob = await (await fetch(url)).blob();
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = `proofreel-${name}.${ext(kind)}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 10_000);
}

export type SaveResult = 'saved' | 'denied' | 'downloaded';

export async function saveToPhotos(url: string, name: string, kind: 'video' | 'image'): Promise<SaveResult> {
  if (Platform.OS === 'web') {
    await webDownload(url, name, kind);
    return 'downloaded';
  }
  const perm = await requestPermissionsAsync(true);
  if (!perm.granted) return 'denied';
  const file = await download(url, name, kind);
  await Asset.create(file.uri);
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  return 'saved';
}

export async function shareFile(url: string, name: string, kind: 'video' | 'image'): Promise<'shared' | 'downloaded'> {
  if (Platform.OS === 'web') {
    const nav = navigator as Navigator & { canShare?: (d: unknown) => boolean };
    try {
      const blob = await (await fetch(url)).blob();
      const f = new globalThis.File([blob], `proofreel-${name}.${ext(kind)}`, { type: mime(kind) });
      if (nav.share && nav.canShare?.({ files: [f] })) {
        await nav.share({ files: [f], title: 'Made with Proofreel' });
        return 'shared';
      }
    } catch {
      // fall back to a download
    }
    await webDownload(url, name, kind);
    return 'downloaded';
  }
  const file = await download(url, name, kind);
  await Sharing.shareAsync(file.uri, { mimeType: mime(kind), dialogTitle: 'Share your clip', UTI: kind === 'video' ? 'public.mpeg-4' : 'public.jpeg' });
  return 'shared';
}
