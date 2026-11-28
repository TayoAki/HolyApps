import { z } from 'zod';

/**
 * The structures the model writes. Renderers only ever see validated values, so files look
 * the same every time and bad output fails here (and goes back to the model) instead of
 * producing a broken file.
 */

const Cell = z.union([z.string().max(600), z.number(), z.null()]);
const SourceIds = z.array(z.number().int().positive()).max(8).optional();

export const InlineSchema = z.object({ text: z.string().min(1).max(2000), sourceIds: SourceIds });

export const BlockSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('paragraph'), text: z.string().min(1).max(5000), sourceIds: SourceIds }),
  z.object({ type: z.literal('bullets'), ordered: z.boolean().optional(), items: z.array(InlineSchema).min(1).max(40) }),
  z
    .object({
      type: z.literal('table'),
      caption: z.string().max(200).optional(),
      columns: z.array(z.string().min(1).max(80)).min(1).max(12),
      rows: z.array(z.array(Cell)).min(1).max(300),
      totalRow: z.boolean().optional(),
    })
    .refine((t) => t.rows.every((r) => r.length === t.columns.length), { message: 'every table row must have exactly one cell per column' }),
  z.object({ type: z.literal('callout'), title: z.string().max(120).optional(), text: z.string().min(1).max(1500) }),
  z.object({ type: z.literal('kpis'), items: z.array(z.object({ label: z.string().min(1).max(60), value: z.string().min(1).max(40) })).min(1).max(6) }),
  z.object({ type: z.literal('chart'), chartId: z.string().min(1).max(40), caption: z.string().max(200).optional() }),
]);

export const SectionSchema = z.object({ heading: z.string().min(1).max(160), blocks: z.array(BlockSchema).min(1).max(60) });

export const DocSchema = z.object({
  title: z.string().min(1).max(160),
  subtitle: z.string().max(240).optional(),
  summary: z.string().max(1500).optional(),
  sections: z.array(SectionSchema).min(1).max(40),
});
export type Doc = z.infer<typeof DocSchema>;
export type Block = z.infer<typeof BlockSchema>;

/* ------------------------------------------------------------- workbook */

export const FORMULA_RE = /^=(?:[A-Z]{1,2}\{r\}|\d+(?:\.\d+)?|SUM|ROUND|AVERAGE|MIN|MAX|ABS|[+\-*/(), ])+$/;

export const ColumnSchema = z.object({
  header: z.string().min(1).max(60),
  type: z.enum(['text', 'number', 'integer', 'currency', 'percent', 'date']),
  currency: z
    .string()
    .regex(/^[A-Z]{3}$/)
    .optional(),
  width: z.number().min(4).max(80).optional(),
  /** Sum this column in the totals row. */
  total: z.boolean().optional(),
  /** Row formula with {r} for the row number, e.g. "=C{r}*D{r}". Cells in this column are computed. */
  formula: z.string().max(120).regex(FORMULA_RE, 'formula may only use column refs like C{r}, numbers, + - * / ( ) and SUM ROUND AVERAGE MIN MAX ABS').optional(),
});

export const SheetSchema = z
  .object({
    name: z
      .string()
      .min(1)
      .max(31)
      .regex(/^[^\[\]:*?/\\]+$/, 'sheet names cannot contain [ ] : * ? / \\'),
    columns: z.array(ColumnSchema).min(1).max(20),
    rows: z.array(z.array(Cell)).max(2000),
    totalsLabel: z.string().max(40).optional(),
    notes: z.array(z.string().max(300)).max(10).optional(),
  })
  .refine((s) => s.rows.every((r) => r.length === s.columns.length), { message: 'every row must have exactly one cell per column (use null for empty or formula cells)' });

export const WorkbookSchema = z
  .object({ title: z.string().min(1).max(120), sheets: z.array(SheetSchema).min(1).max(8) })
  .refine((w) => new Set(w.sheets.map((s) => s.name.toLowerCase())).size === w.sheets.length, { message: 'sheet names must be unique' });
export type Workbook = z.infer<typeof WorkbookSchema>;
export type SheetSpec = z.infer<typeof SheetSchema>;

/* ----------------------------------------------------------------- deck */

const Bullets = z.array(z.string().min(1).max(220)).min(1).max(7);

export const SlideSchema = z
  .object({
    layout: z.enum(['title', 'section', 'bullets', 'two_column', 'stat', 'table', 'chart', 'quote']),
    title: z.string().min(1).max(110),
    subtitle: z.string().max(200).optional(),
    bullets: Bullets.optional(),
    left: z.object({ heading: z.string().min(1).max(60), bullets: Bullets }).optional(),
    right: z.object({ heading: z.string().min(1).max(60), bullets: Bullets }).optional(),
    stats: z.array(z.object({ value: z.string().min(1).max(14), label: z.string().min(1).max(60) })).min(1).max(4).optional(),
    columns: z.array(z.string().min(1).max(40)).min(1).max(6).optional(),
    rows: z.array(z.array(Cell)).min(1).max(10).optional(),
    chartId: z.string().max(40).optional(),
    quote: z.string().max(300).optional(),
    attribution: z.string().max(80).optional(),
    notes: z.string().max(1500).optional(),
  })
  .superRefine((s, ctx) => {
    const need = (ok: boolean, msg: string) => ok || ctx.addIssue({ code: 'custom', message: `${s.layout} slide: ${msg}` });
    if (s.layout === 'bullets') need(!!s.bullets, 'needs bullets');
    if (s.layout === 'two_column') need(!!s.left && !!s.right, 'needs left and right');
    if (s.layout === 'stat') need(!!s.stats, 'needs stats');
    if (s.layout === 'table') need(!!s.columns && !!s.rows && s.rows.every((r) => r.length === s.columns!.length), 'needs columns and rows of the same width');
    if (s.layout === 'chart') need(!!s.chartId, 'needs chartId from make_chart');
    if (s.layout === 'quote') need(!!s.quote, 'needs quote');
  });

export const DeckSchema = z.object({
  title: z.string().min(1).max(120),
  subtitle: z.string().max(200).optional(),
  theme: z.enum(['slate', 'paper', 'cobalt']).default('paper'),
  slides: z.array(SlideSchema).min(1).max(25),
});
export type Deck = z.infer<typeof DeckSchema>;
export type Slide = z.infer<typeof SlideSchema>;

/* ---------------------------------------------------------------- chart */

export const ChartSchema = z
  .object({
    title: z.string().min(1).max(100),
    kind: z.enum(['bar', 'horizontal_bar', 'stacked_bar', 'line', 'pie']),
    labels: z.array(z.string().min(1).max(40)).min(1).max(24),
    series: z.array(z.object({ name: z.string().min(1).max(40), values: z.array(z.number()) })).min(1).max(5),
    unit: z.string().max(10).optional(),
    yTitle: z.string().max(40).optional(),
  })
  .refine((c) => c.series.every((s) => s.values.length === c.labels.length), { message: 'each series needs one value per label' })
  .refine((c) => c.kind !== 'pie' || c.series.length === 1, { message: 'a pie chart has exactly one series' });
export type ChartSpec = z.infer<typeof ChartSchema>;
