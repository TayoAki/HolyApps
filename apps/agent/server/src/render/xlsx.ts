import ExcelJS from 'exceljs';
import { colLetter, type ComputedSheet } from './sheet.js';
import { BRAND } from './theme.js';

const SYMBOL: Record<string, string> = { USD: '$', EUR: '€', GBP: '£', JPY: '¥', CNY: '¥', AUD: 'A$', CAD: 'C$', SGD: 'S$', HKD: 'HK$', INR: '₹', NZD: 'NZ$', CHF: 'CHF ' };

export function numFmt(type: string, currency = 'USD'): string | undefined {
  switch (type) {
    case 'currency': {
      const sym = SYMBOL[currency];
      const dec = currency === 'JPY' ? '0' : '0.00';
      return sym ? `"${sym}"#,##${dec};-"${sym}"#,##${dec}` : `#,##${dec} "${currency}"`;
    }
    case 'percent':
      return '0.0%';
    case 'integer':
      return '#,##0';
    case 'number':
      return '#,##0.##';
    case 'date':
      return 'yyyy-mm-dd';
    default:
      return undefined;
  }
}

function toDate(v: string | number | null): Date | string | number | null {
  if (typeof v !== 'string') return v;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v.trim());
  return m ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))) : v;
}

const argb = (hex: string) => `FF${hex.replace('#', '').toUpperCase()}`;

/**
 * XLSX from computed sheets: header row frozen with an autofilter, column number formats,
 * row formulas and a SUM totals row written as real formulas with cached results.
 */
export async function renderXlsx(computed: { title: string; sheets: ComputedSheet[] }): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Offload';
  wb.title = computed.title;
  wb.created = new Date();
  for (const sheet of computed.sheets) {
    const ws = wb.addWorksheet(sheet.name, { views: [{ state: 'frozen', ySplit: 1, xSplit: 0 }], properties: { defaultRowHeight: 18 } });
    const cols = sheet.spec.columns;
    ws.columns = cols.map((c, i) => {
      const longest = Math.max(c.header.length, ...sheet.rows.slice(0, 200).map((r) => String(r[i] ?? '').length));
      const width = c.width ?? Math.min(48, Math.max(c.type === 'currency' ? 14 : 10, longest + 3));
      const fmt = numFmt(c.type, c.currency);
      return { header: c.header, key: `c${i}`, width, ...(fmt ? { style: { numFmt: fmt } } : {}) };
    });
    const header = ws.getRow(1);
    header.height = 22;
    header.eachCell((cell) => {
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, name: 'Calibri', size: 11 };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: argb(BRAND.ink) } };
      cell.alignment = { vertical: 'middle', horizontal: 'left' };
      cell.border = { bottom: { style: 'thin', color: { argb: argb(BRAND.ink) } } };
    });
    cols.forEach((c, i) => {
      if (c.type !== 'text' && c.type !== 'date') header.getCell(i + 1).alignment = { vertical: 'middle', horizontal: 'right' };
    });

    sheet.rows.forEach((r, ri) => {
      const row = ws.getRow(ri + 2);
      r.forEach((v, ci) => {
        const cell = row.getCell(ci + 1);
        const f = sheet.formulas[`${ri}:${ci}`];
        if (f) cell.value = { formula: f.replace(/^=/, ''), result: v ?? undefined } as ExcelJS.CellFormulaValue;
        else cell.value = cols[ci]!.type === 'date' ? toDate(v) : v;
        if (ri % 2 === 1) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: argb(BRAND.zebra) } };
      });
      row.commit();
    });

    if (sheet.totals) {
      const tr = ws.getRow(sheet.rows.length + 2);
      sheet.totals.forEach((v, ci) => {
        const cell = tr.getCell(ci + 1);
        const f = sheet.formulas[`${sheet.rows.length}:${ci}`];
        cell.value = f ? ({ formula: f.replace(/^=/, ''), result: v ?? undefined } as ExcelJS.CellFormulaValue) : v;
        cell.font = { bold: true, name: 'Calibri', size: 11 };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: argb(BRAND.accentSoft) } };
        cell.border = { top: { style: 'medium', color: { argb: argb(BRAND.ink) } } };
      });
      tr.commit();
    }
    if (sheet.rows.length) ws.autoFilter = { from: 'A1', to: `${colLetter(cols.length - 1)}${sheet.rows.length + 1}` };

    if (sheet.spec.notes?.length) {
      let at = sheet.rows.length + (sheet.totals ? 4 : 3);
      for (const note of sheet.spec.notes) {
        const cell = ws.getCell(`A${at++}`);
        cell.value = note;
        cell.font = { italic: true, color: { argb: argb(BRAND.muted) }, name: 'Calibri', size: 10 };
      }
    }
  }
  const out = await wb.xlsx.writeBuffer();
  return Buffer.from(out as ArrayBuffer);
}
