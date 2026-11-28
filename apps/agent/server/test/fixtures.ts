import type { Source } from '../src/contract.js';

/** Model-shaped fixtures: what the fake model "writes" in tests, and samples for eyeballing renders. */

export const sampleSources: Source[] = [
  { n: 1, title: 'Linear pricing', url: 'https://linear.app/pricing', publisher: 'linear.app', quote: 'Business plan $16 per user per month, billed yearly.' },
  { n: 2, title: 'Notion plans', url: 'https://www.notion.com/pricing', publisher: 'notion.com', quote: 'Plus $10 per seat/month billed annually.' },
  { n: 3, title: 'Asana pricing and plans', url: 'https://asana.com/pricing', publisher: 'asana.com', quote: 'Starter $10.99 per user per month billed annually.' },
];

export const sampleChart = {
  title: 'Price per seat (USD / month, yearly billing)',
  kind: 'bar' as const,
  labels: ['Notion', 'Asana', 'Linear'],
  series: [{ name: 'Price', values: [10, 10.99, 16] }],
  unit: 'USD',
};

export const sampleDoc = {
  title: 'Project management tools: Q4 brief',
  subtitle: 'Pricing and positioning for a 12-person agency',
  summary: 'Notion and Asana are the cheapest per seat at about $10. Linear costs more but is built for software teams. For a 12-person agency, Notion Plus is the best value.',
  sections: [
    {
      heading: 'What we compared',
      blocks: [
        { type: 'paragraph', text: 'We compared the published yearly prices of three tools that small agencies use to plan work.', sourceIds: [1, 2, 3] },
        {
          type: 'kpis',
          items: [
            { label: 'Cheapest seat', value: '$10' },
            { label: 'Tools compared', value: '3' },
            { label: 'Yearly cost, 12 seats', value: '$1,440' },
          ],
        },
      ],
    },
    {
      heading: 'Prices',
      blocks: [
        {
          type: 'table',
          caption: 'Published prices, billed yearly',
          columns: ['Tool', 'Plan', 'Per seat / month', '12 seats / year'],
          rows: [
            ['Notion', 'Plus', 10, 1440],
            ['Asana', 'Starter', 10.99, 1582.56],
            ['Linear', 'Business', 16, 2304],
          ],
        },
        { type: 'chart', chartId: 'c1', caption: 'Notion and Asana are within a dollar of each other.' },
        {
          type: 'bullets',
          items: [
            { text: 'Notion Plus is $10 per seat billed annually.', sourceIds: [2] },
            { text: 'Asana Starter is $10.99 per user billed annually.', sourceIds: [3] },
            { text: 'Linear Business is $16 per user billed yearly.', sourceIds: [1] },
          ],
        },
      ],
    },
    {
      heading: 'Recommendation',
      blocks: [{ type: 'callout', title: 'Go with Notion Plus', text: 'It is the cheapest per seat and covers docs and tasks in one place, which suits client work.' }],
    },
  ],
};

export const sampleWorkbook = {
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
      rows: [
        ['2026-11-18', 'Blue Bottle Coffee', 'Meals', 18.5, 1.62, null],
        ['2026-11-19', 'Lyft', 'Travel', 41.2, 0, null],
        ['2026-11-20', 'Staples', 'Office', '$141.90', 11.38, null],
      ],
      totalsLabel: 'Total',
      notes: ['Read from 3 receipt photos on 28 Nov 2026.'],
    },
  ],
};

export const sampleDeck = {
  title: 'Choosing a project tool',
  subtitle: 'A 10-minute read-out for the leadership meeting',
  theme: 'paper' as const,
  slides: [
    { layout: 'title', title: 'Choosing a project tool for 2027', subtitle: 'Recommendation for the leadership meeting · Dec 2026' },
    { layout: 'bullets', title: 'Why we are switching', bullets: ['Work is spread across email, Sheets and three chat apps', 'Nobody can see who is doing what this week', 'Client deadlines slipped twice in October'] },
    { layout: 'stat', title: 'The numbers', stats: [{ value: '$10', label: 'Cheapest seat per month' }, { value: '12', label: 'People on the team' }, { value: '$1,440', label: 'Yearly cost on Notion Plus' }] },
    { layout: 'chart', title: 'Price per seat', chartId: 'c1' },
    { layout: 'two_column', title: 'Notion vs Linear', left: { heading: 'Notion', bullets: ['Docs and tasks together', '$10 per seat'] }, right: { heading: 'Linear', bullets: ['Fast issue tracking', '$16 per seat'] } },
    { layout: 'table', title: 'Side by side', columns: ['Tool', 'Seat', '12 seats/yr'], rows: [['Notion', 10, 1440], ['Asana', 10.99, 1582.56], ['Linear', 16, 2304]] },
    { layout: 'quote', title: 'What the team said', quote: 'I just want one place to see what is due this week.', attribution: 'Account manager' },
  ],
};

/** A small PNG receipt-like image (1×1 white) for upload tests. */
export const tinyPng = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==', 'base64');

/** The sample document without its chart (for runs that don't draw one). */
export const plainDoc = { ...sampleDoc, sections: sampleDoc.sections.map((s) => ({ ...s, blocks: s.blocks.filter((b) => b.type !== 'chart') })) };
