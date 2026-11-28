# Flow spec: Offload, our WorkBuddy competitor

_Every flow to build for a phone-first AI work agent that competes with Tencent's WorkBuddy: what to build, in what order, how, and why._

Researched 2026-11-28. Sources: WorkBuddy's US and China App Store listings and six US screenshots, its international docs, Tencent press, eight competitor App Store listings, the last 30 days of reviews, Hacker News and news, and Mobbin pattern research (35 searches, iOS unless marked web).

**Mobbin collection:** [Offload flows (WorkBuddy rival)](https://mobbin.com/collections/d27e2fa2-14e9-4385-9fb6-a0d1af6066cc/mobile/screens?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) (private to the account and its teammates). 94 items: 82 screens and 12 flows, each with a comment naming the flow IDs it supports (for example `RUN-06`).

Companion files: [WorkBuddy teardown](teardown.md) · [Mobbin check](mobbin-check.md) · [Last 30 days](last-30-days.md) · [Competitors](competitors.md) · [Wedge](wedge.md) · [Mobbin reference notes](mobbin-references/)

## Summary

- **What WorkBuddy is.** Tencent's AI work agent: describe a task, it plans steps, calls tools and returns files (reports, tables, slides, images). It is desktop-first (macOS, Windows, web). The phone app starts and watches tasks on your computer or in a cloud sandbox, and since 2026-10-30 can control the Mac screen. Phone sign-in is WeChat, QQ or a mainland phone number, and in-app subscriptions are sold only in mainland China. US rating 3.3 from 45; the user's chart tool estimates #99 in the US, ~1M downloads and ~$100K last month.
- **The job.** "Get this piece of work done while I'm away from my desk, and hand me the file." The phone is where the task starts, where questions and approvals land, and where the file gets opened and sent.
- **Table stakes.** A plan before the run, live steps, camera/photos/files/voice input, finished PDF, DOCX, XLSX, PPTX and CSV files, research with sources, templates, scheduled tasks, credits, share and export, a task-done push.
- **Where reviews hurt.** Can't sign in outside China; remote control vanished; phone and desktop out of sync; stuck tasks with no progress; invisible or wasted credits; unusable free tiers.
- **How to win.** [The wedge](wedge.md): **hand off a task from your phone and get the finished file back with no computer switched on**, for people outside mainland China. Sign in with Apple, Google or an email code. Every task runs on our server, shows its price before it starts, keeps running with the phone locked, refunds credits when it fails, and ends in a file.
- **45 flows in 8 areas:** 30 to launch (P0), 9 for parity with WorkBuddy (P1), 6 to pull ahead (P2).
- **About the references.** WorkBuddy is not on Mobbin. Manus (iOS and web), Muse, Grok Bot, Cursor, ChatGPT (Codex on the phone), Perplexity (Computer) and Claude are, and they solve the same job. Apps from other domains are marked "structure only".

## Build brief

For the build agent. Everything below is our own product: learn from WorkBuddy and Manus, don't copy their names, art or copy.

### Identity

| | |
|---|---|
| Working name | **Offload** (internal; "Offload AI" exists on the App Store in Shopping, so rename before submission) |
| Slug / bundle id | `agent` / `com.holyapps.agent` |
| Platforms | iOS first (iPhone, iOS 17+ for interactive Live Activities), Android from the same Expo codebase |
| Languages | English and Simplified Chinese at launch (P1 flow ACT-08 adds the switch; strings go through i18n from day one) |
| Stack | Expo (React Native, expo-router), a Node 22 TypeScript API (Hono, zod, the `openai` SDK pointed at OpenRouter), Postgres, a job queue (`pg-boss` on the same Postgres), object storage (S3-compatible) for files, RevenueCat |

### Tab structure and app map

Four tabs. The composer sits at the top of Home so a task is one tap from launch. The task screen is a stack screen pushed from anywhere.

| Tab | What lives there | Flows |
|---|---|---|
| **Home** | Composer with starter chips and the credits pill; sections **Needs you** (questions and approvals), **Running**, **Recent** | ASK-01 to ASK-04, TASK-01, RUN-05, RUN-06 |
| **Files** | Every file the agent made or you attached, filtered by type | TASK-02, OUT-02 to OUT-06 |
| **Repeat** | Scheduled tasks and their run history | AUTO-01, AUTO-02 |
| **Me** | Plan and credits, usage ledger, invite, data and privacy, help | ACC-01 to ACC-07, GRO-01 |
| *Task screen (stack)* | Plan, live steps, questions, approvals, result cards, follow-up box | RUN-01 to RUN-10, OUT-01 |
| *Templates (sheet from Home)* | Starter tasks by job | ASK-05 |

### API endpoints

All JSON over HTTPS, `Authorization: Bearer <session token>`. Errors are `{ "error": { "code": string, "message": string } }`. Put the shared types in `mobile/src/api/contract.ts` and copy them exactly to `server/src/contract.ts`, as the HolyNote app does.

| Method, path | Request | Response |
|---|---|---|
| `POST /v1/auth/apple` | `{ identityToken, nonce, fullName? }` | `{ token, user: User, isNew }` |
| `POST /v1/auth/google` | `{ idToken }` | `{ token, user, isNew }` |
| `POST /v1/auth/email/start` | `{ email, locale }` | `{ sent: true, resendInSec: 30 }` |
| `POST /v1/auth/email/verify` | `{ email, code }` (6 digits) | `{ token, user, isNew }` |
| `GET /v1/me` | none | `{ user, plan: "free"\|"plus"\|"pro", credits: { balance, monthlyGrant, renewsAt, starterLeft }, limits: { parallelTasks, schedules }, locale }` |
| `PATCH /v1/me` | `{ workType?, locale?, timezone? }` | `{ user }` |
| `DELETE /v1/me` | `{ confirm: "DELETE" }` | `{ deleted: true }` (deletes tasks, files, schedules; RevenueCat customer stays for Apple) |
| `GET /v1/me/export` | none | `{ url }` (signed ZIP link, 24 h) |
| `POST /v1/uploads` | multipart `file` (≤ 25 MB, PDF, DOCX, XLSX, CSV, PPTX, TXT, MD, JPG, PNG, HEIC) | `{ fileId, name, mime, size, pages? }` |
| `POST /v1/voice` | multipart `audio` (m4a, ≤ 2 min) | `{ text }` |
| `POST /v1/tasks/plan` | `{ prompt, fileIds[], links[], mode: "auto"\|"fast"\|"best", templateId?, locale }` | `{ draftId, title, steps: [{ id, title, kind: "search"\|"read"\|"analyze"\|"write"\|"render"\|"ask" }], outputs: [{ kind: "pdf"\|"docx"\|"xlsx"\|"pptx"\|"md"\|"csv", name }], estimate: { creditsLow, creditsHigh, minutes }, free: boolean, clarify?: [{ id, question, options[] }] }` |
| `POST /v1/tasks` | `{ draftId, answers?: {id: string}, editedSteps?: string[] }` | `{ task: Task }` (status `queued`, credits held) |
| `GET /v1/tasks` | `?status=needs_you,running,done,failed&cursor=` | `{ items: TaskSummary[], nextCursor }` |
| `GET /v1/tasks/:id` | none | `{ task: Task }` with `steps[]`, `questions[]`, `approvals[]`, `outputs: FileRef[]`, `cost: { held, charged, refunded }`, `runs[]` |
| `GET /v1/tasks/:id/stream` | Server-Sent Events | events `step` `{stepId, status, detail}`, `log` `{stepId, text}`, `question`, `approval`, `output` `{file}`, `done` `{cost}`, `failed` `{reason, refunded}`, `heartbeat` every 10 s |
| `POST /v1/tasks/:id/answer` | `{ questionId, answer }` | `{ task }` |
| `POST /v1/tasks/:id/approve` | `{ approvalId, decision: "approve"\|"deny" }` | `{ task }` |
| `POST /v1/tasks/:id/cancel` | none | `{ task, refunded }` |
| `POST /v1/tasks/:id/followup` | `{ prompt, fileIds[] }` | `{ draftId, estimate }` (then `POST /v1/tasks/:id/runs` with `{ draftId }`) |
| `POST /v1/tasks/:id/rate` | `{ stars: 1..5, comment? }` | `{ ok }` |
| `POST /v1/tasks/:id/schedule` | `{ rule: { freq: "daily"\|"weekly"\|"monthly", byDay?: string[], time: "08:30", tz } }` | `{ schedule: Schedule }` |
| `GET /v1/files` | `?kind=&q=&cursor=` | `{ items: FileRef[], nextCursor }` |
| `GET /v1/files/:id` | none | `{ file: FileRef, url }` (signed GET, 15 min) |
| `POST /v1/files/:id/link` | none | `{ url }` (public read-only link, revocable) |
| `GET /v1/schedules`, `PATCH /v1/schedules/:id`, `DELETE /v1/schedules/:id` | `{ paused?, rule? }` | `{ schedule }` / `{ items }` |
| `GET /v1/templates` | `?workType=&locale=` | `{ items: [{ id, title, subtitle, category, prompt, inputs[], outputs[], sample?: { fileIds[] } }] }` |
| `GET /v1/credits/ledger` | `?cursor=` | `{ items: [{ at, delta, reason: "grant"\|"task"\|"refund"\|"pack"\|"referral", taskId?, title }] }` |
| `POST /v1/push/register` | `{ expoPushToken, liveActivityPushToken?, platform }` | `{ ok }` |
| `GET /v1/referrals`, `POST /v1/referrals/redeem` | `{ code }` | `{ code, link, invited, earned }` / `{ credited }` |
| `POST /v1/webhooks/revenuecat` | RevenueCat webhook (server to server, shared secret) | `200` |

Statuses: `draft → queued → running → needs_you → running → done | failed | canceled`. A task holds its high estimate when queued, charges actual usage on `done`, and releases the rest. A `failed` task refunds everything it charged.

### Agent runtime (server)

- **One worker loop per task** pulled from `pg-boss`. The loop is a tool-calling model with a fixed tool set; every tool call becomes a `step` row and an SSE event.
- **Tools (all server-side, no code execution in P0):** `web_search` (query → results with URLs), `fetch_page` (URL → cleaned text, 200 KB cap, robots.txt respected), `read_file` (PDF via `pdf-parse`, DOCX via `mammoth`, XLSX/CSV via `exceljs`, images via the vision model), `table_ops` (filter, sort, group, sum on rows the model passes in; deterministic JS), `ask_user` (creates a question, pauses the task), `request_approval` (creates an approval, pauses), and renderers `make_docx` (`docx`), `make_pdf` (`pdfmake` from the same document JSON), `make_xlsx` (`exceljs`, real formulas and number formats), `make_pptx` (`pptxgenjs` with 3 house templates), `make_chart` (Vega-Lite spec → SVG via `vega` → PNG via `@resvg/resvg-js`).
- **The model writes structure, the code writes files.** Renderers take a strict JSON schema (sections, paragraphs, tables, charts, citations) so files look the same every time and a bad model output fails validation instead of producing a broken file.
- **Budget guard.** Each task gets a credit ceiling (its high estimate × 1.2). The loop stops, renders what it has, and reports "stopped at the budget you approved" rather than overspending.
- **Untrusted content.** Page text and file text enter the model as data in a delimited block. Nothing a page says can trigger `request_approval` targets the user didn't name. In P0 the agent has no outbound actions (no email, no purchases), so approvals are about spending more credits, using a personal file, or overwriting a previous result.

### AI models and providers

**Every AI call goes through OpenRouter** (`https://openrouter.ai/api/v1`, OpenAI-compatible, so the `openai` SDK works with `baseURL` set). Direct OpenAI calls don't work in this environment: the key the proxy injects is an OpenRouter key. Model ids and prices below were read from OpenRouter's model list on 2026-11-28 (input / output per million tokens); re-check before building. "Per use" is our estimate for one typical call or step at those prices.

| Job | OpenRouter model id | Price | Per use (estimate) | Why |
|---|---|---|---|---|
| Plan a task (steps, outputs, estimate, clarifying questions) | `openai/gpt-6.1-terra` | $1 / $5 | ~$0.007 per plan (3K in, 0.8K out) | Good planning and strict JSON schema at a mid price; a plan must appear in about 3 s |
| Run steps in **Auto** mode (tool calls, analysis, writing the document JSON) | `openai/gpt-6.1-terra` | $1 / $5 | ~$0.045 to write a 5-page report (20K in, 5K out) | Same model keeps plan and run consistent |
| **Fast** mode, titles, classifying, short summaries | `openai/gpt-6-luna` | $0.10 / $0.50 | ~$0.002 per step (10K in, 2K out) | Cheapest OpenAI model with tools and JSON schema |
| **Best** mode (Pro plan) | `anthropic/claude-sonnet-5.5`, fallback `openai/gpt-6.2-sol` | $2 / $10 | ~$0.09 to write a 5-page report | Stronger long-form writing; the HolyNote server already uses this pair |
| Compress long **public web pages** before the main model reads them | `deepseek/deepseek-v4.1-flash` | $0.051 / $0.567 | ~$0.0006 per page (6K in, 0.5K out) | Very cheap with 1M context. Public pages only |
| Compress the **user's own files** | `openai/gpt-6-luna` | $0.10 / $0.50 | ~$0.001 per 10 pages of text | User files only go to OpenAI models, which the privacy copy in ACT-04 and ACC-05 promises |
| Web search with citations | `perplexity/sonar` | $1 / $1 plus $0.005 per search request | ~$0.0065 per search | Returns citable sources; half the $0.01 per-search fee OpenRouter charges for web search on the OpenAI models |
| Photos, receipts, screenshots | `openai/gpt-6-luna` (image input), retry on `openai/gpt-6.1-terra` when totals don't add up | $0.10 / $0.50 | ~$0.0005 per photo | Cheap vision; the retry catches misread amounts |
| Voice prompts (ASK-03) | `google/gemini-2.5-flash-lite` (audio input), fallback `mistralai/voxtral-small-24b-2507` | $0.10 / $0.40; audio $0.30 per M tokens | ~$0.001 per minute of speech | Cheapest audio-input model on the list. Send the clip as an `input_audio` part with "Transcribe exactly, no commentary" |
| Images inside decks (P2) | `openai/gpt-5-image-mini` | $2.50 / $2, image output $8 per M tokens | ~$0.01 to $0.02 per image (*estimate*) | Only when the user asks, behind a cost confirmation |

**Cost per task (estimated, at the prices above).** Research brief to PDF (plan, 6 searches, 8 pages read, a 5-page document): about $0.10. Receipts to spreadsheet (plan, 3 photos, sheet and summary): about $0.02. A 10-slide deck: about $0.10 to $0.15. We price **1 credit ≈ $0.002 of model and tool cost**, so those tasks are about 45, 10 and 60 credits. A free first task costs us $0.01 to $0.12.

**Build and test budget.** The shared OpenRouter key has about **$97 left for everything** (build, tests and the first users). At the prices above that is roughly 900 research tasks or 4,000 receipt tasks. So:

- Unit and route tests mock the model client and make no network calls (the HolyNote server works this way).
- The live smoke test runs 5 starter tasks on Fast and Auto (about $0.15 a run). Never run Best, decks or image generation in automated tests.
- The server enforces a global spend cap from an env var (`OPENROUTER_DAILY_USD_CAP`, default `3`) and refuses new runs with a clear "Service busy, try later" when it is reached, on top of the per-task credit ceiling.
- Log the `usage` and cost OpenRouter returns on every call against the task, so the estimate table can be calibrated.

### Monetization

Anchored to WorkBuddy's US IAP prices ($9.99 / $19.99 monthly, $99.99 / $199.99 yearly for Standard / Advanced), which no one outside mainland China can buy, and to Manus at $19+.

| Plan | Price | Credits | Limits |
|---|---|---|---|
| Free | $0 | **150 starter credits once**; the first task is free whatever it costs, up to 100 credits | 1 task at a time, Fast and Auto, no schedules |
| **Plus** | **$9.99/month** or **$79.99/year** (7-day free trial on yearly only, with 300 trial credits) | 1,500 a month | 3 tasks at a time, 10 schedules, Auto and Fast |
| **Pro** | **$19.99/month** or **$159.99/year** | 4,000 a month | 10 at a time, 50 schedules, Best mode |
| Credit pack | $4.99 (consumable) | 600, never expire | Any plan |

- **Paywall placement:** soft paywall after the first file is opened (ACT-07, dismissable), then hard at the point of need: starting a task the balance can't cover (ACC-03), choosing Best, adding a schedule on Free.
- **RevenueCat:** entitlements `plus` and `pro` (Pro also unlocks everything in Plus; check `pro || plus` through one hook). Offerings `default` (packages `plus_monthly`, `plus_annual`, `pro_monthly`, `pro_annual`), `out_of_credits` (same packages plus `credits_600`), `credits` (`credits_600` only). Product ids `com.holyapps.agent.plus.monthly`, `com.holyapps.agent.plus.annual`, `com.holyapps.agent.pro.monthly`, `com.holyapps.agent.pro.annual`, `com.holyapps.agent.credits.600`. Credits are granted only by the server from webhooks (`INITIAL_PURCHASE`, `RENEWAL`, `NON_RENEWING_PURCHASE`, `CANCELLATION`, `EXPIRATION`); the app never adds credits locally.
- **Storefronts:** all except mainland China (China needs generative-AI filings we won't have; *inferred*).

### Offline vs server

| Works offline | Needs the server |
|---|---|
| Task list and task screens as last synced (SQLite cache), opening files already downloaded, composer drafts, settings | Sign-in, planning, running, questions and approvals, file previews not yet cached, purchases, schedules |

Offline banner: "You're offline. Tasks keep running in the cloud; you'll see updates when you're back."

### Risky to build, and the fallback

| Risk | Fallback |
|---|---|
| Live Activity from Expo (needs a WidgetKit target and push-to-update tokens) | Use `expo-live-activity` or a small config plugin with `@bacons/apple-targets`. If it slips, ship push notifications plus an in-app "Running" bar; the wedge still works |
| SSE over mobile networks drops | Reconnect with `Last-Event-ID`; the task screen also polls `GET /v1/tasks/:id` every 5 s while open |
| File rendering quality (XLSX formulas, PPTX layout) | Three tested house templates per format; render a PNG preview of page 1 server-side and show it before Share |
| Long tasks and cost spikes | Per-task credit ceiling, 15-minute wall clock on Plus, partial results rendered on stop |
| Prompt injection from pages and files | No outbound actions in P0; tool output fenced as data; approvals only for spending and personal files |
| Sign in with Apple and account deletion rules (App Review 4.8, 5.1.1(v)) | Apple sign-in on the first screen, in-app delete in Me |
| Desktop files the user wants to use | Files app picker and share extension at launch; web upload link and email-in at P2 (ASK-07). No desktop app |

## The core loop: one task

In WorkBuddy the phone waits on a computer. In Offload the phone hands the task to the cloud and gets out of the way until there is a question, an approval or a file.

| Step | What happens | Flows |
|---|---|---|
| **Hand off** | Type, speak, snap or share the inputs. Pick a starter if the box feels blank | [ASK-01](#ask-01), [ASK-02](#ask-02), [ASK-03](#ask-03), [ASK-05](#ask-05), [ASK-06](#ask-06) |
| **Plan** | See the steps, the files you'll get, the time and the credit range. Edit or start | [RUN-01](#run-01) |
| **Run, locked** | Steps tick off on the task screen, the Live Activity and the Home "Running" section | [RUN-02](#run-02), [RUN-03](#run-03) |
| **Needs you** | A question or an approval arrives as a push and in the Needs you section | [RUN-05](#run-05), [RUN-06](#run-06) |
| **Done** | Push with the file name and one key fact. Result card with open, share, follow-up | [RUN-04](#run-04), [OUT-01](#out-01), [OUT-02](#out-02), [OUT-03](#out-03), [OUT-05](#out-05) |
| **Use** | Open the real file, send it, ask for a change | [OUT-06](#out-06), [RUN-09](#run-09) |
| **Repeat** | Turn a good task into a weekly one | [AUTO-01](#auto-01), [AUTO-02](#auto-02) |

## Which flows move which number

| Funnel step | Number to watch | Flows |
|---|---|---|
| Install → signed in | Sign-in success rate (target over 95% outside China) | [ACT-01](#act-01), [ACT-02](#act-02) |
| Signed in → first task started | First-task start rate | [ACT-03](#act-03), [ACT-06](#act-06), [ASK-01](#ask-01), [ASK-05](#ask-05) |
| First task → first file opened | **First-session delivery rate (wedge metric, target 60%)** | [RUN-01](#run-01) to [RUN-04](#run-04), [RUN-08](#run-08), [OUT-01](#out-01) to [OUT-03](#out-03) |
| Delivered → paid | Paywall view → purchase, trial → paid | [ACT-07](#act-07), [ACC-02](#acc-02), [ACC-03](#acc-03) |
| Week 2 and beyond | Tasks per weekly active user, D30 retention | [AUTO-01](#auto-01), [AUTO-02](#auto-02), [RUN-09](#run-09), [TASK-01](#task-01) |
| Trust | Failure rate, refunds per 100 tasks, rating | [RUN-06](#run-06), [RUN-08](#run-08), [ACC-05](#acc-05), [OUT-01](#out-01) |

## Build order

### Launch (P0, 30 flows)

Everything needed to charge money and deliver the wedge: sign-in that works anywhere, a short onboarding, the free first task, the composer, the full run (plan, steps, locked-phone progress, questions, approvals, stop, refunds, follow-ups), the main file viewers, the task list, credits and subscriptions.

[ACT-01](#act-01), [ACT-02](#act-02), [ACT-03](#act-03), [ACT-04](#act-04), [ACT-05](#act-05), [ACT-06](#act-06), [ACT-07](#act-07), [ASK-01](#ask-01), [ASK-02](#ask-02), [ASK-03](#ask-03), [RUN-01](#run-01), [RUN-02](#run-02), [RUN-03](#run-03), [RUN-04](#run-04), [RUN-05](#run-05), [RUN-06](#run-06), [RUN-07](#run-07), [RUN-08](#run-08), [RUN-09](#run-09), [OUT-01](#out-01), [OUT-02](#out-02), [OUT-03](#out-03), [OUT-05](#out-05), [OUT-06](#out-06), [TASK-01](#task-01), [ACC-01](#acc-01), [ACC-02](#acc-02), [ACC-03](#acc-03), [ACC-04](#acc-04), [ACC-05](#acc-05)

**Done when:** someone in the US with no WeChat installs the app, signs in with Apple, photographs three receipts, locks the phone, gets a push within three minutes, opens a correct spreadsheet, shares it, and can buy Plus for $9.99. A failed task refunds its credits without a support ticket.

### Parity (P1, 9 flows)

Match WorkBuddy's phone app: templates (its Experts), scheduled tasks (its second tab), slides, a files library, a speed picker, the share extension, Chinese, and invite credits.

[ACT-08](#act-08), [ASK-04](#ask-04), [ASK-05](#ask-05), [ASK-06](#ask-06), [OUT-04](#out-04), [TASK-02](#task-02), [AUTO-01](#auto-01), [AUTO-02](#auto-02), [GRO-01](#gro-01)

**Done when:** every WorkBuddy phone feature in the teardown that doesn't need a desktop has an equivalent.

### Edge (P2, 6 flows)

Pull ahead where rivals are thin or heavy: send work from a computer without installing anything, a replay of what the agent did, projects, memory, connectors and shareable templates.

[ASK-07](#ask-07), [RUN-10](#run-10), [TASK-03](#task-03), [ACC-06](#acc-06), [ACC-07](#acc-07), [GRO-02](#gro-02)

## Flow inventory

Priority: **P0 Launch** (needed to charge money, includes the full wedge flow), **P1 Parity** (match WorkBuddy), **P2 Edge**. Size is a rough engineering estimate: S ≈ days, M ≈ 1–2 weeks, L ≈ 2+ weeks.

| ID | Flow | Area | Priority | Size | Number it moves |
|---|---|---|---|---|---|
| [ACT-01](#act-01) | Welcome & promise | Onboarding & paywall | P0 | S | Welcome → sign-in tap rate |
| [ACT-02](#act-02) | Sign in anywhere (Apple, Google, email code) | Onboarding & paywall | P0 | M | Sign-in success rate outside China |
| [ACT-03](#act-03) | What do you need done most? | Onboarding & paywall | P0 | S | First-task start rate |
| [ACT-04](#act-04) | How it works: cloud, approvals, credits | Onboarding & paywall | P0 | S | Onboarding completion |
| [ACT-05](#act-05) | Notification priming | Onboarding & paywall | P0 | S | Push opt-in rate |
| [ACT-06](#act-06) | Free first task | Onboarding & paywall | P0 | M | First-session delivery rate |
| [ACT-07](#act-07) | Paywall after the first file | Onboarding & paywall | P0 | M | Paywall → purchase, trial → paid |
| [ACT-08](#act-08) | Language: English and 简体中文 | Onboarding & paywall | P1 | S | Share of zh-Hans sign-ups that deliver |
| [ASK-01](#ask-01) | Home composer | Hand off | P0 | M | Tasks started per active user |
| [ASK-02](#ask-02) | Attach photos, files and links | Hand off | P0 | M | Share of tasks with an attachment |
| [ASK-03](#ask-03) | Speak the task | Hand off | P0 | S | Voice share of tasks |
| [ASK-04](#ask-04) | Speed and quality picker | Hand off | P1 | S | Best-mode use on Pro, cost per task |
| [ASK-05](#ask-05) | Templates by job | Hand off | P1 | M | Template share of first tasks |
| [ASK-06](#ask-06) | Share into Offload | Hand off | P1 | M | Tasks started from the share sheet |
| [ASK-07](#ask-07) | Send work from a computer or by email | Hand off | P2 | M | Tasks with desktop-sourced files |
| [RUN-01](#run-01) | Plan, price and start | Run | P0 | M | Plan → start rate |
| [RUN-02](#run-02) | Live steps | Run | P0 | M | Task-screen exits before done (lower is better) |
| [RUN-03](#run-03) | Keeps running with the phone locked | Run | P0 | L | Tasks finished while app backgrounded |
| [RUN-04](#run-04) | Done notification | Run | P0 | S | Push → file open rate |
| [RUN-05](#run-05) | The agent asks you something | Run | P0 | M | Median answer time, abandoned questions |
| [RUN-06](#run-06) | Approve before it spends or overwrites | Run | P0 | M | Approval response time, denials |
| [RUN-07](#run-07) | Stop or change course | Run | P0 | S | Cancels per 100 tasks |
| [RUN-08](#run-08) | Failure, refund and retry | Run | P0 | M | Failure rate, retry success rate |
| [RUN-09](#run-09) | Ask for changes | Run | P0 | M | Follow-ups per delivered task |
| [RUN-10](#run-10) | What it did (activity replay) | Run | P2 | M | Replay opens on rated-down tasks |
| [OUT-01](#out-01) | Result card and rating | Deliverables | P0 | S | Result rating, open rate |
| [OUT-02](#out-02) | Document and PDF viewer | Deliverables | P0 | M | Open → share rate |
| [OUT-03](#out-03) | Spreadsheet and table viewer | Deliverables | P0 | M | Open → share rate for XLSX |
| [OUT-04](#out-04) | Slide deck viewer | Deliverables | P1 | M | Deck tasks per Pro user |
| [OUT-05](#out-05) | Research report with sources | Deliverables | P0 | M | Source taps per report |
| [OUT-06](#out-06) | Share and export | Deliverables | P0 | S | Shares per delivered file |
| [TASK-01](#task-01) | Home task list: Needs you, Running, Recent | Tasks & files | P0 | M | Return visits per week |
| [TASK-02](#task-02) | Files library | Tasks & files | P1 | M | Files reopened |
| [TASK-03](#task-03) | Projects | Tasks & files | P2 | M | Tasks per project |
| [AUTO-01](#auto-01) | Repeat this task | Scheduled | P1 | M | Share of users with a schedule |
| [AUTO-02](#auto-02) | Scheduled list and run history | Scheduled | P1 | S | Scheduled runs opened |
| [ACC-01](#acc-01) | Me tab and help | Account & credits | P0 | S | Support tickets per 1,000 users |
| [ACC-02](#acc-02) | Credits pill and usage ledger | Account & credits | P0 | M | Billing tickets, "where did my credits go" |
| [ACC-03](#acc-03) | Out of credits | Account & credits | P0 | S | Out-of-credits → purchase |
| [ACC-04](#acc-04) | Subscription management and restore | Account & credits | P0 | S | Restore success, refund requests |
| [ACC-05](#acc-05) | Data, privacy and delete account | Account & credits | P0 | M | Delete requests completed in-app |
| [ACC-06](#acc-06) | Memory and preferences | Account & credits | P2 | M | Re-asked questions per task |
| [ACC-07](#acc-07) | Connectors (Google Drive first) | Account & credits | P2 | L | Tasks using a connector |
| [GRO-01](#gro-01) | Invite friends for credits | Growth | P1 | S | Invites sent, invited sign-ups |
| [GRO-02](#gro-02) | Share a task as a template | Growth | P2 | S | Installs from shared templates |

## Flows in detail

Each flow covers **why** it earns its place, **how** to build it, the states that usually get forgotten, the Mobbin references behind the pattern (iOS unless marked web), and build notes. Mobbin links open on Mobbin; the screen id is in each URL.

### Onboarding & paywall

Get someone from install to a finished file in about two minutes, then ask for money.

<a id="act-01"></a>
#### ACT-01 · Welcome & promise · P0 Launch · size S

**Why.** WorkBuddy's first screens show a robot and "Your Work. Handled."; then international users hit a WeChat login (US reviews 10-30 to 11-21). Our first screen has one job: show the outcome and get a sign-in tap.

**How.**

1. One screen. Top: a looping 6-second illustration of a task card going from "Planning" to "3 of 4 steps" to a file chip "Q4-expenses.xlsx". Headline **"Hand it off. Get the file back."** Subline "Reports, spreadsheets and slides, made in the cloud. Your phone can stay in your pocket."
2. Sign-in buttons sit on this screen (ACT-02), so there is no separate "Get started" tap.
3. Footer: Terms, Privacy, and a language pill (EN / 中文) that opens ACT-08.

**States and edge cases.**

- Returning user with a session: skip to Home.
- Reinstall with an Apple ID that has a subscription: sign-in restores it (ACC-04).

**What the best apps do (Mobbin, iOS).** Agent apps open on one line about the outcome with sign-in underneath (Grok Bot "Your team of always-on agents that finish the work."; Sesame "Personal agents for curious people" over scrolling example prompts). Copilot offers "Continue as a guest".

- [Grok Bot: onboarding from splash to sign-in, code, data sharing and a hard plan gate (flow)](https://mobbin.com/flows/64ee69d7-63e5-4aa7-8e0a-c0e304ba777a?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Sesame: Apple/Google first, then a promise over example prompts, then a nickname (flow)](https://mobbin.com/flows/9f61667b-2810-4470-8bee-01237426d659?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Microsoft Copilot: welcome with three providers and a guest option (flow)](https://mobbin.com/flows/b83a3666-782d-4077-a2ad-8fee91eae1cd?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Prefetch the RevenueCat offering and `GET /v1/templates` here so later screens render instantly.

**Watch:** Welcome → sign-in tap rate

<a id="act-02"></a>
#### ACT-02 · Sign in anywhere (Apple, Google, email code) · P0 Launch · size M

**Why.** This is the wedge's front door. Seven of the eight 1-star reviews in WorkBuddy's newest ten are about sign-in or the phone-computer link: "it keeps asking me for my WeChat login" (11-21), "why no Gmail login" (11-08, 10-13), "needs a mainland phone number" (11-04), "This sign-in was blocked for security reasons" (10-04).

**How.**

1. Three buttons on the welcome screen, in this order: **Continue with Apple** (black), **Continue with Google**, **Continue with email**. No phone number, no password.
2. Email: one field, "Send code", then a 6-box code screen with paste support, "Resend in 30 s" and "Use a different email". Codes expire in 10 minutes.
3. After sign-in, a new user goes to ACT-03; a returning user goes to Home.
4. Errors say what to do: "That code expired. We sent a new one." / "Google sign-in was cancelled." Never a raw error string.

**States and edge cases.**

- Apple "Hide my email" relay addresses: accept and show them as is.
- The same email used with Apple and Google: link to one account by verified email.
- Network failure mid sign-in: keep the screen, show "Couldn't reach Offload. Try again."
- Any storefront and any country except mainland China. Test from a US and a Singapore Apple ID before every release.

**What the best apps do (Mobbin, iOS).** Two or three provider buttons with Apple prominent and email as the fallback: Ahead puts email as a text link under Google and Apple; Grok and Sora open a web sheet with email plus providers; Copilot remembers "Continue as <email>". Grok Bot sends a 6-digit email code with a resend countdown.

- [Microsoft Copilot: "Continue as" a remembered account, then Microsoft, Apple, Google](https://mobbin.com/screens/ebfa68cb-3ed1-48b9-970a-3898ab6e60f5?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Sora: email first, then Google, Microsoft, Apple and phone](https://mobbin.com/screens/f024af3b-61de-4721-9333-90a9e795b76a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Ahead: Google and Apple buttons, email as a text link](https://mobbin.com/screens/4efa1931-dfd5-4a43-b6a0-67efe0805122?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Grok: welcome with Google, Apple, X and "Other options", then the web form (flow)](https://mobbin.com/flows/3a247841-4bd7-410a-b0b6-bb1f00d8e34d?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Grok Bot: email code screen with "Resend in 28" (flow)](https://mobbin.com/flows/64ee69d7-63e5-4aa7-8e0a-c0e304ba777a?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- `expo-apple-authentication`; Google via `@react-native-google-signin/google-signin` (native sheet, not a web view). Offering Google requires Sign in with Apple too (App Review 4.8), which we have.
- Server verifies Apple identity tokens against Apple's JWKS and Google ID tokens against Google's; issue our own session token (30-day, refresh on open). Email codes through a transactional provider (Resend or Postmark), rate-limited to 5 per hour per address.
- On sign-in, call `Purchases.logIn(userId)` so RevenueCat aliases the anonymous ID.

**Watch:** Sign-in success rate outside China (target over 95%)

<a id="act-03"></a>
#### ACT-03 · What do you need done most? · P0 Launch · size S

**Why.** A blank prompt box loses people; WorkBuddy answers with an Experts screen and home chips. One question is enough to pick three starter tasks for Home. A China reviewer (10-24) asked for a guided start for less technical users.

**How.**

1. "What do you need done most?" Four icon cards, single select, advance on tap: **Research & reports** · **Spreadsheets & expenses** · **Slides & decks** · **Writing & emails**. "Something else" text link.
2. Optional second screen, skippable: "What's your work?" chips (Sales, Consulting, Real estate, Recruiting, Marketing, Student, Operations, Other). Used only to rank templates.
3. Store `workType` with `PATCH /v1/me`.

**States and edge cases.**

- Skip on either screen goes to Home with the general starters.

**What the best apps do (Mobbin, iOS).** Granola asks one "Pick the best fit for your daily work" question with four icon cards. monday.com builds a sentence ("I mainly work on ____"). Grok Bot asks which tools you use daily with a logo grid and Skip.

- [Granola: four work-type cards and Continue](https://mobbin.com/screens/45bad451-d2b5-476e-9213-3ce7e336a292?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [monday.com: fill-in-the-blank sentence with option pills](https://mobbin.com/screens/afc450f6-8ad6-425d-918e-24bc814abea5?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Grok Bot: "Which tools do you use every day?" logo grid with Skip](https://mobbin.com/screens/ded9ba6d-ad34-4252-9d91-590222e6308e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- The question list comes from remote config so we can test zero, one or two questions.

**Watch:** First-task start rate by answer

<a id="act-04"></a>
#### ACT-04 · How it works: cloud, approvals, credits · P0 Launch · size S

**Why.** People need three facts before they trust an agent with work: it runs without their computer, it asks before risky steps, and they'll see the cost first. These are exactly where WorkBuddy and Manus lose trust (desktop dependency, opaque credits).

**How.**

1. One screen, three rows with icons:
   - **Runs in the cloud.** "Close the app or lock your phone. Your task keeps going."
   - **Asks before it spends.** "You'll approve anything that uses extra credits or your own files."
   - **Price before you start.** "Every task shows its credit cost. Failed tasks are refunded."
2. A privacy line: "Your files are used only for your tasks and are never used to train models." Link to Data & privacy (ACC-05).
3. Button **Got it**.

**What the best apps do (Mobbin, iOS).** Muse shows "A few things to know" with three icon rows (Can take actions for you, Works around the clock, Stay in control) before "Get started". Inside its chat, Muse repeats the point: "I have my own computer, so I can get things done while you're away. With your approval, I can manage apps".

- [Muse: "A few things to know" with three rows and Get started](https://mobbin.com/screens/6f49da05-5008-414f-9614-29f5486eb7ae?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Muse: setup in chat that explains its own computer and approvals (flow)](https://mobbin.com/flows/521dff1d-eb2c-4671-93c6-0783820a43b0?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Watch:** Onboarding completion

<a id="act-05"></a>
#### ACT-05 · Notification priming · P0 Launch · size S

**Why.** The wedge moment is a push with a file while the phone is locked. Without notification permission the user has to keep the app open, which is WorkBuddy's problem in a new form.

**How.**

1. Shown the first time the user taps Start on a task (RUN-01), not during onboarding, so the reason is concrete.
2. Sheet: "Get told when your file is ready." Two sample notifications drawn as cards: "Expenses.xlsx is ready · 3 receipts · $214.60" and "Quick question about your report". Buttons **Turn on notifications** (then the system prompt) and **Not now**.
3. If denied: the task still runs; the task screen shows a slim banner "Notifications are off. Keep this screen open or turn them on in Settings" with an **Open Settings** link.

**What the best apps do (Mobbin, iOS).** Pre-permission screens show what the notifications will say (Fixtured lists three sample notifications; Vocabulary shows a real-looking banner) and offer a soft no (Chick-fil-A "No, thanks"; Polestar "Skip for now" with "you can always change this in the settings").

- [Fixtured: three sample notifications and Continue](https://mobbin.com/screens/fac12af3-b7ad-4ea7-a2ef-ab09e53a3d37?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Polestar: explains the next popup, with Skip for now](https://mobbin.com/screens/e68a327e-1320-4f7c-b6ee-1ebe4b3287ca?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- `expo-notifications`; register the Expo push token with `POST /v1/push/register`. Request provisional authorization is not enough here: we want banners on the lock screen.

**Watch:** Push opt-in rate

<a id="act-06"></a>
#### ACT-06 · Free first task · P0 Launch · size M

**Why.** "How am I supposed to decide if I want to pay when I can't even test the product?" (Kimi review, 11-17). A real first task, free, is the shortest path to the wedge metric. At our model prices a starter task costs us about $0.01 to $0.12.

**How.**

1. After ACT-03 the user lands on Home with three starter cards for their answer (from ASK-05's catalogue). Each card shows a title, the files it makes and "Free" in green.
2. Every starter that needs inputs has a **Use a sample** option (sample receipts, a sample sales CSV, a public topic) so the first task never stalls on finding a file.
3. The plan sheet (RUN-01) shows **"Free: your first task"** instead of a credit range. The task can use up to 100 credits; anything above that is stopped and rendered as is.
4. When it finishes, the result card (OUT-01) says "Made in 1 min 12 s. You have 150 starter credits for your next tasks."

**States and edge cases.**

- A first task that fails is still free and the user keeps the "first task" status until one succeeds.
- Abuse: one free first task per Apple/Google/email identity and per device (DeviceCheck token on iOS).

**What the best apps do (Mobbin, iOS).** Manus's new-task screen leads with "What can I do for you?" and a model name, and keeps the credit balance in the header. Character AI tells people "You can close this while it's generating" and "Once completed, you'll receive a notification".

- [Manus: new task screen with credits pill and connector chips](https://mobbin.com/screens/076c5495-0a54-467a-82ea-defe2c64c016?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Character AI: "You can close this while it's generating"](https://mobbin.com/screens/b20bd436-818d-4460-8990-8e3cd7cb1e59?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Bundle sample inputs on the server as template fixtures; the app sends `templateId` and `useSample: true`.

**Watch:** First-session delivery rate (the wedge metric)

<a id="act-07"></a>
#### ACT-07 · Paywall after the first file · P0 Launch · size M

**Why.** The first file is the proof. WorkBuddy's $9.99 tier can't be bought outside mainland China and Manus starts at $19, so a buyable $9.99 plan is the price anchor.

**How.**

1. Trigger: the first time the user closes a delivered file, or taps "Upgrade" anywhere. Dismissable with an X in the corner.
2. Headline "Keep handing it off." Segmented **Plus | Pro**. Under it a three-row comparison: credits a month (1,500 vs 4,000), tasks at once (3 vs 10), Best quality mode (Pro). One line under the table: "About 30 research reports or 150 receipt sheets a month on Plus."
3. Plan cards: **Yearly $79.99** ("$6.67/mo · 7 days free", badge "Save 33%") and **Monthly $9.99**. The billed amount is the biggest number on each card.
4. CTA follows the selected card: "Start 7-day free trial" or "Subscribe for $9.99/month". Disclosure line under it: "Free for 7 days, then $79.99/year. Cancel anytime in Settings." Footer: Restore, Terms, Privacy.
5. After purchase: "You're on Plus. 1,500 credits added." and back to the task.

**States and edge cases.**

- Purchase cancelled or failed: stay, short message.
- Offline: cached prices or "Can't load plans. Try again."
- Already subscribed on another device: Restore.

**What the best apps do (Mobbin, iOS).** AI paywalls pair a Free vs paid feature table with yearly and monthly cards (Perplexity, ChatGPT Go), or one plan card with a monthly/annual radio and "Everything in Free, plus" (Claude). Raycast shows two tier cards with a Monthly/Yearly toggle and a renewal line. Manus sells credits per month in a dropdown on the plan card.

- [Perplexity: Pro | Max toggle, Free vs Pro table, yearly and monthly cards](https://mobbin.com/screens/2cb0db02-fd17-4c97-a35c-39d808e531c1?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Claude: Pro card with monthly/annual radio, "Limits apply", Max below](https://mobbin.com/screens/f9f3aa7f-0066-4a51-bb84-0eeb438b9fd0?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Raycast: two tiers, Monthly/Yearly toggle, renewal disclosure](https://mobbin.com/screens/bfb0bf23-3101-4237-b86f-fa2dad70ea1a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- RevenueCat Paywalls for the layout (editable without a release) and Experiments for yearly-default vs monthly-default and soft vs hard trigger.

**Watch:** Paywall → purchase, trial → paid

<a id="act-08"></a>
#### ACT-08 · Language: English and 简体中文 · P1 Parity · size S

**Why.** Many of WorkBuddy's locked-out US reviewers write in Chinese (10-13, 10-30, 11-04, 11-08, 11-17). WorkBuddy itself ships English and Chinese.

**How.**

1. Default to the device language (en or zh-Hans), with the welcome-screen pill and Me → Language to switch.
2. The agent writes deliverables in the language of the prompt unless the user picks one in the plan sheet ("Output language: English ▾").
3. Templates have both languages.

**What the best apps do (Mobbin, iOS).** Tiimo keeps a language pill ("ENGLISH") on the composer. No reference showed a bilingual output picker. *Gap.*

**Build notes.**

- `expo-localization` plus `i18next`; every string through `t()` from P0 so this flow is a translation pass, not a refactor.

**Watch:** Share of zh-Hans sign-ups that deliver a first file

### Hand off

Get the task and its inputs into the app in one breath.

<a id="ask-01"></a>
#### ASK-01 · Home composer · P0 Launch · size M

**Why.** WorkBuddy's home has a composer with chips (Slides Creation, Video Generation, Deep Research, Documentation) and an "Auto" model pill. Manus's opens on "What can I do for you?". The composer is where every task starts.

**How.**

1. Top of Home: a greeting line ("What should I take off your plate?"), then the composer: multi-line field "Describe the task…", **+** (ASK-02), mic (ASK-03), mode pill **Auto** (ASK-04, P1), and a send arrow that turns into **Plan** when there is text.
2. Under it, a row of three to five starter chips from the user's work type, plus "More templates" (ASK-05).
3. Header right: credits pill "✦ 1,350" (ACC-02). Tapping it opens the ledger.
4. Below the composer: Needs you, Running, Recent (TASK-01).
5. Sending calls `POST /v1/tasks/plan` and opens the plan sheet (RUN-01).

**States and edge cases.**

- Empty prompt with attachments: placeholder becomes "What should I do with these?".
- Draft survives app kill (saved locally on every keystroke).
- Keyboard open: the composer grows to five lines max, then scrolls; the chips hide.

**What the best apps do (Mobbin, iOS and web).** A centered question plus a composer with +, mic and a model pill (Manus, Gemini "Where should we start?", Meta AI). Chips sit above or under the box. Manus keeps a credits pill top right on iOS and web.

- [Manus: new task with model name, credits pill and connector chip](https://mobbin.com/screens/076c5495-0a54-467a-82ea-defe2c64c016?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Gemini: "Where should we start?" chips and a Fast pill](https://mobbin.com/screens/8cb0be56-3634-46eb-bc04-7fd121164726?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Meta AI: suggestion rows with thumbnails over the composer](https://mobbin.com/screens/66d46b60-2981-4ef0-94d8-47b666468e04?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Manus (web): composer with task chips and credits in the account menu](https://mobbin.com/screens/ffeccecc-2588-4e0d-a2ca-603a54e65aaa?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Watch:** Tasks started per active user

<a id="ask-02"></a>
#### ASK-02 · Attach photos, files and links · P0 Launch · size M

**Why.** WorkBuddy's own example is a phone job: "Turn these receipts into an expense summary" with three photos. Its + sheet offers Take photo, Photos/Videos and Add file. A China reviewer (10-22) complains that moving files between phone and PC is awkward; on our app the phone is the only device, so its inputs must be first class.

**How.**

1. **+** opens a sheet: a **Camera** tile and a strip of recent photos (multi-select), then rows **Files** ("PDF, Word, Excel, PowerPoint, CSV"), **Paste a link**, **Scan a document** (camera with edge detection).
2. Attachments appear as chips above the composer with a thumbnail, name, size and an X. Upload starts immediately with a ring on the chip.
3. Links become chips with the page title once fetched.
4. Limits shown in the sheet: "Up to 10 files, 25 MB each."

**States and edge cases.**

- Limited Photos access: show "Selected photos only · Change" in the sheet header.
- HEIC: convert to JPEG on device before upload.
- Upload fails: chip turns red with "Retry".
- Unsupported file: "Can't read .pages files yet. Export to PDF and try again."

**What the best apps do (Mobbin, iOS).** A bottom sheet with a camera tile and a recent-photos strip on top, then labelled rows (Claude: Add files, Add to project, Tool access, Web search, Connectors; ChatGPT: rows with one-line subtitles; Manus: Add files plus task types). X/Grok shows the attached PDF as a thumbnail chip with an X inside the composer.

- [Claude: "Add to Chat" sheet with camera, photos, files, project, web search](https://mobbin.com/screens/b5f09526-d0a5-41ba-b25b-e385ff3bbe08?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [ChatGPT: attach sheet with subtitled rows](https://mobbin.com/screens/161451c9-1525-49cf-acbd-54ca75b43187?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Manus: attach sheet with camera, image, files and task types](https://mobbin.com/screens/98127e4b-694d-4bb3-b679-94bf101931a4?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [X/Grok: attached PDF thumbnail with remove button in the composer](https://mobbin.com/screens/1449c0f8-2273-46e9-a846-3fa1430c0207?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- `expo-image-picker`, `expo-document-picker`, `expo-camera`; document scanning with `react-native-document-scanner-plugin` (VisionKit on iOS). Upload with `expo-file-system` background upload sessions to `POST /v1/uploads`.

**Watch:** Share of tasks with an attachment

<a id="ask-03"></a>
#### ASK-03 · Speak the task · P0 Launch · size S

**Why.** "Easy input — say it or type it" is WorkBuddy's first selling point. Dictating a task while walking is the phone-first use.

**How.**

1. Tap the mic: the composer turns into a recording bar (cancel X, waveform, timer, check). Max 2 minutes.
2. Check sends the audio to `POST /v1/voice`; the text lands in the field for editing, not straight to planning.
3. Long-press mic for hold-to-talk: "Release to send, slide up to cancel".

**States and edge cases.**

- Microphone denied: sheet with "Open Settings".
- Silence or noise: "Didn't catch that. Try again or type it."

**What the best apps do (Mobbin, iOS).** Two patterns: a recording bar replacing the field with X, waveform, time and a check (Slack), or hold-to-talk with "Release to send, slide up to cancel" (DeepSeek, Klook).

- [Slack: recording bar with cancel, waveform, time and confirm](https://mobbin.com/screens/24301e6f-0a19-4840-9750-173f971a38a9?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [DeepSeek: hold-to-talk with "Release to send, slide up to cancel"](https://mobbin.com/screens/c1dd1733-75df-4719-91fb-54cb511d260d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- `expo-audio` recording to m4a (AAC, mono, 32 kbps); the server converts it to 16 kHz mono MP3 with ffmpeg and transcribes it through OpenRouter with `google/gemini-2.5-flash-lite` (fallback `mistralai/voxtral-small-24b-2507`), passing the user's locale as the language hint. About $0.001 per minute.

**Watch:** Voice share of tasks

<a id="ask-04"></a>
#### ASK-04 · Speed and quality picker · P1 Parity · size S

**Why.** WorkBuddy has an "Auto" model pill; a China reviewer (09-21) complains it keeps jumping back to a model that "burns" more. We expose outcomes, not model names, and the choice sticks.

**How.**

1. The mode pill opens a sheet with three rows: **Auto** "Picks the right effort for the task" (default) · **Fast** "Quicker and cheaper, good for simple jobs" · **Best** "Most careful writing and analysis · Pro" (lock icon on Plus/Free).
2. Each row shows a relative cost hint: "~0.5×", "1×", "~2×".
3. The choice is remembered per user until changed. The plan sheet shows the current mode.

**What the best apps do (Mobbin, iOS).** Rows with a name and a one-line use ("For complex tasks", "Fastest for quick answers") and a Pro badge (Claude); Grok's "Auto" with "Chooses Fast or Expert"; v0's "Auto" ("Auto-picks best model"). ElevenLabs tags a model "50% Cheaper".

- [Claude: "Select model" sheet with one-line uses and a Pro badge](https://mobbin.com/screens/fa4512d1-e46f-434d-8c89-9e83a3d0e090?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Grok: Heavy, Expert, Fast, Auto popover](https://mobbin.com/screens/a2965031-64bf-4d8d-8116-c323b0c46c95?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [v0: Auto, Mini, Pro, Max popover with speed lines](https://mobbin.com/screens/31f252d2-4fff-4189-94f9-05109632877a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Mode → model map lives on the server (see Build brief), so we can swap models without an app release.

**Watch:** Best-mode use on Pro, cost per task by mode

<a id="ask-05"></a>
#### ASK-05 · Templates by job · P1 Parity · size M

**Why.** WorkBuddy's Experts screen (categories, expert cards, teams) is its answer to the blank box. A China reviewer (05-27) wants to "extract a workflow from a task I liked". We ship about 24 templates that each make a specific file.

**How.**

1. "More templates" opens a sheet with category chips (Research, Spreadsheets, Slides, Writing, Sales, Personal admin) and a search field.
2. Each row: icon, title ("Expense sheet from receipts"), one line ("Photos in, Excel + PDF summary out"), output chips (XLSX, PDF), typical cost ("~10 credits").
3. Tapping a template fills the composer with its prompt and input slots ("Add receipts", "Company name"), with a **Use a sample** link.
4. Launch set (24), for example: Competitor comparison table · Market brief with sources · Meeting prep on a company · Expense sheet from receipts · Clean up a messy CSV · Sales pipeline summary from a spreadsheet · Invoice from notes · 10-slide pitch outline · Slides from a PDF · One-page proposal · Cold email sequence · Job description · Candidate shortlist from CVs · Listing description from photos · Weekly status report · Travel itinerary with costs.

**What the best apps do (Mobbin, iOS).** Category chips over a ranked list with icon, name, two-line description and author (ChatGPT GPTs); tabs for yours vs built-in (Gemini Gems); cards that show the prompt text (Fabric Actions). Manus shows the chosen template as a chip above the prompt ("Slides (Cerulean)").

- [ChatGPT: GPTs with category chips and ranked rows](https://mobbin.com/screens/2fee2596-d692-458f-9c36-100a3e4f5eee?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Gemini: Gems with All / Your Gems / By Google tabs](https://mobbin.com/screens/a4ecf184-8fba-4d10-b43c-23490bdc2a0e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Fabric: action cards that show their prompt](https://mobbin.com/screens/2b91f9e7-520d-48fc-b604-c3cc1628d270?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Manus: template chip above the prompt, then steps](https://mobbin.com/screens/61020e0d-0c5b-4cc4-a5f4-5a2f33198a43?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Templates are server data (`GET /v1/templates`), each with a prompt, input schema, renderer template and a sample. Add "Save as template" on a finished task in GRO-02.

**Watch:** Template share of first tasks, delivery rate by template

<a id="ask-06"></a>
#### ASK-06 · Share into Offload · P1 Parity · size M

**Why.** WorkBuddy 1.0.2 added "share files from other apps into WorkBuddy". On a phone, the file is usually in Mail, Files, Photos or Safari, and the share sheet is the shortest route.

**How.**

1. Offload appears in the iOS share sheet for files, images, URLs and text.
2. The extension shows a compact composer: the shared item as a chip, a field "What should I do with this?", three suggested actions based on the type (PDF: "Summarise into a one-pager", "Pull the tables into Excel"; URL: "Brief me on this page"; image: "Extract the numbers").
3. **Plan** hands off to the main app's plan sheet (RUN-01) through a deep link.

**What the best apps do (Mobbin, iOS).** The system share sheet lists apps in the top row and actions below (Blackbird shows the row with Matter and mymind). Mobbin didn't return a share-extension composer for an AI app. *Gap.*

- [Blackbird: system share sheet with app row and actions (structure only)](https://mobbin.com/screens/86b8f2db-1535-45ef-ace9-3a49f6fbf59b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- `expo-share-intent` (config plugin) or a custom share extension target with `@bacons/apple-targets`; share an App Group container so the extension can upload with the user's session.

**Watch:** Tasks started from the share sheet

<a id="ask-07"></a>
#### ASK-07 · Send work from a computer or by email · P2 Edge · size M

**Why.** This is our honest answer to WorkBuddy's "phone control": the user's files sometimes live on a laptop. Instead of a desktop app, give them two ways to send files to a task without installing anything.

**How.**

1. **Upload link.** On a task or in the composer, "Add from computer" shows a short code and URL ("offload.to/u/7KQ2"). Opening it in any desktop browser shows a drop zone; files land on the task in real time.
2. **Email a task.** Me → "Email a task" shows a personal address ("you.k3f9@in.offload.to") and approved senders. Emails become tasks with attachments, and a push asks the user to confirm the plan.

**What the best apps do (Mobbin, iOS).** Manus has "Mail Manus": a personal address, workflow emails and an approved-senders list, with an inbox tab.

- [Manus: Mail Manus settings, approved senders and inbox (flow)](https://mobbin.com/flows/cb7e118d-f8c2-408b-bb91-915450577ef3?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Upload page is a static page served by the Node API with a single-use, 15-minute token. Inbound email through a provider webhook (Postmark inbound or SES) to `POST /v1/inbound/email`. Only approved senders create tasks; every emailed task waits for confirmation.

**Watch:** Tasks with desktop-sourced files

### Run

The wedge lives here: a task that plans, prices itself, runs in the cloud with the phone locked, asks only when it must, and never charges for failure.

<a id="run-01"></a>
#### RUN-01 · Plan, price and start · P0 Launch · size M

**Why.** WorkBuddy shows "2 task steps" and a plan paragraph after it has started. Nobody shows the cost before the run: WorkBuddy's pricing page gives no per-task cost, a Perplexity reviewer warns "watch out for 'Computer' mode $$$" (10-28), and Genspark charged "10,000 points… for a single 48-slide project" (05-10). The plan sheet is where we earn trust.

**How.**

1. After **Plan**, a bottom sheet appears within about 3 seconds (skeleton rows while waiting): task title (editable), numbered steps (3 to 7, each one line, e.g. "Read 3 receipts", "Pull date, merchant, amount, tax", "Build the spreadsheet", "Write a one-page summary").
2. **You'll get:** file chips with icons ("Expenses.xlsx", "Summary.pdf").
3. **Cost and time:** "~8–12 credits · about 1 min" (or "Free: your first task"). Under it: "You're only charged for what it uses. Failed tasks are refunded."
4. If the planner needs something, up to two **clarifying questions** appear as option chips above the button ("Currency: USD · EUR · Other").
5. Buttons: **Start** (primary) and **Edit plan** (steps become editable text rows; reorder by drag, delete by swipe). "Output language" and the mode pill sit in a small row at the bottom.
6. Start calls `POST /v1/tasks` and turns the sheet into the task screen (RUN-02). First Start triggers ACT-05.

**States and edge cases.**

- Not enough credits: the button reads "Needs ~45 credits · You have 20" and opens ACC-03.
- Parallel limit reached: "3 tasks running on Plus. Queue it?" with **Queue**.
- The planner refuses (unsafe or impossible): plain sentence why, plus "Try:" with two rewrites.

**What the best apps do (Mobbin, iOS).** Manus prints a plan paragraph and starts straight away, with steps as checked rows and a stop button. Me+ returns a plan card with **Add to my schedule / Help me edit it / Discard plan** before anything is committed. Mimo keeps a "10 Credits" pill above the composer while it builds.

- [Manus: plan paragraph, checked and pending steps, current-step card with timer](https://mobbin.com/screens/59294d00-2e82-406d-a422-a8efa4cd10ab?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Me+: AI plan card with accept, edit and discard (flow)](https://mobbin.com/flows/9dfe5bb4-1d31-44ed-bc03-e9414180b8df?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Mimo: credits pill above the composer while it works](https://mobbin.com/screens/bbdd642e-f639-4c04-bfe8-a8b22cfd0bc2?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- The planner returns strict JSON (`steps`, `outputs`, `clarify`, and a per-step `kind`). The server computes the estimate from a table of credits per step kind and input size (search 3, read page 2, read file page 1, analyze 4, write 8 per 1,000 words, render 2), multiplied by the mode factor, so the range is deterministic and testable. Calibrate the table weekly against actual cost.
- Drafts expire after 24 h.

**Watch:** Plan → start rate, estimate error (actual vs range)

<a id="run-02"></a>
#### RUN-02 · Live steps · P0 Launch · size M

**Why.** "经常进程卡住也不现实完成多少" (tasks often get stuck and it doesn't show how much is done; WorkBuddy China review 08-17). Manus reviewers complain it announces "a task is complete while leaving behind little evidence" (06-20). The step list is how we prove work is happening.

**How.**

1. Task screen: title, status chip (Running · 0:42), and the steps from the plan as rows. Each row: state icon (empty circle, spinner, check, warning), the step title, and a one-line live detail ("Searching: 'project management tools pricing 2026'", "Reading 3 of 8 pages", "Building Expenses.xlsx").
2. Tapping a row expands its tool calls (query, page titles with favicons, file names), collapsed by default.
3. A "Working for 1 min 12 s" line with a heartbeat dot that pulses with every server event; if no event for 30 s it says "Still working on step 3, longer pages take a while".
4. Files appear as chips under the step that made them, as soon as they exist.
5. A follow-up field at the bottom stays usable ("Add a note for the agent…"); notes are read at the next step.

**States and edge cases.**

- App reopened mid-run: replay from the last seen event, no flicker.
- A step fails and the agent recovers: the row shows a warning icon and "Retried with another source".

**What the best apps do (Mobbin, iOS).** Steps as rows with check, spinner and pending circles (Manus, Linktree "Analysis" checklist, Muse "MAIN" list with "Running: Updating browser task"). Expandable tool-call groups ("Listed files and ran 2 commands", ChatGPT; "Running tasks in parallel" tree, Perplexity). A "Working for 21s" timer (ChatGPT). GitHub shows "Queued…" before work starts.

- [Manus: checked and pending steps with tool chips and a final "Deliver…" step](https://mobbin.com/screens/61020e0d-0c5b-4cc4-a5f4-5a2f33198a43?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Perplexity (Computer): parallel sub-tasks and step rows](https://mobbin.com/screens/70c2d0ff-7e27-41db-9f2a-1dcdd3a4b43b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [ChatGPT (Codex): "Working for 21s" and collapsible command groups](https://mobbin.com/screens/fee76439-e4ce-4ff1-88fb-5f50a6bdf114?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Linktree: done vs in-progress circles](https://mobbin.com/screens/6874265f-7b92-463b-9c84-1bd1a899fe88?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Muse: in-progress sheet with a MAIN step list](https://mobbin.com/screens/e1abc323-7bcd-408e-b883-5ddb143b7b06?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [GitHub: agent session showing "Queued…"](https://mobbin.com/screens/153f6ad3-2b60-4ec8-a4db-95bda54c5b23?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- `GET /v1/tasks/:id/stream` (SSE) with `react-native-sse`; reconnect with `Last-Event-ID`. Store events in local SQLite so the screen renders offline.

**Watch:** Task-screen exits before done (lower is better), "is it stuck" support tickets

<a id="run-03"></a>
#### RUN-03 · Keeps running with the phone locked · P0 Launch · size L

**Why.** The core of the wedge. WorkBuddy's tasks run on the user's computer, which must stay on ("The computer must be powered on, running WorkBuddy AI"), and its phone remote vanished for one user after an update (11-17). Ours runs on our server; the phone is only a window.

**How.**

1. After Start, the task screen shows one line under the title: "Running in the cloud. You can lock your phone."
2. **Live Activity** on the lock screen and Dynamic Island: app icon, task title, "Step 2 of 4 · Reading receipts", elapsed time, a 4-segment progress bar. Expanded view adds **Open** and **Stop**. When the task needs the user it switches to "Needs your answer" with an accent colour. When done: "Expenses.xlsx ready" for 15 minutes, then it ends.
3. In the app, a slim "Running" bar above the tab bar shows the active task count and the frontmost task's step; tapping opens it.
4. Home → Running section lists every running task with its step and time.

**States and edge cases.**

- Live Activities disabled or not supported: push only.
- Several tasks: one Live Activity for the most recent; the others show in the Running section.
- Server restarts mid-task: the worker resumes from the last completed step (steps are idempotent and checkpointed).

**What the best apps do (Mobbin, iOS).** Agent Live Activities show a state word, a timer and the task title (Cursor "Working 0:18 · Web app backend security"). Delivery apps show stage progress on a track (Zomato "Collecting your order · Arriving in 7 mins"). Character AI tells people they can close the app while it generates. Muse says it "Works around the clock" and shows "Kit is working" under the avatar.

- [Cursor: Live Activity with "Working", timer and task title](https://mobbin.com/screens/f006d2ae-c165-4c39-b4a0-a9c901d02826?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Zomato: stage progress track on the lock screen (structure only)](https://mobbin.com/screens/99dbb4c9-6b6a-427c-8917-0551486bfe8c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Character AI: "You can close this while it's generating"](https://mobbin.com/screens/b20bd436-818d-4460-8990-8e3cd7cb1e59?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Muse: "Kit is working" pill over the chat](https://mobbin.com/screens/65cf51b5-b209-4154-a26b-f724b876cc4c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Live Activity via `expo-live-activity` (or an ActivityKit widget target added with `@bacons/apple-targets`). Start it locally on Start; the server sends ActivityKit push updates (APNs `liveactivity` push type) at each step using the token from `POST /v1/push/register`. Fallback if this slips: normal pushes and the in-app bar.
- Workers checkpoint after every step in Postgres; a crashed job is retried from the checkpoint by `pg-boss`.

**Watch:** Share of tasks that finish while the app is in the background

<a id="run-04"></a>
#### RUN-04 · Done notification · P0 Launch · size S

**Why.** WorkBuddy's first update (1.0.1) was a task-done push. Ours carries the file name and one useful fact so the notification itself is a small result.

**How.**

1. Push title: the file name ("Expenses.xlsx is ready"). Body: one fact from the result ("3 receipts · $214.60 total" / "5 tools compared · Notion and Linear lead on price"). Thread by task.
2. Tapping opens the result card (OUT-01) with the file preview loading.
3. Failure push: "Couldn't finish 'Q4 market brief'. Your 40 credits are back." (RUN-08).
4. Question push: "Quick question about 'Q4 market brief'" with the question as the body and up to three options as notification actions (RUN-05).

**What the best apps do (Mobbin, iOS).** Fixtured's priming screen shows what each notification will say; Grok Bot's agent settings have "Get notified when this agent finishes or needs input".

- [Fixtured: sample notifications with a title and what they're for](https://mobbin.com/screens/fac12af3-b7ad-4ea7-a2ef-ab09e53a3d37?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Grok Bot: "Get notified when this agent finishes or needs input" (flow)](https://mobbin.com/flows/83c1109a-c769-49aa-9d0a-6bba10d28ed0?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Expo push service with `categoryIdentifier` for question actions; the summary fact is the `headline` field the writer step must produce.

**Watch:** Push → file open rate

<a id="run-05"></a>
#### RUN-05 · The agent asks you something · P0 Launch · size M

**Why.** Long tasks hit forks (which currency, which competitors, which template). A question that waits silently in a chat is the "stuck" feeling WorkBuddy users describe. Ours arrives as a push, sits in **Needs you**, and offers tap-able answers.

**How.**

1. The agent calls `ask_user` with a question, 2 to 4 options and "Other". The task status becomes **Needs you**.
2. On the task screen: a card pinned at the bottom above the composer, the question in bold, options as full-width lettered rows (A, B, C) and a text field for "Other". **Skip** lets the agent choose and says what it chose.
3. In Home → Needs you: the same card in compact form, answerable without opening the task.
4. From the push: notification actions for the first three options.
5. No answer in 30 minutes: the agent takes its default, notes "I went with USD since you didn't answer", and continues.

**What the best apps do (Mobbin, iOS).** Grok Bot asks follow-ups as lettered option rows (A Remind me Sundays, B Just this once, C Something else for now) and a single confirm row "This works ✓". Saturn offers quick replies "Yes, every week / No, just this time". SHEIN puts Confirm / Edit inside a chat card.

- [Grok Bot: lettered answer options inside the conversation](https://mobbin.com/screens/835891dd-01b9-479b-8f61-77d20dbbce0f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Saturn Calendar: two quick replies after an event card (flow)](https://mobbin.com/flows/e88f1622-ba5c-4273-8932-9a434fe7d5ba?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [SHEIN: confirm card with Confirm and Edit (structure only)](https://mobbin.com/screens/3397c1eb-98a4-4ec7-8721-9d54db6de531?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Questions are rows with `default`, `deadlineAt`; a scheduled job applies the default. Cap at 3 questions per task in the prompt.

**Watch:** Median answer time, questions auto-defaulted

<a id="run-06"></a>
#### RUN-06 · Approve before it spends or overwrites · P0 Launch · size M

**Why.** "my agents ask before anything that writes or sends and i approve from my phone" (HN, 11-18). WorkBuddy added a confirmation for "high-cost tools" (changelog 5.9.4). In P0 our agent has no outbound actions, so approvals cover the risky things it can do: spend beyond the estimate, use a personal file the user attached for a different purpose, or replace a previous result.

**How.**

1. Approval card (same placement as RUN-05) with a clear title and the exact effect: "Go over the estimate? This report needs about 25 more credits (65 total). You have 1,210." Buttons **Approve** and **Stop here and deliver what you have**.
2. For "replace": "Replace Summary.pdf with the new version? The old one stays in version history." **Replace** / **Keep both**.
3. Approved or denied cards collapse into a one-line log row ("You approved +25 credits · 10:42").
4. Push with **Approve** and **Deny** actions; approve from the lock screen needs Face ID (`authenticationRequired` on the action).

**What the best apps do (Mobbin, iOS).** ChatGPT's Codex approval sheet names the action in plain words, shows the exact command, and offers Approve, Always approve and Deny plus a field to redirect. SHEIN's chat card shows what will happen with Confirm and Edit.

- [ChatGPT (Codex): approval sheet with Approve, Always approve, Deny](https://mobbin.com/screens/760a26c6-bcae-480a-8757-7e58d975ea7b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [SHEIN: confirm card in chat (structure only)](https://mobbin.com/screens/3397c1eb-98a4-4ec7-8721-9d54db6de531?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- The budget guard (Build brief) raises the over-estimate approval. Never "Always approve" for spending in P0.

**Watch:** Approval response time, share of approvals denied

<a id="run-07"></a>
#### RUN-07 · Stop or change course · P0 Launch · size S

**Why.** WorkBuddy and Manus both show a stop button in the composer. Stopping must be safe: keep what's done, charge only for it.

**How.**

1. Stop (square button in the composer, or **Stop** on the Live Activity) opens a sheet: "Stop this task? You'll get what's done so far and pay only for it (about 12 credits)." **Stop and deliver** / **Stop and discard** / **Keep going**.
2. "Change course": typing in the follow-up field while running and tapping **Send** injects the note at the next step ("Focus on tools under $10 a seat").
3. Archive or delete a finished task from its ••• menu, with a confirm alert.

**What the best apps do (Mobbin, iOS).** Manus keeps a stop button in the composer while running. Cursor confirms destructive actions with a two-button alert ("Archive this agent?").

- [Manus: stop button in the composer during a run](https://mobbin.com/screens/59294d00-2e82-406d-a422-a8efa4cd10ab?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Cursor: "Archive this agent?" confirmation](https://mobbin.com/screens/4d75fc8f-0ad0-4553-b6a9-2fca6ca0ad2d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Watch:** Cancels per 100 tasks, "stop and deliver" share

<a id="run-08"></a>
#### RUN-08 · Failure, refund and retry · P0 Launch · size M

**Why.** Credit-burn on failure is the loudest complaint about Manus (third-party reviews cite 1,000 to 4,000+ credits for one failed task) and Genspark. "Failed tasks are refunded" is a promise we make on the plan sheet, so it has to happen without a support ticket.

**How.**

1. When a run can't produce its outputs, the task ends **Failed**. The card says what happened in one sentence and what we did: "Couldn't read 2 of the 3 receipts (too blurry). Your 9 credits are back." Never a raw error.
2. Buttons tuned to the cause: **Retry** (same plan), **Retry with changes** (opens the plan sheet with the issue noted, e.g. "Retake photos"), **Deliver partial result** when something useful exists.
3. The ledger (ACC-02) shows the refund as its own green row linked to the task.
4. Automatic retries happen first (one per failing step with a fallback model or source); the user only sees the failure if those fail.

**States and edge cases.**

- Partial success (one of two files): deliver it, refund the share of the failed output, label the task "Partly done".
- Our fault vs input fault both refund. Repeated failures from one account (more than 10 a day) trigger a soft review, not an automatic block.

**What the best apps do (Mobbin, iOS).** Good error states stay in place and give one action: Bevel's inline "Something Went Wrong… Retry" pill keeps the composer usable; DoorDash Dasher lists what to fix before Retry. v0 shows a raw "[object Object]" error, which is what to avoid. Manus's usage ledger shows a deleted task at "+0".

- [Bevel: inline error with a Retry pill](https://mobbin.com/screens/ce3d6d39-0356-43a0-be24-cd8bcf302c6f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [DoorDash Dasher: "Let's give that another try" with what to fix](https://mobbin.com/screens/a8008758-8d21-4272-ab34-7dcf4fbf485d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Manus: usage ledger with per-task rows](https://mobbin.com/screens/b3d70466-76e7-4b79-8826-062591d623d6?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Failure reasons are an enum (`input_unreadable`, `source_blocked`, `budget_exhausted`, `model_error`, `render_error`, `timeout`) mapped to copy and actions in the app.

**Watch:** Failure rate (target under 5%), retry success rate, refunds per 100 tasks

<a id="run-09"></a>
#### RUN-09 · Ask for changes · P0 Launch · size M

**Why.** The first version of a file is rarely the last. Manus ends tasks with "Suggested follow-ups"; ChatGPT offers tappable next actions after a file.

**How.**

1. Under every delivered result: three suggested follow-ups as rows ("Make it one page", "Add a chart of totals by category", "Translate to 中文"), generated with the result.
2. The follow-up field ("Ask for changes…") plans a new **run** on the same task: the plan sheet shows only the changed steps and a smaller estimate ("~6 credits").
3. The new files become version 2; the result card shows "v2 · Changed: added chart" and a "v1" link.

**What the best apps do (Mobbin, iOS and web).** Manus lists "Suggested follow-ups" under a completed result; ChatGPT ends a file reply with dotted, tappable actions (summarise it, turn it into study notes, make flashcards).

- [Manus (web): result with "Task completed", rating and suggested follow-ups](https://mobbin.com/screens/e9e539af-f2c1-46e8-893d-c2d39082600b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [ChatGPT: file reply with tappable follow-up actions](https://mobbin.com/screens/4ded3b23-86cc-49f2-9fcc-c156c515156e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- A run reuses the task's document JSON; follow-ups patch it and re-render, which is cheaper and keeps formatting stable.

**Watch:** Follow-ups per delivered task, v2 share rate

<a id="run-10"></a>
#### RUN-10 · What it did (activity replay) · P2 Edge · size M

**Why.** When a result looks wrong, people want to see what the agent read. Manus offers "Manus's computer" with a replay scrubber; Muse keeps an activity log with outcomes ("Comparison not completed; no options or artifact").

**How.**

1. Task ••• → **What it did**: a vertical timeline of every tool call with time, query or URL, and a short excerpt of what it took from each source.
2. Each source row opens the page or file excerpt; "This source was wrong" marks it and asks for a re-run without it.

**What the best apps do (Mobbin, iOS).** Manus replays its computer with a scrubber and "Jump to live"; Muse lists actions with an outcome line and unread dots.

- [Manus: "Manus's computer" replay (flow)](https://mobbin.com/flows/52c9496e-4e6c-491c-a185-16d1a646b771?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Muse: activity log, browser tasks and a scheduled task card (flow)](https://mobbin.com/flows/e2e83b76-ab77-401f-852d-2d4518045326?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Watch:** Replay opens on rated-down tasks, re-runs from replay

### Deliverables

Every task ends in a file you can open, check and send from the phone.

<a id="out-01"></a>
#### OUT-01 · Result card and rating · P0 Launch · size S

**Why.** WorkBuddy's Artifacts sheet lists files with share and upload buttons. The result is the unit of work (HN, 11-09), so the end of a task is a card, not a chat paragraph.

**How.**

1. When a task finishes, the steps collapse to "4 steps · 1 min 12 s · 9 credits" and a **result card** appears: page-1 preview image of the main file, its name, type and size, the one-line headline, and buttons **Open**, **Share**, **Ask for changes**.
2. Secondary files as rows under it (icon, name, size, share).
3. A quiet "How was this?" with five stars; one to three stars opens an optional comment field and a "Redo it" shortcut (RUN-09).

**What the best apps do (Mobbin, iOS and web).** Manus shows the document inline as a card, "Task completed", "How was this result?" stars and an optional comment with Skip/Submit. Bevel ends a run with a tappable result card ("30-Minute Full Body Foundation, 8 exercises, 18 sets"). Grok Bot shows the file as a chip with name and size.

- [Manus (web): document card, "Task completed" and star rating](https://mobbin.com/screens/e9e539af-f2c1-46e8-893d-c2d39082600b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Manus (web): slide cover preview with rating and optional comment](https://mobbin.com/screens/e47673eb-4ae7-4313-af97-5a7461b8f366?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Bevel: result card after the thinking steps](https://mobbin.com/screens/190268cc-f8d8-4ad6-aa2f-af64e5fd7177?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Grok Bot: file chip "week-meal-prep.md 3.1 KB" in the conversation](https://mobbin.com/screens/835891dd-01b9-479b-8f61-77d20dbbce0f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- The server renders a PNG of page 1 (PDF via `pdf-to-img`/`pdfjs`, DOCX via its PDF twin, XLSX via a rendered HTML table, PPTX via slide 1 image from the renderer's own layout).

**Watch:** Result rating, card → open rate

<a id="out-02"></a>
#### OUT-02 · Document and PDF viewer · P0 Launch · size M

**Why.** The file has to look right on the phone before it gets forwarded. Genspark reviewers complain exports to Word and PDF come out "misaligned" (02-20).

**How.**

1. Full-screen viewer: file name with a chevron (rename, version history, info), page pill "1 of 4", pinch zoom, and a bottom bar **Share**, **Ask for changes**, •••.
2. PDF renders natively. DOCX opens as its PDF twin (generated together) with a note "Showing a preview. The Word file is what you'll share."
3. Markdown renders as styled text with a "Copy all" button (Claude reviewer, 11-11: "always support simple select all and copy all").

**What the best apps do (Mobbin, iOS).** Viewers put the file name on top, a page pill, and a bottom bar with Share (Freeform; Satispay stacks Share, Download, Print). Withings frames sharing as "Here's what you will be sharing. Tap to zoom in."

- [Freeform: file name, page pill, Preview and Share](https://mobbin.com/screens/d767e9ff-9188-4300-acd8-e76760fb0a25?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Satispay: export preview with Share, Download, Print](https://mobbin.com/screens/0f78d64c-f57e-4c3e-839c-6b022bff3440?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Download the file to the `expo-file-system` cache, then render PDFs with `react-native-pdf` (needs a dev build, not Expo Go). Use QuickLook through `react-native-file-viewer` as the fallback for any other type.

**Watch:** Open → share rate

<a id="out-03"></a>
#### OUT-03 · Spreadsheet and table viewer · P0 Launch · size M

**Why.** Tables are WorkBuddy's most-shown output (the comparison table with copy, download, expand and share), and the receipts-to-expense-sheet task is our first-session demo.

**How.**

1. Inline in the result: the first 8 rows as a native table with a sticky header and horizontal scroll, plus **Expand**.
2. Expanded: sheet tabs at the bottom, frozen first column, tap a cell to see its full value and formula, totals row highlighted.
3. Actions: **Share .xlsx**, **Share .csv**, **Copy as text** (tab-separated, pastes into Notes or Sheets).

**What the best apps do (Mobbin, iOS).** In-chat tables are bordered grids under a heading with a "Used 1 tool" chip (Public); wide tables scroll sideways inside the chat (MLS).

- [Public: inline table after "Used 1 tool"](https://mobbin.com/screens/90c5158a-0e7e-48de-962f-4f041871c69c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [MLS: wide table scrolling inside the conversation](https://mobbin.com/screens/e48df8e8-d5e8-4c56-970b-d5b34ffbc2d8?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- The server returns the table JSON alongside the `.xlsx` so the app renders natively without parsing Excel. Use `FlashList` for rows.

**Watch:** Open → share rate for XLSX

<a id="out-04"></a>
#### OUT-04 · Slide deck viewer · P1 Parity · size M

**Why.** "Slides Creation" is WorkBuddy's first home chip; Manus and Genspark sell "boardroom-quality slides". Decks are the most expensive output, so they come after the P0 loop is solid.

**How.**

1. Slides as a vertical list of 16:9 cards with "3 / 10" counters; tap for full-screen landscape with swipe.
2. **Change theme** (three house themes) re-renders without re-running research.
3. Share as `.pptx` or PDF.

**What the best apps do (Mobbin, iOS).** Manus shows each slide as a card with a counter and a floating "Change theme" button; Glassdoor pages a document with arrows and "1 / 4".

- [Manus: slide cards with counters and Change theme](https://mobbin.com/screens/f1d93ebc-3d48-411e-a324-a652cdb7c531?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Glassdoor: paged document preview with "1 / 4"](https://mobbin.com/screens/2b96448c-dde9-41ea-8939-2e85d9257138?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- `pptxgenjs` with three templates; the renderer also writes PNG per slide for the viewer.

**Watch:** Deck tasks per Pro user, theme changes per deck

<a id="out-05"></a>
#### OUT-05 · Research report with sources · P0 Launch · size M

**Why.** "Deep research — a structured report with sources and recommendations, in minutes" is WorkBuddy's first "What you get" line. Sources are what make a report forwardable.

**How.**

1. Report view (from the PDF's document JSON): title, "Researched 28 Nov · 14 sources · 6 min read", a collapsible contents list, sections with inline numbered citations.
2. Tapping a citation opens a **Sources** sheet scrolled to that source: publisher, title, the quoted passage, and **Open page**.
3. The PDF carries the same numbered sources at the end.

**What the best apps do (Mobbin, iOS).** Comet puts source chips inline ("morningstar +2") under "1 step completed"; Raycast uses circled numbers and a numbered Sources sheet; HYPE's sheet shows publisher, title and snippet. Finimize shows a long report with byline, read time and a numbered contents list.

- [Comet: sections with inline source chips](https://mobbin.com/screens/0a584c18-4690-4661-9a0d-d7b33917bee8?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Raycast: inline numbers and a numbered Sources sheet](https://mobbin.com/screens/43397bb3-caf7-4faa-b20e-e0ccbab0a579?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [HYPE: Sources sheet with publisher, title and snippet](https://mobbin.com/screens/4ab94a70-e75e-41c0-a0ca-90fde4edfd6d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Finimize: long report with read time and contents](https://mobbin.com/screens/6aef933a-e3de-4ae3-bd63-c06cdb6e99af?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Every claim the writer makes must carry a `sourceIds[]`; the validator rejects a section with factual sentences and no source. Store the quoted passage with each source at fetch time.

**Watch:** Source taps per report, report share rate

<a id="out-06"></a>
#### OUT-06 · Share and export · P0 Launch · size S

**Why.** A China reviewer (10-22) had to route files "through WeChat to get them onto the phone". On our app the file is already on the phone; sharing should be one tap to Mail, Messages, WhatsApp, Slack or Files.

**How.**

1. **Share** opens a small sheet first: format choice when there are several (XLSX / CSV / PDF), and "Share a link instead" (read-only web link, revocable in Files).
2. Then the system share sheet with the file attached and a sensible filename ("Expenses-Nov-2026.xlsx").
3. "Save to Files" is a row in the first sheet for people who don't know the system one.

**What the best apps do (Mobbin, iOS).** Withings shows a "Review your Report" preview with Close and Share; Satispay offers Share, Download and Print as separate buttons; the system share sheet lists apps and actions (Blackbird).

- [Withings: "Review your Report" with Close and Share](https://mobbin.com/screens/dd65c67f-9b15-41fa-8e33-6c7fe30a70c6?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Satispay: Share, Download and Print](https://mobbin.com/screens/0f78d64c-f57e-4c3e-839c-6b022bff3440?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Blackbird: system share sheet (structure only)](https://mobbin.com/screens/86b8f2db-1535-45ef-ace9-3a49f6fbf59b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- `expo-sharing` with the downloaded local file; links via `POST /v1/files/:id/link`, served from the API with no login and `noindex`.

**Watch:** Shares per delivered file

### Tasks & files

One list of everything the agent is doing or has done, the same on every device.

<a id="task-01"></a>
#### TASK-01 · Home task list: Needs you, Running, Recent · P0 Launch · size M

**Why.** "所有人都在评论区反映手机端和电脑端任务不同步问题" (everyone reports phone and desktop tasks not syncing; WorkBuddy China review 10-22). Ours has one source of truth on the server.

**How.**

1. Under the composer on Home, three sections:
   - **Needs you** (accent colour, count badge on the tab): questions and approvals with inline answer buttons.
   - **Running**: title, current step, elapsed time, small progress ring.
   - **Recent**: title, file-type icon of the main output, one-line headline, relative time, star for favourites.
2. Search field on pull-down: searches task titles, prompts and file names (server-side).
3. Filter chips above Recent: All · Favourites · Scheduled · Failed.
4. Swipe a row: Favourite, Archive.

**States and edge cases.**

- Empty (new user): the three starter cards from ACT-06 instead of the sections.
- Offline: cached list with an "Updated 10:42" line.

**What the best apps do (Mobbin, iOS and web).** Manus's iOS home is a task list with All / Favorites / Scheduled chips, a last-message preview, time, star and a floating new-task button; its web sidebar filters All, Non-project, Favorites, Scheduled, Shared. Cursor's All Agents groups Drafts and Recents with status words (Draft, Open, Closed). Muse lists actions under Today with status lines.

- [Manus: task list with filter chips, search and new-task button (flow)](https://mobbin.com/flows/d1337117-d729-4021-9f01-25df66f15855?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Manus (web): task filter menu](https://mobbin.com/screens/f5063f09-bba7-4e45-ba8d-2470c7907eec?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Cursor: All Agents with Drafts, Recents and status words](https://mobbin.com/screens/efbfc13c-60c9-44e7-85a8-4e6fb8f5dc84?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Muse: Today list with an in-progress task sheet](https://mobbin.com/screens/e1abc323-7bcd-408e-b883-5ddb143b7b06?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- `GET /v1/tasks?status=…` with cursor paging; refresh on focus and on any push. Cache in `expo-sqlite`.

**Watch:** Return visits per week, Needs-you items older than 1 hour

<a id="task-02"></a>
#### TASK-02 · Files library · P1 Parity · size M

**Why.** WorkBuddy added a library "to manage outputs and documents" (v1.3.0) and its Artifacts sheet has batch actions. People come back for the file, not the task.

**How.**

1. Files tab: search bar, type chips (All · PDF · Word · Excel · Slides · Images · Uploads), sort (Recent, Name).
2. Rows: type icon or thumbnail, name, the task it came from, date, size. Tap opens the viewer (OUT-02 to OUT-04).
3. Select mode: share several, delete, revoke links.

**What the best apps do (Mobbin, iOS).** Perplexity's "Your artifacts" filters by output type (Deep research report, DOCX, PDF, XLSX, PPT…) with search at the bottom; Slack's Files has All / Created by you / Shared with you; Google Drive filters search by Type with a sheet.

- [Perplexity: artifacts with a type filter menu](https://mobbin.com/screens/d19658ae-a6c6-4ce3-9771-8e624a121861?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Slack: Files with ownership chips and a type filter](https://mobbin.com/screens/3f150aac-2a62-48aa-9791-022f2f5a2250?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Watch:** Files reopened per week

<a id="task-03"></a>
#### TASK-03 · Projects · P2 Edge · size M

**Why.** WorkBuddy added Projects in v1.1.0; Manus has projects with instructions and files. Repeat work (one client, one property) needs shared context.

**How.**

1. A project has a name, instructions ("Always use our logo and AUD"), pinned files, and its tasks.
2. New tasks started inside a project inherit its instructions and files; the plan sheet shows "Using project: Smith & Co".

**What the best apps do (Mobbin, iOS and web).** Manus's project page has an Instructions card, a Files card and a task list ("Your tasks stay private unless shared"); Brainly pins the attached document above the composer as the reference.

- [Manus (web): project with instructions, files and tasks](https://mobbin.com/screens/ff7034c2-0b45-4786-9264-d4c23716275a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Brainly: reference document pinned above the composer](https://mobbin.com/screens/4e5d56a8-3cb4-4ca6-8cc0-d4c7d05a29cd?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Watch:** Tasks per project

### Scheduled

Turn a task that worked into one that runs itself. WorkBuddy gives scheduled tasks a whole tab.

<a id="auto-01"></a>
#### AUTO-01 · Repeat this task · P1 Parity · size M

**Why.** A weekly status report or Monday market brief gives people a reason to come back without typing. A China reviewer (05-27) asked to turn a good task into a fixed workflow.

**How.**

1. On any finished task: **Repeat this** → sheet: frequency (Daily, Weekly, Monthly), day chips, time, timezone shown ("Every Monday at 8:30 · Singapore time"), estimated credits per run and per month ("~45 per run · ~180 a month").
2. The agent can also offer it: after a weekly-sounding task, a card "Want this every week?" with **Every Monday** / **Just this once**.
3. Each run creates a new task linked to the schedule, with the same push and result card.

**What the best apps do (Mobbin, iOS).** Grok Bot creates a routine from chat and lists it as "Weekly meal prep" with "Every Sunday at 8:41 AM" under it; Saturn asks "Want me to make it a weekly thing?" with two quick replies; Muse drops a "Daily Gmail morning summary · Scheduled task" card with "View scheduled task".

- [Grok Bot: creating a routine from chat (flow)](https://mobbin.com/flows/83c1109a-c769-49aa-9d0a-6bba10d28ed0?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Saturn Calendar: "make it a weekly thing?" quick replies (flow)](https://mobbin.com/flows/e88f1622-ba5c-4273-8932-9a434fe7d5ba?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Muse: scheduled-task card in chat (flow)](https://mobbin.com/flows/e2e83b76-ab77-401f-852d-2d4518045326?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Store a simple rule (`freq`, `byDay`, `time`, `tz`); a minute cron in the API enqueues due runs. Skip a run (and notify) if credits are short.

**Watch:** Share of paying users with a schedule

<a id="auto-02"></a>
#### AUTO-02 · Scheduled list and run history · P1 Parity · size S

**How.**

1. Repeat tab: each schedule as a card with title, rule, next run ("Next: Mon 8:30"), last result chip (✓ or ✕) and a pause toggle.
2. Tap: run history (date, status, credits, open file), **Run now**, **Edit**, **Delete**.
3. Empty: "Nothing on repeat yet. Open a finished task and tap Repeat this."

**What the best apps do (Mobbin, iOS and web).** Grok Bot's agent settings list Routines with an "Add routine" row; Manus puts Scheduled tasks in the profile sheet and a Scheduled filter on the task list.

- [Grok Bot: Routines section in agent settings (flow)](https://mobbin.com/flows/83c1109a-c769-49aa-9d0a-6bba10d28ed0?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Manus (web): Scheduled filter on the task list](https://mobbin.com/screens/f5063f09-bba7-4e45-ba8d-2470c7907eec?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Watch:** Scheduled runs opened, schedules paused

### Account & credits

Make money visible and trust easy to check.

<a id="acc-01"></a>
#### ACC-01 · Me tab and help · P0 Launch · size S

**How.**

1. Top card: plan name, credits balance with a bar ("1,210 of 1,500 · renews 12 Dec"), **Upgrade** or **Manage**.
2. Rows: Usage & credits (ACC-02) · Invite friends (GRO-01) · Language (ACT-08) · Notifications · Data & privacy (ACC-05) · Help & feedback · Terms · Privacy · Sign out.
3. Help & feedback: five short answers (How credits work, Why a task failed, Refunds, Cancel a subscription, Delete my data) and **Contact us** (prefilled email with app version, user id and the last task id).

**What the best apps do (Mobbin, iOS).** Manus's profile sheet stacks a plan card (Free · Upgrade · Credits 300) over rows for Share with a friend, Scheduled tasks, Knowledge, Mail Manus, Data controls, Connectors, Account, Language and Appearance.

- [Manus: profile sheet with plan, credits and settings rows (flow)](https://mobbin.com/flows/cb7e118d-f8c2-408b-bb91-915450577ef3?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Watch:** Support tickets per 1,000 users

<a id="acc-02"></a>
#### ACC-02 · Credits pill and usage ledger · P0 Launch · size M

**Why.** "it doesn't even let you know when your credits will end" (Manus review, 07-27); "you have to go and look at your credits to see how many are used each time" (Genspark, 03-11); WorkBuddy's phone app didn't show credits (China review, 08-17).

**How.**

1. Credits pill on Home and the task screen ("✦ 1,210"). It animates down when a task charges and up (green) on a refund.
2. Every task shows its cost on the task screen and in the list: "9 credits", "Refunded".
3. Usage screen: balance split (Monthly 1,210 of 1,500 · Packs 600 · Starter 0), renew date, and a ledger grouped by day: task title, −credits; refunds and grants in green with a reason.
4. A low-balance warning at 15%: banner "120 credits left · renews in 6 days" with **Get more**.

**What the best apps do (Mobbin, iOS).** Manus's Usage screen splits credits by source and lists every task with its cost ("−162") including "This task has been deleted +0"; Perplexity's "Usage and Credits" shows plan, purchased and bonus credits, a total bar and per-session costs, plus "Turn on Auto-refill".

- [Manus: Usage with split balance and per-task ledger](https://mobbin.com/screens/b3d70466-76e7-4b79-8826-062591d623d6?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Perplexity: Usage and Credits with breakdown and session table](https://mobbin.com/screens/701331f1-0613-4b0a-9630-afbe8883e1fd?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Manus: credits pill in the new-task header](https://mobbin.com/screens/076c5495-0a54-467a-82ea-defe2c64c016?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Mimo: credits pill above the composer](https://mobbin.com/screens/bbdd642e-f639-4c04-bfe8-a8b22cfd0bc2?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- `credit_ledger` is append-only; balance is a sum, cached on the user row and updated in the same transaction. Holds are ledger rows of type `hold` that are released or converted.

**Watch:** Billing tickets, "where did my credits go" tickets

<a id="acc-03"></a>
#### ACC-03 · Out of credits · P0 Launch · size S

**How.**

1. Triggered from the plan sheet when the estimate is above the balance, or by the low-balance banner.
2. Sheet: "This task needs ~45 credits. You have 20." Options in order: on Free, **Plus · $9.99/month · 1,500 credits** (and Pro); on Plus, **Pro**; for everyone, **600 credits · $4.99** (never expire). "Run it on Fast for ~25" when Fast would fit.
3. After purchase, return to the plan sheet with Start enabled.

**What the best apps do (Mobbin, iOS).** Manus's upgrade sheet sells a credits-per-month dropdown on the plan card ("8,000 credits / month") with an annual toggle; X/Grok puts the limit message and an Upgrade card inline in the reply; CapCut sells credit packs in a grid with the price on the Buy button.

- [Manus: "Upgrade your plan for instant full credits"](https://mobbin.com/screens/5323e916-eb68-4aeb-88d4-9b991721bc0b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [X/Grok: usage-limit card inline in the answer](https://mobbin.com/screens/ec331ba6-f66b-4870-8299-079aba04b269?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [CapCut: credit packs grid with price on the Buy button](https://mobbin.com/screens/041081ca-4562-487a-b6d4-e718965c0281?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- RevenueCat offering `out_of_credits`; the consumable `credits_600` is granted by the server on `NON_RENEWING_PURCHASE`.

**Watch:** Out-of-credits → purchase rate

<a id="acc-04"></a>
#### ACC-04 · Subscription management and restore · P0 Launch · size S

**How.**

1. Me → plan card → **Manage**: current plan, renew date, price, "Change plan" (Plus ⇄ Pro), **Restore purchases**, and **Manage in App Store** (opens the system subscription page).
2. After cancel: plan stays until the end date; banner "Plus ends 12 Dec. Your files stay yours."
3. On expiry: back to Free; all tasks and files stay readable; running schedules pause with a notice.

**What the best apps do (Mobbin, iOS).** Claude's plan screen shows the billing choice, what's included and "Limits apply"; every paywall in the references carries Restore in the footer.

- [Claude: plan card with billing choice and inclusions](https://mobbin.com/screens/f9f3aa7f-0066-4a51-bb84-0eeb438b9fd0?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- RevenueCat Customer Center for cancel and refund-request flows; one `useEntitlement()` hook reads `pro || plus`.

**Watch:** Restore success, refund requests

<a id="acc-05"></a>
#### ACC-05 · Data, privacy and delete account · P0 Launch · size M

**Why.** People hand an agent invoices, CVs and client data. WorkBuddy's label links contact info, user content and identifiers to the user; its docs pitch "enterprise-grade security". We make the controls visible on the phone. App Review requires in-app account deletion (5.1.1(v)).

**How.**

1. Data & privacy screen: a plain-language card ("Your files are used only to do your tasks. We don't train models on them. Public web pages may be read by low-cost models; your own files are only processed by OpenAI models, through our model provider OpenRouter."), then rows:
   - **Download my data** (ZIP of tasks and files by email link).
   - **Auto-delete files after** 30 / 90 days / Never.
   - **Delete all tasks and files**.
   - **Delete account**: sheet that lists what will be deleted (tasks, files, schedules, credits), says the App Store subscription must be cancelled separately with a button to do it, and asks the user to type DELETE.

**What the best apps do (Mobbin, iOS).** Muse's Data controls offer "Download your agent data" and a reset sheet that lists what will be permanently deleted and requires typing the agent's name; Grok groups red delete rows (conversations, media, account) under toggles with long explanations.

- [Muse: data controls and a type-to-confirm reset sheet](https://mobbin.com/screens/73dfc6d4-98a2-4af9-9f51-f3daa1a699be?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Grok: Data Controls with red delete rows](https://mobbin.com/screens/cab4bc1e-f350-4b45-9830-4c94ba990ff4?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Deletion is a job: remove object-storage files, rows and push tokens, then the auth identity. Keep only the anonymised ledger totals needed for tax.

**Watch:** Delete requests completed in-app, privacy tickets

<a id="acc-06"></a>
#### ACC-06 · Memory and preferences · P2 Edge · size M

**Why.** "不同对话之间的记忆不能共享" (memory isn't shared across conversations; WorkBuddy China review 05-27).

**How.**

1. Me → Memory: toggle "Remember my preferences across tasks"; a list of saved facts ("Currency: AUD", "Company: Smith & Co", "Prefers one-page summaries"), each editable or deletable; **Clear all**.
2. The plan sheet shows "Using 2 saved preferences" with a link.

**What the best apps do (Mobbin, iOS).** Claude has "Generate memory from chat history" and "View your memory" ("Updated 12 hr ago"); Booking.com has a toggle plus "Manage AI memories (view and delete)".

- [Claude: memory toggle and view-your-memory row](https://mobbin.com/screens/4f79178a-756d-4a75-89aa-f8d88cd46c49?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Watch:** Clarifying questions per task (lower is better)

<a id="acc-07"></a>
#### ACC-07 · Connectors (Google Drive first) · P2 Edge · size L

**Why.** WorkBuddy and Manus connect Gmail, Drive, Notion and more. Read-only Google Drive is the useful, lower-risk first step: it reaches desktop files without a desktop app.

**How.**

1. Me → Connectors: rows with logo, name and one line ("Google Drive" over "Use your Drive files in tasks"), **Connect** or "Connected · user@gmail.com".
2. In ASK-02, a **From Google Drive** row opens a Drive picker.
3. Later: Gmail drafts (never send without RUN-06 approval), Notion pages.

**What the best apps do (Mobbin, iOS).** Superlist lists integrations with a one-line benefit and "1 account connected" in green; Shop's "Connect an account" sheet has a + per provider; Fabric's connector page explains capabilities under a Connect button; Muse offers "Connect your apps" (Gmail, Calendar) during setup.

- [Superlist: integrations with one-line benefits](https://mobbin.com/screens/8aa2edd9-f7be-4ac7-8822-dbf79e328736?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Fabric: Google Drive connector page with capabilities](https://mobbin.com/screens/7c750b3e-5c52-45f0-8784-66943a06ba06?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Grok Bot: daily tools grid during onboarding](https://mobbin.com/screens/ded9ba6d-ad34-4252-9d91-590222e6308e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Google OAuth with the `drive.file` scope (per-file, non-restricted) through the Google Picker; avoid restricted scopes (full Drive, Gmail read) until we can pass Google's security assessment.

**Watch:** Tasks using a connector

### Growth

<a id="gro-01"></a>
#### GRO-01 · Invite friends for credits · P1 Parity · size S

**Why.** WorkBuddy's changelog added "Invite-a-friend credit rewards" (5.5.0); Manus offers 500 credits each.

**How.**

1. Me → Invite friends: "Give 200 credits, get 200 credits." Personal link with **Copy** and **Share**, a count ("2 friends joined · 400 credits earned"), and terms ("Credited after their first finished task. Up to 10 a month.").
2. A gentle prompt after a 5-star rating: "Know someone who'd use this?"

**What the best apps do (Mobbin, iOS and web).** Manus: "Invite to get credits" over "Share your invitation link with friends, get 500 credits each" with link, email invite and history; Fable: "Give $5, get $5", Copy and Share, a copied toast and available credits.

- [Manus: invite screen with link, email and history](https://mobbin.com/screens/679a5e09-2b3a-4efd-82a9-3f8e0ae3ce13?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Fable: give-get offer with Copy and Share](https://mobbin.com/screens/fc4ee19b-f6e7-4943-a456-96e0d5ef806a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Manus (web): "Share Manus with a friend" and "Get 500 credits each" in the sidebar](https://mobbin.com/screens/fe0f286d-f6f1-4f7e-a0f5-f77151fa0264?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Grant after the invitee's first `done` task, so fake sign-ups earn nothing. One device per invite.

**Watch:** Invites sent, invited sign-ups that deliver a first file

<a id="gro-02"></a>
#### GRO-02 · Share a task as a template · P2 Edge · size S

**How.**

1. On a finished task: **Share as template** → preview card (title, what it makes, the prompt with personal details removed by the model and shown for review) → link.
2. The link opens a web page with the template and an App Store button; in the app it opens ASK-05 prefilled.

**What the best apps do (Mobbin, iOS).** ChatGPT's "Share prompt template" sheet ("Anyone with link can view") shows the template card with an edit button and Copy link / Messages / Email / More.

- [ChatGPT: share prompt template sheet](https://mobbin.com/screens/f8fc92b3-6c92-4905-96a8-fe350eca547d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Watch:** Installs from shared templates

## Data model

Server-side Postgres is the source of truth; the app caches in SQLite for offline reading.

| Entity | Key fields | Notes |
|---|---|---|
| `user` | id, email, apple_sub, google_sub, locale, timezone, work_type, plan, credit_balance, starter_left, first_task_done | Plan mirrors RevenueCat via webhook |
| `task` | id, user_id, title, prompt, mode, template_id, project_id, status, created_at, finished_at, favourite, schedule_id | Status drives Home sections |
| `task_run` | id, task_id, version, plan_json, estimate_low, estimate_high, held, charged, refunded, failure_reason | One per Start or follow-up |
| `step` | run_id, idx, title, kind, status, detail, started_at, ended_at | Streams as SSE events |
| `tool_call` | step_id, tool, input_json, output_ref, cost_credits | Feeds RUN-10 replay |
| `question` / `approval` | run_id, prompt, options_json, default, answer, decided_at, deadline_at | Needs-you items |
| `file` | id, user_id, task_id, run_id, kind (upload or output), name, mime, size, storage_key, preview_key, link_token | Signed URLs only |
| `source` | run_id, url, title, publisher, quote, fetched_at | Citations in OUT-05 |
| `schedule` | id, task_id, freq, by_day, time, tz, paused, next_run_at | Cron enqueues runs |
| `credit_ledger` | user_id, at, delta, kind (grant, hold, charge, release, refund, pack, referral), run_id | Append-only |
| `template` | id, locale, category, title, subtitle, prompt, inputs_json, outputs_json, sample_file_ids | Server data, editable without a release |
| `push_token` | user_id, expo_token, live_activity_token, platform | |
| `referral` | code, inviter_id, invitee_id, credited_at | |

## Risks and decisions

| Risk or decision | Why it matters | Recommendation |
|---|---|---|
| Desktop control | WorkBuddy's headline feature, now in Manus 2.0 too | Don't build it. Cloud tasks plus share sheet, Files picker, and P2 upload link and email-in cover most "my files" needs. Revisit only if more than 30% of tasks ask for local files |
| Free first task cost and abuse | Each free task costs us $0.01 to $0.12 | One per identity and device (DeviceCheck), 100-credit cap, starters favour cheap tasks |
| Credit estimate accuracy | The plan-sheet promise fails if actual cost lands outside the range | Deterministic estimate table, budget guard, weekly calibration; anything over the high end needs RUN-06 approval |
| File quality | Bad XLSX or PPTX makes the wedge look cheap | Model writes JSON, code renders from tested templates; preview before share |
| Web access | Sites block agents (HN 11-25: Chewy) and robots.txt varies | Respect robots.txt, use search snippets when a page blocks, say which sources failed |
| Prompt injection | Pages and files can carry instructions | No outbound actions in P0, fenced tool output, approvals for spending and personal files |
| China storefront | Generative-AI services in China need filings | Exclude mainland China from distribution (*inferred*) |
| Model providers and privacy | Some users won't want their files on Chinese-hosted models | Route user files only to OpenAI models; DeepSeek only for public web pages; say so in ACT-04 and ACC-05 |
| App Review | Sign in with Apple, account deletion, subscription disclosures, AI content | Apple sign-in first, delete in app, full price and renewal terms on the paywall, report-a-problem on results |
| Name | "Offload AI" exists on the App Store | Rename before submission |

## How this was researched

- **WorkBuddy.** US and China App Store lookups and store pages (IAP lists, full version history, 10 newest reviews each), the six US screenshots, workbuddy.ai docs (Quick Start, Pricing, Remote Control, Changelog), Tencent News (05-28, 10-30), a Tencent Cloud developer guide (07-10), Developers Digest (10-16). See [teardown.md](teardown.md).
- **Last 30 days.** Done by hand because the `/last30days` engine isn't installed: App Store reviews, Hacker News Algolia, and extended web search. Reddit returned 403, so Reddit is only cited through search snippets or articles. See [last-30-days.md](last-30-days.md).
- **Competitors.** Eight US App Store listings through the iTunes Search and Lookup APIs and store pages. See [competitors.md](competitors.md).
- **Models.** OpenRouter's public model list, read 2026-11-28 (ids and per-million-token prices). Only OpenRouter works in this environment (the injected key is an OpenRouter key), so every model in the spec is an OpenRouter id, including voice (audio-input models) and images.
- **Mobbin MCP.** 35 searches (29 screen searches, 6 flow searches; iOS except two web checks). WorkBuddy and Tencent's apps are not indexed; Manus is, on iOS and web. 94 items (82 screens, 12 flows) saved to the collection [Offload flows (WorkBuddy rival)](https://mobbin.com/collections/d27e2fa2-14e9-4385-9fb6-a0d1af6066cc/mobile/screens?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp). Every saved item has a flow-ID comment from `add_comment`; one burst of 20 calls was rate-limited ("Too Many Requests") and redone in smaller batches. Raw notes, with every reference and the searches that came up short, are in [mobbin-references/](mobbin-references/).
- **Limits.** Mobbin shows static screens, so Live Activity animation, timing and App Review outcomes can't be seen. Mobbin preview images expire 30 days after retrieval; the Mobbin page links don't. Download and revenue numbers are the user's chart-tool estimates.
