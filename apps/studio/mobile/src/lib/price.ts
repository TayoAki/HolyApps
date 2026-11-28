import type { Balance, QuoteResponse, Tier } from '@/src/api/contract';
import { plural, timeUntil } from '@/src/lib/format';

/**
 * CRE-06: the price is on the button. The server prices everything (POST /v1/quote); these
 * functions only turn a quote into words. Pure, so every label is unit-tested.
 */

export type ButtonAction = 'go' | 'topup' | 'paywall' | 'wait' | 'offline';
export type PricedButton = { title: string; line: string; action: ButtonAction; disabled: boolean };

const isAllFree = (q: QuoteResponse, amount: number) => amount > 0 && q.uses.free === amount;

export function renderButton(o: {
  quote: QuoteResponse | null;
  tier: Tier;
  durationS: number;
  offline: boolean;
  label?: string;
  balance?: Balance | null;
  /** Free seconds each day, from the server's catalog. */
  freePerDay?: number;
}): PricedButton {
  const verb = o.label ?? 'Make it move';
  if (o.offline) return { title: "You're offline", line: 'Nothing is queued, so nothing is charged later.', action: 'offline', disabled: true };
  const q = o.quote;
  if (!q) return { title: `${verb} · ${o.durationS} s`, line: 'Checking the price…', action: 'wait', disabled: true };
  if (q.locked) return { title: `${verb} · ${o.durationS} s`, line: q.locked.message, action: 'paywall', disabled: false };
  if (!q.enough) {
    const n = q.shortBy ?? q.seconds;
    return { title: `Get ${plural(n, 'more second')}`, line: `This clip uses ${plural(q.seconds, 'second')}. You have ${q.balanceAfter}.`, action: 'topup', disabled: false };
  }
  const total = q.balanceAfter + q.seconds;
  if (isAllFree(q, q.seconds)) {
    const tomorrow = o.balance ? ` Then ${plural(o.freePerDay ?? 4, 'more second')} tomorrow.` : '';
    return { title: `${verb} · ${o.durationS} s · Free today`, line: `Free today.${tomorrow} Refunded if it fails.`, action: 'go', disabled: false };
  }
  const uses = q.seconds !== o.durationS ? ` (uses ${q.seconds})` : '';
  return { title: `${verb} · ${o.durationS} s${uses}`, line: `Uses ${q.seconds} of your ${total} seconds. Refunded if it fails.`, action: 'go', disabled: false };
}

/** CRE-06 step 5: confirm only when one render uses more than a quarter of the balance. */
export function needsConfirm(q: QuoteResponse): string | null {
  const total = q.balanceAfter + q.seconds;
  if (q.uses.free === q.seconds || total <= 0) return null;
  return q.seconds > total * 0.25 ? `This uses ${q.seconds} of your ${total} seconds.` : null;
}

export function previewsButton(o: { quote: QuoteResponse | null; offline: boolean; count?: number }): PricedButton {
  const n = o.count ?? 4;
  if (o.offline) return { title: "You're offline", line: 'Previews need a connection.', action: 'offline', disabled: true };
  const q = o.quote;
  if (!q) return { title: `Show ${n} previews`, line: ' ', action: 'wait', disabled: true };
  if (!q.enough) return { title: 'Get more previews', line: 'You are out of previews for today.', action: 'paywall', disabled: false };
  if (isAllFree(q, q.previews)) return { title: `Show ${n} previews · Free`, line: '', action: 'go', disabled: false };
  return { title: `Show ${n} previews · uses ${q.previews}`, line: '', action: 'go', disabled: false };
}

export function imageButton(o: { quote: QuoteResponse | null; offline: boolean; poster: boolean }): PricedButton {
  const verb = o.poster ? 'Make the poster' : 'Make it HD';
  if (o.offline) return { title: "You're offline", line: '', action: 'offline', disabled: true };
  const q = o.quote;
  if (!q) return { title: verb, line: 'Checking the price…', action: 'wait', disabled: true };
  if (!q.enough) return { title: 'Get more previews', line: `This uses ${plural(q.previews, 'preview')}.`, action: 'paywall', disabled: false };
  if (isAllFree(q, q.previews)) return { title: `${verb} · Free today`, line: `Uses ${plural(q.previews, 'free preview')}. Refunded if it fails.`, action: 'go', disabled: false };
  return { title: `${verb} · ${plural(q.previews, 'preview')}`, line: 'Refunded if it fails.', action: 'go', disabled: false };
}

/** PRV-01: "Previews are free. 4 of 8 left today." */
export function previewsLine(b: Balance | null | undefined, perDay: number): string {
  if (!b) return 'Previews are free.';
  if (b.previewsToday > 0) {
    const today = b.previewsToday > perDay ? `Previews are free. ${b.previewsToday} left today` : `Previews are free. ${b.previewsToday} of ${perDay} left today`;
    return b.planPreviews > 0 ? `${today}, then ${b.planPreviews.toLocaleString('en-US')} from your plan.` : `${today}.`;
  }
  if (b.planPreviews > 0) return `${plural(b.planPreviews, 'preview')} left this month.`;
  return `No free previews left today. More in ${timeUntil(b.resetsAt)}.`;
}

/** PAY-04 pill on Create: "Free today: 4 s · 8 previews", or when it refreshes. */
export function freePill(b: Balance | null | undefined, now = Date.now()): string {
  if (!b) return 'Free today';
  if (b.freeSecondsToday <= 0 && b.previewsToday <= 0) return `Free again in ${timeUntil(b.resetsAt, now)}`;
  return `Free today: ${b.freeSecondsToday} s · ${plural(b.previewsToday, 'preview')}`;
}

export const secondsPill = (b: Balance | null | undefined) => (b ? `${b.seconds} s` : '– s');
