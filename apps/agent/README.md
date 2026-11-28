# Offload

**Hand it off. Get the file back.** Offload is a phone-first work agent for people outside China who can't use Tencent's WorkBuddy: you type or speak a task (and attach photos, files or links), see the plan and its credit cost in about 3 seconds, tap Start, lock your phone, and get a real, good-looking PDF, Word, Excel or PowerPoint file back with a push notification.

**The wedge in one line:** "Turn these 3 receipt photos into an expense sheet" → a priced plan → live steps with the phone locked → a correct `Expenses.xlsx` (live `SUM` formulas) and a one-page `Summary.pdf` you can open, check and share, with the first task free.

Working name "Offload", slug `agent`, bundle id and Android package `com.holyapps.agent`. The research behind every screen is in [`docs/research/`](docs/research/); flow ids such as `RUN-05` in code comments refer to [`flow-spec.md`](docs/research/flow-spec.md).

![Home for a new user: starter tasks, the first one free](docs/screenshots/01-home-starters.png)

## How it works

- **The model writes structured JSON, code renders the files.** The agent runs on the server with a fixed tool set (`web_search`, `fetch_page`, `read_file`, `table_ops`, `make_chart`, `make_pdf`, `make_docx`, `make_xlsx`, `make_csv`, `make_md`, `make_pptx`, `ask_user`, `request_approval`, `report_problem`, `finish`). Document, workbook and deck JSON is validated with zod (one retry with the errors) and rendered by pdfmake, docx, exceljs and pptxgenjs with one house theme; charts are vega-lite. Every file gets a PDF twin and page PNGs for the in-app viewer. Renderer tests open every generated file.
- **Credits are money.** The plan's estimate comes from a deterministic table (not the model). Start holds the high estimate, done charges the actual OpenRouter cost in credits and releases the rest, failures refund, every movement is a ledger row with an idempotency key, and going over the estimate asks first. See [`server/README.md`](server/README.md#credits-are-money).
- **It keeps running when you leave.** Runs are checkpointed to SQLite after every step and resume after a server restart; questions and approvals pause the run and send a push; the app follows along over server-sent events and shows a "Running" bar on every tab.

Server details (endpoints, models and cost per call, the agent loop, storage and deploy): [`server/README.md`](server/README.md).

## Screenshots

From the web build at 390×844 (the done, sheet and report screens are from real model runs):

| File | Flow |
|---|---|
| [`01-home-starters.png`](docs/screenshots/01-home-starters.png) | ACT-06 / ASK-01: Home for a new user, starters marked Free |
| [`02-plan-and-price.png`](docs/screenshots/02-plan-and-price.png) | RUN-01: the plan sheet with steps, files and "Free: your first task" |
| [`03-live-steps.png`](docs/screenshots/03-live-steps.png) | RUN-02: live steps with the current detail |
| [`04-result-card.png`](docs/screenshots/04-result-card.png) | OUT-01: result card with the sheet preview, headline and follow-ups |
| [`05-spreadsheet-viewer.png`](docs/screenshots/05-spreadsheet-viewer.png) | OUT-03: the spreadsheet viewer (frozen header and first column) |
| [`06-report-with-sources.png`](docs/screenshots/06-report-with-sources.png) | OUT-05: research report with sources |
| [`07-agent-question.png`](docs/screenshots/07-agent-question.png) | RUN-05: the agent asks a question mid-run |
| [`08-spend-approval.png`](docs/screenshots/08-spend-approval.png) | RUN-06: approve before going over the estimate |
| [`09-result-dark.png`](docs/screenshots/09-result-dark.png) | Dark mode result |
| [`10-usage-ledger.png`](docs/screenshots/10-usage-ledger.png) | ACC-02: balance by bucket and the usage history |

## Folder map

| Path | What's there |
|---|---|
| `mobile/` | Expo SDK 58 app (expo-router, TypeScript, zustand, expo-sqlite) |
| `mobile/app/` | `welcome`, `auth/*` (ACT-01, ACT-02), `onboarding/*` (ACT-03, ACT-04), `(tabs)/` Home (ASK-01, TASK-01), Files (TASK-02), Repeat (AUTO-02), Me (ACC-01); `plan` (RUN-01, RUN-09), `notify` (ACT-05), `task/[id]` (RUN-02 to RUN-09, OUT-01), `file/[id]` (OUT-02 to OUT-05), `share/[id]` (OUT-06), `templates` (ASK-05), `paywall` (ACT-07), `credits` (ACC-03), `usage` (ACC-02), `subscription` (ACC-04), `privacy`, `delete-account` (ACC-05), `language` (ACT-08), `invite` (GRO-01), `repeat/[taskId]`, `schedule/[id]` (AUTO-01, AUTO-02), `help`, `notifications` |
| `mobile/src/api/` | API client and `contract.ts` (identical to `server/src/contract.ts`) |
| `mobile/src/services/` | Live task stream (SSE), account, RevenueCat purchases with sandbox mode, push and notification categories, Apple/Google sign-in, pickers (camera, photos, files, scan), voice recording, share |
| `mobile/src/store/` | zustand stores: session, settings, tasks (cached in SQLite for offline), composer, templates |
| `mobile/src/i18n/` | Every string in English and 简体中文 |
| `mobile/src/components/`, `src/ui/`, `src/theme/` | Composer, Needs-you cards, task rows, sheets; the UI kit; light and dark palettes |
| `server/` | Node 22 + Hono API, agent runtime, renderers; see [`server/README.md`](server/README.md) |
| `docs/research/` | Wedge, flow spec, teardown, competitors, Mobbin references |
| `docs/screenshots/` | The screenshots above |

## Run it

Server (port 8801):

```bash
cd server
npm install
cp .env.example .env      # set OPENROUTER_API_KEY (or DEMO_MODEL=true to click through with no AI calls)
npm run dev
```

Mobile:

```bash
cd mobile
npm install
cp .env.example .env      # EXPO_PUBLIC_API_URL=http://localhost:8801
npx expo start            # Expo Go works for most of it; push, purchases, Apple/Google sign-in need a dev build
npx expo run:ios          # development build
```

Web preview (what the screenshots come from): `EXPO_PUBLIC_API_URL=http://localhost:8801 npx expo export --platform web`, then `node scripts/serve-web.mjs 8811 dist` (serves `dist/` with the cross-origin-isolation headers expo-sqlite's WebAssembly needs and an SPA fallback).

Sign-in in development: "Continue with email" prints the 6-digit code in the server console (`EMAIL_DEV_LOG`, never in production).

Checks: `npm run typecheck` and `npm test` in both folders. `npm run smoke` in `server/` is the live end-to-end check (real model calls, about $0.15).

## Configuration

Server variables are in [`server/.env.example`](server/.env.example) and explained in [`server/README.md`](server/README.md#environment-variables). The app's:

| Variable | Purpose |
|---|---|
| `EXPO_PUBLIC_API_URL` | The Offload API. On a physical phone use the computer's LAN address or a deployed URL. |
| `EXPO_PUBLIC_RC_IOS_KEY`, `EXPO_PUBLIC_RC_ANDROID_KEY` | RevenueCat public keys. Empty in a debug build means sandbox purchases: sample prices, and "buying" goes through the server's `/v1/dev/purchase` (the same ledger path as the webhook). Release builds never use the sandbox. |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME` | Google sign-in (native build). Unset, the Google button says it isn't set up yet. |

RevenueCat (from the spec): entitlements `plus` and `pro`; offerings `default`, `out_of_credits`, `credits`; products `com.holyapps.agent.plus.monthly|annual`, `com.holyapps.agent.pro.monthly|annual`, `com.holyapps.agent.credits.600`. Nothing was created in RevenueCat or the stores.

## Offline vs server

Everything that does work needs the server: planning, running, files, credits, sign-in. Offline, the app opens to the last synced Home list and task screens (cached in SQLite), shows "You're offline. Tasks keep running in the cloud", and refreshes when the connection is back; settings, language and theme are local. Tasks themselves never depend on the phone: they run in the cloud with the app closed.

## Flows built

All P0 flows, end to end against the server, driven in headless Chromium in light and dark:

- **Activation:** ACT-01 welcome, ACT-02 sign-in (email code, Apple and Google identity tokens verified on the server against Apple's and Google's published keys), ACT-03 what you need done, ACT-04 how it works (privacy line), ACT-05 notification priming (web shows a clear "push works in the app" state), ACT-06 free first task with starters and samples, ACT-07 paywall after the first file (Plus | Pro, yearly with 7-day trial, sandbox purchase).
- **Asking:** ASK-01 composer, ASK-02 camera, photos, files, document scan and links, ASK-03 speak the task (server transcription, "Didn't catch that" for silence).
- **Running:** RUN-01 plan, price and start (clarifying questions, refusals with rewrites, not-enough-credits, parallel limit with Queue), RUN-02 live steps with details and notes, RUN-03 keeps running with the phone locked (server-side runs, restart resume, push, in-app Running bar), RUN-04 done push (file name and headline) that opens the result, RUN-05 questions with options, Other, Skip and a 30-minute default (answerable from the notification's A/B/C buttons; approvals have Approve/Deny), RUN-06 spend and file approvals, RUN-07 stop and deliver / stop and discard, RUN-08 failure with refund, Retry and Retry with changes, RUN-09 ask for changes (v2 with "See v1").
- **Output:** OUT-01 result card, headline, rating, follow-ups; OUT-02 document and PDF viewer (reflowed report and true pages); OUT-03 spreadsheet viewer (frozen header and first column, cell sheet with the formula, copy as text); OUT-05 research report with numbered sources and a source sheet; OUT-06 share as XLSX, CSV or PDF, save to files, or a read-only web link.
- **Tasks and account:** TASK-01 Needs you, Running, Recent with filters, search, favourite and archive; ACC-01 Me and help; ACC-02 credits pill and usage ledger; ACC-03 out of credits (Fast suggestion, plans, 600-credit pack); ACC-04 subscription and restore; ACC-05 data and privacy (export, auto-delete, delete all, delete account).

P1, in spec order: ACT-08 English and 简体中文 (UI, templates and outputs), ASK-04 speed and quality (Best gated to Pro), ASK-05 templates by job, OUT-04 slide deck viewer with theme switching, TASK-02 Files library, AUTO-01 repeat this task, AUTO-02 scheduled list and run history, GRO-01 invite friends.

## Not built

- **ASK-06 Share into Offload** (P1): needs native iOS share and Android intent extensions, which can't be built or tested here.
- **RUN-03's Live Activity / Dynamic Island**: as the brief allowed, push plus the in-app Running bar ship first; a Live Activity needs a native widget target.
- **P2 flows** (ASK-07 email/desktop, RUN-10 activity replay, TASK-03 projects, ACC-06 memory, ACC-07 connectors, GRO-02 share as template).

## Known limits

- **Swipe actions** on Home rows (TASK-01) are a long-press menu (favourite, archive with Undo) instead of swipe gestures.
- **Email codes** are logged to the console in development; production needs a mail provider behind the `Mailer` interface. **Google sign-in** needs client ids and a native build; Apple needs a native build (both verified server-side with unit tests on crafted tokens).
- **Push, purchases, camera and document scan** only work in a native build; the web shows a clear fallback and the logic is unit-tested.
- **Single instance:** SQLite, the in-process queue and local-disk files (with signed, expiring URLs). The Postgres, pg-boss and S3 slot-ins are described in [`server/README.md`](server/README.md#storage-queue-and-the-production-slot-ins).
- **Model content:** numbers in prose are the model's words over tool results; totals inside files are computed by code (formulas, `table_ops`). A grouping now returns grand totals and the prompt forbids mental arithmetic after a live run wrote a wrong total in a summary.
- Times in "Every Mon at 08:30" are 24-hour while "Next: Nov 30 8:30 AM" follows the locale.
