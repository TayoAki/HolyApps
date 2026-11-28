import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);

type PdfJs = typeof import('pdfjs-dist/legacy/build/pdf.mjs');
let pdfjsPromise: Promise<PdfJs> | null = null;

function pdfjs(): Promise<PdfJs> {
  pdfjsPromise ??= import('pdfjs-dist/legacy/build/pdf.mjs');
  return pdfjsPromise;
}

const pkgDir = dirname(require.resolve('pdfjs-dist/package.json'));
const standardFontDataUrl = pathToFileURL(join(pkgDir, 'standard_fonts') + '/').href;
const cMapUrl = pathToFileURL(join(pkgDir, 'cmaps') + '/').href;

async function open(data: Buffer | Uint8Array) {
  const lib = await pdfjs();
  const task = lib.getDocument({ data: new Uint8Array(data), disableFontFace: true, useSystemFonts: false, standardFontDataUrl, cMapUrl, cMapPacked: true, verbosity: 0 });
  const doc = await task.promise;
  return { doc, close: () => task.destroy() };
}

/**
 * PNG previews of PDF pages (pdfjs + @napi-rs/canvas): page 1 for the result card (OUT-01),
 * every page for the viewer (OUT-02), every slide of a deck's PDF twin (OUT-04).
 */
export async function rasterizePdf(data: Buffer, opts: { maxPages?: number; width?: number } = {}): Promise<{ pngs: Buffer[]; pageCount: number }> {
  const { createCanvas } = require('@napi-rs/canvas') as typeof import('@napi-rs/canvas');
  const { doc, close } = await open(data);
  try {
    const count = doc.numPages;
    const n = Math.min(count, opts.maxPages ?? 30);
    const pngs: Buffer[] = [];
    for (let p = 1; p <= n; p++) {
      const page = await doc.getPage(p);
      const base = page.getViewport({ scale: 1 });
      const scale = (opts.width ?? 900) / base.width;
      const vp = page.getViewport({ scale });
      const canvas = createCanvas(Math.ceil(vp.width), Math.ceil(vp.height));
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvas: canvas as never, canvasContext: ctx as never, viewport: vp }).promise;
      pngs.push(Buffer.from(canvas.toBuffer('image/png')));
      page.cleanup();
    }
    return { pngs, pageCount: count };
  } finally {
    await close();
  }
}

/** Text of a PDF, page by page (read_file, and tests that open generated PDFs). */
export async function pdfText(data: Buffer, maxPages = 200): Promise<{ pages: string[]; pageCount: number }> {
  const { doc, close } = await open(data);
  try {
    const pages: string[] = [];
    const n = Math.min(doc.numPages, maxPages);
    for (let p = 1; p <= n; p++) {
      const page = await doc.getPage(p);
      const tc = await page.getTextContent();
      let out = '';
      for (const item of tc.items as { str?: string; hasEOL?: boolean }[]) {
        if (typeof item.str !== 'string') continue;
        out += item.str + (item.hasEOL ? '\n' : '');
      }
      pages.push(out.replace(/[ \t]+\n/g, '\n').trim());
      page.cleanup();
    }
    return { pages, pageCount: doc.numPages };
  } finally {
    await close();
  }
}

/**
 * Crops a page image to its content (plus a margin), so a spreadsheet's card preview shows
 * the table instead of a mostly empty page (OUT-01).
 */
/** Crops white margins. The bottom `ignoreBottom` fraction (page footer) is not counted as content. */
export async function trimPng(png: Buffer, pad = 18, ignoreBottom = 0.08): Promise<Buffer> {
  const { createCanvas, loadImage } = require('@napi-rs/canvas') as typeof import('@napi-rs/canvas');
  const img = await loadImage(png);
  const c = createCanvas(img.width, img.height);
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0);
  const { data, width, height } = ctx.getImageData(0, 0, img.width, img.height);
  let top = height, bottom = -1, left = width, right = -1;
  const scanH = Math.floor(height * (1 - ignoreBottom));
  for (let y = 0; y < scanH; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (data[i]! < 245 || data[i + 1]! < 245 || data[i + 2]! < 245) {
        if (y < top) top = y;
        if (y > bottom) bottom = y;
        if (x < left) left = x;
        if (x > right) right = x;
      }
    }
  }
  if (bottom < 0) return png;
  const x0 = Math.max(0, left - pad);
  const y0 = Math.max(0, top - pad);
  const w = Math.min(width, right + pad) - x0;
  const h = Math.min(height, bottom + pad) - y0;
  const out = createCanvas(w, h);
  const o = out.getContext('2d');
  o.fillStyle = '#FFFFFF';
  o.fillRect(0, 0, w, h);
  o.drawImage(c, x0, y0, w, h, 0, 0, w, h);
  return Buffer.from(out.toBuffer('image/png'));
}
