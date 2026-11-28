# HolyNote: Sermon Notes teardown

Researched 2026-11-28. HolyNote is not on Mobbin, so this teardown comes from its App Store listing and two app-intelligence directories:

- App Store: https://apps.apple.com/us/app/holynote-sermon-notes/id6806406722
- screensdesign.com (screen captions and onboarding video chapters): https://screensdesign.com/apps/holynote-sermon-notes/
- mwm.ai (downloads milestones, trust index): https://mwm.ai/apps/holynote-sermon-notes/6806406722

Anything marked *inferred* is our reading of the captions, not something a source states.

## At a glance

| | |
|---|---|
| Name / subtitle | HolyNote: Sermon Notes, "AI Bible Study & Devotions" |
| Promise | "Remember what you hear. Understand what you read. Carry it into your day." |
| Developer | Tetste (seller: Jomats FZCO) |
| Released | Sep 8, 2026 (v1.6.0). v1.7.7 shipped Nov 3, 2026 |
| Rating | 4.7 from 368 ratings (App Store). MWM shows 445 ratings |
| Price | Free download, **hard paywall after onboarding**. Premium Weekly **$9.99** (3-day free trial for eligible users), Premium Annual **$59.99** (no trial). No lifetime plan listed |
| Expiry behaviour | Saved notes stay readable after Premium ends. New recordings, imports, studies and AI results need Premium |
| Traction (third-party estimates) | 100K+ downloads: 50K in under 30 days and 100K in under 90 days (MWM). About $79K/month revenue and 70K installs (screensdesign; method not stated) |
| Platforms | iPhone and iPad on iOS 17+, Apple silicon Macs, Vision Pro |
| Languages | 12: English, Danish, Dutch, Filipino, Finnish, French, German, Italian, Norwegian Bokmål, Portuguese, Spanish, Swedish. Each language gets a free offline Bible edition |
| Privacy label (developer-declared) | Data linked to the user: purchases, coarse location, user content (audio), identifiers, usage data, **sensitive info**, diagnostics |
| Data claim in description | Notes and progress stay on the device. Audio, reviewed passage text, links or questions go to the HolyNote service only when the user runs an AI feature |

## Information architecture

Confirmed tab names are **Today** and **Bible**. A notes library has a search bar, recent notes and folders. A central record button sits in the bottom bar. The AI chat ("Ask, Reflect, Grow") and Settings are reachable from the main UI. The sources don't name the other tabs.

## Onboarding (screensdesign video chapters, in order)

1. **Welcome**: dark theme, Bible hero image with a "saved" notification card, Start button, log-in link
2. **Features overview**: capture methods (record, YouTube, upload, scan)
3. **Explainers**: sermon summaries, passage explanations, Scripture library
4. **Time with God**: how long on the spiritual journey
5. **Source of teaching**: where they hear teaching (YouTube, podcasts, …)
6. **Church background**: denomination list with "Other"
7. **Age group**
8. **Closeness to God**: four option cards
9. **Scripture understanding**: e.g. "Some parts"
10. **Handling confusion**: what they do when a passage confuses them (e.g. "Search online")
11. **Desired change**: four goal cards
12. **Current struggles**: multi-select
13. **Open reflection**: free-text field for a personal concern
14. **App goals**: multi-select
15. **Setting up**: progress list with Yes/No reflection pop-ups around 90%
16. **Commitment pop-ups**
17. **Ready**: five features with checkmarks and an "I'm ready" button
18. **Trial activation**: confirms the 3-day free trial is enabled
19. **Paywall**: weekly and yearly plans, "Try for free"
20. System purchase sheet, then "You're all set"

That is about 13 questions before the paywall. The sequence builds investment and makes the paywall feel personal.

## Main flows observed

**Today (daily devotional loop)**
- Daily verse card with a streak counter and "Start today" / "Reflect again"
- Three steps: **Verse** → swipe for **Teaching** (e.g. "Paul: Finishing the Race") → **Prayer**, finished with an "Amen" button
- Habit dashboard with streak, progress path and "Done for today". Streak calendar ("two more days to three")
- "Verse to Carry" card and an "Earlier Today" list of hourly verses
- Optional reminders for verse, teaching and prayer (v1.7.3)
- **Hourly Verse** home and lock screen widget (v1.7.1), with a help screen that explains how to add it

**Create a note** (modal from the central button)
- Record Sermon · Add from YouTube · Import audio · Study or scan Scripture
- YouTube: link modal with a disclaimer, then processing with a percentage and "Cancel processing". The system paste permission prompt appears
- Live recording: a persistent recording bar with timer, a prompt to type a verse, typed notes alongside the audio, end then save or resume. A photo of a slide or handout can be attached
- Transcription progress with a percentage and Cancel

**Sermon note**
- Editable title. A "Note sections" sheet lists AI summary, flashcards, transcript and insights
- Transcript (with timestamps "when reliable timing is available"), Scripture references, AI feature grid, AI chat input pinned to the bottom
- Insights: four numbered insight cards plus reflection questions; prayer
- Flashcards: "Tap to flip", paged "1 of 8"

**Scripture study**
- Type a reference (e.g. "Psalms 83:18") or tap "Scan Bible"
- On-device text recognition. **The user reviews and corrects the verses before any AI call**, and the photo isn't uploaded
- "Building your study…" loader, then the study: passage text, verse clarity, study tab, AI chat, reflection card with editable title and reflection, read-only AI analysis notice, Save

**Bible reader**
- Offline KJV and World English Bible (plus a free edition per language). Book list with chapter counts, chapter grid, previous and next chapter
- Reading settings: text size, line spacing, margins, theme, **dyslexia-friendly mode**
- Verse selection: copy, highlight, share, AI action. "My Verses" saved list. Search with suggestion chips

**AI chat ("Ask, Reflect, Grow")**
- Greeting, suggestion chips (explain a verse, find a verse, get faith guidance, write a prayer), chat history with delete and New Chat

**Sharing**
- Verse card editor with formats (Story, …) and themes (Minimal, Midnight), then the system share sheet

**Organisation and settings**
- Folders with pin, rename, move and delete, and "Move to a New Folder"
- Settings: premium status, Manage Subscriptions, Restore Purchases, data management, language, Bible translation (with a note on AI defaults), help/FAQ (recording, importing, scanning, subscriptions, widget), contact support, legal

## What HolyNote gets right

1. **The aha moment works any day of the week.** YouTube and file import let someone who installs on a Wednesday get a finished sermon note right away instead of waiting for Sunday.
2. **A daily loop sits on top of a weekly job.** Sermons happen once a week. The Today tab, streak, reminders and hourly-verse widget give people a reason to open the app every day, which a weekly subscription needs.
3. **A long, personal quiz before a hard paywall.** About 13 faith questions, a setup animation, a commitment step and a trial-activation screen all come before the price.
4. **Scanning is review-first.** OCR runs on the device and the user confirms the verses before AI runs, which cuts hallucinated references and AI cost.
5. **Expiry is graceful.** Content stays readable after the subscription ends, which reduces angry reviews and refund requests.
6. **It localises early**, with 12 languages and a free Bible per language.

## Gaps we can exploit

| Gap | Evidence |
|---|---|
| Users can't revisit past days' devotionals | App Store review: wants to "go back to previously read days" to share teachings |
| Daily content looks generic rather than built from *your* sermon | *Inferred*: captions show stock teachings ("Paul: Finishing the Race"), and no source links Today to recorded sermons |
| No marked moments or reliable timestamps | Timestamps only "when reliable timing is available". No tap-to-mark like Sermon Keeper or Spirit Notes |
| No export formats beyond the share sheet | Not stated anywhere. Competitor reviews complain loudly about missing export |
| No account or sync mentioned | Notes are device-bound. Competitor reviews complain about iPhone/iPad sync |
| Only public-domain translations | KJV and WEB. Competitor reviewers ask for NIV, ESV and NLT |
| Privacy story vs label | The description says local-first, but the label declares audio and sensitive info linked to the user |
| No church or group features | Not stated |
