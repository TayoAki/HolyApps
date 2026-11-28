import type { Slide } from './schemas.js';

/** Inches on a 13.333 × 7.5 in (16:9) slide. */
export type Box = { x: number; y: number; w: number; h: number };

export type SlideLayout = {
  dark: boolean;
  title: Box;
  subtitle?: Box;
  subtitleSize: number;
  accentBar?: Box;
  body?: Box;
  bodySize: number;
  bulletGap: number;
  cols?: Box[];
  footer?: Box;
};

export const SLIDE_W = 13.333;
export const SLIDE_H = 7.5;
const M = 0.75;

/** Title size that keeps long titles on two lines at most. */
export function fitTitle(title: string, layout: Slide['layout']): number {
  const n = title.length;
  if (layout === 'title') return n > 70 ? 34 : n > 45 ? 40 : 46;
  if (layout === 'section') return n > 60 ? 32 : 40;
  return n > 75 ? 22 : n > 50 ? 26 : 30;
}

export function bulletSize(bullets: string[] | undefined): number {
  const count = bullets?.length ?? 0;
  const longest = Math.max(0, ...(bullets ?? []).map((b) => b.length));
  if (count <= 3 && longest < 90) return 22;
  if (count <= 5 && longest < 120) return 19;
  return 16;
}

/** Where everything goes on each slide layout. The PPTX and the PDF twin both use this. */
export function deckLayout(slide: Slide, index: number, _total: number): SlideLayout {
  const content = { x: M, y: 1.75, w: SLIDE_W - 2 * M, h: SLIDE_H - 1.75 - 0.85 };
  const footer = { x: M, y: SLIDE_H - 0.5, w: SLIDE_W - 2 * M, h: 0.3 };
  switch (slide.layout) {
    case 'title':
      return {
        dark: true,
        accentBar: { x: M, y: 2.35, w: 1.0, h: 0.08 },
        title: { x: M, y: 2.6, w: SLIDE_W - 2 * M - 1, h: 1.9 },
        subtitle: { x: M, y: 4.75, w: SLIDE_W - 2 * M - 2, h: 1.0 },
        subtitleSize: 20,
        bodySize: 18,
        bulletGap: 8,
      };
    case 'section':
      return {
        dark: false,
        accentBar: { x: M, y: 2.9, w: 0.8, h: 0.07 },
        title: { x: M, y: 3.15, w: SLIDE_W - 2 * M, h: 1.4 },
        subtitle: { x: M, y: 4.6, w: SLIDE_W - 2 * M, h: 0.8 },
        subtitleSize: 18,
        bodySize: 18,
        bulletGap: 8,
        footer,
      };
    case 'two_column': {
      const gap = 0.4;
      const w = (content.w - gap) / 2;
      const most = Math.max(slide.left?.bullets.length ?? 1, slide.right?.bullets.length ?? 1);
      const h = Math.min(content.h, 1.3 + most * 0.62);
      return {
        dark: false,
        title: { x: M, y: 0.55, w: content.w, h: 1.0 },
        subtitleSize: 16,
        bodySize: 16,
        bulletGap: 6,
        cols: [
          { x: M, y: content.y, w, h },
          { x: M + w + gap, y: content.y, w, h },
        ],
        footer,
      };
    }
    case 'stat': {
      const n = Math.max(1, Math.min(4, slide.stats?.length ?? 1));
      const gap = 0.35;
      const w = (content.w - gap * (n - 1)) / n;
      return {
        dark: false,
        title: { x: M, y: 0.55, w: content.w, h: 1.0 },
        subtitle: { x: M, y: 5.6, w: content.w, h: 0.8 },
        subtitleSize: 16,
        bodySize: 16,
        bulletGap: 6,
        cols: Array.from({ length: n }, (_, i) => ({ x: M + i * (w + gap), y: 2.2, w, h: 2.6 })),
        footer,
      };
    }
    case 'quote':
      return { dark: index === 0, title: { x: M, y: 0.55, w: content.w, h: 1.0 }, subtitleSize: 16, body: { x: M + 0.6, y: 2.0, w: content.w - 1.2, h: 3.9 }, bodySize: 28, bulletGap: 6, footer };
    case 'table':
    case 'chart':
      return { dark: false, title: { x: M, y: 0.55, w: content.w, h: 1.0 }, subtitleSize: 16, body: content, bodySize: 14, bulletGap: 6, footer };
    case 'bullets':
    default:
      return {
        dark: false,
        title: { x: M, y: 0.55, w: content.w, h: 1.0 },
        subtitle: slide.subtitle ? { x: M, y: 1.45, w: content.w, h: 0.4 } : undefined,
        subtitleSize: 15,
        body: { ...content, y: slide.subtitle ? 2.0 : content.y },
        bodySize: bulletSize(slide.bullets),
        bulletGap: bulletSize(slide.bullets) > 18 ? 12 : 8,
        footer,
      };
  }
}
