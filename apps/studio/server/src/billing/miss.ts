import type { PlanId } from '../contract.js';
import { addMonthsUtc, DAY, monthIndex } from '../lib/time.js';
import { PLAN_RULES } from './catalog.js';

/**
 * RES-03 rules for "Not what I asked" refunds:
 * - only for a ready clip, before it was saved, shared or downloaded at full quality;
 * - within 24 hours of ready (MISS_WINDOW_HOURS);
 * - within the plan's cap: Free 1 a rolling week, Plus 5 and Pro 15 per plan period;
 * - abuse signal: over half of a week's renders refunded (at least 4 renders) drops the cap
 *   to 1 for 30 days, with the reason shown to the user.
 */

export type MissUser = {
  plan: PlanId;
  planAnchorAt: number | null;
  planExpiresAt: number | null;
  missCapOverride: number | null;
  missCapUntil: number | null;
};

export type MissAllowance = { cap: number; used: number; left: number; windowStart: number; resetsAt?: number };

export function missAllowance(user: MissUser, claimTimes: number[], now: number): MissAllowance {
  const rules = PLAN_RULES[user.plan];
  const override = user.missCapOverride !== null && (user.missCapUntil === null || user.missCapUntil > now) ? user.missCapOverride : null;
  const cap = override === null ? rules.missRefunds : Math.min(override, rules.missRefunds);
  let windowStart: number;
  let resetsAt: number | undefined;
  const onPlan = rules.missWindow === 'period' && user.planAnchorAt !== null && user.planExpiresAt !== null && now < user.planExpiresAt;
  if (onPlan) {
    const k = monthIndex(user.planAnchorAt!, now);
    windowStart = addMonthsUtc(user.planAnchorAt!, k);
    resetsAt = Math.min(addMonthsUtc(user.planAnchorAt!, k + 1), user.planExpiresAt!);
  } else {
    // Rolling window: a week on Free, 30 days for a plan with no period information.
    const span = rules.missWindow === 'week' ? 7 * DAY : 30 * DAY;
    windowStart = now - span;
    const inWindow = claimTimes.filter((t) => t > windowStart).sort((a, b) => a - b);
    if (inWindow.length >= cap && inWindow.length > 0) resetsAt = inWindow[inWindow.length - cap]! + span;
  }
  const used = claimTimes.filter((t) => t >= windowStart && t <= now).length;
  return { cap, used, left: Math.max(0, cap - used), windowStart, ...(resetsAt ? { resetsAt } : {}) };
}

export type MissRender = {
  status: string;
  readyAt: number | null;
  keptAt: number | null;
  chargedSeconds: number;
  refundedAt: number | null;
};

const fmtDay = (t: number) => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

/** Whether a miss refund is allowed now, and if not the sentence the app shows. */
export function missEligibility(r: MissRender, allowance: MissAllowance, now: number, windowMs: number): { allowed: boolean; reason?: string } {
  if (r.refundedAt !== null || r.status === 'refunded') return { allowed: false, reason: 'These seconds are already back.' };
  if (r.status !== 'ready' || r.readyAt === null) return { allowed: false, reason: 'You can ask for a refund once the clip is ready.' };
  if (r.chargedSeconds <= 0) return { allowed: false, reason: 'This take was free, so there is nothing to refund.' };
  if (r.keptAt !== null) return { allowed: false, reason: 'Refund window closed: you saved or shared this clip.' };
  if (now - r.readyAt > windowMs) return { allowed: false, reason: 'Refund window closed: refunds are for the first 24 hours.' };
  if (allowance.left <= 0) {
    return {
      allowed: false,
      reason: allowance.resetsAt ? `You've used this period's refunds. They reset on ${fmtDay(allowance.resetsAt)}.` : "You've used this period's refunds.",
    };
  }
  return { allowed: true };
}

/** RES-03 abuse signal over the last 7 days. */
export function abuseSignal(renderTimes: number[], refundTimes: number[], now: number): boolean {
  const since = now - 7 * DAY;
  const renders = renderTimes.filter((t) => t >= since).length;
  const refunds = refundTimes.filter((t) => t >= since).length;
  return renders >= 4 && refunds * 2 > renders;
}
