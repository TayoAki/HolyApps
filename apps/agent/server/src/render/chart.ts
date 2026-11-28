import { Resvg } from '@resvg/resvg-js';
import * as vega from 'vega';
import * as vl from 'vega-lite';
import type { ChartSpec } from './schemas.js';
import { BRAND } from './theme.js';

/**
 * make_chart: the model gives a small structured chart; this builds the Vega-Lite spec in
 * code (so the model can't inject data URLs or odd marks), renders SVG with Vega and turns
 * it into a PNG with resvg.
 */
export function vegaLiteSpec(c: ChartSpec, width = 560, height = 300): vl.TopLevelSpec {
  const values = c.series.flatMap((s, si) => c.labels.map((label, li) => ({ label, series: s.name, value: s.values[li] ?? 0, order: li, so: si })));
  const multi = c.series.length > 1;
  const unit = c.unit ? ` (${c.unit})` : '';
  const yTitle = c.yTitle ?? (c.unit ? c.unit : null);
  const color = multi
    ? { field: 'series', type: 'nominal' as const, title: null, scale: { range: [...BRAND.chart] }, legend: { orient: 'bottom' as const, labelFontSize: 12 } }
    : { value: BRAND.accent };
  const config = {
    font: 'Inter',
    view: { stroke: null },
    title: { fontSize: 15, fontWeight: 600 as const, anchor: 'start' as const, color: BRAND.ink, offset: 12 },
    axis: { labelFontSize: 11, titleFontSize: 11, labelColor: BRAND.muted, titleColor: BRAND.muted, gridColor: '#ECEBE6', domainColor: '#D5D4CE', tickColor: '#D5D4CE' },
    legend: { labelColor: BRAND.body },
    background: '#FFFFFF',
    padding: 16,
  };
  const base = { $schema: 'https://vega.github.io/schema/vega-lite/v6.json', width, height, title: c.title, data: { values }, config } as const;
  const sortByOrder = { field: 'order', order: 'ascending' as const };
  switch (c.kind) {
    case 'pie':
      return {
        ...base,
        mark: { type: 'arc', innerRadius: Math.round(height * 0.22), padAngle: 0.01 },
        encoding: {
          theta: { field: 'value', type: 'quantitative', stack: true },
          color: { field: 'label', type: 'nominal', title: null, sort: null, scale: { range: [...BRAND.chart] }, legend: { orient: 'right', labelFontSize: 12 } },
          order: { field: 'order' },
          tooltip: [{ field: 'label' }, { field: 'value', title: `Value${unit}` }],
        },
      } as vl.TopLevelSpec;
    case 'line':
      return {
        ...base,
        mark: { type: 'line', point: { size: 40 }, strokeWidth: 2.5 },
        encoding: {
          x: { field: 'label', type: 'ordinal', title: null, sort: sortByOrder, axis: { labelAngle: 0 } },
          y: { field: 'value', type: 'quantitative', title: yTitle },
          color,
        },
      } as vl.TopLevelSpec;
    case 'horizontal_bar':
      return {
        ...base,
        mark: { type: 'bar', cornerRadiusEnd: 3 },
        encoding: {
          y: { field: 'label', type: 'nominal', title: null, sort: sortByOrder },
          x: { field: 'value', type: 'quantitative', title: yTitle },
          ...(multi ? { yOffset: { field: 'series' } } : {}),
          color,
        },
      } as vl.TopLevelSpec;
    case 'stacked_bar':
    case 'bar':
    default:
      return {
        ...base,
        mark: { type: 'bar', cornerRadiusEnd: 3 },
        encoding: {
          x: { field: 'label', type: 'nominal', title: null, sort: sortByOrder, axis: { labelAngle: c.labels.length > 6 ? -35 : 0 } },
          y: { field: 'value', type: 'quantitative', title: yTitle, ...(c.kind === 'stacked_bar' ? { stack: 'zero' as const } : { stack: null }) },
          ...(multi && c.kind === 'bar' ? { xOffset: { field: 'series' } } : {}),
          color,
        },
      } as vl.TopLevelSpec;
  }
}

export async function renderChartSvg(c: ChartSpec, width?: number, height?: number): Promise<string> {
  const compiled = vl.compile(vegaLiteSpec(c, width, height)).spec;
  const view = new vega.View(vega.parse(compiled), { renderer: 'none' });
  try {
    return await view.toSVG();
  } finally {
    view.finalize();
  }
}

export function svgToPng(svg: string, opts: { scale?: number; fontFiles?: string[] } = {}): Buffer {
  const r = new Resvg(svg, {
    fitTo: { mode: 'zoom', value: opts.scale ?? 2 },
    font: { loadSystemFonts: true, defaultFontFamily: 'Inter', ...(opts.fontFiles?.length ? { fontFiles: opts.fontFiles } : {}) },
    background: '#FFFFFF',
  });
  return Buffer.from(r.render().asPng());
}

export async function renderChart(c: ChartSpec, fontFiles?: string[]): Promise<{ png: Buffer; svg: string; width: number; height: number }> {
  const svg = await renderChartSvg(c);
  const m = /<svg[^>]*width="([\d.]+)"[^>]*height="([\d.]+)"/.exec(svg);
  const width = m ? Number(m[1]) : 592;
  const height = m ? Number(m[2]) : 360;
  return { png: svgToPng(svg, { scale: 2, ...(fontFiles ? { fontFiles } : {}) }), svg, width, height };
}
