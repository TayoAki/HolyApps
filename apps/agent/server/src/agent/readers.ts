import ExcelJS from 'exceljs';
import mammoth from 'mammoth';
import { pdfText } from '../render/raster.js';

export type Table = { name: string; columns: string[]; rows: (string | number | null)[][] };

/** RFC 4180-ish CSV parser (quotes, escaped quotes, CRLF). */
export function parseCsv(text: string): string[][] {
  const out: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const src = text.replace(/^﻿/, '');
  const delim = (src.split('\n')[0] ?? '').split(';').length > (src.split('\n')[0] ?? '').split(',').length ? ';' : ',';
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]!;
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += ch;
    } else if (ch === '"' && field === '') quoted = true;
    else if (ch === delim) {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(field);
      if (row.some((f) => f !== '')) out.push(row);
      row = [];
      field = '';
    } else field += ch;
  }
  if (field !== '' || row.length) {
    row.push(field);
    if (row.some((f) => f !== '')) out.push(row);
  }
  return out;
}

export function coerce(v: string): string | number | null {
  const t = v.trim();
  if (t === '') return null;
  const n = Number(t.replace(/[$€£¥,\s]/g, '').replace(/^\((.*)\)$/, '-$1'));
  return /^[\s$€£¥(+\-]*[\d,.]+\)?\s*$/.test(t) && Number.isFinite(n) ? n : t;
}

export function csvTable(text: string, name = 'Sheet1'): Table {
  const rows = parseCsv(text);
  const [header = [], ...rest] = rows;
  return { name, columns: header.map((h, i) => h.trim() || `Column ${i + 1}`), rows: rest.map((r) => header.map((_, i) => coerce(r[i] ?? ''))) };
}

export async function xlsxTables(buf: Buffer, maxRows = 5000): Promise<Table[]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf as unknown as ExcelJS.Buffer);
  const out: Table[] = [];
  wb.eachSheet((ws) => {
    const rows: (string | number | null)[][] = [];
    ws.eachRow({ includeEmpty: false }, (row) => {
      if (rows.length > maxRows) return;
      const vals: (string | number | null)[] = [];
      const count = Math.max(row.cellCount, ws.columnCount);
      for (let c = 1; c <= count; c++) {
        const v = row.getCell(c).value as unknown;
        if (v === null || v === undefined) vals.push(null);
        else if (typeof v === 'number' || typeof v === 'string') vals.push(v);
        else if (v instanceof Date) vals.push(v.toISOString().slice(0, 10));
        else if (typeof v === 'object' && v && 'result' in v) vals.push((v as { result: number | string | null }).result ?? null);
        else if (typeof v === 'object' && v && 'richText' in v) vals.push((v as { richText: { text: string }[] }).richText.map((r) => r.text).join(''));
        else if (typeof v === 'object' && v && 'text' in v) vals.push(String((v as { text: string }).text));
        else vals.push(String(v));
      }
      rows.push(vals);
    });
    const [header = [], ...rest] = rows;
    out.push({ name: ws.name, columns: header.map((h, i) => (h === null ? `Column ${i + 1}` : String(h))), rows: rest });
  });
  return out;
}

export async function docxText(buf: Buffer): Promise<string> {
  const r = await mammoth.extractRawText({ buffer: buf });
  return r.value.replace(/\n{3,}/g, '\n\n').trim();
}

export async function pdfPlainText(buf: Buffer): Promise<{ text: string; pages: number }> {
  const r = await pdfText(buf);
  return { text: r.pages.map((p, i) => `--- page ${i + 1} ---\n${p}`).join('\n\n'), pages: r.pageCount };
}

export function tableAsText(t: Table, maxRows = 200): string {
  const lines = [t.columns.join(' | ')];
  for (const r of t.rows.slice(0, maxRows)) lines.push(r.map((v) => (v === null ? '' : String(v))).join(' | '));
  if (t.rows.length > maxRows) lines.push(`… ${t.rows.length - maxRows} more rows (use table_ops with this fileId to work on all of them)`);
  return lines.join('\n');
}
