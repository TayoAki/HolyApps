import { svgToPng } from '../render/chart.js';
import type { FontPaths } from '../render/fonts.js';
import { renderDocPdf } from '../render/pdf.js';

/**
 * Sample inputs bundled with the server (ACT-06 "Use a sample"), so a first task never stalls
 * on finding a file. Receipts are drawn as images so the real vision path reads them.
 * Totals: $20.12 + $41.20 + $153.28 = $214.60.
 */
type Line = [string, string] | string;

function receiptSvg(o: { merchant: string; address: string; date: string; lines: Line[]; subtotal: string; tax: string; total: string; footer: string; tilt: number }): string {
  const W = 420;
  let y = 70;
  const rows: string[] = [];
  const text = (t: string, x: number, size = 15, anchor = 'start', weight = 400) => `<text x="${x}" y="${y}" font-family="DejaVu Sans Mono, monospace" font-size="${size}" text-anchor="${anchor}" font-weight="${weight}" fill="#222">${t.replace(/&/g, '&amp;')}</text>`;
  rows.push(text(o.merchant, W / 2, 22, 'middle', 700));
  y += 26;
  rows.push(text(o.address, W / 2, 13, 'middle'));
  y += 22;
  rows.push(text(o.date, W / 2, 13, 'middle'));
  y += 30;
  rows.push(`<line x1="30" x2="${W - 30}" y1="${y - 18}" y2="${y - 18}" stroke="#999" stroke-dasharray="4 4"/>`);
  for (const l of o.lines) {
    if (typeof l === 'string') rows.push(text(l, 34, 14));
    else {
      rows.push(text(l[0], 34, 14));
      rows.push(text(l[1], W - 34, 14, 'end'));
    }
    y += 24;
  }
  y += 6;
  rows.push(`<line x1="30" x2="${W - 30}" y1="${y - 18}" y2="${y - 18}" stroke="#999" stroke-dasharray="4 4"/>`);
  for (const [k, v, bold] of [['SUBTOTAL', o.subtotal, false], ['TAX', o.tax, false], ['TOTAL', o.total, true]] as const) {
    rows.push(text(k, 34, bold ? 17 : 14, 'start', bold ? 700 : 400));
    rows.push(text(v, W - 34, bold ? 17 : 14, 'end', bold ? 700 : 400));
    y += bold ? 30 : 24;
  }
  y += 14;
  rows.push(text(o.footer, W / 2, 12, 'middle'));
  const H = y + 40;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W + 80}" height="${H + 60}" viewBox="0 0 ${W + 80} ${H + 60}">
  <rect width="100%" height="100%" fill="#8a8f98"/>
  <g transform="translate(40 30) rotate(${o.tilt} ${W / 2} ${H / 2})">
    <rect width="${W}" height="${H}" fill="#fbfaf6" stroke="#ddd"/>
    ${rows.join('\n    ')}
  </g>
</svg>`;
}

export function sampleReceipts(fonts: FontPaths): { name: string; data: Buffer }[] {
  const files = [fonts.regular];
  return [
    {
      name: 'receipt-blue-bottle.png',
      data: svgToPng(receiptSvg({ merchant: 'BLUE BOTTLE COFFEE', address: '300 Webster St, Oakland CA', date: '11/18/2026  08:42', lines: [['Latte (oat)', '6.50'], ['Avocado toast', '9.00'], ['Drip coffee', '3.00']], subtotal: '$18.50', tax: '$1.62', total: '$20.12', footer: 'Thank you! Card **** 4417', tilt: -1.5 }), { scale: 1.6, fontFiles: files }),
    },
    {
      name: 'receipt-lyft.png',
      data: svgToPng(receiptSvg({ merchant: 'LYFT', address: 'Ride receipt', date: 'Nov 19, 2026  18:05', lines: ['SFO Terminal 2 → 1 Market St', ['Ride fare', '35.70'], ['Airport fee', '5.50']], subtotal: '$41.20', tax: '$0.00', total: '$41.20', footer: 'Paid with Visa **** 4417', tilt: 1 }), { scale: 1.6, fontFiles: files }),
    },
    {
      name: 'receipt-staples.png',
      data: svgToPng(receiptSvg({ merchant: 'STAPLES', address: '1 Main St, San Francisco CA', date: '11/20/2026  12:17', lines: [['HP 67XL ink (2)', '89.98'], ['Copy paper 5 rm', '39.99'], ['Sticky notes', '11.93']], subtotal: '$141.90', tax: '$11.38', total: '$153.28', footer: 'Store 1142  Reg 3  Trans 88120', tilt: -0.8 }), { scale: 1.6, fontFiles: files }),
    },
  ];
}

export const SAMPLE_PIPELINE_CSV = `Deal,Company,Owner,Stage,Amount,Close date,Probability
Website redesign,Northwind,Maya,Proposal,18000,2026-12-12,0.5
Annual retainer,Contoso,Leo,Negotiation,42000,2026-12-20,0.7
Brand refresh,Fabrikam,Maya,Discovery,9500,2027-01-15,0.2
SEO package,Tailspin,Sam,Proposal,7200,2026-12-05,0.5
App MVP,Wide World,Leo,Closed won,65000,2026-11-14,1
Content sprint,Litware,Sam,Negotiation,12500,2026-12-18,0.7
Analytics setup,Adatum,Maya,Closed lost,8000,2026-11-02,0
Paid social,Proseware,Sam,Discovery,15000,2027-01-30,0.2
Ecommerce build,Lucerne,Leo,Proposal,38000,2027-01-08,0.5
Email program,Coho,Maya,Closed won,11000,2026-11-21,1
Video series,Fourth Coffee,Sam,Negotiation,22000,2026-12-28,0.7
Intranet,Woodgrove,Leo,Discovery,27000,2027-02-10,0.2
`;

export const SAMPLE_MESSY_CSV = `name,Email,phone,company,City
 jane DOE ,JANE.DOE@EXAMPLE.COM,(415) 555-0134,Acme inc,san francisco
John Smith,john.smith@example.com,415.555.0199,ACME Inc.,San Francisco
jane doe,jane.doe@example.com,4155550134,Acme Inc,San Francisco
Priya Patel,priya@northwind.io,+1 628 555 0101,Northwind,oakland
 Wei Chen,wei.chen@contoso.com,,contoso,Seattle
Priya  Patel,PRIYA@NORTHWIND.IO,628-555-0101,northwind ,Oakland
Lucas Martin,lucas@fabrikam.fr,+33 1 55 55 01 01,Fabrikam,paris
`;

export const SAMPLE_INVOICE_NOTES = `Invoice for Northwind Traders (attn. Priya Patel, priya@northwind.io)
From: Alex Rivera Design, 88 Valencia St, San Francisco CA, alex@riveradesign.co
Work in November 2026:
- Homepage redesign, 24 hours at $95/h
- 3 landing pages, fixed $1,200
- Stock photos, $180 (pass-through)
Payment terms: 14 days, bank transfer. Invoice number 2026-031.
`;

export const SAMPLE_CVS: { name: string; text: string }[] = [
  { name: 'cv-amara-okafor.txt', text: 'Amara Okafor — Operations Manager\n7 years in logistics ops at Flexport and a regional 3PL. Led a team of 12. Cut fulfilment errors 38% with a new pick process. Excel (advanced), SQL (basic), NetSuite. BA Economics, UC Davis. Based in Oakland; open to hybrid.' },
  { name: 'cv-daniel-reyes.txt', text: 'Daniel Reyes — Operations Coordinator\n3 years coordinating vendors and inventory for a DTC skincare brand. Built the weekly ops dashboard in Google Sheets. Shopify, Airtable. Spanish (native). Associate degree, City College SF. Based in San Francisco.' },
  { name: 'cv-mei-lin.txt', text: 'Mei Lin — Senior Operations Analyst\n5 years at Instacart in supply planning; forecasting models in Python and SQL; saved $1.2M a year in waste. Lean Six Sigma Green Belt. MS Operations Research, Columbia. Based in New York; would relocate.' },
];

export async function samplePdf(fonts: FontPaths): Promise<{ name: string; data: Buffer }> {
  const doc = {
    title: 'Remote Work Survey 2026',
    subtitle: 'What 1,200 employees at mid-size companies told us',
    summary: 'Hybrid is now the default: 61% work from home two or three days a week. Most people would trade a raise for flexibility, but managers worry about onboarding.',
    sections: [
      { heading: 'Who answered', blocks: [{ type: 'paragraph' as const, text: '1,200 employees at 80 companies with 200 to 2,000 staff, surveyed in October 2026. 54% individual contributors, 31% managers, 15% executives.' }] },
      {
        heading: 'Where people work',
        blocks: [
          { type: 'table' as const, columns: ['Pattern', 'Share'], rows: [['Fully remote', '18%'], ['Hybrid, 2-3 days home', '61%'], ['Hybrid, 1 day home', '9%'], ['Fully in office', '12%']] },
          { type: 'paragraph' as const, text: 'Hybrid rose from 49% in 2024. Fully remote fell slightly from 22%.' },
        ],
      },
      {
        heading: 'What matters most',
        blocks: [
          { type: 'bullets' as const, items: [{ text: '68% would take a 5% lower raise to keep their current flexibility.' }, { text: 'Commute time is the top reason to stay home (cited by 72%).' }, { text: 'Collaboration is the top reason to go in (cited by 64%).' }] },
        ],
      },
      { heading: 'Managers’ concerns', blocks: [{ type: 'paragraph' as const, text: 'Managers rate onboarding new hires as the hardest part of hybrid work (3.9 of 5 difficulty). 47% say junior staff learn more slowly when remote.' }] },
      { heading: 'What companies are changing', blocks: [{ type: 'bullets' as const, items: [{ text: 'Anchor days: 44% of companies now pick the same office days for whole teams.' }, { text: 'Smaller offices: 38% cut floor space in the past year.' }, { text: 'Onboarding cohorts: 29% bring new hires in together for their first two weeks.' }] }] },
    ],
  };
  return { name: 'remote-work-survey-2026.pdf', data: await renderDocPdf(doc, [], new Map(), fonts, { date: new Date('2026-10-30') }) };
}
