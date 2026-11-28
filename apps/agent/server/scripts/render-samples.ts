/** Renders sample files from fixtures to a folder, for eyeballing the house style: tsx scripts/render-samples.ts <dir> */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadConfig } from '../src/config.js';
import { renderChart } from '../src/render/chart.js';
import { renderDocx } from '../src/render/docx.js';
import { renderDeckPdf, renderDocPdf, renderWorkbookPdf, type ChartImages } from '../src/render/pdf.js';
import { renderPptx } from '../src/render/pptx.js';
import { rasterizePdf } from '../src/render/raster.js';
import { DeckSchema, DocSchema, WorkbookSchema } from '../src/render/schemas.js';
import { computeWorkbook } from '../src/render/sheet.js';
import { renderXlsx } from '../src/render/xlsx.js';
import { sampleChart, sampleDeck, sampleDoc, sampleSources, sampleWorkbook } from '../test/fixtures.js';

const out = process.argv[2] ?? 'samples';
mkdirSync(out, { recursive: true });
const fonts = loadConfig({}).fonts;
const chart = await renderChart(sampleChart);
const charts: ChartImages = new Map([['c1', chart]]);
writeFileSync(join(out, 'chart.png'), chart.png);
const doc = DocSchema.parse(sampleDoc);
const pdf = await renderDocPdf(doc, sampleSources, charts, fonts);
writeFileSync(join(out, 'report.pdf'), pdf);
writeFileSync(join(out, 'report.docx'), await renderDocx(doc, sampleSources, charts));
const wb = computeWorkbook(WorkbookSchema.parse(sampleWorkbook));
writeFileSync(join(out, 'expenses.xlsx'), await renderXlsx(wb));
const wbPdf = await renderWorkbookPdf(wb.title, wb.sheets, fonts);
const deck = DeckSchema.parse(sampleDeck);
writeFileSync(join(out, 'deck.pptx'), await renderPptx(deck, charts));
const deckPdf = await renderDeckPdf(deck, charts, fonts);
writeFileSync(join(out, 'deck.pdf'), deckPdf);
for (const [name, buf] of [['report', pdf], ['expenses', wbPdf], ['deck', deckPdf]] as const) {
  const { pngs, pageCount } = await rasterizePdf(buf, { maxPages: 6, width: 700 });
  pngs.forEach((p, i) => writeFileSync(join(out, `${name}-${i + 1}.png`), p));
  console.log(name, 'pages', pageCount);
}
