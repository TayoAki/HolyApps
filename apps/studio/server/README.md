# Proofreel server

The backend for **Proofreel**, the AI image and video app in `../mobile`. It plans and streams four free still previews, prices every render before it runs, checks the request before charging, renders the chosen still into a clip in the background, and keeps every second in a ledger: charges, automatic refunds on failure, one-tap refunds on a miss, plan grants, packs and expiry.

Stack: Node 22, TypeScript (strict, ESM), Hono on `@hono/node-server`, zod, the `openai` SDK (pointed at OpenRouter), `node:sqlite`, ffmpeg, vitest. The API contract is [`src/contract.ts`](src/contract.ts), an exact copy of `mobile/src/api/contract.ts`.

## Quick start

Requirements: Node 22.12 or newer, `ffmpeg` and `ffprobe` on the `PATH`.

```bash
cd server
npm install
cp .env.example .env        # GEN_PROVIDER=mock needs no keys
npm run dev                 # http://localhost:8802
curl localhost:8802/health  # {"ok":true,"version":"0.1.0","provider":"mock"}
```

Behind an HTTPS proxy (a sandboxed container), start Node with `NODE_USE_ENV_PROXY=1` so `fetch` uses `HTTPS_PROXY`.

| Script | What it does |
|---|---|
| `npm run dev` | Runs `src/index.ts` with reload. Reads `.env`. |
| `npm run build` / `npm start` | Compiles to `dist/` / runs it. |
| `npm test` | 78 unit and route tests (vitest). Mock provider, no network. Needs ffmpeg. |
| `npm run typecheck` | `tsc --noEmit` over source, tests and scripts. |
| `npm run smoke` | End-to-end check against a running server. With `GEN_PROVIDER=openrouter` it spends real money (about $0.30). |

## Generation providers

`GEN_PROVIDER=mock` is the default and what the tests use. It builds every output from real results of our own OpenRouter calls in [`assets/samples/`](assets/samples) (the research agent's two previews, poster and two clips, plus four previews, a poster and a Standard clip from this build's live run), cropped to the requested shape, with fake delays, provider-style progress, failures and declines. Prompt hooks for testing: `[fail-tile]` (one preview tile fails twice and is refunded), `[fail]` in the motion text (the render fails once at about 60%, then the free retry works), `[fail-always]`, `[decline]`, `[slow]`. Because only those samples exist, mock previews always show the dog-chef or poster images whatever the prompt.

`GEN_PROVIDER=openrouter` implements both routes from the flow spec:

- **Dedicated media endpoints** (default for everything): `POST /api/v1/images` with `{ model, prompt, aspect_ratio, resolution, input_references?, markup?, response_format: 'b64_json' }`, and `POST /api/v1/videos` with `{ model, prompt, duration, resolution, aspect_ratio, generate_audio, frame_images: [{ type: 'image_url', image_url: { url }, frame_type: 'first_frame' }], seed?, callback_url? }`, polled at `GET /api/v1/videos/{id}` and downloaded from `/videos/{id}/content?index=0`. Every output is copied into our storage at once.
- **Chat completions with `modalities: ["image","text"]`**: the fallback for previews if `/images` fails (`google/gemini-3.1-flash-lite-image`).

Every paid video is image-to-video from the still the user picked. `frame_images` and `input_references` are never combined.

**Spend cap.** `OPENROUTER_DAILY_USD_CAP` (default $2) is enforced by `SpendGuard` ([`src/gen/guard.ts`](src/gen/guard.ts)): before each call it adds the call's estimate to today's spend (UTC, persisted in the database) and refuses the call if the total would pass the cap. Video jobs reserve their estimate at submit and are settled to `usage.cost` when they finish. Every call is logged as `spend.call` with its cost. A refused render fails and is refunded at once; nothing is charged.

## Models

All through OpenRouter, every id in config (`MODEL_*` env vars). Costs measured on 2026-11-28 unless marked.

| Use | Model | Our cost |
|---|---|---|
| Four frame prompts + motion prompts (PRV-01), prompt help (CRE-05), preflight with image input (PRV-04) | `openai/gpt-6-luna` (fallback `anthropic/claude-haiku-5.5`), strict JSON schema | about $0.0002 a call (measured: plan 4.2 s, help 3.2 s, preflight 1.2 s) |
| Still previews | `black-forest-labs/flux-3-image-klein` at 1K | $0.009 each, 5.5 to 6.2 s (measured, 4 in parallel in 10.5 s) |
| Poster previews and HD posters | `bytedance-seed/seedream-5-0-flash` | $0.018 (measured, 17 s at 2K) |
| HD stills | `bytedance-seed/seedream-5-5` at 2K | about $0.035 (listed) |
| Brush edits | `openai/gpt-image-2.6-flare` with `markup` | about $0.02 to $0.05 (estimate) |
| Draft clip (480p) | `x-ai/grok-imagine-video-1.5-lite` | $0.09 for 4 s (measured, 25 s) |
| Standard clip (720p) | `x-ai/grok-imagine-video-1.5-lite` | $0.13 for 4 s (measured, 26 s) |
| Best (9:16, 16:9, up to 8 s) | `google/veo-3.1-fast` | about $0.10/s (listed) |
| Best (other shapes, 10 s) | `bytedance/seedance-2.0` | about $0.16/s (listed) |
| Real-face photo on a Seedance shape | `x-ai/grok-imagine-video-1.5` (same price to the user) | about $0.14/s (listed) |
| Text-to-video ("Skip previews") | `bytedance/seedance-2.0-mini` | $0.142 for 4 s 480p (research run) |

OpenAI-direct is not used: the proxy's `api.openai.com` key is an OpenRouter key here, and OpenAI image models are reachable through OpenRouter.

## The ledger (money)

Balances are never stored. [`src/billing/ledger-core.ts`](src/billing/ledger-core.ts) holds the model as pure functions; [`ledger.ts`](src/billing/ledger.ts) is the database-backed service.

- Integers only: `seconds` (seconds of Standard video) and `previews` (count). Draft costs half (rounded up), Best three per second.
- Every inflow (free daily grant, welcome previews, monthly plan grant, pack, refund, merge) opens a **lot** with a bucket (`free`, `plan`, `purchased`) and an expiry. A charge is one negative entry per lot it drew from, carrying that lot's expiry. Balance = the sum of entries whose expiry is null or in the future.
- **Spend order**: free today, then plan, then purchased; soonest expiry first within a bucket.
- **Free daily grant** (4 s, 8 previews): written lazily on the first request of the user's local day, expiring at their next local midnight; one per phone per day across accounts (`free_claims`). First-day bonus: 4 welcome previews, once per phone.
- **Plan grant**: 150 s / 400 previews (Plus) or 400 / 1,000 (Pro) per month of the subscription; yearly Plus gets one grant each month. Idempotent by `plan:<user>:<anchor>:<month>`; resets at renewal.
- **Purchased**: packs never expire; idempotent by store transaction id.
- **Refunds** never edit a charge: they open new lots in the buckets the charge came from, in reverse spend order, never more than was charged, idempotent per key. Refunded free or plan seconds stay usable for at least 24 hours (`REFUND_MIN_VALIDITY_HOURS`), so a render charged at 23:58 still gives its seconds back.
- **Expiry**: a sweep writes an `expire` entry for whatever a lot had left, so the sum of every entry ever written equals the live balance (checked by a randomized test).
- **Miss refunds** ([`miss.ts`](src/billing/miss.ts)): only for a ready clip, within 24 h, before Save, Share or download; Free 1 per rolling week, Plus 5 and Pro 15 per plan period; over half of a week's renders refunded drops the cap to 1 for 30 days with the reason shown.
- **Failures** refund automatically: failed, cancelled or expired jobs, the 10-minute timeout, download errors, broken output or output shorter than half the length. One free retry per failure.

All money moves run inside `store.tx`, so the balance check and the write are atomic.

## API

All `/v1` routes take `Authorization: Bearer <token>` from `/v1/auth/*`, except the webhooks and the signed upload PUT. JSON in and out. Errors are `{ "error": { "code", "message", "shortBy?", "holdUntil?" } }`; `message` is written to be shown as is.

| Route | What it does | Flows |
|---|---|---|
| `POST /v1/auth/anonymous` | `{ deviceId, tz, deviceCheckToken? }` → token. One anonymous account per phone; a signed-in account is never handed out by device id | ACT-01 |
| `POST /v1/auth/apple`, `/google` | ID token verified against Apple's / Google's JWKS (signature, `iss`, `aud`, `exp`); merges the anonymous account | ACT-05 |
| `POST /v1/auth/email/start`, `/verify` | 6-digit code, 10 min, 5 tries; logged to the console in development (`devCode` echoed unless production) | ACT-05 |
| `GET /v1/me`, `PATCH /v1/me` | Plan, balance by bucket, limits, the plan catalog, consents, hold, prefs | PAY-01, PAY-04, ACC-01 |
| `POST /v1/uploads`, `PUT /v1/uploads/:id/data`, `POST /v1/uploads/:id/complete` | Presigned-style upload; re-encoded to JPEG ≤ 2048 px (drops EXIF and GPS) | CRE-04 |
| `POST /v1/quote` | Exact cost, which buckets pay, shortfall, plan lock | CRE-06 |
| `POST /v1/preflight` | Rules in code + model classification; allow, reroute (real face away from Seedance, same price) or decline with reasons and suggestions; the exact prompt sent | PRV-04, SAFE-02 |
| `POST /v1/previews` | Server-sent events: `plan`, `tile` ×4, `tile_failed`, `done`, `error`. Charged up front, failed tiles refunded | PRV-01 |
| `POST /v1/previews/:id/reroll`, `/more` | One tile, or three new takes around the chosen one; every version kept | PRV-02 |
| `GET /v1/ideas/:id` | An idea's slots, history, takes and finals | LIB-01, LIB-02 |
| `POST /v1/renders` | Charges exactly the quote; 402 with `shortBy`, 403 `locked`, 409 `quote_expired`/`quote_mismatch`, 422 `declined` | GEN-01, CRE-06 |
| `GET /v1/renders/:id` | Status, stage, progress, ETA, URLs, charged buckets, refund, miss eligibility, retry | GEN-01, RES-01 |
| `POST /v1/renders/:id/keep`, `/miss`, `/retry`, `/cancel`, `/feedback` | Keep closes the miss window; miss refunds; free retry; cancel while queued; thumbs | RES-02, RES-03, GEN-03, RES-04 |
| `POST /v1/images`, `POST /v1/edits`, `POST /v1/prompt/help` | HD still or poster (marked export on Free); brush edit with a PNG mask; three rewrites | RES-05, EDT-01, CRE-05 |
| `GET/PATCH/DELETE /v1/library…`, `POST /v1/library/:id/restore` | Grid with filters and search, details with cost and refund, favorite, Recently deleted (30 days), delete all | LIB-01 to LIB-04 |
| `GET /v1/ledger` | One row per event; split charges carry `parts` | PAY-01 |
| `POST /v1/webhooks/revenuecat` | `Authorization` header must equal `REVENUECAT_WEBHOOK_AUTH`; idempotent by event id and transaction id | PAY-02, PAY-03 |
| `POST /v1/webhooks/openrouter` | `X-OpenRouter-Signature` HMAC (5-minute window); kicks the render | GEN-01 |
| `POST /v1/dev/sandbox-purchase` | Debug only (off in production): simulates a store event through the same RevenueCat handler | ACT-04 |
| `GET /v1/inspiration`, `GET /v1/templates` | Curated examples and templates from our own outputs | INS-01, INS-02 |
| `POST /v1/consents`, `/reports`, `/devices`, `/support`; `GET /v1/account/export`; `POST /v1/account/delete` | Photo rules, reports (minor/sexual hides the item), push tokens, contact, data export, deletion | SAFE-01, RES-04, ACT-06, ACC-01, ACC-02 |
| `GET /media/:assetId?e&s` | Signed, expiring media URLs with Range support | |

RevenueCat events handled: `INITIAL_PURCHASE`, `RENEWAL`, `UNCANCELLATION`, `SUBSCRIPTION_EXTENDED`, `NON_RENEWING_PURCHASE`, `PRODUCT_CHANGE` (upgrades at once, downgrades at renewal), `CANCELLATION` (store refunds end the plan or take back what is left of a pack), `EXPIRATION`, `BILLING_ISSUE`, `TRANSFER`. Products: `com.holyapps.studio.plus.monthly`, `.plus.annual`, `.pro.monthly`, `.seconds.40/120/300`; entitlements `plus`, `pro`.

## Storage, and how Postgres and S3 slot in

The server only talks to the `Store` interface ([`src/store/types.ts`](src/store/types.ts)) and the `MediaStore` / `MediaUrls` pair ([`src/media/storage.ts`](src/media/storage.ts)).

- `SqliteStore` implements `Store` on `node:sqlite` with versioned migrations. node:sqlite has one synchronous connection, so every call goes through one async lock and a transaction holds it from `BEGIN IMMEDIATE` to `COMMIT`.
- **Postgres**: implement the same async interface with a pool (`pg`), one client per `tx` (BEGIN/COMMIT), the same tables (the column list is in `sqlite.ts`), unique indexes on `ledger.idem_key`, `users.apple_sub/google_sub/email`, `renders.retry_of`, `miss_claims.render_id`, and `SELECT … FOR UPDATE` on the user row at the start of a money transaction instead of the process lock. Then swap it in `deps.ts`. Run the render worker as a separate process with a Postgres-backed queue (`pg-boss`); every worker step already reads state first, so it resumes after a crash.
- **S3 / Railway bucket**: implement `MediaStore` with PutObject/GetObject (and `localPath` downloading to a temp file for ffmpeg), and make `MediaUrls` return presigned GET and PUT URLs; the app already uploads with a plain PUT to whatever URL it is given.

## Deploying on Railway (Docker)

The [`Dockerfile`](Dockerfile) builds on `node:22-slim` with ffmpeg and tini, runs as `node`, listens on `$PORT`, and keeps the database and media in `/data`.

1. Create a service from this repository with **Root Directory** `apps/studio/server`.
2. Attach a volume at `/data` (SQLite and media live there until the Postgres and S3 adapters exist). Keep **one replica**.
3. Set `NODE_ENV=production`, `AUTH_SECRET`, `PUBLIC_BASE_URL`, `REVENUECAT_WEBHOOK_AUTH`, `APPLE_AUDIENCES`, `GOOGLE_CLIENT_IDS`, and for real generation `GEN_PROVIDER=openrouter`, `OPENROUTER_API_KEY`, `OPENROUTER_DAILY_USD_CAP`, `OPENROUTER_WEBHOOK_SECRET`, `CALLBACK_BASE_URL`.
4. Health check path `/health`. Point the app's `EXPO_PUBLIC_API_URL` at the public domain.

## Testing

`npm test` (78 tests): the ledger (every balance rule, a randomized books-balance property test, time zones and DST), RevenueCat events and webhook auth, the OpenRouter request formats for both routes (fake fetch), the spend cap, safety rules and routing, miss policy, Apple/Google token verification with crafted RS256 tokens and a fake JWKS, email codes, the account merge, and every route (happy path, validation, gating) through the full app with the mock provider.

Live check run for this build (2026-11-28, $0.28 total by `usage.cost`): one preview set (4 × FLUX.3 Klein), one Seedream 5.0 Flash poster, one Draft and one Standard 4 s clip on Grok Imagine Video 1.5 Lite, plus GPT-6 Luna planner, preflight and prompt-help calls. Outputs are in `assets/samples/live`.

## Layout

```
src/
  contract.ts      API contract (copied verbatim from the app)
  app.ts, deps.ts, index.ts, config.ts, schemas.ts, errors.ts, log.ts
  billing/         catalog (plans, prices), ledger-core (pure), ledger, miss policy, RevenueCat
  store/           Store interface and the SQLite implementation
  media/           disk storage, signed URLs, ffmpeg (posters, watermarks, references)
  gen/             provider interface, mock, OpenRouter, spend guard, routes, prompts, LLM client
  safety/          rules in code (minors, sexual, violence, public figures, brands)
  auth/            session tokens, JWKS verification
  services/        users and merge, quotes and preflight, previews, renders and worker, images, library
  catalog/         curated ideas and templates
  push/            Expo push
assets/            mark.png (Free corner mark), samples/ (real outputs for the mock and Ideas)
scripts/smoke.ts   end-to-end check against a running server
test/              vitest
```
