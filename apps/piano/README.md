# Keyleaf

**Any song you love, as piano sheet music at your level, in about two minutes.** Add a song (a file, a song playing nearby, a MIDI or MusicXML file), pick the part, and Keyleaf writes it out four ways: Level 1 *First notes* (right-hand melody in an easy key with note names), Level 2 *Easy* (one left-hand note per bar), Level 3 *Both hands* (original key, melody with chords) and Level 4 *Full*. Then practise it with your real piano: Keyleaf listens through the microphone (or a MIDI keyboard) and waits for each note.

A rival to mymusic5, sold per song with no coins: the first song is free, then **Keyleaf Plus** (up to 30 new songs a month, all four levels, play-through scoring) or **One song** at a time. Research and the flow spec: [`docs/research/`](docs/research/) ([`wedge.md`](docs/research/wedge.md), [`flow-spec.md`](docs/research/flow-spec.md)).

**The wedge:** pick a part of a song → it arranges in under two minutes with a live checklist → Level 1 opens with note names → play the first line on your piano and it waits for you → a summary with stars → Plus or one song.

## Screenshots

iPhone-size web build (390×844) against the live local server. The wedge comes first.

| | |
|---|---|
| [`01-pick-the-part.png`](docs/screenshots/01-pick-the-part.png) | ADD-05: choose 30 s to 3 min of the song, the personal-use tick |
| [`02-arranging.png`](docs/screenshots/02-arranging.png) | ADD-06: the arranging checklist (listening, beat, melody, chords, levels) |
| [`03-ready-level-1.png`](docs/screenshots/03-ready-level-1.png) | ADD-06/ACT-04: ready at Level 1, with note names under the notes, fingering and the cursor |
| [`04-practise-on-screen-keys.png`](docs/screenshots/04-practise-on-screen-keys.png) | PRAC-02: wait mode with the cursor and on-screen keys |
| [`05-practise-with-mic.png`](docs/screenshots/05-practise-with-mic.png) | PRAC-02: wait mode listening through the microphone |
| [`06-first-line-done.png`](docs/screenshots/06-first-line-done.png) | PRAC-05: first line played, with stars and the next level |
| [`07-paywall.png`](docs/screenshots/07-paywall.png) | ACT-05: Plus or one song |
| [`08-song-level-3.png`](docs/screenshots/08-song-level-3.png) | SONG-01/03: song page at Level 3, both hands with chord symbols |
| [`09-fix-a-note.png`](docs/screenshots/09-fix-a-note.png) | SONG-05: fix a note |
| [`10-home-dark.png`](docs/screenshots/10-home-dark.png) | PROG-01: Home in dark mode |

## Folder map

```
apps/piano/
├── packages/arranger/     @keyleaf/arranger: the deterministic arrangement engine (TypeScript, no model)
│   ├── src/               beat and meter, key, chords, melody, the four levels, fingering, hand split,
│   │                      MusicXML 4.0 writer and reader, MIDI, fixes (edits), practice steps, classics
│   └── test/              82 tests; Basic Pitch outputs of the synthetic test songs as fixtures
├── scripts/sync-arranger.mjs   copies packages/arranger/src into server/src/arranger and mobile/src/arranger
├── server/                Hono API: upload → ffmpeg → Basic Pitch → arranger → MusicXML/MIDI (see server/README.md)
├── mobile/                Expo SDK 58 app (iOS, Android, web)
│   ├── app/               expo-router screens: (tabs), onboarding/, add/, arranging/, song/[id]/, practice/,
│   │                      paywall, sound-check, midi, settings/
│   └── src/
│       ├── api/           contract.ts (exact copy of server/src/contract.ts), client, upload
│       ├── arranger/      generated copy of the arranger
│       ├── audio/         synth and transport (Web Audio / react-native-audio-api), mic, MIDI, decode
│       ├── components/    score/ (OSMD viewer), PianoKeys, LevelChips, Paywall, PlayerBar, sheets …
│       ├── practice/      Goertzel expected-note detector, wait engine, play-through scorer, keymap, tips
│       ├── score/         OSMD host page (bundled into a generated module at postinstall)
│       ├── db/ services/ store/ lib/ theme/ ui/
│       └── __tests__/     20 tests
└── docs/                  research/ and screenshots/
```

## Run it

Needs Node 22.

```bash
# 1. Server (http://localhost:8803)
cd apps/piano/server
npm install
cp .env.example .env          # optional; without OPENROUTER_API_KEY tips and titles use rules
npm run dev

# 2. App
cd ../mobile
npm install                   # postinstall bundles OSMD into src/score/osmdSource.ts
npm run web                   # Expo dev server; or: npm run ios / npm run android (dev client build)

# Static web build (what the screenshots used), served with COOP/COEP headers on 8813
npx expo export --platform web && PORT=8813 npm run serve:web
```

Test songs: `cd server && npm run make:test-song -- ./test-songs` writes a public-domain melody with chords (Ode to Joy) as MIDI, a synthesised piano WAV and a band mix with noise.

Checks, each project on its own: `npm run typecheck` and `npm test` in `packages/arranger`, `server` and `mobile`, plus `node scripts/sync-arranger.mjs --check`.

## Configuration

App (`EXPO_PUBLIC_*` env vars at build time, or `extra` in `app.config.ts`):

| Variable | Default | What it does |
|---|---|---|
| `EXPO_PUBLIC_API_URL` | `http://localhost:8803` | Keyleaf server |
| `EXPO_PUBLIC_RC_IOS_KEY` / `EXPO_PUBLIC_RC_ANDROID_KEY` | empty | RevenueCat public SDK keys. Empty (and on web) → sandbox purchases: Plus and one-song buys are simulated and the server trusts them in dev mode |
| `EXPO_PUBLIC_RC_ENTITLEMENT` | `plus` | RevenueCat entitlement for Keyleaf Plus |

Store products the paywall expects: `keyleaf_plus_yearly` ($39.99, 7-day trial), `keyleaf_plus_monthly` ($7.99) and the consumable `keyleaf_one_song`. Server variables are in [`server/README.md`](server/README.md#environment-variables) and [`server/.env.example`](server/.env.example).

## Offline and online

| Works offline (on the device) | Needs the server |
|---|---|
| Everything about a song once it's arranged: the score at all four levels, level switching, transpose and note names, listen and follow, fix a note, print and export (MusicXML, MIDI, PDF on device) | Turning audio (file or listening) into notes: ffmpeg and Basic Pitch run on the server |
| Practice: wait mode (mic, MIDI, on-screen or computer keys), loops, play-through scoring, play along with the other hand, sound check | Creating a song from MIDI or MusicXML (so the free song and plan limits are enforced in one place) |
| The nine free classics (encoded in the app), progress, streaks, goals, settings | Coach tips from the model (the rule-based tip works offline), title clean-up, reports, support, purchases |

Songs are kept in SQLite on the device (`expo-sqlite`, which also runs in the browser) with the arranged model and your fixes, so a song works after the server deletes its files. The server keeps the model and level files for sync; uploaded audio goes 24 hours after a song is ready.

## How a song is made

1. The app trims nothing itself: it uploads the file with the chosen start and end, part (melody, chords, or both) and the personal-use tick.
2. The server decodes and trims with `ffmpeg-static`, runs **Basic Pitch** (Spotify's note model, TensorFlow.js), and caches the note events by audio hash.
3. `@keyleaf/arranger` finds the beat (onset envelope, tempo autocorrelation, dynamic-programming beat tracking), the meter and downbeat, the key (Krumhansl-Kessler with an out-of-scale penalty), chords (templates with Viterbi), the melody (dynamic programming over the top voice with a moving split), quantises to 16ths, and builds four levels with five-finger fingering and a hand split.
4. Each level is written as MusicXML 4.0 and MIDI. The app renders MusicXML with **OpenSheetMusicDisplay 3.0** (in a WebView on iOS and Android, an iframe on web): staves, note names under the notes and fingering at Levels 1-2, chord symbols at Levels 2-3 (an option elsewhere), a moving cursor, tappable notes.

The arranger lives in one place, `packages/arranger/src`, and `scripts/sync-arranger.mjs` writes exact copies into the server and the app (the app copy drops `.js` from imports for Metro), the same way the API contract is shared. Tests on both sides fail if a copy drifts. Fixes made in the app are stored as a list of edits on the model, so they apply to every level.

### Basic Pitch spike

Under Node 22 on a 4-core container, for a 30-second clip: **tfjs-node 0.9 s**, **WebAssembly 3.2-3.6 s**, pure-JS CPU 37-40 s (all well under the 3-minute limit; the server picks the fastest that loads). Getting tfjs-node and WebAssembly to work needed an npm override from tfjs 3.21 to 4.22. On the synthetic test songs, melody F1 was **0.99** (piano) and **0.98** (piano with pad, drums and noise); raw all-notes F1 was 0.87 (overtone ghosts, which the arranger removes). Tempo, key and chords were right on both. These clips are much cleaner than real mixes, so real accuracy still has to be measured on the spec's 30-clip set. Details: [`server/README.md`](server/README.md#basic-pitch-spike-2026-11-28-this-4-core-container-node-2223). The spec's fallback (MIDI, MusicXML and classics only) is behind `ENABLE_AUDIO_ARRANGE=false`.

### Hearing your piano

- **Microphone (PRAC-02, PRAC-06):** `src/practice/detector.ts` checks for the *expected* note rather than transcribing: Goertzel power at the fundamental and two harmonics (three below A2) against a semitone either side, above the noise floor measured in the sound check, with an onset rise and a cooldown so one strike counts once. Pure TypeScript with tests (single notes, chords, repeated notes, wrong notes, noise). It gets audio from `expo-audio`'s `useAudioStream` on iOS and Android and from `getUserMedia` on web. Synth notes and clicks are scheduled on `react-native-audio-api` 1.0.1 (native) or the browser's `AudioContext`, on one clock.
- **Native risk:** both native audio libraries need a dev-client build to verify on SDK 58 (this container can't build iOS or Android). If `useAudioStream` falls short (latency, or voice processing it can't turn off), the plan is a small Expo module, `keyleaf-mic`, in Swift: `AVAudioSession` category `.playAndRecord` with mode `.measurement` (no voice processing), an `AVAudioEngine` input tap of 4,096 frames at 48 kHz, Float32 buffers sent to JS as events; the detector stays in TypeScript. Android would use `AudioRecord` with `UNPROCESSED`.
- **MIDI keyboards (PRAC-03):** Web MIDI works on web today. iOS and Android need the `keyleaf-midi` Expo module (not written): CoreMIDI client and input port with `MIDIInputPortCreateWithProtocol`, sources listed and watched, Bluetooth MIDI pairing through `CABTMIDICentralViewController`; Android `MidiManager`. Until then the native build says MIDI isn't available and offers the mic or on-screen keys.
- **Web:** on-screen keys, a computer keyboard (A S D F G H J K L ; ' for white keys from C, W E T Y U O P for black keys, Z and X move an octave), the mic and Web MIDI.

## Copyright and privacy

Personal use only, as the spec requires: a tick on every new song ("This is for my own practice. I won't share the arrangement publicly."), no link or YouTube import (files you have, recordings, MIDI and MusicXML only), no public sharing (export goes to your own files or printer), uploaded audio deleted from the server 24 hours after the song is ready (said on the pick-the-part screen and in Data and privacy), and **Report a problem** on every song (wrong notes, rhythm or chords, too hard, too easy, other) that a human reads. The nine free classics are public-domain melodies typed in for Keyleaf, released under CC0; their manifest is `CLASSICS_MANIFEST` in `packages/arranger/src/classics.ts` and in Me → Credits.

## Flows built

All P0 flows, then P1 in spec order.

| Area | Built | Not built |
|---|---|---|
| Activation | ACT-01 welcome, ACT-02 three questions with level cards, ACT-03 piano setup and permissions, ACT-04 first song in two minutes, ACT-05 paywall | ACT-06 Sign in with Apple and restore (needs Apple sign-in on the server and a native build) |
| Add a song | ADD-01 add sheet, ADD-02 audio or video file, ADD-03 listen nearby (and record yourself), ADD-04 MIDI or MusicXML (track picker), ADD-05 pick the part and personal use, ADD-06 progress, ready alert, failures | ADD-07 open a PDF to read (needs a PDF viewer and file storage; P1) |
| Song | SONG-01 song page, SONG-02 score viewer, SONG-03 level switcher, SONG-04 listen and follow, SONG-05 fix a note (pitch, octave, length, delete, add, chords, tap the beat), SONG-06 key, transpose and note names, SONG-07 print and export | SONG-08 falling-notes view (P1, time ran out) |
| Practice | PRAC-01 setup and count-in, PRAC-02 wait mode, PRAC-03 MIDI (web), PRAC-04 loops, PRAC-05 summary and coach tip, PRAC-06 sound check, PRAC-07 play-through and score, PRAC-08 play along with the other hand | Native MIDI (above) |
| Progress | PROG-01 home, PROG-02 weekly goal and streak, PROG-03 reminders (local notifications, native only), PROG-04 mastery and level up | |
| Library | LIB-01 songs and empty states, LIB-02 free classics, LIB-04 song actions, LIB-03 search and filters (partly: search, mastered and source filters, "Not here?" with both buttons) | LIB-03 genre filter and PDFs (no genre data yet; no PDFs) |
| Account | ACC-01 settings hub, ACC-02 plan, purchases and limits, ACC-03 data and privacy, ACC-04 help and support, ACC-05 instrument and notation | ACC-06 retention offer, GRO-01 share a clip (P2) |

Every screen was driven with Playwright at 390×844 in light and dark mode against the live server, with no console errors: the full wedge with on-screen keys, then with a fake microphone playing the classic's first line (all 15 notes, repeats included), and every other flow above.

## Known limits

- iOS and Android are untested on devices: the native audio libraries, the WebView score, notifications, haptics and RevenueCat need a dev-client build. Web is the tested target.
- The piano sound is a small additive synth. Sampled piano (Salamander Grand, CC-BY) is the plan.
- Native MIDI needs `keyleaf-midi`; ACT-06 sign-in is not built, so single-song purchases live with the anonymous user (kept across reinstalls by device id and RevenueCat id, not across devices).
- Accuracy is proven only on synthetic songs. Expect real mixes with vocals, heavy drums or dense harmony to need fixes; the confidence badge and Fix a note are there for that.
- The nine classics are arranged by Keyleaf's own rules and should be checked by a pianist.
- The support inbox is stored on the server but not sent anywhere; reports need a human to read them.
- `mobile/src/score/osmdSource.ts` and `hostSource.ts` are generated at `npm install` (git-ignored).
