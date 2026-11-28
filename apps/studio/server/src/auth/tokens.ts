import { hmacB64u, safeEqual } from '../lib/sign.js';

/**
 * Session tokens: `v1.<userId>.<tokenVersion>.<signature>`. Stateless, HMAC-signed with
 * AUTH_SECRET. Bumping a user's tokenVersion (sign out everywhere, account deletion) revokes
 * every token issued before.
 */
export class Tokens {
  constructor(private readonly secret: string) {}

  issue(userId: string, version: number): string {
    return `v1.${userId}.${version}.${this.sig(userId, version)}`;
  }

  parse(token: string | undefined | null): { userId: string; version: number } | null {
    if (!token) return null;
    const m = /^v1\.([a-z]+_[0-9a-z]{21})\.(\d{1,9})\.([A-Za-z0-9_-]{43})$/.exec(token.trim());
    if (!m) return null;
    const [, userId, v, sig] = m as unknown as [string, string, string, string];
    const version = Number(v);
    return safeEqual(sig, this.sig(userId, version)) ? { userId, version } : null;
  }

  private sig(userId: string, version: number) {
    return hmacB64u(this.secret, `session:${userId}:${version}`);
  }
}
