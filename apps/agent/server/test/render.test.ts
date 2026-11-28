import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import { beforeAll, describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config.js';
import { Renderer } from '../src/render/index.js';
import type { ChartImages } from '../src/render/pdf.js';
import { pdfText } from '../src/render/raster.js';
import { ChartSchema, DeckSchema, DocSchema, SheetSchema, WorkbookSchema } from '../src/render/schemas.js';
import { colLetter, computeSheet, evalRowFormula, normalizeSheet, sheetCsv } from '../src/render/sheet.js';
import { docMarkdown } from '../src/render/markdown.js';
import { sampleChart, sampleDeck, sampleDoc, sampleSources, sampleWorkbook } from './fixtures.js';

const fonts = loadConfig({}).fonts;
const r = new Renderer(fonts);
let charts: ChartImages;
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47]);

beforeAll(async () => {
  const c = await r.chart(ChartSchema.parse(sampleChart));
  charts = new Map([['c1', c]]);
});

async function zipText(buf: Buffer, path: string): Promise<string> {
  const zip = await JSZip.loadAsync(buf);
  const f = zip.file(path);
  if (!f) throw new Error(`missing ${path}; have ${Object.keys(zip.files).join(', ')}`);
  return f.async('string');
}

describe('chart', () => {
  it('renders a PNG from a structured chart', async () => {
    const c = charts.get('c1')!;
    expect(c.png.subarray(0, 4)).toEqual(PNG);
    expect(c.width).toBeGreaterThan(300);
  });
  it('rejects series that do not match the labels', () => {
    expect(ChartSchema.safeParse({ ...sampleChart, series: [{ name: 'x', values: [1] }] }).success).toBe(false);
    expect(ChartSchema.safeParse({ ...sampleChart, kind: 'pie', series: [{ name: 'a', values: [1, 2, 3] }, { name: 'b', values: [1, 2, 3] }] }).success).toBe(false);
  });
});

describe('document → PDF and DOCX', () => {
  it('writes a PDF with the title, tables, citations and sources', async () => {
    const out = await r.document('pdf', DocSchema.parse(sampleDoc), sampleSources, charts);
    expect(out.buffer.subarray(0, 5).toString()).toBe('%PDF-');
    const { pages, pageCount } = await pdfText(out.buffer);
    const text = pages.join('\n');
    expect(pageCount).toBeGreaterThanOrEqual(1);
    expect(text).toContain('Project management tools: Q4 brief');
    expect(text).toContain('Summary');
    expect(text).toContain('Notion');
    expect(text).toContain('1,582.56');
    expect(text).toContain('Sources');
    expect(text).toContain('https://linear.app/pricing');
    expect(out.previews.length).toBe(pageCount);
    expect(out.previews[0]!.subarray(0, 4)).toEqual(PNG);
  });

  it('writes a DOCX whose XML holds the same content', async () => {
    const out = await r.document('docx', DocSchema.parse(sampleDoc), sampleSources, charts);
    expect(out.buffer.subarray(0, 2).toString()).toBe('PK');
    const xml = await zipText(out.buffer, 'word/document.xml');
    for (const s of ['Project management tools: Q4 brief', 'What we compared', 'Per seat / month', 'Linear Business is $16 per user billed yearly.', 'Sources', 'Go with Notion Plus']) expect(xml).toContain(s.replace(/&/g, '&amp;'));
    expect(xml).toContain('w:tbl');
    expect(xml).toContain('<w:vertAlign w:val="superscript"/>');
    const rels = await zipText(out.buffer, 'word/_rels/document.xml.rels');
    expect(rels).toContain('https://linear.app/pricing');
    const zip = await JSZip.loadAsync(out.buffer);
    expect(Object.keys(zip.files).some((n) => n.startsWith('word/media/'))).toBe(true);
    // The DOCX is previewed through its PDF twin.
    expect(out.pdf!.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('writes Markdown from the same structure', () => {
    const md = docMarkdown(DocSchema.parse(sampleDoc), sampleSources);
    expect(md).toContain('# Project management tools: Q4 brief');
    expect(md).toContain('| Tool | Plan | Per seat / month | 12 seats / year |');
    expect(md).toContain('1. [Linear pricing](https://linear.app/pricing)');
  });

  it('renders Chinese text with a CJK font', async () => {
    const doc = DocSchema.parse({ title: '季度报告', sections: [{ heading: '摘要', blocks: [{ type: 'paragraph', text: '收入增长了 12%。' }] }] });
    const out = await r.document('pdf', doc, [], new Map());
    const text = (await pdfText(out.buffer)).pages.join('');
    expect(text).toContain('季度报告');
    expect(text).toContain('收入增长了');
  });

  it('rejects malformed documents', () => {
    expect(DocSchema.safeParse({ title: 'x', sections: [] }).success).toBe(false);
    expect(DocSchema.safeParse({ title: 'x', sections: [{ heading: 'a', blocks: [{ type: 'table', columns: ['a', 'b'], rows: [['only one']] }] }] }).success).toBe(false);
    expect(DocSchema.safeParse({ title: 'x', sections: [{ heading: 'a', blocks: [{ type: 'video', url: 'x' }] }] }).success).toBe(false);
  });
});

describe('workbook → XLSX', () => {
  it('writes real formulas with cached results, number formats, a frozen header and totals', async () => {
    const out = await r.workbook(WorkbookSchema.parse(sampleWorkbook));
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(out.buffer as unknown as ExcelJS.Buffer);
    const ws = wb.getWorksheet('Expenses')!;
    expect(ws.getRow(1).getCell(2).value).toBe('Merchant');
    expect(ws.views[0]).toMatchObject({ state: 'frozen', ySplit: 1 });
    // Row formula with its cached value
    const f = ws.getCell('F2').value as ExcelJS.CellFormulaValue;
    expect(f.formula).toBe('D2+E2');
    expect(f.result).toBeCloseTo(20.12);
    // "$141.90" given as text became a number
    expect(ws.getCell('D4').value).toBe(141.9);
    // Totals row: SUM formulas
    const total = ws.getCell('F5').value as ExcelJS.CellFormulaValue;
    expect(total.formula).toBe('SUM(F2:F4)');
    expect(total.result).toBeCloseTo(214.6);
    expect(ws.getCell('A5').value).toBe('Total');
    expect(ws.getCell('D2').numFmt).toContain('$');
    expect(ws.getCell('A2').value).toBeInstanceOf(Date);
    const sheetXml = await zipText(out.buffer, 'xl/worksheets/sheet1.xml');
    expect(sheetXml).toContain('<f>SUM(F2:F4)</f>');
    expect(sheetXml).toContain('<pane');
    // The app's native table view
    const table = out.data as { sheets: { totals: unknown[]; rows: unknown[][] }[] };
    expect(table.sheets[0]!.totals).toEqual(['Total', null, null, 201.6, 13, 214.6]);
    expect(table.sheets[0]!.rows[0]![5]).toBeCloseTo(20.12);
    expect(out.previews[0]!.subarray(0, 4)).toEqual(PNG);
  });

  it('rejects rows of the wrong width and unsafe formulas', () => {
    expect(SheetSchema.safeParse({ name: 'A', columns: [{ header: 'a', type: 'text' }], rows: [['x', 'y']] }).success).toBe(false);
    expect(SheetSchema.safeParse({ name: 'A', columns: [{ header: 'a', type: 'number', formula: '=HYPERLINK("http://x")' }], rows: [] }).success).toBe(false);
    expect(SheetSchema.safeParse({ name: 'A/B', columns: [{ header: 'a', type: 'text' }], rows: [] }).success).toBe(false);
  });
});

describe('sheet maths', () => {
  it('evaluates the allowed row formulas', () => {
    const row = [null, 'x', 10, 2.5, 4];
    expect(evalRowFormula('=C{r}*D{r}', row)).toBe(25);
    expect(evalRowFormula('=ROUND(C{r}/3,2)', row)).toBe(3.33);
    expect(evalRowFormula('=SUM(C{r},D{r},E{r})-1', row)).toBe(15.5);
    expect(evalRowFormula('=MAX(C{r},E{r})+ABS(-2)', row)).toBe(12);
    expect(evalRowFormula('=(C{r}+D{r})*2', row)).toBe(25);
    expect(evalRowFormula('=B{r}*2', row)).toBeNull();
    expect(evalRowFormula('=C{r}/0', row)).toBeNull();
  });
  it('maps column letters', () => {
    expect([0, 25, 26, 51, 701].map(colLetter)).toEqual(['A', 'Z', 'AA', 'AZ', 'ZZ']);
  });
  it('normalises numbers given as text and percentages given as points', () => {
    const s = normalizeSheet(SheetSchema.parse({ name: 'S', columns: [{ header: 'Amt', type: 'currency' }, { header: 'Share', type: 'percent' }], rows: [['$1,204.50', 25], ['(30)', 50]] }));
    expect(s.rows).toEqual([[1204.5, 0.25], [-30, 0.5]]);
  });
  it('writes CSV with the totals row', () => {
    const csv = sheetCsv(computeSheet(SheetSchema.parse(sampleWorkbook.sheets[0])));
    expect(csv.split('\r\n')[0]).toBe('Date,Merchant,Category,Subtotal,Tax,Total');
    expect(csv).toContain('Total,,,201.6,13,214.6');
  });
});

describe('deck → PPTX', () => {
  it('writes one slide per entry with the titles, theme colours and notes', async () => {
    const deck = DeckSchema.parse({ ...sampleDeck, slides: [...sampleDeck.slides.slice(0, 2).map((s, i) => (i === 1 ? { ...s, notes: 'Say this out loud.' } : s)), ...sampleDeck.slides.slice(2)] });
    const out = await r.deck(deck, charts);
    const zip = await JSZip.loadAsync(out.buffer);
    const slides = Object.keys(zip.files).filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n));
    expect(slides).toHaveLength(sampleDeck.slides.length);
    const s1 = await zipText(out.buffer, 'ppt/slides/slide1.xml');
    expect(s1).toContain('Choosing a project tool for 2027');
    expect(s1).toContain('15161A'); // paper theme: dark title slide
    const s3 = await zipText(out.buffer, 'ppt/slides/slide3.xml');
    expect(s3).toContain('$1,440');
    const s4 = await zipText(out.buffer, 'ppt/slides/slide4.xml');
    expect(s4).toContain('<p:pic>');
    const notes = Object.keys(zip.files).filter((n) => n.startsWith('ppt/notesSlides/'));
    expect(notes.length).toBeGreaterThan(0);
    // PDF twin with one page per slide, previews for the viewer
    expect(out.pageCount).toBe(sampleDeck.slides.length);
    expect(out.previews).toHaveLength(sampleDeck.slides.length);
    const text = (await pdfText(out.pdf!)).pages;
    expect(text[0]).toContain('Choosing a project tool for 2027');
  });

  it('re-renders in another theme', async () => {
    const out = await r.deck(DeckSchema.parse({ ...sampleDeck, theme: 'cobalt' }), charts);
    const s1 = await zipText(out.buffer, 'ppt/slides/slide1.xml');
    expect(s1).toContain('1B3FA6');
  });

  it('rejects slides missing what their layout needs', () => {
    expect(DeckSchema.safeParse({ title: 't', slides: [{ layout: 'bullets', title: 'x' }] }).success).toBe(false);
    expect(DeckSchema.safeParse({ title: 't', slides: [{ layout: 'chart', title: 'x' }] }).success).toBe(false);
  });
});
