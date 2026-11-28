# Flow spec: Keyleaf, our mymusic5 competitor

_Every flow to build for a piano app that turns any song into sheet music at the player's level and coaches them through it: what to build, in what order, how, and why._

Researched 2026-11-28. Sources: mymusic5's App Store listing, screenshots, privacy label and reviews; MPAG's seller page; MWM; 21 competitor App Store listings; 30 days of App Store reviews and Hacker News posts; and Mobbin pattern research across about 50 iOS apps (38 searches).

Companion files: [mymusic5 teardown](teardown.md) · [Mobbin check](mobbin-check.md) · [Last 30 days](last-30-days.md) · [Competitors](competitors.md) · [Wedge](wedge.md) · [Mobbin reference notes](mobbin-references/)

**Mobbin collection:** "Keyleaf flows (mymusic5 rival)", 79 items (6 flows, 73 screens), each commented with the flow IDs it supports: https://mobbin.com/collections/c4a07aa2-2b6d-4cf1-891e-fa1c1943285e/mobile/screens (private to the user's Mobbin team).

## Summary

- **What mymusic5 is.** The app of the mymusicsheet.com store (MPAG Inc.): 600,000+ arrangements by 10,000+ creators (anime, K-pop, pop, YouTuber covers), each at a level, plus practice that listens through the mic, turns pages and loops. You pay with coins bought in fixed packs ($3.99 to $99.99, a flat $1.33 per 100) or a $5.99/month Starter Pack of 10 songs. About 30K downloads and $100K a month on the user's chart estimate.
- **The job.** "I heard a song I love and want to play it on my piano." Today that means finding someone's arrangement, at the wrong level or not at all, and buying it through a coin wallet.
- **Table stakes.** Listening practice through the mic or a MIDI keyboard, wait mode, loop, tempo, metronome, one hand at a time, the sheet following you, levels per song, print. **Where reviews hurt:** coins in fixed packs, $5+ for simple sheets, welcome offers that don't apply, 30-second previews, printing gated, expired purchases. In the AI any-song apps: two free tries then $149 a year, silent caps, messy transcriptions you can't fix, detection that races ahead.
- **How to win (the wedge).** Any song you bring (a file, a recording of it playing, or MIDI) becomes clean sheet music at **four levels**, from a Level 1 melody with note names to a full two-hand version, within about two minutes, with practice that listens. One price per song ($2.99, no coins) or Plus at $39.99 a year. No catalogue licences needed: we never sell other people's arrangements. See [wedge.md](wedge.md).
- **44 flows in 8 areas:** 31 to launch (P0), 11 for parity with mymusic5 (P1), 2 to pull ahead later (P2).
- **About the references.** Mobbin has no sheet-music or piano apps besides Duolingo's Music course. mymusic5, MyMusicSheet, Simply Piano, Yousician, MuseScore and Moises came back empty. Patterns come from Duolingo Music, a musicians' audio app ([untitled]), music recognition (Shazam, Deezer), AI processing screens (Brainly, CapCut), learning apps (Brilliant, Babbel, Quizlet) and subscription settings. Apps from other domains are marked "structure only".

## Build brief

Everything the build agent needs to start. Details per flow follow below.

### Name and identity

- **Working name:** Keyleaf. Store subtitle idea: "Any song to piano sheet music". Promise line: "Any song. Your level. Real sheet music."
- **Bundle id:** `com.holyapps.piano`. Slug `piano`.
- **Platforms:** iPhone and iPad (iOS 17+), Expo (React Native) with a development build (native modules are required). Practice screens run in landscape; everything else is portrait.
- Don't use the target's name, colours (blue and white), "FIVE" or its copy.

### Tabs and app map

Five tabs, with Add in the centre so a new song is one tap from anywhere (Speechify and Blinkist put creation in the centre or header).

| Tab | What lives there | Flows |
|---|---|---|
| **Home** | Weekly goal row, Continue card (song, level, next bars), "Add a song you love", Free classics rail | PROG-01, ACT-04 |
| **Songs** | My songs (filters, sort), Free classics (public domain), Imported PDFs, search | LIB-01 to LIB-04, ADD-07 |
| **+ Add** (centre) | Sheet: Choose a file · Listen to a song playing · Import MIDI or MusicXML · Open a PDF | ADD-01 to ADD-06 |
| **Progress** | This week ring, calendar, minutes, levels completed, reminders | PROG-02 to PROG-04 |
| **Me** | Plan and purchases, instrument (mic or MIDI), notation, data and privacy, help | ACC-01 to ACC-06, ACT-06 |

One level down:

- **Song page** (from any song): level chips 1 to 4, sheet preview, Practise, Listen, Loop, Fix notes, Key, Print/Export. → SONG-01 to SONG-07
- **Practice** (full-screen landscape, from the song page): sheet or keys view, mode, hands, tempo, input, loop, metronome, summary. → PRAC-01 to PRAC-08, SONG-08

### API endpoints (Node, on Railway)

All JSON unless noted. Auth is a bearer token from `/v1/auth/anonymous`, upgraded on Sign in with Apple. Errors are `{ "error": { "code": "string", "message": "string" } }`.

```
POST /v1/auth/anonymous
  req  { "deviceId": "uuid", "revenuecatAppUserId": "string" }
  res  { "userId": "usr_…", "token": "jwt", "freeSongAvailable": true }

POST /v1/auth/apple                                   (P1, ACT-06)
  req  { "identityToken": "string", "userId": "usr_…" }
  res  { "userId": "usr_…", "token": "jwt", "merged": true }

POST /v1/songs                                        (multipart/form-data)
  fields  file (audio/*, video/*, .mid, .musicxml, .mxl), kind: "audio"|"recording"|"midi"|"musicxml",
          startMs, endMs, title?, artist?, personalUseConfirmed: "true", unlock: "free"|"plus"|"purchase",
          transactionId? (when unlock = "purchase")
  res  { "songId": "sng_…", "status": "queued", "estimateSec": 30 }
  errs 402 quota_exceeded | 402 needs_purchase | 413 too_long (> 10 min or > 100 MB) | 415 unsupported

GET /v1/songs/:songId
  res  { "songId": "sng_…", "status": "queued"|"decoding"|"listening"|"beat"|"melody"|"chords"|"levels"|"ready"|"failed",
         "progress": 0.0-1.0, "estimateSec": 12,
         "error"?: { "code": "no_music"|"too_noisy"|"internal", "message": "…" },
         "meta"?: { "title": "…", "artist": "…", "durationSec": 48.2, "tempoBpm": 92, "timeSig": "4/4",
                    "key": "E minor", "confidence": 0.74, "sourceKind": "recording" },
         "model"?: { "url": "https://…/song-model.json" },           // canonical notes, beats, chords
         "levels"?: [ { "level": 1, "musicxmlUrl": "…", "midiUrl": "…", "difficulty": 1.8, "measures": 24 }, … ] }

GET /v1/songs?since=ISO8601                           (sync list, P1)
  res  { "songs": [ { "songId": "…", "title": "…", "updatedAt": "…", "status": "ready" } ] }

DELETE /v1/songs/:songId
  res  { "deleted": true }                             // deletes audio, model and level files

POST /v1/songs/:songId/report
  req  { "level": 2, "issue": "wrong_notes"|"wrong_rhythm"|"wrong_chords"|"too_hard"|"too_easy", "measure"?: 9, "note"?: "string" }
  res  { "ok": true }

POST /v1/purchases/song-unlock
  req  { "transactionId": "string", "productId": "keyleaf_one_song" }
  res  { "unlockToken": "ulk_…", "remainingUnlocks": 1 }  // verified against RevenueCat, used by POST /v1/songs

GET /v1/me
  res  { "plan": "free"|"plus", "freeSongAvailable": false, "monthlySongs": { "used": 4, "limit": 30, "resetsAt": "…" },
         "unlocksAvailable": 0 }

POST /v1/coach/tip
  req  { "songId": "sng_…", "level": 1, "mode": "wait"|"play", "input": "mic"|"midi"|"touch", "hands": "right"|"left"|"both",
         "tempoPct": 70, "minutes": 6.5,
         "bars": [ { "measure": 9, "expected": 8, "hit": 6, "waitsOver2s": 2, "wrong": 1, "meanLateMs": 140 } ] }
  res  { "tip": "Bars 9 to 12 slowed you down most. Loop them at 60% twice, then try the whole line.",
         "focus": { "from": 9, "to": 12 }, "next": "loop"|"slower"|"level_up"|"next_section"|"other_hand" }

POST /v1/songs/:songId/lyrics-markers                 (P1, ADD-05)
  res  { "lines": [ { "t": 12.4, "text": "first words of the line…" } ] }   // rough times; finding aid only, never drawn on the sheet

POST /v1/support
  req  { "message": "…", "email"?: "…", "diagnostics": { "appVersion": "1.0.0", "device": "iPhone15,3", "plan": "plus",
         "songId"?: "sng_…", "input": "mic" }, "attachmentBase64"?: "…" }
  res  { "ticketId": "tkt_…", "expectedReplyHours": 4 }

POST /v1/webhooks/revenuecat                           (server only)
```

### AI models and providers

**Only OpenRouter is available** (the key the proxy injects for api.openai.com is an OpenRouter key, so call `https://openrouter.ai/api/v1/chat/completions` with the OpenAI SDK and `baseURL: "https://openrouter.ai/api/v1"`). The shared key has a small budget across four apps, so the arrangement path uses no model at all and every model call is a cheap one. Prices below are OpenRouter list prices on 2026-11-28 (`/api/v1/models`); verify them at build time.

| Feature | Provider and model | Why | Cost per use |
|---|---|---|---|
| Audio to notes (ADD-02, ADD-03) | **Spotify Basic Pitch** (`@spotify/basic-pitch`, Apache-2.0) running in the Node API with `@tensorflow/tfjs-node`. Not a hosted model | No OpenRouter model returns note events with timings. Basic Pitch is small, polyphonic, instrument-agnostic and returns onsets, offsets, pitch and amplitude on CPU | $0 API cost (Railway CPU time) |
| Practice coach tip (PRAC-05) | OpenRouter `google/gemini-2.5-flash-lite` ($0.10 in / $0.40 out per million tokens) with `response_format` JSON schema; fallback `openai/gpt-5-nano` ($0.05 / $0.40, `reasoning_effort: "minimal"`) | One short sentence from bar statistics. Non-reasoning, fast, structured output. Rule-based template when both fail or offline | About 500 tokens in, 60 out: **≈ $0.0001** |
| Title and artist cleanup from file names and tags (ADD-05) | `google/gemini-2.5-flash-lite` | Trivial text cleanup ("01 - Gurenge (TV size) [piano].mp3" → "Gurenge"). Deterministic tag reading first; the model only runs when tags are missing | ≈ $0.00003 |
| Lyric lines with rough start times to find the chorus (ADD-05, P1) | `google/gemini-2.5-flash-lite` with audio input ($0.30 per million audio tokens, about 32 tokens a second); fallback `google/gemini-3.1-flash-lite` | Returns lyric lines with approximate times so people can find "the part that goes…". Times are approximate; we show lines, not word-by-word highlights, and never draw lyrics on the sheet | 60 seconds ≈ $0.001; a 4-minute song ≈ $0.003 |
| Support triage (ACC-04, P1) | `google/gemini-2.5-flash-lite` | Tags tickets (billing, wrong notes, mic) so a human answers faster. Never auto-replies | ≈ $0.0001 |

- **Budget guard.** The server keeps a daily spend counter per feature and turns off model calls (templates and "no lyrics" fallbacks) past a cap, for example $1 a day while in beta. At the costs above, 10,000 coach tips cost about $1.
- **Not used:** model vision for reading PDFs (unreliable for piano scores), model-written arrangements (not repeatable), audio-generating models (not needed: playback uses piano samples on the device).

### Arrangement engine (shared TypeScript package `@keyleaf/arranger`)

One package used by the server (first arrangement) and by the app (level switches, key changes, note fixes, MIDI and MusicXML imports). Input is a list of note events; output is a canonical song model and four level scores.

1. **Notes.** From Basic Pitch (audio) or from the file (MIDI via `@tonejs/midi`, MusicXML via `fast-xml-parser`). Each event: `{ t0, t1, pitch (MIDI), amp }`. Drop events under 50 ms and below an amplitude floor.
2. **Beat grid.** Build an onset-strength curve, autocorrelate over 60 to 180 BPM with a prior near 100, pick the phase that best lines onsets up with beats, and compare 3/4 and 4/4 by bar-level accent periodicity. MIDI files with a tempo map use it as-is. Output `beats[]` (seconds) and `timeSig`. The user can fix it (SONG-05).
3. **Key.** Krumhansl-Kessler key profiles against a duration-weighted pitch-class histogram; best of 24 keys. Spell notes from the key.
4. **Chords.** For each half bar, a pitch-class vector (duration and amplitude weighted, extra weight on the lowest notes) scored against major, minor, 7, maj7, m7, sus4 and dim templates, smoothed with Viterbi and a change penalty. Levels 1 and 2 use triads only.
5. **Melody.** At each onset cluster take candidate notes above a moving split, then dynamic programming that rewards salience (amplitude × duration) and penalises big leaps. Merge repeated short notes, drop notes shorter than a 16th for Levels 1 and 2.
6. **Levels.**
   - **Level 1, First notes:** melody only, right hand, quantised to 8ths with no ties across beats where avoidable, transposed to the easiest key that fits C4 to G5 (C, G, F or D major; A, E or D minor), note names under each note, fingering from a five-finger-position algorithm.
   - **Level 2, Easy:** Level 1 plus one left-hand note per bar (the chord root, whole or half notes, C3 to C4), chord symbols above the staff.
   - **Level 3, Both hands:** original key, melody with dotted rhythms kept (8th grid), left hand plays root-fifth or a close triad; pattern by feel (block chords on beats 1 and 3, or broken 1-5-8 for slow songs).
   - **Level 4, Full:** the cleaned full transcription on a 16th grid, split into hands by pitch and continuity (Viterbi on hand assignment), at most 5 notes per hand within a 9th.
7. **Output.** `SongModel` JSON (beats, timeSig, key, melody, chords, bass, full notes, edits) and per level a `LevelScore` that renders to MusicXML 4.0 (two staves, treble and bass, 4 divisions per quarter, `<lyric>` lines for note names, `<fingering>`, `<harmony>` for chord symbols) and to MIDI. Each level gets a difficulty score from notes per second, hand span and accidentals.
8. **Test set.** 30 clips with hand-made reference melodies and chords: solo piano, piano covers, pop mixes, anime and game openings (licensed or own recordings for testing), MIDI files. Report melody note accuracy and chord accuracy per source type on every change. Targets we set (not measured yet): Level 1 melody F1 ≥ 0.8 on piano recordings and ≥ 0.6 on full mixes.

### Monetization

Anchored to mymusic5: its sheets cost about $6 (459 coins at $1.33 per 100) but the smallest pack that covers one is $9.99, and its Starter Pack is $5.99 a month or $29.99 a year for 10 songs. The AI any-song rivals charge $39.99 to $179.99 a year.

| Tier | Price | What it gives |
|---|---|---|
| Free | $0 | **1 song of your own, all four levels, kept forever, printable**, no code or account. Free classics at Levels 1 and 2. Unlimited practice, mic and MIDI |
| One song | **$2.99** consumable (`keyleaf_one_song`) | One more song of your own, all four levels, kept forever, printable. Sold one at a time, never in packs |
| Plus monthly | **$7.99** (`keyleaf_plus_monthly`), no trial | Up to 30 new songs a month, all classics levels, MusicXML and MIDI export, play along with the other hand, falling-notes view, coach tips |
| Plus yearly | **$39.99** (`keyleaf_plus_yearly`), **7-day free trial** | Same as monthly |

- **RevenueCat:** entitlement `plus`. Offering `default` with packages `$rc_annual` (keyleaf_plus_yearly), `$rc_monthly` (keyleaf_plus_monthly) and custom `one_song` (keyleaf_one_song). Offering `song_unlock` (one_song first, then `$rc_annual`) for in-context paywalls on a specific song. Experiment offering `default_4999` (yearly at $49.99) for a price test. No virtual currency.
- **Placement:** after the first song is playing (end of ACT-04), at Arrange for a second song (ADD-05), on Levels 3 and 4 of a classic, on MusicXML/MIDI export, on play-along. Never before the free song.
- **Expiry:** songs arranged during Plus stay playable at every level after Plus ends. New songs and exports need Plus or a one-song purchase.
- **Fair use** is printed on the paywall ("up to 30 new songs a month"). Never add a cap without telling users first (Falling Note's 15-minute cap, 2026-11-03).
- **Free-song abuse:** the free song is tied to the RevenueCat app user ID and a DeviceCheck bit, so reinstalling doesn't mint new free songs.

### What works offline and what needs the server

| Works offline | Needs the server |
|---|---|
| Practice in every mode (mic, MIDI, on-screen keys), loop, tempo, metronome, playback | Arranging a song from audio (upload and Basic Pitch) |
| Switching levels, changing key, fixing notes, re-arranging (shared arranger on device) | Coach tips through OpenRouter (falls back to templates) |
| MIDI and MusicXML imports (arranged on device; the song is registered with the server when back online) | Verifying purchases and the free song |
| Free classics (bundled MusicXML and song models) | Lyric markers (P1), support messages, sync (P1) |
| Library, progress, reminders, PDF reader, print to PDF | Push "your song is ready" |

### Risky to build, and the fallback

| Risk | Why | Fallback |
|---|---|---|
| Transcription quality on full band mixes | Basic Pitch is instrument-agnostic; vocals, drums and pads add noise (Reprise review 2026-11-07, dettato thread 2026-11-20) | Levels 1 and 2 need only melody and chords. Show confidence, steer to piano covers, own recordings and MIDI, give the note editor. If quality is still poor, add source separation (for example Demucs) as a separate Python worker, or license a transcription API (needs approval, outside OpenRouter) |
| Basic Pitch speed and hosting | CPU inference in Node; `tfjs-node` needs a native binary | Job queue with concurrency 2, cache by audio hash, 10-minute cap. If `tfjs-node` won't install on Railway, use `@tensorflow/tfjs-backend-wasm`. Last resort: launch with MIDI, MusicXML and classics only |
| Mic detection on acoustic pianos | Polyphonic detection is unreliable; one app removed wrong-note flags (Piano Tree) | Only verify *expected* notes (Goertzel energy at the expected pitches and harmonics), wait mode by default, never name a wrong note in mic mode, hands-separate default, tap-to-advance, MIDI and on-screen keys |
| Real-time audio in React Native | Expo's audio modules don't stream PCM frames | `react-native-audio-api` (Software Mansion) for recorder buffers and scheduled sample playback. If it can't do both in one session, write a small Swift Expo Module with AVAudioEngine and vDSP |
| MIDI input | Needs CoreMIDI and Bluetooth MIDI pairing | Small Swift Expo Module (`keyleaf-midi`), CABTMIDICentralViewController for pairing. Fallback: mic only |
| Rendering notation in a WebView | OpenSheetMusicDisplay can be slow on long scores and in a WebView | Keep levels under about 150 bars, colour notes by editing SVG elements instead of re-rendering. Fallback: render SVG pages with Verovio (npm `verovio`, WASM) on the server or device and draw them with `react-native-svg`, using Verovio's timemap for the cursor |
| Copyright and App Review | Arrangements of copyrighted songs are derivative works | Personal use only: consent tick, no catalogue, no public sharing of arrangements, no link downloading, audio deleted from the server after 24 hours, DMCA contact, report button |

## The core loop: one song, four levels

mymusic5 sells one arrangement at one level. Keyleaf gives every song four, so the same song keeps you practising for weeks.

| Step | What happens | Flows |
|---|---|---|
| **Hear it** | A song you love: from a file, playing nearby, or a MIDI file | [ADD-01](#add-01), [ADD-02](#add-02), [ADD-03](#add-03), [ADD-04](#add-04) |
| **Arrange it** | Pick the part, about 30 seconds later it's sheet music at four levels | [ADD-05](#add-05), [ADD-06](#add-06), [SONG-01](#song-01) |
| **Play Level 1** | Melody with note names; the app waits for each note | [SONG-02](#song-02), [PRAC-02](#prac-02), [PRAC-03](#prac-03) |
| **Fix the tricky bars** | Loop the weakest bars slowly; fix any wrong note | [PRAC-04](#prac-04), [PRAC-05](#prac-05), [SONG-05](#song-05) |
| **Level up** | Add the left hand at Level 2, chords at Level 3 | [SONG-03](#song-03), [PROG-04](#prog-04) |
| **Next song** | Home suggests adding the next song you love | [PROG-01](#prog-01), [ACT-05](#act-05) |

## App map

| Tab | What lives there | Flows |
|---|---|---|
| **Home** | Weekly goal, Continue card, Add a song, Free classics rail | PROG-01 |
| **Songs** | My songs, Free classics, PDFs, search, song actions | LIB-01 to LIB-04, ADD-07 |
| **+ Add** | File, listen, MIDI/MusicXML, PDF | ADD-01 to ADD-06 |
| **Progress** | Weekly goal and calendar, reminders, levels | PROG-02 to PROG-04 |
| **Me** | Plan, instrument, notation, privacy, help, account | ACC-01 to ACC-06, ACT-06 |

## Which flows move which number

| Funnel step | Number to watch | Flows |
|---|---|---|
| Install → first song added | First-song start rate | [ACT-01](#act-01), [ACT-02](#act-02), [ACT-03](#act-03), [ACT-04](#act-04), [ADD-01](#add-01) |
| Song added → ready | Arrange success rate, median time to ready | [ADD-02](#add-02), [ADD-03](#add-03), [ADD-05](#add-05), [ADD-06](#add-06) |
| Ready → first section played | **Bring-your-own first play rate** (the wedge metric) | [SONG-02](#song-02), [PRAC-01](#prac-01), [PRAC-02](#prac-02), [PRAC-03](#prac-03), [PRAC-06](#prac-06) |
| Played → paid | Paywall to trial, one-song purchase rate, trial to paid | [ACT-05](#act-05), [ACC-02](#acc-02) |
| Week 2 and beyond | Weekly goal hit rate, level-ups per song, songs added per payer | [PROG-01](#prog-01), [PROG-02](#prog-02), [SONG-03](#song-03), [PRAC-05](#prac-05), [PROG-04](#prog-04) |
| Reviews and trust | Rating volume, "wrong notes" reports, support reply time | [SONG-05](#song-05), [ACC-04](#acc-04), [PRAC-05](#prac-05) |

## Build order

### Launch (P0, 31 flows)

Everything needed to charge money: three-question onboarding, the free first song from a file, a recording or MIDI, four levels, a score that follows you, wait mode with the mic or a MIDI keyboard, loop and summary, note fixing, print, the library with free classics, the paywall with one-song purchases, and support.

[ACT-01](#act-01), [ACT-02](#act-02), [ACT-03](#act-03), [ACT-04](#act-04), [ACT-05](#act-05), [ADD-01](#add-01), [ADD-02](#add-02), [ADD-03](#add-03), [ADD-04](#add-04), [ADD-05](#add-05), [ADD-06](#add-06), [SONG-01](#song-01), [SONG-02](#song-02), [SONG-03](#song-03), [SONG-04](#song-04), [SONG-05](#song-05), [SONG-07](#song-07), [PRAC-01](#prac-01), [PRAC-02](#prac-02), [PRAC-03](#prac-03), [PRAC-04](#prac-04), [PRAC-05](#prac-05), [PRAC-06](#prac-06), [PROG-01](#prog-01), [LIB-01](#lib-01), [LIB-02](#lib-02), [LIB-04](#lib-04), [ACC-01](#acc-01), [ACC-02](#acc-02), [ACC-03](#acc-03), [ACC-04](#acc-04)

**Done when:** a self-taught player can install, add a song from a file or by holding the phone to a speaker, see clean Level 1 sheet music within about two minutes of opening the app, play the first line with the app waiting for each note (mic or MIDI), switch to Level 2, fix a wrong note, print it, and then buy one more song for $2.99 or start a Plus trial, without coins, codes or an account.

### Parity (P1, 11 flows)

Match the rest of mymusic5: PDF reader, play-through scoring (its "Challenge"), play-along (its "Ensemble"), falling notes, key and note-name options, weekly goals, reminders, level-up moments, search, account sync.

[ACT-06](#act-06), [ADD-07](#add-07), [SONG-06](#song-06), [SONG-08](#song-08), [PRAC-07](#prac-07), [PRAC-08](#prac-08), [PROG-02](#prog-02), [PROG-03](#prog-03), [PROG-04](#prog-04), [LIB-03](#lib-03), [ACC-05](#acc-05)

**Done when:** every mymusic5 feature in the teardown has an equivalent (except the licensed catalogue, which we skip on purpose), and songs and purchases follow the user to a new iPhone.

### Edge (P2, 2 flows)

[ACC-06](#acc-06), [GRO-01](#gro-01)

**Done when:** cancellations get one fair offer and good runs can be shared as clips without publishing anyone's arrangement.

## Flow inventory

Priority: **P0 Launch** (needed to charge money), **P1 Parity** (match mymusic5), **P2 Edge** (later). Size: S ≈ days, M ≈ 1 to 2 weeks, L ≈ 2+ weeks.

| ID | Flow | Area | Priority | Size | Number it moves |
|---|---|---|---|---|---|
| [ACT-01](#act-01) | Welcome & promise | Onboarding & paywall | P0 | S | Onboarding start rate |
| [ACT-02](#act-02) | Three questions with level cards | Onboarding & paywall | P0 | M | Onboarding completion; level changes in the first session |
| [ACT-03](#act-03) | Piano setup & permissions | Onboarding & paywall | P0 | M | Mic opt-in, MIDI connect success |
| [ACT-04](#act-04) | First song in two minutes | Onboarding & paywall | P0 | M | **Bring-your-own first play rate** |
| [ACT-05](#act-05) | Paywall: Plus or one song | Onboarding & paywall | P0 | M | Paywall → trial, one-song purchases, refunds |
| [ACT-06](#act-06) | Account & restore | Onboarding & paywall | P1 | S | Sign-in rate among payers |
| [ADD-01](#add-01) | Add-song sheet | Add a song | P0 | S | Source mix, sheet → Arrange rate |
| [ADD-02](#add-02) | Import an audio or video file | Add a song | P0 | M | Import success rate |
| [ADD-03](#add-03) | Listen to a song playing nearby | Add a song | P0 | M | Recording → ready rate |
| [ADD-04](#add-04) | Import MIDI or MusicXML | Add a song | P0 | S | Share of songs from files with exact notes |
| [ADD-05](#add-05) | Pick the part & confirm personal use | Add a song | P0 | S | Arrange taps, keep rate by part length |
| [ADD-06](#add-06) | Arranging progress, ready alert & failures | Add a song | P0 | M | Arrange success rate, median time to ready |
| [ADD-07](#add-07) | Open a PDF to read | Add a song | P1 | M | PDFs opened per user |
| [SONG-01](#song-01) | Song page | Song & score | P0 | M | Song page → practice start |
| [SONG-02](#song-02) | Score viewer | Song & score | P0 | L | Render time, crash-free sessions |
| [SONG-03](#song-03) | Level switcher | Song & score | P0 | M | Levels tried per song, level-ups |
| [SONG-04](#song-04) | Listen & follow | Song & score | P0 | M | Listens before first practice |
| [SONG-05](#song-05) | Fix a note | Song & score | P0 | M | Edited songs practised again, "wrong notes" reports |
| [SONG-06](#song-06) | Key, transpose & note names | Song & score | P1 | S | Key changes per song |
| [SONG-07](#song-07) | Print & export | Song & score | P0 | S | Prints per song |
| [SONG-08](#song-08) | Falling-notes view | Song & score | P1 | M | Share of sessions in Keys view, moves to Sheet view |
| [PRAC-01](#prac-01) | Practice setup & count-in | Practice | P0 | S | Practice starts per song page visit |
| [PRAC-02](#prac-02) | Wait mode (listens through the mic) | Practice | P0 | L | Notes per minute, skip taps per session |
| [PRAC-03](#prac-03) | MIDI keyboard input | Practice | P0 | M | MIDI share of sessions, disconnects |
| [PRAC-04](#prac-04) | Loop a passage | Practice | P0 | S | Loops per session, clean passes |
| [PRAC-05](#prac-05) | Session summary & next step | Practice | P0 | M | Next-step tap rate, sessions per active day |
| [PRAC-06](#prac-06) | Sound check | Practice | P0 | S | Sound-check pass rate |
| [PRAC-07](#prac-07) | Play-through & score | Practice | P1 | M | Play-through attempts, stars over time |
| [PRAC-08](#prac-08) | Play along with the other hand | Practice | P1 | M | Sessions with accompaniment |
| [PROG-01](#prog-01) | Home | Progress & habit | P0 | M | DAU/WAU, Continue tap rate |
| [PROG-02](#prog-02) | Weekly goal & streak | Progress & habit | P1 | S | Weekly goal hit rate, week-4 retention |
| [PROG-03](#prog-03) | Practice reminders | Progress & habit | P1 | S | Reminder opt-in, reminder → session |
| [PROG-04](#prog-04) | Song mastery & level up | Progress & habit | P1 | S | Level-ups per song |
| [LIB-01](#lib-01) | Songs library & empty states | Library | P0 | M | Library opens, songs reopened |
| [LIB-02](#lib-02) | Free classics shelf | Library | P0 | M | Classic sessions, classics → own song |
| [LIB-03](#lib-03) | Search & filters | Library | P1 | S | Searches that open a song |
| [LIB-04](#lib-04) | Song actions | Library | P0 | S | Accidental-delete restores |
| [ACC-01](#acc-01) | Settings hub | Account & settings | P0 | S | none |
| [ACC-02](#acc-02) | Plan, purchases & limits | Account & settings | P0 | S | Billing tickets per 1,000 users |
| [ACC-03](#acc-03) | Data & privacy | Account & settings | P0 | S | none |
| [ACC-04](#acc-04) | Help & support | Account & settings | P0 | S | Median first reply time, rating mentions of support |
| [ACC-05](#acc-05) | Instrument & notation settings | Account & settings | P1 | S | Mic sessions with skips after recalibration |
| [ACC-06](#acc-06) | Cancellation & retention offer | Account & settings | P2 | S | Save rate |
| [GRO-01](#gro-01) | Share a performance clip | Growth | P2 | M | Clips shared, installs from clips |

## Flows in detail

Each flow covers **why** it earns its place (evidence from mymusic5, competitors or Mobbin), **how** to build it screen by screen, the states that usually get forgotten, Mobbin references for the pattern (iOS; analog apps, because Mobbin has no sheet-music apps), and build notes.

### Onboarding & paywall

Get a new player from install to playing their own song before we ask for money.

<a id="act-01"></a>
#### ACT-01 · Welcome & promise · P0 Launch · size S

**Why.** mymusic5's first impression for many users is a coupon that doesn't apply (6 of its 10 most recent reviews). Ours has to promise one concrete outcome and then deliver it in the same session.

**How.**

1. One screen with a 4-second loop: a waveform turns into a Level 1 staff with note names, then a left-hand note drops in (Level 2). Headline "Any song. Your level. Real sheet music." Subline "Bring a song you love. Keyleaf writes it for your hands in about a minute."
2. Primary **Get started**. Secondary **I already have an account** (Sign in with Apple and Restore purchases, ACT-06).
3. A bridge line on the next screen: "Three quick questions so your first song fits you."
4. No account, no email. An anonymous user is created in the background (`POST /v1/auth/anonymous`).

**States and edge cases.**

- Returning user with purchases: restore, skip the questions, land on Home.
- No network: onboarding still runs; the free classics work; adding a song waits for a connection.

**What the best apps do (Mobbin, iOS).** Brilliant opens with one promise and goes straight to its questions, with sign-up and the trial much later. Duolingo's music course sells "Practice on your real piano" with a keyboard illustration and nothing else.

- [Brilliant: onboarding from promise to trial (flow)](https://mobbin.com/flows/7ffbd4f0-78d1-49be-bf0d-9c90cac00e8c?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Duolingo: "Practice on your real piano"](https://mobbin.com/screens/1e355853-bc73-4fe0-8b5b-96c7824216b4?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Fetch RevenueCat offerings here so the paywall renders instantly later.
- Warm the notation WebView (load OpenSheetMusicDisplay and a bundled score off-screen) so the first sheet appears without a delay.

**Watch:** Onboarding start rate

<a id="act-02"></a>
#### ACT-02 · Three questions with level cards · P0 Launch · size M

**Why.** The level sets the default arrangement, which is the wedge. People don't know what "intermediate" means, but they can tell whether a bar of music looks playable. Fewer questions, because the value has to arrive within two minutes.

**How.**

1. **"Which of these could you play today?"** Four cards in a 2x2 grid, each with one bar drawn from a bundled MusicXML: Level 1 (C D E F G with letter names), Level 2 (a melody over a whole-note bass), Level 3 (melody over a chord), Level 4 (two busy hands). Each card has a small speaker to hear it. "I'm not sure" picks Level 1. A one-line reply: "Level 1: we'll write the melody with note names."
2. **"What do you play on?"** → ACT-03.
3. **"What do you want to play?"** Chips, choose up to 3: Anime, Video game music, K-pop, Pop, Film & TV, Classical, Holiday, Worship, Jazz. The button says "Choose up to 3" until one is picked. These order the Free classics and Home suggestions.
4. A small toggle on the level screen: "Note names: C D E · Do Re Mi". Default from the device language (Do Re Mi for French, Italian, Spanish, Portuguese, Japanese and Korean; *inferred* from common teaching practice, editable).

**States and edge cases.**

- Back keeps answers. Skipping any question is allowed.
- The level picked here is a default, never a lock: every song shows all four levels.

**What the best apps do (Mobbin, iOS).** Brilliant's level step is four cards with a tiny code sample on each, and a mascot replies to every pick. Nibble's multi-select says how many to choose and keeps Continue disabled until you do.

- [Brilliant: level cards with samples and replies (flow)](https://mobbin.com/flows/20ad012b-2683-4c0c-beb8-8ff62c6f509e?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Nibble: "Choose up to 3" multi-select (flow)](https://mobbin.com/flows/5df9112e-cba3-41a0-bad1-cf6ea08161e6?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Render the four sample bars with the same OSMD view the app uses for songs, so the cards look like the real thing.
- Store answers locally; send level, instrument and genres to analytics.

**Watch:** Onboarding completion; how often users change level during their first song (tells us whether the cards are calibrated)

<a id="act-03"></a>
#### ACT-03 · Piano setup & permissions · P0 Launch · size M

**Why.** Practice needs ears: the mic or a MIDI cable. mymusic5 supports "any acoustic piano, digital piano, or keyboard. MIDI connection supported." Mic detection is the category's most common complaint (Anything Piano 2026-11-19, Artie 2026-07-15), while MIDI is exact, so we route people with a cable to MIDI.

**How.**

1. **"What do you play on?"** Three big cards: "Keyboard or digital piano with a USB or Bluetooth connection", "Digital piano, no cable", "Acoustic piano". Footnote: "No piano right now? You can still add songs, listen and use the on-screen keys."
2. **Cable path:** the MIDI connect sheet (PRAC-03): "Plug in your USB cable, or turn on Bluetooth MIDI on the keyboard", a live "Searching…" list, found keyboards as cards with **Connect**, "Can take up to 20 seconds", and "My keyboard isn't showing up" (help sheet, plus "Use the microphone instead").
3. **Mic path:** priming screen. Title "Let Keyleaf hear your piano". Two rows: "Listens only while you practise or record a song" and "Practice audio stays on your phone". **Continue** opens the system prompt; **Not now** continues with tap-to-advance.
4. Offer the 20-second sound check (PRAC-06) now or "Later" (it runs on the first practice anyway).

**States and edge cases.**

- Mic denied: practice falls back to tap-to-advance and on-screen keys; a banner on the practice screen links to Settings.
- Bluetooth keyboard not paired: "Pair a Bluetooth keyboard" opens Apple's Bluetooth MIDI panel.
- iPad with a keyboard already connected: skip straight to "Connected: [name]".

**What the best apps do (Mobbin, iOS).** Duolingo states the hardware need on one screen before anything else. Duolingo ABC and Spotify say when the mic is on and what is kept. Pairing screens show a search state, the found device as a card with one action, a time expectation and a "not showing up" escape (Roku, SmartThings, State Farm). Runna lists device brands before pairing.

- [Duolingo: "You'll need a real piano to use this mode" (flow)](https://mobbin.com/flows/f801f2b5-a4e3-4529-82ea-615237d3de52?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Duolingo ABC: mic priming, "We won't store any voice data!"](https://mobbin.com/screens/5ac02ec1-67f7-4297-ba40-53d95c97e9a0?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Spotify: mic priming with "You're in control"](https://mobbin.com/screens/0831a00e-8379-44a1-8992-f3e79dcd3cdb?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Runna: choose your device brand (structure only)](https://mobbin.com/screens/fe697088-42ce-4ed0-8765-c865f6536d00?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Roku: found-device card with "Connect device" (structure only)](https://mobbin.com/screens/078311ac-cb2b-4d3c-9863-0a43aef1d089?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- `NSMicrophoneUsageDescription`: "Keyleaf listens to your piano while you practise and to songs you choose to record." `NSBluetoothAlwaysUsageDescription` for Bluetooth MIDI.
- Save the instrument choice; it sets the default input in PRAC-01.

**Watch:** Mic opt-in rate, MIDI connect success rate

<a id="act-04"></a>
#### ACT-04 · First song in two minutes · P0 Launch · size M

**Why.** This is the wedge moment. mymusic5's first session can mean a coupon that fails, a 30-second view and a coin pack; the AI rivals give two tries and 30-second previews (Falling Note review, 2026-11-02). Ours: the user's own song, in full, at their level, free, within two minutes.

**How.**

1. **"Add a song you love."** Above the options: "Your first song is free. All four levels, yours to keep." Three big rows: **Choose a file**, **Listen to it playing**, **Try a free classic** (holiday carols first in December).
2. File or listen → ADD-02 or ADD-03 → ADD-05 (part pre-selected, personal-use tick) → ADD-06 (full-screen checklist with one tip: "Put your phone on the music stand while you wait").
3. **Ready:** "Your song is ready at Level 1" over the first two lines of the sheet. **Play the first line** (filled) and **Look it over** (outline).
4. **Play the first line:** PRAC-02 limited to the first 4 bars, right hand, with a coach bubble "Play the glowing note. Keyleaf waits for you."
5. **Done:** "You played the first line of [song]" with two numbers (notes played, time). **Try Level 2** and **Keep going**. The paywall (ACT-05) appears after this, never before.
6. **Classic path:** a 6-tile picker (Jingle Bells, Silent Night, Für Elise, Ode to Joy, Canon in D, Gymnopédie No. 1). Bundled, so it opens instantly. After one line, "Now try a song you love" nudges to the file/listen options.

**States and edge cases.**

- Arranging fails: "We couldn't hear the music in this clip" with **Try another clip** and **Play a classic while you decide**. A failed song does not use the free song.
- Low confidence: the sheet opens with a banner "Some notes may be off. Tap any note to fix it." (SONG-05).
- No audio files on the phone: "Listen to it playing" is the default suggestion.

**What the best apps do (Mobbin, iOS).** Brainly hands over AI output with a choice: review it first or practise now. Duolingo's music lesson ends on a short, positive result with three numbers. Shazam's listening screen is the familiar model for "hold it near the speaker".

- [Brainly: "It's ready!" with Review or Practice now](https://mobbin.com/screens/d8477686-4cbc-4ab3-9509-de8da59e2e0a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Duolingo: completing a music lesson (flow)](https://mobbin.com/flows/93f3e3ec-a6f7-44c4-9319-81930368110a?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Shazam: "Listening for music"](https://mobbin.com/screens/dbaaabb8-3e1a-42b3-b08a-742054c4924c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- The free song is granted server-side (`freeSongAvailable`) and consumed only when a song reaches `ready`.
- Log `onboarding_song_source`, `first_arrange_ready`, `first_line_completed` with timestamps; the wedge metric comes from these.

**Watch:** **Bring-your-own first play rate** (target 30%); time from install to first note played

<a id="act-05"></a>
#### ACT-05 · Paywall: Plus or one song · P0 Launch · size M

**Why.** Charge without coins. mymusic5 reviewers want to "pay the exact price for each piece" (2026-11-13) and object to $10 minimum packs (2026-10-20). AI-app reviewers object to $149 a year and caps (2026-11-02, 2026-11-03). Prices are anchored to mymusic5's Starter Pack ($5.99 a month, $29.99 a year) and its roughly $6 sheet.

**How.**

1. **When:** after the first line of the first song (onboarding), at Arrange for a second song (ADD-05), on Levels 3 and 4 of a classic, on MusicXML/MIDI export, on play-along.
2. **Header:** "Keep going with more songs." Three rows with icons: "Any song, at all four levels", "Practise with your piano listening", "Print and export".
3. **Cards:** **Plus yearly $39.99** "7 days free, then $39.99 a year ($3.33 a month)" (selected); **Plus monthly $7.99**; a divider "Just this song?" then **One song $2.99** "Yours to keep · all four levels · printable". When opened from a specific song, the one-song card names it.
4. Under the yearly card, a three-step timeline: Today (Plus starts) · Day 5 (we remind you) · Day 7 (trial ends, you're charged). A "Remind me before my trial ends" toggle, on by default, schedules a local notification for day 5.
5. Small print on the paywall itself: "Plus includes up to 30 new songs a month. Songs you've made stay yours if you cancel."
6. **Not now** visible from the first frame, top left. Restore purchases, Terms, Privacy.

**States and edge cases.**

- Ask to Buy (pending): "Waiting for approval" and keep the song in "Ready to arrange".
- Purchase failed or cancelled: stay on the paywall, no error wall.
- Offline: buttons disabled with "Connect to the internet to buy".
- Already Plus and over 30 songs this month: "You've made 30 songs this month. Buy this one for $2.99, or wait until [date]."

**What the best apps do (Mobbin, iOS).** Halide lists a one-time purchase in the same stack as its subscriptions. Calm groups plans with and without a trial and offers a renewal reminder toggle. Brilliant explains the trial as a dated timeline. Liven keeps Restore in the header.

- [Halide: subscriptions and a one-time purchase in one list](https://mobbin.com/screens/abd90dc4-7eae-4d8c-92b8-121f9e14503b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Calm: trial and no-trial groups, "Remind me 2 days before renewal"](https://mobbin.com/screens/4c9d15dc-9785-4a9b-8c1f-64a17d5c1e27?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Liven: plan list with trial toggle and Restore](https://mobbin.com/screens/a612cffd-939d-471f-9b89-bf734058ab1a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Brilliant: "How your Premium free trial works" timeline (flow)](https://mobbin.com/flows/7ffbd4f0-78d1-49be-bf0d-9c90cac00e8c?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Build the screen ourselves with `react-native-purchases` (`purchasePackage`), because RevenueCat's template paywalls don't fit the per-song card. Use offering `default`, or `song_unlock` when opened from a song.
- After a one-song purchase, call `POST /v1/purchases/song-unlock` with the transaction id, then `POST /v1/songs` with `unlock: "purchase"`.
- RevenueCat Experiments: paywall after the first line vs after Level 2; one song at $2.99 vs $3.99; yearly $39.99 vs $49.99 (`default_4999`).
- Show price, trial length and renewal terms on the paywall for App Review.

**Watch:** Paywall → trial, one-song purchases per paywall view, trial → paid, refund rate

<a id="act-06"></a>
#### ACT-06 · Account & restore · P1 Parity · size S

**Why.** Apple's Restore brings back subscriptions but not consumables, and songs live on our server keyed to the user. People who buy single songs need a way to keep them on a new phone.

**How.**

1. Me → Account: **Sign in with Apple** with one line, "Keep your songs and purchases on all your devices."
2. Prompt once after the second purchase or the third song: "Keep your songs safe?" with Sign in with Apple and Not now.
3. Signing in merges the anonymous user into the account (`POST /v1/auth/apple`) and calls RevenueCat `logIn`.
4. A new device signs in and downloads the song list, models and edits.

**What the best apps do (Mobbin, iOS).** Brilliant asks for an account only after the questions, with Apple first and email as an alternative.

- [Brilliant: "Create a free account" step (flow)](https://mobbin.com/flows/7ffbd4f0-78d1-49be-bf0d-9c90cac00e8c?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Song unlocks are stored server-side per user, so they survive reinstalls once signed in.

**Watch:** Sign-in rate among payers, restores that find songs

### Add a song

Get a song into Keyleaf from wherever the user has it, and turn it into four levels.

<a id="add-01"></a>
#### ADD-01 · Add-song sheet · P0 Launch · size S

**Why.** One entry point for every source, one tap from any tab. mymusic5's "Add Sheet Music" only adds PDFs to read; ours adds songs to play.

**How.**

1. The centre **+** tab opens a sheet with three large rows, each with an icon and one line:
   - **Choose a file**: "MP3, M4A, WAV or a video from Files"
   - **Listen to a song playing**: "Hold your phone near the speaker"
   - **Import MIDI or MusicXML**: "Exact notes from a MIDI file or a score"
2. A smaller fourth row: **Open a PDF to read** (view only, ADD-07, P1).
3. A status line at the bottom: free users "1 free song left" or "Next song: $2.99 or Plus"; Plus users "This month: 4 of 30 songs".

**States and edge cases.**

- Free song used and no Plus: all options still open; the price appears on the Arrange button (ADD-05), after the user has picked their song.

**What the best apps do (Mobbin, iOS).** Weverse puts "Add song" as a big tile next to "My Library". Spotify for Creators names supported file types and offers recording as a secondary card. Telegram's audio sheet is a single "Select from Files" row. Deezer puts "What's this song?" listening inside search.

- [Weverse: "Add song" and "My Library" tiles](https://mobbin.com/screens/99c5dfe9-441a-40da-a770-2c7f6164ecd2?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Spotify for Creators: upload with supported types and "Need to record?"](https://mobbin.com/screens/b4165b7a-9222-485a-841c-77d47a14f583?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Telegram: "Select from Files" audio sheet](https://mobbin.com/screens/6a4a3df9-5ae0-4610-a6d3-32369f8fe432?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Deezer: listening card inside search](https://mobbin.com/screens/e2c8c5f1-613c-4c7b-a197-9157d03334af?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- The same three rows are the empty state of Home and Songs.

**Watch:** Source mix (file, listen, MIDI, MusicXML), sheet → Arrange rate

<a id="add-02"></a>
#### ADD-02 · Import an audio or video file · P0 Launch · size M

**Why.** Many players already have the song as a file, or a screen recording of a cover video. Anything Piano and Reprise both start from "upload a song".

**How.**

1. System Files picker limited to audio and video (mp3, m4a, aac, wav, aiff, flac, mp4, mov).
2. The file appears as a row: name, format, length. Then straight to ADD-05.
3. P1: a share extension so "Share → Keyleaf" works from Files, Voice Memos and messaging apps.

**States and edge cases.**

- Protected music from Apple Music or Spotify can't be read: "Songs from music apps are protected. Use a file you own, or play it on a speaker and use Listen."
- iCloud file not downloaded yet: a spinner with "Downloading from iCloud".
- Over 10 minutes: "Pick a part up to 10 minutes" in ADD-05, not a dead end.
- Over 100 MB (long videos): "This video is too big. Trim it in Photos, or play it and use Listen."

**What the best apps do (Mobbin, iOS).** Upload screens state the accepted formats before the picker and show the picked file as a row with format and length before anything heavy starts.

- [Spotify for Creators: "Supported file types: mp3, m4a, wav"](https://mobbin.com/screens/b4165b7a-9222-485a-841c-77d47a14f583?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [ElevenLabs: picked file row with format and length](https://mobbin.com/screens/81b818b5-6fa8-4a4c-a438-d09d01d6f83b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- `expo-document-picker` with `copyToCacheDirectory`. Read duration with `expo-audio`.
- Upload the whole file with `FileSystem.uploadAsync` (background session) and let the server trim with `ffmpeg` (via `ffmpeg-static`) to `startMs`..`endMs`, mono, 22,050 Hz for Basic Pitch.
- Keep a local copy for "Hear the original" (SONG-04) and for the waveform.

**Watch:** Import success rate, share of imports that reach Arrange

<a id="add-03"></a>
#### ADD-03 · Listen to a song playing nearby · P0 Launch · size M

**Why.** The song is often on a laptop, a TV or a friend's phone, not in Files. Reprise and Falling Note accept mic recordings. It also covers "record my own playing" for players who learn by ear.

**How.**

1. Full-screen listening view: pulsing rings, a timer counting up, a live level bar, and "Hold your phone near the speaker. Turn the volume up."
2. A ring fills to the 15-second minimum, then **Stop and use this** is enabled. It stops itself at 60 seconds (Plus: up to 3 minutes).
3. After stopping: a play button to check it ("Does it sound clear?") with **Use it** and **Record again**. Then ADD-05 (the whole clip is pre-selected).
4. Under the rings, a small link: "Or record yourself playing".

**States and edge cases.**

- Level too low for 5 seconds: "We can barely hear it. Move closer or turn it up."
- Clipping: "Too loud. Move the phone back a little."
- Phone call or Siri interrupts: keep what was recorded and offer to use it.
- Headphones connected: "Unplug headphones so the song plays on a speaker."

**What the best apps do (Mobbin, iOS).** Listening screens are full-screen and animated, with one instruction about placement (Shazam). Deezer offers a fallback when listening fails. YouTube Music keeps it to one sentence and one button. A musicians' recorder shows a dB readout and Retry.

- [Shazam: "Make sure your device can hear the song clearly"](https://mobbin.com/screens/dbaaabb8-3e1a-42b3-b08a-742054c4924c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Deezer SongCatcher: "Want to sing or hum instead?"](https://mobbin.com/screens/2cc90f8e-15a6-4b08-85e7-e111caf5542e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [YouTube Music: "Play, sing, or hum a song"](https://mobbin.com/screens/c084de53-c77a-4191-ae2b-ed47292b7075?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [[untitled]: recorder with dB, Cancel / Save / Retry](https://mobbin.com/screens/8a8ae0fd-0f4b-4369-b2ee-18dd88e7fb15?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- `expo-audio` recorder, 44.1 kHz mono AAC 128 kbps, metering on for the level bar.
- Turn off voice processing (automatic gain and echo cancellation) for music: AVAudioSession mode `measurement`. If `expo-audio` doesn't expose it, set it in the `keyleaf-audio` native module (see PRAC-02).

**Watch:** Recording → ready rate, confidence of recorded songs vs files

<a id="add-04"></a>
#### ADD-04 · Import MIDI or MusicXML · P0 Launch · size S

**Why.** MIDI files are everywhere among falling-notes learners (the HN Aurelia author practises with a MIDI keyboard, 2026-11-25), and MusicXML comes out of MuseScore, Flat and Sibelius. Exact notes mean the best arrangements and no transcription cost.

**How.**

1. Files picker for `.mid`, `.midi`, `.musicxml`, `.mxl`, `.xml`.
2. MIDI with several tracks: "Which track has the melody?" A list of tracks (name, instrument, note count) with a play button each. Drums are hidden. The app pre-selects the busiest track in the treble range.
3. Arranged on the device by `@keyleaf/arranger`, so it is ready in a second. The song is registered with the server in the background (for sync and quota).
4. Then the song page at the user's level.

**States and edge cases.**

- Corrupt file: "We couldn't read this file."
- MusicXML with several parts: pick the part; the first piano part is the default.

**What the best apps do (Mobbin, iOS).** The picked file shows as a row with format and length before Continue (ElevenLabs). Telegram's file sheet is the simplest entry.

- [ElevenLabs: picked file row](https://mobbin.com/screens/81b818b5-6fa8-4a4c-a438-d09d01d6f83b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Telegram: "Select from Files"](https://mobbin.com/screens/6a4a3df9-5ae0-4610-a6d3-32369f8fe432?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- `@tonejs/midi` for MIDI, `fast-xml-parser` plus `jszip` for MusicXML and compressed `.mxl`.
- Counts as a song for the free song and the monthly quota, same as audio.

**Watch:** Share of songs from MIDI or MusicXML

<a id="add-05"></a>
#### ADD-05 · Pick the part & confirm personal use · P0 Launch · size S

**Why.** A beginner wants the chorus, not a 4-minute song with a long intro; a shorter part also arranges faster. The personal-use tick sets expectations about copyright: Keyleaf arranges a song for you, it doesn't publish it.

**How.**

1. Waveform of the file with a pre-selected 45-second window and the label "We picked the part that repeats most" (P1; at launch, "We picked a part. Drag to change"). Handles to adjust, a play button for the selection, times shown.
2. Chips: **45 sec** · **Whole song** (up to 10 minutes) · **From the start**.
3. Title and Artist fields, pre-filled from tags or the file name (cleaned up by `google/gemini-2.5-flash-lite` through OpenRouter when tags are missing).
4. A tick: "This is for my own practice. I won't share the arrangement publicly." with a "Why we ask" link.
5. The button says what happens: **Arrange (free song)**, **Arrange** (Plus), or **Arrange for $2.99** with "or get Plus" under it (opens ACT-05 with `song_unlock`).
6. P1: lyric lines along the waveform at their rough start times (`google/gemini-2.5-flash-lite` with audio input, about $0.001 a minute of audio) to find "the part that goes…". Lyrics help find the part and are never drawn on the sheet.

**States and edge cases.**

- Selection under 10 seconds: "Pick at least 10 seconds."
- Plus user at 30 songs this month: the button switches to "Arrange for $2.99".

**What the best apps do (Mobbin, iOS).** A highlighted window on a waveform with handles, a play button and the times shown ([untitled], Edits, WhatsApp). Messenger shows lyrics over the clip picker so people find the part by words. None suggests a section automatically.

- [[untitled]: region on a waveform with handles and times](https://mobbin.com/screens/88c9ca8d-9522-4a82-9749-e47b1523d8b4?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Edits: "Drag to select the portion of the clip"](https://mobbin.com/screens/48ae3095-3682-4b71-a1e2-b44e67f25a8d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [WhatsApp: fixed window dragged along a song](https://mobbin.com/screens/640937db-144b-46a0-923e-d2501fb9eccf?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Messenger: lyrics above the clip picker](https://mobbin.com/screens/5bd11b62-52a7-4ba2-b82f-35055f2b379f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Waveform peaks on the device: decode with `react-native-audio-api` `decodeAudioData` and draw with `react-native-skia`.
- Launch heuristic for the pre-selection: the loudest sustained 45 seconds after the first 20% of the song (*inferred*; choruses tend to be louder). P1: chroma self-similarity on the server to find the most repeated section.

**Watch:** Arrange taps per file picked; keep rate (practised again within 7 days) by part length

<a id="add-06"></a>
#### ADD-06 · Arranging progress, ready alert & failures · P0 Launch · size M

**Why.** Arranging takes seconds to a minute. People need to see progress, trust it, and be free to leave. Failures must never cost the free song or a purchase.

**How.**

1. A checklist with named steps: Uploading (with %) → Listening for notes → Finding the beat → Writing the melody → Adding left-hand chords → Making 4 levels. A sub-caption on the active step: "Most songs take about 30 seconds."
2. "You can leave this screen. We'll tell you when it's ready." The library row shows the same progress. If the app goes to the background, ask once for notification permission ("Want a ping when it's ready?") and send a push when ready.
3. **Ready:** the song page opens at the user's level with "Play the first line" and "Look it over".
4. **Low confidence** (below 0.5): still deliver, with a banner "Some notes may be off. Tap a note to fix it, or try a clearer recording" and two tips (piano covers work best; record closer to the speaker).
5. **Failed:** "We couldn't hear music in this clip" (no notes), "Too noisy to read the notes" or "Something went wrong on our side". Buttons: **Try again**, **Pick another part**, **Delete**. Always: "This didn't use your free song."

**States and edge cases.**

- Offline when tapping Arrange: the song waits in "Waiting for connection" and uploads when back online.
- Server busy: the estimate grows honestly ("About 2 minutes, lots of songs right now").
- Two arrangements at once: both run; the second shows "Queued".

**What the best apps do (Mobbin, iOS).** Brainly's checklist names each step with a sub-caption on the active one. CapCut shows a percentage, a time estimate, and a Minimize button with "view the progress in Recent tasks". Brainly hands over the result with review or practise.

- [Brainly: "Generating your notes" checklist](https://mobbin.com/screens/5dcf2f0b-0988-470d-b180-52b26ec69833?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [CapCut: "Processing... 30%" with estimate and Minimize](https://mobbin.com/screens/292da231-da03-40fe-a540-7c5c7f88db54?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Brainly: "It's ready!" with two next steps](https://mobbin.com/screens/d8477686-4cbc-4ab3-9509-de8da59e2e0a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Server pipeline: queue (in-process, concurrency 2; BullMQ with Redis if it grows) → `ffmpeg` decode and trim → Basic Pitch → arranger → upload MusicXML, MIDI and `song-model.json` to storage → status `ready`. Cache by SHA-256 of the trimmed audio so the same clip isn't processed twice.
- Poll `GET /v1/songs/:id` every second while the screen is open; Expo push when ready.
- Confidence = mean note amplitude weighting × beat-grid stability × chord-fit score, scaled 0 to 1. Tune on the test set.
- Delete uploaded audio from the server 24 hours after `ready` (ACC-03).

**Watch:** Arrange success rate (target 90%), median time from Arrange to ready (target 60 seconds for a 60-second clip), failures by stage

<a id="add-07"></a>
#### ADD-07 · Open a PDF to read · P1 Parity · size M

**Why.** mymusic5 has "PDF Viewer" and "Easy Uploads" for sheets people already own (store screenshot). Many players have PDFs from teachers or other stores. We read them; we don't try to make them playable (reading PDFs into notes is not reliable, see wedge.md).

**How.**

1. From ADD-01 or Songs → PDFs: Files picker for PDF and images.
2. Reader: one page or two pages side by side in landscape; tap the right third for next page, left third for back; a page counter; "Half-page turn" option that shows the bottom half of this page with the top half of the next.
3. Bluetooth page-turn pedals (they send arrow or page keys) turn pages.
4. Metronome available from the toolbar.
5. A hint card at the end of the first PDF: "Have a recording of this piece? Add it and we'll arrange it at your level."

**States and edge cases.**

- Password-protected PDF: ask for the password; scanned images just display.

**What the best apps do (Mobbin, iOS).** Page viewers keep big page-turn targets and a page counter, and nothing else on screen (Polarsteps, structure only). No sheet-music reader is on Mobbin.

- [Polarsteps: page viewer with up/down buttons and "5-6 / 14" (structure only)](https://mobbin.com/screens/dacbba04-e74b-4b8e-9397-e439473dff48?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- `react-native-pdf` or pdf.js in a WebView. Pedal keys need a small native `UIKeyCommand` handler (add to the `keyleaf-midi` module).

**Watch:** PDFs opened per user, PDF users who add a song

### Song & score

Show the arrangement as real, readable sheet music, at the level the player chooses, and let them fix it.

<a id="song-01"></a>
#### SONG-01 · Song page · P0 Launch · size M

**Why.** The hub for one song: which level, how it sounds, how well you play it, and one clear button to practise.

**How.**

1. Header: title, artist, a source icon (file, recording, MIDI, classic) and "Made Nov 28 from your recording".
2. Level chips **1 2 3 4** with the current level filled and a one-line caption of what the level is (SONG-03).
3. A preview of the first two systems of the sheet. Tap to open full screen (SONG-02).
4. The best result at this level: stars per section.
5. A segmented control **Wait for me / Play along** above one big **Practise** button.
6. A row of tools: Listen, Loop a part, Hands, Tempo. A "…" menu: Fix notes, Key, Print & export, Rename, Delete.
7. Info tags: key, tempo, time signature, length. A confidence banner when low.

**States and edge cases.**

- Free classic: Levels 3 and 4 show a small lock; tapping opens ACT-05.
- Song still arranging: the page shows ADD-06 progress in place of the preview.

**What the best apps do (Mobbin, iOS).** Duolingo's song card shows the high score and stars with one Play button. Speak puts a mode segmented control above a task list and one Start. Brilliant labels the level and lists a warm-up before the main step.

- [Duolingo: "Perform Hot Cross Buns" with high score and stars](https://mobbin.com/screens/fd1798ab-8a92-4752-b815-7cfa89489814?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Speak: mode control above one Start button](https://mobbin.com/screens/8e6149f0-02f6-4b24-b8fa-029f51b26f3d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Brilliant: "LEVEL 1" card with warm-up and Start](https://mobbin.com/screens/8ad69ea6-81ed-4197-863d-ccba9f524a8f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Everything on this page is local; the page works offline.

**Watch:** Song page → practice start rate

<a id="song-02"></a>
#### SONG-02 · Score viewer · P0 Launch · size L

**Why.** Sheet music is the product. Anything Piano users ask for "a sheet music mode in addition to the piano roll" (2026-07-17); readers want real notation. Engraving quality and a cursor that follows the player are what people judge first.

**How.**

1. Grand staff (treble and bass) rendered from the level's MusicXML. Portrait for reading, landscape for practice. Pinch to zoom; "Fit to width".
2. Levels 1 and 2: note names on a line under each note (letters or Do Re Mi), fingering numbers above. Levels 2 and 3: chord symbols above the staff. Each can be turned off (ACC-05).
3. A vertical cursor over the current notes. In practice: expected notes pulse blue, hit notes turn green and stay green for the rest of the pass.
4. The current system sits in the top third of the screen and the next one is fully visible below. When the cursor reaches the last bar of a system, the view scrolls one system: this is our auto page turn.
5. Bar numbers at the start of each system; tap a bar to start from there.

**States and edge cases.**

- Very long arrangements: render by systems and lazily add the rest.
- WebView reloads (memory pressure): restore the last bar and zoom.
- Dark mode: the sheet stays on off-white "paper" for contrast; only the chrome is dark.

**What the best apps do (Mobbin, iOS).** Duolingo shows feedback on the note itself (glow, colour) with one short word ("Great! x12", "Oops") and puts letter names on note heads. Apple Music Sing keeps the current line bright and the next lines visible as it scrolls.

- [Duolingo: notes with letter names moving to a playhead, "Oops"](https://mobbin.com/screens/1ccd10c2-415c-4a2d-8c09-2238a643511d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Duolingo: hit glow and "Great! x12"](https://mobbin.com/screens/907ba910-67eb-45f1-bf53-7195f3c84c6c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Duolingo Music lesson in landscape (flow)](https://mobbin.com/flows/3220cb10-b230-442a-8e23-6faa0a191e6b?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Apple Music Sing: current line bright, next lines visible (structure only)](https://mobbin.com/screens/d4a6d414-51a2-4b37-8a3a-aa279a037e0f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- OpenSheetMusicDisplay (BSD-3) in `react-native-webview`, loaded from a local HTML bundle. The app sends `{type: "load", musicxml}`, `{type: "cursor", measure, beat}`, `{type: "mark", noteIds, state}`; the WebView replies with `{type: "rendered", systems: [{measure, y}]}` and `{type: "tapBar", measure}`.
- Note names: write them as a MusicXML `<lyric>` line, which OSMD draws reliably. Colour notes by changing the SVG element's fill, not by re-rendering.
- Fallback renderer: Verovio (npm `verovio`) to SVG, drawn with `react-native-svg`, cursor from Verovio's timemap.

**Watch:** Render time p95 (target under 1 second for 60 bars), crash-free practice sessions

<a id="song-03"></a>
#### SONG-03 · Level switcher · P0 Launch · size M

**Why.** This is the wedge in one control. A mymusic5 sheet is one arrangement at one level; here the same song has four, so it fits a beginner today and grows with them.

**How.**

1. Four chips above the sheet with names: **1 First notes** · **2 Easy** · **3 Both hands** · **4 Full**.
2. A caption under the chips says what changes: "Melody only, right hand, easy key, note names" · "Adds one left-hand note per bar" · "Original key, melody with left-hand chords" · "Closest to the recording".
3. Switching re-renders in place and keeps the cursor on the same bar.
4. When a section at the current level is played with 90% or more notes hit twice, a card appears: "Ready for Level 2?" with **Try Level 2** and **Not yet** (PROG-04).
5. P1: two quick toggles inside a level: "Keep original key" and "Simpler rhythm".

**States and edge cases.**

- Song with no clear chords (solo melody): Levels 2 and 3 use a bass note derived from the key; the caption says "Simple left hand added".
- Free classic: Levels 3 and 4 locked (ACT-05).

**What the best apps do (Mobbin, iOS).** Brilliant shows each level as a card with a sample. Tolan turns "Level 2!" into a moment with an unlocked badge and a "use it now" button. Edits shows a compact three-step control for "how much".

- [Brilliant: level cards with samples (flow)](https://mobbin.com/flows/20ad012b-2683-4c0c-beb8-8ff62c6f509e?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Tolan: "Level 2!" with an unlocked badge](https://mobbin.com/screens/434afe5a-4578-4531-a329-54663d478fcc?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Edits: Off / Less / More segmented control (structure only)](https://mobbin.com/screens/aaf68682-a415-4c66-a1d5-7695dac7c04b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- All four levels are generated from the song model by `@keyleaf/arranger` on the device, so switching is instant and works offline. Levels 1 and 2 keep the same bar count as Level 3 so bar positions map one to one.

**Watch:** Levels tried per song, level-ups, final level per song

<a id="song-04"></a>
#### SONG-04 · Listen & follow · P0 Launch · size M

**Why.** People learn faster when they can hear how the written notes should sound: "the audio playback, where you can listen to and control the speed… helped me learn things SO much faster" (MuseScore review, 2026-10-31). The Sheetlytic author built an app because students "forget how a piece is supposed to sound" (HN, 2026-11-27).

**How.**

1. **Listen** plays the arrangement with a piano sound; the cursor follows and the view scrolls.
2. Tempo as a percentage (40% to 120%), right or left hand muted, metronome on or off.
3. **Hear the original** plays the user's own clip from the same bar (aligned through the beat grid), so they can compare.
4. Tap a bar to jump; loop works here too (PRAC-04).

**States and edge cases.**

- Original audio deleted (MIDI import or cleared): the button is hidden.
- Silent switch on: play anyway (playback category) and show the volume HUD.

**What the best apps do (Mobbin, iOS).** Musicians' tools show speed as a percentage on a ruler next to the loop region.

- [[untitled]: Varispeed panel with Speed and Pitch](https://mobbin.com/screens/21f7cf8d-9db4-4513-a2ef-819baf617e8b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Apple Music Sing: following along as it plays (structure only)](https://mobbin.com/screens/d4a6d414-51a2-4b37-8a3a-aa279a037e0f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- `react-native-audio-api`: a sampled piano (for example the Salamander Grand Piano samples, CC-BY 3.0, credited in Settings), one sample every minor third, pitch-shifted by `playbackRate`; notes scheduled with a 100 ms look-ahead.

**Watch:** Listens before the first practice of a song

<a id="song-05"></a>
#### SONG-05 · Fix a note · P0 Launch · size M

**Why.** Transcriptions will have mistakes: "it's not perfect, and doesn't pick up on some notes… there's no editing feature" (Anything Piano, 2026-10-02); Reprise users export to Logic to fix things (2026-10-11). Letting people fix a note in two taps turns an error into trust, and every fix tells us where the engine is weak.

**How.**

1. **Fix notes** (song page "…") switches the sheet to edit mode with a blue banner "Tap a note to fix it" and Undo/Redo in the header.
2. Tap a note: it turns blue and a floating bar shows **▲ ▼** (a semitone), **Octave**, **Longer**, **Shorter**, **Delete**, **Hear it**.
3. Tap an empty beat: "Add a note" with a mini keyboard to pick the pitch.
4. Tap a chord symbol: a picker with the chords that fit the key first, then all chords.
5. **The beat is off** helper: tap along to set the tempo, and "Shift by half a beat" if bar lines fall in the wrong place.
6. **Done** saves. Fixes to the melody or chords apply to every level.
7. **Report a problem** sends the bar and level to us (`POST /v1/songs/:id/report`).

**States and edge cases.**

- A fix that makes a bar overflow: the arranger re-flows the bar and shows a small "adjusted" mark.
- Classic pieces: fixing is allowed but stored only on the device.

**What the best apps do (Mobbin, iOS).** Selecting one marker shows a single contextual action under it (Edits); a compact popover picks a musical value ([untitled] key picker). No notation editor is on Mobbin; this interaction is ours to design and test.

- [Edits: select a beat marker, Delete (structure only)](https://mobbin.com/screens/aaf68682-a415-4c66-a1d5-7695dac7c04b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [[untitled]: key picker popover](https://mobbin.com/screens/8c18917c-95a5-4c93-bea3-993fe16aa182?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Edits are operations on the song model (`{op: "pitch", noteId, delta}`, `{op: "chord", measure, half, symbol}`, `{op: "shift", beats}`), stored locally and synced. Levels are regenerated on the device after each edit.

**Watch:** Share of songs edited; edited songs practised again within 7 days; "wrong notes" reports per 100 songs

<a id="song-06"></a>
#### SONG-06 · Key, transpose & note names · P1 Parity · size S

**Why.** Transpose is common in sheet apps (Musicnotes, MuseScore Pro, Sheet Music Direct), and fewer sharps help beginners. mymusic5 uses Do-Re-Mi chips in practice (screenshot); many players learned letter names.

**How.**

1. A key tag on the song page opens a picker (12 keys, major or minor) with **Easiest key** at the top.
2. Note names: C D E / Do Re Mi / Off. Fingering: On / Off.
3. Changing key re-arranges on the device and keeps edits.

**What the best apps do (Mobbin, iOS).** Key and tempo live as small tags under the title that open compact pickers.

- [[untitled]: key picker (sharps/flats, naturals, Minor/Major)](https://mobbin.com/screens/8c18917c-95a5-4c93-bea3-993fe16aa182?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [[untitled]: BPM popover with minus/plus and a ruler](https://mobbin.com/screens/ca5f91e5-900c-441a-9d46-f800b5e4f4f9?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Watch:** Key changes per song

<a id="song-07"></a>
#### SONG-07 · Print & export · P0 Launch · size S

**Why.** mymusic5 users have to buy "the lifetime" to print through printer apps (2026-06-29), and a Musicnotes buyer spent "nearly half an hour" trying to print (2025-02-01). Printing your own arrangement should be one tap.

**How.**

1. Song page "…" → **Print & export**. A sheet with "best for" lines:
   - **Print**: "Send to a printer with AirPrint"
   - **PDF**: "Best for your teacher or a tablet"
   - **MusicXML** (Plus): "Open in MuseScore, Sibelius or Dorico"
   - **MIDI** (Plus): "Open in GarageBand or a DAW"
2. Choose levels to include (current level, or all four in one PDF).
3. PDF footer: "Arranged with Keyleaf for personal practice · [date]".

**States and edge cases.**

- Free users: Print and PDF for their free and bought songs; MusicXML and MIDI open ACT-05.

**What the best apps do (Mobbin, iOS).** Export sheets list formats with a line on what each is best for and a "Suggested" badge (Canva), or split Export and Print (Craft).

- [Canva: "Save as" with "Best for…" lines](https://mobbin.com/screens/22db95ee-5140-45da-92dc-2c9ae2c9102f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Craft: Share & Export with PDF and Print](https://mobbin.com/screens/177ef850-67cd-4fda-b3ab-3d5004b5dc1c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Get page SVGs from the OSMD WebView (or Verovio), wrap them in HTML pages and use `expo-print` (`printAsync`, `printToFileAsync`).

**Watch:** Prints and PDFs per song

<a id="song-08"></a>
#### SONG-08 · Falling-notes view · P1 Parity · size M

**Why.** Many self-taught players start from falling notes (Synthesia-style; Anything Piano and Falling Note lead with it). A Keys view brings them in; the sheet stays one tap away so they learn to read.

**How.**

1. A **Sheet / Keys** toggle in practice. Keys: notes fall onto a keyboard sized to the song's range (2 to 4 octaves), right hand in one colour and left in another, note names on keys.
2. Same input and wait logic as PRAC-02. "Perfect!" on clean hits.
3. After three sessions in Keys view at a level: "Try this line on the sheet?"

**What the best apps do (Mobbin, iOS).** Duolingo drops colour-coded notes onto big keys and queues the next notes beside the keyboard.

- [Duolingo: note lands on the key, "Perfect!"](https://mobbin.com/screens/32ee1c70-7f9d-494b-bd0d-7871cb911650?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Duolingo: "Play the following notes" queue](https://mobbin.com/screens/8505e175-db90-4203-adbe-c995b0532e3a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- `react-native-skia` canvas at 60 fps driven by the same transport clock as the sheet.

**Watch:** Share of sessions in Keys view; users who move from Keys to Sheet

### Practice

Make practising a song feel like having someone listening, without pretending to hear more than we can.

<a id="prac-01"></a>
#### PRAC-01 · Practice setup & count-in · P0 Launch · size S

**Why.** A few settings decide whether a session works: which hand, how fast, which input. mymusic5 shows "Both Hands", "108bpm" and "0.75x" right on the player (screenshots).

**How.**

1. Practice opens in landscape. A slim top bar: back, song title, level chip, input chip ("Mic", "Yamaha P-125", "On-screen keys").
2. A setup row that collapses after the first start: **Mode** (Wait for me / Play along), **Hands** (Right / Left / Both), **Tempo** (%), **Section** (whole, or a loop).
3. Defaults: Wait for me; right hand at Level 1, both hands from Level 2; 70% tempo for Play along.
4. Play along starts with a one-bar count-in: big beat numbers over the sheet and the goal under them ("Bars 1 to 8 · right hand · 70%"). Wait mode needs no count-in: the app waits for the first note.

**What the best apps do (Mobbin, iOS).** A segmented mode control above one Start (Speak). Countdowns show a big number with the goal under it and a cancel link (Alan). Tempo in a compact popover ([untitled]).

- [Speak: mode segmented control and Start](https://mobbin.com/screens/8e6149f0-02f6-4b24-b8fa-029f51b26f3d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Alan: "Starting in 5" with the goal underneath](https://mobbin.com/screens/75be4461-ac40-494f-8fe6-69289a2e2058?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [[untitled]: BPM popover](https://mobbin.com/screens/ca5f91e5-900c-441a-9d46-f800b5e4f4f9?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- `expo-screen-orientation` to lock landscape on this screen only. Keep the screen awake (`expo-keep-awake`); a MuseScore reviewer lost the screen mid-practice (2025-11-19).

**Watch:** Practice starts per song page visit, settings changed per session

<a id="prac-02"></a>
#### PRAC-02 · Wait mode (listens through the mic) · P0 Launch · size L

**Why.** mymusic5's core promise is "AI checks your notes and rhythm in real time". Wait mode is the most forgiving way to learn a new song and the one the mic can do reliably: Piano Tree found mic detection can "confirm that your playing matches the score well enough to keep you moving", but not say which wrong note you played, and removed wrong-note flags. An Anything Piano user's practice was "ruined" by detection that jumped ahead (2026-11-19).

**How.**

1. The cursor sits on the first notes; the expected notes pulse blue.
2. When the expected notes are heard, they turn green and the cursor moves on. For chords, the cursor moves when the melody note and at least half of the other notes are heard.
3. A streak word at the top right after 8 hits in a row ("8 in a row"). No scolding on misses in mic mode.
4. After 4 seconds without the expected notes: a hint "Next: E, right hand, finger 3" and the key lights on a small keyboard strip. After 8 seconds: "Not hearing it? Tap the sheet to move on" and a link to the sound check.
5. The sheet scrolls one system ahead as the cursor reaches the end of a line (auto page turn).
6. At the end of the section or on Stop → PRAC-05.
7. Input choices (from the input chip): Mic, a MIDI keyboard (PRAC-03, which also marks wrong notes), **On-screen keys** (a two-octave keyboard at the bottom for people without a piano), or **Tap to move on** (tap anywhere to advance).

**States and edge cases.**

- The app's own sound would confuse the mic, so in mic mode the other hand is not played aloud unless headphones are connected (PRAC-08).
- Sustain pedal held: tell the user once "Lift the pedal between notes so Keyleaf can hear each one."
- Repeated same note: require a new onset (energy rise) before counting it again.
- Very fast passages at Level 4: suggest MIDI or a slower Play along.

**What the best apps do (Mobbin, iOS).** Duolingo marks hits on the note and the key, keeps a streak count, and uses one short word for misses. Its music lessons run in landscape with a staff and keys.

- [Duolingo: "Oops" on a miss](https://mobbin.com/screens/1ccd10c2-415c-4a2d-8c09-2238a643511d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Duolingo: "Great! x12" streak](https://mobbin.com/screens/907ba910-67eb-45f1-bf53-7195f3c84c6c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Duolingo: "Perfect!" on the last note](https://mobbin.com/screens/32ee1c70-7f9d-494b-bd0d-7871cb911650?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Duolingo Music lesson (flow)](https://mobbin.com/flows/3220cb10-b230-442a-8e23-6faa0a191e6b?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Audio input: `react-native-audio-api` recorder buffers (Float32, 44.1 or 48 kHz). If it can't give buffers with low enough latency, write `keyleaf-audio`, a Swift Expo Module with an AVAudioEngine input tap (buffer 1,024 frames) that sends frames or detection results to JS.
- Detector (expected-note verification, not free transcription): a 4,096-sample window with a 1,024-sample hop (about 21 ms). For each expected pitch, Goertzel energy at the fundamental and harmonics 2 and 3 (harmonics 2 to 4 below A2, where phone mics lose the fundamental), compared with the same harmonics one semitone up and down. A note counts when it rises above the noise floor from the sound check (PRAC-06) for two consecutive hops with an energy onset. A dozen Goertzel filters per hop is a few hundred thousand multiply-adds a second, cheap in JS (*inferred*; measure on an iPhone 12). Move it to Swift with vDSP if CPU goes over 15%.
- Store per-bar stats (expected, hit, waits over 2 seconds, mean delay) for PRAC-05.

**Watch:** Notes per minute; "Tap to move on" taps per session (lower is better); sessions where the hint appears more than 3 times

<a id="prac-03"></a>
#### PRAC-03 · MIDI keyboard input · P0 Launch · size M

**Why.** MIDI is exact: every note, its timing, no room noise. mymusic5 supports it; Piano Marvel and Playground built their reputations on it. With MIDI we can mark wrong notes honestly.

**How.**

1. Input chip → **Keyboards**: "Plug in a USB cable, or pair a Bluetooth keyboard." Found sources appear as cards with **Connect**; "Searching…" while scanning; "Can take up to 20 seconds"; "My keyboard isn't showing up" (help: cable adapters, turning on Bluetooth MIDI, restarting the keyboard, "Use the microphone instead").
2. **Pair a Bluetooth keyboard** opens Apple's Bluetooth MIDI panel.
3. Connected: the chip shows the keyboard's name; it reconnects automatically next time.
4. In practice with MIDI: right notes turn green; a wrong key flashes red on the expected note with "You played F" for half a second; early or late notes in Play along are marked.

**States and edge cases.**

- Keyboard disconnects mid-session: pause, "Keyboard disconnected" with **Reconnect** and **Use the mic**.
- Several sources: pick one; remember it.

**What the best apps do (Mobbin, iOS).** Pairing shows a live search, found devices as cards with one action, how long it may take and a "not showing up" link (SmartThings, State Farm, Roku). Runna lists device brands first.

- [SmartThings: "Searching for devices" with a found device](https://mobbin.com/screens/f4b1811e-3d31-4e1a-a953-d87e2eadec7d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [State Farm: "may take up to 30 seconds", "isn't showing up" (structure only)](https://mobbin.com/screens/fd0601e1-8db9-4d54-b7fd-2f783b70aa11?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Roku: found-device card with Connect and Need help (structure only)](https://mobbin.com/screens/078311ac-cb2b-4d3c-9863-0a43aef1d089?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Runna: list of device brands (structure only)](https://mobbin.com/screens/fe697088-42ce-4ed0-8765-c865f6536d00?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- `keyleaf-midi`, a small Swift Expo Module: CoreMIDI client, list and connect sources, listen for setup changes, emit `{note, velocity, on, timestamp}` to JS; present `CABTMIDICentralViewController` for Bluetooth pairing.

**Watch:** Share of sessions on MIDI, disconnects per session

<a id="prac-04"></a>
#### PRAC-04 · Loop a passage · P0 Launch · size S

**Why.** "Section repeat: loop any tricky passage" is a mymusic5 headline feature, and a Falling Note user's loop button broke after an update (2026-11-03). Looping the hard bars slowly is how songs get learned.

**How.**

1. **Loop** in the practice bar, then tap the first and last bar on the sheet; the bars get a highlight band and handles.
2. Shortcut: long-press a line to loop it.
3. A loop counter; "Clean pass" when every note in the loop is hit without hints.
4. "Speed up as I go" (P1): start at 60%, add 10% after each clean pass, stop at 100%.
5. Loops are saved per song and level ("Bars 9–12").

**What the best apps do (Mobbin, iOS).** A loop is a highlighted region with handles and its times, next to speed and pitch rulers, with "Hold to loop".

- [[untitled]: region with handles, "Hold to loop", Speed 80%](https://mobbin.com/screens/88c9ca8d-9522-4a82-9749-e47b1523d8b4?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [[untitled]: Varispeed panel](https://mobbin.com/screens/21f7cf8d-9db4-4513-a2ef-819baf617e8b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Include loop start, stop and wrap in automated end-to-end tests before every release.

**Watch:** Loops per session, clean passes per loop

<a id="prac-05"></a>
#### PRAC-05 · Session summary & next step · P0 Launch · size M

**Why.** The end of a run decides whether the player goes again. A summary that names the weak bars and offers to loop them turns a messy run into a plan.

**How.**

1. A sheet slides up: stars for the section (1 to 3), "Notes hit 46 of 52" (mic mode: "Notes heard 46 of 52"), time practised, and a strip of bar numbers with the slowest bars marked.
2. One coach line from the server (`POST /v1/coach/tip`), for example "Bars 9 to 12 slowed you down most. Loop them at 60% twice, then try the whole line."
3. Two buttons: **Loop bars 9–12 slowly** (filled) and **Next section** (outline). If the level is mastered: **Try Level 2** replaces Next section.
4. After the third 3-star session, ask for an App Store rating (system prompt).

**States and edge cases.**

- Offline or coach fails: a template line from the same stats.
- Very short session (under 20 seconds): no summary, just back to the sheet.

**What the best apps do (Mobbin, iOS).** Results lead with one number and offer to fix mistakes with the count in the button (Babbel), list a few stats under stars (Uxcel), or show a donut with two next steps (Quizlet).

- [Babbel: "Correct my mistakes (3)" and "Continue learning"](https://mobbin.com/screens/3f19cfed-6f89-46fc-b1af-188088273652?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Uxcel: stars with Accuracy, Hints and Time rows](https://mobbin.com/screens/190e3dd2-239c-4f71-8eb3-b9cc2ab459f0?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Quizlet: 70% donut with two next steps](https://mobbin.com/screens/ed1ddb57-4ef7-47a5-a9f5-60aafbbf2014?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Duolingo: lesson result tiles (flow)](https://mobbin.com/flows/93f3e3ec-a6f7-44c4-9319-81930368110a?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- OpenRouter `google/gemini-2.5-flash-lite` (fallback `openai/gpt-5-nano`) with a JSON schema `{tip: string ≤ 160 chars, focus: {from, to}, next: enum}`, about $0.0001 a tip; system prompt: friendly piano teacher, one sentence, no praise inflation, never mention notes the input couldn't know (mic mode has no wrong-note data). Only call it for sessions over 60 seconds; cache by the stats hash.
- `expo-store-review` for the rating prompt.

**Watch:** Next-step tap rate, sessions per active day

<a id="prac-06"></a>
#### PRAC-06 · Sound check · P0 Launch · size S

**Why.** Mic detection depends on the room, the piano and where the phone sits. A 20-second check sets the noise floor and catches bad setups before they ruin practice.

**How.**

1. "Play middle C." A live level bar and the note name the app hears, large. Then "Play C, E and G together."
2. Pass: "Sounds good. Keyleaf can hear your piano."
3. Fail: tips in order (put the phone on the music stand, lift the sustain pedal, quiet the room, tune check: "Does your piano sound out of tune?") and a sensitivity slider; **Try again**.
4. Runs automatically before the first mic practice; available from Settings and from the "Not hearing it?" hint.

**What the best apps do (Mobbin, iOS).** Babbel asks you to speak and adjust sensitivity until a dot stays in the green; a musicians' recorder shows a dB readout.

- [Babbel: "Say something!" with Volume and Sensitivity](https://mobbin.com/screens/aca1437e-12f6-4343-ba19-5cf51515d5d6?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [[untitled]: recorder with dB readout](https://mobbin.com/screens/8a8ae0fd-0f4b-4369-b2ee-18dd88e7fb15?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Store `noiseFloorDb`, `gain` and the detected tuning offset in cents (detect from middle C; pass it to the detector so a flat piano still matches).

**Watch:** Sound-check pass rate; skip taps in sessions after a pass vs after a fail

<a id="prac-07"></a>
#### PRAC-07 · Play-through & score · P1 Parity · size M

**Why.** mymusic5 has "AI Challenge: test your skills in a game-like format". Playing at tempo is the step after wait mode.

**How.**

1. **Play along** mode: the cursor moves at the chosen tempo after the count-in.
2. With MIDI: each note is on time (within 80 ms), close (within 150 ms), or missed; wrong keys are marked. With the mic: only expected-note onsets are checked ("heard on time"); no wrong-note claims.
3. Score 0 to 100 and stars; the best per level shows on the song page.
4. Latency calibration for mic users: "Play C on each click" four times; the average offset is stored.

**What the best apps do (Mobbin, iOS).** The song card shows high score and stars (Duolingo); results list a few numbers under stars (Uxcel).

- [Duolingo: high score and stars on the song card](https://mobbin.com/screens/fd1798ab-8a92-4752-b815-7cfa89489814?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Uxcel: stars with Accuracy and Time](https://mobbin.com/screens/190e3dd2-239c-4f71-8eb3-b9cc2ab459f0?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Watch:** Play-through attempts, stars over time per song

<a id="prac-08"></a>
#### PRAC-08 · Play along with the other hand · P1 Parity · size M

**Why.** mymusic5's "Ensemble: play along with accompaniment". Practising one hand while hearing the other is how pianists put a piece together.

**How.**

1. A toggle in the Hands control: "Play the left hand for me" (or right).
2. Wait mode: the app plays the other hand's notes when the user plays the matching beat. Play along: at tempo.
3. With the mic, this needs headphones (the app's sound would be heard as the user's playing): "Connect headphones so Keyleaf hears only you." With MIDI it works on the speaker.
4. P2: "Play the original" as a backing for the selected part.

**What the best apps do (Mobbin, iOS).** A musicians' app separates a recording into parts in a "stems" tab next to the tempo controls.

- [[untitled]: "adjust" and "stems" tabs under the loop region](https://mobbin.com/screens/88c9ca8d-9522-4a82-9749-e47b1523d8b4?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Detect headphones from the audio route; re-check on route change.

**Watch:** Sessions with accompaniment, Level 3 sessions with both hands after using it

### Progress & habit

Give people a reason to come back on days they don't add a song.

<a id="prog-01"></a>
#### PROG-01 · Home · P0 Launch · size M

**Why.** Home should resume practice in one tap and invite the next song. mymusic5's home is its store; ours is the player's own songs.

**How.**

1. Greeting and a "This week: 2 of 3 days" row (PROG-02; at launch, minutes this week).
2. A big **Continue** card: song, level, "Bars 9–16 next", stars so far, **Practise**.
3. An **Add a song you love** card (opens ADD-01) with the free-song or monthly-quota line.
4. A **Free classics** rail ordered by season and chosen genres (holiday pieces first in December).
5. "Your songs": the three most recent.

**States and edge cases.**

- New user with no songs: the Add card is the hero and the classics rail is second.
- User who declined the paywall: "Your free song: [title]" stays as the Continue card.

**What the best apps do (Mobbin, iOS).** Home leads with one resume card that says what's left (Babbel, Skillshare) and a small goal indicator (Speechify's minutes ring, Blinkist's weekly goal row). Creation sits in a centre "+".

- [Babbel: Today with an activity tracker and one lesson card](https://mobbin.com/screens/0fed600b-7bf0-4fe7-bcfd-d614d8a27c51?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Skillshare: "Continue Watching" with time left](https://mobbin.com/screens/eaa37d84-6ac3-44d2-a888-35e0198919db?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Speechify: centre "+" and a "0:00 of 30m goal" ring](https://mobbin.com/screens/a13b2aa6-e538-4903-bb26-774d8e556436?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Blinkist: "Your weekly goal: 1/3 days"](https://mobbin.com/screens/db62414f-e800-45e9-a714-c7b6ead509e6?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Watch:** DAU/WAU, Continue card tap rate

<a id="prog-02"></a>
#### PROG-02 · Weekly goal & streak · P1 Parity · size S

**Why.** Daily streaks punish people who can only reach the piano a few days a week. A weekly goal with a 10-minute minimum fits an instrument.

**How.**

1. After the first good session: "How many days a week can you play?" 2, 3 or 5; "10 minutes counts."
2. Progress tab: a ring for this week, weekday checks, a monthly calendar of practised days, minutes this week, songs and levels completed.
3. Streak counted in weeks: "4 weeks in a row".

**What the best apps do (Mobbin, iOS).** Calm commits to "3 days a week" with weekday checks; komoot counts a weekly streak with a 15-minute minimum; Insight Timer shows the next milestone and a calendar.

- [Calm: "Commit to your practice 3 days a week"](https://mobbin.com/screens/56e1a984-3812-4790-988c-76c793ab1b67?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [komoot: weekly streak with a 15-minute minimum](https://mobbin.com/screens/edf52b1d-5764-46b7-9394-6521e997c49e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Insight Timer: consecutive days and a calendar](https://mobbin.com/screens/580b6c48-09bb-42ea-b2dd-6a3fd3157522?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Watch:** Weekly goal hit rate, week-4 retention

<a id="prog-03"></a>
#### PROG-03 · Practice reminders · P1 Parity · size S

**Why.** A reminder that names the song and the next bars is a concrete reason to sit down.

**How.**

1. Asked after the weekly goal: "When do you usually play?" A time and weekday circles pre-filled from the goal.
2. Notification text: "Bars 9–16 of [song] are waiting. 10 minutes?" Tapping opens practice at those bars.

**What the best apps do (Mobbin, iOS).** One time plus weekday circles (Calm), or a time per weekday (Coursera).

- [Calm: reminder time and repeat days](https://mobbin.com/screens/6d39ad82-b826-4742-a7cd-a711aafe52a9?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Coursera: a reminder time for each weekday](https://mobbin.com/screens/b51d4f5e-63df-4c38-a25c-ea4ed42c08b2?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- `expo-notifications` local schedules; update the text after each session.

**Watch:** Reminder opt-in, reminder → session rate

<a id="prog-04"></a>
#### PROG-04 · Song mastery & level up · P1 Parity · size S

**Why.** Four levels per song only matter if moving up feels like progress. mymusic5 promises "Master a Song Just in 7 days".

**How.**

1. A level is mastered when every section has 2 or more stars.
2. Celebration: "You played [song] at Level 1" with three stars, then "Level 2 adds your left hand" and **Try Level 2** / **Later**.
3. Song cards show the highest level mastered as a badge.

**What the best apps do (Mobbin, iOS).** Tolan's "Level 2!" with an unlocked badge and an immediate action; Liven's "LEVEL UP. You unlocked your next chapter".

- [Tolan: "Level 2!" with "Read now"](https://mobbin.com/screens/434afe5a-4578-4531-a329-54663d478fcc?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Liven: "LEVEL UP" badge](https://mobbin.com/screens/db31d935-a489-48f2-84c5-c358688a1246?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Watch:** Level-ups per song, songs reaching Level 3

### Library

Keep the player's songs, free classics and PDFs easy to find.

<a id="lib-01"></a>
#### LIB-01 · Songs library & empty states · P0 Launch · size M

**Why.** Songs pile up; people need to find the one they're working on. mymusic5's library splits "Purchased" and "Added" and marks some purchases "Expired". Ours has nothing that expires.

**How.**

1. Songs tab: a segmented control **My songs / Free classics / PDFs**.
2. My songs: chips (All, In progress, Mastered), cards with title, artist, level badge, stars and the last practised date; sort menu (Recently practised, Recently added, Title).
3. Songs still arranging show progress; failed ones show Retry.
4. Empty: "Add a song you love" with one button and "How it works" (a 20-second explainer).

**What the best apps do (Mobbin, iOS).** Libraries use rails for favourites and recent items (Calm Sleep) or chips over a grid (TIDE), a sort menu (MD Vinyl), and a one-button empty state with a how-to link ([untitled]).

- [Calm Sleep: "My favorites" and "Recently played" rails](https://mobbin.com/screens/02cafb0b-ea01-43e5-8a46-c148175a7129?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [TIDE: filter chips over a grid](https://mobbin.com/screens/8eafaa49-fea5-414a-842b-22d9dd0cc38e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [MD Vinyl: sort menu](https://mobbin.com/screens/d5d0c626-a984-4bed-a6bf-2fd5b6716bd1?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [[untitled]: "Start your first project" with "Add Audio"](https://mobbin.com/screens/a871be3f-acf8-4265-9462-b4ddf5fea9dd?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- `expo-sqlite` with an FTS5 index on title and artist.

**Watch:** Library opens, songs reopened after 7 days

<a id="lib-02"></a>
#### LIB-02 · Free classics shelf · P0 Launch · size M

**Why.** Not everyone has a file ready, and the first session must always work. Public-domain pieces need no licence, work offline, and show what four levels feel like. mymusic5's Starter Pack is 10 curated songs; ours is free.

**How.**

1. About 30 public-domain pieces, each at four levels, grouped by theme: **Holiday** (Jingle Bells, Silent Night, Deck the Halls, Joy to the World, O Christmas Tree, We Wish You a Merry Christmas), **First pieces** (Ode to Joy, Twinkle Twinkle, Minuet in G, Brahms' Lullaby, Greensleeves, Amazing Grace), **Famous classics** (Für Elise, Canon in D, Gymnopédie No. 1, Clair de Lune, Moonlight Sonata 1st movement, Prelude in C BWV 846, Nocturne Op. 9 No. 2, Turkish March theme), **Film-famous themes** (In the Hall of the Mountain King, Swan Lake theme, Habanera, Can-Can, Spring from The Four Seasons), **Ragtime** (The Entertainer, Maple Leaf Rag).
2. Levels 1 and 2 free; 3 and 4 with Plus (lock icon).
3. Each piece shows composer, "Public domain" and its levels.

**What the best apps do (Mobbin, iOS).** Duolingo's real-piano list filters by stars and locks later songs; Spotify browses by coloured theme tiles.

- [Duolingo: real-piano songs with star filters and locks](https://mobbin.com/screens/1e355853-bc73-4fe0-8b5b-96c7824216b4?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Spotify: category tiles under search](https://mobbin.com/screens/7d1d7f6f-e8d8-4569-8ff4-401b84695a0a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Encode each piece ourselves (or take a source marked public domain or CC0, such as many Mutopia Project files; check the licence field of each), run it through the arranger, and have a pianist review every level before shipping. Keep a manifest with source and licence per piece. Never copy a modern edition's arrangement.
- Bundle MusicXML and song models in the app so the shelf works offline.

**Watch:** Classic sessions; users who play a classic and then add their own song

<a id="lib-03"></a>
#### LIB-03 · Search & filters · P1 Parity · size S

**Why.** With more than a dozen songs, search beats scrolling. When a search finds nothing, that's the moment to add the song.

**How.**

1. A search field on the Songs tab across My songs, Free classics and PDFs.
2. Filters: level mastered, source, genre.
3. No results: "Not here? Add it from a file or by listening" with both buttons.

**What the best apps do (Mobbin, iOS).** Deezer puts listening right in search next to recent searches and genre tiles.

- [Deezer: "What's this song?" in search](https://mobbin.com/screens/e2c8c5f1-613c-4c7b-a197-9157d03334af?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Spotify: category tiles](https://mobbin.com/screens/7d1d7f6f-e8d8-4569-8ff4-401b84695a0a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Watch:** Searches that open a song, empty searches that lead to Add

<a id="lib-04"></a>
#### LIB-04 · Song actions · P0 Launch · size S

**Why.** Rename, re-arrange a different part, print, delete. Deleting a song someone has practised for weeks by accident must be recoverable.

**How.**

1. Long-press or "…": Rename, Edit artist, **Arrange another part** (back to ADD-05 with the same file, counts as a new song), Print & export, Delete.
2. Delete: a red row, then an "Undo" toast for 5 seconds; deleted songs stay in "Recently deleted" for 30 days.

**What the best apps do (Mobbin, iOS).** An overflow menu with Rename and a red Delete (Brainly); an action sheet with icon rows (Deezer).

- [Brainly: Rename / Delete menu](https://mobbin.com/screens/2a21684b-bdaa-4a0e-8cab-d730366f2f08?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Deezer: song action sheet](https://mobbin.com/screens/7e2565f6-3561-42aa-94fe-668ea9175687?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Watch:** Restores from Recently deleted

### Account & settings

Plain settings, no wallets, and support as fast as mymusic5's.

<a id="acc-01"></a>
#### ACC-01 · Settings hub · P0 Launch · size S

**How.** Me tab: Plan and purchases (ACC-02), Account (ACT-06), Instrument (mic or keyboard, sound check), Notation (note names, fingering, chord symbols), Weekly goal and reminders, Data and privacy (ACC-03), Help (ACC-04), Credits (piano samples, open-source licences), Terms, Privacy, version.

**What the best apps do (Mobbin, iOS).** Subscription sits as one row in Settings that opens its own page (Sunlitt).

- [Sunlitt: Settings > Subscription](https://mobbin.com/screens/82b5b811-4580-40f9-8e03-ce357078d67d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Watch:** none

<a id="acc-02"></a>
#### ACC-02 · Plan, purchases & limits · P0 Launch · size S

**Why.** Billing confusion drives the worst reviews in the category (Simply Piano Trustpilot, 2026-09-26; Falling Note's surprise cap). Show what you have, what you've used, and how to change it.

**How.**

1. Plan card: Free / Plus monthly / Plus yearly, renewal date, **Change plan** (App Store sheet), **Cancel** (App Store sheet, after ACC-06 in P2).
2. "This month: 4 of 30 songs" with the reset date (Plus), or "Free song: used on [title]".
3. "Songs you bought" list, each "Yours to keep".
4. Restore purchases, Request a refund (Apple's sheet), Redeem code.
5. Trial users: "Trial ends Dec 5. We'll remind you on Dec 3."

**What the best apps do (Mobbin, iOS).** A current-plan card with the next billing date, Change plan, Refunds and Restore (Ahead); what the plan includes and a plain Cancel link (Hevy); Redeem Code next to Manage (Sunlitt); a renewal reminder toggle (Calm).

- [Ahead: current plan, Refunds, Restore purchases](https://mobbin.com/screens/f22a1c1c-fda3-4038-b0d1-3a12a3ec8332?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Hevy: what Pro includes and Cancel](https://mobbin.com/screens/3168ae2c-ca05-49a5-abfe-5d834753abe3?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Sunlitt: Manage, Refund, Redeem Code](https://mobbin.com/screens/82b5b811-4580-40f9-8e03-ce357078d67d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Calm: "Remind me 2 days before renewal"](https://mobbin.com/screens/4c9d15dc-9785-4a9b-8c1f-64a17d5c1e27?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- RevenueCat `CustomerInfo` plus `GET /v1/me` for quota and unlocks; `showManageSubscriptions` and `beginRefundRequest` helpers.

**Watch:** Billing-related tickets per 1,000 users

<a id="acc-03"></a>
#### ACC-03 · Data & privacy · P0 Launch · size S

**Why.** We handle people's recordings. mymusic5 declares Audio Data and Advertising Data, with advertising data used to track. We can be clearly better: no tracking, audio deleted quickly.

**How.**

1. Plain list: "Practice audio never leaves your phone." "Songs you add are uploaded to arrange them and deleted from our server 24 hours later. The sheet music stays in your library." "We don't track you across apps."
2. Toggles: "Keep my recordings on this phone" (on), "Help improve arrangements with my fixes" (on, anonymous).
3. **Delete all my data** (red, explained), **Export my songs** (a zip of MusicXML and MIDI).

**What the best apps do (Mobbin, iOS).** Mic priming that promises what isn't stored (Duolingo ABC) and puts the user in control (Spotify).

- [Duolingo ABC: "We won't store any voice data!"](https://mobbin.com/screens/5ac02ec1-67f7-4297-ba40-53d95c97e9a0?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Spotify: "You're in control"](https://mobbin.com/screens/0831a00e-8379-44a1-8992-f3e79dcd3cdb?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- No ad SDKs, no ATT prompt. Privacy label: Purchases, User Content (audio, linked only for app functionality), Diagnostics.

**Watch:** none

<a id="acc-04"></a>
#### ACC-04 · Help & support · P0 Launch · size S

**Why.** Support is mymusic5's strongest review theme in the last 30 days: "responding in less than an hour on a weekend" (2026-11-14), coupon fixed after one email (2026-11-09). We must match it.

**How.**

1. Help: a reply promise at the top ("We usually reply within a few hours, 7 days a week"), four FAQs (The song sounds wrong · Keyleaf doesn't hear my piano · Connect a keyboard · Purchases and refunds), then **Message us**.
2. The message form attaches app version, device, plan, input and the current song ID automatically, with "Attach a screenshot".
3. A "Report a problem with this song" entry on every song page goes to the same inbox with the bar and level.

**What the best apps do (Mobbin, iOS).** A reply-time promise and a message pre-filled with account details (Speechify); a form with an attachment field (Dave); FAQ, status and history in one help home (Crypto.com).

- [Speechify: "We typically reply within 12 hours", pre-filled details](https://mobbin.com/screens/55bcd382-8b83-42dd-bd05-9b5a53a657d2?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Dave: contact form with "Attach screenshot or video"](https://mobbin.com/screens/d52dcdef-32fc-4908-a7d6-df2c14646aaa?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Crypto.com: help home with reply time and FAQ](https://mobbin.com/screens/bb5f9966-7f10-4ced-8e98-ae80ad37cbdf?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- `POST /v1/support` → email to the support inbox (any transactional email API) with the diagnostics. P1: `google/gemini-2.5-flash-lite` tags the ticket type (about $0.0001 a ticket).

**Watch:** Median first reply time (target under 2 hours), share of reviews that mention support

<a id="acc-05"></a>
#### ACC-05 · Instrument & notation settings · P1 Parity · size S

**How.** Instrument: input (mic, keyboard, on-screen keys), sound check, mic sensitivity, latency calibration, piano tuning offset. Notation: note names (C D E / Do Re Mi / off), fingering, chord symbols, staff size, "Keep original key" default.

**What the best apps do (Mobbin, iOS).** Babbel keeps mic sensitivity as a live meter with a slider in settings; key choices live in a compact picker.

- [Babbel: microphone sensitivity](https://mobbin.com/screens/aca1437e-12f6-4343-ba19-5cf51515d5d6?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [[untitled]: key picker](https://mobbin.com/screens/8c18917c-95a5-4c93-bea3-993fe16aa182?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Watch:** Mic sessions with skip taps after recalibration

<a id="acc-06"></a>
#### ACC-06 · Cancellation & retention offer · P2 Edge · size S

**How.** Before the App Store cancel sheet: one question (Too expensive · Not playing much · Arrangements weren't good enough · Something else), then one matching offer (50% off a year; a gentle reminder plan; a message to support with the song attached) and a plain **Continue to cancel**. Always: "Songs you made stay playable."

**What the best apps do (Mobbin, iOS).** One discount offer with the struck-through price and a plain continue link (Headspace, Blinkist).

- [Headspace: "Would 50% off help?"](https://mobbin.com/screens/c995f167-095b-40b4-b8e1-13e2a3c54cc1?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Blinkist: "Would a discount help?"](https://mobbin.com/screens/0ee44212-8ee5-4d4b-9c04-c44cff089393?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- RevenueCat Customer Center with promotional offers.

**Watch:** Save rate

### Growth

<a id="gro-01"></a>
#### GRO-01 · Share a performance clip · P2 Edge · size M

**Why.** Piano covers spread on YouTube and TikTok, and mymusic5 grows through creator links. A clip of your own playing is free marketing, as long as we don't publish someone else's arrangement.

**How.**

1. After a 3-star run: **Share a clip**. A vertical video of the user's own audio (recorded during the run, with permission) and a keyboard view lighting the keys they played, a Keyleaf mark in the corner.
2. The sheet itself appears in clips only for public-domain classics.
3. Download and Share buttons.

**What the best apps do (Mobbin, iOS).** Polarsteps shows a full-height preview of the generated reel with Download, Other, Edit and Replay.

- [Polarsteps: "Share your Trip Reel"](https://mobbin.com/screens/f1367185-0ada-4ce1-8b01-0095a10b5691?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Record the run's audio locally only when the user opts in; render the video on the device (Skia frames + audio) or on the server with `ffmpeg`.

**Watch:** Clips shared, installs from shared clips

## Data model

Local-first: SQLite on the device holds the library, edits and practice history. The server stores the song model and level files for sync and deletes uploaded audio after 24 hours.

| Entity | Key fields | Notes |
|---|---|---|
| `song` | id, server_id, source (file, recording, midi, musicxml, classic), title, artist, duration_ms, part_start_ms, part_end_ms, key, tempo_bpm, time_sig, confidence, status, unlock (free, plus, purchase, classic), current_level, audio_path, audio_hash, created_at | Status drives ADD-06 progress in the library |
| `song_model` | song_id, version, json (beats, melody, chords, bass, full_notes) | Canonical notes; levels are generated from it |
| `level_score` | song_id, level (1 to 4), musicxml_path, midi_path, difficulty, measures, model_version | Regenerated on the device after edits or key changes |
| `edit` | song_id, op (pitch, octave, duration, delete, add, chord, shift, tempo, key), payload_json, created_at, synced | Applied in order to the song model |
| `session` | id, song_id, level, mode (wait, play), input (mic, midi, touch, tap), hands, tempo_pct, started_at, ended_at, minutes, stars, accuracy, bars_json | Feeds PRAC-05, PROG-02 and the coach |
| `loop` | song_id, level, from_measure, to_measure, label, clean_passes | |
| `section_best` | song_id, level, section, stars, best_score | Mastery (PROG-04) |
| `week` | iso_week, days_practised, minutes, goal_days | Weekly goal and streak |
| `reminder` | weekday, time, enabled | |
| `pdf_doc` | id, path, title, pages, last_page, half_page | ADD-07 |
| `settings` | input_default, midi_source_id, noise_floor_db, gain, tuning_cents, latency_ms, note_names (letters, solfege, off), fingering, chord_symbols | |
| `classic` | id, title, composer, theme, licence, source, levels_free | Read-only, bundled |

Server tables: `user` (id, apple_sub, revenuecat_id, free_song_used, device_check_bit), `song` (id, user_id, audio_hash, status, stage, meta_json, model_url, level_urls, created_at, audio_deleted_at), `unlock` (user_id, transaction_id, product_id, song_id), `monthly_quota` (user_id, month, used), `report`, `ticket`, `model_spend` (day, feature, usd).

## Tech notes

This session has Expo, RevenueCat, OpenRouter and a Railway backend connected, so these notes assume an Expo (React Native) app with a Node API on Railway.

- **Native build.** Expo development build (`expo prebuild`), because the app needs `react-native-audio-api`, a CoreMIDI module and possibly an AVAudioEngine module. Lock portrait except the practice screen.
- **Notation.** OpenSheetMusicDisplay in `react-native-webview` from a local bundle; Verovio as the fallback renderer. MusicXML 4.0 generated by `@keyleaf/arranger`.
- **Audio in.** `react-native-audio-api` recorder buffers for the detector (PRAC-02); `expo-audio` for recording songs (ADD-03). AVAudioSession mode `measurement` to avoid voice processing.
- **Audio out.** `react-native-audio-api` sampled piano with look-ahead scheduling; metronome clicks from the same clock so the cursor, sound and clicks agree.
- **MIDI.** `keyleaf-midi` Swift Expo Module (CoreMIDI, Bluetooth MIDI panel, page-turner key commands).
- **Arranger.** `@keyleaf/arranger` TypeScript package in a monorepo (`packages/arranger`), used by the app and the server, with the 30-clip test set in CI.
- **Server.** Node 20+ on Railway. `ffmpeg-static` for decode and trim, `@spotify/basic-pitch` with `@tensorflow/tfjs-node` (fallback `@tensorflow/tfjs-backend-wasm`), an in-process job queue (concurrency 2) or BullMQ with Redis, object storage for level files (S3-compatible or a Railway volume), Postgres for users and songs. Uploaded audio deleted 24 hours after `ready`.
- **Model calls.** OpenRouter only, through the OpenAI SDK with `baseURL: "https://openrouter.ai/api/v1"`, `google/gemini-2.5-flash-lite` by default, a daily spend cap per feature.
- **Storage and search.** `expo-sqlite` with FTS5; `expo-file-system` for audio, MusicXML and PDFs.
- **Subscriptions.** `react-native-purchases` with a custom paywall, RevenueCat entitlement `plus`, offerings `default` and `song_unlock`, consumable `keyleaf_one_song` verified on the server (`POST /v1/purchases/song-unlock` against RevenueCat's REST API), webhooks to `/v1/webhooks/revenuecat`.
- **Notifications.** Expo push for "your song is ready"; `expo-notifications` local schedules for reminders and the trial reminder.
- **Analytics.** One event per flow step: `onboarding_started`, `level_card_picked`, `instrument_picked`, `song_source_picked`, `arrange_tapped`, `arrange_ready` (with seconds and confidence), `arrange_failed` (with stage), `first_line_completed`, `level_switched`, `note_fixed`, `session_ended` (with stars and input), `paywall_viewed`, `trial_started`, `song_purchased`, `print_tapped`. The wedge metric is `first_line_completed` on a non-classic song within 24 hours of `onboarding_started`.

## Risks and decisions

| Risk or decision | Why it matters | Recommendation |
|---|---|---|
| Free first song vs hard paywall | HolyNote-style hard paywalls earn well, but our wedge is feeling the difference in the first two minutes, and mymusic5's failing welcome offer is a top complaint | Launch with the free song before any paywall. RevenueCat Experiment: paywall after the first line vs after Level 2 |
| One-song price | $2.99 is half a typical mymusic5 sheet; too low could cannibalise Plus | Test $2.99 vs $3.99. Watch the share of payers who buy a third single song (that's when Plus is cheaper) and nudge them |
| Copyright of arrangements | Arranging a copyrighted song is a derivative work; mymusic5 holds publisher contracts and we don't | Personal-use framing and consent tick; no catalogue, no public sharing of arrangements, no link downloading; audio deleted after 24 hours; DMCA contact; legal review before launch. Clips show the keyboard, not the sheet, for non-classics |
| Link import (YouTube, streaming) | The most convenient source, and Anything Piano and Falling Note accept links, but it conflicts with platform terms and App Review guideline 5.2.3 | Don't ship it. Files, recordings and MIDI only |
| Transcription quality | Accuracy on full mixes decides whether the wedge holds | Test set in CI, confidence banner, note editor, reports. Measure keep rate by source type weekly |
| Mic detection honesty | Detection that races ahead or marks right notes wrong ruins practice (Anything Piano 2026-11-19) | Wait mode verifies expected notes only; no wrong-note claims in mic mode; MIDI for note-level marks |
| Model budget | One shared OpenRouter key with a small budget for four apps | No model in the arrangement path; Flash-Lite for everything else; daily caps and template fallbacks |
| Monthly cap on Plus | AI rivals' surprise caps hurt trust (Falling Note 2026-11-03) | State "up to 30 new songs a month" on the paywall from day one; sell extra songs at $2.99 |
| Public-domain library | Modern editions of public-domain works can be copyrighted | Encode or source only files marked public domain or CC0, keep a licence manifest, and have a pianist review our own arrangements |
| Support speed | mymusic5 wins reviews with replies in under an hour | Founder-run support with a 2-hour target for the first three months; diagnostics attached to every ticket |
| App Review | Microphone use, consumables and subscriptions get scrutiny | Clear permission copy; price, trial and renewal terms on the paywall; working Restore; a demo song for the reviewer |

## How this was researched

- **Mobbin MCP, iOS (two web searches for the target).** 38 searches: 36 screen searches and 2 flow searches, across onboarding, setup, adding a song, processing, song page, notation feedback, tempo and loop, results, sound check, library, progress, reminders, plans, support, export, cancellation and sharing. mymusic5, MyMusicSheet, Simply Piano, Yousician, MuseScore and Moises are not on Mobbin; Duolingo Music is the only piano-practice product indexed. Every reference is an analog from about 50 apps, chosen because it solves the same job; apps from other domains are marked "structure only". All 79 cited items are saved in the collection "Keyleaf flows (mymusic5 rival)" with flow IDs as comments.
- **mymusic5.** App Store listing, in-app purchase list, privacy label, 6 screenshots and the 10 most recent reviews; MWM; MPAG's company and seller pages; Asia Business Daily. Download and revenue numbers are estimates (the user's chart tool and MWM) and unverified.
- **Competitors.** 21 App Store listings through the iTunes Search and Lookup APIs and their store pages.
- **Last 30 days.** App Store reviews, Hacker News (Algolia API), WebSearch and WebFetch. Reddit and YouTube could not be reached from this container, so their voice is missing (see [last-30-days.md](last-30-days.md)).
- **Raw notes.** [mobbin-references/](mobbin-references/) holds each area's findings with every screen and flow link and the searches that came up empty.
- **Limits.** Mobbin shows static screens, so listening latency, page-turn timing and how detection feels in real time can't be seen. Mobbin preview images expire 30 days after retrieval; the links to Mobbin pages don't. Transcription quality targets in this spec are targets, not measurements.
