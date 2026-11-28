# Pausa server

The backend for **Pausa**, the patient English speaking partner in `../mobile`. It runs one structured model call per learner turn: the turn's audio goes to an audio-input model with the scenario, level, native language and transcript so far, and comes back as JSON with what the learner said (in which languages), whether they had finished, the lifeline, a correction, tasks done and the partner's reply. The reply is voiced with `gpt-audio-mini` and cached. Recaps, hints, translations, pocket cards and custom scenarios go through a cheap text model.

Why not a realtime voice API: the spec planned OpenAI Realtime over WebRTC, but the only working provider here is OpenRouter, which has no realtime API. Doing the turn-taking ourselves puts the patience under our control: the phone's VAD waits 2.2 s (A1–A2) before it sends a chunk, and the model's `complete: false` keeps a mid-thought "I need... um" open so the next chunk is joined to it.

The API contract is [`src/contract.ts`](src/contract.ts), an exact copy of `mobile/src/api/contract.ts` (a test checks they match).

Stack: Node 22, TypeScript (strict, ESM), Hono on `@hono/node-server`, zod, the official `openai` SDK pointed at OpenRouter, ffmpeg, vitest.

## Quick start

Requirements: Node 22.12+ and `ffmpeg` on the `PATH`.

```bash
cd server
npm install
cp .env.example .env        # add OPENROUTER_API_KEY
npm run dev                 # http://localhost:8804
curl localhost:8804/health  # {"ok":true,"version":"0.1.0"}
```

Behind an HTTPS proxy (a sandboxed dev container), start Node with `NODE_USE_ENV_PROXY=1`.

| Script | What it does |
|---|---|
| `npm run dev` | Runs `src/index.ts` with reload (tsx). Reads `.env`. |
| `npm run build` / `npm start` | Compiles to `dist/` / runs it. |
| `npm test` | Route and unit tests with fake models and a fake voice (no network). |
| `npm run typecheck` | `tsc --noEmit` over source, tests and scripts. |
| `npm run gen:catalogue` | One-off: writes `src/content/scenarios.json` from `src/content/seeds.ts` with the authoring model. Review by hand, then copy to `mobile/src/content/scenarios.json`. |

## Endpoints

All `/v1` routes need **`X-App-User-Id`** (the RevenueCat app user id). `X-Ui-Language` (`en`, `es`, `pt-BR`) picks the language of error messages. Errors: `{"error": {"code", "message", "fallback?"}}`.

| Method and path | Body | Response | Gate |
|---|---|---|---|
| `GET /health` | | `{ ok, version }` | |
| `GET /audio/:id.wav` | | Phrase or reply audio (24 kHz WAV). Public: ids are HMACs, so `<audio>` and the native player can load them without headers. Waits for a reply that is still being voiced. | |
| `POST /v1/sessions` | `CreateSessionRequest` | `201 CreateSessionResponse` (scenario, opening line and its audio URL, limits) | Pro, or `kind: "trial"` once per user. `402 entitlement_required`, `403 trial_used`, `429 daily_live_limit` with `fallback: "standard"` |
| `POST /v1/sessions/:id/turns` | multipart `audio` (m4a, webm, wav… up to 60 s) or `text`; fields `force`, `lifelineRequested`, `typedLang`, `fix`, `elapsedSec` | `TurnResponse`: `complete`, `learner {text, lang, langs}`, `reply {text, textNative, audioUrl}`, `lifeline`, `lifelineSaidBack`, `correction`, `hint`, `taskDone`, `end` | Owner; Pro unless trial. `409 session_over`, `422 audio_unreadable`, `502 model_unavailable` |
| `POST /v1/sessions/:id/hint` | | `{ options: [{en, native}] }` (falls back to the scenario's key phrases if the model takes over 4 s) | as above |
| `POST /v1/sessions/:id/cut-me-off` | `{ turnIndex }` | `204`; drops the partner's last reply so the next chunk continues the learner's turn | as above |
| `POST /v1/sessions/:id/end` | `EndSessionRequest` | `{ recap }` (no model call under 2 learner turns) | owner |
| `GET /v1/scenarios?since=` | | `{ version, scenarios }` (the bundled catalogue; empty when the app is current) | |
| `POST /v1/scenarios/custom` | `{ description, nativeLanguage, uiLanguage, level, when?, characterId? }` | `{ scenario }` localised, 3 tasks, 5 phrases, a complication | Pro |
| `POST /v1/audio/phrase` | `{ text, voice, speed }` | `{ url, durationMs }`, generated once per (text, voice, pace) | rate-limited (saved phrases stay playable without Pro) |
| `POST /v1/drills/check` | multipart `audio`, `targetText`, `uiLanguage?` | `{ heard, words[{text,status}], match, label, tipNative? }` | Pro |
| `POST /v1/pocket-cards` | `{ scenario, phrases, uiLanguage, nativeLanguage }` | `{ card: { title, titleNative, lines[{en, native, audioUrl}] } }` | Pro |
| `POST /v1/translate` | `{ text, kind: "word" \| "line", to, context? }` | `{ translation }` (cached) | rate-limited |
| `GET /v1/usage` | | `{ todayLiveSec, dailyLiveLimitSec, trialConversationUsed, pro }` | |
| `POST /v1/feedback` | `{ sessionId?, turnIndex?, kind, note?, rating? }` | `204` | |
| `DELETE /v1/me` | | `204`, deletes the user's sessions and usage | |

Dropped from the spec's contract: the WebRTC client secret and every `realtime` field. `mode` stays: `live` is hands-free with the partner's own voice; `standard` is hold-to-talk with the phone's voice, used after the daily live limit.

### How a turn works

1. The phone's VAD ends a chunk after a long silence (2.2 s at A1–A2, 1.4 s at B1+, longer with "Wait for me"). It uploads the chunk and keeps listening.
2. ffmpeg decodes the upload to 16 kHz PCM; the file is deleted at once. Under 0.15 s of voice with nothing pending, the server answers "nothing heard" without a model call.
3. If an earlier chunk of this turn is waiting (the model said `complete: false`), the two are joined with a short gap, and the model is told it continues "I need um".
4. The turn model gets the system prompt (character, scene, tasks, scripted freeze, level style, lifeline and correction rules), the transcript as chat messages, a turn context line (time, pending lifeline, FINAL when the learner tapped I'm done, TIME IS UP near the limit) and the audio as WAV.
5. The server applies the rules the model can't be trusted with alone: at most one correction shown every two learner turns (the rest are held for the recap), never on a lifeline turn; only real task ids; the pending lifeline sentence and its tries; the end of the free conversation at 3 minutes.
6. The reply's audio starts generating in the background; the response returns at once with its URL, so the caption shows while the voice is being made.

## Models and cost

Checked against OpenRouter's model list on 2026-11-28. Every id is an env var.

| Feature | Model (env var) | Why |
|---|---|---|
| Learner turn (audio in, JSON out) | `google/gemini-3.1-flash-lite` (`TURN_MODEL`), fallback `google/gemini-3.5-flash-lite` (`TURN_FALLBACK_MODEL`) | Cheap audio input, strict JSON schema, understood Spanish mid-sentence and returned `complete: false` for "I need... um" in tests |
| Drill transcript (PRAC-02/03) | same turn model | Transcribes without the target text, so it can't bias toward success |
| Partner voice and phrase audio | `openai/gpt-audio-mini` (`TTS_MODEL`), streamed `pcm16` with `modalities: ["text","audio"]` | Natural voices per character, about 1.2 s per line. A verbatim check compares its transcript with the line and retries once (the model sometimes answers a line instead of reading it, which happened with Spanish text). If it fails, the phone uses `expo-speech` |
| Recap, hints, translations, pocket cards, custom scenarios | `openai/gpt-6-luna` (`TEXT_MODEL`), fallback `anthropic/claude-haiku-5.5` (`TEXT_FALLBACK_MODEL`) | The spec's choice; both exist on OpenRouter at $0.10 / $0.50 per 1M tokens |
| Catalogue authoring (one-off) | `anthropic/claude-sonnet-5.5` (`AUTHOR_MODEL`) | Writing quality for 39 scenarios in three languages (the pharmacy scene is hand-written). The full run cost $0.44 |

**Measured cost** (OpenRouter `usage.cost`, from the end-to-end tests on 2026-11-28):

| Call | Typical size | Cost per call |
|---|---|---|
| Learner turn (gemini-3.1-flash-lite) | ~2,000 input tokens (mostly the system prompt) + 2–4 s of audio, ~165 output tokens; 1.4–1.7 s | $0.0008 |
| Partner reply voice (gpt-audio-mini) | a 3–5 s line; ~1.2 s to generate | $0.0003 |
| Recap (gpt-6-luna) | ~450 in, ~300 out | $0.0002 |
| Hint / pocket card / custom scenario (gpt-6-luna) | 200–500 in, 200–500 out | $0.0001–0.0003 |
| Drill check (gemini-3.1-flash-lite) | a 2 s phrase | under $0.0003 |

**Per conversation minute**, assuming 4 learner turns and 4 partner replies a minute:

| Item | Cost per minute |
|---|---|
| 4 turn calls | $0.0032 |
| 4 reply voices (~15 s of partner speech) | $0.0012 |
| Recap, once per session (spread over 3–6 minutes) | under $0.0001 |
| **Total** | **about $0.0045; plan for $0.007** |

That is about a sixth of the spec's realtime estimate ($0.03–0.04). The 3-minute free conversation costs about $0.015 per person. Weekly ($9.99, $8.49 net) breaks even at about 1,200 conversation minutes a week; yearly ($69.99, $1.14 net a week) at about 160 minutes a week, so the 30-minute daily fair-use limit is generous. Standard voice (phone voice, hold to talk) drops the voice cost: about $0.0032 a minute.

## Environment variables

See [`.env.example`](.env.example).

| Variable | Default | Purpose |
|---|---|---|
| `OPENROUTER_API_KEY` | none | Provider key (required). |
| `AI_PROVIDER` | `openrouter` | `openai` also works with `OPENAI_API_KEY` if you point the model ids at OpenAI models. |
| `TURN_MODEL`, `TURN_FALLBACK_MODEL` | see above | Audio-in turn model and its fallback. |
| `TEXT_MODEL`, `TEXT_FALLBACK_MODEL` | see above | Text-only structured tasks. |
| `TTS_MODEL`, `TTS_ENABLED` | `openai/gpt-audio-mini`, `true` | Partner voice. Off: every reply uses the phone's voice. |
| `AUTHOR_MODEL` | `anthropic/claude-sonnet-5.5` | `npm run gen:catalogue` only. |
| `LLM_TIMEOUT_SECONDS` | `30` | Per request; turns are capped at 14 s including the fallback. |
| `AUDIO_SECRET` | random per process | Signs audio ids. Set it in production so cached URLs survive restarts. |
| `AUDIO_CACHE_MB` | `150` | In-memory phrase and reply audio. Evicted audio is regenerated on request. |
| `MAX_TURN_AUDIO_SECONDS`, `MAX_UPLOAD_MB` | `60`, `8` | Turn upload limits. |
| `REVENUECAT_SECRET_KEY`, `ENTITLEMENT_ID` | none, `pro` | Subscription check. Without the key the server runs in dev mode and trusts the `X-Dev-Entitlement: pro \| none` header that debug and web-preview builds send. |
| `DAILY_LIVE_MINUTES` | `30` | Fair use: live (hands-free, server voice) minutes per user per UTC day; then `429 daily_live_limit` with `fallback: "standard"`. |
| `TRIAL_SESSION_SECONDS`, `MAX_SESSION_MINUTES` | `180`, `12` | The free conversation and every other session. The partner is told to close the scene 15 s before. |
| `TURNS_PER_MINUTE`, `AI_REQUESTS_PER_MINUTE`, `AUDIO_REQUESTS_PER_MINUTE`, `SESSIONS_PER_HOUR` | `30`, `20`, `40`, `30` | Per-user rate limits. |
| `SESSION_TTL_HOURS` | `24` | How long session state stays in memory. |
| `PUBLIC_BASE_URL` | from the request | Base for absolute audio URLs behind a proxy. |
| `PORT`, `HOST`, `LOG_LEVEL`, `CORS_ORIGINS`, `TMP_DIR`, `FFMPEG_PATH` | `8804`, `0.0.0.0`, `info`, `*`, OS temp, `ffmpeg` | |

## Privacy

- **Audio is not kept.** Each upload is decoded to PCM in memory and the file is deleted in the same request. An unfinished chunk's PCM waits in memory only until the turn completes. Partner audio is generated speech, not the learner's voice.
- Session state (turn text, lifelines, corrections) lives in memory for `SESSION_TTL_HOURS` and is deleted by `DELETE /v1/me`. The spec's 30-day server log for abuse limits needs a database; it is not built (see Deploy).
- Logs are JSON lines with ids, sizes, timings, costs and error codes, never transcripts or notes. User ids are logged as a short hash.
- Third parties: audio and text go to OpenRouter and the provider it routes to (Google for turns, OpenAI for voice and text). RevenueCat receives the app user id.

## Deploy (Railway, Docker)

The [`Dockerfile`](Dockerfile) builds a Node 22 image with ffmpeg and tini, runs as the `node` user and listens on `PORT` (Railway sets it).

1. Create a Railway service from this folder (root directory `apps/speak/server`), Dockerfile builder.
2. Set `OPENROUTER_API_KEY`, `REVENUECAT_SECRET_KEY`, `AUDIO_SECRET` and `PUBLIC_BASE_URL` (the service's public URL).
3. Health check path: `/health`.

State is in memory per instance (sessions, usage, the trial ledger, the audio cache). Run one instance, or move these to Redis/Postgres before scaling out; the trial ledger especially should be durable and tied to App Attest / DeviceCheck so a reinstall can't repeat the free conversation.

## Testing

`npm test` runs 54 tests: every route (happy path, validation error, gating) with a fake turn model, a fake text model and a fake voice, plus the drill word diff, the verbatim check, prompt contents, PCM helpers, the catalogue, the RevenueCat check and limits, the LLM client's retry and fallback, and a check that the contract, characters and catalogue files match the app's copies. Live calls are never made in tests.
