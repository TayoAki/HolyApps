# Kept server

The backend for **Kept**, the sermon-notes app in `../mobile`. It takes a recorded sermon (an upload or a link), transcribes it with timestamps, finds the Scripture, and turns it into study notes, flashcards, a quiz and a six-day "Sermon Week" plan. It also serves Bible-study chat, passage studies, typed-note tidying and a daily devotional.

The API contract lives in [`src/contract.ts`](src/contract.ts), an exact copy of `mobile/src/api/contract.ts`. Two rules from it shape everything here:

- **References only, never verse text.** The model returns references; the app shows verse text from its own Bible database.
- **Every reference is validated** against canonical chapter and verse counts (66 books, Protestant order, KJV versification) before it leaves the server.

Stack: Node 22, TypeScript (strict, ESM), Hono on `@hono/node-server`, zod, the official `openai` SDK for both OpenAI and OpenRouter, ffmpeg, vitest.

## Quick start

Requirements: Node 22.12 or newer and `ffmpeg`/`ffprobe` on the `PATH`.

```bash
cd server
npm install
cp .env.example .env        # add OPENROUTER_API_KEY and OPENAI_API_KEY
npm run dev                 # http://localhost:8787
curl localhost:8787/health  # {"ok":true,"version":"0.1.0"}
```

Behind an HTTPS proxy (for example a sandboxed dev container), start Node with `NODE_USE_ENV_PROXY=1` so its built-in `fetch` uses `HTTPS_PROXY`.

| Script | What it does |
|---|---|
| `npm run dev` | Runs `src/index.ts` with reload (tsx). Reads `.env`. |
| `npm run build` | Compiles to `dist/`. |
| `npm start` | Runs `dist/index.js`. |
| `npm test` | Unit and route tests (vitest). Needs ffmpeg; makes no network calls. |
| `npm run typecheck` | `tsc --noEmit` over source, tests and scripts. |
| `npm run gen:canon` | Regenerates `src/bible/canon.json` from the `bible-kjv` devDependency. |
| `npm run smoke` | End-to-end check against a running server with real APIs (see [Testing](#testing)). |

## Models

**Language model:** `anthropic/claude-sonnet-5.5` through OpenRouter (`LLM_PROVIDER=openrouter`). On 2026-11-28 it was the newest Claude Sonnet-class model in OpenRouter's model list, and it supports strict JSON-schema output, which the server relies on. If an OpenRouter call fails (outage, quota, auth) and `OPENAI_API_KEY` is set, the call is retried once on OpenAI with `gpt-6.2-sol` (OpenAI's Nov 2026 general model in the same price tier). To re-check what's newest:

```bash
curl -s https://openrouter.ai/api/v1/models | jq -r '.data[] | select(.id|test("^anthropic/claude-sonnet")) | "\(.created) \(.id)"' | sort -r | head -3
```

**Transcription:** the app syncs the transcript to audio, so segment timestamps are required.

- Default: OpenAI `whisper-1` with `response_format=verbose_json` and segment timestamps. On the current OpenAI API it is the only file-transcription model that returns them: the recommended `gpt-transcribe` rejects `verbose_json` (tested), and the `gpt-4o-*-transcribe` models return JSON text only.
- **OpenAI shuts down `whisper-1` on 2027-02-26.** Before then, switch to `TRANSCRIBE_PROVIDER=openrouter` with `TRANSCRIBE_MODEL=openai/whisper-large-v3` (open-weights Whisper v3, served by DeepInfra, Together or Groq through OpenRouter's OpenAI-compatible endpoint). It returns the same `verbose_json` segments; it is not affected by the OpenAI shutdown and it costs about a tenth as much. Tested here with real audio.
- Any model that cannot return segments fails loudly (`transcription_failed`, logged as `no_timestamps`) instead of producing fake timings.

## Environment variables

See [`.env.example`](.env.example) for every variable with comments. The important ones:

| Variable | Default | Purpose |
|---|---|---|
| `OPENROUTER_API_KEY`, `OPENAI_API_KEY` | none | Provider keys. |
| `LLM_PROVIDER` / `LLM_MODEL` | `openrouter` / `anthropic/claude-sonnet-5.5` | Notes, cards, chat, study, devotional. |
| `LLM_FALLBACK`, `LLM_FALLBACK_MODEL` | `true`, `gpt-6.2-sol` | One retry on OpenAI when OpenRouter fails. |
| `TRANSCRIBE_PROVIDER` / `TRANSCRIBE_MODEL` | `openai` / `whisper-1` | See [Models](#models). |
| `TRANSCRIBE_CHUNK_SECONDS` | `600` | Chunk length. 10 min of 32 kbps mono MP3 is about 2.4 MB, well under the 25 MB upload limit (and short enough for OpenRouter's 60 s upstream timeout). |
| `TRANSCRIBE_OVERLAP_SECONDS` | `2` | Overlap between chunks, de-duplicated when merging. |
| `JOB_CONCURRENCY` | `2` | Jobs processed at once per instance. |
| `JOB_TTL_HOURS` | `24` | How long finished jobs (and transcripts) stay in memory. |
| `MAX_AUDIO_MINUTES` / `MIN_AUDIO_SECONDS` / `MAX_UPLOAD_MB` | `180` / `60` / `300` | Audio limits. |
| `REVENUECAT_SECRET_KEY`, `ENTITLEMENT_ID` | none, `premium` | Subscription check. Unset means dev mode. |
| `MAX_AUDIO_HOURS_PER_WEEK` | `10` | Rolling 7-day audio cap per user. |
| `CHAT_REQUESTS_PER_MINUTE` / `AI_REQUESTS_PER_MINUTE` / `JOBS_PER_HOUR` | `12` / `20` / `20` | Per-user rate limits. |
| `ALLOW_YOUTUBE`, `YTDLP_PATH` | `false`, `yt-dlp` | See [YouTube](#youtube-off-by-default). |
| `EXPO_ACCESS_TOKEN` | none | Sent as `Authorization: Bearer` to Expo's push API, if your project requires it. |
| `TMP_DIR` | OS temp dir | Audio is written to `$TMP_DIR/kept-jobs` and deleted after transcription. |
| `CORS_ORIGINS` | `*` | Comma-separated allowed origins. |

## API

All `/v1` routes need the header **`X-App-User-Id`** (the RevenueCat app user id). JSON in, JSON out, except the audio upload. Errors use the contract's `ApiError` shape: `{"error": {"code": "...", "message": "..."}}`, where `message` is written to be shown to the user.

| Method and path | Body | Response |
|---|---|---|
| `GET /health` | | `{ ok: true, version }` |
| `POST /v1/sermons/jobs` | multipart: `file` plus `CreateAudioJobFields` | `202 CreateJobResponse` |
| `POST /v1/sermons/jobs/link` | `CreateLinkJobRequest` | `202 CreateJobResponse` |
| `GET /v1/sermons/jobs/:id` | | `JobStatus` (404 for other users' jobs) |
| `POST /v1/notes/tidy` | `TidyNotesRequest` | `TidyNotesResponse` |
| `POST /v1/study` | `StudyRequest` | `StudyResponse` |
| `POST /v1/chat` | `ChatRequest` | `ChatResponse` |
| `POST /v1/devotional` | `DevotionalRequest` | `DevotionalResponse` |

Status codes: `400 bad_request` (invalid input, unsupported file), `401 bad_request` (missing `X-App-User-Id`), `403 not_subscribed`, `404 not_found`, `413 too_long` (over 180 minutes or 300 MB), `422 too_short` / `unsupported_link`, `429 rate_limited` (with `Retry-After`), `502` when the model or a link fails, `503 server_error` when busy or the subscription check is unavailable.

### Sermon jobs

Uploads accept m4a, mp3, wav, aac, mp4, webm and ogg (checked with ffprobe, not by extension) and are streamed to disk, never held in memory. Length, size and the weekly cap are checked before the job is created, so the app gets those errors straight from the upload.

Stages, in order: `queued` → `fetching` (links only) → `preparing` → `transcribing` → `finding_scripture` → `writing_notes` → `making_cards` → `done` or `failed`. Poll `GET /v1/sermons/jobs/:id` every 2-3 seconds.

- `progress` runs from 0 to 1 and never goes backwards; `etaSeconds` comes from expected stage durations that adapt to what the server measures.
- `transcript` and `durationMs` appear as soon as transcription finishes and stay there even if the notes later fail (`analysis_failed`).
- Errors: `too_short` (under 60 s), `too_long`, `no_speech` (almost no words), `unsupported_link`, `fetch_failed`, `transcription_failed`, `analysis_failed`, `rate_limited`, `server_error`.
- Times are milliseconds from the start of the audio. For a trimmed link import (`startMs`/`endMs`), they count from the start of the original media, so the app can seek in the same file; `durationMs` is the length of the processed part.
- If `pushToken` (an Expo push token) is given, one push is sent when the job ends: "Your notes are ready" / `"<noteTitle>" is ready to review.`, or "We couldn't finish your notes" / "Open the app to try again. Your recording is safe." The payload carries `data.jobId`. A failed push never affects the job.

Pipeline: ffmpeg converts to mono 16 kHz 32 kbps MP3 in one pass and detects silences; the audio is split into 10-minute chunks with boundaries moved into nearby silences and 2 s of overlap; chunks are transcribed in parallel (3 at a time), likely Whisper hallucinations are dropped, and the overlap is de-duplicated at each junction. Scripture is detected by the deterministic parser, then the model writes the notes (call 1) and the cards, quiz and week plan (call 2). Both calls return strict JSON that is checked with zod and retried once with the validation errors, including any invalid references.

### Link imports

| Link | What happens |
|---|---|
| Direct audio or video file (`audio/*`, `video/*`, or a media extension) | Downloaded. |
| Podcast RSS or Atom feed | The newest episode with an audio enclosure is downloaded. |
| Apple Podcasts episode or show page | The public iTunes lookup API gives the episode's audio URL (a show page takes its newest episode). |
| YouTube | `unsupported_link` by default, with a message suggesting the church's podcast feed or an audio file. |
| Spotify, Facebook, Instagram, TikTok, Vimeo, other web pages | `unsupported_link` with a friendly explanation. |

Only public `http(s)` addresses are fetched: hosts that resolve to private, loopback, link-local or metadata addresses are refused, checked again on every redirect, and downloads stop at `MAX_UPLOAD_MB`. To add a source (a church platform, a sermon archive), implement `LinkResolver` in [`src/links/resolvers.ts`](src/links/resolvers.ts) and register it in `LinkResolvers.create`.

### YouTube (off by default)

**Downloading audio from YouTube conflicts with YouTube's Terms of Service**, which do not allow downloading content except where YouTube offers a download option or gives permission. That holds even when a church uploaded its own sermon, and it can put the app's standing with Apple, Google and YouTube at risk. Get legal advice before turning it on, and prefer podcast feeds, which churches publish to be downloaded.

The opt-in path exists for evaluation or for content you have rights to: set `ALLOW_YOUTUBE=true` and install `yt-dlp`. It is not in the Docker image; add the current release binary from the yt-dlp GitHub releases (distribution packages go stale quickly as YouTube changes) and set `YTDLP_PATH` if it is not on the `PATH`. The server shells out to it with no playlists, no live streams, and the same size and duration limits; if the binary is missing, YouTube links still get `unsupported_link`.

### Chat, study and devotional

- **Chat** is a warm, careful Bible-study companion: denomination-neutral unless the user shared a `tradition`, cites references instead of quoting passages, says when it is unsure, and never claims to be a pastor. With `context.kind = "sermon"` it answers from the sermon's summary and transcript first. `verses` holds every reference in the reply, validated.
- **Crisis safety:** a keyword pass over the user's last messages (self-harm, suicide, abuse, intent to harm others) plus the model's own `crisis` flag. Either one switches to a supportive reply that includes resources (in the US, call or text 988; elsewhere, the local emergency number) and sets `safety: true`. If the model is down, a fixed supportive reply is returned rather than an error.
- **Study** returns the `sections` format from the passage text the app sends; cross-references are validated and the passage itself is excluded.
- **Devotional** picks a passage (validated, at most five verses), a 150-250 word teaching, a prayer and one question, cached in memory per (date, translation, language, sermonTheme), with concurrent requests for the same key sharing one model call.

## Scripture references

[`src/bible/parser.ts`](src/bible/parser.ts) reads written and spoken forms: `John 3:16`, `Rom. 8:28-30`, `Romans 8.28`, `Ps 23`, `1Cor 13:4`, `II Kings 2:11`, `Jude 24`, `John chapter three verse sixteen`, `First Corinthians thirteen`, `Romans eight twenty-eight`, `John 3, verses 16 and 17`, `Romans 8:28; 12:1-2`. It avoids everyday words ("my job 5 days", "Mark one thing", "I am 5"), and marks bare chapter mentions of name-like books ("Mark 4") as low confidence, so they count only if the model agrees.

Every reference, from the parser or the model, goes through `validateRef` against [`src/bible/canon.json`](src/bible/canon.json): 66 books with ids, names, abbreviations, chapter counts and verse counts per chapter (31,102 verses). The file is generated by `npm run gen:canon` from the MIT-licensed `bible-kjv` package (counts only, no text) and committed. Ranges that run into the next chapter are clipped to the end of the first one, since a `ScriptureRef` covers one chapter.

## Access control and limits

- Every `/v1` request needs `X-App-User-Id`.
- With `REVENUECAT_SECRET_KEY` set, the server calls `GET https://api.revenuecat.com/v1/subscribers/{app_user_id}` and requires `ENTITLEMENT_ID` to be active (lifetime, unexpired, or in a grace period). Active results are cached 10 minutes; inactive results only 60 seconds, so someone who has just subscribed isn't locked out. During a RevenueCat outage a cached answer up to 24 hours old is used; with none, the request gets `503`.
- Without the key the server runs in **dev mode**, allows every user and logs `startup.dev_mode`.
- Per-user limits: chat requests per minute, other AI requests per minute, jobs per hour, and audio hours per rolling week (a job's audio is refunded if it fails before transcription).

## Privacy

- **Audio is not kept.** Uploads and downloads go to a per-job temp folder. The original is deleted as soon as it has been converted, and the converted audio and chunks are deleted as soon as transcription finishes, or when the job fails. The temp folder is wiped at startup and shutdown too.
- Transcripts and notes live only in memory, for up to `JOB_TTL_HOURS` (24 h) after the job's last update, so the app can fetch them. They are never written to disk.
- Logs are JSON lines with ids, sizes, timings and error codes only: no transcripts, notes, chat messages, push tokens or note titles. User ids are logged as a short hash.
- Third parties: audio goes to the transcription provider (OpenAI, or OpenRouter and the provider it routes to); text goes to the language-model provider (OpenRouter, which routes to Anthropic, or OpenAI as fallback). Their data policies apply. RevenueCat receives the app user id; Expo receives the push token and the note title. For link imports the server downloads from the link's host.

## Deploying on Railway (Docker)

The [`Dockerfile`](Dockerfile) builds on `node:22-slim`, installs ffmpeg from Debian, runs as the unprivileged `node` user under `tini`, and listens on `$PORT` (Railway sets it).

1. Create a service from this GitHub repository and set **Root Directory** to `server`. Railway finds the `Dockerfile` there and builds it.
2. Add the variables from `.env.example` under the service's **Variables**: at least `OPENROUTER_API_KEY`, `OPENAI_API_KEY`, `REVENUECAT_SECRET_KEY`. Don't set `PORT`.
3. In **Settings**, set the healthcheck path to `/health`. Keep **one replica**: jobs, caches and rate limits are in memory, so a second instance would not see the first one's jobs.
4. Generate a public domain and point the app's API base URL at it.

Railway's `railway.json` config-as-code is deprecated (no new services, cutoff 2027-01-01), so this repo configures the service in the dashboard. A redeploy drops in-memory jobs; the app sees `404` for an unknown job and should offer to process the sermon again. To scale out, put `JobStore` ([`src/jobs/store.ts`](src/jobs/store.ts)), the rate limiter and the usage ledger ([`src/access/limits.ts`](src/access/limits.ts)) on Redis or Postgres, and run the queue as a separate worker.

## Testing

`npm test` covers the reference parser and number words, validation and `canon.json`, chunk planning and transcript merging (overlap de-duplication, cut-off words, hallucination filtering), the zod schemas (with compile-time checks that they match `contract.ts`), the LLM retry loop and fallback, RevenueCat caching, rate limits, the SSRF guard, feed parsing, crisis detection, the Expo push (mocked `fetch`), and the HTTP routes, including a full upload through ffmpeg and every job stage with fake model providers.

`npm run smoke`, with the server running, uses real APIs (a few cents): it synthesises a 70-second test sermon with text-to-speech (OpenAI's speech API, or OpenRouter's if the OpenAI key is rejected), uploads it, polls until done, checks that every reference is valid and every timestamp is a transcript segment start, then calls chat, study and devotional once each. The test audio is deleted afterwards. Set `SMOKE_SAVE=/path/result.json` to keep the final job status.

## Layout

```
src/
  contract.ts          API contract (copied verbatim from the app)
  schemas.ts           zod schemas for every request and response
  app.ts, index.ts     Hono routes and middleware, server entry
  deps.ts              wiring (swap implementations here)
  bible/               canon.json, parser, number words, validation
  audio/               ffmpeg wrapper, chunk planning, transcript merging
  transcribe/          OpenAI-compatible transcriber
  llm/                 LLM client (strict JSON, retry, fallback) and prompts
  analysis/            sermon analysis: detection, model calls, assembly
  jobs/                store, queue, pipeline, progress and ETA
  links/               link resolvers, safe fetching, feed parsing
  access/              RevenueCat check, rate limits, audio ledger
  chat/ study/ devotional/ push/
scripts/               gen-canon.ts, smoke.ts
test/                  vitest
```
