import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT, type JWK } from 'jose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AuthResponse, MeResponse } from '../src/contract.js';
import { AppleVerifier, GoogleVerifier, IdentityError, sha256Hex, APPLE_ISSUER } from '../src/auth/oidc.js';
import { cleanup, json, post, setup, signIn } from './helpers.js';

type Key = Awaited<ReturnType<typeof generateKeyPair>>['privateKey'];
let appleKey: Key;
let googleKey: Key;
let otherKey: Key;
let jwks: ReturnType<typeof createLocalJWKSet>;

beforeAll(async () => {
  const a = await generateKeyPair('RS256');
  const g = await generateKeyPair('RS256');
  const o = await generateKeyPair('RS256');
  appleKey = a.privateKey;
  googleKey = g.privateKey;
  otherKey = o.privateKey;
  const pa = { ...(await exportJWK(a.publicKey)), kid: 'apple1', alg: 'RS256' } as JWK;
  const pg = { ...(await exportJWK(g.publicKey)), kid: 'google1', alg: 'RS256' } as JWK;
  jwks = createLocalJWKSet({ keys: [pa, pg] });
});
afterAll(cleanup);

const RAW_NONCE = 'raw-nonce-1234567890';

function appleToken(claims: Record<string, unknown> = {}, opts: { key?: Key; kid?: string; exp?: string; iss?: string; aud?: string } = {}) {
  return new SignJWT({ nonce: sha256Hex(RAW_NONCE), email: 'ana@privaterelay.appleid.com', email_verified: 'true', is_private_email: 'true', ...claims })
    .setProtectedHeader({ alg: 'RS256', kid: opts.kid ?? 'apple1' })
    .setIssuer(opts.iss ?? APPLE_ISSUER)
    .setAudience(opts.aud ?? 'com.holyapps.agent')
    .setSubject('000123.apple.sub')
    .setIssuedAt()
    .setExpirationTime(opts.exp ?? '10m')
    .sign(opts.key ?? appleKey);
}

function googleToken(claims: Record<string, unknown> = {}, opts: { aud?: string; iss?: string } = {}) {
  return new SignJWT({ email: 'Ana@Example.com', email_verified: true, name: 'Ana Lima', ...claims })
    .setProtectedHeader({ alg: 'RS256', kid: 'google1' })
    .setIssuer(opts.iss ?? 'https://accounts.google.com')
    .setAudience(opts.aud ?? 'ios-client.apps.googleusercontent.com')
    .setSubject('google-sub-1')
    .setIssuedAt()
    .setExpirationTime('10m')
    .sign(googleKey);
}

describe('Apple identity tokens', () => {
  const v = () => new AppleVerifier(['com.holyapps.agent'], jwks);

  it('accepts a valid token with the hashed nonce', async () => {
    const id = await v().verify(await appleToken(), RAW_NONCE);
    expect(id).toMatchObject({ sub: '000123.apple.sub', email: 'ana@privaterelay.appleid.com', emailVerified: true, privateRelay: true });
  });
  it('rejects a wrong nonce', async () => {
    await expect(v().verify(await appleToken(), 'another-nonce-000')).rejects.toMatchObject({ reason: 'nonce' });
  });
  it('rejects another app (audience)', async () => {
    await expect(v().verify(await appleToken({}, { aud: 'com.someone.else' }), RAW_NONCE)).rejects.toMatchObject({ reason: 'audience' });
  });
  it('rejects another issuer', async () => {
    await expect(v().verify(await appleToken({}, { iss: 'https://evil.example' }), RAW_NONCE)).rejects.toMatchObject({ reason: 'issuer' });
  });
  it('rejects an expired token', async () => {
    const t = await new SignJWT({ nonce: sha256Hex(RAW_NONCE) }).setProtectedHeader({ alg: 'RS256', kid: 'apple1' }).setIssuer(APPLE_ISSUER).setAudience('com.holyapps.agent').setSubject('s').setIssuedAt(Math.floor(Date.now() / 1000) - 7200).setExpirationTime(Math.floor(Date.now() / 1000) - 3600).sign(appleKey);
    await expect(v().verify(t, RAW_NONCE)).rejects.toMatchObject({ reason: 'expired' });
  });
  it('rejects a token signed by someone else', async () => {
    await expect(v().verify(await appleToken({}, { key: otherKey }), RAW_NONCE)).rejects.toBeInstanceOf(IdentityError);
  });
  it('rejects garbage', async () => {
    await expect(v().verify('not.a.jwt', RAW_NONCE)).rejects.toMatchObject({ reason: 'invalid' });
  });
});

describe('Google ID tokens', () => {
  it('accepts a valid token and lowercases the email', async () => {
    const id = await new GoogleVerifier(['ios-client.apps.googleusercontent.com'], jwks).verify(await googleToken());
    expect(id).toMatchObject({ sub: 'google-sub-1', email: 'ana@example.com', emailVerified: true, name: 'Ana Lima' });
  });
  it('accepts the short issuer form', async () => {
    await expect(new GoogleVerifier(['ios-client.apps.googleusercontent.com'], jwks).verify(await googleToken({}, { iss: 'accounts.google.com' }))).resolves.toBeTruthy();
  });
  it('rejects a token for another client id', async () => {
    await expect(new GoogleVerifier(['web-client'], jwks).verify(await googleToken())).rejects.toMatchObject({ reason: 'audience' });
  });
  it('refuses everything when no client ids are configured', async () => {
    await expect(new GoogleVerifier([], jwks).verify(await googleToken())).rejects.toMatchObject({ reason: 'not_configured' });
  });
});

describe('auth routes', () => {
  const env = { GOOGLE_CLIENT_IDS: 'ios-client.apps.googleusercontent.com' };

  it('email code: start, wrong code, right code, new account with starter credits', async () => {
    const t = setup({ env });
    const h = { 'Content-Type': 'application/json' };
    const bad = await post(t, '/v1/auth/email/start', h, { email: 'nope' });
    expect(bad.status).toBe(400);
    const start = await post(t, '/v1/auth/email/start', h, { email: 'Ana@Example.com' });
    expect(await json(start)).toEqual({ sent: true, resendInSec: 30 });
    const code = t.mailer.sent[0]!.code;
    expect(code).toMatch(/^\d{6}$/);
    const again = await post(t, '/v1/auth/email/start', h, { email: 'ana@example.com' });
    expect(again.status).toBe(429);
    const wrong = await post(t, '/v1/auth/email/verify', h, { email: 'ana@example.com', code: code === '000000' ? '111111' : '000000' });
    expect(wrong.status).toBe(400);
    expect((await json<{ error: { code: string } }>(wrong)).error.code).toBe('code_invalid');
    const ok = await post(t, '/v1/auth/email/verify', h, { email: 'ana@example.com', code });
    const auth = await json<AuthResponse>(ok);
    expect(ok.status).toBe(200);
    expect(auth.isNew).toBe(true);
    expect(auth.user.providers).toEqual(['email']);
    const me = await json<MeResponse>(await t.app.request('/v1/me', { headers: { Authorization: `Bearer ${auth.token}` } }));
    expect(me.credits).toMatchObject({ balance: 150, starterLeft: 150, firstTaskFree: true });
    expect(me.plan).toBe('free');
    // a code works once
    const reuse = await post(t, '/v1/auth/email/verify', h, { email: 'ana@example.com', code });
    expect(reuse.status).toBe(400);
  });

  it('an expired code sends a new one', async () => {
    let now = Date.now();
    const t = setup({ env, overrides: { now: () => now } });
    const h = { 'Content-Type': 'application/json' };
    await post(t, '/v1/auth/email/start', h, { email: 'b@example.com' });
    const code = t.mailer.sent[0]!.code;
    now += 11 * 60_000;
    const res = await post(t, '/v1/auth/email/verify', h, { email: 'b@example.com', code });
    expect(await json(res)).toEqual({ error: { code: 'code_expired', message: 'That code expired. We sent a new one.' } });
    expect(t.mailer.sent).toHaveLength(2);
    const ok = await post(t, '/v1/auth/email/verify', h, { email: 'b@example.com', code: t.mailer.sent[1]!.code });
    expect(ok.status).toBe(200);
  });

  it('limits codes to 5 an hour per address', async () => {
    let now = Date.now();
    const t = setup({ env, overrides: { now: () => now } });
    const h = { 'Content-Type': 'application/json' };
    for (let i = 0; i < 5; i++) {
      expect((await post(t, '/v1/auth/email/start', h, { email: 'c@example.com' })).status).toBe(200);
      now += 31_000;
    }
    expect((await post(t, '/v1/auth/email/start', h, { email: 'c@example.com' })).status).toBe(429);
  });

  it('Apple and Google with the same verified email link to one account', async () => {
    const t = setup({ env, overrides: { appleKeys: jwks, googleKeys: jwks } });
    const h = { 'Content-Type': 'application/json' };
    const g = await json<AuthResponse>(await post(t, '/v1/auth/google', h, { idToken: await googleToken() }));
    expect(g.isNew).toBe(true);
    const a = await json<AuthResponse>(await post(t, '/v1/auth/apple', h, { identityToken: await appleToken({ email: 'ana@example.com', is_private_email: 'false' }), nonce: RAW_NONCE, fullName: 'Ana Lima' }));
    expect(a.isNew).toBe(false);
    expect(a.user.id).toBe(g.user.id);
    expect(a.user.providers.sort()).toEqual(['apple', 'google']);
    // Signing in with Apple again finds the account by its subject.
    const again = await json<AuthResponse>(await post(t, '/v1/auth/apple', h, { identityToken: await appleToken(), nonce: RAW_NONCE }));
    expect(again.user.id).toBe(g.user.id);
  });

  it('Apple "Hide my email" relay addresses are kept as is', async () => {
    const t = setup({ env, overrides: { appleKeys: jwks } });
    const a = await json<AuthResponse>(await post(t, '/v1/auth/apple', { 'Content-Type': 'application/json' }, { identityToken: await appleToken(), nonce: RAW_NONCE }));
    expect(a.user.email).toBe('ana@privaterelay.appleid.com');
  });

  it('a bad Apple token gets a plain message, never a raw error', async () => {
    const t = setup({ env, overrides: { appleKeys: jwks } });
    const res = await post(t, '/v1/auth/apple', { 'Content-Type': 'application/json' }, { identityToken: await appleToken(), nonce: 'wrong-nonce-xyz' });
    expect(res.status).toBe(401);
    expect(await json(res)).toEqual({ error: { code: 'auth_failed', message: "We couldn't confirm your sign-in. Try again." } });
  });

  it('sessions authenticate, and sign-out ends them', async () => {
    const t = setup({ env });
    expect((await t.app.request('/v1/me')).status).toBe(401);
    expect((await t.app.request('/v1/me', { headers: { Authorization: 'Bearer ofl_nope' } })).status).toBe(401);
    const { headers } = await signIn(t);
    expect((await t.app.request('/v1/me', { headers })).status).toBe(200);
    await post(t, '/v1/auth/signout', headers);
    expect((await t.app.request('/v1/me', { headers })).status).toBe(401);
  });

  it('sessions expire after 30 days of no use and slide when used', async () => {
    let now = Date.now();
    const t = setup({ env, overrides: { now: () => now } });
    const { headers } = await signIn(t);
    now += 20 * 86_400_000;
    expect((await t.app.request('/v1/me', { headers })).status).toBe(200); // slides to +30 days
    now += 25 * 86_400_000;
    expect((await t.app.request('/v1/me', { headers })).status).toBe(200);
    now += 31 * 86_400_000;
    expect((await t.app.request('/v1/me', { headers })).status).toBe(401);
  });
});
