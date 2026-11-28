import type { Source } from '../contract.js';
import type { Block, Doc } from './schemas.js';

const cite = (ids?: number[]) => (ids?.length ? ' ' + ids.map((n) => `[${n}]`).join('') : '');
const cell = (v: string | number | null) => (v === null || v === undefined ? '' : String(v).replace(/\|/g, '\\|').replace(/\n/g, ' '));

function block(b: Block): string {
  switch (b.type) {
    case 'paragraph':
      return b.text + cite(b.sourceIds);
    case 'bullets':
      return b.items.map((i, n) => `${b.ordered ? `${n + 1}.` : '-'} ${i.text}${cite(i.sourceIds)}`).join('\n');
    case 'table':
      return [
        ...(b.caption ? [`*${b.caption}*`, ''] : []),
        `| ${b.columns.map(cell).join(' | ')} |`,
        `| ${b.columns.map(() => '---').join(' | ')} |`,
        ...b.rows.map((r) => `| ${r.map(cell).join(' | ')} |`),
      ].join('\n');
    case 'callout':
      return `> ${b.title ? `**${b.title}** ` : ''}${b.text}`;
    case 'kpis':
      return b.items.map((k) => `- **${k.value}** ${k.label}`).join('\n');
    case 'chart':
      return b.caption ? `*Chart: ${b.caption}*` : '';
  }
}

/** Markdown version of a document (the `md` output, and "Copy all" in the viewer). */
export function docMarkdown(doc: Doc, sources: Source[]): string {
  const parts = [`# ${doc.title}`];
  if (doc.subtitle) parts.push(`_${doc.subtitle}_`);
  if (doc.summary) parts.push(`> ${doc.summary}`);
  for (const s of doc.sections) {
    parts.push(`## ${s.heading}`);
    for (const b of s.blocks) {
      const md = block(b);
      if (md) parts.push(md);
    }
  }
  if (sources.length) {
    parts.push('## Sources');
    parts.push(sources.map((s) => `${s.n}. [${s.title}](${s.url})${s.publisher ? ` · ${s.publisher}` : ''}`).join('\n'));
  }
  return parts.join('\n\n') + '\n';
}
