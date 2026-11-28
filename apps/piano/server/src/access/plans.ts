import type { MeResponse, UnlockKind } from '../contract.js';
import { HttpError } from '../errors.js';
import type { SongRow, Store, UserRow } from '../store/db.js';
import { EntitlementUnavailableError, type EntitlementChecker } from './revenuecat.js';

export function monthStart(now: number): number {
  const d = new Date(now);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
}
export function nextMonthStart(now: number): number {
  const d = new Date(now);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
}

/**
 * Who may arrange what (spec "Monetization"): one free song of your own (used only when a song
 * reaches ready), Plus up to N new songs a month, or one song per $2.99 purchase. Songs already
 * made stay playable forever; this only gates new arrangements.
 *
 * Dev mode (no REVENUECAT_SECRET_KEY): the app's sandbox Plus is trusted via `devPlus`.
 */
export class AccessService {
  constructor(
    private readonly store: Store,
    private readonly entitlements: EntitlementChecker | null,
    private readonly opts: { plusSongsPerMonth: number; audioArrange: () => boolean; now?: () => number },
  ) {}

  private get now() {
    return (this.opts.now ?? Date.now)();
  }

  async isPlus(user: UserRow, devPlus: boolean): Promise<boolean> {
    if (!this.entitlements) return devPlus;
    if (user.plusUntil && user.plusUntil > this.now) return true;
    if (!user.revenuecatId) return false;
    try {
      return await this.entitlements.isEntitled(user.revenuecatId);
    } catch (err) {
      if (err instanceof EntitlementUnavailableError) throw new HttpError(503, 'server_error', "We couldn't check your plan right now. Please try again shortly.", { 'Retry-After': '30' });
      throw err;
    }
  }

  async me(user: UserRow, devPlus: boolean): Promise<MeResponse> {
    const plus = await this.isPlus(user, devPlus);
    const used = await this.store.countPlusSongsSince(user.id, monthStart(this.now));
    const free = user.freeSongId ? await this.store.getSong(user.freeSongId) : null;
    return {
      plan: plus ? 'plus' : 'free',
      freeSongAvailable: !user.freeSongId,
      ...(free ? { freeSongUsedOn: { songId: free.id, title: free.title } } : {}),
      monthlySongs: { used, limit: this.opts.plusSongsPerMonth, resetsAt: new Date(nextMonthStart(this.now)).toISOString() },
      unlocksAvailable: await this.store.availableUnlocks(user.id),
      audioArrange: this.opts.audioArrange(),
    };
  }

  /** Checks (and for purchases, reserves) the unlock for a new song. Throws 402 with a message to show. */
  async reserve(user: UserRow, unlock: UnlockKind, unlockToken: string | undefined, songId: string, devPlus: boolean): Promise<void> {
    if (unlock === 'free') {
      if (user.freeSongId) throw new HttpError(402, 'needs_purchase', 'Your free song is used. Arrange this one for $2.99, or get Plus.');
      const active = await this.store.activeFreeSong(user.id);
      if (active) throw new HttpError(402, 'needs_purchase', 'Your free song is still arranging. Wait for it, or arrange this one for $2.99.');
      return;
    }
    if (unlock === 'plus') {
      if (!(await this.isPlus(user, devPlus))) throw new HttpError(402, 'needs_purchase', 'Plus is not active. Arrange this song for $2.99, or start Plus.');
      const used = await this.store.countPlusSongsSince(user.id, monthStart(this.now));
      if (used >= this.opts.plusSongsPerMonth) {
        const date = new Date(nextMonthStart(this.now)).toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' });
        throw new HttpError(402, 'quota_exceeded', `You've made ${used} songs this month. Buy this one for $2.99, or wait until ${date}.`);
      }
      return;
    }
    if (!unlockToken || !(await this.store.reserveUnlock(unlockToken, user.id, songId))) {
      throw new HttpError(402, 'needs_purchase', "We couldn't find your song purchase. Tap Restore, or buy this song again.");
    }
  }

  /** On ready: the free song is now used (a failed song never uses it). */
  async consume(song: SongRow): Promise<void> {
    if (song.unlock === 'free') await this.store.setFreeSong(song.userId, song.id);
  }

  /** On failure: a purchase goes back to the user. */
  async release(song: SongRow): Promise<void> {
    if (song.unlock === 'purchase') await this.store.releaseUnlock(song.id);
  }
}
