import { generateKeyPairSync, sign, type KeyObject } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { JwksCache, TokenError, verifyIdToken } from '../src/auth/jwt.js';
import { Tokens } from '../src/auth/tokens.js';
import type { AuthResponse, Me, RenderStatus } from '../src/contract.js';
import { cleanupAll, setup } from './helpers.js';

afterAll(cleanupAll);

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const other = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = { ...(publicKey.export({ format: 'jwk' }) as object), kid: 'k1', alg: 'RS256', use: 'sig' };

function jwt(claims: Record<string, unknown>, key: KeyObject = privateKey, header: Record<string, unknown> = { alg: 'RS256', kid: 'k1' }) {
  const enc = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const body = `${enc(header)}.${enc(claims)}`;
  return `${body}.${sign('RSA-SHA256', Buffer.from(body), key).toString('base64url')}`;
}

const NOW = Date.parse('2026-11-28T12:00:00Z');
const nowS = NOW / 1000;
const apple = (over: Record<string, unknown> = {}) =>
  jwt({ iss: 'https://appleid.apple.com', aud: 'com.holyapps.studio', sub: '001234.apple', exp: nowS + 600, iat: nowS, email: 'pat@example.com', email_verified: 'true', ...over });

/** A fetch that serves our JWKS for Apple's and Google's key URLs. */
const keysFetch: typeof fetch = async (input) => {
  const url = String(input);
  if (url.includes('appleid.apple.com/auth/keys') || url.includes('googleapis.com/oauth2/v3/certs')) return new Response(JSON.stringify({ keys: [jwk] }), { status: 200 });
  return new Response('nope', { status: 404 });
};

describe('identity tokens (Sign in with Apple, Google)', () => {
  const jwks = new JwksCache('https://appleid.apple.com/auth/keys', { fetch: keysFetch, now: () => NOW });
  const opts = { jwks, issuers: ['https://appleid.apple.com'], audiences: ['com.holyapps.studio'], now: NOW };

  it('accepts a correctly signed token and returns its claims', async () => {
    const c = await verifyIdToken(apple(), opts);
    expect(c).toMatchObject({ sub: '001234.apple', email: 'pat@example.com' });
  });

  it.each([
    ['bad signature', () => apple().replace(/\.[^.]+$/, '.' + Buffer.from('x'.repeat(256)).toString('base64url'))],
    ['signed by another key', () => jwt({ iss: 'https://appleid.apple.com', aud: 'com.holyapps.studio', sub: 's', exp: nowS + 600 }, other.privateKey)],
    ['wrong audience', () => apple({ aud: 'com.someone.else' })],
    ['wrong issuer', () => apple({ iss: 'https://evil.example.com' })],
    ['expired', () => apple({ exp: nowS - 3600 })],
    ['issued in the future', () => apple({ iat: nowS + 3600 })],
    ['unknown key', () => jwt({ iss: 'https://appleid.apple.com', aud: 'com.holyapps.studio', sub: 's', exp: nowS + 600 }, privateKey, { alg: 'RS256', kid: 'k9' })],
    ['alg none', () => jwt({ iss: 'https://appleid.apple.com', aud: 'com.holyapps.studio', sub: 's', exp: nowS + 600 }, privateKey, { alg: 'none', kid: 'k1' })],
    ['garbage', () => 'not.a.jwt'],
  ])('rejects a token with %s', async (_name, make) => {
    await expect(verifyIdToken(make(), opts)).rejects.toBeInstanceOf(TokenError);
  });

  it('signs and checks session tokens, and revokes old versions', () => {
    const t = new Tokens('s3cret');
    const tok = t.issue('usr_0000000000abcdefghjkm', 3);
    expect(t.parse(tok)).toEqual({ userId: 'usr_0000000000abcdefghjkm', version: 3 });
    expect(t.parse(tok.replace('.3.', '.4.'))).toBeNull();
    expect(new Tokens('other').parse(tok)).toBeNull();
    expect(t.parse('v1.usr_x.0.abc')).toBeNull();
  });
});

describe('sign in and sync (ACT-05)', () => {
  it('signs in with Apple, attaching the identity to the anonymous account', async () => {
    const t = await setup({}, { fetch: keysFetch, now: () => NOW });
    const a = await t.anon('phone-one-123');
    const r = await t.call<AuthResponse>('POST', '/v1/auth/apple', undefined, { identityToken: apple(), anonymousToken: a.token });
    expect(r.status).toBe(200);
    expect(r.json).toMatchObject({ userId: a.userId, isNew: true });
    const me = (await t.call<Me>('GET', '/v1/me', r.json.token)).json;
    expect(me).toMatchObject({ signedIn: true, identity: { provider: 'apple', email: 'pat@example.com' } });
    expect((await t.call('POST', '/v1/auth/apple', undefined, { identityToken: apple({ aud: 'x' }) })).status).toBe(401);
    // Signing out on this phone gives a fresh anonymous account, never the signed-in one.
    const fresh = await t.anon('phone-one-123');
    expect(fresh.userId).not.toBe(a.userId);
  });

  it('merges a second phone into the existing account: clips and bought seconds come along', async () => {
    const t = await setup();
    // Phone 1 signs in by email.
    const p1 = await t.anon('phone-1-abcdef');
    const start = await t.call('POST', '/v1/auth/email/start', undefined, { email: 'Sam@Example.com' });
    expect(start.json).toMatchObject({ sent: true, devCode: expect.stringMatching(/^\d{6}$/) });
    const bad = await t.call('POST', '/v1/auth/email/verify', undefined, { email: 'sam@example.com', code: start.json.devCode === '000000' ? '111111' : '000000', anonymousToken: p1.token });
    expect(bad.status).toBe(400);
    const v1 = await t.call<AuthResponse>('POST', '/v1/auth/email/verify', undefined, { email: 'sam@example.com', code: start.json.devCode, anonymousToken: p1.token });
    expect(v1.json.userId).toBe(p1.userId);

    // Phone 2 makes a clip and buys a pack before signing in.
    const p2 = await t.anon('phone-2-abcdef');
    await t.call('POST', '/v1/dev/sandbox-purchase', p2.token, { productId: 'com.holyapps.studio.seconds.40' });
    const clip = (await t.clip(p2.token)).final as RenderStatus;
    // The first code was used and deleted, so asking again right away is fine.
    const s3 = await t.call('POST', '/v1/auth/email/start', undefined, { email: 'sam@example.com' });
    expect(s3.status).toBe(200);
    const v2 = await t.call<AuthResponse>('POST', '/v1/auth/email/verify', undefined, { email: 'sam@example.com', code: s3.json.devCode, anonymousToken: p2.token });
    expect(v2.json).toMatchObject({ userId: p1.userId, isNew: false, merged: { clips: 1, seconds: 40 } });
    expect((await t.call('GET', '/v1/me', p2.token)).status).toBe(401); // the merged account's token stops working
    const me = (await t.call<Me>('GET', '/v1/me', v2.json.token)).json;
    expect(me.balance.purchasedSeconds).toBe(40);
    expect((await t.call('GET', `/v1/renders/${clip.id}`, v2.json.token)).status).toBe(200);
    const lib = (await t.call('GET', '/v1/library?filter=video', v2.json.token)).json.items;
    expect(lib.map((i: { id: string }) => i.id)).toContain(clip.id);
  });

  it('limits code tries and validates input', async () => {
    const t = await setup();
    await t.call('POST', '/v1/auth/email/start', undefined, { email: 'lee@example.com' });
    for (let i = 0; i < 5; i++) await t.call('POST', '/v1/auth/email/verify', undefined, { email: 'lee@example.com', code: '999999' });
    expect((await t.call('POST', '/v1/auth/email/verify', undefined, { email: 'lee@example.com', code: '999999' })).status).toBe(429);
    expect((await t.call('POST', '/v1/auth/email/start', undefined, { email: 'not-an-email' })).status).toBe(400);
    expect((await t.call('POST', '/v1/auth/email/verify', undefined, { email: 'lee@example.com', code: '12' })).status).toBe(400);
    expect((await t.call('POST', '/v1/auth/google', undefined, { idToken: 'x'.repeat(30) })).status).toBe(503); // not configured
  });
});
