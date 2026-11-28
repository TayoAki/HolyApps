import { z } from 'zod';

/**
 * table_ops: deterministic filter, sort, group and sum on rows (no code execution, no model).
 * The model either passes rows in or points at an uploaded spreadsheet.
 */
const Col = z.string().min(1).max(80);
export const TableOpSchema = z.discriminatedUnion('op', [
  z.object({ op: z.literal('filter'), column: Col, cmp: z.enum(['eq', 'ne', 'gt', 'gte', 'lt', 'lte', 'contains', 'empty', 'not_empty']), value: z.union([z.string(), z.number()]).optional() }),
  z.object({ op: z.literal('sort'), column: Col, dir: z.enum(['asc', 'desc']).default('asc') }),
  z.object({ op: z.literal('group'), by: z.array(Col).min(1).max(3), sum: z.array(Col).max(8).default([]), avg: z.array(Col).max(8).default([]), count: z.boolean().default(true) }),
  z.object({ op: z.literal('totals'), columns: z.array(Col).min(1).max(12) }),
  z.object({ op: z.literal('select'), columns: z.array(Col).min(1).max(20) }),
  z.object({ op: z.literal('limit'), n: z.number().int().min(1).max(1000) }),
  z.object({ op: z.literal('dedupe'), columns: z.array(Col).min(1).max(6) }),
]);
export type TableOp = z.infer<typeof TableOpSchema>;
type Cell = string | number | null;
export type OpTable = { columns: string[]; rows: Cell[][] };

export class TableOpError extends Error {}

function idx(t: OpTable, name: string): number {
  const i = t.columns.findIndex((c) => c.toLowerCase() === name.toLowerCase());
  if (i < 0) throw new TableOpError(`No column "${name}". Columns are: ${t.columns.join(', ')}`);
  return i;
}

const num = (v: Cell): number | null => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v.replace(/[$€£,\s]/g, ''))) ? Number(v.replace(/[$€£,\s]/g, '')) : null);
const round = (n: number) => Math.round(n * 100) / 100;

function cmp(a: Cell, b: Cell): number {
  const na = num(a);
  const nb = num(b);
  if (na !== null && nb !== null) return na - nb;
  return String(a ?? '').localeCompare(String(b ?? ''), undefined, { numeric: true, sensitivity: 'base' });
}

export function applyOps(input: OpTable, ops: TableOp[]): OpTable & { totals?: Record<string, number> } {
  let t: OpTable = { columns: [...input.columns], rows: input.rows.map((r) => [...r]) };
  let totals: Record<string, number> | undefined;
  for (const op of ops) {
    switch (op.op) {
      case 'filter': {
        const i = idx(t, op.column);
        t = {
          ...t,
          rows: t.rows.filter((r) => {
            const v = r[i] ?? null;
            switch (op.cmp) {
              case 'empty':
                return v === null || v === '';
              case 'not_empty':
                return !(v === null || v === '');
              case 'contains':
                return String(v ?? '').toLowerCase().includes(String(op.value ?? '').toLowerCase());
              case 'eq':
                return cmp(v, op.value ?? null) === 0;
              case 'ne':
                return cmp(v, op.value ?? null) !== 0;
              case 'gt':
                return cmp(v, op.value ?? null) > 0;
              case 'gte':
                return cmp(v, op.value ?? null) >= 0;
              case 'lt':
                return cmp(v, op.value ?? null) < 0;
              case 'lte':
                return cmp(v, op.value ?? null) <= 0;
            }
          }),
        };
        break;
      }
      case 'sort': {
        const i = idx(t, op.column);
        const dir = op.dir === 'desc' ? -1 : 1;
        t = { ...t, rows: [...t.rows].sort((a, b) => cmp(a[i] ?? null, b[i] ?? null) * dir) };
        break;
      }
      case 'group': {
        const by = op.by.map((c) => idx(t, c));
        const sums = op.sum.map((c) => idx(t, c));
        const avgs = op.avg.map((c) => idx(t, c));
        const groups = new Map<string, { key: Cell[]; n: number; sums: number[]; avgs: number[]; avgN: number[] }>();
        for (const r of t.rows) {
          const key = by.map((i) => r[i] ?? null);
          const k = JSON.stringify(key);
          const g = groups.get(k) ?? { key, n: 0, sums: sums.map(() => 0), avgs: avgs.map(() => 0), avgN: avgs.map(() => 0) };
          g.n++;
          sums.forEach((i, j) => (g.sums[j]! += num(r[i] ?? null) ?? 0));
          avgs.forEach((i, j) => {
            const v = num(r[i] ?? null);
            if (v !== null) {
              g.avgs[j]! += v;
              g.avgN[j]!++;
            }
          });
          groups.set(k, g);
        }
        t = {
          columns: [...op.by, ...op.sum.map((c) => `Sum of ${c}`), ...op.avg.map((c) => `Average of ${c}`), ...(op.count ? ['Count'] : [])],
          rows: [...groups.values()].map((g) => [...g.key, ...g.sums.map(round), ...g.avgs.map((s, j) => (g.avgN[j] ? round(s / g.avgN[j]!) : null)), ...(op.count ? [g.n] : [])]),
        };
        // Grand totals come with every grouping, so the model never adds the groups up in its head
        // (a live run once wrote $255,200 in a summary over groups that summed to $275,200).
        if (op.sum.length || op.count) {
          const all = [...groups.values()];
          totals = { ...(totals ?? {}) };
          op.sum.forEach((c, j) => (totals![`Sum of ${c}`] = round(all.reduce((s, g) => s + g.sums[j]!, 0))));
          if (op.count) totals.Count = all.reduce((s, g) => s + g.n, 0);
        }
        break;
      }
      case 'totals': {
        totals = {};
        for (const c of op.columns) {
          const i = idx(t, c);
          totals[t.columns[i]!] = round(t.rows.reduce((s, r) => s + (num(r[i] ?? null) ?? 0), 0));
        }
        break;
      }
      case 'select': {
        const is = op.columns.map((c) => idx(t, c));
        t = { columns: is.map((i) => t.columns[i]!), rows: t.rows.map((r) => is.map((i) => r[i] ?? null)) };
        break;
      }
      case 'limit':
        t = { ...t, rows: t.rows.slice(0, op.n) };
        break;
      case 'dedupe': {
        const is = op.columns.map((c) => idx(t, c));
        const seen = new Set<string>();
        t = {
          ...t,
          rows: t.rows.filter((r) => {
            const k = JSON.stringify(is.map((i) => String(r[i] ?? '').trim().toLowerCase()));
            if (seen.has(k)) return false;
            seen.add(k);
            return true;
          }),
        };
        break;
      }
    }
  }
  return totals ? { ...t, totals } : t;
}
