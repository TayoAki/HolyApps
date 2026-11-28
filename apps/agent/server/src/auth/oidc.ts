import { createHash } from 'node:crypto';
import { createRemoteJWKSet, errors as joseErrors, jwtVerify, type JWTPayload, type JWTVerifyGetKey } from 'jose';

/**
 * Sign in with Apple and Google: the app sends the provider's ID token (a JWT); we verify its
 * signature against the provider's published keys (JWKS), the issuer, the audience (our bundle
 * id / OAuth client ids) and expiry. Apple tokens must also carry the nonce we asked for.
 */
export const APPLE_ISSUER = 'https://appleid.apple.com';
export const APPLE_JWKS_URL = 'https://appleid.apple.com/auth/keys';
export const GOOGLE_ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];
export const GOOGLE_JWKS_URL = 'https://www.googleapis.com/oauth2/v3/certs';

export type VerifiedIdentity = { sub: string; email: string | null; emailVerified: boolean; privateRelay: boolean; name: string | null };

export class IdentityError extends Error {
  constructor(
    readonly reason: 'invalid' | 'expired' | 'audience' | 'issuer' | 'nonce' | 'not_configured',
    message: string,
  ) {
    super(message);
  }
}

const truthy = (v: unknown) => v === true || v === 'true';

export const sha256Hex = (s: string) => createHash('sha256').update(s).digest('hex');

async function verify(token: string, getKey: JWTVerifyGetKey, issuer: string | string[], audience: string[], now?: () => number): Promise<JWTPayload> {
  if (!audience.length) throw new IdentityError('not_configured', 'This sign-in method is not set up on the server.');
  try {
    const { payload } = await jwtVerify(token, getKey, { issuer, audience, algorithms: ['RS256', 'ES256'], clockTolerance: 60, ...(now ? { currentDate: new Date(now()) } : {}) });
    if (!payload.sub) throw new IdentityError('invalid', 'The sign-in token has no subject.');
    return payload;
  } catch (err) {
    if (err instanceof IdentityError) throw err;
    if (err instanceof joseErrors.JWTExpired) throw new IdentityError('expired', 'The sign-in token has expired.');
    if (err instanceof joseErrors.JWTClaimValidationFailed) {
      if (err.claim === 'aud') throw new IdentityError('audience', 'The sign-in token is for another app.');
      if (err.claim === 'iss') throw new IdentityError('issuer', 'The sign-in token is from an unexpected issuer.');
    }
    throw new IdentityError('invalid', 'The sign-in token could not be verified.');
  }
}

export class AppleVerifier {
  constructor(
    private readonly audiences: string[],
    private readonly getKey: JWTVerifyGetKey = createRemoteJWKSet(new URL(APPLE_JWKS_URL)),
    private readonly now?: () => number,
  ) {}

  /**
   * `rawNonce` is the nonce the app generated; the app passes sha256(rawNonce) to Apple, so the
   * token's nonce claim is that hash. (A token carrying the raw value is accepted too.)
   */
  async verify(identityToken: string, rawNonce: string): Promise<VerifiedIdentity> {
    const p = await verify(identityToken, this.getKey, APPLE_ISSUER, this.audiences, this.now);
    const claimed = typeof p.nonce === 'string' ? p.nonce : null;
    if (!rawNonce || !claimed || (claimed !== sha256Hex(rawNonce) && claimed !== rawNonce)) throw new IdentityError('nonce', 'The sign-in request did not match. Try again.');
    const email = typeof p.email === 'string' ? p.email.toLowerCase() : null;
    return { sub: p.sub!, email, emailVerified: !!email && truthy(p.email_verified), privateRelay: truthy(p.is_private_email), name: null };
  }
}

export class GoogleVerifier {
  constructor(
    private readonly clientIds: string[],
    private readonly getKey: JWTVerifyGetKey = createRemoteJWKSet(new URL(GOOGLE_JWKS_URL)),
    private readonly now?: () => number,
  ) {}

  async verify(idToken: string): Promise<VerifiedIdentity> {
    const p = await verify(idToken, this.getKey, GOOGLE_ISSUERS, this.clientIds, this.now);
    const email = typeof p.email === 'string' ? p.email.toLowerCase() : null;
    const name = typeof p.name === 'string' ? p.name : null;
    return { sub: p.sub!, email, emailVerified: !!email && truthy(p.email_verified), privateRelay: false, name };
  }
}
