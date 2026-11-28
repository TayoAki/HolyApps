import { rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { PLAN_RULES, PREVIEW_COSTS } from '../billing/catalog.js';
import { NotEnoughError } from '../billing/ledger.js';
import type { EditRequest, EditResponse, ImageRequest, ImageResult } from '../contract.js';
import { HttpError } from '../errors.js';
import { imageModel } from '../gen/routes.js';
import { ProviderError, SpendCapError } from '../gen/types.js';
import { newId } from '../lib/ids.js';
import { iso } from '../lib/time.js';
import { errInfo } from '../log.js';
import { ruleFindings } from '../safety/rules.js';
import type { AssetRow, UserRow } from '../store/types.js';
import type { AssetService } from './assets.js';
import type { Ctx } from './ctx.js';
import { label } from './previews.js';
import { assertNotOnHold } from './quotes.js';

/** Image and Poster finals ("Make it HD · 3 previews") and brush edits ("Apply · 2 previews"). */
export class ImageService {
  constructor(
    private readonly ctx: Ctx,
    private readonly assets: AssetService,
  ) {}

  async result(a: AssetRow): Promise<ImageResult> {
    const exportId = (a.meta.exportAssetId as string | undefined) ?? a.id;
    return {
      assetId: a.id,
      ...(a.ideaId ? { ideaId: a.ideaId } : {}),
      url: this.assets.url(a.id),
      exportUrl: this.assets.url(exportId),
      w: a.w ?? 0,
      h: a.h ?? 0,
      chargedPreviews: a.chargedPreviews,
      mode: a.kind === 'poster' ? 'poster' : 'image',
      prompt: a.prompt ?? '',
      createdAt: iso(a.createdAt),
      favorite: a.favorite,
    };
  }

  private async charge(user: UserRow, amount: number, ref: string, text: string) {
    const now = this.ctx.now();
    try {
      await this.ctx.store.tx(async (tx) => {
        await this.ctx.ledger.settle(tx, user, now);
        await this.ctx.ledger.charge(tx, { userId: user.id, unit: 'previews', amount, groupKey: `charge:${ref}`, refType: 'image', refId: ref, label: text, now });
      });
    } catch (err) {
      if (err instanceof NotEnoughError) throw new HttpError(402, 'not_enough', `You need ${err.short} more preview${err.short === 1 ? '' : 's'} for this.`, { shortBy: { seconds: 0, previews: err.short } });
      throw err;
    }
  }

  private async refund(user: UserRow, ref: string, why: string) {
    const now = this.ctx.now();
    await this.ctx.store.tx((tx) => this.ctx.ledger.refund(tx, { userId: user.id, refType: 'image', refId: ref, unit: 'previews', idemKey: `refund:image:${ref}`, label: `Refund · ${why}`, now }));
  }

  /** Free exports carry the corner mark; the clean original is kept for on-screen viewing. */
  private async withExport(user: UserRow, a: AssetRow): Promise<AssetRow> {
    const watermark = PLAN_RULES[user.plan].watermark;
    const out = join(this.ctx.tmpDir, `${a.id}-export.jpg`);
    try {
      await this.ctx.ffmpeg.exportImage(await this.assets.path(a), out, { watermark, w: a.w ?? 1024, h: a.h ?? 1024 });
      const exp = await this.assets.saveFile(user.id, 'export', out, 'image/jpeg', { ideaId: a.ideaId, watermarked: watermark });
      const meta = { ...a.meta, exportAssetId: exp.id };
      await this.ctx.store.assets.update(a.id, { meta, watermarked: watermark });
      return { ...a, meta, watermarked: watermark };
    } finally {
      await rm(out, { force: true });
    }
  }

  async create(user: UserRow, req: ImageRequest): Promise<ImageResult> {
    assertNotOnHold(user, this.ctx.now());
    const hard = ruleFindings(req.prompt).filter((f) => f.hard);
    if (hard.length) throw new HttpError(422, 'declined', `${hard[0]!.message} No previews used.`);
    let source: AssetRow | null = null;
    let ideaId = req.ideaId ?? null;
    let prompt = req.prompt;
    if (req.previewId) {
      const p = await this.ctx.store.previews.get(req.previewId);
      if (!p || p.userId !== user.id || !p.assetId) throw new HttpError(404, 'not_found', 'That preview is gone.');
      source = await this.ctx.store.assets.get(p.assetId);
      ideaId = p.ideaId;
      prompt = p.framePrompt;
    }
    const cost = req.hd ? PREVIEW_COSTS.hdImage : PREVIEW_COSTS.image;
    const ref = newId('img', this.ctx.now());
    await this.charge(user, cost, ref, `${label(req.prompt)} · ${req.mode === 'poster' ? 'HD poster' : 'HD image'}`);
    try {
      const out = await this.ctx.gen.image({
        purpose: 'hd',
        model: imageModel(this.ctx.config.gen.models, 'hd', req.mode),
        prompt,
        aspect: req.aspect,
        resolution: this.ctx.config.gen.hdResolution,
        mode: req.mode,
        ...(source?.storageKey ? { references: [await this.assets.dataUrl(source, 1024)], sourcePath: await this.assets.path(source), sourceMeta: source.meta } : {}),
      });
      let a = await this.assets.saveBytes(user.id, req.mode === 'poster' ? 'poster' : 'image', out.bytes, out.contentType, {
        ideaId,
        ...(req.previewId ? { previewId: req.previewId } : {}),
        mode: req.mode,
        prompt: req.prompt,
        chargedPreviews: cost,
        meta: { ...out.meta, chargeRef: ref, model: out.model },
      });
      a = await this.withExport(user, a);
      return this.result(a);
    } catch (err) {
      this.ctx.log.warn('image.failed', errInfo(err));
      await this.refund(user, ref, "the image didn't come out");
      if (err instanceof SpendCapError) throw new HttpError(503, 'spend_cap', 'Images are paused for today on our side. Nothing was used.');
      throw new HttpError(502, 'provider_down', err instanceof ProviderError && err.opts.declined ? 'The image service declined this. No previews used.' : "That didn't come out. No previews used. Try again.");
    }
  }

  /** EDT-01: paint a mask, say what goes there (empty means remove). The original stays in the idea. */
  async edit(user: UserRow, req: EditRequest): Promise<EditResponse> {
    assertNotOnHold(user, this.ctx.now());
    // A preview tile can be edited directly (EDT-01 from the preview grid): resolve it to its image.
    let assetId = req.assetId;
    if (assetId.startsWith('prv_')) {
      const p = await this.ctx.store.previews.get(assetId);
      if (!p || p.userId !== user.id || !p.assetId) throw new HttpError(404, 'not_found', 'That preview is gone.');
      assetId = p.assetId;
    }
    const src = await this.ctx.store.assets.get(assetId);
    if (!src || src.userId !== user.id || !src.storageKey || !['preview', 'image', 'poster', 'edit'].includes(src.kind)) throw new HttpError(404, 'not_found', 'That image is gone.');
    const what = req.prompt?.trim() ?? '';
    if (what && ruleFindings(what).some((f) => f.hard)) throw new HttpError(422, 'declined', `${ruleFindings(what)[0]!.message} No previews used.`);
    const mask = Buffer.from(req.maskPngBase64.replace(/^data:image\/png;base64,/, ''), 'base64');
    if (mask.length < 50 || mask.length > 8 * 1024 * 1024) throw new HttpError(400, 'bad_request', 'Paint over the part you want to change first.');
    const ref = newId('edt', this.ctx.now());
    await this.charge(user, PREVIEW_COSTS.edit, ref, `Brush edit · ${PREVIEW_COSTS.edit} previews`);
    const maskPath = join(this.ctx.tmpDir, `${ref}-mask.png`);
    try {
      await writeFile(maskPath, mask);
      const instruction =
        req.op === 'remove' || !what
          ? 'Remove what is under the marked area and fill it in naturally to match the rest of the image. Change nothing else.'
          : `In the marked area only, replace what is there with: ${what}. Match the light, style and perspective. Change nothing else.`;
      const out = await this.ctx.gen.image({
        purpose: 'edit',
        model: this.ctx.config.gen.models.edit,
        prompt: instruction,
        aspect: (src.w && src.h ? closestAspect(src.w / src.h) : '9:16'),
        resolution: '1K',
        references: [await this.assets.dataUrl(src, 1536)],
        markup: `data:image/png;base64,${mask.toString('base64')}`,
        sourcePath: await this.assets.path(src),
        sourceMeta: src.meta,
        ...(src.mode ? { mode: src.mode } : {}),
      });
      const a = await this.assets.saveBytes(user.id, 'edit', out.bytes, out.contentType, {
        ideaId: src.ideaId,
        previewId: src.previewId,
        mode: src.mode,
        prompt: src.prompt,
        chargedPreviews: PREVIEW_COSTS.edit,
        meta: { ...out.meta, editedFrom: src.id, op: req.op, chargeRef: ref },
      });
      return { assetId: a.id, url: this.assets.url(a.id), chargedPreviews: PREVIEW_COSTS.edit, w: a.w ?? 0, h: a.h ?? 0 };
    } catch (err) {
      this.ctx.log.warn('edit.failed', errInfo(err));
      await this.refund(user, ref, "the edit didn't come out");
      throw new HttpError(502, 'provider_down', "That edit didn't come out. No previews used. Try again.");
    } finally {
      await rm(maskPath, { force: true });
    }
  }
}

function closestAspect(r: number) {
  const all = [
    ['9:16', 9 / 16],
    ['3:4', 3 / 4],
    ['4:5', 4 / 5],
    ['1:1', 1],
    ['16:9', 16 / 9],
  ] as const;
  return all.reduce((best, cur) => (Math.abs(cur[1] - r) < Math.abs(best[1] - r) ? cur : best))[0];
}
