import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';

/** SONG-07 on phones: AirPrint, or a PDF to share (expo-print). */
export async function printHtml(html: string) {
  await Print.printAsync({ html });
}

export async function shareHtmlAsPdf(html: string, name: string) {
  const { uri } = await Print.printToFileAsync({ html });
  const dest = new File(Paths.cache, `${name}.pdf`);
  if (dest.exists) dest.delete();
  new File(uri).move(dest);
  await Sharing.shareAsync(dest.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
}

export async function shareBytes(bytes: Uint8Array | string, name: string, mimeType: string) {
  const f = new File(Paths.cache, name);
  if (f.exists) f.delete();
  f.write(bytes);
  await Sharing.shareAsync(f.uri, { mimeType });
}
