import { rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { AccountDeleteResponse, AccountExportResponse, Idea, LedgerEntry, LedgerPage, LibraryDetail, LibraryFilter, LibraryItem, LibraryPage } from '../contract.js';
import { HttpError } from '../errors.js';
import { modelName } from '../gen/routes.js';
import { DAY, iso } from '../lib/time.js';
import type { LedgerRow } from '../billing/ledger-core.js';
import type { AssetRow, IdeaRow, RenderRow, UserRow } from '../store/types.js';
import type { AssetService } from './assets.js';
import type { Ctx } from './ctx.js';
import type { ImageService } from './images.js';
import type { PreviewService } from './previews.js';
import type { RenderService } from './renders.js';

const RENDER_STATUS: Record<RenderRow['status'], LibraryItem['status']> = {
  queued: 'rendering',
  generating: 'rendering',
  finalizing: 'rendering',
  ready: 'ready',
  failed: 'failed',
  refunded: 'refunded',
  cancelled: 'refunded',
};
const KEEP_DELETED_MS = 30 * DAY;
const BUCKETS = ['free', 'plan', 'purchased'];

type Row = LibraryItem & { _t: number };

/** LIB-01 to LIB-04: everything you made, kept until you delete it, on every device. */
export class LibraryService {
  constructor(
    private readonly ctx: Ctx,
    private readonly assets: AssetService,
    private readonly previews: PreviewService,
    private readonly renders: RenderService,
    private readonly images: ImageService,
  ) {}

  private async collect(user: UserRow, deleted: boolean): Promise<Row[]> {
    const now = this.ctx.now();
    const isShown = (d: number | null) => (deleted ? d !== null && now - d < KEEP_DELETED_MS : d === null);
    const [renders, assets, ideas] = await Promise.all([
      this.ctx.store.renders.forUser(user.id),
      this.ctx.store.assets.forUser(user.id),
      this.ctx.store.ideas.forUser(user.id),
    ]);
    const ideaById = new Map(ideas.map((i) => [i.id, i]));
    const out: Row[] = [];
    for (const r of renders) {
      if (!isShown(r.deletedAt)) continue;
      out.push({
        _t: r.createdAt,
        id: r.id,
        kind: 'video',
        ...(r.ideaId ? { ideaId: r.ideaId } : {}),
        ...(r.posterAssetId || r.stillAssetId ? { thumbUrl: this.assets.url((r.posterAssetId ?? r.stillAssetId)!) } : {}),
        ...(r.videoAssetId ? { mediaUrl: this.assets.url(r.videoAssetId) } : {}),
        durationS: r.durationS,
        status: RENDER_STATUS[r.status],
        ...(RENDER_STATUS[r.status] === 'rendering' ? { progress: r.progress ?? 0 } : {}),
        favorite: r.favorite,
        prompt: r.prompt,
        aspect: r.aspect,
        createdAt: iso(r.createdAt),
        ...(r.deletedAt ? { deletedAt: iso(r.deletedAt) } : {}),
      });
    }
    const ideasWithOutput = new Set<string>(renders.filter((r) => r.ideaId).map((r) => r.ideaId!));
    for (const a of assets) {
      if ((a.kind !== 'image' && a.kind !== 'poster' && a.kind !== 'edit') || !isShown(a.deletedAt)) continue;
      if (a.ideaId) ideasWithOutput.add(a.ideaId);
      const idea = a.ideaId ? ideaById.get(a.ideaId) : undefined;
      out.push({
        _t: a.createdAt,
        id: a.id,
        kind: a.mode === 'poster' || a.kind === 'poster' ? 'poster' : 'image',
        ...(a.ideaId ? { ideaId: a.ideaId } : {}),
        thumbUrl: this.assets.url(a.id),
        mediaUrl: this.assets.url(a.id),
        status: 'ready',
        favorite: a.favorite,
        prompt: a.prompt ?? idea?.prompt ?? '',
        aspect: idea?.aspect ?? '9:16',
        createdAt: iso(a.createdAt),
        ...(a.deletedAt ? { deletedAt: iso(a.deletedAt) } : {}),
      });
    }
    // Ideas that only have previews so far still show up (PRV-01: "the idea appears in Library").
    for (const idea of ideas) {
      if (ideasWithOutput.has(idea.id) || !isShown(idea.deletedAt)) continue;
      const { slots } = await this.previews.slots(idea.id);
      const first = slots.find((s) => s.status === 'ready');
      if (!first && !deleted) continue;
      out.push({
        _t: idea.createdAt,
        id: idea.id,
        kind: 'previews',
        ideaId: idea.id,
        ...(first?.url ? { thumbUrl: first.url, mediaUrl: first.url } : {}),
        status: slots.some((s) => s.status === 'pending') ? 'rendering' : 'ready',
        favorite: idea.favorite,
        prompt: idea.prompt,
        aspect: idea.aspect,
        createdAt: iso(idea.createdAt),
        ...(idea.deletedAt ? { deletedAt: iso(idea.deletedAt) } : {}),
      });
    }
    return out.sort((a, b) => b._t - a._t || (a.id < b.id ? 1 : -1));
  }

  async list(user: UserRow, q: { cursor?: string; filter?: LibraryFilter; q?: string; limit?: number }): Promise<LibraryPage> {
    const filter = q.filter ?? 'all';
    let rows = await this.collect(user, filter === 'deleted');
    if (filter === 'video') rows = rows.filter((r) => r.kind === 'video');
    if (filter === 'image') rows = rows.filter((r) => r.kind === 'image');
    if (filter === 'poster') rows = rows.filter((r) => r.kind === 'poster');
    if (filter === 'favorite') rows = rows.filter((r) => r.favorite);
    const needle = q.q?.trim().toLowerCase();
    if (needle) rows = rows.filter((r) => r.prompt.toLowerCase().includes(needle));
    if (q.cursor) {
      const [t, id] = Buffer.from(q.cursor, 'base64url').toString('utf8').split(':');
      const ct = Number(t);
      rows = rows.filter((r) => r._t < ct || (r._t === ct && r.id < (id ?? '')));
    }
    const limit = Math.min(Math.max(q.limit ?? 30, 1), 100);
    const page = rows.slice(0, limit);
    const last = page.at(-1);
    return {
      items: page.map(({ _t, ...item }) => item),
      ...(rows.length > limit && last ? { nextCursor: Buffer.from(`${last._t}:${last.id}`).toString('base64url') } : {}),
    };
  }

  private async find(user: UserRow, id: string): Promise<{ render?: RenderRow; asset?: AssetRow; idea?: IdeaRow }> {
    if (id.startsWith('rnd_')) {
      const render = await this.ctx.store.renders.get(id);
      if (render && render.userId === user.id) return { render };
    } else if (id.startsWith('ast_')) {
      const asset = await this.ctx.store.assets.get(id);
      if (asset && asset.userId === user.id) return { asset };
    } else if (id.startsWith('idea_')) {
      const idea = await this.ctx.store.ideas.get(id);
      if (idea && idea.userId === user.id) return { idea };
    }
    throw new HttpError(404, 'not_found', 'That item is gone.');
  }

  /** LIB-02: details with the exact prompt, model, cost and any refund. */
  async detail(user: UserRow, id: string): Promise<LibraryDetail> {
    const all = await this.collect(user, false);
    const deleted = await this.collect(user, true);
    const item = [...all, ...deleted].find((r) => r.id === id);
    if (!item) throw new HttpError(404, 'not_found', 'That item is gone.');
    const { _t, ...base } = item;
    const found = await this.find(user, id);
    if (found.render) {
      const r = found.render;
      return {
        ...base,
        ...(r.exportAssetId ? { exportUrl: this.assets.url(r.exportAssetId) } : {}),
        ...(r.posterAssetId ? { referenceAssetId: r.posterAssetId } : {}),
        promptSent: r.promptSent,
        tier: r.tier,
        model: r.model,
        modelName: modelName(r.model),
        cost: { seconds: r.chargedSeconds, previews: 0 },
        ...(r.refundedAt ? { refund: { seconds: r.refundSeconds, reason: r.refundReason ?? '', at: iso(r.refundedAt) } } : {}),
        ...(r.previewId ? { previewId: r.previewId } : {}),
        renderId: r.id,
      };
    }
    if (found.asset) {
      const a = found.asset;
      const model = (a.meta.model as string | undefined) ?? undefined;
      const exportId = (a.meta.exportAssetId as string | undefined) ?? a.id;
      return {
        ...base,
        exportUrl: this.assets.url(exportId),
        referenceAssetId: a.id,
        ...(model ? { model, modelName: modelName(model) } : {}),
        cost: { seconds: 0, previews: a.chargedPreviews },
        ...(a.previewId ? { previewId: a.previewId } : {}),
      };
    }
    return { ...base, cost: { seconds: 0, previews: 4 } };
  }

  async patch(user: UserRow, id: string, favorite: boolean | undefined) {
    const f = await this.find(user, id);
    if (favorite === undefined) return;
    if (f.render) await this.ctx.store.renders.update(id, { favorite });
    if (f.asset) await this.ctx.store.assets.update(id, { favorite });
    if (f.idea) await this.ctx.store.ideas.update(id, { favorite });
  }

  /** Deleted items stay in Recently deleted for 30 days (LIB-04). */
  async remove(user: UserRow, id: string) {
    const f = await this.find(user, id);
    const now = this.ctx.now();
    if (f.render) await this.ctx.store.renders.update(id, { deletedAt: now });
    if (f.asset) await this.ctx.store.assets.update(id, { deletedAt: now });
    if (f.idea) await this.ctx.store.ideas.update(id, { deletedAt: now });
  }

  async restore(user: UserRow, id: string) {
    const f = await this.find(user, id);
    if (f.render) await this.ctx.store.renders.update(id, { deletedAt: null });
    if (f.asset) await this.ctx.store.assets.update(id, { deletedAt: null });
    if (f.idea) await this.ctx.store.ideas.update(id, { deletedAt: null });
  }

  /** ACC-02 "Delete all creations": removes the files now. Ledger entries stay (they are the record of money). */
  async deleteAll(user: UserRow): Promise<{ deleted: number }> {
    const now = this.ctx.now();
    let n = 0;
    for (const r of await this.ctx.store.renders.forUser(user.id)) {
      if (['queued', 'generating', 'finalizing'].includes(r.status)) continue;
      await this.ctx.store.renders.update(r.id, { deletedAt: now, videoAssetId: null, exportAssetId: null, posterAssetId: null });
      n++;
    }
    for (const a of await this.ctx.store.assets.forUser(user.id)) {
      if (a.storageKey) await this.ctx.media.delete(a.storageKey);
      await this.ctx.store.assets.update(a.id, { deletedAt: now, storageKey: null });
    }
    for (const i of await this.ctx.store.ideas.forUser(user.id)) await this.ctx.store.ideas.update(i.id, { deletedAt: now });
    return { deleted: n };
  }

  async idea(user: UserRow, ideaId: string): Promise<Idea> {
    const idea = await this.ctx.store.ideas.get(ideaId);
    if (!idea || idea.userId !== user.id) throw new HttpError(404, 'not_found', 'That idea is gone.');
    const { slots, history } = await this.previews.slots(idea.id);
    const renders = (await this.ctx.store.renders.forIdea(idea.id)).filter((r) => !r.deletedAt);
    const images = (await this.ctx.store.assets.forUser(user.id)).filter((a) => a.ideaId === idea.id && !a.deletedAt && ['image', 'poster', 'edit'].includes(a.kind));
    return {
      ...this.previews.ideaHeader(idea),
      slots,
      history,
      renders: await Promise.all(renders.map((r) => this.renders.toStatus(user, r))),
      images: await Promise.all(images.map((a) => this.images.result(a))),
    };
  }

  /* -------------------------------------------------------------- ledger */

  /** PAY-01: one row per event; a charge split across buckets is one row with parts. */
  async ledger(user: UserRow, cursor?: string, all = false): Promise<LedgerPage> {
    const before = cursor ? (() => {
      const [at, id] = Buffer.from(cursor, 'base64url').toString('utf8').split(':');
      return { at: Number(at), id: id ?? '' };
    })() : undefined;
    const rows = await this.ctx.store.ledger.page({ userId: user.id, ...(before ? { before } : {}), limit: 200 });
    // Free daily grants and their end-of-day expiry are shown as the balance rows, not as ledger lines.
    const visible = all ? rows : rows.filter((r) => !(r.bucket === 'free' && (r.kind === 'free_grant' || r.kind === 'expire') && !r.idemKey?.startsWith('welcome:')));
    const groups = new Map<string, LedgerRow[]>();
    for (const r of visible) {
      const key = r.kind === 'charge' || r.kind === 'refund' ? `${r.kind}:${r.refType}:${r.refId}:${r.idemKey?.split('#')[0]}` : r.id;
      groups.set(key, [...(groups.get(key) ?? []), r]);
    }
    const entries: LedgerEntry[] = [];
    for (const g of groups.values()) {
      const first = g[0]!;
      entries.push({
        id: first.id,
        at: iso(Math.max(...g.map((r) => r.at))),
        kind: first.kind,
        seconds: g.reduce((a, r) => a + r.seconds, 0),
        previews: g.reduce((a, r) => a + r.previews, 0),
        bucket: [...g].sort((a, b) => BUCKETS.indexOf(a.bucket) - BUCKETS.indexOf(b.bucket))[0]!.bucket,
        label: first.label,
        parts: [...g].sort((a, b) => BUCKETS.indexOf(a.bucket) - BUCKETS.indexOf(b.bucket)).map((r) => ({ bucket: r.bucket, seconds: r.seconds, previews: r.previews })),
        ...(first.refId && first.refType === 'render' ? { refId: first.refId } : {}),
        ...(first.thumbAssetId ? { thumbUrl: this.assets.url(first.thumbAssetId) } : {}),
      });
    }
    entries.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
    const last = rows.at(-1);
    return { entries: entries.slice(0, 100), ...(rows.length === 200 && last ? { nextCursor: Buffer.from(`${last.at}:${last.id}`).toString('base64url') } : {}) };
  }

  /* ------------------------------------------------------------- account */

  /** ACC-02 "Download my data": creations and the full ledger as JSON, behind a signed link. */
  async exportAccount(user: UserRow): Promise<AccountExportResponse> {
    const library = await this.list(user, { limit: 100 });
    const ledger = await this.ctx.store.ledger.all(user.id);
    const data = {
      exportedAt: iso(this.ctx.now()),
      account: { userId: user.id, plan: user.plan, createdAt: iso(user.createdAt), email: user.email },
      creations: library.items,
      ledger: ledger.map((r) => ({ at: iso(r.at), kind: r.kind, bucket: r.bucket, seconds: r.seconds, previews: r.previews, label: r.label, expiresAt: r.expiresAt ? iso(r.expiresAt) : null })),
    };
    const path = join(this.ctx.tmpDir, `${user.id}-export.json`);
    await writeFile(path, JSON.stringify(data, null, 2));
    try {
      const asset = await this.assets.saveFile(user.id, 'export', path, 'application/json', {});
      return { url: this.assets.url(asset.id) };
    } finally {
      await rm(path, { force: true });
    }
  }

  /** ACC-02: deletes creations now and the account within 30 days; tokens stop working at once. */
  async deleteAccount(user: UserRow): Promise<AccountDeleteResponse> {
    const now = this.ctx.now();
    await this.deleteAll(user);
    const scheduledFor = now + 30 * DAY;
    await this.ctx.store.users.update(user.id, { deletedAt: now, deleteScheduledFor: scheduledFor, tokenVersion: user.tokenVersion + 1, appleSub: null, googleSub: null, email: null });
    return { scheduledFor: iso(scheduledFor) };
  }
}
