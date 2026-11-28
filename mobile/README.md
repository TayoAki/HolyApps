# Kept (mobile)

Kept is a sermon-notes and Bible-study app built with Expo and React Native. It is our own take on the category HolyNote leads. Record Sunday's sermon, get notes, Scripture, questions and flashcards, then keep the message going all week.

"Kept" is a working name. Change it in `app.config.ts` (`APP_NAME`, bundle ID, package) before release.

The research behind every screen is in [`../docs/research/`](../docs/research/). Flow IDs such as `CAP-03` in code comments refer to [`flow-spec.md`](../docs/research/flow-spec.md).

## Run it

Requirements: Node 20+, and Xcode or Android Studio for a development build.

```bash
npm install
```

```bash
npx expo start
```

Use a development build. Expo Go can't do real purchases (RevenueCat), on-device page scanning (`expo-text-extractor`) or recording with the screen locked:

```bash
npx expo run:ios
```

```bash
npx expo run:android
```

For quick UI work, `npx expo start --web` runs the app in a browser. Recording, uploads, scanning, notifications and purchases don't work there, and search uses simple word matching because the browser build of SQLite has no full-text search. The phone builds are unaffected.

To generate notes you also need the API server in [`../server`](../server). Run it locally on port 8787, or point `EXPO_PUBLIC_API_URL` at a deployed copy. On a physical phone, `localhost` is the phone itself, so use your computer's LAN address or a deployed URL.

## Configuration

Set these in `.env.local` (git-ignored) or in your EAS build profile.

| Variable | Default | What it does |
|---|---|---|
| `EXPO_PUBLIC_API_URL` | `http://localhost:8787` | Base URL of the API server |
| `EXPO_PUBLIC_RC_IOS_KEY` | empty | RevenueCat public iOS SDK key |
| `EXPO_PUBLIC_RC_ANDROID_KEY` | empty | RevenueCat public Android SDK key |
| `EXPO_PUBLIC_RC_ENTITLEMENT` | `premium` | Entitlement that unlocks premium features |
| `IOS_BUNDLE_ID`, `ANDROID_PACKAGE` | `com.holyapps.kept` | Store identifiers, read by `app.config.ts` |

**Sandbox purchases.** In a debug build with no RevenueCat key, the paywall shows sample prices ($7.99/week with a 3-day trial, $49.99/year, $29.99/year exit offer) and "buying" grants premium on the device. Release builds never do this. To see the paywall again, use "End sandbox premium" on the Subscription screen (debug builds only).

**RevenueCat setup the code expects.** One entitlement (`premium`). A current offering with a Weekly and an Annual package. The paywall reads trial length from the store product, so put the free trial on whichever plan you lead with. HolyNote puts its 3-day trial on the weekly plan, and the sandbox does the same. An optional second offering named `exit_offer` with a discounted Annual package is shown once, when someone closes the onboarding paywall.

**Push notifications** ("your notes are ready") need an EAS project ID. Run `eas init` once, which adds it to the app config. Without it, the app still works and checks for finished notes whenever it opens. Reminders are local notifications and need no setup.

## What works offline and what needs the server

On the phone, with no network:

- Recording, pausing, markers, background recording and recovery after a crash
- The full KJV Bible: reader, search, highlights, verse cards, memory practice and read-aloud
- Notes you already have: transcript, playback, editing, flashcards, quiz, Sermon Week, export
- Typed notes with automatic verse insertion, the prayer list, reminders and streaks
- The sample sermon note in onboarding

Through the server: turning audio or a link into notes, tidying typed notes, passage study, Ask, and the daily devotional (there's an offline fallback that uses a curated verse list).

Premium works like HolyNote's: a hard paywall at the end of onboarding with a 3-day trial. Recording, AI notes, scanning, passage study and Ask need the `premium` entitlement. Without it, people keep reading access to everything they have already made, plus the Bible.

## How it's built

| Area | Where | Notes |
|---|---|---|
| Screens | `app/` | expo-router. Tabs: Today, Notes, Record (center button), Bible, Me |
| UI kit and theme | `src/ui`, `src/theme` | Light and dark palettes, Literata for Scripture, SF Symbols or Material icons |
| User data | `src/db` | SQLite (`kept.db`) with versioned migrations and FTS5 search over notes and transcripts |
| Bible | `src/bible`, `assets/bible/kjv.db` | Read-only KJV database (31,102 verses, FTS5) bundled with the app, plus a reference parser |
| Recording | `src/services/recorder.tsx` | ADTS AAC, so a file cut off by a crash still plays. Watches for low disk, interruptions and silence |
| AI jobs | `src/services/jobs.ts`, `src/api` | Background upload, job polling, push. `src/api/contract.ts` is the API contract shared with `server/src/contract.ts` |
| Study | `src/study` | Two-button spaced repetition, day streak with a grace day, Sunday streak |
| Purchases | `src/services/purchases.ts` | RevenueCat, with the sandbox mode described above |
| Settings | `src/store/settings.ts` | zustand, persisted to `expo-sqlite/kv-store` |

Scripture accuracy rule: verse text on screen always comes from the bundled database, never from the model. The server returns references; the app checks each one against the database, drops any that don't exist and fills in the verse text itself.

Privacy: notes, recordings and highlights live on the phone. Audio is sent to the server only when someone chooses to generate notes, after a one-time consent screen. Scanned photos are read on the device and never uploaded. The server identifies devices by a random ID and keeps no accounts.

## Scripts

| Command | What it does |
|---|---|
| `npm test` | Unit tests for the reference parser, spaced repetition and streaks |
| `npm run typecheck` | TypeScript, no emit |
| `npm run build:bible` | Rebuilds `assets/bible/kjv.db` from the public-domain KJV text (`bible-kjv` package) |
| `npm run check:bible` | Checks that every curated daily verse exists in the bundled database |

## Flow coverage

Status against the 65 flows in the spec. P0 means needed for launch, P1 for parity with HolyNote, P2 is an edge case or later.

| Flow | Name | Pri | Status | Where |
|---|---|---|---|---|
| ACT-01 | Welcome & promise | P0 | Built | `app/onboarding/index.tsx`, `intro.tsx` |
| ACT-02 | Faith & habits quiz | P0 | Built | `app/onboarding/quiz.tsx` |
| ACT-03 | Setup animation & plan summary | P0 | Built | `app/onboarding/setup.tsx` |
| ACT-04 | Commitment step | P1 | Built | `app/onboarding/commit.tsx` |
| ACT-05 | Social proof & rating ask | P1 | Built | `app/onboarding/rate.tsx`, first finished deck in `FlashcardSession.tsx` |
| ACT-06 | Permission priming | P0 | Built | `app/onboarding/week.tsx`, `app/mic-permission.tsx` |
| ACT-07 | Paywall with trial timeline | P0 | Built | `src/components/Paywall.tsx` |
| ACT-08 | Paywall exit offer | P1 | Built | `src/components/Paywall.tsx` |
| ACT-09 | First-note activation | P0 | Built | `app/onboarding/first-note.tsx`, `src/data/sample.ts` |
| ACT-10 | Account & backup | P1 | Not built | No accounts yet. "Export everything" covers data portability |
| CAP-01 | New-note sheet | P0 | Built | `app/add.tsx`, Record tab button |
| CAP-02 | Live recording | P0 | Built | `app/record.tsx`. No live transcript, on purpose |
| CAP-03 | Background, lock screen & recovery | P0 | Built | `src/services/recorder.tsx`, `RecordingPill.tsx`. No Live Activity yet |
| CAP-04 | Save & details | P0 | Built | `app/record.tsx`, `app/note/[id]/details.tsx` |
| CAP-05 | Import from a link | P0 | Built | `app/import-link.tsx` |
| CAP-06 | Import audio file | P0 | Built | `app/add.tsx` |
| CAP-07 | Processing & ready notification | P0 | Built | `src/components/note/Processing.tsx`, `src/services/jobs.ts` |
| CAP-08 | Attach slide or handout photo | P1 | Not built | |
| CAP-09 | Recording consent & AI privacy notice | P0 | Built | `app/consent.tsx` |
| CAP-10 | Permission denied recovery | P0 | Built | `app/mic-permission.tsx` |
| CAP-11 | Typed notes with verse auto-insert | P1 | Built | `app/typed-note.tsx` |
| NOTE-01 | Sermon note | P0 | Built | `app/note/[id]/index.tsx`, `src/components/note/SummaryTab.tsx` |
| NOTE-02 | Transcript & synced playback | P0 | Built | `TranscriptTab.tsx`, `MiniPlayer.tsx` |
| NOTE-03 | Scripture references | P0 | Built | `VerseChip.tsx`, `app/verse.tsx` |
| NOTE-04 | Edit, highlight & reflect | P0 | Built | `MyNotesTab.tsx`, `SummaryTab.tsx` |
| NOTE-05 | Ask about this sermon | P1 | Built | `src/components/ChatPanel.tsx` in the note |
| NOTE-06 | Share & export | P0 | Built | `app/note/[id]/share.tsx`, `src/services/export.ts`. No web share link yet |
| NOTE-07 | Report or regenerate AI output | P1 | Built | `app/settings/report.tsx`, note menu |
| REV-01 | Flashcard session | P0 | Built | `src/components/FlashcardSession.tsx`, `app/note/[id]/cards.tsx` |
| REV-02 | Memory verse practice | P2 | Built | `app/memorize.tsx` |
| REV-03 | Sermon quiz | P2 | Built | `app/note/[id]/quiz.tsx` |
| REV-04 | Daily review queue | P1 | Built | `app/review.tsx` |
| REV-05 | Sermon Week plan | P1 | Built | `app/note/[id]/week.tsx` |
| DAY-01 | Today | P0 | Built | `app/(tabs)/index.tsx` |
| DAY-02 | Daily devotional session | P1 | Built | `app/devotional/index.tsx`, `src/services/devotional.ts` |
| DAY-03 | Completion & streak | P1 | Built | `app/devotional/index.tsx`, `app/progress.tsx` |
| DAY-04 | Reminders | P0 | Built | `app/settings/reminders.tsx`, `src/services/notifications.ts` |
| DAY-05 | Widgets | P1 | Not built | Needs a native widget extension |
| DAY-06 | Devotional archive | P2 | Built | `app/devotional/archive.tsx` |
| DAY-07 | Weekly recap | P2 | Partial | Midweek recap reminder and a recap day in Sermon Week; no recap screen |
| DAY-08 | Prayer list | P2 | Built | `app/prayer.tsx` |
| BIB-01 | Bible reader | P1 | Built | `app/(tabs)/bible.tsx` |
| BIB-02 | Verse actions | P1 | Built | `app/(tabs)/bible.tsx` |
| BIB-03 | Bible search | P1 | Built | `app/bible/search.tsx` |
| BIB-04 | Scan a passage | P1 | Built | `app/bible/scan.tsx`. On-device reading needs a development build |
| BIB-05 | Passage study | P1 | Built | `app/bible/study.tsx`, `app/bible/studies.tsx` |
| BIB-06 | Ask (Bible chat) | P1 | Built | `app/ask.tsx` |
| BIB-07 | Verse card creator | P1 | Built | `app/bible/card.tsx` |
| BIB-08 | My Verses & highlights | P1 | Built | `app/bible/highlights.tsx` |
| BIB-09 | Listen to the Bible | P2 | Partial | Device text-to-speech in the reader, not recorded narration |
| LIB-01 | Notes library | P0 | Built | `app/(tabs)/notes.tsx` |
| LIB-02 | Search notes & transcripts | P0 | Built | `app/search.tsx` |
| LIB-03 | Folders, series & filters | P0 | Built | `app/(tabs)/notes.tsx` |
| LIB-04 | First-run empty states | P0 | Built | Each tab |
| LIB-05 | Note actions | P0 | Built | `app/(tabs)/notes.tsx`, `app/note/[id]/index.tsx` |
| ACC-01 | Settings hub | P0 | Built | `app/(tabs)/me.tsx`, `app/settings/index.tsx` |
| ACC-02 | Subscription management | P0 | Built | `app/settings/subscription.tsx` |
| ACC-03 | Expired & locked states | P0 | Built | `src/lib/gates.ts`, paywall with a reason |
| ACC-04 | Data & privacy | P0 | Built | `app/settings/privacy.tsx` |
| ACC-05 | Help & feedback | P1 | Built | `app/settings/help.tsx` |
| ACC-06 | Cancellation survey & retention offer | P2 | Built | `app/settings/cancel.tsx` |
| ACC-07 | Bible & language preferences | P1 | Partial | KJV only until other translations are licensed |
| GRO-01 | Gift a free week | P2 | Partial | `app/settings/gift.tsx` shares an invite. The reward needs App Store offer codes |
| GRO-02 | Small-group sharing | P2 | Not built | Share already includes the discussion questions |
| GRO-03 | Church pages | P2 | Not built | |

## Before release

- Replace the placeholder icon and splash images in `assets/images` and pick the final name.
- Create the RevenueCat products and offerings described above, and add the SDK keys.
- Run `eas init` for push, then build with EAS.
- Host a privacy policy and terms page, and set `privacyUrl`, `termsUrl` and `supportEmail` in `src/config.ts`.
- Deploy the server and set `EXPO_PUBLIC_API_URL`.
- Fill in App Store privacy labels: audio is sent to our server and AI providers for processing when someone generates notes, and is not used to track anyone.
- Check KJV rights for the UK App Store. The text is public domain elsewhere, but in the UK the Crown's rights are administered by Cambridge University Press.
- Decide on YouTube and livestream import with legal advice. The server only fetches direct audio links today.
- Test background recording for a full 60-minute service on real devices, including a phone call during the recording.
