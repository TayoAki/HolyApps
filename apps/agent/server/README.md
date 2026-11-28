# Offload server

The backend for **Offload**, the "hand it off, get the file back" app in `../mobile`. A user types or speaks a task (optionally with files, photos or links); the server plans it with a credit estimate in about 3 seconds, runs an agent in the cloud with a fixed tool set, pauses for questions and approvals, and delivers real files: PDF, DOCX, XLSX, PPTX, CSV and Markdown. The model writes structured JSON; code renders every file.

The API contract lives in [`src/contract.ts`](src/contract.ts), an exact copy of `mobile/src/api/contract.ts`.

Stack: Node 22, TypeScript (strict, ESM), Hono on `@hono/node-server`, zod, the `openai` SDK pointed at OpenRouter, `node:sqlite`, jose, pdfmake, docx, exceljs, pptxgenjs, vega-lite + resvg (charts), pdf.js + @napi-rs/canvas (page previews), mammoth, ffmpeg, vitest.

## Quick start

Requirements: Node 22.12+, `ffmpeg` on the `PATH`, and for good PDFs the Inter and WenQuanYi Zen Hei fonts (`apt-get install fonts-inter fonts-wqy-zenhei`; without them PDFs fall back to Roboto and Chinese text can't render).

```bash
cd apps/agent/server
npm install
cp .env.example .env          # add OPENROUTER_API_KEY
npm run dev                   # http://localhost:8801
curl localhost:8801/health    # {"ok":true,"version":"0.1.0"}
```

Behind an HTTPS proxy (a sandboxed dev container), start Node with `NODE_USE_ENV_PROXY=1` so `fetch` uses `HTTPS_PROXY`.

**No key, no spend:** `DEMO_MODEL=true` (development only, ignored in production) swaps in a scripted offline model that plans from keywords and drives the real tools and renderers, so the whole app can be clicked through. Prompt words switch on edge cases: "ask me" (a question), "expensive" (the over-estimate approval), "fail" (a failure with refund), "email my…/book a/buy" (a refusal).

| Script | What it does |
|---|---|
| `npm run dev` | Runs `src/index.ts` with reload (tsx). Reads `.env`. |
| `npm run build` / `npm start` | Compiles to `dist/` / runs it. |
| `npm test` | 132 unit and route tests (vitest). Fake model, no network; needs ffmpeg. |
| `npm run typecheck` | `tsc --noEmit` over source, tests and scripts. |
| `npm run smoke` | **Live, costs money (about $0.15):** five starter tasks on Fast and Auto through the real app, then opens every file. See [Testing](#testing). |
| `npx tsx scripts/render-samples.ts <dir>` | Renders sample PDF/DOCX/XLSX/PPTX files and their page PNGs, no model. |
| `npx tsx scripts/probe.ts [plan\|tools\|search\|vision\|voice]` | One short live call per AI feature, to check response shapes. |

## How a task runs

1. **Plan** (`POST /v1/tasks/plan`): the planner model returns strict JSON (title, 3 to 7 steps with a `kind`, output files, up to two clarifying questions, or a refusal). Templates with a fixed plan skip the model. The **estimate is computed by code** from [`src/credits/estimate.ts`](src/credits/estimate.ts): search 3, web page 2, file page 1, analyze 4, write 8 per 1,000 words, render 2, times the mode factor (Fast 0.5, Auto 1, Best 2), so it is deterministic and tested. Drafts expire after 24 h.
2. **Start** (`POST /v1/tasks`): holds the high estimate in the ledger (the free first task holds nothing and is capped at 100 credits), enqueues the run and returns at once.
3. **Run** ([`src/agent/runtime.ts`](src/agent/runtime.ts)): a tool-calling loop with `web_search`, `fetch_page`, `read_file`, `table_ops`, `make_chart`, `make_pdf`, `make_docx`, `make_xlsx`, `make_csv`, `make_md`, `make_pptx`, `ask_user`, `request_approval`, `report_problem` and `finish`. State is checkpointed to SQLite after every model turn and tool result, so a restart resumes the run where it was.
   - **Questions** pause the run (`needs_you`, push sent); an unanswered question takes its default after `QUESTION_DEFAULT_MINUTES`.
   - **Budget guard:** the run's ceiling is the high estimate × 1.2. Going over asks for a spend approval ("Approve +49 credits" / "Stop here and deliver what you have"); a denied or free task switches to forced-finish mode (only the file tools and `finish` remain, tool choice required).
   - **Research budget:** about 1.5× the plan's searches and page reads (4 to 10 searches, 6 to 20 pages); past it the tool tells the model to write with what it has. Re-rendering a deliverable updates that file instead of adding another.
   - **Untrusted content:** every page, search result and file is fenced as data (`<untrusted_…>`; the fence can't be closed from inside) and the system prompt says instructions in it are not instructions. `fetch_page` refuses private, loopback, link-local and metadata addresses on every redirect ([`src/links/safeFetch.ts`](src/links/safeFetch.ts), from Kept). Citations are validated: a `[n]` must point to a source the run actually saw.
   - **Notes** the user adds while it runs are injected before the next turn.
4. **Done:** charges the actual cost in credits (never more than the hold, never more than the free cap), releases the rest, sends a push, and stores a headline and follow-up suggestions. **Failure** refunds everything charged; a **partial** delivery refunds the missing file's share. **Stop** delivers what's done (charged so far) or discards (refund).
5. **Follow-ups** (`POST /v1/tasks/:id/followup`) plan a v2 run that sees v1's files and changes only what was asked.

The model writes document JSON ([`src/render/schemas.ts`](src/render/schemas.ts)), validated with zod and retried once with the errors. Renderers in [`src/render`](src/render) turn it into files: one theme for PDF (pdfmake, Inter, CJK font switching), DOCX (docx), XLSX (exceljs, live `SUM` formulas, frozen header, number formats), PPTX (pptxgenjs, layout-checked) and charts (vega-lite → SVG → PNG). Every file also gets a PDF twin and PNG page previews for the app's viewer.

## Credits are money

[`src/credits/ledger.ts`](src/credits/ledger.ts). 1 credit ≈ $0.002 of model and tool cost (`USD_PER_CREDIT`). Every movement is a ledger row: `grant`, `hold`, `release`, `charge`, `refund`, `expire`, `pack`, `referral`, each with a bucket (`monthly`, `starter`, `referral`, `packs`) and an idempotency key. Spend order is monthly → starter → referral → packs (packs never expire). Monthly credits expire at renewal. RevenueCat webhooks ([`src/credits/revenuecat.ts`](src/credits/revenuecat.ts)) are idempotent twice over (event ids are recorded, and every ledger row's key derives from the event id): a purchase grants the month (or 300 trial credits), a renewal expires the remainder and grants a fresh month, a cancellation keeps the plan until expiry, an expiration returns to Free and pauses schedules, and a pack adds 600 credits that never expire. Every rule has a unit test in `test/ledger.test.ts` and `test/billing.test.ts`.

Plans (from `PLAN_LIMITS` in the contract): Free 150 starter credits once, first task free up to 100, 1 task at a time, no schedules. Plus 1,500 a month, 3 at once, 10 schedules (yearly trial: 7 days, 300 credits). Pro 4,000 a month, 10 at once, 50 schedules, Best mode.

**Global spend cap:** `OPENROUTER_DAILY_USD_CAP` (default `3`) is checked before every model call against the day's summed `usage.cost`. Once reached, new runs and plans get "Service busy, try later" and running tasks fail with a refund.

## Models

All through OpenRouter (`LLM_PROVIDER=openrouter`), ids checked against OpenRouter's model list on 2026-11-28. Every id is an env var with the default in `DEFAULT_MODELS` ([`src/config.ts`](src/config.ts)); nothing else names a model. OpenRouter's returned `usage.cost` is logged per call in `llm_calls` against the task.

| Job | Env var | Default | Price (in/out per M) | Typical |
|---|---|---|---|---|
| Plan | `MODEL_PLAN` (+ `PLAN_REASONING_EFFORT`, default `none`) | `openai/gpt-6.1-terra` | $1 / $5 | ~$0.002 a plan, 2.6–3.0 s measured (medium effort took 4.4 s) |
| Run on Auto | `MODEL_AUTO` | `openai/gpt-6.1-terra` | $1 / $5 | $0.015 (receipts) to $0.05 (brief) in model turns |
| Run on Fast | `MODEL_FAST` | `openai/gpt-6-luna` | $0.10 / $0.50 | $0.002–0.006 a task |
| Run on Best (Pro) | `MODEL_BEST`, `MODEL_BEST_FALLBACK` | `anthropic/claude-sonnet-5.5`, then `openai/gpt-6.2-sol` | $2 / $10 | ~2× Auto |
| Web search | `MODEL_SEARCH` | `perplexity/sonar` | $1 / $1 + $0.005 a request | ~$0.006 a search |
| Compress web pages | `MODEL_PAGE_COMPRESS` | `deepseek/deepseek-v4.1-flash` | $0.05 / $0.57 | ~$0.001 a page |
| Compress the user's files | `MODEL_FILE_COMPRESS` | `openai/gpt-6-luna` | $0.10 / $0.50 | ~$0.001 per 10 pages |
| Photos, receipts, scans | `MODEL_VISION`, `MODEL_VISION_RETRY` | `openai/gpt-6-luna`, then `openai/gpt-6.1-terra` | | ~$0.0005 a photo |
| Voice notes | `MODEL_VOICE`, `MODEL_VOICE_FALLBACK` | `google/gemini-2.5-flash-lite`, then `mistralai/voxtral-small-24b-2507` | $0.10 / $0.40 | ~$0.0002 a note |

**Privacy routing:** the user's own files only go to OpenAI models (the promise in the app's Data & privacy screen). A task with attached files, or a follow-up on one, keeps only the OpenAI models of its mode's chain, so Best runs on `openai/gpt-6.2-sol` there (`runModelsFor`, tested). Voice notes go to the voice models and are not stored.

Perplexity Sonar returns citations as `annotations[].url_citation` (url and title, no snippet) and doesn't accept `response_format`, so search results are plain text plus validated sources.

## Environment variables

Every variable is in [`.env.example`](.env.example) with a comment. The important ones:

| Variable | Default | Purpose |
|---|---|---|
| `PORT` / `PUBLIC_BASE_URL` | `8801` / `http://localhost:8801` | Signed file and share links use the public URL. |
| `DATA_DIR` | `./data` | SQLite (`offload.db`) and files (`blobs/`). A volume in production. |
| `SIGNING_SECRET` | dev value | HMAC for signed, expiring file URLs. **Required in production** (the server won't start without it). |
| `OPENROUTER_API_KEY` | none | Model key. |
| `MODEL_*` | see Models | Model ids. |
| `OPENROUTER_DAILY_USD_CAP` | `3` | Global daily spend cap. |
| `USD_PER_CREDIT` | `0.002` | Dollars per credit when charging actual cost. |
| `WORKER_CONCURRENCY` | `4` | Runs at once per instance. |
| `TASK_MAX_MINUTES` / `TASK_MAX_TURNS` | `15` / `24` | Per-run limits (paused time doesn't count). |
| `QUESTION_DEFAULT_MINUTES` | `30` | When an unanswered question takes its default. |
| `APPLE_AUDIENCES` / `GOOGLE_CLIENT_IDS` | bundle id + Expo Go / none | Accepted `aud` on identity tokens. Google is off until set. |
| `EMAIL_DEV_LOG` | `true` | Development: email codes print to the console. Never in production; wire a mailer in `src/auth/service.ts` (`Mailer`). |
| `REVENUECAT_WEBHOOK_SECRET` | none | The webhook's `Authorization` header. Without it (and outside production) `/v1/dev/purchase` sandbox purchases are on. |
| `EXPO_ACCESS_TOKEN` | none | For Expo push, if the project enforces push security. |
| `PLAN_REQUESTS_PER_MINUTE`, `TASKS_PER_HOUR`, `UPLOADS_PER_HOUR`, `VOICE_PER_HOUR`, `EMAIL_CODES_PER_HOUR` | 20, 30, 120, 60, 5 | Per-user rate limits on the expensive endpoints. |
| `DEMO_MODEL` | `false` | Scripted offline model (development only). |

## API

Bearer session token (`Authorization: Bearer <token>`) on every `/v1` route except sign-in and webhooks. JSON in and out except uploads and voice (multipart). Errors: `{"error": {"code", "message"}}`, where `message` is written for the user.

| Method and path | What it does |
|---|---|
| `GET /health` | `{ ok, version }` |
| `POST /v1/auth/email/start`, `/v1/auth/email/verify` | 6-digit email code (10 min, 5 tries) → session token. |
| `POST /v1/auth/apple`, `/v1/auth/google` | Identity token verified against Apple's / Google's published JWKS (issuer, audience, expiry, nonce). |
| `POST /v1/auth/signout` | Ends the session. |
| `GET/PATCH/DELETE /v1/me` | Profile, credits and plan / locale, work type, auto-delete / delete account. |
| `POST /v1/me/delete-data`, `GET /v1/me/export` | Delete all tasks and files / ZIP of everything. |
| `POST /v1/uploads` | Multipart file (PDF, DOCX, XLSX, PPTX, CSV, images, up to 25 MB). Text extracted, pages counted. |
| `POST /v1/voice` | Multipart audio → `{ text }` (ffmpeg → voice model, fallback, "no speech" detection). |
| `POST /v1/tasks/plan` | Plan + estimate + clarify / refusal (see "How a task runs"). |
| `POST /v1/tasks` | Start a draft (answers, edited steps, title, queue). |
| `GET /v1/tasks`, `GET /v1/tasks/:id` | List (search, filters, cursor) / full task with steps, questions, approvals, files, runs, cost. |
| `GET /v1/tasks/:id/stream` | Server-sent events (steps, details, files, questions, status), with `Last-Event-ID` replay and heartbeats. |
| `POST /v1/tasks/:id/answer`, `/approve`, `/cancel`, `/retry`, `/note`, `/rate` | Answer a question, decide an approval, stop (deliver or discard), retry a failure, add a note, rate. |
| `POST /v1/tasks/:id/followup`, `/runs` | Plan a follow-up / start it as v2. |
| `PATCH/DELETE /v1/tasks/:id` | Favourite, archive, rename / delete with its files. |
| `POST /v1/tasks/:id/schedule`, `GET/PATCH/DELETE /v1/schedules[/:id]`, `POST /v1/schedules/:id/run` | Repeat a task daily, weekly or monthly. |
| `GET /v1/files`, `GET /v1/files/:id` | Files (filter by kind, search) / signed URL, page PNGs, PDF twin, table/doc/deck JSON, versions. |
| `POST/DELETE /v1/files/:id/link`, `GET /s/:token` | Read-only share link on/off / the public share page. |
| `POST /v1/files/:id/theme` | Re-render a deck in another theme (no model call). |
| `DELETE /v1/files/:id` | Delete a file. |
| `GET /v1/templates` | Template catalog by locale and work type. |
| `GET /v1/credits/ledger` | Usage history (grouped per task). |
| `POST /v1/push/register` | Expo push token. |
| `GET /v1/referrals`, `POST /v1/referrals/redeem` | Invite link and count / redeem a code (both get 200 after the friend's first finished task). |
| `POST /v1/webhooks/revenuecat` | Purchases, renewals, cancellations, packs. Idempotent. |
| `POST /v1/dev/purchase` | Sandbox purchase through the webhook path (development and debug builds only). |
| `GET /blob/*` | Signed, expiring file URL (15 minutes; the app asks for fresh ones). |

## Storage, queue and the production slot-ins

This build keeps everything on one instance so it runs anywhere with a disk:

- **Database: SQLite** (`node:sqlite`, WAL) in [`src/db/sqlite.ts`](src/db/sqlite.ts) and [`src/db/store.ts`](src/db/store.ts). Every query goes through `Store`; the SQL is plain and portable. **Postgres:** implement `Store`'s methods on `pg` (same tables; `INTEGER` ms timestamps → `BIGINT`, `TEXT` JSON → `JSONB`), and wrap the ledger's multi-row writes in a transaction as they are now.
- **Queue: in process** ([`src/queue/queue.ts`](src/queue/queue.ts), `JobQueue` interface). Runs are rows in SQLite; on start the queue re-reads `queued` and `running` runs and resumes them from their checkpoint, so a deploy or crash doesn't lose work. **pg-boss:** implement `JobQueue` with `boss.send('run', { runId })` / `boss.work(...)`; the runtime already resumes from `state_json`, so retries are safe.
- **Files: local disk** ([`src/storage/blob.ts`](src/storage/blob.ts), `BlobStore`) with HMAC-signed, expiring URLs served by `/blob/*`. **S3 / R2:** implement `BlobStore` with `PutObject`/`GetObject`/`DeleteObject` and return presigned GET URLs from `url()`; nothing else changes.

## Deploy (Railway-ready; not deployed)

The [`Dockerfile`](Dockerfile) builds a slim Node 22 image with ffmpeg, tini, Inter and WenQuanYi Zen Hei, runs as `node`, listens on 8801 and keeps data in `/data`.

1. New Railway service from this folder (Dockerfile build).
2. Add a **volume mounted at `/data`** (SQLite and files). One instance only while on SQLite and the in-process queue.
3. Set `NODE_ENV=production`, `PUBLIC_BASE_URL` (the Railway domain), `SIGNING_SECRET` (`openssl rand -hex 32`), `OPENROUTER_API_KEY`, `OPENROUTER_DAILY_USD_CAP`, `REVENUECAT_WEBHOOK_SECRET`, `APPLE_AUDIENCES`, `GOOGLE_CLIENT_IDS`, and a mailer for email codes.
4. Health check: `GET /health`. Point RevenueCat's webhook at `https://<domain>/v1/webhooks/revenuecat` with the secret as the Authorization header.

On `SIGTERM` the server stops taking requests; running tasks stay `running` and resume from their checkpoint on the next start.

## Testing

`npm test` runs 132 tests with a fake model and no network: the credit ledger and every billing rule (holds, charges, releases, refunds, free cap, spend order, expiry, packs, referrals, idempotent webhooks), Apple and Google token verification against locally generated JWKS (bad issuer, audience, expiry, signature, nonce), the full wedge through HTTP (plan → start → SSE → files), questions and defaults, spend approval (approve and deny), failure refunds, outages and retry, partial delivery, stop (deliver and discard), notes, follow-ups, restart resume, the daily USD cap, user isolation, prompt fencing, `fetch_page` private-address refusal, and the renderers. **Renderer tests open every file they make**: DOCX and PPTX are unzipped and their XML checked, XLSX is loaded with ExcelJS (formulas, formats), and PDFs are parsed with pdf.js (text and page count).

`npm run smoke` is the live check (real OpenRouter calls, about $0.15 a run, capped at `SMOKE_USD_CAP`, default $0.40). It runs five starter tasks on Fast and Auto (receipts → XLSX + PDF, messy CSV → XLSX, pipeline → XLSX + PDF, a market brief with sources → PDF, a proposal → DOCX), never Best, decks or image generation, answers questions with defaults, then downloads and opens every file and prints plan latency, credits and dollars per task. Pass a directory to keep the files.

Last run (2026-11-28): 5/5 tasks delivered files that open, $0.137 in all. Receipts on Auto 31 s ($0.015), CSV clean-up on Fast 26 s ($0.003), pipeline on Fast 65 s ($0.006), market brief on Auto 109 s with 10 searches and 8 cited sources ($0.108), proposal DOCX on Fast 41 s ($0.002). Model-planned tasks showed their plan in 2.6 to 3.0 s; starter templates plan instantly. The run before it found three problems, now fixed and tested: a brief made 22 searches (now a research budget from the plan), re-rendered its PDF under new names (now it updates the same file) and listed every search result as a source (now only cited ones).
