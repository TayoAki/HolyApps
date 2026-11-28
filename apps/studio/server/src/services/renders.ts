import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { lockedReason, PLAN_RULES } from '../billing/catalog.js';
import { NotEnoughError } from '../billing/ledger.js';
import { abuseSignal, missAllowance, missEligibility } from '../billing/miss.js';
import type { BucketSplit, FeedbackRequest, KeepAction, MissReason, MissResponse, RenderCreateResponse, RenderRequest, RenderStatus } from '../contract.js';
import { HttpError } from '../errors.js';
import { videoPromptSent } from '../gen/prompts.js';
import { modelName, videoRoute } from '../gen/routes.js';
import { ProviderError, SpendCapError } from '../gen/types.js';
import { newId } from '../lib/ids.js';
import { DAY, iso } from '../lib/time.js';
import { errInfo, userTag } from '../log.js';
import { renderPush } from '../push/expo.js';
import { ruleFindings } from '../safety/rules.js';
import type { AssetRow, RenderRow, UserRow } from '../store/types.js';
import type { AssetService } from './assets.js';
import type { Ctx } from './ctx.js';
import { label } from './previews.js';
import { assertNotOnHold } from './quotes.js';
import type { UserService } from './users.js';

const MISS_LABELS: Record<MissReason, string> = {
  ignored_prompt: 'Ignored my prompt',
  weird_motion: 'Weird motion or bodies',
  not_like_preview: 'Not like the preview',
  bad_quality: 'Bad quality',
  other: 'Other',
};
const SEED_MODELS = /^(google\/veo|bytedance\/seedance)/;
const TERMINAL = new Set(['ready', 'failed', 'refunded', 'cancelled']);

/** Running median of how long each model takes, for "About 40 seconds" (GEN-01). */
class Eta {
  private readonly samples = new Map<string, number[]>();
  constructor(private readonly defaultMs: (model: string, durationS: number) => number) {}
  add(model: string, durationS: number, ms: number) {
    const k = `${model}:${durationS}`;
    const list = [...(this.samples.get(k) ?? []), ms].slice(-20);
    this.samples.set(k, list);
  }
  estimateMs(model: string, durationS: number): number {
    const list = [...(this.samples.get(`${model}:${durationS}`) ?? [])].sort((a, b) => a - b);
    return list.length ? list[Math.floor(list.length / 2)]! : this.defaultMs(model, durationS);
  }
}

export class RenderService {
  readonly eta: Eta;
  private worker: RenderWorker | null = null;

  constructor(
    private readonly ctx: Ctx,
    private readonly assets: AssetService,
    private readonly users: UserService,
  ) {
    const mock = ctx.gen.name === 'mock';
    this.eta = new Eta((model, d) => {
      if (mock) return Math.max(1000, (8_000 + d * 2_500) * ctx.config.gen.mock.delayScale + 1500);
      if (model.includes('seedance-2.0-mini')) return 95_000;
      if (model.includes('seedance')) return 120_000;
      if (model.includes('veo')) return 60_000;
      return 20_000 + d * 3_000;
    });
  }

  attach(worker: RenderWorker) {
    this.worker = worker;
  }

  /* --------------------------------------------------------------- create */

  async create(user: UserRow, req: RenderRequest, opts: { free?: boolean; retryOf?: string } = {}): Promise<RenderCreateResponse> {
    const now = this.ctx.now();
    assertNotOnHold(user, now);
    const quote = await this.ctx.store.quotes.get(req.quoteId);
    if (!quote || quote.userId !== user.id || quote.kind !== 'render') throw new HttpError(404, 'not_found', 'That price check has expired. Try again.');
    if (quote.usedAt) throw new HttpError(409, 'conflict', 'This render has already started.');
    if (quote.expiresAt < now) throw new HttpError(409, 'quote_expired', 'Prices changed while you were away. Check the price again.');
    if (quote.tier !== req.tier || quote.durationS !== req.durationS || quote.aspect !== req.aspect || quote.audio !== req.audio) {
      throw new HttpError(409, 'quote_mismatch', 'The settings changed after the price was shown. Check the price again.');
    }
    const locked = lockedReason(user.plan, req.tier, req.durationS);
    if (locked) throw new HttpError(403, 'locked', locked.message);
    const hard = ruleFindings(`${req.prompt}\n${req.motionPrompt ?? ''}`);
    if (hard.length || quote.preflightDecision === 'decline') {
      throw new HttpError(422, 'declined', `${(hard[0]?.message ?? 'This request did not pass our check.').replace(/\.$/, '')}. No seconds used.`);
    }

    // The still this clip starts from: a preview, the user's photo, or the parent take's still.
    let still: AssetRow | null = null;
    let ideaId = req.ideaId ?? null;
    let mode: 'video' | 'image' | 'poster' | 'animate' = 'video';
    let inheritSeed: number | null = null;
    if (req.previewId) {
      const p = await this.ctx.store.previews.get(req.previewId);
      if (!p || p.userId !== user.id || p.status !== 'ready' || !p.assetId) throw new HttpError(404, 'not_found', 'That preview is gone. Pick another.');
      still = await this.ctx.store.assets.get(p.assetId);
      ideaId = p.ideaId;
      mode = (await this.ctx.store.ideas.get(p.ideaId))?.mode ?? 'video';
    } else if (req.sourceAssetId) {
      const a = await this.ctx.store.assets.get(req.sourceAssetId);
      if (!a || a.userId !== user.id || !a.storageKey) throw new HttpError(404, 'not_found', 'That photo is gone. Add it again.');
      still = a;
      mode = a.kind === 'upload' ? 'animate' : (a.mode ?? 'video');
    } else if (req.parentRenderId) {
      const parent = await this.ctx.store.renders.get(req.parentRenderId);
      if (!parent || parent.userId !== user.id) throw new HttpError(404, 'not_found', 'That clip is gone.');
      still = parent.stillAssetId ? await this.ctx.store.assets.get(parent.stillAssetId) : null;
      ideaId = parent.ideaId;
      // PRV-03: a Draft made in Standard keeps the same seed, so the motion carries over.
      if (parent.tier === 'draft' && req.tier !== 'draft') inheritSeed = parent.seed;
    }

    const route = videoRoute(this.ctx.config.gen.models, {
      tier: req.tier,
      aspect: req.aspect,
      durationS: req.durationS,
      realFace: quote.preflightDecision === 'reroute',
      hasStill: !!still,
    });
    // Preflight's model is what the user was shown; it only stands if it fits what this render
    // really starts from (a text-only model never gets a still, and the other way round).
    const textModel = this.ctx.config.gen.models.videoText;
    const model = quote.preflightModel && (quote.preflightModel === textModel) === (route.model === textModel) ? quote.preflightModel : route.model;
    const promptSent = quote.promptSent ?? videoPromptSent({ prompt: req.prompt, motionPrompt: req.motionPrompt ?? null, mode, hasStill: !!still });
    const amount = opts.free ? 0 : quote.seconds;
    const id = newId('rnd', now);

    try {
      await this.ctx.store.tx(async (tx) => {
        await this.ctx.ledger.settle(tx, user, now);
        // Charges exactly the quoted amount (CRE-06), or nothing at all.
        await this.ctx.ledger.charge(tx, {
          userId: user.id,
          unit: 'seconds',
          amount,
          groupKey: `charge:render:${id}`,
          refType: 'render',
          refId: id,
          label: `${label(req.prompt)} · ${tierLabel(req.tier)} ${req.durationS} s`,
          thumbAssetId: still?.id ?? null,
          now,
        });
        await tx.quotes.update(quote.id, { usedAt: now });
        await tx.renders.insert({
          id,
          userId: user.id,
          ideaId,
          previewId: req.previewId ?? null,
          sourceAssetId: req.sourceAssetId ?? null,
          parentRenderId: req.parentRenderId ?? null,
          retryOf: opts.retryOf ?? null,
          templateId: req.templateId ?? null,
          tier: req.tier,
          durationS: req.durationS,
          aspect: req.aspect,
          audio: req.audio,
          prompt: req.prompt,
          motionPrompt: req.motionPrompt ?? null,
          promptSent,
          model,
          seed: SEED_MODELS.test(model) ? (inheritSeed ?? Math.floor(Math.random() * 2 ** 31)) : null,
          providerJobId: null,
          status: 'queued',
          stage: 'Queued',
          progress: 0,
          chargedSeconds: amount,
          costUsd: 0,
          videoAssetId: null,
          exportAssetId: null,
          posterAssetId: null,
          stillAssetId: still?.id ?? null,
          errorCode: null,
          errorMessage: null,
          keptAt: null,
          readyAt: null,
          refundedAt: null,
          refundReason: null,
          refundKind: null,
          refundSeconds: 0,
          missReason: null,
          missNote: null,
          favorite: false,
          thumbs: null,
          deletedAt: null,
          createdAt: now,
          updatedAt: now,
          submittedAt: null,
          notifiedAt: null,
          watermarkedExport: PLAN_RULES[user.plan].watermark,
        });
      });
    } catch (err) {
      if (err instanceof NotEnoughError) {
        throw new HttpError(402, 'not_enough', `You need ${err.short} more second${err.short === 1 ? '' : 's'} for this clip.`, { shortBy: { seconds: err.short, previews: 0 } });
      }
      throw err;
    }
    this.ctx.log.info('render.created', { uid: userTag(user.id), tier: req.tier, duration: req.durationS, model, seconds: amount });
    this.worker?.enqueue(id);
    return { renderId: id, status: 'queued', chargedSeconds: amount, balance: await this.users.balance(user.id) };
  }

  /* --------------------------------------------------------------- status */

  async get(user: UserRow, id: string): Promise<RenderRow> {
    const r = await this.ctx.store.renders.get(id);
    if (!r || r.userId !== user.id || r.deletedAt) throw new HttpError(404, 'not_found', 'That clip is gone.');
    return r;
  }

  async status(user: UserRow, id: string): Promise<RenderStatus> {
    return this.toStatus(user, await this.get(user, id));
  }

  async toStatus(user: UserRow, r: RenderRow): Promise<RenderStatus> {
    const now = this.ctx.now();
    const claims = await this.ctx.store.missClaims.forUserSince(user.id, now - 62 * DAY);
    const allowance = missAllowance(user, claims.map((c) => c.createdAt), now);
    const elig = missEligibility(r, allowance, now, this.ctx.config.missWindowMs);
    const charges = (await this.ctx.store.ledger.byRef(user.id, 'render', r.id)).filter((x) => x.kind === 'charge');
    const chargedFrom: BucketSplit = { free: 0, plan: 0, purchased: 0 };
    for (const c of charges) chargedFrom[c.bucket] -= c.seconds;
    const retryAvailable = r.status === 'failed' && r.refundKind === 'failure' && !r.retryOf && !(await this.ctx.store.renders.retryOf(r.id));
    const video = r.videoAssetId ? await this.ctx.store.assets.get(r.videoAssetId) : null;
    let etaS: number | undefined;
    if (!TERMINAL.has(r.status)) {
      const total = this.eta.estimateMs(r.model, r.durationS);
      etaS = Math.max(1, Math.round((total - (now - (r.submittedAt ?? r.createdAt))) / 1000));
    }
    return {
      id: r.id,
      ...(r.ideaId ? { ideaId: r.ideaId } : {}),
      ...(r.previewId ? { previewId: r.previewId } : {}),
      status: r.status,
      ...(r.progress !== null ? { progress: r.progress } : {}),
      ...(etaS !== undefined ? { etaS } : {}),
      ...(r.stage ? { stage: r.stage } : {}),
      prompt: r.prompt,
      ...(r.motionPrompt ? { motionPrompt: r.motionPrompt } : {}),
      promptSent: r.promptSent,
      tier: r.tier,
      durationS: r.durationS,
      aspect: r.aspect,
      audio: r.audio,
      model: r.model,
      modelName: modelName(r.model),
      ...(r.videoAssetId ? { videoUrl: this.assets.url(r.videoAssetId) } : {}),
      ...(r.exportAssetId ? { exportUrl: this.assets.url(r.exportAssetId) } : {}),
      ...(r.posterAssetId ? { posterUrl: this.assets.url(r.posterAssetId), posterAssetId: r.posterAssetId } : {}),
      ...(r.stillAssetId ? { stillUrl: this.assets.url(r.stillAssetId) } : {}),
      ...(video?.w ? { w: video.w } : {}),
      ...(video?.h ? { h: video.h } : {}),
      chargedSeconds: r.chargedSeconds,
      chargedFrom,
      ...(r.refundedAt ? { refund: { seconds: r.refundSeconds, reason: r.refundReason ?? '', at: iso(r.refundedAt), kind: r.refundKind ?? 'failure' } } : {}),
      ...(r.errorCode ? { error: { code: r.errorCode, message: r.errorMessage ?? '' } } : {}),
      createdAt: iso(r.createdAt),
      ...(r.readyAt ? { readyAt: iso(r.readyAt) } : {}),
      ...(r.keptAt ? { keptAt: iso(r.keptAt) } : {}),
      watermarkedExport: r.watermarkedExport,
      miss: { allowed: elig.allowed, ...(elig.reason ? { reason: elig.reason } : {}), refundsLeft: allowance.left },
      retryAvailable,
      favorite: r.favorite,
    };
  }

  /* ------------------------------------------------------- keep and miss */

  /** RES-02: saving, sharing or downloading keeps the clip, which closes the miss refund. */
  async keep(user: UserRow, id: string, action: KeepAction): Promise<{ ok: true; firstKeep: boolean }> {
    const r = await this.get(user, id);
    if (r.status !== 'ready') throw new HttpError(409, 'conflict', 'This clip is not ready to save.');
    const now = this.ctx.now();
    if (!r.keptAt) await this.ctx.store.renders.update(r.id, { keptAt: now, updatedAt: now });
    const firstKeep = !user.firstKeptAt;
    if (firstKeep) await this.ctx.store.users.update(user.id, { firstKeptAt: now });
    this.ctx.log.info('render.kept', { uid: userTag(user.id), action });
    return { ok: true, firstKeep };
  }

  /** RES-03: "Not what I asked" gives the seconds back in one tap, within the rules. */
  async miss(user: UserRow, id: string, reason: MissReason, note?: string): Promise<MissResponse> {
    const now = this.ctx.now();
    const refunded = await this.ctx.store.tx(async (tx) => {
      const u = (await tx.users.get(user.id))!;
      const r = await tx.renders.get(id);
      if (!r || r.userId !== user.id || r.deletedAt) throw new HttpError(404, 'not_found', 'That clip is gone.');
      const claims = await tx.missClaims.forUserSince(u.id, now - 62 * DAY);
      const allowance = missAllowance(u, claims.map((c) => c.createdAt), now);
      const elig = missEligibility(r, allowance, now, this.ctx.config.missWindowMs);
      if (!elig.allowed) throw new HttpError(409, 'conflict', elig.reason!);
      const seconds = await this.ctx.ledger.refund(tx, {
        userId: u.id,
        refType: 'render',
        refId: r.id,
        unit: 'seconds',
        idemKey: `refund:render:${r.id}`,
        label: `Refund · ${MISS_LABELS[reason]}`,
        now,
      });
      await tx.missClaims.insert({ id: newId('miss', now), renderId: r.id, userId: u.id, reason, note: note?.slice(0, 500) ?? null, seconds, createdAt: now });
      await tx.renders.update(r.id, { status: 'refunded', refundedAt: now, refundKind: 'miss', refundSeconds: seconds, refundReason: MISS_LABELS[reason], missReason: reason, missNote: note ?? null, updatedAt: now });
      // Abuse signal: over half of a week's renders refunded drops the cap to 1 for 30 days.
      const renders = (await tx.renders.forUser(u.id)).filter((x) => x.createdAt >= now - 7 * DAY && x.chargedSeconds > 0);
      const misses = [...claims.map((c) => c.createdAt), now];
      if (abuseSignal(renders.map((x) => x.createdAt), misses, now) && u.missCapOverride === null) {
        await tx.users.update(u.id, {
          missCapOverride: 1,
          missCapUntil: now + 30 * DAY,
          missCapNote: 'Many refunds in a short time, so refunds are limited to 1 for the next 30 days.',
        });
      }
      return seconds;
    });
    void this.makeReference(id).catch((err) => this.ctx.log.warn('render.reference_failed', errInfo(err)));
    const balance = await this.users.balance(user.id);
    this.ctx.log.info('render.miss', { uid: userTag(user.id), reason, seconds: refunded });
    return { refundedSeconds: refunded, balance, missRefundsLeft: balance.missRefundsLeft };
  }

  /** The refunded clip stays in the idea as a low-res, marked reference. */
  async makeReference(id: string) {
    const r = await this.ctx.store.renders.get(id);
    if (!r?.videoAssetId) return;
    const video = await this.ctx.store.assets.get(r.videoAssetId);
    if (!video?.storageKey) return;
    const out = join(this.ctx.tmpDir, `${id}-ref.mp4`);
    await this.ctx.ffmpeg.lowResReference(await this.assets.path(video), out);
    const ref = await this.assets.saveFile(r.userId, 'reference', out, 'video/mp4', { ideaId: r.ideaId, watermarked: true, prompt: r.prompt });
    await rm(out, { force: true });
    const old = [r.videoAssetId, r.exportAssetId].filter((x): x is string => !!x);
    await this.ctx.store.renders.update(id, { videoAssetId: ref.id, exportAssetId: ref.id, watermarkedExport: true });
    for (const a of old) {
      const row = await this.ctx.store.assets.get(a);
      if (row?.storageKey) await this.ctx.media.delete(row.storageKey);
      await this.ctx.store.assets.update(a, { deletedAt: this.ctx.now() });
    }
  }

  /** GEN-01: Cancel only while queued, with a full refund. */
  async cancel(user: UserRow, id: string): Promise<RenderStatus> {
    const now = this.ctx.now();
    await this.ctx.store.tx(async (tx) => {
      const r = await tx.renders.get(id);
      if (!r || r.userId !== user.id) throw new HttpError(404, 'not_found', 'That clip is gone.');
      if (r.status !== 'queued' || r.providerJobId) throw new HttpError(409, 'conflict', "It's already making frames, so it can't be stopped. If it fails, the seconds come back.");
      const seconds = await this.ctx.ledger.refund(tx, { userId: user.id, refType: 'render', refId: r.id, unit: 'seconds', idemKey: `refund:render:${r.id}`, label: 'Refund · cancelled', now });
      await tx.renders.update(r.id, { status: 'cancelled', stage: 'Cancelled', refundedAt: now, refundKind: 'cancel', refundSeconds: seconds, refundReason: 'You cancelled it', updatedAt: now });
    });
    return this.status(user, id);
  }

  /** GEN-03: one free retry with the same settings after a failure. */
  async retry(user: UserRow, id: string): Promise<RenderCreateResponse> {
    const r = await this.get(user, id);
    if (r.status !== 'failed' || r.refundKind !== 'failure' || r.retryOf) throw new HttpError(409, 'conflict', 'The free retry is only for a clip that failed.');
    if (await this.ctx.store.renders.retryOf(r.id)) throw new HttpError(409, 'conflict', 'You already used the free retry for this clip.');
    const now = this.ctx.now();
    const quoteId = newId('qt', now);
    await this.ctx.store.quotes.insert({
      id: quoteId,
      userId: user.id,
      kind: 'render',
      tier: r.tier,
      durationS: r.durationS,
      aspect: r.aspect,
      audio: r.audio,
      count: null,
      hd: false,
      seconds: 0,
      previews: 0,
      createdAt: now,
      expiresAt: now + 60_000,
      usedAt: null,
      preflightDecision: 'allow',
      preflightModel: r.model,
      promptSent: r.promptSent,
    });
    return this.create(
      user,
      {
        quoteId,
        ...(r.ideaId ? { ideaId: r.ideaId } : {}),
        ...(r.previewId ? { previewId: r.previewId } : {}),
        ...(r.sourceAssetId ? { sourceAssetId: r.sourceAssetId } : {}),
        ...(!r.previewId && !r.sourceAssetId && r.parentRenderId ? { parentRenderId: r.parentRenderId } : {}),
        prompt: r.prompt,
        ...(r.motionPrompt ? { motionPrompt: r.motionPrompt } : {}),
        tier: r.tier,
        durationS: r.durationS as RenderRequest['durationS'],
        aspect: r.aspect,
        audio: r.audio,
      },
      { free: true, retryOf: r.id },
    );
  }

  async feedback(user: UserRow, id: string, req: FeedbackRequest): Promise<void> {
    const r = await this.get(user, id);
    const now = this.ctx.now();
    await this.ctx.store.renders.update(r.id, { thumbs: req.thumbs, updatedAt: now });
    await this.ctx.store.feedback.insert({ id: newId('fb', now), userId: user.id, renderId: r.id, thumbs: req.thumbs, reason: req.reason ?? null, note: req.note?.slice(0, 500) ?? null, createdAt: now });
  }

  /** OpenRouter's callback for a finished job: poll it now instead of waiting. */
  async onProviderEvent(jobId: string): Promise<boolean> {
    const r = await this.ctx.store.renders.byProviderJob(jobId);
    if (!r) return false;
    this.worker?.kick(r.id);
    return true;
  }
}

const tierLabel = (t: string) => (t === 'draft' ? 'Draft' : t === 'best' ? 'Best' : 'Standard');

/**
 * Runs renders in the background: submit, poll (and webhook), download, store, mark and
 * notify. Every step reads the render's state first, so a crash or restart resumes it.
 * Refunds on failed, cancelled or expired jobs, the 10-minute timeout, a download error,
 * or an output shorter than half the requested length (GEN-03).
 */
export class RenderWorker {
  private readonly timers = new Map<string, NodeJS.Timeout>();
  private readonly running = new Set<string>();
  private stopped = false;

  constructor(
    private readonly ctx: Ctx,
    private readonly renders: RenderService,
    private readonly assets: AssetService,
    private readonly users: UserService,
  ) {}

  async start() {
    for (const r of await this.ctx.store.renders.active()) this.schedule(r.id, 0);
  }

  stop() {
    this.stopped = true;
    for (const t of this.timers.values()) clearTimeout(t);
    this.timers.clear();
  }

  enqueue(id: string) {
    this.schedule(id, 0);
  }

  kick(id: string) {
    this.schedule(id, 0);
  }

  /** Waits until a render reaches a final state (tests). */
  async settle(id: string, timeoutMs = 20_000): Promise<RenderRow> {
    const started = Date.now();
    for (;;) {
      const r = await this.ctx.store.renders.get(id);
      if (r && TERMINAL.has(r.status) && !this.running.has(id)) return r;
      if (Date.now() - started > timeoutMs) throw new Error(`render ${id} did not finish`);
      await new Promise((res) => setTimeout(res, 20));
    }
  }

  private pollEveryMs() {
    return this.ctx.gen.name === 'mock' ? Math.min(800, Math.max(25, 800 * this.ctx.config.gen.mock.delayScale)) : this.ctx.config.worker.pollIntervalMs;
  }

  private schedule(id: string, ms: number) {
    if (this.stopped) return;
    const prev = this.timers.get(id);
    if (prev) clearTimeout(prev);
    const t = setTimeout(() => {
      this.timers.delete(id);
      void this.step(id);
    }, ms);
    t.unref?.();
    this.timers.set(id, t);
  }

  private async step(id: string) {
    if (this.running.has(id)) {
      this.schedule(id, 50);
      return;
    }
    this.running.add(id);
    try {
      const r = await this.ctx.store.renders.get(id);
      if (!r || TERMINAL.has(r.status)) return;
      if (r.status === 'queued') await this.submit(r);
      else if (r.status === 'generating') await this.poll(r);
      else if (r.status === 'finalizing') await this.finalize(r, null);
    } catch (err) {
      this.ctx.log.error('render.step_failed', { renderId: id, ...errInfo(err) });
      const r = await this.ctx.store.renders.get(id);
      if (r && !TERMINAL.has(r.status)) await this.fail(r, 'server_error', 'Something went wrong on our side.');
    } finally {
      this.running.delete(id);
    }
  }

  private async submit(r: RenderRow) {
    const still = r.stillAssetId ? await this.ctx.store.assets.get(r.stillAssetId) : null;
    try {
      const { jobId } = await this.ctx.gen.submitVideo({
        model: r.model,
        prompt: r.promptSent,
        durationS: r.durationS,
        resolution: r.tier === 'draft' ? '480p' : '720p',
        aspect: videoRoute(this.ctx.config.gen.models, { tier: r.tier, aspect: r.aspect, durationS: r.durationS, realFace: false, hasStill: !!still }).providerAspect,
        audio: r.audio,
        ...(still?.storageKey ? { firstFrame: { dataUrl: await this.assets.dataUrl(still, 1280), path: await this.assets.path(still), meta: still.meta } } : {}),
        ...(r.seed !== null ? { seed: r.seed } : {}),
        ...(this.ctx.config.gen.openrouter.callbackBaseUrl ? { callbackUrl: `${this.ctx.config.gen.openrouter.callbackBaseUrl}/v1/webhooks/openrouter` } : {}),
      });
      const now = this.ctx.now();
      // The user may have cancelled while the job was being submitted: keep their refund.
      const cur = await this.ctx.store.renders.get(r.id);
      if (!cur || cur.status !== 'queued') {
        this.ctx.log.warn('render.cancelled_during_submit', { renderId: r.id });
        return;
      }
      await this.ctx.store.renders.update(r.id, { status: 'generating', stage: 'Queued', providerJobId: jobId, submittedAt: now, progress: 0, updatedAt: now });
      this.schedule(r.id, this.pollEveryMs());
    } catch (err) {
      if (err instanceof SpendCapError) return this.fail(r, 'spend_cap', 'Video is paused for today on our side.');
      const msg = err instanceof ProviderError ? err.message : 'The video service did not accept the job.';
      return this.fail(r, err instanceof ProviderError && err.opts.declined ? 'declined' : 'submit_failed', msg);
    }
  }

  private async poll(r: RenderRow) {
    const now = this.ctx.now();
    if (r.submittedAt && now - r.submittedAt > this.ctx.config.renderTimeoutMs) return this.fail(r, 'timeout', 'It took longer than 10 minutes.');
    const p = await this.ctx.gen.pollVideo(r.providerJobId!);
    if (p.status === 'completed') {
      await this.ctx.store.renders.update(r.id, { status: 'finalizing', stage: 'Finishing', progress: 0.97, costUsd: p.costUsd ?? r.costUsd, updatedAt: now });
      return this.finalize({ ...r, status: 'finalizing' }, p.costUsd ?? null);
    }
    if (p.status === 'failed' || p.status === 'cancelled' || p.status === 'expired') {
      return this.fail(r, p.declined ? 'declined' : p.status, p.error ?? (p.status === 'expired' ? 'The video service dropped the job.' : 'The video service could not finish it.'));
    }
    const progress = Math.max(r.progress ?? 0, Math.min(0.95, p.progress ?? r.progress ?? 0));
    await this.ctx.store.renders.update(r.id, { stage: p.status === 'pending' ? 'Queued' : 'Making frames', progress, updatedAt: now });
    this.schedule(r.id, this.pollEveryMs());
  }

  private async finalize(r: RenderRow, costUsd: number | null) {
    const raw = join(this.ctx.tmpDir, `${r.id}-raw.mp4`);
    const exp = join(this.ctx.tmpDir, `${r.id}-export.mp4`);
    const poster = join(this.ctx.tmpDir, `${r.id}-poster.jpg`);
    try {
      try {
        await this.ctx.gen.downloadVideo(r.providerJobId!, raw);
      } catch {
        return this.fail(r, 'download_failed', "We couldn't download the finished clip.");
      }
      const info = await this.ctx.ffmpeg.probe(raw).catch(() => null);
      if (!info || !info.video) return this.fail(r, 'bad_output', 'The clip came back broken.');
      if ((info.durationMs ?? 0) < (r.durationS * 1000) / 2) return this.fail(r, 'too_short', 'The clip came back shorter than half the length you paid for.');
      const user = (await this.ctx.store.users.get(r.userId))!;
      const video = await this.assets.saveFile(r.userId, 'video', raw, 'video/mp4', { ideaId: r.ideaId, prompt: r.prompt });
      await this.ctx.ffmpeg.posterFrame(raw, poster, Math.min(0.5, (info.durationMs ?? 1000) / 2000));
      const posterAsset = await this.assets.saveFile(r.userId, 'still', poster, 'image/jpeg', { ideaId: r.ideaId });
      const watermark = PLAN_RULES[user.plan].watermark;
      await this.ctx.ffmpeg.exportVideo(raw, exp, { watermark, w: info.w, h: info.h });
      const exportAsset = await this.assets.saveFile(r.userId, 'export', exp, 'video/mp4', { ideaId: r.ideaId, watermarked: watermark });
      const now = this.ctx.now();
      await this.ctx.store.renders.update(r.id, {
        status: 'ready',
        stage: 'Ready',
        progress: 1,
        videoAssetId: video.id,
        exportAssetId: exportAsset.id,
        posterAssetId: posterAsset.id,
        readyAt: now,
        watermarkedExport: watermark,
        ...(costUsd !== null ? { costUsd } : {}),
        updatedAt: now,
      });
      if (r.submittedAt) this.renders.eta.add(r.model, r.durationS, now - r.submittedAt);
      this.ctx.log.info('render.ready', { renderId: r.id, model: r.model, ms: r.submittedAt ? now - r.submittedAt : null });
      await this.notify(r, 'ready', posterAsset.id);
    } finally {
      await Promise.all([raw, exp, poster].map((p) => rm(p, { force: true })));
    }
  }

  /** Marks the render failed and refunds every second it was charged, once. */
  async fail(r: RenderRow, code: string, message: string) {
    const now = this.ctx.now();
    const reason = message.replace(/\.$/, '');
    const refunded = await this.ctx.store.tx(async (tx) => {
      const cur = await tx.renders.get(r.id);
      if (!cur || TERMINAL.has(cur.status)) return null;
      const seconds = await this.ctx.ledger.refund(tx, {
        userId: r.userId,
        refType: 'render',
        refId: r.id,
        unit: 'seconds',
        idemKey: `refund:render:${r.id}`,
        label: `Refund · ${code === 'declined' ? 'declined by the video service' : reason.charAt(0).toLowerCase() + reason.slice(1)}`,
        now,
      });
      await tx.renders.update(r.id, {
        status: 'failed',
        stage: 'Failed',
        errorCode: code,
        errorMessage: message,
        refundedAt: now,
        refundKind: 'failure',
        refundSeconds: seconds,
        refundReason: message,
        updatedAt: now,
      });
      return seconds;
    });
    if (refunded === null) return;
    this.ctx.log.warn('render.failed', { renderId: r.id, code, refunded });
    await this.notify({ ...r, chargedSeconds: refunded }, 'failed');
  }

  private async notify(r: RenderRow, outcome: 'ready' | 'failed', posterAssetId?: string) {
    const tokens = await this.users.pushTokens(r.userId);
    if (!tokens.length) return;
    const msg = renderPush(outcome, { renderId: r.id, prompt: r.prompt, seconds: r.chargedSeconds, ...(posterAssetId ? { posterUrl: this.assets.url(posterAssetId) } : {}) });
    await Promise.all(tokens.map((t) => this.ctx.push(t, msg)));
    await this.ctx.store.renders.update(r.id, { notifiedAt: this.ctx.now() });
  }
}
