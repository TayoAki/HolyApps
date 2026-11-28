import type { ChatRequest, ChatResult, ModelClient, ToolCallMsg } from './client.js';

/**
 * DEMO_MODEL=true (development only): a scripted, offline stand-in for the model, so the app
 * can be driven end to end without spending. It plans from keywords, "reads" inputs, and
 * renders real files through the same tools. Prompt words switch on edge cases:
 * "ask me" → a question, "expensive" → the over-estimate approval, "fail" → a failure.
 */
let seq = 0;
const call = (name: string, args: Record<string, unknown>): ToolCallMsg => ({ id: `demo_${++seq}`, type: 'function', function: { name, arguments: JSON.stringify(args) } });

const RECEIPTS = [
  { merchant: 'Blue Bottle Coffee', date: '2026-11-18', category: 'Meals', subtotal: 18.5, tax: 1.62, total: 20.12 },
  { merchant: 'Lyft', date: '2026-11-19', category: 'Travel', subtotal: 41.2, tax: 0, total: 41.2 },
  { merchant: 'Staples', date: '2026-11-20', category: 'Office', subtotal: 141.9, tax: 11.38, total: 153.28 },
];

const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(t);
      reject(new Error('aborted'));
    });
  });

function text(m: ChatRequest['messages'][number] | undefined): string {
  if (!m) return '';
  return typeof m.content === 'string' ? m.content : JSON.stringify(m.content ?? '');
}

export class DemoModel implements ModelClient {
  readonly configured = true;
  private visionN = 0;

  constructor(private readonly delayMs = 1200) {}

  async chat(req: ChatRequest): Promise<ChatResult> {
    const out = (content: string | null, toolCalls: ToolCallMsg[] = [], costUsd = 0.004): ChatResult => ({
      content,
      toolCalls,
      annotations: [],
      citations: [],
      finishReason: toolCalls.length ? 'tool_calls' : 'stop',
      model: `demo/${req.ctx.purpose}`,
      usage: { inTokens: 1000, outTokens: 300, costUsd },
    });
    switch (req.ctx.purpose) {
      case 'plan':
        await wait(600, req.signal);
        return out(JSON.stringify(this.plan(text(req.messages[1]))), [], 0.003);
      case 'vision':
        await wait(400, req.signal);
        {
          const r = RECEIPTS[this.visionN++ % 3]!;
          return out(`${r.merchant.toUpperCase()}\nTOTAL $${r.total.toFixed(2)}\nRECEIPT_JSON: ${JSON.stringify({ ...r, currency: 'USD', tip: 0 })}`, [], 0.0005);
        }
      case 'web_search':
        await wait(700, req.signal);
        return {
          ...out('Prices have risen about 8% since 2024 [1]; three brands hold most of the market [2].', [], 0.006),
          annotations: [
            { type: 'url_citation', url_citation: { url: 'https://example.com/market-report-2026', title: 'Market report 2026', content: 'Prices rose about 8% since 2024.' } },
            { type: 'url_citation', url_citation: { url: 'https://example.org/brands', title: 'Top brands by share', content: 'Three brands hold 61% of sales.' } },
          ],
        };
      case 'voice':
        return out('Turn these receipts into an expense sheet with a one page summary', [], 0.0002);
      case 'page_compress':
      case 'file_compress':
        return out(text(req.messages[1]).slice(0, 4000), [], 0.0005);
      default:
        await wait(this.delayMs, req.signal);
        return this.run(req, out);
    }
  }

  private plan(user: string) {
    const p = user.toLowerCase();
    if (/email (my|someone|the)|book a|buy /.test(p)) {
      return { title: 'Not something Offload can do', steps: [], outputs: [], clarify: [], language: 'en', refusal: { reason: "Offload can't send emails or buy things for you. It makes files you can send yourself.", suggestions: ['Draft the email as a Word file', 'Make a comparison table of the options'] } };
    }
    const zh = /[一-鿿]/.test(user);
    const deck = /slide|deck|pitch|presentation/.test(p);
    const sheet = /spreadsheet|excel|xlsx|csv|expense|receipt|budget|table/.test(p);
    const title = user.replace(/^Task from the user:\s*/i, '').split('\n')[0]!.slice(0, 50) || 'Your task';
    const outputs = deck ? [{ kind: 'pptx', name: 'Deck' }] : sheet ? [{ kind: 'xlsx', name: 'Sheet' }, { kind: 'pdf', name: 'Summary' }] : [{ kind: 'pdf', name: 'Report' }];
    return {
      title,
      steps: [
        /attached files/i.test(user) ? { title: 'Read the attached files', kind: 'read', count: 3, source: 'file' } : { title: 'Search the web', kind: 'search', count: 2, source: null },
        { title: 'Work out the key points', kind: 'analyze', count: 1, source: null },
        { title: deck ? 'Write the slides' : 'Write it up', kind: 'write', count: 0.5, source: null },
        { title: 'Build the files', kind: 'render', count: outputs.length, source: null },
      ],
      outputs,
      clarify: /currency/.test(p) ? [{ question: 'Which currency?', options: ['USD', 'EUR', 'GBP'] }] : [],
      language: zh ? 'zh-Hans' : 'en',
      refusal: null,
    };
  }

  private run(req: ChatRequest, out: (c: string | null, t?: ToolCallMsg[], usd?: number) => ChatResult): ChatResult {
    const system = text(req.messages[0]);
    const task = text(req.messages[1]);
    const p = task.toLowerCase();
    const turns = req.messages.filter((m) => m.role === 'assistant').length;
    const files = [...task.matchAll(/- (fil_[a-z0-9]+): (.+?) \(/g)].map((m) => ({ id: m[1]!, name: m[2]! }));
    const outputs = [...system.matchAll(/Files to deliver: (.+)/g)][0]?.[1]?.split(', ') ?? ['Report.pdf'];
    const toolText = req.messages.filter((m) => m.role === 'tool').map(text).join('\n');
    const forced = req.toolChoice === 'required';
    const asked = req.messages.some((m) => m.role === 'assistant' && JSON.stringify(m).includes('ask_user'));
    if (!forced && turns === 0) {
      if (files.length) return out(null, files.map((f) => call('read_file', { fileId: f.id, step: 1 })));
      return out(null, [call('web_search', { query: task.replace(/^Task: /, '').split('\n')[0]!.slice(0, 80), step: 1 })]);
    }
    if (!forced && turns === 1) {
      if (/\bfail\b/.test(p)) return out(null, [call('report_problem', { reason: 'input_unreadable', message: "Couldn't read 2 of the 3 receipts (too blurry)." })]);
      if (/ask me/.test(p) && !asked) return out(null, [call('ask_user', { question: 'Which currency should totals be in?', options: ['USD', 'EUR', 'GBP'], default: 'USD', step: 2 })]);
      if (/expensive/.test(p)) return out(null, [call('table_ops', { columns: ['x'], rows: [[1]], ops: [{ op: 'totals', columns: ['x'] }], step: 2 })], 0.12);
    }
    const made = req.messages.filter((m) => m.role === 'tool' && /Rendered|Updated/.test(text(m))).length;
    if (made < outputs.length) {
      const name = outputs[made]!;
      const step = 4;
      const receipts = [...toolText.matchAll(/RECEIPT_JSON: (\{[^\n]*\})/g)].map((m) => JSON.parse(m[1]!) as (typeof RECEIPTS)[number]);
      const rows = (receipts.length ? receipts : RECEIPTS).map((r) => [r.date, r.merchant, r.category, r.subtotal, r.tax, null]);
      const total = (receipts.length ? receipts : RECEIPTS).reduce((s, r) => s + r.total, 0);
      if (name.endsWith('.xlsx')) {
        return out(null, [
          call('make_xlsx', {
            name,
            step,
            workbook: {
              title: 'Expenses',
              sheets: [
                {
                  name: 'Expenses',
                  columns: [
                    { header: 'Date', type: 'date' },
                    { header: 'Merchant', type: 'text' },
                    { header: 'Category', type: 'text' },
                    { header: 'Subtotal', type: 'currency', currency: 'USD', total: true },
                    { header: 'Tax', type: 'currency', currency: 'USD', total: true },
                    { header: 'Total', type: 'currency', currency: 'USD', total: true, formula: '=D{r}+E{r}' },
                  ],
                  rows,
                  totalsLabel: 'Total',
                  notes: [`Read from ${rows.length} receipts.`],
                },
              ],
            },
          }),
        ]);
      }
      if (name.endsWith('.pptx')) {
        return out(null, [
          call('make_pptx', {
            name,
            step,
            deck: {
              title: 'Q4 update',
              theme: 'paper',
              slides: [
                { layout: 'title', title: 'Q4 update', subtitle: 'Wins, numbers and next steps' },
                { layout: 'bullets', title: 'What went well', bullets: ['Revenue up 12% on Q3', 'Two new enterprise clients', 'Support replies under 2 hours'] },
                { layout: 'stat', title: 'The numbers', stats: [{ value: '$1.2M', label: 'Quarterly revenue' }, { value: '+12%', label: 'vs Q3' }, { value: '94', label: 'NPS' }] },
                { layout: 'two_column', title: 'Risks and asks', left: { heading: 'Risks', bullets: ['Hiring is slow', 'One large renewal in January'] }, right: { heading: 'Asks', bullets: ['Approve two hires', 'Budget for the January event'] } },
                { layout: 'bullets', title: 'Next quarter', bullets: ['Launch the self-serve plan', 'Close the January renewal', 'Hire two engineers'] },
              ],
            },
          }),
        ]);
      }
      const sourced = /Sources \(cite by number\)/.test(toolText);
      const doc = receipts.length || /expense|receipt/.test(p)
        ? {
            title: 'Expenses summary',
            summary: `${rows.length} receipts from 18 to 20 November total $${total.toFixed(2)}. Office supplies were the largest share.`,
            sections: [
              { heading: 'By category', blocks: [{ type: 'table', columns: ['Category', 'Total'], rows: (receipts.length ? receipts : RECEIPTS).map((r) => [r.category, r.total]) }] },
              { heading: 'Notes', blocks: [{ type: 'bullets', items: [{ text: 'All receipts are in USD.' }, { text: 'Tax is listed separately where the receipt shows it.' }] }] },
            ],
          }
        : {
            title: task.replace(/^Task: /, '').split('\n')[0]!.slice(0, 80),
            summary: 'Prices have risen about 8% since 2024 and three brands hold most of the market.',
            sections: [
              { heading: 'What changed', blocks: [{ type: 'paragraph', text: 'Prices rose about 8% since 2024.', ...(sourced ? { sourceIds: [1] } : {}) }, { type: 'kpis', items: [{ label: 'Price change since 2024', value: '+8%' }, { label: 'Share of top 3 brands', value: '61%' }] }] },
              { heading: 'Who leads', blocks: [{ type: 'paragraph', text: 'Three brands hold 61% of sales.', ...(sourced ? { sourceIds: [2] } : {}) }] },
              { heading: 'Recommendation', blocks: [{ type: 'callout', text: 'Focus on the mid-price segment, where growth is fastest.' }] },
            ],
          };
      const tool = name.endsWith('.docx') ? 'make_docx' : name.endsWith('.md') ? 'make_md' : 'make_pdf';
      return out(null, [call(tool, { name, step, doc })]);
    }
    const headline = /expense|receipt/.test(p) || /RECEIPT_JSON/.test(toolText) ? '3 receipts · $214.60 total' : /slide|deck/.test(p) ? '5 slides · revenue up 12%' : '2 sources · prices up 8% since 2024';
    return out(null, [call('finish', { headline, followUps: ['Add a chart of totals by category', 'Make it one page', 'Translate to 中文'] })]);
  }
}
