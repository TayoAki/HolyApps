/// <reference types="jest" />
import type { Balance, QuoteResponse } from '@/src/api/contract';
import { plural, settingsSummary, timeUntil } from '@/src/lib/format';
import { freePill, imageButton, needsConfirm, previewsButton, previewsLine, renderButton, secondsPill } from '@/src/lib/price';
import { SseParser } from '@/src/lib/sse';

const q = (over: Partial<QuoteResponse> = {}): QuoteResponse => ({
  quoteId: 'qt_1',
  kind: 'render',
  seconds: 6,
  previews: 0,
  enough: true,
  uses: { free: 0, plan: 6, purchased: 0 },
  balanceAfter: 136,
  rate: 1,
  expiresAt: '2026-11-28T12:15:00Z',
  ...over,
});

const bal = (over: Partial<Balance> = {}): Balance => ({
  seconds: 142,
  freeSecondsToday: 4,
  planSeconds: 120,
  purchasedSeconds: 18,
  previews: 408,
  previewsToday: 8,
  planPreviews: 400,
  missRefundsLeft: 5,
  missRefundsCap: 5,
  resetsAt: '2026-11-29T05:00:00Z',
  ...over,
});

describe('price on the button (CRE-06)', () => {
  it('shows the seconds and the balance line', () => {
    expect(renderButton({ quote: q(), tier: 'standard', durationS: 6, offline: false })).toEqual({
      title: 'Make it move · 6 s',
      line: 'Uses 6 of your 142 seconds. Refunded if it fails.',
      action: 'go',
      disabled: false,
    });
  });

  it('says "uses 18" for Best and "Free today" when the free allowance pays', () => {
    expect(renderButton({ quote: q({ seconds: 18, rate: 3, balanceAfter: 124 }), tier: 'best', durationS: 6, offline: false }).title).toBe('Make it move · 6 s (uses 18)');
    const free = renderButton({ quote: q({ seconds: 4, uses: { free: 4, plan: 0, purchased: 0 }, balanceAfter: 0 }), tier: 'standard', durationS: 4, offline: false, balance: bal() });
    expect(free.title).toBe('Make it move · 4 s · Free today');
    expect(free.line).toBe('Free today. Then 4 more seconds tomorrow. Refunded if it fails.');
  });

  it('turns into a top-up when short, a paywall when locked, and stops when offline', () => {
    expect(renderButton({ quote: q({ enough: false, shortBy: 4, seconds: 4, balanceAfter: 0 }), tier: 'standard', durationS: 4, offline: false })).toMatchObject({ title: 'Get 4 more seconds', action: 'topup' });
    expect(renderButton({ quote: q({ enough: false, shortBy: 1, seconds: 4, balanceAfter: 3 }), tier: 'standard', durationS: 4, offline: false }).title).toBe('Get 1 more second');
    expect(renderButton({ quote: q({ locked: { reason: 'tier', message: 'Best quality comes with Pro.' } }), tier: 'best', durationS: 6, offline: false })).toMatchObject({ action: 'paywall', line: 'Best quality comes with Pro.' });
    expect(renderButton({ quote: q(), tier: 'standard', durationS: 6, offline: true })).toMatchObject({ title: "You're offline", disabled: true });
    expect(renderButton({ quote: null, tier: 'standard', durationS: 6, offline: false })).toMatchObject({ disabled: true, line: 'Checking the price…' });
  });

  it('asks to confirm only when one render uses more than a quarter of the balance', () => {
    expect(needsConfirm(q({ seconds: 30, balanceAfter: 70 }))).toBe('This uses 30 of your 100 seconds.');
    expect(needsConfirm(q({ seconds: 25, balanceAfter: 75 }))).toBeNull();
    expect(needsConfirm(q({ seconds: 4, uses: { free: 4, plan: 0, purchased: 0 }, balanceAfter: 0 }))).toBeNull(); // the free clip never asks
  });

  it('prices previews and HD images', () => {
    expect(previewsButton({ quote: q({ kind: 'previews', seconds: 0, previews: 4, uses: { free: 4, plan: 0, purchased: 0 } }), offline: false }).title).toBe('Show 4 previews · Free');
    expect(previewsButton({ quote: q({ kind: 'previews', seconds: 0, previews: 4, uses: { free: 0, plan: 4, purchased: 0 } }), offline: false }).title).toBe('Show 4 previews · uses 4');
    expect(previewsButton({ quote: q({ kind: 'previews', enough: false, previews: 4 }), offline: false })).toMatchObject({ title: 'Get more previews', action: 'paywall' });
    expect(imageButton({ quote: q({ kind: 'image', seconds: 0, previews: 3, uses: { free: 3, plan: 0, purchased: 0 } }), offline: false, poster: true }).title).toBe('Make the poster · Free today');
    expect(imageButton({ quote: q({ kind: 'image', seconds: 0, previews: 3, uses: { free: 0, plan: 3, purchased: 0 } }), offline: false, poster: false }).title).toBe('Make it HD · 3 previews');
  });
});

describe('free allowance pills (PAY-04) and preview lines (PRV-01)', () => {
  const now = Date.parse('2026-11-29T00:00:00Z');
  it('shows what is free today, or when it comes back', () => {
    expect(freePill(bal(), now)).toBe('Free today: 4 s · 8 previews');
    expect(freePill(bal({ freeSecondsToday: 0, previewsToday: 0 }), now)).toBe('Free again in 5 h');
    expect(secondsPill(bal())).toBe('142 s');
  });
  it('counts previews left today, or this month on a plan', () => {
    expect(previewsLine(bal({ previewsToday: 4, planPreviews: 0 }), 8)).toBe('Previews are free. 4 of 8 left today.');
    expect(previewsLine(bal({ previewsToday: 12, planPreviews: 0 }), 8)).toBe('Previews are free. 12 left today.');
    expect(previewsLine(bal({ previewsToday: 1, planPreviews: 1000 }), 8)).toBe('Previews are free. 1 of 8 left today, then 1,000 from your plan.');
    expect(previewsLine(bal({ previewsToday: 0, planPreviews: 396 }), 8)).toBe('396 previews left this month.');
  });
});

describe('formatting', () => {
  it('pluralizes, summarizes settings and counts down', () => {
    expect(plural(1, 'second')).toBe('1 second');
    expect(plural(6, 'second')).toBe('6 seconds');
    expect(settingsSummary({ tier: 'standard', durationS: 6, aspect: '9:16' })).toBe('Standard · 6 s · 9:16');
    expect(timeUntil('2026-11-29T00:40:00Z', Date.parse('2026-11-29T00:00:00Z'))).toBe('40 min');
  });
});

describe('preview stream parser (PRV-01)', () => {
  it('parses events split across chunks', () => {
    const p = new SseParser();
    expect(p.push('event: plan\ndata: {"type":"plan","n":1}\n\nevent: tile\nda')).toEqual(['{"type":"plan","n":1}']);
    expect(p.push('ta: {"type":"tile","index":0}\n\n')).toEqual(['{"type":"tile","index":0}']);
    expect(p.push('data: {"type":"done"}')).toEqual([]);
    expect(p.flush()).toEqual(['{"type":"done"}']);
  });
  it('handles CRLF and ignores comments', () => {
    const p = new SseParser();
    expect(p.push(': keep-alive\r\n\r\ndata: {"a":1}\r\n\r\n')).toEqual(['{"a":1}']);
  });
});
