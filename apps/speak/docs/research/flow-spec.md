# Flow spec: Pausa, our Talko competitor

_Every flow to build for an AI English speaking-practice app that competes with Talko: what to build, in what order, how, and why._

Researched 2026-11-28. Sources: Talko's App Store listing, screenshots and screen directories, 10 competitor App Store listings, 30 days of reviews and posts, OpenAI's pricing and deprecation pages, and Mobbin pattern research (35 searches, 36 iOS apps cited).

**Mobbin collection:** [Pausa flows (Talko rival)](https://mobbin.com/collections/7b3c6886-69e3-4d54-a1dd-1a1425a03524/mobile/screens?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) (private to the account and its teammates). 84 items (10 flows, 74 screens), each commented with the flow IDs it supports.

Companion files: [Talko teardown](teardown.md) · [Competitors](competitors.md) · [Last 30 days](last-30-days.md) · [Wedge](wedge.md) · [Mobbin reference notes](mobbin-references/)

## Summary

- **What Talko is.** An AI conversation partner for everyday US situations (ordering food, the doctor, renting, the police), aimed at newcomers and international students. Each scenario is a 4-step lesson (watch a scene, listen and repeat, practise the expected reply, roleplay) with a cartoon tutor and a mic button. It sells through a paywall that comes before the quiz: $9.99 or $14.99 a week (3-day trial), $59.99 or $119 a year. 4.7 stars on 6.4K ratings and about $50K revenue last month seven months after launch (user's estimate; screensdesign shows $131.4K with no period stated).
- **The job.** "Help me say what I need to say in English when it matters, without freezing." The learner is an adult beginner with a real appointment coming up.
- **Table stakes.** Scenario roleplay, translation and slow replay of every line, hints, gentle corrections, a recap, saved phrases, a streak, a level and goals quiz, weekly and yearly plans with a trial.
- **Where reviews hurt.** The AI cuts in while you search for a word; the fix everyone ships is a mic button people dislike; recognition misses feel like your fault; full immersion loses beginners; trials end without warning; Talko looks like a kids' app.
- **How we win (the wedge).** Patience. Pausa waits while you find the word, and when English won't come, you say it in Spanish or Portuguese and it hands you the English to say back, hands-free. The first conversation is free so people feel this before they pay. Details in [wedge.md](wedge.md).
- **44 flows in 6 areas:** 27 to launch (P0), 13 to reach parity with Talko (P1), 4 to pull ahead (P2).
- **About the references.** Talko isn't on Mobbin. Speak, its closest competitor, is, and so are Duolingo (including Max roleplay) and Babbel. Voice-AI patterns come from Sesame, Pi, Meta AI, Google Search Live and Claude.

## The core loop: one real situation at a time

| Step | What happens | Flows |
|---|---|---|
| **Pick** | Today suggests one situation from the user's goals ("At the pharmacy"), or the user picks one, or describes their own ("I have to call my landlord about the heater") | [HOME-01](#home-01), [SCEN-01](#scen-01), [SCEN-03](#scen-03) |
| **Brief** | 20 seconds: where you are, who you're talking to, 2 or 3 tasks, 3 key phrases to hear once | [SCEN-02](#scen-02) |
| **Talk** | A hands-free conversation that waits for you. Freeze, and the lifeline lets you say it in your language | [TALK-01](#talk-01), [TALK-02](#talk-02), [TALK-03](#talk-03), [TALK-05](#talk-05) |
| **Recap** | What you managed, 1 to 3 fixes, the phrases you needed, saved automatically | [TALK-10](#talk-10), [PRAC-01](#prac-01) |
| **Keep** | Next day: 2 minutes of saying yesterday's phrases back, then a new situation. Before a real appointment, a pocket card of lines to carry | [PRAC-02](#prac-02), [SCEN-07](#scen-07), [HOME-03](#home-03) |

## App map

Four tabs. The conversation is a full-screen modal over any tab, so a session can start from Today, Talk or a saved phrase.

| Tab | What lives there | Flows |
|---|---|---|
| **Today** | Today's situation card, "Practise yesterday's phrases" card, streak week strip, first-run checklist | HOME-01, HOME-02, HOME-03, PRAC-02 |
| **Talk** | Scenario library by life area, search, "Prepare for a real conversation", free talk, characters | SCEN-01 to SCEN-06 |
| **Phrases** | Saved phrases with audio, pocket cards, say-it-back review, listen-and-repeat drills, fixes to work on | PRAC-01 to PRAC-04, SCEN-07 |
| **Me** | Progress, reminders, voice and speed, languages and level, subscription, privacy and data, help | HOME-04, ACC-01 to ACC-07, TALK-09 |
| **Conversation** (modal) | Live voice screen, lifeline card, hints, corrections, captions, recap | TALK-01 to TALK-10 |

## Build brief

### Name, ids and stack

- **Working name:** Pausa. Store name to test: "Pausa: English that waits" (the bare name "Pausa" is taken by several wellness apps; none is in Education).
- **Slug** `speak`, **bundle id** `com.holyapps.speak`. Suggested folders: `apps/speak/mobile` (Expo) and `apps/speak/server` (Node).
- **Mobile:** Expo SDK 58 with expo-router, the same base as the repo's `mobile/` app (expo-audio, expo-sqlite, expo-notifications, expo-localization, expo-haptics, expo-speech, react-native-purchases 12, zustand). Add `react-native-webrtc` with its Expo config plugin for live voice, which means a **dev build** (not Expo Go). Check that the plugin version supports SDK 58 and RN 0.88 before starting; if it doesn't, use fallback A under [Risky parts](#risky-parts-and-fallbacks).
- **Server:** Node 22, TypeScript, Hono, zod and the official `openai` SDK for both OpenAI and OpenRouter, the same stack as the repo's `server/`. The network proxy injects provider credentials, so no keys live in the app.
- **Copy:** every user-facing string ships in Spanish (Latin America), Brazilian Portuguese and English. The interface language follows the device, and can be changed in ACC-05.

### API endpoints

All `/v1` routes take the header `X-App-User-Id` (the RevenueCat app user id), as the repo's server does. JSON in and out except audio uploads. Errors: `{ "error": { "code": "...", "message": "..." } }` with a message written for the user, in their interface language.

| Method and path | Request | Response | Used by |
|---|---|---|---|
| `GET /health` | | `{ ok: true, version }` | |
| `POST /v1/sessions` | `{ kind: "trial" \| "scenario" \| "custom" \| "free", scenarioId?, customScenarioId?, characterId, nativeLanguage: "es" \| "pt-BR" \| string, level: "A1" \| "A2" \| "B1" \| "B2", speed: 0.85 \| 1.0, mode: "live" \| "standard", lifeline: boolean }` | `201 { sessionId, mode, realtime?: { clientSecret, expiresAt, model, voice, callsUrl }, scenario: Scenario, limits: { maxSessionSec, remainingTodaySec } }`. `402 entitlement_required`, `429 daily_live_limit` (body says `fallback: "standard"`), `503 realtime_unavailable` (same fallback) | TALK-01, ACT-05 |
| `POST /v1/sessions/:id/turns` | multipart: `audio` (m4a, up to 60 s) | `{ learner: { text, lang }, reply: { text, audioUrl }, lifeline?: Lifeline, correction?: Correction, taskDone?: string }` | TALK-07 (standard voice) |
| `POST /v1/sessions/:id/end` | `{ durationSec, endedBy: "user" \| "limit" \| "error", turns: Turn[], events: SessionEvent[] }` | `{ recap: Recap }` | TALK-10 |
| `GET /v1/scenarios?since=<version>` | | `{ version, scenarios: Scenario[] }` (the catalogue is also bundled in the app) | SCEN-01 |
| `POST /v1/scenarios/custom` | `{ description, nativeLanguage, level, when?: ISODate }` | `{ scenario: Scenario }` | SCEN-03 |
| `POST /v1/audio/phrase` | `{ text, voice, speed }` | `{ url, durationMs }` (generated once, cached by hash) | PRAC-01, SCEN-02, SCEN-07 |
| `POST /v1/drills/check` | multipart: `audio`, `targetText` | `{ heard, words: [{ text, status: "ok" \| "missed" \| "different" \| "extra" }], match: 0..1, tipNative? }` | PRAC-02, PRAC-03 |
| `POST /v1/pocket-cards` | `{ sessionId? , scenarioId? }` | `{ card: { title, titleNative, lines: [{ en, native, audioUrl }] } }` | SCEN-07 |
| `GET /v1/usage` | | `{ todayLiveSec, dailyLiveLimitSec, trialConversationUsed }` | ACC-03 |
| `POST /v1/feedback` | `{ sessionId, turnIndex?, kind: "bad_correction" \| "misheard" \| "cut_me_off" \| "other", note? }` | `204` | ACC-06, TALK-05 |
| `DELETE /v1/me` | | `204` (deletes server-side session logs and custom scenarios) | ACC-04 |

Shared shapes (put them in one `contract.ts` copied to both apps, as the repo already does):

```ts
type Scenario = { id: string; title: string; titleNative: string; area: "health" | "home" | "food" | "work" | "money" | "school" | "transport" | "safety" | "social" | "phone";
  setting: string; partnerRole: string; characterId: string; learnerGoal: string; level: "A1" | "A2" | "B1";
  tasks: { id: string; label: string; labelNative: string }[]; keyPhrases: { en: string; native: string }[]; openingLine: string; minutes: number };
type Turn = { i: number; role: "learner" | "partner"; text: string; lang: string; startMs: number; endMs: number };
type Lifeline = { nativeText: string; englishText: string; saidBack: boolean };
type Correction = { said: string; better: string; whyNative: string; kind: "meaning" | "grammar" | "word" };
type SessionEvent = { type: "lifeline" | "correction" | "hint" | "task_done" | "mishear_fix" | "cut_me_off"; turnIndex: number; payload: unknown };
type Recap = { summaryNative: string; tasks: { id: string; label: string; done: boolean }[]; wins: string[]; fixes: Correction[];
  phrases: { en: string; native: string; source: "lifeline" | "correction" | "key" }[]; spokenSec: number; learnerTurns: number; lifelinesUsed: number };
```

How `POST /v1/sessions` works for live mode: the server checks the entitlement (or the one free trial conversation), builds the instructions and tools for this scenario, level and native language, and calls OpenAI `POST /v1/realtime/client_secrets` to mint a short-lived secret for that session config. The phone then connects straight to OpenAI over WebRTC: it adds the mic track, opens the `oai-events` data channel, and posts its SDP offer to `/v1/realtime/calls` with the ephemeral secret. The session config to send (verify field names against the current Realtime API reference; the guide page doesn't document the body):

```json
{ "session": { "type": "realtime", "model": "gpt-realtime-2.1-mini",
  "instructions": "<built per scenario, level and native language>",
  "audio": {
    "input": { "transcription": { "model": "gpt-live-transcribe" },
               "turn_detection": { "type": "semantic_vad", "eagerness": "low", "create_response": true, "interrupt_response": true } },
    "output": { "voice": "<per character>", "speed": 0.9 } },
  "tools": [ "show_lifeline", "show_correction", "show_hint", "mark_task_done", "end_scenario" ] } }
```

Tools the model calls to drive the screen (the app renders them; the model never has to describe UI in speech):

| Tool | Arguments | When the model calls it |
|---|---|---|
| `show_lifeline` | `{ native_text, english_text }` | The learner used their own language for something they couldn't say in English |
| `show_correction` | `{ said, better, why_native, kind }` | Only for an error that changes the meaning or is the main error for their level; at most once every two learner turns |
| `show_hint` | `{ options: [{ en, native }] }` (2 or 3) | The app sent a `hint_requested` event, or the learner asked "how do I say…" |
| `mark_task_done` | `{ task_id }` | A scenario task was achieved, in any wording |
| `end_scenario` | `{ reason: "tasks_done" \| "learner_asked" }` | All tasks done, or the learner asked to stop |

### Models and providers

OpenAI and OpenRouter only. Prices are from OpenAI's pricing page and OpenRouter's model list, both read on 2026-11-28.

| Feature | Model and provider | Why | Price |
|---|---|---|---|
| Live conversation (TALK-01 to 06) | **`gpt-realtime-2.1-mini`**, OpenAI Realtime API over WebRTC | Speech in and out in one model (about 300 ms per third-party tests), `semantic_vad` with an `eagerness` setting, function calling, understands Spanish and Portuguese mid-sentence | Audio in $10, out $20, cached in $0.30 per 1M tokens |
| Quality check for live voice | `gpt-realtime-2.1`, switched on by remote config for a test group | If mini mishandles code-switching | Audio in $32, out $64 per 1M (about 3x) |
| Live captions of what the learner said | `gpt-live-transcribe` inside the realtime session | Streaming, the recommended replacement for whisper | $0.017 per minute |
| Recap, fixes, phrase extraction, translations, pocket cards, custom scenarios | **`openai/gpt-6-luna`** through OpenRouter, JSON schema output; fallback `anthropic/claude-haiku-5.5` through OpenRouter, then `gpt-6-luna` on OpenAI | Cheap and fast; these are short structured tasks | $0.10 in, $0.50 out per 1M (about $0.001 per recap) |
| Scenario catalogue authoring (one-off, offline) | `anthropic/claude-sonnet-5.5` through OpenRouter (what the repo's server already uses) | Writing quality for 60+ scenarios in 3 languages, reviewed by a person | One-off |
| Standard voice (push-to-talk fallback) | `gpt-transcribe` → `gpt-6-luna` → phrase audio | Works without WebRTC, about a third of the cost | $0.0045 per minute transcribed |
| Phrase audio (saved phrases, briefs, drills, pocket cards) | `gpt-realtime-2.1-mini` with text in and audio out, generated once per (text, voice, speed) and cached; offline fallback `expo-speech` | OpenAI shuts down `tts-1`, `tts-1-hd` and `gpt-4o-mini-tts` on 2027-01-06 and names `gpt-realtime-2.1-mini` as the replacement | About $0.024 per minute of speech, so about $0.001 per phrase |
| Drill check (PRAC-02, PRAC-03) | `gpt-transcribe`, then a word diff on the server | Honest "we heard / try again" check. It is not phoneme scoring | $0.0045 per minute |

Don't use `whisper-1`, `gpt-4o-transcribe` or `gpt-4o-mini-transcribe` (shut down 2027-02-26), or `gpt-realtime` and `gpt-realtime-mini` (shut down 2027-01-20). OpenRouter also lists `openai/gpt-audio-mini` with audio prices far below OpenAI's own page; test it with a real call before relying on it.

### Cost per minute against the price

Assumptions for a 10-minute conversation: the learner speaks 40% of the time, the partner 40%, the rest is silence; about 4 partner replies a minute; instructions cached.

| Item | Cost per conversation minute |
|---|---|
| Input audio (600 tokens a minute, all mic audio counted) | $0.006 |
| Output audio (1,200 tokens per spoken minute × 40%) | $0.010 |
| Re-reading the conversation each reply (about 5,400 cached tokens × 4 replies) | $0.007 |
| Live captions (`gpt-live-transcribe`) | $0.007 to $0.017 |
| Recap (once per session) | under $0.001 |
| **Total** | **about $0.03; plan for $0.04** (the DEV builder's console showed 3.5x his first estimate) |

| Plan (net after Apple's 15% small-business rate) | Net per week | Live minutes a week that break even at $0.04 |
|---|---|---|
| Weekly $9.99 | $8.49 | about 210 (30 minutes a day) |
| Yearly $69.99 | $1.14 | about 28 |

What follows from this:
- Weekly is safe for all but daily heavy users. Yearly only works because yearly users average far fewer minutes over a year (*inferred*), so it needs a cap.
- **Fair use:** Pro includes 30 live minutes a day. After that, conversations continue in standard voice (push-to-talk, about $0.01 a minute) until midnight. Show the remaining minutes only when fewer than 5 are left.
- **Session length:** scenarios are designed for 3 to 6 minutes; sessions wrap up at 12 minutes with a recap, which also keeps the cost of re-reading the context down.
- **The free first conversation** costs about $0.12 per person who tries it (3 minutes). At 60K installs a month that is about $7K, worth it if it lifts paywall conversion (ACT-05).
- Talko's $59.99 yearly would cover about 24 live minutes a week. Start Pausa's yearly at $69.99 and test $59.99 against $79.99.

### Monetization

- **Paywall placement:** after the free first conversation (ACT-05) and the plan summary (ACT-06), never before the user has spoken. Talko's paywall comes before its quiz; ours comes after the aha.
- **After closing:** the exit offer once (ACT-08), then the app opens in a locked state: Today, the recap of the first conversation and its saved phrases work; starting a conversation reopens the paywall (ACC-03). Test this soft version against a hard paywall with RevenueCat Experiments.
- **Plans** (anchored to Talko's $9.99 weekly and $59.99 / $119 yearly):
  - Weekly **$9.99**, 3-day free trial. Product `pausa_pro_weekly_999`
  - Yearly **$69.99**, 3-day free trial, preselected and shown as "$1.35 a week". Product `pausa_pro_yearly_6999`
  - Exit offer: Yearly **$39.99 for the first year** (introductory price). Product `pausa_pro_yearly_intro_3999`
- **RevenueCat:** entitlement `pro`. Offerings `default` (packages `$rc_weekly`, `$rc_annual`), `exit_offer` (`$rc_annual` → the intro product), `winback` (P2, promotional offer on yearly). One `usePro()` hook gates everything.
- **Trial reminder:** a local notification 24 hours before the trial ends, in the user's language, scheduled on purchase (Learna's Nov 10 review: "I was not notified"). The paywall says so.

### What works offline and what needs the server

| Works offline | Needs the network |
|---|---|
| Scenario library and briefs (catalogue bundled as JSON with images) | Live conversation (OpenAI Realtime) |
| Saved phrases, with audio cached on the device | Standard voice turns |
| Past recaps and transcripts (SQLite on the phone) | Generating a recap (the transcript is saved first; the recap is queued and retried) |
| Progress, streak, reminders (local notifications) | Custom scenarios, new phrase audio (falls back to `expo-speech`), drill checks |
| Pocket cards already made | Purchases and restore (RevenueCat caches offerings) |

Transcripts and recaps live on the phone. The server keeps session logs (turn text and events, no audio) for 30 days for abuse limits and quality, and deletes them on `DELETE /v1/me`.

### Risky parts and fallbacks

| Risk | Plan | Fallback |
|---|---|---|
| WebRTC in Expo | `react-native-webrtc` + config plugin in a dev build; iOS audio session `playAndRecord` with `voiceChat` mode for echo cancellation; speaker by default | **A:** a WebSocket relay through our server (the phone streams 24 kHz PCM16 to Node, Node relays to the Realtime WebSocket). Needs a mic-streaming module; candidates to check are `react-native-audio-api` and `@siteed/expo-audio-studio`. **B:** standard voice (push-to-talk over HTTP with `expo-audio`), which always works |
| Turn detection still cuts in or waits too long | `semantic_vad` with `eagerness: "low"`; eagerness and the 6-second lifeline delay in remote config; an "I'm done" tap that sends `response.create` at once | Push-to-talk toggle in the conversation (TALK-07) |
| Empty turns while the mic permission dialog is open (the DEV builder's "33 of 37" bug) | Ask for the mic in ACT-04, before any session exists; don't open WebRTC until permission is granted; ignore audio under 0.2 s | |
| Code-switched speech garbles captions | Drive the lifeline card from the model's `show_lifeline` call, not from the transcript; let the user tap a caption to fix it (TALK-06) | Typed lifeline ("Type it in Spanish") |
| Interruptions (phone call, Siri, headphones unplugged) | Pause the session, show "Paused", resume or end with a recap | |
| Cost runaway | One live session per user at a time; the server tracks start and end plus a 30-second heartbeat; secrets expire quickly; daily live limit enforced on the server | Standard voice |
| Abuse of the free conversation | One per device (App Attest / DeviceCheck token plus the RevenueCat id) | |
| Realtime outage | `503 realtime_unavailable` → the app offers standard voice in one tap | Standard voice |

## Which flows move which number

| Funnel step | Number to watch | Flows |
|---|---|---|
| Install → first conversation | **First-conversation completion (4+ spoken turns), target 50% of installs** | [ACT-01](#act-01), [ACT-02](#act-02), [ACT-04](#act-04), [ACT-05](#act-05), [TALK-02](#talk-02), [TALK-03](#talk-03) |
| First conversation → trial | Paywall-to-trial rate | [ACT-06](#act-06), [ACT-07](#act-07), [ACT-08](#act-08) |
| Trial → paid | Trial conversion, refund rate | [HOME-01](#home-01), [HOME-02](#home-02), [TALK-10](#talk-10), [ACT-09](#act-09), [ACC-02](#acc-02) |
| Week 2 and beyond | Conversations per active user per week, D7 and D30 retention | [PRAC-02](#prac-02), [SCEN-03](#scen-03), [HOME-03](#home-03), [HOME-04](#home-04) |
| Cost | Live minutes per paying user per week, cost per conversation minute | [TALK-01](#talk-01), [TALK-07](#talk-07), [ACC-03](#acc-03) |
| Reviews and referrals | Rating volume and average, share of pocket cards | [ACT-11](#act-11), [SCEN-07](#scen-07) |

## Build order

### Launch (P0, 27 flows)

Everything needed to charge money: onboarding with the free first conversation, the paywall, the full live conversation with patience, the lifeline, hints, corrections, captions, push-to-talk fallback and error states, the recap, a scenario library with briefs, saved phrases, Today, and subscription and privacy plumbing.

[ACT-01](#act-01), [ACT-02](#act-02), [ACT-03](#act-03), [ACT-04](#act-04), [ACT-05](#act-05), [ACT-06](#act-06), [ACT-07](#act-07), [ACT-09](#act-09), [TALK-01](#talk-01), [TALK-02](#talk-02), [TALK-03](#talk-03), [TALK-04](#talk-04), [TALK-05](#talk-05), [TALK-06](#talk-06), [TALK-07](#talk-07), [TALK-08](#talk-08), [TALK-10](#talk-10), [SCEN-01](#scen-01), [SCEN-02](#scen-02), [PRAC-01](#prac-01), [HOME-01](#home-01), [HOME-02](#home-02), [ACC-01](#acc-01), [ACC-02](#acc-02), [ACC-03](#acc-03), [ACC-04](#acc-04), [ACC-05](#acc-05)

**Done when:** A Spanish-speaking beginner can install, choose Español, have a 3-minute pharmacy conversation in which they freeze, say "algo para la tos", hear and repeat "I need something for a cough", see a recap with that phrase saved, start a trial, and get a reminder the day before it ends. The same works with push-to-talk when WebRTC fails.

### Parity (P1, 13 flows)

Match Talko and the leaders: exit offer, accounts, a well-timed rating ask, voice and speed settings, "Prepare for a real conversation", characters, free talk, pocket cards, say-it-back review, listen-and-repeat drills, streaks and progress, help.

[ACT-08](#act-08), [ACT-10](#act-10), [ACT-11](#act-11), [TALK-09](#talk-09), [SCEN-03](#scen-03), [SCEN-04](#scen-04), [SCEN-05](#scen-05), [SCEN-07](#scen-07), [PRAC-02](#prac-02), [PRAC-03](#prac-03), [HOME-03](#home-03), [HOME-04](#home-04), [ACC-06](#acc-06)

**Done when:** Every Talko feature in the teardown has an equivalent except animated videos (skipped on purpose), and a learner can prepare a custom situation and leave with a pocket card.

### Edge (P2, 4 flows)

Phone-call practice, a "fixes to work on" list, widgets, and a cancellation survey with a retention offer.

[SCEN-06](#scen-06), [PRAC-04](#prac-04), [HOME-05](#home-05), [ACC-07](#acc-07)

## Flow inventory

Priority: **P0 Launch** (needed to charge money, including the whole wedge), **P1 Parity** (match Talko), **P2 Edge** (where we pull ahead). Size is a rough engineering estimate: S ≈ days, M ≈ 1–2 weeks, L ≈ 2+ weeks.

| ID | Flow | Area | Priority | Size | Number it moves |
|---|---|---|---|---|---|
| [ACT-01](#act-01) | Welcome & promise | Onboarding & paywall | P0 | S | Onboarding start rate |
| [ACT-02](#act-02) | Your language | Onboarding & paywall | P0 | S | Share of non-English interface users |
| [ACT-03](#act-03) | Level, situations & daily time | Onboarding & paywall | P0 | M | Quiz completion, drop-off per question |
| [ACT-04](#act-04) | Microphone priming & denied recovery | Onboarding & paywall | P0 | S | Mic opt-in rate, sessions with zero learner turns |
| [ACT-05](#act-05) | Free first conversation | Onboarding & paywall | P0 | M | **First-conversation completion** |
| [ACT-06](#act-06) | Plan summary | Onboarding & paywall | P0 | S | Reach-paywall rate |
| [ACT-07](#act-07) | Paywall with trial timeline & reminder | Onboarding & paywall | P0 | M | Paywall → trial, trial → paid, refunds |
| [ACT-08](#act-08) | Exit offer | Onboarding & paywall | P1 | S | Exit-offer conversion |
| [ACT-09](#act-09) | Practice reminder | Onboarding & paywall | P0 | S | Notification opt-in, D1 return |
| [ACT-10](#act-10) | Account & sync | Onboarding & paywall | P1 | M | Sign-in rate, restored users |
| [ACT-11](#act-11) | Rating ask after a good session | Onboarding & paywall | P1 | S | Ratings per 1,000 installs, average |
| [TALK-01](#talk-01) | Live voice conversation | Conversation | P0 | L | Learner turns per session, cost per minute |
| [TALK-02](#talk-02) | Patient turn-taking | Conversation | P0 | M | "Cut me off" reports, mid-sentence interruptions |
| [TALK-03](#talk-03) | Say it in your language (lifeline) | Conversation | P0 | M | Lifelines used and said back |
| [TALK-04](#talk-04) | "What can I say?" hint | Conversation | P0 | S | Hints per session, turns after a hint |
| [TALK-05](#talk-05) | Gentle corrections | Conversation | P0 | M | Correction thumbs-down rate |
| [TALK-06](#talk-06) | Captions, translate, replay & fix a mis-hearing | Conversation | P0 | S | Mis-hearing fixes per session |
| [TALK-07](#talk-07) | Push-to-talk & type-instead fallback | Conversation | P0 | S | Share of sessions completed in fallback |
| [TALK-08](#talk-08) | Connecting, waiting & error states | Conversation | P0 | M | Session start success, time to first partner word |
| [TALK-09](#talk-09) | Voice & speed | Conversation | P1 | S | Speed changes, sessions finished at 0.85x |
| [TALK-10](#talk-10) | Recap | Conversation | P0 | M | Recap views, phrases saved per session |
| [SCEN-01](#scen-01) | Scenario library | Scenarios | P0 | M | Scenario starts per user |
| [SCEN-02](#scen-02) | Scenario brief & warm-up | Scenarios | P0 | S | Brief → conversation start |
| [SCEN-03](#scen-03) | Prepare for a real conversation | Scenarios | P1 | M | Custom scenarios per user, D30 retention |
| [SCEN-04](#scen-04) | Characters | Scenarios | P1 | S | Character switches, sessions per character |
| [SCEN-05](#scen-05) | Free talk | Scenarios | P1 | S | Free-talk minutes |
| [SCEN-06](#scen-06) | Phone-call practice | Scenarios | P2 | M | Phone scenarios completed |
| [SCEN-07](#scen-07) | Pocket card | Scenarios | P1 | S | Cards opened outside the app flow, shares |
| [PRAC-01](#prac-01) | Saved phrases | Practice | P0 | S | Phrases per user, phrase plays |
| [PRAC-02](#prac-02) | Say-it-back review | Practice | P1 | M | Daily review completion, D7 retention |
| [PRAC-03](#prac-03) | Listen & repeat drill | Practice | P1 | M | Drills per week, match score trend |
| [PRAC-04](#prac-04) | Fixes to work on | Practice | P2 | S | Repeat errors per 10 sessions (lower is better) |
| [HOME-01](#home-01) | Today | Home & progress | P0 | M | DAU/WAU, Today → conversation |
| [HOME-02](#home-02) | First-run checklist | Home & progress | P0 | S | Checklist completion in the trial |
| [HOME-03](#home-03) | Session complete & streak | Home & progress | P1 | S | 7-day streak share |
| [HOME-04](#home-04) | Progress | Home & progress | P1 | M | Progress opens, D30 retention |
| [HOME-05](#home-05) | Widgets | Home & progress | P2 | M | Users with a widget |
| [ACC-01](#acc-01) | Settings hub | Account & settings | P0 | S | none |
| [ACC-02](#acc-02) | Subscription management | Account & settings | P0 | S | Billing tickets |
| [ACC-03](#acc-03) | Locked, expired & daily-limit states | Account & settings | P0 | S | Win-back from gated actions, fallback minutes |
| [ACC-04](#acc-04) | Privacy & data | Account & settings | P0 | M | Deletions, privacy-related tickets |
| [ACC-05](#acc-05) | Languages & level | Account & settings | P0 | S | Level changes after week 1 |
| [ACC-06](#acc-06) | Help & report a problem | Account & settings | P1 | S | Reports per 100 sessions |
| [ACC-07](#acc-07) | Cancellation survey & retention offer | Account & settings | P2 | M | Save rate |

## Flows in detail

Each flow covers **why** it earns its place (evidence from Talko, competitors, the last 30 days or Mobbin), **how** to build it screen by screen, the states that usually get forgotten, Mobbin references (iOS), and build notes. Copy is given in English; ship it in Spanish and Portuguese too.

### Onboarding & paywall

Turn an install into someone who has already had a conversation in English, then into a trial.

<a id="act-01"></a>
#### ACT-01 · Welcome & promise · P0 Launch · size S

**Why.** The first screen has to say who this is for and what will be different. Talko opens with a tracking prompt and a feature carousel, then a paywall (screensdesign). One reviewer took it for a kids' app (Nov 25). Ours speaks to an adult who freezes.

**How.**

1. No tracking prompt. Calm, adult visual: a photo-style scene (a pharmacy counter) behind a single line of conversation, a partner line "What can I help you with?" and a learner line that reads "I need… um…" with a slowly filling ring.
2. Headline "English that waits for you". Subline in the device language, for example "Habla a tu ritmo. Si te trabas, dilo en español y te damos el inglés." Primary **Start talking**, secondary **I already have an account** (restore or sign in).
3. One trust row under the button: "No credit card to try · Your recordings aren't saved".
4. The interface language is the device language if it's Spanish, Portuguese or English; otherwise ACT-02 asks.

**States and edge cases.**

- Returning user: Restore purchases, then skip to Today.

**What the best apps do (Mobbin, iOS).** Language apps open with one welcome screen that says questions are coming and why (Speak: "We have a few short questions to learn about you and your goals" with a tutor video circle and **Start Now**). Babbel opens on big multilingual type, then motivations. Duolingo opens on its mascot.

- [Speak: onboarding from welcome to home (flow)](https://mobbin.com/flows/77b22c97-2cb0-450b-aa54-d31b96617ec5?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Babbel: onboarding with motivations and social proof (flow)](https://mobbin.com/flows/78aaba88-e477-4ba8-b178-a7c7ac7bf41e?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Duolingo: onboarding with level and daily goal (flow)](https://mobbin.com/flows/7d7aacbe-213b-471e-8b1f-b5b7087bcb65?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Fetch the RevenueCat offering and the scenario catalogue in the background here.
- Register the anonymous RevenueCat user id now; it is the `X-App-User-Id` for every API call.

**Watch:** Onboarding start rate

<a id="act-02"></a>
#### ACT-02 · Your language · P0 Launch · size S

**Why.** The lifeline (TALK-03) and every explanation depend on the learner's own language. Talko asks native language right after its paywall and offers 16 interface languages. We launch with Spanish, Brazilian Portuguese and English for the interface, and accept any language the model understands for the lifeline.

**How.**

1. "What language do you speak at home?" List with flags and each language written in its own name with the English below ("Español · Spanish", "Português (Brasil) · Portuguese"). Suggested first from the device locale.
2. Top of the list: Español, Português (Brasil). Then a searchable list of 30 more (lifeline only, interface stays English for these), with a note: "The app will be in English, but you can still say words in your language when you're stuck."
3. Choosing Spanish or Portuguese switches the interface language immediately (the next screen is already translated).
4. Optional second question for Spanish speakers: "Where are you from?" (Mexico, Central America, Caribbean, Venezuela, Colombia, other), used only to pick familiar words in explanations. Skippable.

**What the best apps do (Mobbin, iOS).** A full-height list of flag rows with one selected state and a fixed Next button (CapWords "Choose Your Native Language"). Discord shows each language in its own name with the English name underneath. Speak and Babbel keep "I speak" and "I want to learn" as two rows in settings.

- [CapWords: Choose Your Native Language list](https://mobbin.com/screens/31d4a598-7837-423a-a23b-0c5a6943ef6b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Discord: languages in their own name, English below](https://mobbin.com/screens/446307c6-560b-4469-9fce-5e21c761c7dd?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Speak: I speak / I am learning](https://mobbin.com/screens/a34e69ea-dca7-46e4-bc8d-d206080d1e59?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Store `nativeLanguage` as BCP 47 (`es`, `pt-BR`, `tl`...). i18n with `expo-localization` and bundled string files.

**Watch:** Share of users with a non-English interface; lifeline use by language

<a id="act-03"></a>
#### ACT-03 · Level, situations & daily time · P0 Launch · size M

**Why.** The answers pick the first scenario, the partner's speed and how often the lifeline appears. Talko asks native language, time in the US, goals (up to 2 of 4), gender, age, speaking level, listening level and daily time. We keep the questions that change the product and drop gender and age.

**How.**

1. One question per screen, progress bar and back arrow, single-select cards that advance on tap.
2. **How much English can you speak?** Four cards with signal-bar icons: "Just a few words", "Simple sentences, slowly", "I get by, but I freeze", "I can talk about most things". Maps to A1, A2, A2+ and B1.
3. **How long have you been in the US?** (Not yet, under 1 year, 1 to 3 years, more than 3 years, I'm not in the US.) Changes the examples and scenario order.
4. **Where do you need English most?** Multi-select chips, up to 3, with the count in the button: At the doctor or pharmacy, At work or a job interview, With my landlord or at home, At my kids' school, At the bank or with bills, Shopping and restaurants, With the police or on the road, On the phone, Making friends.
5. **Is something coming up soon?** "Yes, I have an appointment or call" opens one text field, "Tell us in your language" (fed to SCEN-03 later), or **Not right now**.
6. **How much time a day?** 3, 5, 10 minutes. Default 5.
7. A reaction line after the situation pick ("Good. We'll start at the pharmacy. It's the one most people need first.").

**States and edge cases.**

- Every question has "Skip". Free text is never required.
- Don't ask immigration status, gender or age.

**What the best apps do (Mobbin, iOS).** Duolingo and Speak use 4 to 5 self-rating cards with a short description each (Duolingo's bar icons, Speak's "Level 0: I know a few words" to "Level 4"). Babbel's motivation list includes "Live abroad or plan to" and caps skills at 3. Duolingo's daily goal is 4 rows (5, 10, 15, 20 min) with "I'M COMMITTED".

- [Duolingo: How much French do you know? with bar icons](https://mobbin.com/screens/ed5fd27f-19fb-48a9-ae0f-4481e5b7671a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Speak: level 0 to 4 cards (flow)](https://mobbin.com/flows/77b22c97-2cb0-450b-aa54-d31b96617ec5?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Babbel: motivations and skills, max 3 (flow)](https://mobbin.com/flows/78aaba88-e477-4ba8-b178-a7c7ac7bf41e?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Duolingo: daily goal and starting point (flow)](https://mobbin.com/flows/7d7aacbe-213b-471e-8b1f-b5b7087bcb65?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Keep answers on the device; send only coarse buckets to analytics. Drive the question list from remote config to test shorter versions.

**Watch:** Quiz completion and drop-off per question

<a id="act-04"></a>
#### ACT-04 · Microphone priming & denied recovery · P0 Launch · size S

**Why.** The app is useless without the mic, and the DEV builder found "33 of 37 first speaking sessions on mobile had zero learner turns" because a turn was sent while the iOS permission dialog was open. Ask before any session exists, and explain privacy plainly: newcomers may fear recordings (*inferred*).

**How.**

1. Screen: "Pausa listens only while you're in a conversation." Two rows: "We don't keep your voice recordings", "You can delete your conversations any time". Button **Allow microphone**, then the system prompt. Purpose string: "Pausa uses the microphone so you can practise speaking English."
2. Denied: a screen with the reason, **Open Settings**, and "Practise by typing for now" (TALK-07 type mode).
3. Granted: a 2-second level check ("Say 'hello'"), with a moving meter, so the user knows we can hear them before the first conversation.

**States and edge cases.**

- Permission revoked later: the conversation screen shows the same recovery card instead of connecting.
- No input level after 5 seconds of the check: "We can't hear you. Is your phone on mute or a headset connected?"

**What the best apps do (Mobbin, iOS).** Priming screens say when the mic is on and what happens to voice data (Spotify DJ: "Your microphone will only be on while you're making a music request", plus "You're in control"). Duolingo ABC promises "We won't store any voice data!". Sonos explains what you lose if you don't allow it.

- [Spotify: mic priming with when it's on and voice-data control](https://mobbin.com/screens/0831a00e-8379-44a1-8992-f3e79dcd3cdb?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Duolingo ABC: Allow speaking exercises, no voice data stored](https://mobbin.com/screens/5ac02ec1-67f7-4297-ba40-53d95c97e9a0?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Sonos: what if I don't allow microphone access?](https://mobbin.com/screens/dd171753-8f72-4edf-bf9b-eb90e13fead7?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- `expo-audio` permission API; the WebRTC module requests the mic again on connect, which is silent once granted.

**Watch:** Mic opt-in rate; sessions with zero learner turns (target under 5%)

<a id="act-05"></a>
#### ACT-05 · Free first conversation · P0 Launch · size M

**Why.** This is where the wedge has to land, before the price. Talko charges first and talks later. Review anger about "free" claims is constant (Learna Nov 10, Aug 18, Mar 12; Loora Feb 25). A 3-minute conversation costs about $0.12 (Build brief).

**How.**

1. Intro: "Let's try one. You're at a pharmacy and need something for a cough. Speak when you're ready. If you get stuck, say it in Spanish." **Start** (no paywall, no account).
2. The live conversation screen (TALK-01) with the lifeline on and the partner speaking at 0.85x for A1 and A2.
3. The scenario is scripted to create one natural freeze: the pharmacist asks a question that beginners usually can't answer ("Is it a dry cough or a wet cough?"), so most people meet the lifeline in the first minute.
4. Hard stop at 3 minutes of live time: the partner closes the scene ("Here you go. Feel better!"), then a short recap (TALK-10): tasks done, the phrase from the lifeline, "You spoke for 1 min 20 s".
5. **Continue** goes to the plan summary (ACT-06).

**States and edge cases.**

- Fewer than 2 learner turns after 60 seconds: the partner offers the hint (TALK-04) in the learner's language.
- WebRTC fails: start the same scenario in standard voice (TALK-07) without saying "error".
- Already used on this device (reinstall): skip to the plan summary with "Welcome back".

**What the best apps do (Mobbin, iOS).** Voice-first products put a voice step inside onboarding with a clear skip: Mindtrip's "Let's talk about how you like to travel" with **Start voice interview** and **Skip interview**; Numo's big record control with a tip and a language chip. Sesame starts a voice call from a single round button, shows "Connecting...", then a call bar with hang-up, mic and speaker, and ends on a star-rating card with the call length.

- [Mindtrip: voice interview intro with skip](https://mobbin.com/screens/175c31a8-920c-4424-8e2f-f2a0174e2aea?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Numo: big record button with a tip and language chip](https://mobbin.com/screens/95582ff5-a3fc-456b-9064-a3f31a5255eb?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Sesame: start a call, connecting, in-call, call summary (flow)](https://mobbin.com/flows/8a613815-7299-4889-9ef6-d15536074324?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- `POST /v1/sessions { kind: "trial" }`. The server allows one per device (App Attest token + RevenueCat id) and caps it at 180 seconds.
- Log `first_conversation_completed` when learner turns ≥ 4.

**Watch:** First-conversation completion (4+ learner turns), lifeline use in the first conversation

<a id="act-06"></a>
#### ACT-06 · Plan summary · P0 Launch · size S

**Why.** After the conversation, play the user's answers back as a plan so the paywall feels like the next step, not a toll. Talko ends onboarding with a plan roadmap and **Get my plan**.

**How.**

1. A 3-second loader that ticks off real items: "Your level: A2", "First 5 situations: pharmacy, doctor, landlord, school, bank", "Partner speed: a little slower", "Daily reminder: 7:30 pm". One Yes/No question mid-way: "Do you want Pausa to wait longer when you pause?" (Yes sets eagerness low; it's the default).
2. "Your plan" screen: three rows (what you'll practise, how long a day, when we'll remind you) and the phrase they just learned in a card. **Continue**.

**What the best apps do (Mobbin, iOS).** A loader with checked rows that echo the answers and one question at about 60% (Speechify "finalizing your listening plan" with "Do you have a learning disability like ADHD or dyslexia?"), then a ready screen with 4 or 5 short rows (Liven).

- [Speechify: plan loader with checks and a mid-load question](https://mobbin.com/screens/540cc010-4a98-4510-a075-b44abc2464bb?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Liven: personalized program is ready](https://mobbin.com/screens/73b8df64-3d5e-4f04-9562-01a7e906c079?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Client-only. Use the time to load the paywall and cache the first five scenarios' phrase audio.

**Watch:** Reach-paywall rate

<a id="act-07"></a>
#### ACT-07 · Paywall with trial timeline & reminder · P0 Launch · size M

**Why.** The money. Talko sells weekly $9.99 to $14.99 and yearly $59.99 to $119 with a 3-day trial behind a toggle. Learna's Nov 10 reviewer wasn't warned before the charge. We price against Talko and promise the reminder.

**How.**

1. Header: "Keep talking. 3 days free." Under it, the phrase card from their first conversation.
2. Timeline (dated): **Today** full access · **Day 2** "We'll remind you" · **Day 3** "Trial ends, you're charged on Dec 1. Cancel any time before."
3. Two plan cards, Yearly preselected: **Yearly $69.99**, "3 days free, then $69.99 a year · $1.35 a week", badge "Save 86%"; **Weekly $9.99**, "3 days free, then $9.99 a week". The billed amount is the biggest number on each card.
4. CTA follows the selected plan: "Start 3 free days". Line under it: "No charge today. We'll remind you a day before."
5. Footer: Restore, Terms, Privacy. Close X visible after 2 seconds.
6. After purchase: "You're in" with the reminder date, schedule the local notification for 24 hours before the trial ends, then Today.

**States and edge cases.**

- Purchase cancelled or failed: stay, short message. Offline: cached prices or a retry, never blank. Already subscribed: Restore and skip.
- Not eligible for a trial (used before): cards say the price only and the CTA says "Subscribe".

**What the best apps do (Mobbin, iOS).** Language-app paywalls lead with the yearly plan marked best value and put the trial terms in a line under the CTA (CapWords "Try 3 days free, then S$19.98/year"; Speak "No payment due now. Cancel anytime." and "Try for $0.00, then $129.98 per year"). Buddy puts "How your free trial works" as a timeline above the plan cards. Speak follows purchase with a screen promising an email reminder and showing the date the subscription starts.

- [Speak: two plans and "No payment due now"](https://mobbin.com/screens/77414034-af28-4040-ad58-d67ae6ab6718?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [CapWords: yearly best value with 3-day trial line](https://mobbin.com/screens/06f156bf-18f7-4bdc-b26c-14bf726efb69?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Buddy: free-trial timeline above plan cards](https://mobbin.com/screens/d81d0d25-b0c2-4138-a32e-759950886662?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Speak: "we'll remind you" with the start date](https://mobbin.com/screens/bbf327aa-adec-46a7-8fd2-70a2dc7edb38?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- RevenueCat offering `default`, packages `$rc_weekly` and `$rc_annual`, entitlement `pro`. Paywall built in-app (not a remote template) so the phrase card and timeline dates are real.
- Experiments: yearly vs weekly preselected; $59.99 vs $69.99 vs $79.99 yearly; soft vs hard paywall.

**Watch:** Paywall → trial, trial → paid, refund rate

<a id="act-08"></a>
#### ACT-08 · Exit offer · P1 Parity · size S

**Why.** A one-time discount on first close recovers some of the people who leave. Shown once, with a real deadline.

**How.**

1. First close only: "One-time offer: your first year for $39.99" with $69.99 struck through, "That's 77 cents a week", **Claim offer** and **No thanks**.
2. No countdown timer. "This offer is only on this screen."
3. No thanks → the app in its locked state (ACC-03).

**What the best apps do (Mobbin, iOS).** One price, the struck original, the weekly or monthly equivalent and a line that it disappears ("Close this page, and it's gone forever.", Sunlitt).

- [Sunlitt: one-time offer, struck price, gone when closed](https://mobbin.com/screens/0c960695-73aa-4a20-ac28-86648ddf5246?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Second offering `exit_offer` with an introductory price on the yearly product. Store "exit offer seen" in SecureStore.

**Watch:** Exit-offer conversion, blended revenue per install

<a id="act-09"></a>
#### ACT-09 · Practice reminder · P0 Launch · size S

**Why.** A daily habit needs a nudge, and the reminder is also how we deliver the trial-end notice. Speak primes notifications inside onboarding ("Want us to help?").

**How.**

1. After purchase (or after the paywall is closed): "When should we remind you?" Time picker defaulting to 7:30 pm, weekday chips, **Save** and **Not now**. Then the system prompt.
2. Reminder copy rotates through the user's situations, in their language: "5 minutes: practise the pharmacy before your next visit."
3. If a SCEN-03 appointment has a date, one reminder the evening before: "Tomorrow: your call with the landlord. Practise it now?"

**What the best apps do (Mobbin, iOS).** A single time field with "Save & continue" and "I'll do this later" (Uxcel), or day chips plus a time (Babbel, Calm). Speak asks "Want us to help?" with "Not right now" before the system dialog.

- [Uxcel: daily reminder time with a later option](https://mobbin.com/screens/c132292c-29be-4abb-97cc-f79c3caacd87?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Babbel: reminder days and time](https://mobbin.com/screens/2a6c63e3-9c80-46a1-a5dd-a2e05902411f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Speak: notification priming before the system prompt (flow)](https://mobbin.com/flows/77b22c97-2cb0-450b-aa54-d31b96617ec5?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- `expo-notifications` local schedules only; no push server needed at launch.

**Watch:** Notification opt-in, D1 return rate

<a id="act-10"></a>
#### ACT-10 · Account & sync · P1 Parity · size M

**Why.** Phrases and recaps live on the phone. A new phone loses them. ELSA's Nov 25 reviewer couldn't log in after paying, so accounts must never block use.

**How.**

1. Optional "Keep your phrases if you change phones" card on Me after 3 sessions: **Continue with Apple**, **Continue with Google**, email code. Never required.
2. Signed in: sync saved phrases, recaps and progress (not audio).
3. Settings → Account: signed-in state, last sync, sign out, delete account (ACC-04).

**What the best apps do (Mobbin, iOS).** Speak offers Email, Google, Apple and Facebook on one sheet with "Already have an account? Log in".

- [Speak: sign-up options](https://mobbin.com/screens/3b88f3b6-0b11-48f1-85bf-ab1aebe3bf2e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Alias the anonymous RevenueCat id on sign-in. Sign in with Apple is required if Google is offered (App Review 4.8); in-app account deletion is required (5.1.1(v)).

**Watch:** Sign-in rate, restored users

<a id="act-11"></a>
#### ACT-11 · Rating ask after a good session · P1 Parity · size S

**Why.** Talko asks for a rating during onboarding, before value. Ask after a session where the learner did well instead.

**How.**

1. Trigger: the third completed conversation with all tasks done and no "cut me off" report. In-app "How was this conversation?" with 5 faces.
2. 4 or 5: the system review prompt (`expo-store-review`). 1 to 3: "What went wrong?" chips (It cut me off, It didn't understand me, Too fast, Too easy, Too hard, Other) feeding ACC-06.

**What the best apps do (Mobbin, iOS).** Liven asks for stars and an optional comment on the lesson-complete screen. Sesame puts a 5-star card with the call length on the home screen after a call.

- [Liven: lesson complete with stars and optional comment](https://mobbin.com/screens/6083e40f-14a7-4c98-94f6-db9baf1bfe0b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Sesame: post-call rating card (flow)](https://mobbin.com/flows/8a613815-7299-4889-9ef6-d15536074324?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Watch:** Ratings per 1,000 installs, average rating

### Conversation

The wedge lives here. A conversation that waits, rescues the learner in their own language, and never makes a mis-hearing feel like their fault.

<a id="talk-01"></a>
#### TALK-01 · Live voice conversation · P0 Launch · size L

**Why.** Every competitor that matters makes the learner press a button to talk (Talko, Speak, Learna, Lingo AI, YayTalk), and reviewers hate it: "You constantly have to press and hold the microphone button" (Learna, Oct 19); "It is not live talking at all" (Lingo AI, Sep 29). A hands-free call is what Learna's reviewer thought he was buying.

**How.**

1. Full-screen modal, dark by default. Top bar: **X** (end), the scenario's current task as a pill ("Ask for cough medicine", with a 1/3 counter; tap to see all tasks), a settings icon (TALK-09).
2. Centre: the partner's portrait (a calm photo-style illustration or initials, no cartoon) with a ring that shows state: **listening** (thin ring breathing with the learner's voice level), **thinking** (soft pulse, under 1 second normally), **speaking** (ring animates with the partner's audio level).
3. Below: captions. The partner's last line in large text with three icons: replay, slow replay, translate (TALK-06). The learner's live caption under it in a lighter style as they speak.
4. Bottom bar: **Mute** (mic off), **Hint** (TALK-04), **Type** (TALK-07), and a large round **I'm done** button that appears only while the learner is speaking or has paused, so they can hand the turn over at once.
5. The first line of copy, shown before the partner's first words: "Speak when you're ready. I'll wait." (TALK-02).
6. The session ends when the partner calls `end_scenario`, the learner taps X ("End conversation?" sheet: **End and see recap** / **Keep talking**), or the 12-minute limit is reached (the partner wraps up in character).

**States and edge cases.**

- Connecting (TALK-08), paused by a phone call ("Paused. Tap to continue"), mic muted (ring greyed, "You're muted"), headphones connected or removed (keep going, no reconnect), app backgrounded (pause and end the response; resume on return within 2 minutes, else end with a recap).
- The partner talks over the learner: barge-in is on, so the partner stops when the learner speaks.

**What the best apps do (Mobbin, iOS).** Voice-AI apps make the call screen one big state visual with few controls: Google Search Live shows "Listening... Speak now to continue the conversation" with Mute, Video and Transcript; Pi shows "Pi is listening.." with captions, mic and close; WhatsApp's Meta AI call shows a waveform, captions and keyboard, speaker, mute and a red end button; Meta AI's orb has a timer and a "Talk or type…" field. Speak's roleplay is the incumbent pattern to beat: a 3D character in a street scene, the task in a pill at the top, the line with hide, translate and replay icons, hint and sparkle buttons, and a big mic button.

- [Google Search Live: Listening, Mute, Transcript](https://mobbin.com/screens/b1ede01b-db3f-432e-8df6-2c659f1e96eb?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Pi: is listening, CC, mic, close](https://mobbin.com/screens/7f86354d-c06a-4c2f-8396-616c1ac2995c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [WhatsApp Meta AI: full-screen call with captions](https://mobbin.com/screens/dec0a731-2082-472d-b294-c3503e650710?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Meta AI: orb, timer, captions, Talk or type](https://mobbin.com/screens/a13d716b-b9dc-4775-9934-b5c881b221a3?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Speak: roleplay with task pill and mic button (incumbent)](https://mobbin.com/screens/bd1e2ff5-6a71-4579-b3c2-bd86055ef9f5?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Sesame: calling an AI agent (flow)](https://mobbin.com/flows/8a613815-7299-4889-9ef6-d15536074324?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- `POST /v1/sessions` → ephemeral secret → WebRTC (`react-native-webrtc`): add the mic track, open the `oai-events` data channel, post the SDP offer to `/v1/realtime/calls`, play the remote audio track.
- Handle data-channel events: speech started and stopped, input transcription deltas (learner caption), output transcript deltas (partner caption), function calls (`show_lifeline`, `show_correction`, `show_hint`, `mark_task_done`, `end_scenario`), `response.done`, `error`. Answer each function call with a `function_call_output` and `response.create`.
- Keep a local `Turn[]` and `SessionEvent[]` log in SQLite as you go; send it to `/end` for the recap.
- iOS audio session `playAndRecord`, mode `voiceChat`, default to speaker, allow Bluetooth.
- Instructions (built on the server): role and personality, scenario, tasks, learner level and native language, "speak in short sentences of 6 to 12 words at A1–A2", "never finish the learner's sentence", lifeline and correction rules (TALK-03, TALK-05), "stay in character; if the learner speaks only their own language twice in a row, gently switch to the lifeline".

**Watch:** Learner turns per session, learner speaking seconds per session, cost per conversation minute

<a id="talk-02"></a>
#### TALK-02 · Patient turn-taking · P0 Launch · size M

**Why.** The heart of the wedge. "Language learners pause in the middle of sentences to find a word, and the AI jumped in every time" (DEV, Nov 20). ChatGPT's GPT-Live "jumps into conversations too quickly, cutting off their train of thought" (Android Headlines, Nov 11). The usual fix is a button (Duolingo, Fluently, the DEV builder). We fix it with timing and a visible promise.

**How.**

1. Turn detection waits longer than any default: `semantic_vad` with `eagerness: "low"`, so a mid-sentence "I need… um…" doesn't end the turn.
2. While the learner pauses, the ring around the partner fills slowly with the words "Take your time" in their language. No sound. This tells them the app is waiting, not broken.
3. At 6 seconds of silence after speech started (remote config), the lifeline chip appears (TALK-03): "Stuck? Say it in Spanish" and **Hint**.
4. At 15 seconds of silence, the partner offers help in character, slowly: "No rush. Do you want a hint?"
5. **I'm done** ends the turn at once for people who finish fast and don't want to wait.
6. If the partner does cut in, a small **"You cut me off"** button appears on the partner's caption for 5 seconds. Tapping it stops the partner, logs a `cut_me_off` event, raises the wait for the rest of the session, and says "Sorry, go on."

**States and edge cases.**

- Background noise keeps the turn open: if input level stays high with no words for 10 seconds, show "It's noisy. Hold the phone closer or use push-to-talk."
- Learner asks for more time out loud ("wait, wait", "espera"): the instructions tell the model to say "Sure, take your time" and stay quiet.

**What the best apps do (Mobbin, iOS).** Voice apps show listening as a calm full-screen state with a short line (Google "Speak now to continue the conversation", Pi "is listening..", Mindtrip "Listening..." over the question with a progress bar). None of the voice screens found shows a "take your time" or thinking-time indicator, so that state is ours to design.

- [Google Search Live: listening state line](https://mobbin.com/screens/b1ede01b-db3f-432e-8df6-2c659f1e96eb?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Mindtrip: Listening over the question with a progress bar](https://mobbin.com/screens/3022caa7-dc4d-4dcd-962e-76429b77e35b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Pi: listening state with captions toggle](https://mobbin.com/screens/7f86354d-c06a-4c2f-8396-616c1ac2995c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Measure silence on the client from `input_audio_buffer.speech_started` / `speech_stopped` and the local mic level (WebRTC stats `audioLevel`), not from the server alone.
- "I'm done": send `input_audio_buffer.commit` (if needed) and `response.create`.
- Log every partner response that starts within 1.5 s of the learner's last word mid-sentence as a likely interruption, for tuning.

**Watch:** "You cut me off" taps per 100 sessions (target under 2), interruptions flagged per session

<a id="talk-03"></a>
#### TALK-03 · Say it in your language (lifeline) · P0 Launch · size M

**Why.** Beginners lose the thread when they don't know a word. "If you don't actually know the words you won't have an easy time" (Praktika, Nov 2). Mixing in your own language is what makes beginners stay: "I insert my native English from time to time. The AI understands" (Talkpal, Nov 26). Talko's native-language mode translates the tutor; nobody rescues the learner mid-sentence.

**How.**

1. The learner can switch language at any point, with no button: "I need… algo para la tos."
2. The model calls `show_lifeline({ native_text: "algo para la tos", english_text: "something for a cough" })`. A card slides up over the captions: the native words on top in grey, the English below in large type, a speaker icon (plays the English slowly), and a **Saved** check (it's added to Phrases).
3. The partner says, in character and slowly: "Try: I need something for a cough." Then waits (TALK-02).
4. The learner says it. When their English matches closely (the model judges, any wording that works), the card turns green with "You said it", and the conversation goes on. If not, the partner says it once more, then moves on kindly.
5. The lifeline chip (shown after 6 seconds of silence) does the same when tapped: "Say it in Spanish, I'll give you the English."
6. Typed lifeline: long-press the chip to type the phrase in their language (for noisy places or when speech recognition fails).

**States and edge cases.**

- Whole sentence in Spanish: the card shows the full English sentence; the partner asks them to say the first half, then the rest.
- Many lifelines in a row: after 3 in one session, the partner starts offering two-word chunks ("Say 'dry cough'") instead of whole sentences.
- Level B1: the chip appears later (10 s) and the partner asks "How would you say that in English?" before giving the answer.
- A language we don't support for the interface (for example Tagalog): the lifeline still works; explanations stay in English.

**What the best apps do (Mobbin, iOS).** Translation products show the original in one style and the translation underneath in another (Meta AI's live translation bubbles, with "They speak Spanish / You speak English"), and prompt in both languages at once ("Speak now... / Habla ahora..."). Apple's translate sheet pairs the text with a play button, Copy and Add to Favorites. No language app found lets the learner speak their own language mid-turn and get the English back.

- [Meta AI: original over translation, two languages](https://mobbin.com/screens/eb2873d4-983a-4d92-8211-af4da5625271?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Meta AI: Speak now / Habla ahora](https://mobbin.com/screens/55a61904-5362-4e9a-b67d-f64d5a976d96?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Messages: translate sheet with play and favorite](https://mobbin.com/screens/79899ce9-2486-4070-a4ec-12dd1fffbfc5?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Instructions: "If the learner uses words in {native}, call `show_lifeline` with exactly the words they said and the most natural English for this situation and their level. Then say 'Try: <english>' and wait. Don't translate the rest of the conversation."
- Eval set before launch: 200 code-switched utterances in Mexican, Caribbean and Andean Spanish and Brazilian Portuguese, scored for correct `show_lifeline` calls.
- Store each lifeline as a `SessionEvent` and a saved phrase with `source: "lifeline"`.

**Watch:** Lifelines per session, share said back in English (target over 70%), first-conversation completion with vs without a lifeline

<a id="talk-04"></a>
#### TALK-04 · "What can I say?" hint · P0 Launch · size S

**Why.** Sometimes the learner doesn't know what to say at all, in any language. Talko and Speak both offer suggested replies ("You can say:", Speak's "Stuck? Tap for a hint!").

**How.**

1. **Hint** in the bottom bar (and on the lifeline chip). Tapping it sends `hint_requested`; the model calls `show_hint` with 2 or 3 options.
2. A sheet shows the options as rows: English in bold, the translation under it, a play icon. Tapping a row plays it slowly; the learner then says it (or their own version).
3. The sheet closes when the learner starts speaking.

**What the best apps do (Mobbin, iOS).** Speak has a Hints ON toggle and a hint card at the bottom with translate and play; its Free Talk shows "Stuck? Tap for a hint!" next to the lightbulb. Ahead shows tappable reply chips above a "Start speaking" bar.

- [Speak: Hints ON toggle and hint card](https://mobbin.com/screens/4d5267dc-14e2-41c0-8959-28393a5469f0?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Speak: free talk with "Stuck? Tap for a hint!" (flow)](https://mobbin.com/flows/c0e208fa-3747-4cfe-ba5c-c0b8d1fc4053?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Ahead: reply chips above Start speaking](https://mobbin.com/screens/29b3524d-623e-47bf-a483-96b3100d9ac7?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- `show_hint` tool; if the model doesn't call it within 2 seconds, fall back to the scenario's `keyPhrases` for the current task.

**Watch:** Hints per session, learner turns within 20 s after a hint

<a id="talk-05"></a>
#### TALK-05 · Gentle corrections · P0 Launch · size M

**Why.** Talko promises it "gently corrects you in the moment... without interrupting the conversation". Over-correction puts people off ("all too eagerly - the chatbot corrects my mistakes", HN, Nov 3), while "without the fear and embarrassment of being corrected" is praise (Fluently, Nov 6).

**How.**

1. Spoken: the partner recasts naturally instead of stopping ("Oh, you *went* to the doctor yesterday? What did they say?").
2. Visual: when the model calls `show_correction`, a small chip appears under the learner's caption: "*I go yesterday* → **I went yesterday**". Tapping opens a sheet with the explanation in their language, an example, a play icon and **Got it**.
3. At most one correction every two learner turns; only errors that change the meaning, or the single most useful error for their level. Everything else waits for the recap.
4. Each chip has thumbs up and down (thumbs down sends `bad_correction` feedback).
5. Settings toggle: Corrections **During** (default) or **Only in the recap**.

**States and edge cases.**

- The "error" was a mis-hearing: the chip offers "That's not what I said" (TALK-06), which removes the correction and logs `misheard`.

**What the best apps do (Mobbin, iOS).** Duolingo Max marks each learner line with "Great ✓" or "Revision" plus a short explanation and thumbs. Speak's correction sheet shows what you said in orange, the better version in green, why, and Retry. Quizlet's "Correct answer / You said" card is the simplest form.

- [Duolingo: Great and Revision cards on learner lines](https://mobbin.com/screens/51aeb8a7-4a9a-4f3e-91b4-45a73602fd1f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Speak: correction sheet with Retry](https://mobbin.com/screens/c7abdc8b-c155-424c-b22c-ac79535784e0?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Quizlet: Correct answer vs You said](https://mobbin.com/screens/609a3ede-102a-42c0-bf90-c216edda5713?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Rules in the instructions, plus a client rate limit: drop `show_correction` calls that arrive within two learner turns of the last one (keep them for the recap).

**Watch:** Correction thumbs-down rate (target under 10%), "Only in the recap" opt-ins

<a id="talk-06"></a>
#### TALK-06 · Captions, translate, replay & fix a mis-hearing · P0 Launch · size S

**Why.** Beginners need to see and re-hear what was said. Talko's Text, Translation and Slow chips are on every line. And recognition misses hurt: "you find yourself yelling 'el' at the phone" (Speak, Nov 5); Langua "corrects" errors that weren't made (Jul 16).

**How.**

1. Partner caption: tap **replay**, **slow** (0.75x), or **translate** (shows the translation under the line). Tap any word for its meaning in a small popover.
2. Captions can be hidden (CC off) for listening practice.
3. Learner caption: what we heard. Tap it to see "We heard: *I need some for a cuff*". **That's not what I said** opens a text field prefilled with the caption to fix it, which is sent to the model as a corrected user turn, and no correction is ever given for a mis-heard word.
4. The full transcript is one swipe up, with the same controls on every line.

**What the best apps do (Mobbin, iOS).** Speak puts replay, translate and hide-text icons on each tutor line. Duolingo underlines words you can tap for meaning and offers a turtle button for slow audio. Babbel's dialogues show the translation in smaller type under each bubble.

- [Speak: line icons for replay, translate and hide text (flow)](https://mobbin.com/flows/eed0e043-6c35-48a6-9a1d-b961328770b7?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Duolingo: tap a word to see its meaning](https://mobbin.com/screens/3d1e792b-518f-4038-bc2c-30e1a9017893?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Duolingo: normal and slow playback buttons](https://mobbin.com/screens/2be3324f-b03a-42fe-81de-150a9042866b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Babbel: translation under each line](https://mobbin.com/screens/a20f1559-592f-460a-b50e-87f4e9760856?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Partner audio for replay: keep the last 3 partner responses' audio in memory from the WebRTC track (or regenerate via `/v1/audio/phrase` at 0.75x for slow).
- Word meanings: one `gpt-6-luna` call per tapped word, cached per session.

**Watch:** Mis-hearing fixes per session, translate taps per session (should fall over the first weeks)

<a id="talk-07"></a>
#### TALK-07 · Push-to-talk & type-instead fallback · P0 Launch · size S

**Why.** Hands-free is the default, but some places are noisy, some people prefer control, and WebRTC can fail. Speak has a "Can't speak now" toggle; Duolingo offers "Can't listen now".

**How.**

1. In settings and in the conversation's settings sheet: **Hands-free** (default) or **Hold to talk**. Hold to talk shows a large pill "Hold to speak, release to send" and turns off automatic turn detection.
2. **Type** in the bottom bar opens a text field; typed turns are sent as text and the partner still speaks.
3. **Standard voice**: when live voice can't start (`503`, daily limit, network), the same screen runs on HTTP turns: record with `expo-audio` → `POST /v1/sessions/:id/turns` → play the reply audio. The UI says "Standard voice" in the top bar and shows hold-to-talk.

**What the best apps do (Mobbin, iOS).** Claude's push-to-talk pill says "Hold to speak, release to send" with settings and close on either side. Speak's listening drill has a "Can't speak now" toggle at the top.

- [Claude: Push to talk, hold to speak, release to send](https://mobbin.com/screens/f191a932-d66b-4694-9996-84691bab8420?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Speak: Can't speak now toggle](https://mobbin.com/screens/8a1471fc-b4f0-4bd5-9bef-83969238d426?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Speak: record then send in free talk (flow)](https://mobbin.com/flows/c0e208fa-3747-4cfe-ba5c-c0b8d1fc4053?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Push-to-talk in live mode: session update `turn_detection: null`, then `input_audio_buffer.commit` + `response.create` on release.
- Standard voice turn on the server: `gpt-transcribe` → `gpt-6-luna` with the same instructions and tools as JSON output → phrase audio (cached) → response.

**Watch:** Share of sessions completed in each mode, standard-voice minutes

<a id="talk-08"></a>
#### TALK-08 · Connecting, waiting & error states · P0 Launch · size M

**Why.** A voice app that hangs silently loses people in seconds. Lingo AI's Sep 29 reviewer: "the response is very slow and sometimes no response but it tells you that your internet connection hit problem". The DEV builder's first sessions failed silently.

**How.**

1. **Connecting** (under 2 s target): the partner's portrait with "Connecting…", hang-up visible, "Type instead" link.
2. **Partner thinking** longer than 2 s: three-dot pulse on the ring; after 5 s, "Still thinking…"; after 10 s, retry the response once, then offer **Switch to standard voice**.
3. **Connection lost** mid-conversation: "Connection lost. Your conversation is saved." **Reconnect** (new session, same scenario, the last 6 turns sent as context) or **End and see recap**.
4. **Can't start**: "Pausa couldn't connect." **Try again**, **Use standard voice**, and the error code in small text for support.

**What the best apps do (Mobbin, iOS).** Voice-AI calls show "Connecting..." over the call controls with a text fallback already there (Sesame's "Send a text" field). FaceTime's failure state offers "Call Again" and "Close". Speak covers the character with a spinner while the reply loads.

- [Sesame: Connecting with hang up, mic, speaker and Send a text](https://mobbin.com/screens/ed737c3b-9af3-4653-90d3-08742af1e144?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Messages: call failed with Call Again and Close](https://mobbin.com/screens/50b4930a-69c8-4511-947c-2852d1db4be7?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Speak: spinner over the character while the reply loads](https://mobbin.com/screens/81883e53-7189-41c5-aed9-54e104cb493f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Measure time from tap to first partner audio frame; alert if p90 > 2.5 s.
- Reconnect builds a new client secret with a "resume" block in the instructions.

**Watch:** Session start success rate (target 98%), p50 and p90 time to first partner word

<a id="talk-09"></a>
#### TALK-09 · Voice & speed · P1 Parity · size S

**Why.** Pace is a top complaint ("I need to work hard to catch up with my AI tutor", Fluently, Nov 6). Talko has Slow per line; we also set the partner's base speed.

**How.**

1. Settings sheet from the conversation's gear: **Speed** stepped control (Slower 0.8x, A bit slower 0.9x, Normal 1.0x), default from the level; **Wait for me** (Normal, Longer, Longest: maps to eagerness and the lifeline delay); **Corrections** (During, Only in recap); **Captions** on or off; **Hands-free / Hold to talk**.
2. Changes apply from the next partner turn (session update), and are remembered.

**What the best apps do (Mobbin, iOS).** Pi's voice settings have a stepped speed control (0.5x to 1.5x) above a voice grid. Perplexity combines a voice list, a Subtitles toggle and an "AI speaking rate" slider with Save.

- [Pi: stepped speed and voice grid](https://mobbin.com/screens/c01222d5-3511-4da9-9c6e-3022224f3276?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Perplexity: voice list, subtitles and speaking rate](https://mobbin.com/screens/6152580f-fa86-4874-b466-a6a6e5890bd2?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- `session.update` for `output.speed` and `turn_detection.eagerness`; voice can only change between sessions.

**Watch:** Speed changes, sessions finished at slower speeds, "Wait for me: Longest" share

<a id="talk-10"></a>
#### TALK-10 · Recap · P0 Launch · size M

**Why.** The recap turns one conversation into progress the learner can see and keep, and it's where corrections we held back land. Speak shows a line-by-line transcript with feedback; Duolingo shows a "Key takeaway".

**How.**

1. Instant part (from local events, no wait): "You did it" with tasks checked (2 of 3), spoken time ("You spoke for 1 min 40 s"), learner turns.
2. **Phrases you needed** (lifelines and hints): English, native, play, already saved.
3. **Try this next time** (1 to 3 fixes from `gpt-6-luna` over the transcript): what you said → a better way, why in their language, play.
4. **What went well**: one or two specific wins ("You asked about the price without help").
5. Buttons: **Practise these phrases** (PRAC-02 on just these), **Try again**, **Done**. A small "How was it?" row with faces feeds ACT-11 and ACC-06.
6. Full transcript under a disclosure.

**States and edge cases.**

- Offline at the end: show the instant part, queue the rest with "We'll finish your recap when you're online."
- Very short session (under 2 learner turns): skip fixes, show "Try again" first.

**What the best apps do (Mobbin, iOS).** Duolingo's "Review your Roleplay feedback" leads with a Key takeaway card, then the transcript with Great and Revision cards. Speak ends Free Talk with "Everything looks good, nice work!" and a conversation transcript with bookmark icons per line. Vocabulary's results list puts play, favourite and save on each item.

- [Duolingo: Review your Roleplay feedback with a Key takeaway](https://mobbin.com/screens/35a6f682-bab6-4fc2-be70-b5fa58792795?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Speak: transcript with line-by-line feedback (flow)](https://mobbin.com/flows/c0e208fa-3747-4cfe-ba5c-c0b8d1fc4053?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Vocabulary: results with play, favorite and save per item](https://mobbin.com/screens/2228254f-9ef2-457c-97cc-8545678fc17d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Duolingo: Great and Revision cards in the transcript](https://mobbin.com/screens/51aeb8a7-4a9a-4f3e-91b4-45a73602fd1f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- `POST /v1/sessions/:id/end` → `gpt-6-luna` with a JSON schema for `Recap` (under 5 s). Save to SQLite.

**Watch:** Recap views, phrases practised from the recap, "Try again" rate

### Scenarios

What to talk about: the everyday situations a newcomer actually faces, and the one they face tomorrow.

<a id="scen-01"></a>
#### SCEN-01 · Scenario library · P0 Launch · size M

**Why.** Talko's strength is the situation list (renting, the doctor, ordering food, the police, banking, Call 911). Ours has to cover the same life areas for US newcomers, in an adult style.

**How.**

1. Talk tab. Top: a search field ("pharmacy, landlord, interview…", searches English and native titles) and two large cards: **Prepare for a real conversation** (SCEN-03) and **Free talk** (SCEN-05).
2. Rows by life area, each a horizontal list of scenario cards (photo-style image, title in English with the native title under it, minutes, level dot, a check when done): Health (pharmacy, doctor's appointment, describing pain, urgent care), Home (renting, broken heater, security deposit, neighbours), Food (fast food, restaurant, grocery), Work (job interview, first day, asking for a day off, payroll problem), Money (opening a bank account, a wrong bill), School (parent-teacher meeting, school office), Transport (bus, car repair, DMV), Safety (traffic stop, reporting a theft, calling 911), Social (small talk with a neighbour, a party), Phone (P2, SCEN-06).
3. Launch with 40 scenarios (4 per area), A1 to B1, written once with `claude-sonnet-5.5` and reviewed by a person; each has 3 tasks, 5 key phrases and an opening line.
4. Locked state for non-subscribers: cards visible, a lock on start (ACC-03).

**What the best apps do (Mobbin, iOS).** Speak's Topics tab is a 2-column grid of character cards ("At a Crêperie", "At a Coffee Shop") with a floating **Create your own** button. Vocabulary's Explore topics puts shortcuts (Favorites, Collections, Your own words, History) above a topic grid with search. Alan uses category rows ("Important event: Before a test, Before a date") of short cards with durations.

- [Speak: Topics grid with Create your own](https://mobbin.com/screens/ac9f3c9b-dbb1-410c-b904-31a617816bec?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Vocabulary: Explore topics with shortcuts and search](https://mobbin.com/screens/f592721a-7312-4d20-8116-e0f961ebf28c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Alan: category rows of short sessions (structure only)](https://mobbin.com/screens/6f628c89-4d9d-45a4-b31b-cc176d549270?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Catalogue bundled as JSON (`Scenario[]`) with images; `GET /v1/scenarios?since=` for updates.

**Watch:** Scenario starts per user per week, share of areas tried

<a id="scen-02"></a>
#### SCEN-02 · Scenario brief & warm-up · P0 Launch · size S

**Why.** Beginners need to know where they are and what to achieve before they speak. Talko runs a watch-and-repeat warm-up before its roleplay; Speak shows a scenario description, a task list and a phrasebook.

**How.**

1. Sheet over the library: image, title, two lines of setting ("You're at a pharmacy. You have a cough and need medicine."), who you'll talk to (partner name and role), and **Your tasks** as a 3-item checklist in English with the native text under each.
2. **Key phrases** (collapsed by default for A2+, open for A1): 5 rows, English, native, play.
3. **Warm up** (optional, 30 s): hear and repeat 2 key phrases (uses PRAC-03 inline).
4. **Start conversation**. Also **Hold to talk instead** as a small link for people who want it.

**What the best apps do (Mobbin, iOS).** Speak's roleplay intro: Chat mode / Immersive mode toggle, character, title, a short scene, a Tasks checklist, **View phrasebook** and **Start lesson**. Its Q&A lesson begins with "Section 1: Warm-up, Question 1/9" and a hint line under each prompt. Babbel shows a dialogue with translations and "Listen to dialogue".

- [Speak: scenario intro with tasks and phrasebook](https://mobbin.com/screens/8e6149f0-02f6-4b24-b8fa-029f51b26f3d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Speak: warm-up section before the lesson (flow)](https://mobbin.com/flows/eed0e043-6c35-48a6-9a1d-b961328770b7?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Babbel: dialogue with translations and Listen to dialogue](https://mobbin.com/screens/a20f1559-592f-460a-b50e-87f4e9760856?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Phrase audio pre-generated for the catalogue at build time and bundled (no network for the brief).

**Watch:** Brief → conversation start rate, warm-up use

<a id="scen-03"></a>
#### SCEN-03 · Prepare for a real conversation · P1 Parity · size M

**Why.** Newcomers have a specific moment coming: a call with the landlord, a doctor's visit Thursday. "Practising ordering in a restaurant in an app before trying it in real life... you can't practise every situation" (HN, Nov 5). Generic topics get repetitive ("What's your favorite movie?", Loora, Nov 7). Speak has "Create your own lesson"; Talko has a fixed catalogue.

**How.**

1. **Prepare for a real conversation** card. One screen: "What's coming up? Tell us in your language." Large text field with a mic button for dictation (in their language) and 3 example chips ("Call my landlord about the broken heater", "Doctor appointment about my knee", "Ask my boss for Friday off"). Optional **When?** date.
2. **Make it** → 5-second loader → a brief (SCEN-02 layout) built for them: who they'll talk to, 3 tasks, 5 key phrases, and one likely complication ("The landlord may say he can't come until next week").
3. **Practise** starts the conversation. After the recap, **Make a pocket card** (SCEN-07).
4. Saved under "Your situations" at the top of the Talk tab; a reminder the evening before the date (ACT-09).

**States and edge cases.**

- Off-topic or unsafe input (medical or legal advice requests): the brief practises the conversation, never gives advice; a line says "Pausa helps you practise what to say. It doesn't give medical or legal advice."

**What the best apps do (Mobbin, iOS).** Speak's "Create your own lesson" has three fields (Your role, AI's role, Describe the scenario and topic) with magic-wand fill icons, a Chat / Immersive toggle and Start.

- [Speak: Create your own lesson](https://mobbin.com/screens/2dbc3eef-819c-4503-9163-6de6fa5ac1bc?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Speak: Create your own entry point on Topics](https://mobbin.com/screens/ac9f3c9b-dbb1-410c-b904-31a617816bec?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- `POST /v1/scenarios/custom` → `gpt-6-luna` with a `Scenario` JSON schema; reject and retry if tasks or phrases are missing. Store on the device and the server (30 days).

**Watch:** Custom scenarios per user, D30 retention of users who made one

<a id="scen-04"></a>
#### SCEN-04 · Characters · P1 Parity · size S

**Why.** Talko says each AI character "has its own personality and speaking style". Different voices and accents prepare learners for real people. We keep them adult and calm.

**How.**

1. Each scenario has a default partner (the pharmacist, the landlord). In Free talk and Prepare, a **Talk with** row lets the user pick from 6 characters: name, one-line personality ("Ana: patient, speaks slowly", "Marcus: friendly, talks fast like a real New Yorker"), accent label (US general, Southern, New York, Latino English), and a play sample.
2. The last-used character is remembered per scenario type.

**What the best apps do (Mobbin, iOS).** Sesame's "Select your agent" sheet: a name, one sentence of personality and **Select Charlie**, swiped as a carousel. Character AI shows the voice with play and **Change**. Speechify labels voices by region (Brasil, Portugal).

- [Sesame: select your agent (flow)](https://mobbin.com/flows/78df2155-f1fa-4a90-bef2-720d5ae86b8b?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Character AI: voice with play and Change](https://mobbin.com/screens/ccb530e1-f252-4dee-8b98-e7335416c107?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Speechify: voices by language and accent](https://mobbin.com/screens/2536e674-d362-41f4-9346-fa5c18b60471?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- A character = realtime voice + speed + personality block in the instructions. Portraits: simple illustrated or photographic busts, not cartoons.

**Watch:** Character switches, sessions per character

<a id="scen-05"></a>
#### SCEN-05 · Free talk · P1 Parity · size S

**Why.** Once a learner is past the basics they want open conversation, which ChatGPT offers for free. Ours keeps the patience, lifeline and recap.

**How.**

1. **Free talk**: pick a character, optionally a topic chip (your day, your country, your job, your family, news), then the same conversation screen with no tasks pill. Ends any time with a recap.
2. The partner remembers 3 facts from past free talks ("Last time you said your daughter started school. How's it going?") to avoid Loora's repeated questions.

**What the best apps do (Mobbin, iOS).** Speak's Free Talk opens with the tutor's line and its translation, a dashed "Press Record" field with a lightbulb, and a big mic; its Tutor chat has "Tap here to speak!" next to a text field.

- [Speak: starting a free talk (flow)](https://mobbin.com/flows/c0e208fa-3747-4cfe-ba5c-c0b8d1fc4053?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Speak: chatting with Tutor (flow)](https://mobbin.com/flows/713a7d7b-ca8f-49e4-8722-d4e9ee07771e?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Memory: 3 to 5 short facts extracted in the recap call, stored on the device and sent in the next free-talk instructions.

**Watch:** Free-talk minutes per paying user (watch cost)

<a id="scen-06"></a>
#### SCEN-06 · Phone-call practice · P2 Edge · size M

**Why.** Phone calls are harder than face to face (no lips, bad audio, hold menus). Talko lists "Call 911"; the onboarding situation list includes "On the phone" (ACT-03).

**How.**

1. Phone scenarios look like a phone call: caller name, timer, mute, speaker, keypad, red end.
2. Optional "phone line" audio filter on the partner's voice, an automated menu at the start ("Press 1 for appointments") the learner answers by saying or tapping the number, and a hold message.
3. Scenarios: calling the doctor's office, the landlord, the electric company, a school absence line, 911 practice (clearly labelled as practice).

**What the best apps do (Mobbin, iOS).** Sesame's AI call: one call button, "Connecting...", then a bottom bar with hang-up, timer, mic and speaker.

- [Sesame: calling an AI agent (flow)](https://mobbin.com/flows/8a613815-7299-4889-9ef6-d15536074324?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Filter: a band-pass on the remote audio track on device (or pre-processed audio for the menu prompts).

**Watch:** Phone scenarios completed

<a id="scen-07"></a>
#### SCEN-07 · Pocket card · P1 Parity · size S

**Why.** The practice is for a real moment. A card of the 5 lines they need, readable and playable at the counter, carries the app into real life (*inferred*; no competitor found does this).

**How.**

1. From a recap or a Prepare brief: **Make a pocket card**. Title ("Pharmacy: cough medicine"), 5 lines in large English text with the native text under each and a play button.
2. **Show** opens one line full screen in very large type, for showing to the other person if speaking fails, with a play button that plays it aloud.
3. Saved under Phrases → Pocket cards; works offline; Share as an image.

**What the best apps do (Mobbin, iOS).** Apple's translate sheet pairs the translation with play, Copy and Add to Favorites. Speak's Saved Lines lists each line with a speaker icon and its translation. No app found shows a full-screen "show this to the other person" card, so that screen is ours.

- [Messages: translate sheet with play, copy, favorite](https://mobbin.com/screens/79899ce9-2486-4070-a4ec-12dd1fffbfc5?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Speak: Saved Lines with audio and translation](https://mobbin.com/screens/226b3b70-10ba-46c6-9acc-b7e7950a16a4?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- `POST /v1/pocket-cards` picks the lines (`gpt-6-luna`), audio from `/v1/audio/phrase`, cached on the device. Share with `react-native-view-shot` (already in the repo's app).

**Watch:** Pocket cards opened on a different day from creation, shares

### Practice

Keep the phrases the learner needed, and make them say them again.

<a id="prac-01"></a>
#### PRAC-01 · Saved phrases · P0 Launch · size S

**Why.** Every lifeline, hint and fix is a phrase the learner needed; keeping them is the simplest proof of progress. Speak has Saved Lines; Babbel has a review list by stage.

**How.**

1. Phrases tab, top segment: **Phrases** · Pocket cards · Fixes (P2). The list: English in bold, native under it, a play icon, a source tag (From a conversation, Lifeline, Hint), grouped by scenario, newest first, with search.
2. Swipe to delete; long-press to edit the translation.
3. Top button **Practise 5 now** (PRAC-02).

**What the best apps do (Mobbin, iOS).** Speak's Saved Lines: search, Recent list with speaker icon and translation per line, "…" menu, **Review Saved Lines**. Babbel's All items has stage chips, Play all and a bookmark per item.

- [Speak: Saved Lines](https://mobbin.com/screens/226b3b70-10ba-46c6-9acc-b7e7950a16a4?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Babbel: All items with stages and Play all](https://mobbin.com/screens/f49fcd5e-25cb-41ba-9646-9a77fe40540c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Vocabulary: results with save per item](https://mobbin.com/screens/2228254f-9ef2-457c-97cc-8545678fc17d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- SQLite table `phrases(id, en, native, source, scenarioId, createdAt, audioPath, reviewDueAt, ease)`.

**Watch:** Phrases per user, phrase plays per week

<a id="prac-02"></a>
#### PRAC-02 · Say-it-back review · P1 Parity · size M

**Why.** Seeing a phrase isn't the same as producing it. A short daily review of yesterday's phrases, by voice, gives a reason to open the app on days without a full conversation.

**How.**

1. Today card "Say yesterday's phrases (2 min)". One card at a time: the **native** text and a situation line ("At the pharmacy, you want to say…"); the learner says it in English.
2. Result: "We heard: *I need something for a cough*" with matched words green and missing ones grey, then **Got it** / **Again**. Play the model answer any time.
3. Spaced: phrases come back after 1, 3, 7 and 14 days; "Again" resets.
4. End: "5 of 5. See you tomorrow." with the streak (HOME-03).

**What the best apps do (Mobbin, iOS).** CapWords' card shows the phrase with IPA and "Hold to speak → master the word!" under a mic. Headway's Library has a Spaced Repetition entry with **Repeat 2 cards**. Babbel's home has a "Time to review" card with **Review now**.

- [CapWords: Hold to speak card](https://mobbin.com/screens/6a6db198-c314-44a6-bc3d-8d8beac946b8?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Headway: spaced repetition, Repeat 2 cards](https://mobbin.com/screens/be1d02b1-0cae-4045-bb28-2fb90803e138?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Babbel: Time to review card on home](https://mobbin.com/screens/832f5742-a189-409a-8bb1-06f5ed82bb60?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Hold-to-record with `expo-audio` → `POST /v1/drills/check`. No live session needed, so it's cheap (about $0.0005 a card).

**Watch:** Daily review completion, D7 retention

<a id="prac-03"></a>
#### PRAC-03 · Listen & repeat drill · P1 Parity · size M

**Why.** Talko's "Listen & Repeat" step and "AI Pronunciation Coach" are parity. We give an honest "we heard / try again" check, not a fake score.

**How.**

1. Inside a brief's warm-up or from any phrase: play the line (normal or slow), hold to repeat.
2. Result: the line with each word marked heard (dark) or not heard (grey underline), "We heard: …", a tip in their language when a common sound is missed ("'th' in *throat*: tongue between your teeth"), **Try again** / **Next**.
3. Never a percentage at A1–A2; a simple "Clear" / "Almost" / "Try again" label.

**What the best apps do (Mobbin, iOS).** Speak's listening drill shows the line with a check, its translation, Restart, a CC toggle, skip back and forward and a 1.25x speed control, with "Can't speak now" at the top. Duolingo's roleplay shows the line with TRANSLATE above a recording waveform, and its speaking lesson flow ends on "Lesson complete!" with stats. Quizlet's "You said / Correct answer" is the result layout.

- [Speak: phrase card with Restart, CC and speed](https://mobbin.com/screens/8a1471fc-b4f0-4bd5-9bef-83969238d426?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Duolingo: line with TRANSLATE and recording waveform](https://mobbin.com/screens/255e5cef-eff5-49a3-b645-60eeba667138?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Duolingo: completing a speaking lesson (flow)](https://mobbin.com/flows/eeed3ac8-ec59-44f8-9758-a08ada0a1063?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Quizlet: You said vs Correct answer](https://mobbin.com/screens/609a3ede-102a-42c0-bf90-c216edda5713?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- `gpt-transcribe` with the target text as a prompt hint would bias toward success, so don't pass it; diff the plain transcript against the target (normalised, contractions expanded).
- Tips come from a small table of common Spanish- and Portuguese-speaker sounds (th, v/b, short i, final consonants), triggered by which words were missed.

**Watch:** Drills per week, "Clear" rate over time

<a id="prac-04"></a>
#### PRAC-04 · Fixes to work on · P2 Edge · size S

**Why.** The same error across sessions ("I have 30 years") is the most useful thing to practise. Nobody we found groups a learner's repeated errors.

**How.**

1. Phrases → **Fixes**: errors grouped by pattern ("Past tense: *I go yesterday* → *I went yesterday*", seen 4 times), each with an explanation in their language and **Practise** (3 say-it-back cards built from their own sentences).
2. A pattern drops off after 3 sessions without it.

**What the best apps do (Mobbin, iOS).** Speak's correction sheet (said, better, why, Retry) is the per-item layout to reuse.

- [Speak: correction sheet with Retry](https://mobbin.com/screens/c7abdc8b-c155-424c-b22c-ac79535784e0?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- The recap call also returns `pattern` keys for fixes; group on the device.

**Watch:** Repeat errors per 10 sessions (lower is better)

### Home & progress

A reason to come back every day, and proof that it's working.

<a id="home-01"></a>
#### HOME-01 · Today · P0 Launch · size M

**Why.** A weekly plan needs a daily habit. Talko's Home is a path of lesson steps; Speak's home leads with "Next up in course". Ours leads with one situation and one short review.

**How.**

1. Greeting in their language ("Buenas tardes, Ana") and the streak week strip (7 dots).
2. **Today's situation** card (large): image, title ("At the doctor: describe your pain"), minutes, **Start**. Picked from their ACT-03 situations, in order, skipping done ones; swipe for 2 alternatives.
3. **Say yesterday's phrases** card with the count (PRAC-02), shown when there are phrases due.
4. **Coming up** card when a SCEN-03 situation has a date in the next 3 days: "Thursday: doctor about your knee. Practise again?"
5. **Your last conversation**: one line of its recap with a link.

**What the best apps do (Mobbin, iOS).** Babbel's home: greeting, Today / Learning plan tabs, course progress ("Newcomer (A1) - Course 1, 8/12 lessons") and a "Time to review" card. Speak's home: "Welcome back", "Next up in course" with a big Start, a trial button, and a streak card. stoic. puts a week strip over two big cards with **Begin**.

- [Babbel: home with A1 progress and Time to review](https://mobbin.com/screens/832f5742-a189-409a-8bb1-06f5ed82bb60?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Speak: onboarding ending on the home screen (flow)](https://mobbin.com/flows/77b22c97-2cb0-450b-aa54-d31b96617ec5?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [stoic.: week strip over two Begin cards (structure only)](https://mobbin.com/screens/43f0d9ab-935e-4e60-bc0e-e36e1b00b568?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Speak: course path entry into a lesson (flow)](https://mobbin.com/flows/eed0e043-6c35-48a6-9a1d-b961328770b7?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- All from local state (SQLite); no network needed to render.

**Watch:** DAU/WAU, Today → conversation start rate

<a id="home-02"></a>
#### HOME-02 · First-run checklist · P0 Launch · size S

**Why.** The trial is 3 days. The learner needs to feel the habit inside it: a second conversation, a review and a reminder.

**How.**

1. Top of Today during the trial: "Your first 3 days" with 4 rows and a progress bar: **First conversation** (already done, checked), **Practise your saved phrases**, **Try a second situation**, **Prepare for something real** (SCEN-03, or "Set your reminder" if they have no appointment).
2. Hides after all are done or after day 7, with **Hide**.

**What the best apps do (Mobbin, iOS).** Strava's "Here's how to get started" with 0/4 rows and chevrons; Preply's numbered "Get started on Preply" steps with the next one expanded.

- [Strava: get-started checklist 0/4 (structure only)](https://mobbin.com/screens/91cd1603-5d79-4dfa-914c-3bb3bdcf78a5?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Preply: numbered get-started steps](https://mobbin.com/screens/c3d369c6-c1bd-4deb-8daa-62903d11d95b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Watch:** Checklist completion within the trial, trial → paid by checklist progress

<a id="home-03"></a>
#### HOME-03 · Session complete & streak · P1 Parity · size S

**Why.** Small wins keep beginners going. Talko shows "Keep it up!" and "Bravo!"; CapWords shows a day streak with words learned.

**How.**

1. After the recap's **Done**: a short screen with the streak count, the week strip with today filled, and one number ("12 phrases saved this week").
2. A streak counts any of: a conversation, a 5-card review, or a drill. One free "streak freeze" a week, shown in the strip.
3. No XP, no leagues.

**What the best apps do (Mobbin, iOS).** CapWords: "2 Day streak, you learned 4 words, 75% rate, Needs review 1" with **Review Again** and a calendar. Mimo: three stats and a daily-goal bar under "Lesson complete!".

- [CapWords: day streak with words and review count](https://mobbin.com/screens/e5673646-4d12-4608-9c2a-af50f16b39f6?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Mimo: lesson complete with a daily-goal bar](https://mobbin.com/screens/b5772854-5c51-4fca-b828-0df669bfa4d4?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Watch:** 7-day streak share

<a id="home-04"></a>
#### HOME-04 · Progress · P1 Parity · size M

**Why.** "Am I getting better?" Paying weekly needs a visible answer. Talko promises Day 1, Day 7, Day 30 milestones.

**How.**

1. Me → Progress: **Minutes spoken** this week as a bar chart with the daily goal line; **Conversations** and **situations done** by life area; **Phrases saved**; **Lifelines per conversation** trending down ("You needed Spanish 4 times in your first week and once this week").
2. A level card (A1, A2, B1) with "Next: B1 when you can do these 3 situations without a lifeline".

**What the best apps do (Mobbin, iOS).** Speechify's statistics: Week / Month tabs, daily average with a goal line, bar chart. Vocabulary's stats: streak card with the week, then 4 count tiles.

- [Speechify: time per day with a goal line](https://mobbin.com/screens/85db90f3-d24c-4c10-8bd9-de8653b486c1?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Vocabulary: streak week and count tiles](https://mobbin.com/screens/ab8cfc23-fe79-4778-84ee-ddc2895aab55?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Charts with plain `react-native-svg` bars; all data local.

**Watch:** Progress opens, D30 retention

<a id="home-05"></a>
#### HOME-05 · Widgets · P2 Edge · size M

**Why.** A reminder on the home screen without a notification. Speak and Duolingo both ship streak widgets.

**How.**

1. Small: streak and "Practise 2 min". Medium: today's situation with a Start link that deep-links into the brief.

**What the best apps do (Mobbin, iOS).** Speak's widgets: "Up next" with Tutor Lesson / Speaking Drill rows, and a streak widget with checked days. Duolingo offers **Add widget** at the end of onboarding.

- [Speak: Up next and streak widgets](https://mobbin.com/screens/91ee559c-d53f-4bff-b5cd-f853f38cf4c3?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Duolingo: add-widget step in onboarding (flow)](https://mobbin.com/flows/7d7aacbe-213b-471e-8b1f-b5b7087bcb65?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- WidgetKit extension via an Expo config plugin; data shared through an App Group.

**Watch:** Users with a widget installed

### Account & settings

Plain, findable controls. Billing and privacy problems cost reviews.

<a id="acc-01"></a>
#### ACC-01 · Settings hub · P0 Launch · size S

**Why.** One place for everything a support ticket would be about.

**How.**

1. Me tab, below Progress: **Pausa Pro** (status, renews or ends on a date), **Reminders**, **Voice & speed** (TALK-09), **Languages & level** (ACC-05), **Privacy & data** (ACC-04), **Account** (ACT-10), **Help** (ACC-06), Terms, Privacy Policy, version.

**What the best apps do (Mobbin, iOS).** Speak puts a membership card at the top of its settings ("Manage Membership"); Perplexity groups voice, subtitles and rate in one sheet.

- [Speak: Manage Membership card](https://mobbin.com/screens/85a90815-c1b0-4f69-9d70-45f93d8fd866?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Perplexity: voice settings grouped in one sheet](https://mobbin.com/screens/6152580f-fa86-4874-b466-a6a6e5890bd2?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Watch:** none

<a id="acc-02"></a>
#### ACC-02 · Subscription management · P0 Launch · size S

**Why.** "Can't cancel" and surprise charges drive 1-star reviews (YayTalk Aug 16, Loora Jan 8, Learna Nov 10).

**How.**

1. **Pausa Pro** screen: a card with plan, status (Trial ends Dec 1 / Renews Dec 8 / Cancelled, access until Dec 8), **Manage subscription** (opens the system sheet), **Restore purchases**, **Change plan** (weekly ↔ yearly with the price difference).
2. Trial users see the reminder time and a toggle to get it.

**What the best apps do (Mobbin, iOS).** Speak's Manage Membership: a card with member name, "Member since", plan, Cancelled state and expiry, then rows for all subscriptions, history and resubscribe.

- [Speak: Manage Membership](https://mobbin.com/screens/85a90815-c1b0-4f69-9d70-45f93d8fd866?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- RevenueCat `customerInfo` for status; `showManageSubscriptions()` for the system sheet.

**Watch:** Billing-related support tickets

<a id="acc-03"></a>
#### ACC-03 · Locked, expired & daily-limit states · P0 Launch · size S

**Why.** What a non-subscriber or a heavy user sees decides whether they come back or leave a review.

**How.**

1. Not subscribed: Today and Talk show content; **Start** opens the paywall with the scenario's image at the top ("Keep practising the doctor"). Saved phrases and past recaps always stay readable and playable.
2. Expired: the same, plus a banner "Your Pro ended on Dec 8. Your phrases are still here."
3. Daily live limit reached (30 minutes): the conversation finishes the current turn, then "You've talked a lot today. Keep going in standard voice?" **Continue in standard voice** / **Stop for today**. Remaining minutes appear in the top bar only when under 5.

**What the best apps do (Mobbin, iOS).** Speak shows a "Get Full Access" card with **Get Premium** inline on its course path, between lesson cards.

- [Speak: Get Full Access card inline on the path](https://mobbin.com/screens/2642be4f-23ca-4940-a04f-80f42d87c3b8?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- `GET /v1/usage` on app open and after each session; the server is the source of truth for the limit.

**Watch:** Paywall conversions from gated starts, standard-voice minutes after the limit

<a id="acc-04"></a>
#### ACC-04 · Privacy & data · P0 Launch · size M

**Why.** Talko's privacy label declares location tracking but no audio, although it records voice. Newcomers have reasons to worry about recordings (*inferred*). Plain answers are a trust advantage.

**How.**

1. **Privacy & data**: three statements at the top: "We don't save recordings of your voice." "Your transcripts and phrases are stored on this phone." "Conversation text is kept on our server for 30 days to keep the service safe, then deleted."
2. Rows: **Conversation history** (list with delete per conversation and **Delete all**), **Help improve Pausa** toggle (off by default: share anonymised transcripts for quality), **Download my data** (JSON export), **Delete my account and data** (calls `DELETE /v1/me`, then clears local data, with a confirm sheet).
3. No App Tracking Transparency prompt, because we don't track.

**What the best apps do (Mobbin, iOS).** Meta AI's voice activity log lists stored transcripts with dates and a **Delete all** button. Copilot's privacy screen has separate toggles for model training on text and on voice, "View, export or delete history" and **Delete my account**. Sesame has an incognito mode: "Calls made here are never saved or added to memory."

- [Meta AI: voice activity log with Delete all](https://mobbin.com/screens/06c56451-7e63-4df5-96ad-cabce73c2c88?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Copilot: training on voice toggle, delete history, delete account](https://mobbin.com/screens/373caae8-42d0-45f5-b69d-431649c7b41c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Sesame: incognito calls (flow)](https://mobbin.com/flows/53ea086c-7a08-4f75-b915-32c4de72c548?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Privacy label to declare: Audio data (processed, not stored, not linked), User content (transcripts, linked, app functionality), Identifiers (user id), Purchases, Diagnostics. No tracking.
- OpenAI calls send an `OpenAI-Safety-Identifier` (a hash of the user id) when minting secrets.

**Watch:** Deletions, privacy-related tickets

<a id="acc-05"></a>
#### ACC-05 · Languages & level · P0 Launch · size S

**Why.** The lifeline, explanations and partner speed all depend on these, and learners outgrow A1 quickly. Talko lets users edit goals, language and CEFR level in settings.

**How.**

1. **I speak** (native language, ACT-02 list), **App language** (Español, Português, English), **My level** (A1, A2, B1 with plain descriptions), **My situations** (the ACT-03 chips).
2. After 10 conversations with few lifelines, a prompt on Today: "You're ready for A2+ situations. Move up?"

**What the best apps do (Mobbin, iOS).** Babbel's "My languages" (I speak / I want to learn) and Speak's "Language Course" ("Speak shows you lessons specifically created for your native language") keep it to two rows. Discord lists each language in its own name.

- [Babbel: My languages](https://mobbin.com/screens/b99d4fd8-4a1f-43f3-a1df-6a1633fa6e06?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Speak: Language Course](https://mobbin.com/screens/a34e69ea-dca7-46e4-bc8d-d206080d1e59?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Discord: language list in native names](https://mobbin.com/screens/446307c6-560b-4469-9fce-5e21c761c7dd?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Watch:** Level changes after week 1

<a id="acc-06"></a>
#### ACC-06 · Help & report a problem · P1 Parity · size S

**Why.** Voice AI fails in specific ways (cut me off, didn't understand, wrong correction). Reports tied to the session are how we tune TALK-02 and TALK-05.

**How.**

1. From a recap's "How was it?" (1 to 3 faces) or Me → Help → **Report a problem with a conversation**: chips (It cut me off, It didn't understand me, A correction was wrong, Too fast, Too hard, Too easy, Something else), optional note, the session attached.
2. Help also has a short FAQ in their language (trial and cancel, privacy, the mic, standard voice) and **Email us**.

**What the best apps do (Mobbin, iOS).** Lime asks for stars, then shows issue chips and Submit, in one sheet.

- [Lime: stars then issue chips (structure only)](https://mobbin.com/screens/7163b4c1-37e9-40d6-9166-219986336c73?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- `POST /v1/feedback`; a weekly report of `cut_me_off` and `bad_correction` by model, eagerness and language.

**Watch:** Reports per 100 sessions, by kind

<a id="acc-07"></a>
#### ACC-07 · Cancellation survey & retention offer · P2 Edge · size M

**Why.** Some cancellations are price, some are "I got what I needed" (a newcomer who settled in). A one-question survey and an honest offer save some of each.

**How.**

1. From Pausa Pro → **Cancel**: "Why are you leaving?" (Too expensive, I don't use it enough, My English is better now, It didn't help, Technical problems, Other).
2. Too expensive → "Would 50% off help?" yearly at $34.99 for a year, with the date access would end otherwise; **Keep my discount** / **Continue to cancel** (opens the system sheet).
3. "My English is better now" → "Congratulations" and a link to B1 situations; no offer.

**What the best apps do (Mobbin, iOS).** Headspace: "Would 50% off help?" with the original price struck, the new price, the date access continues until, **Unlock 50% off** and **Continue with cancellation**.

- [Headspace: retention offer with access-until date](https://mobbin.com/screens/c995f167-095b-40b4-b8e1-13e2a3c54cc1?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- RevenueCat `winback` offering with a promotional offer; Apple requires the cancel path to stay one tap away.

**Watch:** Save rate
