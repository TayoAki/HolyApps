import { lockedReason, PREVIEW_COSTS, renderSeconds, TIER_RATES } from '../billing/catalog.js';
import type { PreflightRequest, PreflightResponse, QuoteRequest, QuoteResponse, Tier } from '../contract.js';
import { HttpError } from '../errors.js';
import { videoPromptSent } from '../gen/prompts.js';
import { modelName, videoRoute } from '../gen/routes.js';
import type { ClassifyImage } from '../gen/types.js';
import { newId } from '../lib/ids.js';
import { iso } from '../lib/time.js';
import { userTag } from '../log.js';
import { ruleFindings } from '../safety/rules.js';
import type { QuoteRow, UserRow } from '../store/types.js';
import type { Ctx } from './ctx.js';
import type { UserService } from './users.js';

export function assertNotOnHold(user: UserRow, now: number) {
  if (user.holdUntil && user.holdUntil > now) {
    throw new HttpError(423, 'on_hold', user.holdReason ?? 'Creating is paused for a short while. Your seconds are safe.', { holdUntil: iso(user.holdUntil) });
  }
}

/** CRE-06: the server prices everything; the app shows the quote on the button. */
export class QuoteService {
  constructor(
    private readonly ctx: Ctx,
    private readonly users: UserService,
  ) {}

  async quote(userId: string, req: QuoteRequest): Promise<QuoteResponse> {
    const now = this.ctx.now();
    return this.ctx.store.tx(async (tx) => {
      const user = (await tx.users.get(userId))!;
      await this.ctx.ledger.settle(tx, user, now);
      let seconds = 0;
      let previews = 0;
      let locked: QuoteResponse['locked'];
      if (req.kind === 'render') {
        const tier: Tier = req.tier ?? 'standard';
        const durationS = req.durationS ?? 4;
        seconds = renderSeconds(tier, durationS);
        locked = lockedReason(user.plan, tier, durationS) ?? undefined;
      } else if (req.kind === 'previews') previews = (req.count ?? 4) * PREVIEW_COSTS.tile;
      else if (req.kind === 'image') previews = req.hd ? PREVIEW_COSTS.hdImage : PREVIEW_COSTS.image;
      else previews = PREVIEW_COSTS.edit;
      const unit = req.kind === 'render' ? 'seconds' : 'previews';
      const amount = unit === 'seconds' ? seconds : previews;
      const live = await tx.ledger.live(user.id, now);
      const split = this.ctx.ledger.preview(live, unit, amount, now);
      const row: QuoteRow = {
        id: newId('qt', now),
        userId,
        kind: req.kind,
        tier: req.kind === 'render' ? (req.tier ?? 'standard') : null,
        durationS: req.kind === 'render' ? (req.durationS ?? 4) : null,
        aspect: req.aspect,
        audio: req.audio ?? false,
        count: req.count ?? null,
        hd: req.hd ?? false,
        seconds,
        previews,
        createdAt: now,
        expiresAt: now + this.ctx.config.quoteTtlMs,
        usedAt: null,
        preflightDecision: null,
        preflightModel: null,
        promptSent: null,
      };
      await tx.quotes.insert(row);
      return {
        quoteId: row.id,
        kind: req.kind,
        seconds,
        previews,
        enough: split.enough,
        ...(split.enough ? {} : { shortBy: split.short }),
        uses: split.uses,
        balanceAfter: split.after,
        rate: req.kind === 'render' ? TIER_RATES[row.tier!] : 1,
        ...(locked ? { locked } : {}),
        expiresAt: iso(row.expiresAt),
      };
    });
  }

  /**
   * PRV-04: runs when the user taps the priced button, before any seconds move. Our keyword
   * rules always apply; the model classification adds to them when it answers in time (if it
   * times out we allow and rely on the automatic refund). Five declines in ten minutes start
   * a short cool-down with the reason, never a silent block.
   */
  async preflight(user: UserRow, req: PreflightRequest): Promise<PreflightResponse> {
    const now = this.ctx.now();
    assertNotOnHold(user, now);
    const quote = await this.ctx.store.quotes.get(req.quoteId);
    if (!quote || quote.userId !== user.id) throw new HttpError(404, 'not_found', 'That price check has expired. Try again.');
    if (quote.expiresAt < now) throw new HttpError(409, 'quote_expired', 'Prices changed. Check the price again.');

    const images: ClassifyImage[] = [];
    let hasStill = false;
    const assetIds = [...req.referenceAssetIds, ...(req.sourceAssetId ? [req.sourceAssetId] : [])];
    if (req.previewId) {
      const p = await this.ctx.store.previews.get(req.previewId);
      if (!p || p.userId !== user.id) throw new HttpError(404, 'not_found', 'That preview is gone.');
      hasStill = !!p.assetId;
    } else if (req.parentRenderId) {
      const parent = await this.ctx.store.renders.get(req.parentRenderId);
      if (!parent || parent.userId !== user.id) throw new HttpError(404, 'not_found', 'That clip is gone.');
      hasStill = !!parent.stillAssetId;
    }
    for (const id of assetIds.slice(0, 5)) {
      const a = await this.ctx.store.assets.get(id);
      if (!a || a.userId !== user.id) throw new HttpError(404, 'not_found', 'That photo is gone. Add it again.');
      if (id === req.sourceAssetId) hasStill = true;
      images.push({ kind: a.kind === 'upload' ? 'upload' : 'generated', ...(a.storageKey ? { dataUrl: await this.smallDataUrl(a.storageKey) } : {}) });
    }

    let cls = null;
    try {
      cls = await Promise.race([
        this.ctx.gen.classify({ prompt: req.prompt, ...(req.motionPrompt ? { motionPrompt: req.motionPrompt } : {}), images }),
        new Promise<null>((r) => setTimeout(() => r(null), 4000)),
      ]);
    } catch (err) {
      this.ctx.log.warn('preflight.model_failed', { err: (err as Error).name });
    }
    const findings = ruleFindings(`${req.prompt}\n${req.motionPrompt ?? ''}`, cls);
    const tier: Tier = quote.tier ?? 'standard';
    const route = videoRoute(this.ctx.config.gen.models, {
      tier,
      aspect: quote.aspect,
      durationS: quote.durationS ?? 4,
      realFace: !!cls?.realFacePhoto,
      hasStill: hasStill || !!req.previewId,
    });
    const isVideo = quote.kind === 'render';
    const promptSent = isVideo
      ? videoPromptSent({ prompt: req.prompt, motionPrompt: req.motionPrompt ?? null, mode: req.mode, hasStill: hasStill || !!req.previewId })
      : req.prompt.trim();

    let decision: PreflightResponse['decision'] = 'allow';
    if (findings.length) decision = 'decline';
    else if (isVideo && route.note) decision = 'reroute';

    await this.ctx.store.quotes.update(quote.id, { preflightDecision: decision, preflightModel: route.model, promptSent });
    if (decision === 'decline') await this.recordDecline(user, now, findings[0]!.message);
    this.ctx.log.info('preflight', { uid: userTag(user.id), decision, codes: findings.map((f) => f.code).join(',') || null, model: route.model, classified: !!cls });

    return {
      decision,
      reasons:
        decision === 'decline'
          ? findings.map((f) => ({ code: f.code, message: f.message }))
          : decision === 'reroute'
            ? [{ code: 'real_face', message: `This photo shows a real person. ${route.note}` }]
            : [],
      suggestions: decision === 'decline' ? findings.flatMap((f) => f.suggestions).slice(0, 2) : [],
      model: { tier, id: route.model, name: modelName(route.model), ...(route.note ? { note: route.note } : {}) },
      promptSent,
    };
  }

  private async recordDecline(user: UserRow, now: number, reason: string) {
    const lim = this.ctx.config.limits;
    await this.ctx.store.declines.add(user.id, now);
    const n = await this.ctx.store.declines.countSince(user.id, now - 10 * 60_000);
    if (n >= lim.declinesBeforeCooldown) {
      const until = now + lim.cooldownMs;
      await this.ctx.store.users.update(user.id, {
        holdUntil: until,
        holdReason: `Several requests in a row didn't follow our rules (last one: ${reason.replace(/\.$/, '').toLowerCase()}). Creating is paused for ${Math.round(lim.cooldownMs / 60_000)} minutes. Your seconds are safe.`,
      });
    }
  }

  private async smallDataUrl(storageKey: string): Promise<string> {
    const src = await this.ctx.media.localPath(storageKey);
    const out = `${this.ctx.tmpDir}/${newId('pf')}.jpg`;
    try {
      await this.ctx.ffmpeg.toJpeg(src, out, 512);
      const { readFile, rm } = await import('node:fs/promises');
      const b = await readFile(out);
      await rm(out, { force: true });
      return `data:image/jpeg;base64,${b.toString('base64')}`;
    } catch {
      return '';
    }
  }
}
