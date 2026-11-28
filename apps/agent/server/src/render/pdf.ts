import type { Source } from '../contract.js';
import { fontFor, getPdfmake, type FontPaths } from './fonts.js';
import type { Block, Deck, Doc, Slide } from './schemas.js';
import { formatCell, type ComputedSheet } from './sheet.js';
import { BRAND, DECK_THEMES } from './theme.js';
import { deckLayout, fitTitle, type Box } from './deckLayout.js';

type Node = Record<string, unknown> | string | Node[];
export type ChartImages = Map<string, { png: Buffer; width: number; height: number }>;

const dataUrl = (png: Buffer) => `data:image/png;base64,${png.toString('base64')}`;
const isNumeric = (v: unknown) => typeof v === 'number';

function cite(ids: number[] | undefined): Node[] {
  if (!ids?.length) return [];
  return [{ text: ` ${ids.map((n) => `[${n}]`).join('')}`, color: BRAND.accent, fontSize: 7.5, sup: true }];
}

export function prettyDate(d = new Date(), locale = 'en-US') {
  try {
    return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' }).format(d);
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

function tableNode(columns: string[], rows: (string | number | null)[][], opts: { totalRow?: boolean; hasCjk: boolean; fontSize?: number; formatters?: ((v: string | number | null) => string)[] }): Node {
  const fs = opts.fontSize ?? 9;
  const numericCol = columns.map((_, c) => rows.length > 0 && rows.every((r) => r[c] === null || isNumeric(r[c]) || /^[\s$€£¥%+\-.,\d()]+$/.test(String(r[c] ?? ''))));
  const head = columns.map((h, c) => ({ text: h, bold: true, color: '#FFFFFF', fillColor: BRAND.ink, fontSize: fs, alignment: numericCol[c] ? 'right' : 'left', font: fontFor(h, opts.hasCjk), margin: [4, 4, 4, 4] }));
  const body = rows.map((r, ri) => {
    const last = opts.totalRow && ri === rows.length - 1;
    return r.map((v, c) => {
      const text = opts.formatters?.[c] ? opts.formatters[c]!(v) : v === null ? '' : typeof v === 'number' ? new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(v) : String(v);
      return {
        text,
        fontSize: fs,
        alignment: numericCol[c] ? 'right' : 'left',
        bold: !!last,
        fillColor: last ? BRAND.accentSoft : ri % 2 === 1 ? BRAND.zebra : null,
        color: BRAND.body,
        font: fontFor(text, opts.hasCjk),
        margin: [4, 3, 4, 3],
      };
    });
  });
  return {
    table: { headerRows: 1, widths: columns.map((_, c) => (numericCol[c] ? 'auto' : '*')), body: [head, ...body], dontBreakRows: true },
    layout: {
      hLineWidth: (i: number, node: { table: { body: unknown[] } }) => (i === 0 || i === node.table.body.length ? 0 : opts.totalRow && i === node.table.body.length - 1 ? 1 : 0.4),
      vLineWidth: () => 0,
      hLineColor: (i: number, node: { table: { body: unknown[] } }) => (opts.totalRow && i === node.table.body.length - 1 ? BRAND.ink : BRAND.line),
    },
    margin: [0, 4, 0, 10],
  };
}

function blockNodes(b: Block, charts: ChartImages, hasCjk: boolean): Node[] {
  const t = (text: string) => ({ text, font: fontFor(text, hasCjk) });
  switch (b.type) {
    case 'paragraph':
      return [{ text: [t(b.text), ...cite(b.sourceIds)], margin: [0, 0, 0, 8] }];
    case 'bullets': {
      const items = b.items.map((i) => ({ text: [t(i.text), ...cite(i.sourceIds)], margin: [0, 0, 0, 3] }));
      return [{ [b.ordered ? 'ol' : 'ul']: items, margin: [6, 0, 0, 8], markerColor: BRAND.accent }];
    }
    case 'table':
      return [...(b.caption ? [{ ...t(b.caption), fontSize: 8.5, color: BRAND.muted, margin: [0, 2, 0, 2] }] : []), tableNode(b.columns, b.rows, { ...(b.totalRow ? { totalRow: true } : {}), hasCjk })];
    case 'callout':
      return [
        {
          table: {
            widths: [3, '*'],
            body: [[{ text: '', fillColor: BRAND.accent }, { stack: [...(b.title ? [{ ...t(b.title), bold: true, color: BRAND.ink, margin: [0, 0, 0, 2] }] : []), { ...t(b.text), color: BRAND.body }], fillColor: BRAND.calloutBg, margin: [10, 8, 10, 8] }]],
          },
          layout: 'noBorders',
          margin: [0, 2, 0, 10],
        },
      ];
    case 'kpis':
      return [
        {
          columns: b.items.map((k) => ({
            stack: [
              { ...t(k.value), fontSize: 17, bold: true, color: BRAND.ink },
              { ...t(k.label), fontSize: 8.5, color: BRAND.muted, margin: [0, 2, 0, 0] },
            ],
          })),
          columnGap: 14,
          margin: [0, 4, 0, 12],
        },
      ];
    case 'chart': {
      const img = charts.get(b.chartId);
      if (!img) return [];
      return [{ image: dataUrl(img.png), fit: [500, 280], alignment: 'center', margin: [0, 4, 0, 2] }, ...(b.caption ? [{ ...t(b.caption), fontSize: 8.5, color: BRAND.muted, alignment: 'center', margin: [0, 0, 0, 10] }] : [{ text: '', margin: [0, 0, 0, 8] }])];
    }
  }
}

function footer(title: string, hasCjk: boolean, side = 56) {
  return (current: number, total: number) => ({
    columns: [
      { text: title, font: fontFor(title, hasCjk), color: BRAND.faint, fontSize: 7.5 },
      { text: `${current} / ${total}`, alignment: 'right', color: BRAND.faint, fontSize: 7.5 },
    ],
    margin: [side, 20, side, 0],
  });
}

/** PDF from the document JSON (OUT-02, OUT-05): the same structure the DOCX is written from. */
export async function renderDocPdf(doc: Doc, sources: Source[], charts: ChartImages, fonts: FontPaths, opts: { date?: Date; locale?: string } = {}): Promise<Buffer> {
  const { pdfmake, hasCjk } = getPdfmake(fonts);
  const t = (text: string) => ({ text, font: fontFor(text, hasCjk) });
  const content: Node[] = [
    { canvas: [{ type: 'rect', x: 0, y: 0, w: 36, h: 3, color: BRAND.accent }], margin: [0, 0, 0, 12] },
    { ...t(doc.title), fontSize: 24, bold: true, color: BRAND.ink, lineHeight: 1.1 },
  ];
  if (doc.subtitle) content.push({ ...t(doc.subtitle), fontSize: 12, color: BRAND.muted, margin: [0, 4, 0, 0] });
  const meta = [prettyDate(opts.date, opts.locale), sources.length ? `${sources.length} source${sources.length === 1 ? '' : 's'}` : null].filter(Boolean).join('  ·  ');
  content.push({ text: meta, fontSize: 8.5, color: BRAND.faint, margin: [0, 8, 0, 14] });
  if (doc.summary) {
    content.push({
      table: { widths: ['*'], body: [[{ stack: [{ text: 'Summary', bold: true, fontSize: 9, color: BRAND.accent, margin: [0, 0, 0, 3] }, { ...t(doc.summary), color: BRAND.body }], fillColor: BRAND.calloutBg, margin: [12, 10, 12, 10] }]] },
      layout: 'noBorders',
      margin: [0, 0, 0, 14],
    });
  }
  for (const s of doc.sections) {
    content.push({ ...t(s.heading), fontSize: 14, bold: true, color: BRAND.ink, margin: [0, 10, 0, 6], headlineLevel: 1 });
    for (const b of s.blocks) content.push(...blockNodes(b, charts, hasCjk));
  }
  if (sources.length) {
    content.push({ text: 'Sources', fontSize: 14, bold: true, color: BRAND.ink, margin: [0, 16, 0, 6] });
    for (const src of sources) {
      content.push({
        stack: [
          { text: [{ text: `[${src.n}] `, color: BRAND.accent, bold: true }, { ...t(src.title), bold: true }, { text: src.publisher ? `  ·  ${src.publisher}` : '', color: BRAND.muted }], fontSize: 8.5 },
          { text: src.url, link: src.url, color: BRAND.accent, fontSize: 7.5, margin: [0, 1, 0, 0] },
          ...(src.quote ? [{ ...t(`“${src.quote.slice(0, 400)}”`), italics: true, color: BRAND.muted, fontSize: 7.5, margin: [0, 2, 0, 0] }] : []),
        ],
        margin: [0, 0, 0, 7],
        unbreakable: true,
      });
    }
  }
  const dd = {
    info: { title: doc.title, creator: 'Offload', producer: 'Offload' },
    pageSize: 'LETTER',
    pageMargins: [56, 56, 56, 56],
    footer: footer(doc.title, hasCjk),
    content,
    defaultStyle: { font: 'Sans', fontSize: 10, lineHeight: 1.32, color: BRAND.body },
  };
  return pdfmake.createPdf(dd).getBuffer();
}

/** PDF twin of a workbook: preview image source and the "Share as PDF" option. */
export async function renderWorkbookPdf(title: string, sheets: ComputedSheet[], fonts: FontPaths): Promise<Buffer> {
  const { pdfmake, hasCjk } = getPdfmake(fonts);
  const content: Node[] = [];
  sheets.forEach((s, i) => {
    const heading = sheets.length > 1 ? `${title} · ${s.name}` : title;
    content.push({ text: heading, font: fontFor(heading, hasCjk), fontSize: 16, bold: true, color: BRAND.ink, margin: [0, 0, 0, 8], ...(i > 0 ? { pageBreak: 'before' } : {}) });
    const cols = s.columns.map((c) => c.header);
    const rows = s.totals ? [...s.rows, s.totals] : s.rows;
    const formatters = s.columns.map((c) => (v: string | number | null) => formatCell(v, c.type, c.currency ?? 'USD'));
    content.push(tableNode(cols, rows.length ? rows : [cols.map(() => '')], { ...(s.totals ? { totalRow: true } : {}), hasCjk, fontSize: 8.5, formatters }));
    for (const note of s.spec.notes ?? []) content.push({ text: note, font: fontFor(note, hasCjk), italics: true, fontSize: 8, color: BRAND.muted, margin: [0, 2, 0, 0] });
  });
  const dd = {
    info: { title, creator: 'Offload' },
    pageSize: 'LETTER',
    pageOrientation: sheets.some((s) => s.columns.length > 6) ? 'landscape' : 'portrait',
    pageMargins: [40, 44, 40, 44],
    footer: footer(title, hasCjk, 40),
    content,
    defaultStyle: { font: 'Sans', fontSize: 9, color: BRAND.body },
  };
  return pdfmake.createPdf(dd).getBuffer();
}

/* ------------------------------------------------------------------ decks */

const PT = 72; // points per inch; slides are 13.333 × 7.5 in → 960 × 540 pt

function at(box: Box) {
  return { absolutePosition: { x: box.x * PT, y: box.y * PT } };
}

/** PDF twin of a deck, laid out with the same boxes as the PPTX (deckLayout.ts). */
export async function renderDeckPdf(deck: Deck, charts: ChartImages, fonts: FontPaths): Promise<Buffer> {
  const { pdfmake, hasCjk } = getPdfmake(fonts);
  const theme = DECK_THEMES[deck.theme];
  const pages: Node[] = [];
  const bgs: string[] = [];
  deck.slides.forEach((slide: Slide, i) => {
    const L = deckLayout(slide, i, deck.slides.length);
    bgs.push(L.dark ? theme.titleBg : slide.layout === 'section' ? theme.accent : theme.bg);
    const fg = L.dark || slide.layout === 'section' ? theme.titleText : theme.text;
    const muted = L.dark || slide.layout === 'section' ? '#C9CBD3' : theme.muted;
    const f = (text: string) => fontFor(text, hasCjk);
    const nodes: Node[] = [];
    const titleSize = fitTitle(slide.title, slide.layout);
    nodes.push({ text: slide.title, font: f(slide.title), fontSize: titleSize, bold: true, color: fg, width: L.title.w * PT, lineHeight: 1.05, ...at(L.title) });
    if (L.accentBar) nodes.push({ canvas: [{ type: 'rect', x: 0, y: 0, w: L.accentBar.w * PT, h: L.accentBar.h * PT, color: slide.layout === 'section' ? '#FFFFFF' : theme.accent }], ...at(L.accentBar) });
    if (slide.subtitle && L.subtitle) nodes.push({ text: slide.subtitle, font: f(slide.subtitle), fontSize: L.subtitleSize, color: muted, width: L.subtitle.w * PT, ...at(L.subtitle) });
    if (slide.layout === 'bullets' && slide.bullets && L.body) {
      nodes.push({ ul: slide.bullets.map((b) => ({ text: b, font: f(b), margin: [0, 0, 0, L.bulletGap] })), fontSize: L.bodySize, color: fg, markerColor: theme.accent, width: L.body.w * PT, ...at(L.body) });
    }
    if (slide.layout === 'two_column' && L.cols) {
      [slide.left, slide.right].forEach((col, ci) => {
        const box = L.cols![ci]!;
        if (!col) return;
        nodes.push({ canvas: [{ type: 'rect', x: 0, y: 0, w: box.w * PT, h: box.h * PT, r: 8, color: theme.card, lineColor: theme.line }], ...at(box) });
        nodes.push({
          stack: [
            { text: col.heading, font: f(col.heading), fontSize: 18, bold: true, color: theme.accent, margin: [0, 0, 0, 8] },
            { ul: col.bullets.map((b) => ({ text: b, font: f(b), margin: [0, 0, 0, 6] })), fontSize: L.bodySize, color: theme.text, markerColor: theme.accent },
          ],
          width: (box.w - 0.5) * PT,
          absolutePosition: { x: (box.x + 0.25) * PT, y: (box.y + 0.25) * PT },
        });
      });
    }
    if (slide.layout === 'stat' && slide.stats && L.cols) {
      slide.stats.forEach((s, si) => {
        const box = L.cols![si]!;
        nodes.push({ canvas: [{ type: 'rect', x: 0, y: 0, w: box.w * PT, h: box.h * PT, r: 8, color: theme.card }], ...at(box) });
        nodes.push({
          stack: [
            { text: s.value, font: f(s.value), fontSize: 40, bold: true, color: theme.accent },
            { text: s.label, font: f(s.label), fontSize: 15, color: theme.muted, margin: [0, 6, 0, 0] },
          ],
          width: (box.w - 0.5) * PT,
          absolutePosition: { x: (box.x + 0.25) * PT, y: (box.y + 0.35) * PT },
        });
      });
    }
    if (slide.layout === 'table' && slide.columns && slide.rows && L.body) {
      const tn = tableNode(slide.columns, slide.rows, { hasCjk, fontSize: slide.rows.length > 6 ? 11 : 13 }) as Record<string, unknown>;
      nodes.push({ ...tn, width: L.body.w * PT, ...at(L.body) });
    }
    if (slide.layout === 'chart' && slide.chartId && L.body) {
      const img = charts.get(slide.chartId);
      if (img) nodes.push({ image: dataUrl(img.png), fit: [L.body.w * PT, L.body.h * PT], ...at(L.body) });
    }
    if (slide.layout === 'quote' && slide.quote && L.body) {
      nodes.push({ text: `“${slide.quote}”`, font: f(slide.quote), fontSize: 28, italics: true, color: fg, width: L.body.w * PT, ...at(L.body) });
      if (slide.attribution) nodes.push({ text: `— ${slide.attribution}`, font: f(slide.attribution), fontSize: 16, color: muted, absolutePosition: { x: L.body.x * PT, y: (L.body.y + L.body.h - 0.4) * PT } });
    }
    if (L.footer) {
      nodes.push({ text: deck.title, font: f(deck.title), fontSize: 9, color: muted, absolutePosition: { x: L.footer.x * PT, y: L.footer.y * PT } });
      nodes.push({ text: `${i + 1}`, fontSize: 9, color: muted, absolutePosition: { x: (L.footer.x + L.footer.w - 0.25) * PT, y: L.footer.y * PT } });
    }
    pages.push({ stack: nodes, ...(i > 0 ? { pageBreak: 'before' } : {}) });
  });
  const dd = {
    info: { title: deck.title, creator: 'Offload' },
    pageSize: { width: 960, height: 540 },
    pageMargins: [0, 0, 0, 0],
    background: (page: number) => ({ canvas: [{ type: 'rect', x: 0, y: 0, w: 960, h: 540, color: bgs[page - 1] ?? theme.bg }] }),
    content: pages,
    defaultStyle: { font: 'Sans', fontSize: 14 },
  };
  return pdfmake.createPdf(dd).getBuffer();
}
