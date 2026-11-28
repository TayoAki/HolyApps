import { PREVIEW_COSTS } from '../billing/catalog.js';
import { NotEnoughError } from '../billing/ledger.js';
import type { Idea, MoreLikeThisResponse, PreviewEvent, PreviewsRequest, PreviewTile, RerollResponse } from '../contract.js';
import { HttpError } from '../errors.js';
import { localPlan, withStyle } from '../gen/prompts.js';
import { imageModel } from '../gen/routes.js';
import { ProviderError, SpendCapError, type FramePlan } from '../gen/types.js';
import { newId } from '../lib/ids.js';
import { iso } from '../lib/time.js';
import { errInfo, userTag } from '../log.js';
import { ruleFindings } from '../safety/rules.js';
import type { IdeaRow, PreviewRow, UserRow } from '../store/types.js';
import type { AssetService } from './assets.js';
import type { Ctx } from './ctx.js';
import { assertNotOnHold } from './quotes.js';

export const SLOTS = 4;

/**
 * PRV-01 and PRV-02: four still previews per idea, streamed as they land. The set is charged
 * up front in one atomic step (so two requests can't both spend the last previews), and each
 * tile that still fails after one automatic retry is refunded: "it does not count".
 */
export class PreviewService {
  constructor(
    private readonly ctx: Ctx,
    private readonly assets: AssetService,
  ) {}

  tile(p: PreviewRow): PreviewTile {
    return {
      previewId: p.id,
      ideaId: p.ideaId,
      index: p.idx,
      version: p.version,
      framePrompt: p.framePrompt,
      motionPrompt: p.motionPrompt,
      status: p.status,
      ...(p.assetId ? { url: this.assets.url(p.assetId) } : {}),
    };
  }

  private async withDims(t: PreviewTile, p: PreviewRow): Promise<PreviewTile> {
    if (!p.assetId) return t;
    const a = await this.ctx.store.assets.get(p.assetId);
    return a ? { ...t, ...(a.w ? { w: a.w } : {}), ...(a.h ? { h: a.h } : {}) } : t;
  }

  /** Runs a whole set. Keeps going if the client disconnects: the idea shows up in Library. */
  async startSet(user: UserRow, req: PreviewsRequest, emit: (e: PreviewEvent) => void): Promise<void> {
    const now = this.ctx.now();
    assertNotOnHold(user, now);
    const findings = ruleFindings(req.prompt).filter((f) => f.hard);
    if (findings.length) {
      emit({ type: 'error', code: 'declined', message: `${findings[0]!.message} No previews used.` });
      return;
    }
    let idea: IdeaRow | null = req.ideaId ? await this.ctx.store.ideas.get(req.ideaId) : null;
    if (idea && idea.userId !== user.id) idea = null;
    if (!idea) {
      idea = { id: newId('idea', now), userId: user.id, mode: req.mode, prompt: req.prompt, aspect: req.aspect, styleChips: req.styleChips ?? [], createdAt: now, deletedAt: null, favorite: false };
      await this.ctx.store.ideas.insert(idea);
    } else {
      idea = { ...idea, prompt: req.prompt, mode: req.mode, aspect: req.aspect, styleChips: req.styleChips ?? [] };
      await this.ctx.store.ideas.update(idea.id, { prompt: idea.prompt, mode: idea.mode, aspect: idea.aspect, styleChips: idea.styleChips });
    }
    const setId = newId('pset', now);
    const cost = SLOTS * PREVIEW_COSTS.tile;
    try {
      await this.ctx.store.tx(async (tx) => {
        await this.ctx.ledger.settle(tx, user, now);
        await this.ctx.ledger.charge(tx, {
          userId: user.id,
          unit: 'previews',
          amount: cost,
          groupKey: `charge:${setId}`,
          refType: 'previews',
          refId: setId,
          label: `${label(req.prompt)} · ${cost} previews`,
          now,
        });
      });
    } catch (err) {
      if (err instanceof NotEnoughError) {
        emit({ type: 'error', code: 'not_enough', message: 'You are out of previews for today. Get more with Plus.' });
        return;
      }
      throw err;
    }

    const plan = await this.planOrFallback({ prompt: req.prompt, mode: req.mode, aspect: req.aspect, styleChips: req.styleChips ?? [], count: SLOTS });
    const existing = await this.ctx.store.previews.forIdea(idea.id);
    const rows: PreviewRow[] = [];
    for (let i = 0; i < SLOTS; i++) {
      const version = Math.max(0, ...existing.filter((p) => p.idx === i).map((p) => p.version)) + 1;
      const row: PreviewRow = {
        id: newId('prv', now),
        ideaId: idea.id,
        userId: user.id,
        idx: i,
        version,
        framePrompt: plan.framePrompts[i]!,
        motionPrompt: plan.motionPrompts[i]!,
        model: null,
        assetId: null,
        costUsd: 0,
        status: 'pending',
        error: null,
        chargeRef: setId,
        createdAt: now,
      };
      await this.ctx.store.previews.insert(row);
      rows.push(row);
    }
    emit({ type: 'plan', ideaId: idea.id, framePrompts: plan.framePrompts, motionPrompts: plan.motionPrompts, previewIds: rows.map((r) => r.id), charged: cost });

    // CRE-04: reference photos ("Look like this", "Keep this subject") guide every tile.
    const reference = await this.referencesFor(user, req.referenceAssetIds ?? []);
    await Promise.all(
      rows.map(async (row) => {
        const ok = await this.generate(user, idea!, row, row.idx, reference);
        if (ok) {
          const fresh = (await this.ctx.store.previews.get(row.id))!;
          const t = await this.withDims(this.tile(fresh), fresh);
          emit({ type: 'tile', index: row.idx, previewId: row.id, url: t.url!, w: t.w ?? 0, h: t.h ?? 0 });
        } else {
          emit({ type: 'tile_failed', index: row.idx, previewId: row.id, message: "This one didn't come out. It didn't count.", refunded: 1 });
        }
      }),
    );
    const left = await this.left(user.id);
    emit({ type: 'done', ideaId: idea.id, previewsLeft: left.total, previewsLeftToday: left.today });
    this.ctx.log.info('previews.set', { uid: userTag(user.id), mode: req.mode });
  }

  private async planOrFallback(input: Parameters<typeof localPlan>[0]): Promise<FramePlan> {
    try {
      return await this.ctx.gen.plan(input);
    } catch (err) {
      this.ctx.log.warn('previews.plan_failed', errInfo(err));
      return localPlan(input);
    }
  }

  /** One tile, retried once. On a final failure the tile is refunded. */
  private async referencesFor(user: UserRow, ids: string[]) {
    const refs: { dataUrl: string; path: string; meta: Record<string, unknown> }[] = [];
    for (const id of ids.slice(0, 4)) {
      const a = await this.ctx.store.assets.get(id);
      if (!a || a.userId !== user.id || !a.storageKey) continue;
      refs.push({ dataUrl: await this.assets.dataUrl(a, 1024), path: await this.assets.path(a), meta: a.meta });
    }
    return refs.length ? { dataUrls: refs.map((r) => r.dataUrl), path: refs[0]!.path, meta: refs[0]!.meta } : undefined;
  }

  private async generate(user: UserRow, idea: IdeaRow, row: PreviewRow, variant: number, reference?: { dataUrls: string[]; path: string; meta: Record<string, unknown> }): Promise<boolean> {
    const model = imageModel(this.ctx.config.gen.models, 'preview', idea.mode);
    let lastErr: unknown;
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const out = await this.ctx.gen.image({
          purpose: idea.mode === 'poster' ? 'poster' : 'preview',
          model,
          prompt: row.framePrompt,
          aspect: idea.aspect,
          resolution: this.ctx.config.gen.previewResolution,
          variant: variant + (row.version - 1) * 2,
          mode: idea.mode,
          ...(reference ? { references: reference.dataUrls, sourceMeta: reference.meta } : {}),
        });
        const asset = await this.assets.saveBytes(user.id, 'preview', out.bytes, out.contentType, { ideaId: idea.id, previewId: row.id, mode: idea.mode, prompt: row.framePrompt, meta: out.meta });
        await this.ctx.store.previews.update(row.id, { status: 'ready', assetId: asset.id, model: out.model, costUsd: out.costUsd, error: null });
        return true;
      } catch (err) {
        lastErr = err;
        if (err instanceof SpendCapError || (err instanceof ProviderError && err.opts.declined)) break;
      }
    }
    this.ctx.log.warn('previews.tile_failed', { ...errInfo(lastErr) });
    const now = this.ctx.now();
    await this.ctx.store.previews.update(row.id, { status: 'failed', error: lastErr instanceof ProviderError ? lastErr.message : 'failed' });
    await this.ctx.store.tx((tx) =>
      this.ctx.ledger.refund(tx, { userId: user.id, refType: 'previews', refId: row.chargeRef, unit: 'previews', amount: 1, idemKey: `refund:preview:${row.id}`, label: "Refund · a preview didn't come out", now }),
    );
    return false;
  }

  private async left(userId: string) {
    const now = this.ctx.now();
    const live = await this.ctx.store.ledger.live(userId, now);
    let total = 0;
    let today = 0;
    for (const r of live) {
      total += r.previews;
      if (r.bucket === 'free') today += r.previews;
    }
    return { total, today };
  }

  private async owned(user: UserRow, previewId: string) {
    const p = await this.ctx.store.previews.get(previewId);
    if (!p || p.userId !== user.id) throw new HttpError(404, 'not_found', 'That preview is gone.');
    const idea = await this.ctx.store.ideas.get(p.ideaId);
    if (!idea || idea.deletedAt) throw new HttpError(404, 'not_found', 'That idea was deleted.');
    return { p, idea };
  }

  private async chargeOrThrow(user: UserRow, amount: number, ref: string, labelText: string) {
    const now = this.ctx.now();
    try {
      await this.ctx.store.tx(async (tx) => {
        await this.ctx.ledger.settle(tx, user, now);
        await this.ctx.ledger.charge(tx, { userId: user.id, unit: 'previews', amount, groupKey: `charge:${ref}`, refType: 'previews', refId: ref, label: labelText, now });
      });
    } catch (err) {
      if (err instanceof NotEnoughError) {
        throw new HttpError(402, 'not_enough', 'You are out of previews. Get more with Plus.', { shortBy: { seconds: 0, previews: err.short } });
      }
      throw err;
    }
  }

  /** PRV-02: a new version of one tile only (old versions stay in the idea). */
  async reroll(user: UserRow, previewId: string, prompt?: string): Promise<RerollResponse> {
    assertNotOnHold(user, this.ctx.now());
    const { p, idea } = await this.owned(user, previewId);
    const framePrompt = prompt?.trim() || p.framePrompt;
    if (ruleFindings(framePrompt).some((f) => f.hard)) throw new HttpError(422, 'declined', `${ruleFindings(framePrompt)[0]!.message} No previews used.`);
    const ref = newId('pset', this.ctx.now());
    await this.chargeOrThrow(user, PREVIEW_COSTS.reroll, ref, `${label(idea.prompt)} · re-roll`);
    const versions = (await this.ctx.store.previews.forIdea(idea.id)).filter((x) => x.idx === p.idx).map((x) => x.version);
    const row: PreviewRow = { ...p, id: newId('prv', this.ctx.now()), version: Math.max(...versions) + 1, framePrompt, status: 'pending', assetId: null, error: null, chargeRef: ref, createdAt: this.ctx.now() };
    await this.ctx.store.previews.insert(row);
    const ok = await this.generate(user, idea, row, p.idx + row.version);
    if (!ok) throw new HttpError(502, 'provider_down', "Previews are slow right now. That one didn't count. Try again.");
    const fresh = (await this.ctx.store.previews.get(row.id))!;
    const t = await this.withDims(this.tile(fresh), fresh);
    const left = await this.left(user.id);
    return { previewId: row.id, index: row.idx, version: row.version, url: t.url!, w: t.w ?? 0, h: t.h ?? 0, previewsLeftToday: left.today, previewsLeft: left.total };
  }

  /** PRV-02 "More like this": keeps the chosen tile and replaces the other three with takes around it. */
  async moreLikeThis(user: UserRow, previewId: string): Promise<MoreLikeThisResponse> {
    assertNotOnHold(user, this.ctx.now());
    const { p, idea } = await this.owned(user, previewId);
    const ref = newId('pset', this.ctx.now());
    await this.chargeOrThrow(user, PREVIEW_COSTS.moreLikeThis, ref, `${label(idea.prompt)} · more like this`);
    const plan = await this.planOrFallback({ prompt: idea.prompt, mode: idea.mode, aspect: idea.aspect, styleChips: idea.styleChips, count: 3, around: p.framePrompt });
    const all = await this.ctx.store.previews.forIdea(idea.id);
    const slots = [0, 1, 2, 3].filter((i) => i !== p.idx);
    const reference = p.assetId ? await this.referenceFor(p.assetId) : undefined;
    const tiles = await Promise.all(
      slots.map(async (idx, k) => {
        const row: PreviewRow = {
          id: newId('prv', this.ctx.now()),
          ideaId: idea.id,
          userId: user.id,
          idx,
          version: Math.max(0, ...all.filter((x) => x.idx === idx).map((x) => x.version)) + 1,
          framePrompt: plan.framePrompts[k]!,
          motionPrompt: plan.motionPrompts[k] ?? p.motionPrompt,
          model: null,
          assetId: null,
          costUsd: 0,
          status: 'pending',
          error: null,
          chargeRef: ref,
          createdAt: this.ctx.now(),
        };
        await this.ctx.store.previews.insert(row);
        await this.generate(user, idea, row, p.idx + k * 2 + 2, reference);
        const fresh = (await this.ctx.store.previews.get(row.id))!;
        return this.withDims(this.tile(fresh), fresh);
      }),
    );
    const left = await this.left(user.id);
    return { tiles, previewsLeftToday: left.today, previewsLeft: left.total };
  }

  private async referenceFor(assetId: string) {
    const a = await this.ctx.store.assets.get(assetId);
    if (!a?.storageKey) return undefined;
    return { dataUrls: [await this.assets.dataUrl(a, 768)], path: await this.assets.path(a), meta: a.meta };
  }

  /** Current version of each slot, plus every version (PRV-02: keep all versions). */
  async slots(ideaId: string): Promise<{ slots: PreviewTile[]; history: PreviewTile[] }> {
    const rows = await this.ctx.store.previews.forIdea(ideaId);
    const latest = new Map<number, PreviewRow>();
    for (const r of rows) if (!latest.has(r.idx) || latest.get(r.idx)!.version < r.version) latest.set(r.idx, r);
    const slots = await Promise.all([...latest.values()].sort((a, b) => a.idx - b.idx).map((r) => this.withDims(this.tile(r), r)));
    const history = await Promise.all([...rows].sort((a, b) => b.createdAt - a.createdAt || b.version - a.version).map((r) => this.withDims(this.tile(r), r)));
    return { slots, history };
  }

  ideaHeader(idea: IdeaRow): Pick<Idea, 'id' | 'mode' | 'prompt' | 'aspect' | 'styleChips' | 'createdAt'> {
    return { id: idea.id, mode: idea.mode, prompt: idea.prompt, aspect: idea.aspect, styleChips: idea.styleChips, createdAt: iso(idea.createdAt) };
  }
}

export function label(prompt: string): string {
  const p = withStyle(prompt, []).replace(/\s+/g, ' ').trim();
  const firstClause = p.split(/[,.;:!?]/)[0] ?? p;
  const words = firstClause.split(' ').slice(0, 5).join(' ');
  return words.length > 32 ? `${words.slice(0, 31)}…` : words || 'Untitled';
}
