import PptxGenJS from 'pptxgenjs';
import type { ChartImages } from './pdf.js';
import { deckLayout, fitTitle } from './deckLayout.js';
import type { Deck } from './schemas.js';
import { DECK_THEMES } from './theme.js';

const c = (hex: string) => hex.replace('#', '');
const FONT = 'Calibri';

function cellText(v: string | number | null): string {
  if (v === null || v === undefined) return '';
  return typeof v === 'number' ? new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(v) : v;
}

/** PPTX in one of three house themes, laid out with deckLayout.ts (the PDF twin uses the same boxes). */
export async function renderPptx(deck: Deck, charts: ChartImages): Promise<Buffer> {
  type Pres = InstanceType<(typeof import("pptxgenjs"))["default"]>;
  const mod = PptxGenJS as unknown as { default?: new () => Pres } & (new () => Pres);
  const Ctor = (mod.default ?? mod) as new () => Pres;
  const pres = new Ctor();
  pres.layout = 'LAYOUT_WIDE';
  pres.title = deck.title;
  pres.company = 'Offload';
  const theme = DECK_THEMES[deck.theme];

  deck.slides.forEach((slide, i) => {
    const L = deckLayout(slide, i, deck.slides.length);
    const s = pres.addSlide();
    const onDark = L.dark || slide.layout === 'section';
    s.background = { color: c(L.dark ? theme.titleBg : slide.layout === 'section' ? theme.accent : theme.bg) };
    const fg = c(onDark ? theme.titleText : theme.text);
    const muted = c(onDark ? '#C9CBD3' : theme.muted);

    if (L.accentBar) s.addShape('rect', { ...L.accentBar, fill: { color: slide.layout === 'section' ? 'FFFFFF' : c(theme.accent) }, line: { type: 'none' } });
    s.addText(slide.title, { ...L.title, fontFace: FONT, fontSize: fitTitle(slide.title, slide.layout), bold: true, color: fg, valign: 'top', margin: 0, paraSpaceAfter: 0 });
    if (slide.subtitle && L.subtitle) s.addText(slide.subtitle, { ...L.subtitle, fontFace: FONT, fontSize: L.subtitleSize, color: muted, valign: 'top', margin: 0 });

    if (slide.layout === 'bullets' && slide.bullets && L.body) {
      s.addText(
        slide.bullets.map((b) => ({ text: b, options: { bullet: { code: '25CF' }, paraSpaceAfter: L.bulletGap, color: fg } })),
        { ...L.body, fontFace: FONT, fontSize: L.bodySize, valign: 'top', margin: 0 },
      );
    }
    if (slide.layout === 'two_column' && L.cols) {
      [slide.left, slide.right].forEach((col, ci) => {
        const box = L.cols![ci]!;
        if (!col) return;
        s.addShape('roundRect', { ...box, rectRadius: 0.1, fill: { color: c(theme.card) }, line: { color: c(theme.line), width: 0.75 } });
        s.addText(col.heading, { x: box.x + 0.25, y: box.y + 0.2, w: box.w - 0.5, h: 0.5, fontFace: FONT, fontSize: 18, bold: true, color: c(theme.accent), margin: 0 });
        s.addText(
          col.bullets.map((b) => ({ text: b, options: { bullet: { code: '25CF' }, paraSpaceAfter: 6 } })),
          { x: box.x + 0.25, y: box.y + 0.8, w: box.w - 0.5, h: box.h - 1.0, fontFace: FONT, fontSize: L.bodySize, color: c(theme.text), valign: 'top', margin: 0 },
        );
      });
    }
    if (slide.layout === 'stat' && slide.stats && L.cols) {
      slide.stats.forEach((st, si) => {
        const box = L.cols![si]!;
        s.addShape('roundRect', { ...box, rectRadius: 0.1, fill: { color: c(theme.card) }, line: { type: 'none' } });
        s.addText(st.value, { x: box.x + 0.25, y: box.y + 0.35, w: box.w - 0.5, h: 0.9, fontFace: FONT, fontSize: 40, bold: true, color: c(theme.accent), margin: 0 });
        s.addText(st.label, { x: box.x + 0.25, y: box.y + 1.35, w: box.w - 0.5, h: 1.0, fontFace: FONT, fontSize: 15, color: c(theme.muted), valign: 'top', margin: 0 });
      });
    }
    if (slide.layout === 'table' && slide.columns && slide.rows && L.body) {
      const size = slide.rows.length > 6 ? 11 : 13;
      const head = slide.columns.map((h) => ({ text: h, options: { bold: true, color: 'FFFFFF', fill: { color: c(theme.accent) }, fontSize: size } }));
      const rows = slide.rows.map((r, ri) =>
        r.map((v) => ({ text: cellText(v), options: { color: c(theme.text), fontSize: size, align: (typeof v === 'number' ? 'right' : 'left') as 'right' | 'left', fill: { color: c(ri % 2 ? theme.card : theme.bg) } } })),
      );
      s.addTable([head, ...rows], { x: L.body.x, y: L.body.y, w: L.body.w, fontFace: FONT, border: { type: 'solid', pt: 0.5, color: c(theme.line) }, margin: 0.08, autoPage: false });
    }
    if (slide.layout === 'chart' && slide.chartId && L.body) {
      const img = charts.get(slide.chartId);
      if (img) {
        const ratio = img.width / img.height;
        let w = L.body.w;
        let h = w / ratio;
        if (h > L.body.h) {
          h = L.body.h;
          w = h * ratio;
        }
        s.addImage({ data: `image/png;base64,${img.png.toString('base64')}`, x: L.body.x + (L.body.w - w) / 2, y: L.body.y, w, h });
      }
    }
    if (slide.layout === 'quote' && slide.quote && L.body) {
      s.addText(`“${slide.quote}”`, { ...L.body, h: L.body.h - 0.6, fontFace: FONT, fontSize: 28, italic: true, color: fg, valign: 'top', margin: 0 });
      if (slide.attribution) s.addText(`— ${slide.attribution}`, { x: L.body.x, y: L.body.y + L.body.h - 0.5, w: L.body.w, h: 0.4, fontFace: FONT, fontSize: 16, color: muted, margin: 0 });
    }
    if (L.footer) {
      s.addText(deck.title, { ...L.footer, w: L.footer.w - 1, fontFace: FONT, fontSize: 9, color: muted, margin: 0 });
      s.addText(String(i + 1), { ...L.footer, fontFace: FONT, fontSize: 9, color: muted, align: 'right', margin: 0 });
    }
    if (slide.notes) s.addNotes(slide.notes);
  });
  const out = await pres.write({ outputType: 'nodebuffer' });
  return Buffer.isBuffer(out) ? out : Buffer.from(out as ArrayBuffer);
}
