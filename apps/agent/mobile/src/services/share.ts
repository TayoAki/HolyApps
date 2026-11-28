import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

/**
 * OUT-06: share the real file. Native downloads it to the cache (opening a downloaded file
 * works offline) and opens the system share sheet, which also has Save to Files. Web uses the
 * Web Share API with the file when the browser has it, and a download otherwise.
 */
const cacheDir = () => {
  const d = new Directory(Paths.cache, 'offload-files');
  if (!d.exists) d.create({ intermediates: true });
  return d;
};

export async function downloadToCache(url: string, filename: string): Promise<string> {
  const target = new File(cacheDir(), filename);
  if (target.exists) return target.uri;
  const f = await File.downloadFileAsync(url, target);
  return f.uri;
}

export async function shareFile(url: string, filename: string, mime: string): Promise<'shared' | 'downloaded'> {
  if (Platform.OS === 'web') {
    const nav = globalThis.navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    try {
      const blob = await (await fetch(url)).blob();
      const file = new globalThis.File([blob], filename, { type: mime });
      if (nav?.canShare?.({ files: [file] })) {
        await nav.share({ files: [file], title: filename });
        return 'shared';
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      return 'downloaded';
    } catch {
      window.open(url, '_blank');
      return 'downloaded';
    }
  }
  const uri = await downloadToCache(url, filename);
  await Sharing.shareAsync(uri, { mimeType: mime, dialogTitle: filename, UTI: utiFor(filename) });
  return 'shared';
}

function utiFor(name: string): string | undefined {
  const ext = /\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase();
  return ext === 'pdf' ? 'com.adobe.pdf' : ext === 'xlsx' ? 'org.openxmlformats.spreadsheetml.sheet' : ext === 'docx' ? 'org.openxmlformats.wordprocessingml.document' : ext === 'pptx' ? 'org.openxmlformats.presentationml.presentation' : ext === 'csv' ? 'public.comma-separated-values-text' : undefined;
}

/** Opens the real file in the system viewer (QuickLook through the browser sheet on iOS). */
export async function openExternally(url: string) {
  if (Platform.OS === 'web') {
    window.open(url, '_blank');
    return;
  }
  await WebBrowser.openBrowserAsync(url).catch(() => {});
}

export async function openUrl(url: string) {
  if (Platform.OS === 'web') window.open(url, '_blank', 'noopener');
  else await WebBrowser.openBrowserAsync(url).catch(() => {});
}
