import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import { passageText } from '@/src/bible/db';
import { formatRef } from '@/src/bible/reference';
import { getNote, getRefs, getSections, getTranscript, listMarks, listNotes } from '@/src/db/repo';
import { formatClock, formatDate } from '@/src/lib/util';

export type ExportParts = { summary: boolean; scripture: boolean; questions: boolean; mine: boolean; transcript: boolean };
export const DEFAULT_PARTS: ExportParts = { summary: true, scripture: true, questions: true, mine: true, transcript: false };

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Markdown for one note, used for copy, share, .md export and "Export everything". */
export async function noteMarkdown(noteId: string, parts: ExportParts = DEFAULT_PARTS): Promise<string> {
  const note = await getNote(noteId);
  if (!note) return '';
  const [sections, refs, segs, marks] = await Promise.all([getSections(noteId), getRefs('note', noteId), parts.transcript ? getTranscript(noteId) : Promise.resolve([]), parts.mine ? listMarks(noteId) : Promise.resolve([])]);
  const L: string[] = [`# ${note.title}`, [note.preacher, note.church, formatDate(note.recorded_at, { year: 'numeric', month: 'long', day: 'numeric' })].filter(Boolean).join(' · '), ''];
  if (parts.summary) {
    if (note.big_idea) L.push('## Big idea', note.big_idea, '');
    if (sections.keyPoints.length) L.push('## Key points', ...sections.keyPoints.map((k, i) => `${i + 1}. ${k.text}`), '');
    if (sections.application.length) L.push('## Live it out', ...sections.application.map((a) => `- ${a}`), '');
  }
  if (parts.scripture && refs.length) {
    L.push('## Scripture (KJV)');
    for (const r of refs) L.push(`**${formatRef(r)}** ${await passageText(r)}`, '');
  }
  if (parts.questions && sections.questions.length) {
    L.push('## Reflect');
    for (const q of sections.questions) L.push(`- ${q}${sections.answers[q] ? `\n  > ${sections.answers[q]}` : ''}`);
    L.push('');
  }
  if (parts.summary && sections.prayer) L.push('## Prayer', sections.prayer, '');
  if (parts.mine) {
    if (marks.length) L.push('## My marks', ...marks.map((m) => `- ${formatClock(m.t_ms)} ${m.text ?? 'Marked moment'}`), '');
    if (note.my_notes) L.push('## My notes', note.my_notes, '');
    if (note.reflection) L.push('## My reflection', note.reflection, '');
  }
  if (parts.transcript && segs.length) L.push('## Transcript', ...segs.map((s) => `[${formatClock(s.start_ms)}] ${s.text}`), '');
  L.push('_Made with Kept_');
  return L.join('\n');
}

function markdownToHtml(md: string): string {
  const body = md
    .split('\n')
    .map((line) => {
      if (line.startsWith('# ')) return `<h1>${esc(line.slice(2))}</h1>`;
      if (line.startsWith('## ')) return `<h2>${esc(line.slice(3))}</h2>`;
      if (/^\d+\. /.test(line)) return `<p class="li">${esc(line)}</p>`;
      if (line.startsWith('- ')) return `<p class="li">• ${esc(line.slice(2))}</p>`;
      if (line.startsWith('  > ')) return `<blockquote>${esc(line.slice(4))}</blockquote>`;
      if (line.startsWith('_') && line.endsWith('_')) return `<p class="foot">${esc(line.slice(1, -1))}</p>`;
      if (!line.trim()) return '';
      return `<p>${esc(line).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')}</p>`;
    })
    .join('\n');
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    body{font-family:Georgia,serif;color:#1b1e1c;margin:40px;line-height:1.55;font-size:13pt}
    h1{font-size:24pt;margin:0 0 4px} h2{font-family:-apple-system,Helvetica,sans-serif;font-size:10pt;letter-spacing:.08em;text-transform:uppercase;color:#2c6a4e;margin-top:24px}
    p{margin:6px 0} .li{margin-left:8px} blockquote{margin:4px 0 8px 24px;color:#555;font-style:italic}
    .foot{color:#888;font-size:9pt;margin-top:32px}
  </style></head><body>${body}</body></html>`;
}

const safeName = (s: string) => s.replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-').slice(0, 60) || 'sermon';

export async function sharePdf(noteId: string, parts: ExportParts) {
  const note = await getNote(noteId);
  const md = await noteMarkdown(noteId, parts);
  const { uri } = await Print.printToFileAsync({ html: markdownToHtml(md) });
  const dest = new File(Paths.cache, `${safeName(note?.title ?? 'sermon')}.pdf`);
  if (dest.exists) dest.delete();
  await new File(uri).move(dest);
  await Sharing.shareAsync(dest.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'Share sermon notes' });
}

export async function shareMarkdown(noteId: string, parts: ExportParts) {
  const note = await getNote(noteId);
  const file = new File(Paths.cache, `${safeName(note?.title ?? 'sermon')}.md`);
  if (file.exists) file.delete();
  file.create();
  file.write(await noteMarkdown(noteId, parts));
  await Sharing.shareAsync(file.uri, { mimeType: 'text/markdown', dialogTitle: 'Export sermon notes' });
}

/** ACC-04 "Export everything": one Markdown file with every sermon (audio stays on the phone). */
export async function exportEverything(): Promise<number> {
  const notes = (await listNotes()).filter((n) => n.status === 'ready' || n.my_notes);
  const chunks: string[] = [`# Kept export · ${formatDate(Date.now(), { year: 'numeric', month: 'long', day: 'numeric' })}`, ''];
  for (const n of notes) chunks.push(await noteMarkdown(n.id, { summary: true, scripture: true, questions: true, mine: true, transcript: true }), '\n---\n');
  const file = new File(Paths.cache, `kept-export-${Date.now()}.md`);
  file.create();
  file.write(chunks.join('\n'));
  await Sharing.shareAsync(file.uri, { mimeType: 'text/markdown', dialogTitle: 'Export all sermons' });
  return notes.length;
}
