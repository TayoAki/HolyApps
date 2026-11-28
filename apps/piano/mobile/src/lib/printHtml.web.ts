import { downloadBlob } from './download';

/** Web: print the composed pages from a hidden iframe ("Save as PDF" is in the same dialog). */
export async function printHtml(html: string) {
  const frame = document.createElement('iframe');
  frame.style.position = 'fixed';
  frame.style.right = '0';
  frame.style.bottom = '0';
  frame.style.width = '0';
  frame.style.height = '0';
  frame.style.border = '0';
  frame.setAttribute('data-testid', 'print-frame');
  document.body.appendChild(frame);
  frame.srcdoc = html;
  await new Promise((r) => (frame.onload = r));
  frame.contentWindow?.focus();
  frame.contentWindow?.print();
  setTimeout(() => frame.remove(), 60_000);
}

export async function shareHtmlAsPdf(html: string, _name: string) {
  await printHtml(html);
}

export async function shareBytes(bytes: Uint8Array | string, name: string, mimeType: string) {
  const part: BlobPart = typeof bytes === 'string' ? bytes : (bytes.slice().buffer as ArrayBuffer);
  downloadBlob(new Blob([part], { type: mimeType }), name);
}
