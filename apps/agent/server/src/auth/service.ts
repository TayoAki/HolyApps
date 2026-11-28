import { createHash, randomBytes, randomInt } from 'node:crypto';
import type { Config } from '../config.js';
import type { AuthResponse, Locale } from '../contract.js';
import type { Ledger } from '../credits/ledger.js';
import { newId, type Store, type UserRow } from '../db/store.js';
import { HttpError } from '../errors.js';
import type { Logger } from '../log.js';
import { userView } from '../views.js';
import { IdentityError, type AppleVerifier, type GoogleVerifier, type VerifiedIdentity } from './oidc.js';

const CODE_TTL = 10 * 60_000;
const RESEND_SEC = 30;
const MAX_ATTEMPTS = 5;

export function normalizeEmail(e: string): string {
  return e.trim().toLowerCase();
}

export const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,253}\.[^\s@]{2,}$/;

/** Delivers a sign-in code. Development logs it; production plugs in Resend or Postmark here. */
export interface Mailer {
  sendCode(email: string, code: string, locale: Locale): Promise<void>;
}

export class ConsoleMailer implements Mailer {
  readonly sent: { email: string; code: string }[] = [];
  constructor(
    private readonly log: Logger,
    private readonly logCodes: boolean,
  ) {}
  async sendCode(email: string, code: string) {
    this.sent.push({ email, code });
    if (this.logCodes) {
      // Development only (EMAIL_DEV_LOG, never in production): the code goes to the console.
      console.log(`\n  Offload sign-in code for ${email}: ${code}\n`);
    } else this.log.warn('auth.email_not_sent', { reason: 'no mail provider configured' });
  }
}

function referralCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  for (let i = 0; i < 7; i++) s += alphabet[randomInt(alphabet.length)];
  return s;
}

export class AuthService {
  constructor(
    private readonly d: { config: Config; store: Store; ledger: Ledger; log: Logger; mailer: Mailer; apple: AppleVerifier; google: GoogleVerifier; now?: () => number },
  ) {}

  private now() {
    return (this.d.now ?? Date.now)();
  }

  private hash(s: string) {
    return createHash('sha256').update(`${s}:${this.d.config.signingSecret}`).digest('hex');
  }

  /* ------------------------------------------------------------ sessions */

  createSession(userId: string): string {
    const token = `ofl_${randomBytes(32).toString('base64url')}`;
    this.d.store.insertSession(this.hash(token), userId, this.now() + this.d.config.auth.sessionMs);
    return token;
  }

  /** The user for a bearer token. Sessions slide: used tokens get a fresh 30 days ("refresh on open"). */
  authenticate(token: string | undefined | null): UserRow | null {
    if (!token || !token.startsWith('ofl_') || token.length > 200) return null;
    const h = this.hash(token);
    const s = this.d.store.getSession(h);
    if (!s) return null;
    if (s.expires_at < this.now()) {
      this.d.store.deleteSession(h);
      return null;
    }
    if (s.expires_at - this.now() < this.d.config.auth.sessionMs / 2) this.d.store.touchSession(h, this.now() + this.d.config.auth.sessionMs);
    return this.d.store.getUser(s.user_id) ?? null;
  }

  signOut(token: string) {
    this.d.store.deleteSession(this.hash(token));
  }

  /* ------------------------------------------------------------ accounts */

  private createUser(opts: { email: string | null; emailVerified: boolean; name: string | null; locale: Locale; apple?: string; google?: string; emailLogin?: boolean }): UserRow {
    const now = this.now();
    const row: UserRow = {
      id: newId('usr'),
      email: opts.email,
      email_verified: opts.emailVerified ? 1 : 0,
      apple_sub: opts.apple ?? null,
      google_sub: opts.google ?? null,
      has_email_login: opts.emailLogin ? 1 : 0,
      name: opts.name,
      locale: opts.locale,
      timezone: 'UTC',
      work_type: null,
      work_role: null,
      plan: 'free',
      plan_product: null,
      plan_period: null,
      plan_expires_at: null,
      plan_will_renew: 0,
      plan_in_trial: 0,
      renews_at: null,
      first_task_done: 0,
      referral_code: referralCode(),
      referred_by: null,
      pref_mode: 'auto',
      pref_auto_delete_days: null,
      pref_output_language: 'auto',
      created_at: now,
      updated_at: now,
    };
    for (let i = 0; i < 5; i++) {
      try {
        this.d.store.insertUser(row);
        break;
      } catch (err) {
        if (i === 4 || !/UNIQUE/.test((err as Error).message)) throw err;
        row.referral_code = referralCode();
      }
    }
    this.d.ledger.grantStarter(row.id);
    return row;
  }

  /**
   * Finds or creates the account for an identity. The same verified email used with Apple,
   * Google or a code links to one account (ACT-02).
   */
  private upsert(provider: 'apple' | 'google' | 'email', id: VerifiedIdentity, locale: Locale): { user: UserRow; isNew: boolean } {
    const { store } = this.d;
    return store.tx(() => {
      const bySub = provider === 'apple' ? store.userByAppleSub(id.sub) : provider === 'google' ? store.userByGoogleSub(id.sub) : null;
      if (bySub) {
        if (id.email && !bySub.email) store.updateUser(bySub.id, { email: id.email, email_verified: id.emailVerified ? 1 : 0 });
        return { user: store.getUser(bySub.id)!, isNew: false };
      }
      const byEmail = id.email && id.emailVerified ? store.userByVerifiedEmail(id.email) : undefined;
      if (byEmail) {
        store.updateUser(byEmail.id, {
          ...(provider === 'apple' ? { apple_sub: id.sub } : provider === 'google' ? { google_sub: id.sub } : { has_email_login: 1 }),
          ...(id.name && !byEmail.name ? { name: id.name } : {}),
        });
        return { user: store.getUser(byEmail.id)!, isNew: false };
      }
      const user = this.createUser({
        email: id.email,
        emailVerified: id.emailVerified,
        name: id.name,
        locale,
        ...(provider === 'apple' ? { apple: id.sub } : provider === 'google' ? { google: id.sub } : { emailLogin: true }),
      });
      return { user, isNew: true };
    });
  }

  private respond(user: UserRow, isNew: boolean): AuthResponse {
    return { token: this.createSession(user.id), user: userView(user), isNew };
  }

  /** Applies an invite code at sign-up (GRO-01). Credits come after the first finished task. */
  attachReferral(user: UserRow, code: string | undefined | null): boolean {
    if (!code) return false;
    const { store } = this.d;
    const inviter = store.userByReferralCode(code.trim());
    if (!inviter || inviter.id === user.id || store.referralForInvitee(user.id) || store.doneTaskCount(user.id) > 0) return false;
    store.insertReferral({ invitee_id: user.id, inviter_id: inviter.id, code: inviter.referral_code, created_at: this.now() });
    store.updateUser(user.id, { referred_by: inviter.id });
    return true;
  }

  /* --------------------------------------------------------- email codes */

  async emailStart(emailRaw: string, locale: Locale): Promise<{ sent: true; resendInSec: number }> {
    const email = normalizeEmail(emailRaw);
    if (!EMAIL_RE.test(email)) throw new HttpError(400, 'bad_request', "That doesn't look like an email address.");
    const { store } = this.d;
    const latest = store.latestEmailCode(email);
    if (latest && this.now() - latest.created_at < RESEND_SEC * 1000) {
      const wait = Math.ceil((RESEND_SEC * 1000 - (this.now() - latest.created_at)) / 1000);
      throw new HttpError(429, 'rate_limited', `Wait ${wait} s before asking for another code.`, { 'Retry-After': String(wait) });
    }
    if (store.emailCodesSince(email, this.now() - 3600_000) >= this.d.config.auth.emailCodesPerHour) {
      throw new HttpError(429, 'rate_limited', "That's a lot of codes. Try again in an hour, or use Apple or Google.", { 'Retry-After': '3600' });
    }
    await this.issueCode(email, locale);
    return { sent: true, resendInSec: RESEND_SEC };
  }

  private async issueCode(email: string, locale: Locale) {
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    this.d.store.insertEmailCode({ id: newId('code'), email, code_hash: this.hash(`${email}:${code}`), created_at: this.now(), expires_at: this.now() + CODE_TTL });
    await this.d.mailer.sendCode(email, code, locale);
  }

  async emailVerify(emailRaw: string, codeRaw: string, locale: Locale, referral?: string): Promise<AuthResponse> {
    const email = normalizeEmail(emailRaw);
    const code = codeRaw.replace(/\D/g, '');
    const { store } = this.d;
    const row = store.latestEmailCode(email);
    if (!row || row.used_at) throw new HttpError(400, 'code_invalid', "That code isn't right. Check it or send a new one.");
    if (row.expires_at < this.now()) {
      await this.issueCode(email, locale);
      throw new HttpError(400, 'code_expired', 'That code expired. We sent a new one.');
    }
    if (row.attempts >= MAX_ATTEMPTS) {
      await this.issueCode(email, locale);
      throw new HttpError(400, 'code_expired', 'Too many tries. We sent a new code.');
    }
    if (code.length !== 6 || this.hash(`${email}:${code}`) !== row.code_hash) {
      store.updateEmailCode(row.id, { attempts: row.attempts + 1 });
      throw new HttpError(400, 'code_invalid', "That code isn't right. Try again.");
    }
    store.updateEmailCode(row.id, { used_at: this.now() });
    const { user, isNew } = this.upsert('email', { sub: email, email, emailVerified: true, privateRelay: false, name: null }, locale);
    if (isNew) this.attachReferral(user, referral);
    return this.respond(store.getUser(user.id)!, isNew);
  }

  /* ---------------------------------------------------------- providers */

  private identityFailed(err: unknown): never {
    if (err instanceof IdentityError) {
      if (err.reason === 'not_configured') throw new HttpError(503, 'auth_failed', 'This sign-in option is not available right now. Use another one.');
      throw new HttpError(401, 'auth_failed', "We couldn't confirm your sign-in. Try again.");
    }
    throw err;
  }

  async apple(identityToken: string, nonce: string, fullName: string | null | undefined, locale: Locale): Promise<AuthResponse> {
    let id: VerifiedIdentity;
    try {
      id = await this.d.apple.verify(identityToken, nonce);
    } catch (err) {
      this.identityFailed(err);
    }
    // Apple only sends the name on the first sign-in, from the app, not in the token.
    const { user, isNew } = this.upsert('apple', { ...id, name: fullName?.trim() || null }, locale);
    return this.respond(user, isNew);
  }

  async google(idToken: string, locale: Locale): Promise<AuthResponse> {
    let id: VerifiedIdentity;
    try {
      id = await this.d.google.verify(idToken);
    } catch (err) {
      this.identityFailed(err);
    }
    const { user, isNew } = this.upsert('google', id, locale);
    return this.respond(user, isNew);
  }
}
