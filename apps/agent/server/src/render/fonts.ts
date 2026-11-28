import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

export type FontPaths = { regular: string; medium: string; semibold: string; bold: string; italic: string; cjk: string };

type PdfMake = {
  setFonts(f: Record<string, Record<string, string | [string, string]>>): void;
  setUrlAccessPolicy(cb: (url: string) => boolean): void;
  setLocalAccessPolicy(cb: (path: string) => boolean): void;
  createPdf(doc: unknown): { getBuffer(): Promise<Buffer> };
};

let instance: { pdfmake: PdfMake; key: string; hasCjk: boolean } | null = null;

const CJK_POSTSCRIPT: Record<string, string> = { 'wqy-zenhei.ttc': 'WenQuanYiZenHei', 'NotoSansCJK-Regular.ttc': 'NotoSansCJKsc-Regular' };

/** pdfmake configured with Inter (and a CJK font when one is installed); files never fetch URLs. */
export function getPdfmake(fonts: FontPaths): { pdfmake: PdfMake; hasCjk: boolean } {
  const key = JSON.stringify(fonts);
  if (instance?.key === key) return instance;
  const pdfmake = require('pdfmake') as PdfMake;
  const robotoDir = require.resolve('pdfmake/fonts/Roboto.js').replace(/Roboto\.js$/, 'Roboto/');
  const have = (p: string) => existsSync(p);
  const sans = have(fonts.regular)
    ? {
        normal: fonts.regular,
        bold: have(fonts.semibold) ? fonts.semibold : fonts.bold,
        italics: have(fonts.italic) ? fonts.italic : fonts.regular,
        bolditalics: have(fonts.semibold) ? fonts.semibold : fonts.bold,
      }
    : {
        normal: `${robotoDir}Roboto-Regular.ttf`,
        bold: `${robotoDir}Roboto-Medium.ttf`,
        italics: `${robotoDir}Roboto-Italic.ttf`,
        bolditalics: `${robotoDir}Roboto-MediumItalic.ttf`,
      };
  const registry: Record<string, Record<string, string | [string, string]>> = { Sans: sans };
  const hasCjk = have(fonts.cjk);
  if (hasCjk) {
    const base = fonts.cjk.split('/').pop() ?? '';
    const face: string | [string, string] = fonts.cjk.endsWith('.ttc') ? [fonts.cjk, CJK_POSTSCRIPT[base] ?? 'WenQuanYiZenHei'] : fonts.cjk;
    registry.Cjk = { normal: face, bold: face, italics: face, bolditalics: face };
  }
  pdfmake.setFonts(registry);
  pdfmake.setUrlAccessPolicy(() => false);
  const allowed = Object.values(registry).flatMap((f) => Object.values(f).map((v) => (Array.isArray(v) ? v[0] : v)));
  pdfmake.setLocalAccessPolicy((p) => allowed.includes(p));
  instance = { pdfmake, key, hasCjk };
  return instance;
}

export const CJK_RE = /[぀-ヿ㐀-䶿一-鿿가-힯＀-￯]/;

/** Inter has no CJK glyphs and pdfmake doesn't fall back per glyph, so CJK text switches fonts. */
export function fontFor(text: string, hasCjk: boolean): 'Sans' | 'Cjk' {
  return hasCjk && CJK_RE.test(text) ? 'Cjk' : 'Sans';
}
