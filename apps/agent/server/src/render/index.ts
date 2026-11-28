import type { Source } from '../contract.js';
import { renderChart } from './chart.js';
import { renderDocx } from './docx.js';
import type { FontPaths } from './fonts.js';
import { docMarkdown } from './markdown.js';
import { renderDeckPdf, renderDocPdf, renderWorkbookPdf, type ChartImages } from './pdf.js';
import { renderPptx } from './pptx.js';
import { rasterizePdf, trimPng } from './raster.js';
import type { ChartSpec, Deck, Doc, SheetSpec, Workbook } from './schemas.js';
import { computeSheet, computeWorkbook, sheetCsv, tableJson } from './sheet.js';
import { renderXlsx } from './xlsx.js';

export type Rendered = {
  buffer: Buffer;
  mime: string;
  /** PDF twin used for previews (and "Share as PDF" for decks and sheets). */
  pdf: Buffer | null;
  previews: Buffer[];
  pageCount: number;
  /** Structured data the app renders natively (DocJson, TableJson or DeckJson). */
  data: unknown;
  text: string | null;
};

export const MIME = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  md: 'text/markdown',
  csv: 'text/csv',
  png: 'image/png',
  jpeg: 'image/jpeg',
  txt: 'text/plain',
} as const;

const PREVIEW_PAGES = 12;

/** Every renderer behind one facade; the agent's make_* tools call these. */
export class Renderer {
  constructor(private readonly fonts: FontPaths) {}

  private async previews(pdf: Buffer, width = 900) {
    const { pngs, pageCount } = await rasterizePdf(pdf, { maxPages: PREVIEW_PAGES, width });
    return { previews: pngs, pageCount };
  }

  async chart(spec: ChartSpec) {
    return renderChart(spec, [this.fonts.regular, this.fonts.semibold].filter(Boolean));
  }

  async document(kind: 'pdf' | 'docx' | 'md', doc: Doc, sources: Source[], charts: ChartImages, opts: { locale?: string } = {}): Promise<Rendered> {
    const pdf = await renderDocPdf(doc, sources, charts, this.fonts, opts);
    const { previews, pageCount } = await this.previews(pdf);
    const data = { ...doc, sources };
    const text = docMarkdown(doc, sources);
    if (kind === 'pdf') return { buffer: pdf, mime: MIME.pdf, pdf, previews, pageCount, data, text };
    if (kind === 'docx') return { buffer: await renderDocx(doc, sources, charts, opts), mime: MIME.docx, pdf, previews, pageCount, data, text };
    return { buffer: Buffer.from(text, 'utf8'), mime: MIME.md, pdf, previews, pageCount, data, text };
  }

  async workbook(wb: Workbook): Promise<Rendered> {
    const computed = computeWorkbook(wb);
    const xlsx = await renderXlsx(computed);
    const pdf = await renderWorkbookPdf(wb.title, computed.sheets, this.fonts);
    const { previews, pageCount } = await this.previews(pdf, 1200);
    const table = tableJson(computed);
    const card = previews[0] ? [await trimPng(previews[0])] : [];
    return { buffer: xlsx, mime: MIME.xlsx, pdf, previews: card, pageCount, data: table, text: table.sheets.map(sheetCsv).join('\n') };
  }

  async csv(sheet: SheetSpec): Promise<Rendered> {
    const computed = computeSheet(sheet);
    const pdf = await renderWorkbookPdf(sheet.name, [computed], this.fonts);
    const { previews, pageCount } = await this.previews(pdf, 1200);
    const csv = sheetCsv(computed);
    const card = previews[0] ? [await trimPng(previews[0])] : [];
    return { buffer: Buffer.from(csv, 'utf8'), mime: MIME.csv, pdf, previews: card, pageCount, data: tableJson({ title: sheet.name, sheets: [computed] }), text: csv };
  }

  async deck(deck: Deck, charts: ChartImages): Promise<Rendered> {
    const pptx = await renderPptx(deck, charts);
    const pdf = await renderDeckPdf(deck, charts, this.fonts);
    const { pngs: previews, pageCount } = await rasterizePdf(pdf, { maxPages: 25, width: 960 });
    const text = deck.slides.map((s, i) => `${i + 1}. ${s.title}${s.bullets ? '\n' + s.bullets.map((b) => `- ${b}`).join('\n') : ''}`).join('\n\n');
    return { buffer: pptx, mime: MIME.pptx, pdf, previews, pageCount, data: deck, text };
  }
}
