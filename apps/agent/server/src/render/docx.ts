import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  Footer,
  ImageRun,
  LevelFormat,
  Packer,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
  type FileChild,
} from 'docx';
import type { Source } from '../contract.js';
import type { ChartImages } from './pdf.js';
import { prettyDate } from './pdf.js';
import type { Block, Doc } from './schemas.js';
import { BRAND } from './theme.js';

const hex = (c: string) => c.replace('#', '');
const FONT = 'Calibri';
const NONE = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };

function citeRuns(ids: number[] | undefined): TextRun[] {
  if (!ids?.length) return [];
  return [new TextRun({ text: ` ${ids.map((n) => `[${n}]`).join('')}`, superScript: true, color: hex(BRAND.accent), size: 16 })];
}

function cellText(v: string | number | null): string {
  if (v === null || v === undefined) return '';
  return typeof v === 'number' ? new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(v) : v;
}

function table(columns: string[], rows: (string | number | null)[][], totalRow?: boolean): Table {
  const numeric = columns.map((_, c) => rows.length > 0 && rows.every((r) => r[c] === null || typeof r[c] === 'number' || /^[\s$€£¥%+\-.,\d()]+$/.test(String(r[c] ?? ''))));
  const border = { style: BorderStyle.SINGLE, size: 4, color: hex(BRAND.line) };
  const header = new TableRow({
    tableHeader: true,
    children: columns.map(
      (h, c) =>
        new TableCell({
          shading: { type: ShadingType.CLEAR, fill: hex(BRAND.ink), color: 'auto' },
          margins: { top: 80, bottom: 80, left: 100, right: 100 },
          children: [new Paragraph({ alignment: numeric[c] ? AlignmentType.RIGHT : AlignmentType.LEFT, children: [new TextRun({ text: h, bold: true, color: 'FFFFFF', size: 18 })] })],
        }),
    ),
  });
  const body = rows.map((r, ri) => {
    const last = totalRow && ri === rows.length - 1;
    return new TableRow({
      cantSplit: true,
      children: r.map(
        (v, c) =>
          new TableCell({
            shading: last ? { type: ShadingType.CLEAR, fill: hex(BRAND.accentSoft), color: 'auto' } : ri % 2 === 1 ? { type: ShadingType.CLEAR, fill: hex(BRAND.zebra), color: 'auto' } : undefined,
            margins: { top: 60, bottom: 60, left: 100, right: 100 },
            borders: { top: last ? { style: BorderStyle.SINGLE, size: 8, color: hex(BRAND.ink) } : border, bottom: border, left: NONE, right: NONE },
            children: [new Paragraph({ alignment: numeric[c] ? AlignmentType.RIGHT : AlignmentType.LEFT, children: [new TextRun({ text: cellText(v), bold: !!last, size: 18 })] })],
          }),
      ),
    });
  });
  return new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [header, ...body], borders: { top: NONE, bottom: NONE, left: NONE, right: NONE, insideHorizontal: border, insideVertical: NONE } });
}

function blockChildren(b: Block, charts: ChartImages): FileChild[] {
  switch (b.type) {
    case 'paragraph':
      return [new Paragraph({ spacing: { after: 140, line: 300 }, children: [new TextRun(b.text), ...citeRuns(b.sourceIds)] })];
    case 'bullets':
      return b.items.map((i) => new Paragraph({ numbering: { reference: b.ordered ? 'ordered' : 'bullets', level: 0 }, spacing: { after: 60, line: 290 }, children: [new TextRun(i.text), ...citeRuns(i.sourceIds)] }));
    case 'table':
      return [
        ...(b.caption ? [new Paragraph({ spacing: { before: 60, after: 60 }, children: [new TextRun({ text: b.caption, color: hex(BRAND.muted), size: 18 })] })] : []),
        table(b.columns, b.rows, b.totalRow),
        new Paragraph({ spacing: { after: 120 }, children: [] }),
      ];
    case 'callout':
      return [
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          borders: { top: NONE, bottom: NONE, right: NONE, left: { style: BorderStyle.SINGLE, size: 24, color: hex(BRAND.accent) }, insideHorizontal: NONE, insideVertical: NONE },
          rows: [
            new TableRow({
              children: [
                new TableCell({
                  shading: { type: ShadingType.CLEAR, fill: hex(BRAND.calloutBg), color: 'auto' },
                  margins: { top: 140, bottom: 140, left: 200, right: 200 },
                  borders: { top: NONE, bottom: NONE, right: NONE, left: { style: BorderStyle.SINGLE, size: 24, color: hex(BRAND.accent) } },
                  children: [
                    ...(b.title ? [new Paragraph({ spacing: { after: 60 }, children: [new TextRun({ text: b.title, bold: true })] })] : []),
                    new Paragraph({ children: [new TextRun(b.text)] }),
                  ],
                }),
              ],
            }),
          ],
        }),
        new Paragraph({ spacing: { after: 120 }, children: [] }),
      ];
    case 'kpis':
      return [
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          borders: { top: NONE, bottom: NONE, left: NONE, right: NONE, insideHorizontal: NONE, insideVertical: NONE },
          rows: [
            new TableRow({
              children: b.items.map(
                (k) =>
                  new TableCell({
                    margins: { top: 60, bottom: 60, left: 0, right: 160 },
                    borders: { top: NONE, bottom: NONE, left: NONE, right: NONE },
                    children: [
                      new Paragraph({ children: [new TextRun({ text: k.value, bold: true, size: 34, color: hex(BRAND.ink) })] }),
                      new Paragraph({ children: [new TextRun({ text: k.label, size: 17, color: hex(BRAND.muted) })] }),
                    ],
                  }),
              ),
            }),
          ],
        }),
        new Paragraph({ spacing: { after: 120 }, children: [] }),
      ];
    case 'chart': {
      const img = charts.get(b.chartId);
      if (!img) return [];
      const w = 560;
      const h = Math.round((img.height / img.width) * w);
      return [
        new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 80, after: 40 }, children: [new ImageRun({ type: 'png', data: img.png, transformation: { width: w, height: h } })] }),
        ...(b.caption ? [new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 160 }, children: [new TextRun({ text: b.caption, size: 17, color: hex(BRAND.muted) })] })] : []),
      ];
    }
  }
}

/** DOCX from the document JSON; its PDF twin (pdf.ts) is what the app previews. */
export async function renderDocx(doc: Doc, sources: Source[], charts: ChartImages, opts: { date?: Date; locale?: string } = {}): Promise<Buffer> {
  const children: FileChild[] = [
    new Paragraph({ spacing: { after: 80 }, children: [new TextRun({ text: doc.title, bold: true, size: 48, color: hex(BRAND.ink) })] }),
  ];
  if (doc.subtitle) children.push(new Paragraph({ spacing: { after: 60 }, children: [new TextRun({ text: doc.subtitle, size: 24, color: hex(BRAND.muted) })] }));
  const meta = [prettyDate(opts.date, opts.locale), sources.length ? `${sources.length} source${sources.length === 1 ? '' : 's'}` : null].filter(Boolean).join('  ·  ');
  children.push(new Paragraph({ spacing: { after: 240 }, border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: hex(BRAND.accent), space: 8 } }, children: [new TextRun({ text: meta, size: 17, color: hex(BRAND.faint) })] }));
  if (doc.summary) {
    children.push(new Paragraph({ spacing: { after: 60 }, children: [new TextRun({ text: 'Summary', bold: true, color: hex(BRAND.accent), size: 19 })] }));
    children.push(new Paragraph({ spacing: { after: 200, line: 300 }, shading: { type: ShadingType.CLEAR, fill: hex(BRAND.calloutBg), color: 'auto' }, children: [new TextRun(doc.summary)] }));
  }
  for (const s of doc.sections) {
    children.push(new Paragraph({ spacing: { before: 240, after: 100 }, keepNext: true, children: [new TextRun({ text: s.heading, bold: true, size: 28, color: hex(BRAND.ink) })] }));
    for (const b of s.blocks) children.push(...blockChildren(b, charts));
  }
  if (sources.length) {
    children.push(new Paragraph({ spacing: { before: 320, after: 120 }, keepNext: true, children: [new TextRun({ text: 'Sources', bold: true, size: 28, color: hex(BRAND.ink) })] }));
    for (const src of sources) {
      children.push(
        new Paragraph({
          spacing: { after: 30 },
          children: [new TextRun({ text: `[${src.n}] `, bold: true, color: hex(BRAND.accent), size: 18 }), new TextRun({ text: src.title, bold: true, size: 18 }), new TextRun({ text: src.publisher ? `  ·  ${src.publisher}` : '', color: hex(BRAND.muted), size: 18 })],
        }),
        new Paragraph({ spacing: { after: src.quote ? 30 : 140 }, children: [new ExternalHyperlink({ link: src.url, children: [new TextRun({ text: src.url, style: 'Hyperlink', size: 16 })] })] }),
      );
      if (src.quote) children.push(new Paragraph({ spacing: { after: 140 }, children: [new TextRun({ text: `“${src.quote.slice(0, 400)}”`, italics: true, color: hex(BRAND.muted), size: 16 })] }));
    }
  }
  const document = new Document({
    creator: 'Offload',
    title: doc.title,
    styles: { default: { document: { run: { font: FONT, size: 21, color: hex(BRAND.body) }, paragraph: { spacing: { line: 276 } } } } },
    numbering: {
      config: [
        { reference: 'bullets', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 360, hanging: 260 } }, run: { color: hex(BRAND.accent) } } }] },
        { reference: 'ordered', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 360, hanging: 300 } } } }] },
      ],
    },
    sections: [
      {
        properties: { page: { margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [new TextRun({ text: `${doc.title}   ·   `, color: hex(BRAND.faint), size: 15 }), new TextRun({ children: [PageNumber.CURRENT, ' / ', PageNumber.TOTAL_PAGES], color: hex(BRAND.faint), size: 15 })],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });
  return Packer.toBuffer(document);
}
