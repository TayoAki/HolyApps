# Keyleaf server

The backend for **Keyleaf** (`../mobile`). It turns a song (an audio or video file, a recording, a MIDI file or a MusicXML score) into sheet music at four levels: ffmpeg decodes and trims the part, Spotify's Basic Pitch hears the notes, and `@keyleaf/arranger` (a deterministic TypeScript engine shared with the app) finds the beat, key, chords and melody and writes MusicXML 4.0 and MIDI for each level. It also gives practice coach tips, cleans up song titles, verifies one-song purchases, takes song reports and support messages.

Stack: Node 22, TypeScript (strict, ESM), Hono on `@hono/node-server`, zod, the `openai` SDK pointed at OpenRouter, `node:sqlite`, `ffmpeg-static`, `@spotify/basic-pitch` on TensorFlow.js, vitest.

The API contract is [`src/contract.ts`](src/contract.ts), an exact copy of `mobile/src/api/contract.ts` (a test checks). `src/arranger/` is a generated copy of `../packages/arranger/src` (run `node ../scripts/sync-arranger.mjs` after editing the package; a test checks).

## Quick start

```bash
cd server
npm install                  # also fetches ffmpeg-static and (optionally) tfjs-node's libtensorflow
cp .env.example .env         # OPENROUTER_API_KEY is optional; without it tips and titles use rules
npm run dev                  # http://localhost:8803
curl localhost:8803/health   # {"ok":true,"version":"0.1.0","audioArrange":true,"backend":"tensorflow"}
```

Behind an HTTPS proxy (a sandboxed dev container), start Node with `NODE_USE_ENV_PROXY=1`. With an injected key, any placeholder such as `OPENROUTER_API_KEY=sk-or-proxy-injected` works.

| Script | What it does |
|---|---|
| `npm run dev` | Runs `src/index.ts` with reload (tsx). Reads `.env`. |
| `npm run build` / `npm start` | Compiles to `dist/` / runs it. |
| `npm test` | Route, unit and Basic Pitch tests (vitest). No network; fake LLM and fake transcriber, plus one test that runs the real model on a synthesised clip. |
| `npm run typecheck` | `tsc --noEmit` over source, tests and scripts. |
| `npm run make:test-song -- <dir>` | Writes the synthetic test songs: `ode-to-joy.mid`, `ode-to-joy-piano.wav` (additive piano synth, 30 s at 128 BPM) and `ode-to-joy-band.wav` (plus a pad, drums and noise). |
| `npm run spike -- <wav> <mid> [tensorflow\|wasm\|cpu]` | The Basic Pitch spike: wall time per backend and note accuracy against the MIDI. |
| `npm run smoke` | Three real coach tips and three real title clean-ups through OpenRouter (costs a fraction of a cent). |

## Basic Pitch spike (2026-11-28, this 4-core container, Node 22.23)

`@spotify/basic-pitch` 1.0.1 pins `@tensorflow/tfjs` ^3.2.0, while `@tensorflow/tfjs-node` and the WebAssembly backend are 4.x. Findings:

| Backend | How | 30 s of audio |
|---|---|---|
| Pure JS CPU (tfjs 3.21, as shipped) | works out of the box | **37-40 s** |
| WebAssembly 3.21 | crashes (`fill` kernel: "Unknown dtype undefined") | – |
| WebAssembly 4.22 | npm `overrides` so basic-pitch uses tfjs 4.22 | **3.2-3.6 s** |
| tfjs-node 4.22 (native libtensorflow) | same override | **0.9 s** |

All backends give identical notes. `package.json` therefore overrides basic-pitch's tfjs to 4.22.0, lists `@tensorflow/tfjs-node` as an optional dependency, and `BASIC_PITCH_BACKEND=auto` tries tfjs-node, then wasm, then CPU. Inference runs frame by frame (2 s windows) with a yield to the event loop between frames, inside `tf.engine()` scopes so tensors are freed, one clip at a time.

Accuracy against the source MIDI (onset within 50 ms and exact pitch for all notes; melody and Level 1 scored after the arranger):

| Clip | All notes F1 (raw Basic Pitch) | Melody F1 | Level 1 melody F1 | Tempo, key, chords |
|---|---|---|---|---|
| Synth piano | 0.866 (recall 1.00, precision 0.76: overtone ghosts) | **0.992** | **0.992** | 128 BPM, C major, 100% of half-bar chords |
| Piano + pad, drums, noise | 0.866 | **0.976** | **0.976** | 128 BPM, C major, 100% |

Onset/frame thresholds 0.5/0.3 with an 11-frame minimum (configurable). These clips are synthetic and much cleaner than real band mixes; real-world accuracy has to be measured on the spec's 30-clip test set. Both Basic Pitch outputs are kept as arranger test fixtures (`packages/arranger/test/fixtures`). Verdict: the audio path runs fast enough on CPU, so it is on; `ENABLE_AUDIO_ARRANGE=false` is the spec's fallback (MIDI, MusicXML and classics only) and the app hides file and listen import when the server reports it off.

## Models

Only OpenRouter is used, through the OpenAI SDK with `baseURL: https://openrouter.ai/api/v1`. Both features are tiny calls with strict JSON-schema output validated by zod (one retry on invalid output) and a rule-based fallback.

| Feature | Model (env) | Cost per call (list prices 2026-11-28) | Fallback |
|---|---|---|---|
| Practice coach tip (`/v1/coach/tip`, PRAC-05) | `google/gemini-2.5-flash-lite` (`LLM_MODEL`), then `openai/gpt-5-nano` with minimal reasoning (`LLM_FALLBACK_MODEL`) | ~500 in / 40 out tokens ≈ **$0.00007** | Template from the same bar stats; also for sessions under a minute; cached by stats hash |
| Title and artist clean-up (`/v1/titles/clean`, ADD-05) | same | ~150 in / 20 out ≈ **$0.00002** | Tags first; deterministic file-name rules; a model title not drawn from the file name is ignored |

Live proof (2026-11-28): 9 real calls on `google/gemini-2.5-flash-lite` (coach tips and title clean-ups through `npm run smoke` and the browser test runs), ~0.5 s per call, about $0.0004 in total by the logged token counts. These are the spec's own OpenRouter models, so no model swap was needed. A daily spend counter (`AI_DAILY_BUDGET_USD`, default $1) turns model calls off past the cap. To switch to OpenAI direct: `LLM_PROVIDER=openai`, `OPENAI_API_KEY`, `LLM_MODEL=gpt-5-nano`. The spec's P1 lyric markers (audio-input Flash-Lite) and support triage are not built.

## API

All `/v1` routes except `POST /v1/auth/anonymous` and the RevenueCat webhook need `Authorization: Bearer <token>`. Errors are `{"error":{"code","message"}}` with messages written for people.

| Method and path | Body | Response |
|---|---|---|
| `GET /health` | | `{ ok, version, audioArrange, backend }` |
| `POST /v1/auth/anonymous` | `{ deviceId, revenuecatAppUserId? }` | `{ userId, token, freeSongAvailable }` (same device or RevenueCat id → same user, so a reinstall doesn't mint a new free song) |
| `GET /v1/me` | | plan, free song, `monthlySongs {used, limit, resetsAt}`, unlocks, `audioArrange` |
| `POST /v1/songs` | multipart: `file` + `kind, startMs, endMs, title, artist, personalUseConfirmed="true", unlock=free\|plus\|purchase, unlockToken, melodyTrack, part, pushToken` | `202 { songId, status: "queued", estimateSec }` |
| `GET /v1/songs/:id` | | status (`queued → decoding → listening → beat → melody → chords → levels → ready \| failed`), progress, estimate, queue position, meta (key, tempo, time signature, confidence), model and level file URLs, `audioDeleteAt`, `consumedUnlock` |
| `GET /v1/songs/:id/files/:name` | | `model.json`, `level-1..4.musicxml`, `level-1..4.mid` (owner only) |
| `GET /v1/songs?since=ISO` | | sync list, including deleted tombstones when `since` is given |
| `DELETE /v1/songs/:id` | | `{ deleted: true }`: audio, model and level files go |
| `POST /v1/songs/:id/retry` | | re-queues a failed song whose file is still here ("Try again") |
| `POST /v1/songs/:id/report` | `{ level, issue, measure?, note? }` | `{ ok: true }` |
| `POST /v1/purchases/song-unlock` | `{ transactionId, productId: "keyleaf_one_song" }` | `{ unlockToken, remainingUnlocks }` (verified in RevenueCat's `non_subscriptions`; idempotent per transaction) |
| `POST /v1/coach/tip` | `CoachTipRequest` | `{ tip, focus {from,to}, next, source: model\|template }` |
| `POST /v1/titles/clean` | `{ fileName, tags? }` | `{ title, artist, source: tags\|rules\|model }` |
| `POST /v1/support` | `{ message, email?, diagnostics, attachmentBase64? }` | `{ ticketId, expectedReplyHours: 4 }` |
| `POST /v1/webhooks/revenuecat` | RevenueCat event (header must equal `REVENUECAT_WEBHOOK_AUTH`) | keeps Plus status fresh |

Status codes: 400 `bad_request` (including a missing personal-use tick), 401 `unauthorized`, 402 `needs_purchase` / `quota_exceeded` (with the price and reset date in the message), 404, 413 `too_long` (> 10 minutes or > 100 MB), 415 `unsupported`, 422 `too_short` (< 10 s), 429 `rate_limited` (with `Retry-After`), 503 `audio_disabled` / `busy`.

### Access rules (spec "Monetization")

- **Free song:** reserved when a song is created with `unlock=free`, used only when it reaches `ready`. A failed song never uses it; a second free song while one is arranging is refused.
- **Plus:** RevenueCat entitlement `plus` (cached 10 min, stale-cache fallback, webhook updates), up to `PLUS_SONGS_PER_MONTH` (30) new songs per calendar month (UTC); failed songs don't count.
- **One song:** `POST /v1/purchases/song-unlock` turns a verified `keyleaf_one_song` transaction into an unlock token; `POST /v1/songs` reserves it and a failure releases it.
- **Dev mode** (no `REVENUECAT_SECRET_KEY`): purchases are trusted and the app's sandbox Plus is honoured through the `X-Keyleaf-Sandbox-Plus: 1` header. A warning is logged at startup; production must set the key.

### Copyright and privacy rules (spec requirements)

- `personalUseConfirmed=true` is required on every new song; there is no link import (files, recordings, MIDI and MusicXML only); nothing is ever published.
- Uploaded audio is deleted `AUDIO_RETENTION_HOURS` (24) after the song is ready (a sweep runs every 10 minutes); MIDI and MusicXML uploads are deleted as soon as they're arranged. Only derived note events are cached (by SHA-256 of the trimmed audio), never audio.
- Reports (`/report`) and support tickets are stored for a human to answer. Logs never contain user content.

## Pipeline

`POST /v1/songs` streams the upload to disk (busboy), checks it with `ffmpeg -i` (no ffprobe needed), reserves the unlock and queues the song (in-process queue, `JOB_CONCURRENCY=2`; songs left mid-way by a restart are re-queued if their file is still there). The worker decodes and trims to mono 22,050 Hz float with one ffmpeg pass, refuses silence, transcribes (or reads the cache), runs `analyzeEvents` (beat grid, meter, key, melody, chords, confidence), builds the four levels, writes `model.json`, MusicXML and MIDI to storage and marks the song ready (optionally an Expo push). Estimates come from the backend's measured speed and adapt as songs finish.

## Storage: SQLite and local disk now, Postgres and S3 later

- `src/store/db.ts` defines `Store` (every method async). `SqliteStore` uses `node:sqlite` with WAL in `DATA_DIR/keyleaf.db`; tables `users, songs, unlocks, reports, tickets, model_spend, coach_cache` (schema in the file). For several instances, implement `Store` as `PostgresStore` with the same tables (`pg` or `postgres.js`); the `UPDATE … WHERE free_song_id IS NULL` and `… WHERE song_id IS NULL` reservations translate one to one and keep the free song and unlocks race-free.
- `src/store/blobs.ts` defines `BlobStore` (`put, putFile, get, localPath, delete, deletePrefix`). `DiskBlobStore` writes under `DATA_DIR/blobs` and the API streams files to their owner. An `S3BlobStore` maps to PutObject/GetObject/DeleteObjects (prefix list + batch delete); `localPath` downloads to a temp file for ffmpeg, and the files route can return a presigned URL instead of streaming.
- Swap them in `src/deps.ts` (`buildDeps` already takes `store` and `blobs` overrides).

## Environment variables

See [`.env.example`](.env.example) for every variable. The main ones: `PORT` (8803), `AUTH_SECRET`, `OPENROUTER_API_KEY`, `LLM_MODEL`, `LLM_FALLBACK_MODEL`, `AI_DAILY_BUDGET_USD`, `DATA_DIR`, `ENABLE_AUDIO_ARRANGE`, `BASIC_PITCH_BACKEND`, `JOB_CONCURRENCY`, `MAX_AUDIO_MINUTES`, `MAX_UPLOAD_MB`, `AUDIO_RETENTION_HOURS`, `REVENUECAT_SECRET_KEY`, `REVENUECAT_WEBHOOK_AUTH`, `ENTITLEMENT_ID` (`plus`), `PLUS_SONGS_PER_MONTH`, rate limits, `EXPO_ACCESS_TOKEN`.

## Deploy (Railway-ready; not deployed)

The [`Dockerfile`](Dockerfile) builds on `node:22-slim`; `npm ci` fetches the ffmpeg-static binary and tfjs-node's libtensorflow (if that download fails, `auto` falls back to WebAssembly at ~3.5 s per 30 s clip). Mount a volume at `/data` (SQLite and files), set `AUTH_SECRET`, `OPENROUTER_API_KEY`, `REVENUECAT_SECRET_KEY` and `REVENUECAT_WEBHOOK_AUTH`, and point RevenueCat's webhook at `/v1/webhooks/revenuecat`. One instance with the SQLite store; move to Postgres and S3 (above) before scaling out. Memory: about 350 MB RSS while transcribing.

## Tests

`npm test`: 41 tests. Every route has a happy path, validation errors and gating: auth, the full audio pipeline to four level files, the free song (used on ready, not on failure), Plus and the monthly cap, one-song unlocks (and their release on failure, RevenueCat verification with a fake fetch), MIDI and MusicXML imports, the audio feature flag, retry, delete and tombstones, the 24-hour audio sweep with a fake clock, reports, coach tips (model, cache, template on failure, budget and short sessions, rate limit), titles (tags, model, rules, rejected model output), support, webhooks, and that the contract and arranger copies match. One test runs the real Basic Pitch on a 12-second synthesised clip.
