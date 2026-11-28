# Pausa

**English that waits for you.** Pausa is a speaking partner for Spanish- and Portuguese-speaking adults in the US who are beginners in English. You practise real situations (the pharmacy, the landlord, a job interview) by talking, hands-free.

**The wedge in one line:** the partner waits while you find the word, and when the English won't come you say it in your own language and it hands you the English to say back, without touching the screen.

Working name "Pausa" (store name to test: "Pausa: English that waits"), slug `speak`, bundle id and Android package `com.holyapps.speak`. The research behind every screen is in [`docs/research/`](docs/research/); flow ids such as `TALK-03` in code comments refer to [`flow-spec.md`](docs/research/flow-spec.md).

![The wedge: take your time, say it in Spanish, get the English, say it back](docs/screenshots/04-lifeline-card.png)

## How the conversation works (and how it differs from the spec)

The spec planned the OpenAI Realtime API over WebRTC. The only working AI provider here is OpenRouter, which has no realtime API, so Pausa does the turn-taking itself, which also puts the patience under our control:

- **On the phone** ([`mobile/src/talk/vad.ts`](mobile/src/talk/vad.ts), [`turnState.ts`](mobile/src/talk/turnState.ts), [`engine.ts`](mobile/src/talk/engine.ts)): `expo-audio` records with metering on; a pure-TypeScript voice-activity detector follows the level against an adaptive noise floor. A turn only ends after a long silence: 2.2 s at A1–A2, 1.4 s at B1+, stretched by "Wait for me" and by "You cut me off" (constants in `TURN_CONFIG`). While the learner pauses, a ring fills with "Take your time"; at 6 s (10 s at B1+) the "Stuck? Say it in Spanish" chip appears; at 15 s the partner offers a hint. "I'm done" ends the turn at once. Hold to talk and Type are fallbacks.
- **On the server** ([`server/src/talk/sessions.ts`](server/src/talk/sessions.ts)): one structured call per turn. `POST /v1/sessions/:id/turns` sends the turn's audio to `google/gemini-3.1-flash-lite` with the scenario, level, native language and transcript, and gets JSON back: what the learner said and in which languages, `complete` (false for "I need... um", so the app keeps listening and the next chunk is joined to this one: the semantic half of the patience), the lifeline, a correction, tasks done and the partner's reply.
- **Partner voice**: `openai/gpt-audio-mini` through OpenRouter (streamed pcm16), about 1.2 s per line, cached by an HMAC of (text, voice, pace). The caption shows at once; the phone falls back to `expo-speech` with each character's pitch and rate if the voice is slow or fails, or in standard voice.
- **Cost**: about $0.0045 per conversation minute (measured), against $0.03–0.04 for the realtime plan. Details in [`server/README.md`](server/README.md#models-and-cost).

## Folder map

| Path | What's there |
|---|---|
| `mobile/` | Expo SDK 58 app (expo-router, TypeScript, zustand, expo-sqlite) |
| `mobile/app/` | Screens: `onboarding/*` (ACT-01 to ACT-09), `(tabs)/` Today, Talk, Phrases, Me, `conversation.tsx` (TALK-01 to 08), `recap/[id].tsx` (TALK-10), `scenario/[id].tsx` (SCEN-02), `prepare.tsx`, `free-talk.tsx`, `pocket/*`, `review.tsx`, `drill.tsx`, `progress.tsx`, `session-complete.tsx`, `settings/*` |
| `mobile/src/talk/` | VAD, turn-state reducer, the conversation engine, audio playback and phrase audio |
| `mobile/src/i18n/` | Every string in English, Latin American Spanish and Brazilian Portuguese (a test checks all keys and placeholders) |
| `mobile/src/content/` | The 40-situation catalogue (same file as the server's), six characters, 32 lifeline languages |
| `mobile/src/db/` | SQLite: phrases (with spaced review), conversations and recaps, pocket cards, custom situations, activity, free-talk memory |
| `mobile/src/services/` | RevenueCat purchases with sandbox mode, local notifications, usage |
| `server/` | Node 22 + Hono API; see [`server/README.md`](server/README.md) |
| `docs/research/` | Wedge, flow spec, teardown, competitors, Mobbin references |
| `docs/screenshots/` | Screenshots from the web build (below) |

## Run it

Server (port 8804):

```bash
cd server
npm install
cp .env.example .env      # set OPENROUTER_API_KEY
npm run dev
```

Mobile:

```bash
cd mobile
npm install
EXPO_PUBLIC_API_URL=http://localhost:8804 npx expo start        # dev build or simulator
npx expo run:ios                                                # a development build (needed for purchases)
```

Web preview (what the screenshots come from): `EXPO_PUBLIC_API_URL=http://localhost:8804 npx expo export --platform web`, then serve `dist/` with `Cross-Origin-Embedder-Policy: credentialless` and `Cross-Origin-Opener-Policy: same-origin` (expo-sqlite's WebAssembly needs cross-origin isolation) and an SPA fallback to `index.html`. On a physical phone, `localhost` is the phone: use your computer's LAN address or a deployed server.

Checks: `npm run typecheck` and `npm test` in both folders.

## Configuration

Mobile (set in `.env.local` or the EAS profile):

| Variable | Default | What it does |
|---|---|---|
| `EXPO_PUBLIC_API_URL` | `http://localhost:8804` | API server |
| `EXPO_PUBLIC_RC_IOS_KEY`, `EXPO_PUBLIC_RC_ANDROID_KEY` | empty | RevenueCat public SDK keys |
| `EXPO_PUBLIC_RC_ENTITLEMENT` | `pro` | Entitlement that unlocks Pro |
| `IOS_BUNDLE_ID`, `ANDROID_PACKAGE` | `com.holyapps.speak` | Store identifiers (`app.config.ts`) |

Server: see the table in [`server/README.md`](server/README.md#environment-variables) (`OPENROUTER_API_KEY`, model ids, `REVENUECAT_SECRET_KEY`, `AUDIO_SECRET`, limits).

**Sandbox purchases.** In a debug build (or the web preview) with no RevenueCat key, the paywall shows sample prices (yearly $69.99 and weekly $9.99, both with 3 days free; exit offer $39.99 for the first year) labelled "Sandbox", and "buying" grants Pro on this device only. Release builds never do this. Builds without a RevenueCat key send `X-Dev-Entitlement` so a dev server (no `REVENUECAT_SECRET_KEY`) gates the same way; a production server ignores it. "End sandbox Pro (debug)" on the Pausa Pro screen tests the expired state.

**RevenueCat setup the code expects** (nothing was created): entitlement `pro`; offering `default` with `$rc_weekly` (`pausa_pro_weekly_999`) and `$rc_annual` (`pausa_pro_yearly_6999`), both with a 3-day free trial; offering `exit_offer` with `$rc_annual` → `pausa_pro_yearly_intro_3999` (introductory $39.99).

## Offline and online

| Works offline | Needs the server |
|---|---|
| The scenario library and briefs (catalogue bundled) | Conversations (turns, hints, the partner's voice) |
| Saved phrases (the phone's voice when server audio isn't cached), past recaps and transcripts | Generating a recap (the transcript is saved first; the recap is queued and finished when the app is back online) |
| Pocket cards already made, Show | Custom situations, new pocket cards, drill checks, word translations |
| Progress, streak, reminders (local notifications) | Purchases and restore (RevenueCat caches offerings) |

Transcripts, phrases and recaps live on the phone. The server never stores audio.

## Flows

Built means working end to end in the app (and against the live server where it uses AI).

| Flow | Name | Pri | Status | Where |
|---|---|---|---|---|
| ACT-01 | Welcome & promise | P0 | Built | `app/onboarding/index.tsx` |
| ACT-02 | Your language | P0 | Built | `app/onboarding/language.tsx` (Spanish and Portuguese switch the interface; 30 more for the lifeline; "Where are you from?") |
| ACT-03 | Level, situations & daily time | P0 | Built | `app/onboarding/quiz.tsx` |
| ACT-04 | Microphone priming & denied recovery | P0 | Built | `app/onboarding/mic.tsx` (with the "Say hello" level check); recovery card in the conversation |
| ACT-05 | Free first conversation | P0 | Built | `app/onboarding/first.tsx` + conversation `kind: trial` (one per user on the server, 3 minutes, scripted dry-cough freeze, auto hint at 60 s) |
| ACT-06 | Plan summary | P0 | Built | `app/onboarding/plan.tsx` |
| ACT-07 | Paywall with trial timeline & reminder | P0 | Built | `src/components/Paywall.tsx`, `app/onboarding/welcome-in.tsx`, trial reminder in `src/services/notifications.ts` |
| ACT-08 | Exit offer | P1 | Built | `Paywall.tsx` (first close, once) |
| ACT-09 | Practice reminder | P0 | Built | `app/onboarding/reminder.tsx`, `app/settings/reminders.tsx`, the evening before a prepared situation |
| ACT-10 | Account & sync | P1 | Not built | Needs Sign in with Apple/Google and a sync backend; data export covers portability for now |
| ACT-11 | Rating ask after a good session | P1 | Built | Faces on the recap; the store prompt after the third good conversation, 1–3 opens the report |
| TALK-01 | Live voice conversation | P0 | Built | `app/conversation.tsx`, `src/talk/engine.ts` (patient HTTP turns, see above) |
| TALK-02 | Patient turn-taking | P0 | Built | `src/talk/vad.ts`, `turnState.ts`, the server's `complete` flag and chunk joining, "You cut me off", 15 s help offer, noise warning, "wait/espera" |
| TALK-03 | Say it in your language (lifeline) | P0 | Built | Lifeline card (saved to Phrases at once, turns green when said back), chip at 6 s, typed lifeline on long-press |
| TALK-04 | "What can I say?" hint | P0 | Built | Hint sheet; key phrases if the model takes over 2 s |
| TALK-05 | Gentle corrections | P0 | Built | Chip, sheet with why in their language, thumbs, one every two turns, "Only in the recap" |
| TALK-06 | Captions, translate, replay & fix a mis-hearing | P0 | Built | Replay, slow, translate, tap a word, "That's not what I said", transcript, captions toggle |
| TALK-07 | Push-to-talk & type-instead fallback | P0 | Built | Hold to talk, Type, standard voice |
| TALK-08 | Connecting, waiting & error states | P0 | Built | Connecting, thinking stages with one retry, connection lost / reconnect with context, can't start |
| TALK-09 | Voice & speed | P1 | Built | Conversation gear and Me → Voice & speed (speed, wait for me, corrections, captions, input, voice) |
| TALK-10 | Recap | P0 | Built | `app/recap/[id].tsx` |
| SCEN-01 | Scenario library | P0 | Built | `app/(tabs)/talk.tsx`, 40 situations in 10 areas |
| SCEN-02 | Scenario brief & warm-up | P0 | Built | `app/scenario/[id].tsx`, warm-up in `app/drill.tsx` |
| SCEN-03 | Prepare for a real conversation | P1 | Built | `app/prepare.tsx` |
| SCEN-04 | Characters | P1 | Built | `src/components/CharacterPicker.tsx` (6 characters, accents, samples) |
| SCEN-05 | Free talk | P1 | Built | `app/free-talk.tsx`, remembers facts from earlier free talks |
| SCEN-06 | Phone-call practice | P2 | Not built | The 4 phone situations run in the normal conversation screen; no call layout or phone-line filter |
| SCEN-07 | Pocket card | P1 | Built | `app/pocket/[id].tsx`, `app/pocket/show.tsx` (share as image on iOS/Android) |
| PRAC-01 | Saved phrases | P0 | Built | `app/(tabs)/phrases.tsx` |
| PRAC-02 | Say-it-back review | P1 | Built | `app/review.tsx` (1, 3, 7, 14 days) |
| PRAC-03 | Listen & repeat drill | P1 | Built | `app/drill.tsx`, `src/components/SpeakCheck.tsx` |
| PRAC-04 | Fixes to work on | P2 | Not built | Fixes appear in each recap only |
| HOME-01 | Today | P0 | Built | `app/(tabs)/index.tsx` |
| HOME-02 | First-run checklist | P0 | Built | Today |
| HOME-03 | Session complete & streak | P1 | Built | `app/session-complete.tsx` (one free day off a week) |
| HOME-04 | Progress | P1 | Built | `app/progress.tsx` |
| HOME-05 | Widgets | P2 | Not built | Needs a native widget extension |
| ACC-01 | Settings hub | P0 | Built | `app/(tabs)/me.tsx` |
| ACC-02 | Subscription management | P0 | Built | `app/settings/subscription.tsx` |
| ACC-03 | Locked, expired & daily-limit states | P0 | Built | Locked Start opens the paywall with the situation; expired banner; daily limit → standard voice |
| ACC-04 | Privacy & data | P0 | Built | `app/settings/privacy.tsx` (history, export, delete account calls `DELETE /v1/me`) |
| ACC-05 | Languages & level | P0 | Built | `app/settings/languages.tsx`, level-up prompt on Today |
| ACC-06 | Help & report a problem | P1 | Built | `app/settings/help.tsx`, `app/settings/report.tsx` |
| ACC-07 | Cancellation survey & retention offer | P2 | Not built | |

## Screenshots

From the web build at 390×844, driven by Playwright against the live server (the conversation shots are a real run: a recorded learner says "I need... um...", pauses, then "algo para la tos").

| File | Shows |
|---|---|
| [`01-welcome.png`](docs/screenshots/01-welcome.png) | ACT-01, Spanish interface |
| [`02-take-your-time.png`](docs/screenshots/02-take-your-time.png) | TALK-02: the ring filling during a pause |
| [`03-stuck-say-it-in-spanish.png`](docs/screenshots/03-stuck-say-it-in-spanish.png) | The model said "not finished"; at 6 s the lifeline chip |
| [`04-lifeline-card.png`](docs/screenshots/04-lifeline-card.png) | TALK-03: *algo para la tos* → **something for a cough**, saved |
| [`05-said-it-back.png`](docs/screenshots/05-said-it-back.png) | Said back: the card turns green, the pharmacist asks the dry-cough question |
| [`06-recap.png`](docs/screenshots/06-recap.png) | TALK-10 after the free conversation |
| [`07-paywall.png`](docs/screenshots/07-paywall.png) | ACT-07 with the phrase they learned and the dated timeline |
| [`08-today-dark.png`](docs/screenshots/08-today-dark.png) | HOME-01 and HOME-02, dark mode |
| [`09-talk-library.png`](docs/screenshots/09-talk-library.png) | SCEN-01 |
| [`10-correction-chip.png`](docs/screenshots/10-correction-chip.png) | TALK-05 correction chip on a typed turn |

## Known limits

- **Native audio needs a device test.** The VAD constants are tuned on web metering; iOS and Android report levels a little differently. Check `TURN_CONFIG` on real phones (a dev build, not Expo Go) before launch.
- **Half duplex.** The mic is off while the partner speaks (no echo problems on speaker, but no barge-in). "You cut me off" and replay cover the cases the spec handled with barge-in.
- The learner's caption appears when each chunk comes back (about 1.5 s), not word by word.
- The hint model (gpt-6-luna) took about 3.7 s in tests, so the scenario's key phrases show first and are replaced when the hint arrives.
- The catalogue was written by `claude-sonnet-5.5` and needs a person's review, as the spec says. Partner roles show in English.
- Server state (sessions, usage, the free-trial ledger, the audio cache) is in memory per instance. The trial is one per RevenueCat user id; App Attest / DeviceCheck is not wired, so a reinstall can repeat it. The spec's 30-day server log needs a database.
- "Help improve Pausa" is stored but nothing is shared yet. ACT-10 accounts are not built, so a new phone starts empty (export is available).
- On the web preview there are no notifications, store review or image sharing; purchases are always sandbox there.
- The pronunciation check is word-level "heard / not heard", never phoneme scoring (by design).
