import { createPublicKey, verify as verifySig, type JsonWebKey } from 'node:crypto';

/**
 * Verifies Sign in with Apple and Google ID tokens (RS256 JWTs) against the providers'
 * published keys (JWKS), checking signature, issuer, audience and expiry.
 */

export const APPLE = { jwksUrl: 'https://appleid.apple.com/auth/keys', issuers: ['https://appleid.apple.com'] };
export const GOOGLE = { jwksUrl: 'https://www.googleapis.com/oauth2/v3/certs', issuers: ['https://accounts.google.com', 'accounts.google.com'] };

export type Jwk = JsonWebKey & { kid?: string; kty?: string; alg?: string; use?: string };
export type IdClaims = { iss: string; sub: string; aud: string | string[]; exp: number; iat?: number; email?: string; email_verified?: boolean | string; nonce?: string };

export class TokenError extends Error {
  constructor(readonly reason: string) {
    super(`Invalid identity token: ${reason}`);
    this.name = 'TokenError';
  }
}

/** Fetches and caches a JWKS. Unknown key ids trigger a refetch, at most once a minute. */
export class JwksCache {
  private keys = new Map<string, Jwk>();
  private fetchedAt = 0;

  constructor(
    private readonly url: string,
    private readonly opts: { fetch?: typeof fetch; ttlMs?: number; now?: () => number } = {},
  ) {}

  private now() {
    return (this.opts.now ?? Date.now)();
  }

  async key(kid: string): Promise<Jwk | null> {
    const stale = this.now() - this.fetchedAt > (this.opts.ttlMs ?? 3600_000);
    if (stale || (!this.keys.has(kid) && this.now() - this.fetchedAt > 60_000)) await this.refresh();
    return this.keys.get(kid) ?? null;
  }

  private async refresh() {
    const res = await (this.opts.fetch ?? fetch)(this.url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new TokenError(`keys unavailable (${res.status})`);
    const body = (await res.json()) as { keys?: Jwk[] };
    this.keys = new Map((body.keys ?? []).filter((k) => k.kid).map((k) => [k.kid!, k]));
    this.fetchedAt = this.now();
  }
}

const b64json = (s: string) => {
  try {
    return JSON.parse(Buffer.from(s, 'base64url').toString('utf8')) as Record<string, unknown>;
  } catch {
    throw new TokenError('malformed');
  }
};

export async function verifyIdToken(
  token: string,
  opts: { jwks: JwksCache; issuers: string[]; audiences: string[]; now?: number; skewS?: number },
): Promise<IdClaims> {
  const parts = token.split('.');
  if (parts.length !== 3) throw new TokenError('malformed');
  const [h, p, s] = parts as [string, string, string];
  const header = b64json(h);
  if (header.alg !== 'RS256') throw new TokenError('unsupported algorithm');
  if (typeof header.kid !== 'string') throw new TokenError('no key id');
  const jwk = await opts.jwks.key(header.kid);
  if (!jwk) throw new TokenError('unknown key');
  const ok = verifySig('RSA-SHA256', Buffer.from(`${h}.${p}`), createPublicKey({ key: jwk, format: 'jwk' }), Buffer.from(s, 'base64url'));
  if (!ok) throw new TokenError('bad signature');
  const claims = b64json(p) as unknown as IdClaims;
  const now = Math.floor((opts.now ?? Date.now()) / 1000);
  const skew = opts.skewS ?? 60;
  if (!opts.issuers.includes(claims.iss)) throw new TokenError('wrong issuer');
  const auds = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!opts.audiences.length || !auds.some((a) => opts.audiences.includes(a))) throw new TokenError('wrong audience');
  if (typeof claims.exp !== 'number' || claims.exp + skew < now) throw new TokenError('expired');
  if (typeof claims.iat === 'number' && claims.iat - skew > now) throw new TokenError('issued in the future');
  if (typeof claims.sub !== 'string' || !claims.sub) throw new TokenError('no subject');
  return claims;
}
