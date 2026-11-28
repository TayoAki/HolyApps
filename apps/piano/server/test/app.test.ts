import { readFileSync } from 'node:fs';
import { afterAll, describe, expect, it } from 'vitest';
import { buildLevel, classicById, classicModel, readMusicXML, readMidi, toMidi, toMusicXML } from '../src/arranger/index.js';
import { signToken } from '../src/auth/token.js';
import type { CoachTipResponse, MeResponse, SongStatusResponse, SongUnlockResponse, TitleCleanResponse } from '../src/contract.js';
import { cleanup, FakeLlm, FakeTranscriber, login, setup, silentWav, songForm, testWav, waitFor } from './helpers.js';

afterAll(cleanup);

const AUDIO = { kind: 'audio', personalUseConfirmed: 'true', unlock: 'free', title: 'Ode to Joy', artist: 'Beethoven' };

async function arrange(app: ReturnType<typeof setup>['app'], headers: Record<string, string>, fields: Record<string, string> = AUDIO, file: Buffer = testWav(), name?: string, type?: string) {
  const res = await app.request('/v1/songs', { method: 'POST', headers, body: songForm(fields, file, name, type) });
  return { res, body: (await res.json()) as { songId: string; status: string; estimateSec: number; error?: { code: string; message: string } } };
}

describe('health and auth', () => {
  it('reports health with the audio backend', async () => {
    const { app } = setup();
    const res = await app.request('/health');
    expect(await res.json()).toMatchObject({ ok: true, audioArrange: true, backend: 'fake' });
  });

  it('creates an anonymous user, and the same device gets the same user', async () => {
    const { app } = setup();
    const a = await login(app, 'device-aaaa');
    const b = await login(app, 'device-aaaa');
    expect(a.userId).toMatch(/^usr_/);
    expect(b.userId).toBe(a.userId);
    expect(a.freeSongAvailable).toBe(true);
  });

  it('rejects bad bodies, missing and forged tokens', async () => {
    const { app } = setup();
    const bad = await app.request('/v1/auth/anonymous', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ deviceId: 'x' }) });
    expect(bad.status).toBe(400);
    expect((await app.request('/v1/me')).status).toBe(401);
    const forged = signToken('usr_nobody', 'wrong-secret', 1);
    const res = await app.request('/v1/me', { headers: { Authorization: `Bearer ${forged}` } });
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: { code: 'unauthorized', message: 'Please sign in again.' } });
  });
});

describe('the wedge: audio → four levels (ADD-02, ADD-05, ADD-06)', () => {
  it('arranges an uploaded clip, serves the model and all level files, and uses the free song', async () => {
    const { app } = setup();
    const u = await login(app);
    const { res, body } = await arrange(app, u.headers, { ...AUDIO, startMs: '0', endMs: '12000' });
    expect(res.status).toBe(202);
    expect(body.status).toBe('queued');
    expect(body.estimateSec).toBeGreaterThan(0);
    const done = (await waitFor(app, body.songId, u.headers)) as unknown as SongStatusResponse;
    expect(done.status).toBe('ready');
    expect(done.meta).toMatchObject({ title: 'Ode to Joy', artist: 'Beethoven', tempoBpm: 128, timeSig: '4/4', key: 'C major', sourceKind: 'audio' });
    expect(done.levels).toHaveLength(4);
    expect(done.consumedUnlock).toBe(true);
    expect(Date.parse(done.audioDeleteAt!) - Date.now()).toBeGreaterThan(23 * 3600_000);

    const model = (await (await app.request(done.model!.url, { headers: u.headers })).json()) as { version: number; melody: unknown[] };
    expect(model.version).toBe(1);
    expect(model.melody.length).toBeGreaterThan(40);
    for (const l of done.levels!) {
      const xml = await (await app.request(l.musicxmlUrl, { headers: u.headers })).text();
      expect(readMusicXML(xml).parts[0]!.notes.length).toBeGreaterThan(20);
      const mid = new Uint8Array(await (await app.request(l.midiUrl, { headers: u.headers })).arrayBuffer());
      expect(readMidi(mid).tracks[0]!.noteCount).toBeGreaterThan(20);
    }
    const me = (await (await app.request('/v1/me', { headers: u.headers })).json()) as MeResponse;
    expect(me.freeSongAvailable).toBe(false);
    expect(me.freeSongUsedOn?.songId).toBe(body.songId);

    // A second free song is refused with a price on it.
    const second = await arrange(app, u.headers);
    expect(second.res.status).toBe(402);
    expect(second.body.error?.code).toBe('needs_purchase');
  });

  it('caches note events by audio hash', async () => {
    const t = new FakeTranscriber();
    const { app } = setup({}, { transcriber: t });
    const u = await login(app);
    const a = await arrange(app, { ...u.headers, 'X-Keyleaf-Sandbox-Plus': '1' }, { ...AUDIO, unlock: 'plus' });
    await waitFor(app, a.body.songId, u.headers);
    const b = await arrange(app, { ...u.headers, 'X-Keyleaf-Sandbox-Plus': '1' }, { ...AUDIO, unlock: 'plus' });
    await waitFor(app, b.body.songId, u.headers);
    expect(t.calls).toBe(1);
  });

  it('a failed song never uses the free song', async () => {
    const { app } = setup();
    const u = await login(app);
    const { body } = await arrange(app, u.headers, AUDIO, silentWav(12));
    const done = (await waitFor(app, body.songId, u.headers)) as unknown as SongStatusResponse;
    expect(done.status).toBe('failed');
    expect(done.error).toEqual({ code: 'no_music', message: "We couldn't hear music in this clip." });
    expect(done.consumedUnlock).toBe(false);
    const me = (await (await app.request('/v1/me', { headers: u.headers })).json()) as MeResponse;
    expect(me.freeSongAvailable).toBe(true);
  });

  it('reports a transcription that is only noise as too noisy', async () => {
    const noise = new FakeTranscriber(() => Array.from({ length: 900 }, (_, i) => ({ t0: i * 0.01, t1: i * 0.01 + 0.1, pitch: 40 + (i % 40), amp: 0.5 })));
    const { app } = setup({}, { transcriber: noise });
    const u = await login(app);
    const { body } = await arrange(app, u.headers);
    const done = (await waitFor(app, body.songId, u.headers)) as unknown as SongStatusResponse;
    expect(done.error?.code).toBe('too_noisy');
  });

  it('retries a failed song from the kept file', async () => {
    const { app } = setup();
    const u = await login(app);
    const { body } = await arrange(app, u.headers, AUDIO, silentWav(12));
    await waitFor(app, body.songId, u.headers);
    const retry = await app.request(`/v1/songs/${body.songId}/retry`, { method: 'POST', headers: u.headers });
    expect(retry.status).toBe(202);
    const again = (await waitFor(app, body.songId, u.headers)) as unknown as SongStatusResponse;
    expect(again.status).toBe('failed'); // still silent audio, and still no unlock used
    expect(again.consumedUnlock).toBe(false);
  });
});

describe('upload validation', () => {
  it('needs the personal-use tick', async () => {
    const { app } = setup();
    const u = await login(app);
    const { res, body } = await arrange(app, u.headers, { kind: 'audio', unlock: 'free' });
    expect(res.status).toBe(400);
    expect(body.error?.message).toMatch(/own practice/);
  });
  it('rejects files that are not audio and parts under 10 s', async () => {
    const { app } = setup();
    const u = await login(app);
    const notAudio = await arrange(app, u.headers, AUDIO, Buffer.from('hello, not audio'), 'song.mp3', 'audio/mpeg');
    expect(notAudio.res.status).toBe(415);
    const short = await arrange(app, u.headers, { ...AUDIO, startMs: '0', endMs: '5000' });
    expect(short.res.status).toBe(422);
    expect(short.body.error?.message).toBe('Pick at least 10 seconds.');
    const tiny = await arrange(app, u.headers, AUDIO, silentWav(1), 'x.wav');
    expect(tiny.res.status).toBe(422);
  });
  it('rejects a part longer than the cap', async () => {
    const { app } = setup({ MAX_AUDIO_MINUTES: '0.1' });
    const u = await login(app);
    const { res, body } = await arrange(app, u.headers, AUDIO, testWav());
    expect(res.status).toBe(413);
    expect(body.error?.message).toBe('Pick a part up to 6 seconds.');
  });
  it('turns off audio arranging behind the feature flag but keeps MIDI', async () => {
    const { app } = setup({ ENABLE_AUDIO_ARRANGE: 'false' }, { transcriber: Object.assign(new FakeTranscriber(), { backend: null }) });
    const u = await login(app);
    const { res, body } = await arrange(app, u.headers);
    expect(res.status).toBe(503);
    expect(body.error?.code).toBe('audio_disabled');
    const me = (await (await app.request('/v1/me', { headers: u.headers })).json()) as MeResponse;
    expect(me.audioArrange).toBe(false);
  });
});

describe('MIDI and MusicXML (ADD-04)', () => {
  it('arranges a MIDI file with the chosen melody track', async () => {
    const { app } = setup();
    const u = await login(app);
    const l3 = buildLevel(classicModel(classicById('minuet-in-g')!), 3);
    const { res, body } = await arrange(app, u.headers, { kind: 'midi', personalUseConfirmed: 'true', unlock: 'free', melodyTrack: '0' }, Buffer.from(toMidi(l3)), 'minuet.mid', 'audio/midi');
    expect(res.status).toBe(202);
    const done = (await waitFor(app, body.songId, u.headers)) as unknown as SongStatusResponse;
    expect(done.status).toBe('ready');
    expect(done.meta?.key).toBe('G major');
    expect(done.meta?.timeSig).toBe('3/4');
    expect(done.meta?.confidence).toBe(1);
    expect(done.audioDeleteAt).toBeUndefined();
  });
  it('arranges MusicXML and rejects a fake one', async () => {
    const { app } = setup();
    const u = await login(app);
    const xml = toMusicXML(buildLevel(classicModel(classicById('ode-to-joy')!), 3));
    const ok = await arrange(app, { ...u.headers, 'X-Keyleaf-Sandbox-Plus': '1' }, { kind: 'musicxml', personalUseConfirmed: 'true', unlock: 'plus' }, Buffer.from(xml), 'ode.musicxml', 'application/xml');
    expect((await waitFor(app, ok.body.songId, u.headers)).status).toBe('ready');
    const bad = await arrange(app, u.headers, { kind: 'musicxml', personalUseConfirmed: 'true', unlock: 'free' }, Buffer.from('MThd....'), 'x.musicxml');
    expect(bad.res.status).toBe(415);
  });
});

describe('Plus and one-song purchases (ACT-05, ACC-02)', () => {
  it('Plus needs the entitlement (sandbox header in dev mode)', async () => {
    const { app } = setup();
    const u = await login(app);
    const no = await arrange(app, u.headers, { ...AUDIO, unlock: 'plus' });
    expect(no.res.status).toBe(402);
    const yes = await arrange(app, { ...u.headers, 'X-Keyleaf-Sandbox-Plus': '1' }, { ...AUDIO, unlock: 'plus' });
    expect(yes.res.status).toBe(202);
    const me = (await (await app.request('/v1/me', { headers: { ...u.headers, 'X-Keyleaf-Sandbox-Plus': '1' } })).json()) as MeResponse;
    expect(me.plan).toBe('plus');
    expect(me.monthlySongs).toMatchObject({ used: 1, limit: 30 });
  });

  it('stops at the monthly cap with a clear message', async () => {
    const { app } = setup({ PLUS_SONGS_PER_MONTH: '1' });
    const u = await login(app);
    const h = { ...u.headers, 'X-Keyleaf-Sandbox-Plus': '1' };
    await arrange(app, h, { ...AUDIO, unlock: 'plus' });
    const over = await arrange(app, h, { ...AUDIO, unlock: 'plus' });
    expect(over.res.status).toBe(402);
    expect(over.body.error?.code).toBe('quota_exceeded');
    expect(over.body.error?.message).toMatch(/You've made 1 songs this month\. Buy this one for \$2\.99, or wait until/);
  });

  it('a purchase unlocks exactly one song, and comes back if arranging fails', async () => {
    const { app } = setup();
    const u = await login(app);
    const res = await app.request('/v1/purchases/song-unlock', { method: 'POST', headers: { ...u.headers, 'Content-Type': 'application/json' }, body: JSON.stringify({ transactionId: 'sandbox_tx_1', productId: 'keyleaf_one_song' }) });
    const unlock = (await res.json()) as SongUnlockResponse;
    expect(unlock.unlockToken).toMatch(/^ulk_/);
    expect(unlock.remainingUnlocks).toBe(1);
    // The same transaction twice gives the same unlock (idempotent).
    const again = (await (await app.request('/v1/purchases/song-unlock', { method: 'POST', headers: { ...u.headers, 'Content-Type': 'application/json' }, body: JSON.stringify({ transactionId: 'sandbox_tx_1', productId: 'keyleaf_one_song' }) })).json()) as SongUnlockResponse;
    expect(again.unlockToken).toBe(unlock.unlockToken);

    const failed = await arrange(app, u.headers, { ...AUDIO, unlock: 'purchase', unlockToken: unlock.unlockToken }, silentWav(12));
    await waitFor(app, failed.body.songId, u.headers);
    expect(((await (await app.request('/v1/me', { headers: u.headers })).json()) as MeResponse).unlocksAvailable).toBe(1);

    const ok = await arrange(app, u.headers, { ...AUDIO, unlock: 'purchase', unlockToken: unlock.unlockToken });
    expect(ok.res.status).toBe(202);
    await waitFor(app, ok.body.songId, u.headers);
    const reuse = await arrange(app, u.headers, { ...AUDIO, unlock: 'purchase', unlockToken: unlock.unlockToken });
    expect(reuse.res.status).toBe(402);
  });

  it('verifies purchases with RevenueCat when a key is set', async () => {
    const fake: typeof fetch = async () =>
      new Response(JSON.stringify({ subscriber: { entitlements: {}, non_subscriptions: { keyleaf_one_song: [{ id: 'rc_1', store_transaction_id: 'apple_42' }] } } }), { status: 200 });
    const { app } = setup({ REVENUECAT_SECRET_KEY: 'sk_test' }, { fetch: fake });
    const res = await app.request('/v1/auth/anonymous', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ deviceId: 'device-rc-1', revenuecatAppUserId: '$RCAnonymousID:abc' }) });
    const u = (await res.json()) as { token: string };
    const h = { Authorization: `Bearer ${u.token}`, 'Content-Type': 'application/json' };
    const good = await app.request('/v1/purchases/song-unlock', { method: 'POST', headers: h, body: JSON.stringify({ transactionId: 'apple_42', productId: 'keyleaf_one_song' }) });
    expect(good.status).toBe(200);
    const bad = await app.request('/v1/purchases/song-unlock', { method: 'POST', headers: h, body: JSON.stringify({ transactionId: 'apple_99', productId: 'keyleaf_one_song' }) });
    expect(bad.status).toBe(402);
    // With a real key, the sandbox header means nothing.
    const plus = await app.request('/v1/me', { headers: { Authorization: `Bearer ${u.token}`, 'X-Keyleaf-Sandbox-Plus': '1' } });
    expect(((await plus.json()) as MeResponse).plan).toBe('free');
  });
});

describe('library routes (LIB-01, LIB-04, ACC-03)', () => {
  it('lists, deletes and 404s other users’ songs', async () => {
    const { app } = setup();
    const u = await login(app, 'device-lib-1');
    const other = await login(app, 'device-lib-2');
    const { body } = await arrange(app, u.headers);
    await waitFor(app, body.songId, u.headers);
    const list = (await (await app.request('/v1/songs', { headers: u.headers })).json()) as { songs: { songId: string }[] };
    expect(list.songs.map((s: { songId: string }) => s.songId)).toEqual([body.songId]);
    expect((await app.request(`/v1/songs/${body.songId}`, { headers: other.headers })).status).toBe(404);
    const del = await app.request(`/v1/songs/${body.songId}`, { method: 'DELETE', headers: u.headers });
    expect(await del.json()).toEqual({ deleted: true });
    expect((await app.request(`/v1/songs/${body.songId}`, { headers: u.headers })).status).toBe(404);
    const since = (await (await app.request(`/v1/songs?since=${encodeURIComponent(new Date(0).toISOString())}`, { headers: u.headers })).json()) as { songs: unknown[] };
    expect(since.songs).toHaveLength(1); // tombstone for sync
  });

  it('deletes uploaded audio 24 hours after ready', async () => {
    let now = Date.now();
    const { app, deps } = setup({}, { now: () => now });
    const u = await login(app);
    const { body } = await arrange(app, u.headers);
    await waitFor(app, body.songId, u.headers);
    const song = (await deps.store.getSong(body.songId))!;
    expect(await deps.blobs.localPath(song.audioKey!)).not.toBeNull();
    expect(await deps.songs.sweepAudio()).toBe(0);
    now += 24 * 3600_000 + 1000;
    expect(await deps.songs.sweepAudio()).toBe(1);
    expect(await deps.blobs.localPath(song.audioKey!)).toBeNull();
    // The sheet music stays.
    const status = (await (await app.request(`/v1/songs/${body.songId}`, { headers: u.headers })).json()) as SongStatusResponse;
    expect(status.levels).toHaveLength(4);
  });

  it('accepts a report on a song and validates it', async () => {
    const { app } = setup();
    const u = await login(app);
    const { body } = await arrange(app, u.headers);
    const h = { ...u.headers, 'Content-Type': 'application/json' };
    const ok = await app.request(`/v1/songs/${body.songId}/report`, { method: 'POST', headers: h, body: JSON.stringify({ level: 1, issue: 'wrong_notes', measure: 3 }) });
    expect(await ok.json()).toEqual({ ok: true });
    const bad = await app.request(`/v1/songs/${body.songId}/report`, { method: 'POST', headers: h, body: JSON.stringify({ level: 7, issue: 'meh' }) });
    expect(bad.status).toBe(400);
  });
});

describe('coach tips (PRAC-05)', () => {
  const tipReq = {
    songId: 'sng_x',
    level: 1,
    mode: 'wait',
    input: 'touch',
    hands: 'right',
    tempoPct: 70,
    minutes: 3,
    bars: [
      { measure: 1, expected: 4, hit: 4, waitsOver2s: 0, wrong: 0, meanLateMs: 100 },
      { measure: 2, expected: 4, hit: 2, waitsOver2s: 2, wrong: 1, meanLateMs: 900 },
      { measure: 3, expected: 4, hit: 3, waitsOver2s: 1, wrong: 0, meanLateMs: 600 },
    ],
  };
  const post = (app: ReturnType<typeof setup>['app'], h: Record<string, string>, body: unknown) =>
    app.request('/v1/coach/tip', { method: 'POST', headers: { ...h, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

  it('returns the model tip, then serves the same stats from cache', async () => {
    const llm = new FakeLlm({ coach_tip: () => ({ tip: 'Bars 2 to 3 slowed you down most. Loop them at 60% twice.', focus: { from: 2, to: 3 }, next: 'loop' }) });
    const { app, deps } = setup({}, { llm });
    const u = await login(app);
    const a = (await (await post(app, u.headers, tipReq)).json()) as CoachTipResponse;
    expect(a).toEqual({ tip: 'Bars 2 to 3 slowed you down most. Loop them at 60% twice.', focus: { from: 2, to: 3 }, next: 'loop', source: 'model' });
    await post(app, u.headers, tipReq);
    expect(llm.calls).toEqual(['coach_tip']);
    expect(await deps.store.spendOn(new Date().toISOString().slice(0, 10))).toBeGreaterThan(0);
  });

  it('falls back to a template when the model fails, the budget is spent, or the session is short', async () => {
    const llm = new FakeLlm({ coach_tip: () => ({ tip: 'x', focus: { from: 1, to: 1 }, next: 'nope' }) });
    const { app } = setup({}, { llm });
    const u = await login(app);
    const t = (await (await post(app, u.headers, tipReq)).json()) as CoachTipResponse;
    expect(t.source).toBe('template');
    expect(t.tip).toBe('Bars 2 to 3 slowed you down most. Loop them at 60% twice, then try the whole line.');
    expect(t.focus).toEqual({ from: 2, to: 3 });

    const broke = setup({ AI_DAILY_BUDGET_USD: '0' });
    const v = await login(broke.app);
    expect(((await (await post(broke.app, v.headers, tipReq)).json()) as CoachTipResponse).source).toBe('template');
    expect(((await (await post(broke.app, v.headers, { ...tipReq, minutes: 0.3 })).json()) as CoachTipResponse).source).toBe('template');
  });

  it('validates and rate-limits', async () => {
    const { app } = setup({ COACH_PER_MINUTE: '2' });
    const u = await login(app);
    expect((await post(app, u.headers, { ...tipReq, tempoPct: 900 })).status).toBe(400);
    await post(app, u.headers, tipReq);
    await post(app, u.headers, tipReq);
    const limited = await post(app, u.headers, tipReq);
    expect(limited.status).toBe(429);
    expect(limited.headers.get('Retry-After')).toBeTruthy();
  });
});

describe('title cleanup (ADD-05)', () => {
  const post = (app: ReturnType<typeof setup>['app'], h: Record<string, string>, body: unknown) =>
    app.request('/v1/titles/clean', { method: 'POST', headers: { ...h, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  it('uses tags, then the model, then rules', async () => {
    const { app } = setup();
    const u = await login(app);
    expect(await (await post(app, u.headers, { fileName: 'x.mp3', tags: { title: 'Kick Back', artist: 'Kenshi Yonezu' } })).json()).toEqual({ title: 'Kick Back', artist: 'Kenshi Yonezu', source: 'tags' });
    expect(await (await post(app, u.headers, { fileName: '01 - LiSA - Gurenge (TV size) [piano].mp3' })).json()).toEqual({ title: 'Gurenge', artist: 'LiSA', source: 'model' });
    const broke = setup({ AI_DAILY_BUDGET_USD: '0' });
    const v = await login(broke.app);
    const r = (await (await post(broke.app, v.headers, { fileName: '01 - LiSA - Gurenge (TV size) [piano].mp3' })).json()) as TitleCleanResponse;
    expect(r).toEqual({ title: 'Gurenge', artist: 'LiSA', source: 'rules' });
    expect((await post(app, u.headers, { fileName: '' })).status).toBe(400);
  });
  it('ignores a model title that is not in the file name', async () => {
    const llm = new FakeLlm({ song_title: () => ({ title: 'Totally Different', artist: 'Someone' }) });
    const { app } = setup({}, { llm });
    const u = await login(app);
    expect(((await (await post(app, u.headers, { fileName: 'my_recording_3.m4a' })).json()) as TitleCleanResponse).source).toBe('rules');
  });
});

describe('support (ACC-04) and webhooks', () => {
  it('files a ticket with diagnostics', async () => {
    const { app, deps } = setup();
    const u = await login(app);
    const res = await app.request('/v1/support', {
      method: 'POST',
      headers: { ...u.headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'The song sounds wrong in bar 3', diagnostics: { appVersion: '1.0.0', device: 'web', plan: 'free', songId: 'sng_1', input: 'touch' }, attachmentBase64: Buffer.from('png').toString('base64') }),
    });
    const body = (await res.json()) as { ticketId: string; expectedReplyHours: number };
    expect(body.ticketId).toMatch(/^tkt_/);
    expect(body.expectedReplyHours).toBe(4);
    expect(await deps.store.countTickets(u.userId)).toBe(1);
    const bad = await app.request('/v1/support', { method: 'POST', headers: { ...u.headers, 'Content-Type': 'application/json' }, body: JSON.stringify({ message: 'hi' }) });
    expect(bad.status).toBe(400);
  });
  it('accepts RevenueCat webhooks only with the shared secret', async () => {
    const { app } = setup({ REVENUECAT_WEBHOOK_AUTH: 'Bearer hook' });
    const body = JSON.stringify({ event: { type: 'INITIAL_PURCHASE', app_user_id: 'rc1', entitlement_ids: ['plus'], expiration_at_ms: Date.now() + 1e9 } });
    expect((await app.request('/v1/webhooks/revenuecat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body })).status).toBe(401);
    expect((await app.request('/v1/webhooks/revenuecat', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer hook' }, body })).status).toBe(200);
  });
});

describe('shared code', () => {
  it('the contract is an exact copy of the app’s', () => {
    const server = readFileSync(new URL('../src/contract.ts', import.meta.url), 'utf8');
    const mobile = readFileSync(new URL('../../mobile/src/api/contract.ts', import.meta.url), 'utf8');
    expect(server).toBe(mobile);
  });
  it('the arranger copy matches packages/arranger', () => {
    const files = ['analyze', 'beat', 'chords', 'classics', 'edits', 'index', 'key', 'levels', 'melody', 'midi', 'musicxml-read', 'musicxml', 'practice', 'theory', 'types'];
    for (const f of files) {
      const src = readFileSync(new URL(`../../packages/arranger/src/${f}.ts`, import.meta.url), 'utf8');
      const copy = readFileSync(new URL(`../src/arranger/${f}.ts`, import.meta.url), 'utf8');
      expect(copy.split('\n').slice(1).join('\n')).toBe(src);
    }
  });
});
