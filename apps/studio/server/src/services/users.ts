import { createHash, randomInt } from 'node:crypto';
import { APPLE, GOOGLE, TokenError, verifyIdToken } from '../auth/jwt.js';
import { catalog, limitsFor } from '../billing/catalog.js';
import { lotsOf } from '../billing/ledger-core.js';
import { missAllowance } from '../billing/miss.js';
import { transferPlan } from '../billing/revenuecat.js';
import type { AuthResponse, Balance, Me, UpdateMeRequest } from '../contract.js';
import { HttpError } from '../errors.js';
import { newId } from '../lib/ids.js';
import { hmacHex, safeEqual } from '../lib/sign.js';
import { DAY, iso, safeTz } from '../lib/time.js';
import { userTag } from '../log.js';
import type { Repos, UserRow } from '../store/types.js';
import type { Ctx } from './ctx.js';

export const PHOTO_RULES_VERSION = '2026-11-28';

export function blankUser(id: string, now: number, over: Partial<UserRow> = {}): UserRow {
  return {
    id,
    createdAt: now,
    deviceId: null,
    tz: 'UTC',
    appleSub: null,
    googleSub: null,
    email: null,
    identityProvider: null,
    plan: 'free',
    productId: null,
    store: null,
    planAnchorAt: null,
    planExpiresAt: null,
    willRenew: false,
    billingIssueAt: null,
    rcOriginalTxn: null,
    holdUntil: null,
    holdReason: null,
    missCapOverride: null,
    missCapNote: null,
    missCapUntil: null,
    improveModel: false,
    firstKeptAt: null,
    mergedInto: null,
    deletedAt: null,
    deleteScheduledFor: null,
    photoRulesAt: null,
    photoRulesVersion: null,
    tokenVersion: 0,
    ...over,
  };
}

const normEmail = (e: string) => e.trim().toLowerCase();

export class UserService {
  constructor(private readonly ctx: Ctx) {}

  /* ------------------------------------------------------------ sessions */

  async authenticate(bearer: string | undefined): Promise<UserRow | null> {
    const parsed = this.ctx.tokens.parse(bearer?.replace(/^Bearer\s+/i, ''));
    if (!parsed) return null;
    const user = await this.ctx.store.users.get(parsed.userId);
    if (!user || user.deletedAt || user.mergedInto || user.tokenVersion !== parsed.version) return null;
    return user;
  }

  private issue(user: UserRow, isNew: boolean, merged?: AuthResponse['merged']): AuthResponse {
    return { userId: user.id, token: this.ctx.tokens.issue(user.id, user.tokenVersion), isNew, ...(merged ? { merged } : {}) };
  }

  /** ACT-01: an anonymous account in the background on the welcome screen, one per phone. */
  async anonymous(req: { deviceId: string; deviceCheckToken?: string; tz?: string }): Promise<AuthResponse> {
    const now = this.ctx.now();
    return this.ctx.store.tx(async (tx) => {
      const device = await tx.devices.get(req.deviceId);
      if (device) {
        const existing = await tx.users.get(device.userId);
        // Reuse the phone's anonymous account (a reinstall keeps its free use); never hand out a signed-in one.
        if (existing && !existing.deletedAt && !existing.mergedInto && !existing.identityProvider) {
          if (req.tz && safeTz(req.tz) !== existing.tz) await tx.users.update(existing.id, { tz: safeTz(req.tz) });
          return this.issue(existing, false);
        }
      }
      const user = blankUser(newId('usr', now), now, { deviceId: req.deviceId, tz: safeTz(req.tz) });
      await tx.users.insert(user);
      await tx.devices.upsert({
        id: req.deviceId,
        userId: user.id,
        // DeviceCheck tokens are verified with Apple's API in production (needs a DeviceCheck key); we keep a hash.
        deviceCheckHash: req.deviceCheckToken ? createHash('sha256').update(req.deviceCheckToken).digest('hex') : null,
        expoPushToken: null,
        createdAt: now,
        updatedAt: now,
      });
      await this.ctx.ledger.grantWelcome(tx, user, now);
      await this.ctx.ledger.settle(tx, user, now);
      this.ctx.log.info('auth.anonymous', { uid: userTag(user.id) });
      return this.issue(user, true);
    });
  }

  async apple(identityToken: string, anonymousToken?: string): Promise<AuthResponse> {
    const claims = await this.verify(() =>
      verifyIdToken(identityToken, { jwks: this.ctx.jwks.apple, issuers: APPLE.issuers, audiences: this.ctx.config.auth.appleAudiences, now: this.ctx.now() }),
    );
    const email = typeof claims.email === 'string' && (claims.email_verified === true || claims.email_verified === 'true') ? normEmail(claims.email) : null;
    return this.signInWith('apple', claims.sub, email, anonymousToken);
  }

  async google(idToken: string, anonymousToken?: string): Promise<AuthResponse> {
    if (!this.ctx.config.auth.googleClientIds.length) throw new HttpError(503, 'server_error', 'Google sign-in is not set up on this server yet. Use Apple or email.');
    const claims = await this.verify(() =>
      verifyIdToken(idToken, { jwks: this.ctx.jwks.google, issuers: GOOGLE.issuers, audiences: this.ctx.config.auth.googleClientIds, now: this.ctx.now() }),
    );
    const email = typeof claims.email === 'string' && (claims.email_verified === true || claims.email_verified === 'true') ? normEmail(claims.email) : null;
    return this.signInWith('google', claims.sub, email, anonymousToken);
  }

  private async verify<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (err) {
      if (err instanceof TokenError) throw new HttpError(401, 'unauthorized', "We couldn't confirm that sign-in. Please try again.");
      throw err;
    }
  }

  /** Six-digit code, valid 10 minutes, 5 tries. Delivered by email; in development it is logged. */
  async emailStart(emailIn: string): Promise<{ sent: true; devCode?: string }> {
    const email = normEmail(emailIn);
    const now = this.ctx.now();
    const prev = await this.ctx.store.emailCodes.get(email);
    if (prev && now - prev.createdAt < 30_000) throw new HttpError(429, 'rate_limited', 'We just sent a code. Wait a few seconds before asking again.', {}, { 'Retry-After': '30' });
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    await this.ctx.store.emailCodes.put({ email, codeHash: this.codeHash(email, code), expiresAt: now + 10 * 60_000, attempts: 0, createdAt: now });
    if (this.ctx.config.auth.emailDelivery === 'console') {
      // Development delivery: the code goes to the server log, not to an inbox.
      console.log(`[email] Proofreel sign-in code for ${email}: ${code}`);
    } else {
      this.ctx.log.error('email.delivery_not_configured', { delivery: this.ctx.config.auth.emailDelivery });
      throw new HttpError(503, 'server_error', "We couldn't send the email right now. Try Apple sign-in instead.");
    }
    return { sent: true, ...(this.ctx.config.auth.emailDevEcho ? { devCode: code } : {}) };
  }

  async emailVerify(emailIn: string, code: string, anonymousToken?: string): Promise<AuthResponse> {
    const email = normEmail(emailIn);
    const now = this.ctx.now();
    const row = await this.ctx.store.emailCodes.get(email);
    if (!row || row.expiresAt < now) throw new HttpError(400, 'bad_request', 'That code has expired. Ask for a new one.');
    if (row.attempts >= 5) throw new HttpError(429, 'rate_limited', 'Too many tries. Ask for a new code.');
    if (!safeEqual(row.codeHash, this.codeHash(email, code.trim()))) {
      await this.ctx.store.emailCodes.put({ ...row, attempts: row.attempts + 1 });
      throw new HttpError(400, 'bad_request', "That code isn't right. Check the email and try again.");
    }
    await this.ctx.store.emailCodes.delete(email);
    return this.signInWith('email', email, email, anonymousToken);
  }

  private codeHash(email: string, code: string) {
    return hmacHex(this.ctx.config.authSecret ?? 'dev', `email:${email}:${code}`);
  }

  /**
   * ACT-05. Existing account: the anonymous one on this phone is merged into it ("Added 3
   * clips and 12 seconds"). New identity: it is attached to the anonymous account in place.
   */
  async signInWith(provider: 'apple' | 'google' | 'email', sub: string, email: string | null, anonymousToken?: string): Promise<AuthResponse> {
    const now = this.ctx.now();
    const anon = anonymousToken ? await this.authenticate(anonymousToken) : null;
    return this.ctx.store.tx(async (tx) => {
      const existing =
        provider === 'apple' ? await tx.users.byAppleSub(sub) : provider === 'google' ? await tx.users.byGoogleSub(sub) : await tx.users.byEmail(email!);
      const live = existing && !existing.deletedAt ? existing : null;
      if (live && anon && anon.id !== live.id && !anon.identityProvider) {
        const merged = await this.merge(tx, anon, live, now);
        this.ctx.log.info('auth.merged', { provider, clips: merged.clips, seconds: merged.seconds });
        return this.issue(live, false, merged);
      }
      if (live) return this.issue(live, false);
      const idPatch: Partial<UserRow> = {
        identityProvider: provider,
        ...(provider === 'apple' ? { appleSub: sub } : provider === 'google' ? { googleSub: sub } : {}),
        ...(email && !(await tx.users.byEmail(email)) ? { email } : {}),
      };
      if (anon && !anon.identityProvider) {
        await tx.users.update(anon.id, idPatch);
        return this.issue({ ...anon, ...idPatch }, true);
      }
      const user = blankUser(newId('usr', now), now, idPatch);
      await tx.users.insert(user);
      await this.ctx.ledger.settle(tx, user, now);
      return this.issue(user, true);
    });
  }

  /** Moves the anonymous account's clips, bought seconds, refunds and plan into `to`. Free allowances stay behind. */
  private async merge(tx: Repos, from: UserRow, to: UserRow, now: number): Promise<{ clips: number; seconds: number }> {
    const moved = await tx.users.moveContent(from.id, to.id);
    const plan = await transferPlan(tx, this.ctx.ledger, from, to, now);
    const live = await tx.ledger.live(from.id, now);
    const inflows = new Map(live.filter((r) => r.id === r.lotId).map((r) => [r.lotId, r]));
    let seconds = plan.seconds;
    for (const lot of lotsOf(live, now)) {
      const inflow = inflows.get(lot.lotId);
      if (!inflow || inflow.kind === 'free_grant' || inflow.kind === 'plan_grant' || (lot.seconds <= 0 && lot.previews <= 0)) continue;
      await this.ctx.ledger.terminateLots(tx, from.id, now, (r) => r.lotId === lot.lotId, 'Moved to your signed-in account');
      await this.ctx.ledger.grant(tx, {
        userId: to.id,
        kind: 'adjust',
        bucket: lot.bucket,
        seconds: lot.seconds,
        previews: lot.previews,
        expiresAt: lot.expiresAt,
        idemKey: `merge:${lot.lotId}`,
        label: 'Moved from this phone',
        storeTxnId: inflow.storeTxnId,
        now,
      });
      seconds += lot.seconds;
    }
    await tx.users.update(from.id, { mergedInto: to.id });
    const patch: Partial<UserRow> = {};
    if (from.firstKeptAt && (!to.firstKeptAt || from.firstKeptAt < to.firstKeptAt)) patch.firstKeptAt = from.firstKeptAt;
    if (from.photoRulesAt && !to.photoRulesAt) Object.assign(patch, { photoRulesAt: from.photoRulesAt, photoRulesVersion: from.photoRulesVersion });
    if (from.deviceId) patch.deviceId = from.deviceId;
    await tx.users.update(to.id, patch);
    return { clips: moved.clips + moved.images, seconds };
  }

  /* ------------------------------------------------------------------ me */

  async balanceFor(tx: Repos, user: UserRow, now: number): Promise<Balance> {
    await this.ctx.ledger.settle(tx, user, now);
    const live = await tx.ledger.live(user.id, now);
    const claims = await tx.missClaims.forUserSince(user.id, now - 62 * DAY);
    const miss = missAllowance(user, claims.map((c) => c.createdAt), now);
    return this.ctx.ledger.balance(live, user, now, { left: miss.left, cap: miss.cap, ...(miss.resetsAt ? { resetsAt: miss.resetsAt } : {}) });
  }

  async balance(userId: string): Promise<Balance> {
    const now = this.ctx.now();
    return this.ctx.store.tx(async (tx) => this.balanceFor(tx, (await tx.users.get(userId))!, now));
  }

  async me(userId: string): Promise<Me> {
    const now = this.ctx.now();
    return this.ctx.store.tx(async (tx) => {
      const user = (await tx.users.get(userId))!;
      const balance = await this.balanceFor(tx, user, now);
      const onPlan = user.plan !== 'free';
      return {
        userId: user.id,
        plan: user.plan,
        ...(onPlan && user.planExpiresAt ? { renewsAt: iso(user.planExpiresAt) } : {}),
        willRenew: onPlan && user.willRenew,
        billingIssue: onPlan && user.billingIssueAt !== null,
        ...(onPlan && user.store ? { store: user.store } : {}),
        ...(onPlan && user.productId ? { productId: user.productId } : {}),
        signedIn: user.identityProvider !== null,
        ...(user.identityProvider ? { identity: { provider: user.identityProvider, ...(user.email ? { email: user.email } : {}) } } : {}),
        balance,
        limits: limitsFor(user.plan),
        consents: user.photoRulesAt && user.photoRulesVersion === PHOTO_RULES_VERSION ? { photoRules: iso(user.photoRulesAt) } : {},
        ...(user.holdUntil && user.holdUntil > now ? { hold: { until: iso(user.holdUntil), reason: user.holdReason ?? 'Creating is paused for a short while.' } } : {}),
        ...(user.missCapNote && user.missCapUntil && user.missCapUntil > now ? { missCapNote: user.missCapNote } : {}),
        prefs: { improveModel: user.improveModel },
        ...(user.firstKeptAt ? { firstKeptAt: iso(user.firstKeptAt) } : {}),
        ...(user.deleteScheduledFor ? { deletionScheduledFor: iso(user.deleteScheduledFor) } : {}),
        catalog: catalog(this.ctx.config.allowance),
      };
    });
  }

  async updateMe(userId: string, req: UpdateMeRequest): Promise<void> {
    const patch: Partial<UserRow> = {};
    if (req.improveModel !== undefined) patch.improveModel = req.improveModel;
    if (req.tz !== undefined) patch.tz = safeTz(req.tz);
    await this.ctx.store.users.update(userId, patch);
  }

  async consent(userId: string, version: string): Promise<{ acceptedAt: string }> {
    const now = this.ctx.now();
    await this.ctx.store.consents.insert(userId, 'photo_rules', version, now);
    await this.ctx.store.users.update(userId, { photoRulesAt: now, photoRulesVersion: version });
    return { acceptedAt: iso(now) };
  }

  async registerDevice(user: UserRow, expoPushToken: string): Promise<void> {
    const now = this.ctx.now();
    const id = user.deviceId ?? `push:${user.id}`;
    await this.ctx.store.devices.upsert({ id, userId: user.id, deviceCheckHash: null, expoPushToken, createdAt: now, updatedAt: now });
  }

  async pushTokens(userId: string): Promise<string[]> {
    return (await this.ctx.store.devices.forUser(userId)).map((d) => d.expoPushToken).filter((t): t is string => !!t);
  }
}
