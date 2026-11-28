import type { SheetView, TableJson } from '../contract.js';
import type { SheetSpec, Workbook } from './schemas.js';

/** Spreadsheet column letter for a 0-based index (0 → A, 26 → AA). */
export function colLetter(i: number): string {
  let n = i + 1;
  let s = '';
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

export function colIndex(letters: string): number {
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

/**
 * A tiny evaluator for the row formulas the schema allows: numbers, same-row cell refs
 * (C{r}), + - * / and parentheses, and SUM ROUND AVERAGE MIN MAX ABS. Used to cache formula
 * results in the XLSX (viewers that don't recalculate still show numbers) and for the app's
 * native table. Returns null when a referenced cell isn't a number.
 */
export function evalRowFormula(formula: string, row: (string | number | null)[]): number | null {
  const src = formula.replace(/^=/, '').replace(/\{r\}/g, '');
  let i = 0;
  const peek = () => src[i];
  const skip = () => {
    while (src[i] === ' ') i++;
  };
  const fail = (): never => {
    throw new Error('bad formula');
  };
  function args(): number[] {
    skip();
    if (src[i] !== '(') fail();
    i++;
    const out: number[] = [];
    skip();
    if (src[i] === ')') {
      i++;
      return out;
    }
    for (;;) {
      out.push(expr());
      skip();
      if (src[i] === ',') {
        i++;
        continue;
      }
      if (src[i] === ')') {
        i++;
        return out;
      }
      fail();
    }
  }
  function atom(): number {
    skip();
    const ch = peek();
    if (ch === '(') {
      i++;
      const v = expr();
      skip();
      if (src[i] !== ')') fail();
      i++;
      return v;
    }
    if (ch === '-') {
      i++;
      return -atom();
    }
    const num = /^\d+(?:\.\d+)?/.exec(src.slice(i));
    if (num) {
      i += num[0].length;
      return Number(num[0]);
    }
    const word = /^[A-Z]+/.exec(src.slice(i));
    if (!word) fail();
    const w = word![0];
    i += w.length;
    switch (w) {
      case 'SUM':
        return args().reduce((a, b) => a + b, 0);
      case 'AVERAGE': {
        const a = args();
        return a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
      }
      case 'MIN':
        return Math.min(...args());
      case 'MAX':
        return Math.max(...args());
      case 'ABS':
        return Math.abs(args()[0] ?? 0);
      case 'ROUND': {
        const [v = 0, d = 0] = args();
        const f = 10 ** d;
        return Math.round(v * f) / f;
      }
      default: {
        if (w.length > 2) fail();
        const v = row[colIndex(w)];
        if (typeof v !== 'number') throw new NonNumeric();
        return v;
      }
    }
  }
  function term(): number {
    let v = atom();
    for (;;) {
      skip();
      const op = peek();
      if (op !== '*' && op !== '/') return v;
      i++;
      const r = atom();
      v = op === '*' ? v * r : r === 0 ? NaN : v / r;
    }
  }
  function expr(): number {
    let v = term();
    for (;;) {
      skip();
      const op = peek();
      if (op !== '+' && op !== '-') return v;
      i++;
      const r = term();
      v = op === '+' ? v + r : v - r;
    }
  }
  try {
    const v = expr();
    skip();
    if (i !== src.length) return null;
    return Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : null;
  } catch {
    return null;
  }
}

class NonNumeric extends Error {}

/** Coerces cells to their column type: "$1,204.50" → 1204.5 for numeric columns, 25 → 0.25 for percent columns given in points. */
export function normalizeSheet(sheet: SheetSpec): SheetSpec {
  const numeric = (t: string) => t !== 'text' && t !== 'date';
  const rows = sheet.rows.map((r) =>
    r.map((cell, c) => {
      const col = sheet.columns[c]!;
      if (!numeric(col.type) || typeof cell !== 'string') return cell;
      const cleaned = cell.replace(/[\s,$€£¥%]|USD|EUR|GBP/gi, '');
      if (cleaned === '' || cleaned === '-') return null;
      const n = Number(cleaned.replace(/^\((.*)\)$/, '-$1'));
      return Number.isFinite(n) ? n : cell;
    }),
  );
  // Percent columns: fractions expected. If every value is above 1, they were given as points.
  sheet.columns.forEach((col, c) => {
    if (col.type !== 'percent') return;
    const vals = rows.map((r) => r[c]).filter((v): v is number => typeof v === 'number');
    if (vals.length && vals.every((v) => Math.abs(v) > 1)) for (const r of rows) if (typeof r[c] === 'number') r[c] = (r[c] as number) / 100;
  });
  return { ...sheet, rows };
}

export type ComputedSheet = SheetView & { spec: SheetSpec };

/** Applies row formulas and the totals row; the result feeds both the XLSX and the app. */
export function computeSheet(spec0: SheetSpec): ComputedSheet {
  const spec = normalizeSheet(spec0);
  const formulas: Record<string, string> = {};
  const rows = spec.rows.map((r, ri) => {
    const out = [...r];
    spec.columns.forEach((col, c) => {
      if (!col.formula) return;
      const excelRow = ri + 2;
      formulas[`${ri}:${c}`] = col.formula.replace(/\{r\}/g, String(excelRow));
      out[c] = evalRowFormula(col.formula, out);
    });
    return out;
  });
  const hasTotals = spec.columns.some((c) => c.total);
  let totals: (string | number | null)[] | null = null;
  if (hasTotals && rows.length) {
    totals = spec.columns.map((col, c) => {
      if (c === 0 && !col.total) return spec.totalsLabel ?? 'Total';
      if (!col.total) return null;
      const L = colLetter(c);
      formulas[`${rows.length}:${c}`] = `=SUM(${L}2:${L}${rows.length + 1})`;
      const sum = rows.reduce((s, r) => s + (typeof r[c] === 'number' ? (r[c] as number) : 0), 0);
      return Math.round(sum * 100) / 100;
    });
  }
  return {
    spec,
    name: spec.name,
    columns: spec.columns.map((c) => ({ header: c.header, type: c.type, ...(c.currency ? { currency: c.currency } : {}), ...(c.formula ? { formula: c.formula } : {}), ...(c.total ? { total: true } : {}) })),
    rows,
    totals,
    formulas,
  };
}

export function computeWorkbook(wb: Workbook): { title: string; sheets: ComputedSheet[] } {
  return { title: wb.title, sheets: wb.sheets.map(computeSheet) };
}

export function tableJson(computed: { title: string; sheets: ComputedSheet[] }): TableJson {
  return { title: computed.title, sheets: computed.sheets.map(({ spec: _s, ...v }) => v) };
}

/** Display text for a cell, matching the XLSX number formats. */
export function formatCell(v: string | number | null, type: SheetView['columns'][number]['type'], currency = 'USD', locale = 'en-US'): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'string') return v;
  try {
    switch (type) {
      case 'currency':
        return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(v);
      case 'percent':
        return new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 }).format(v);
      case 'integer':
        return new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(v);
      case 'number':
        return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(v);
      default:
        return String(v);
    }
  } catch {
    return String(v);
  }
}

/** CSV (RFC 4180) of one computed sheet, totals row included. */
export function sheetCsv(sheet: SheetView): string {
  const esc = (v: string | number | null) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [sheet.columns.map((c) => esc(c.header)).join(',')];
  for (const r of sheet.rows) lines.push(r.map(esc).join(','));
  if (sheet.totals) lines.push(sheet.totals.map(esc).join(','));
  return lines.join('\r\n') + '\r\n';
}
