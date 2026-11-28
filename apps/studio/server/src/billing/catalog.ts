import type { Catalog, DurationS, Limits, PlanId, Tier } from '../contract.js';

/**
 * The plan table (flow-spec "Monetization"). Prices live in the stores; amounts live here so
 * the paywall, the button and the ledger all read the same numbers (ACT-04 build note).
 */
export type PlanRules = {
  secondsPerMonth: number;
  previewsPerMonth: number;
  maxDurationS: DurationS;
  tiers: Tier[];
  watermark: boolean;
  /** Miss refunds per plan period (Plus, Pro) or per rolling week (Free). */
  missRefunds: number;
  missWindow: 'week' | 'period';
};

export const PLAN_RULES: Record<PlanId, PlanRules> = {
  free: { secondsPerMonth: 0, previewsPerMonth: 0, maxDurationS: 4, tiers: ['draft', 'standard'], watermark: true, missRefunds: 1, missWindow: 'week' },
  plus: { secondsPerMonth: 150, previewsPerMonth: 400, maxDurationS: 10, tiers: ['draft', 'standard'], watermark: false, missRefunds: 5, missWindow: 'period' },
  pro: { secondsPerMonth: 400, previewsPerMonth: 1000, maxDurationS: 10, tiers: ['draft', 'standard', 'best'], watermark: false, missRefunds: 15, missWindow: 'period' },
};

/** Ranks plans so an upgrade can be told from a downgrade. */
export const PLAN_RANK: Record<PlanId, number> = { free: 0, plus: 1, pro: 2 };

export type Product =
  | { kind: 'plan'; plan: 'plus' | 'pro'; period: 'month' | 'year'; label: string }
  | { kind: 'pack'; seconds: number; label: string };

/** RevenueCat products (offering `default` and `topup`). */
export const PRODUCTS: Record<string, Product> = {
  'com.holyapps.studio.plus.monthly': { kind: 'plan', plan: 'plus', period: 'month', label: 'Plus monthly' },
  'com.holyapps.studio.plus.annual': { kind: 'plan', plan: 'plus', period: 'year', label: 'Plus yearly' },
  'com.holyapps.studio.pro.monthly': { kind: 'plan', plan: 'pro', period: 'month', label: 'Pro monthly' },
  'com.holyapps.studio.seconds.40': { kind: 'pack', seconds: 40, label: '40-second pack' },
  'com.holyapps.studio.seconds.120': { kind: 'pack', seconds: 120, label: '120-second pack' },
  'com.holyapps.studio.seconds.300': { kind: 'pack', seconds: 300, label: '300-second pack' },
};

export const ENTITLEMENTS = { plus: 'plus', pro: 'pro' } as const;

/** Seconds of balance per second of video. Draft is half price, Best three times. */
export const TIER_RATES: Record<Tier, number> = { draft: 0.5, standard: 1, best: 3 };

/** Whole seconds a render costs. Never fractional: Draft rounds up (4 s = 2, 6 s = 3). */
export function renderSeconds(tier: Tier, durationS: number): number {
  if (!Number.isInteger(durationS) || durationS <= 0) throw new Error('durationS must be a positive integer');
  if (tier === 'draft') return Math.ceil(durationS / 2);
  return durationS * TIER_RATES[tier];
}

/** Previews cost (always whole previews). */
export const PREVIEW_COSTS = { tile: 1, reroll: 1, moreLikeThis: 3, image: 1, hdImage: 3, edit: 2 } as const;

export function limitsFor(plan: PlanId): Limits {
  const r = PLAN_RULES[plan];
  return { maxDurationS: r.maxDurationS, tiers: r.tiers, watermark: r.watermark, previewsPerSet: 4 };
}

/** Why a plan can't make this render, or null when it can. */
export function lockedReason(plan: PlanId, tier: Tier, durationS: number): { reason: 'tier' | 'duration'; message: string } | null {
  const r = PLAN_RULES[plan];
  if (!r.tiers.includes(tier)) return { reason: 'tier', message: 'Best quality comes with Pro.' };
  if (durationS > r.maxDurationS) {
    return { reason: 'duration', message: plan === 'free' ? 'Clips over 4 seconds come with Plus.' : `Clips up to ${r.maxDurationS} seconds on your plan.` };
  }
  return null;
}

export function catalog(allowance: { freeSecondsPerDay: number; freePreviewsPerDay: number; welcomePreviews: number }): Catalog {
  return {
    free: {
      secondsPerDay: allowance.freeSecondsPerDay,
      previewsPerDay: allowance.freePreviewsPerDay,
      maxDurationS: PLAN_RULES.free.maxDurationS,
      missRefundsPerWeek: PLAN_RULES.free.missRefunds,
      welcomePreviews: allowance.welcomePreviews,
    },
    plans: (['plus', 'pro'] as const).map((id) => ({
      id,
      secondsPerMonth: PLAN_RULES[id].secondsPerMonth,
      previewsPerMonth: PLAN_RULES[id].previewsPerMonth,
      maxDurationS: PLAN_RULES[id].maxDurationS,
      tiers: PLAN_RULES[id].tiers,
      missRefundsPerMonth: PLAN_RULES[id].missRefunds,
    })),
    packs: Object.entries(PRODUCTS)
      .filter(([, p]) => p.kind === 'pack')
      .map(([productId, p]) => ({ productId, seconds: (p as { seconds: number }).seconds })),
    tierRates: TIER_RATES,
  };
}
