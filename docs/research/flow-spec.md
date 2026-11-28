# Flow spec: our HolyNote competitor

_Every flow to build for a sermon-notes and Bible-study app that competes with HolyNote: what to build, in what order, how, and why._

Researched 2026-11-28. Sources: HolyNote's App Store listing and screen directories, 8 competitor App Store listings, and Mobbin pattern research across 98 iOS apps (79 searches).

Companion files: [HolyNote teardown](holynote-teardown.md) · [Competitors](competitors.md) · [Mobbin reference notes](mobbin-references/)

## Summary

- **What HolyNote is.** A sermon-notes app (record or paste a sermon, get a transcript, summary, Scripture and flashcards) wrapped in a daily devotional (Verse → Teaching → Prayer, a streak, an hourly-verse widget). It is sold through a hard paywall after a quiz of about 13 faith questions: $9.99/week with a 3-day trial, or $59.99/year. Third-party estimates: 100K downloads in under 90 days and about $79K a month.
- **The job.** "Help me remember and live out what I heard on Sunday." Capture happens weekly, but the habit has to be daily. Every flow below serves one of those two moments.
- **Table stakes.** Most of the 9 apps we compared record in the app, transcribe, summarise with key points, link Scripture and include a Bible reader. **Where reviews hurt:** recordings that silently failed, recordings lost when the phone locked, no export, no sync, lost typing.
- **How to win.** Ship the same loop with recording that never fails, then pull ahead with a **Sermon Week plan** built from the user's own sermon (no competitor has one), real export and sync, and licensed translations. Churches, with notes pre-generated for every member, are an open B2B lane.
- **65 flows in 9 areas:** 32 to launch (P0), 23 to reach parity with HolyNote (P1), 10 to pull ahead (P2).
- **About the references.** Mobbin has no faith apps. HolyNote, YouVersion, Hallow, Glorify and Bible Chat aren't indexed. Every pattern comes from apps that do the same job well: AI recorders and note-takers, study and flashcard apps, scan-to-solve apps, journaling rituals (stoic., Calm, 5 Minute Journal) and subscription onboarding (Brilliant, Headway and similar).

## The core loop: one church week

In HolyNote, sermon notes and the daily devotional look like separate features. Our version connects them: Sunday's sermon becomes the next six days of content, so the weekly job and the daily habit feed each other.

| Day | What happens | Flows |
|---|---|---|
| **Sun** | Capture: Record in church with the phone locked, or paste the livestream link. Notes, Scripture and cards arrive within minutes. | [CAP-02](#cap-02), [CAP-03](#cap-03), [CAP-05](#cap-05), [CAP-07](#cap-07), [NOTE-01](#note-01) |
| **Mon** | Key verse: The sermon's main verse and two flashcards. | [REV-05](#rev-05), [REV-01](#rev-01) |
| **Tue** | Key point: One point from the sermon and a reflection question. | [REV-05](#rev-05), [NOTE-04](#note-04) |
| **Wed** | Go deeper: A cross-reference reading or a passage study. | [BIB-05](#bib-05), [BIB-01](#bib-01) |
| **Thu** | Live it out: Check in on the sermon's application step. | [REV-05](#rev-05), [REV-04](#rev-04) |
| **Fri** | Pray it: A prayer drawn from the sermon, plus your own requests. | [DAY-02](#day-02), [DAY-08](#day-08) |
| **Sat** | Recap: Quiz, weekly recap and tomorrow's reminder. | [REV-03](#rev-03), [DAY-07](#day-07), [DAY-04](#day-04) |

## App map

Five tabs. Record sits in the centre so capture is one tap from anywhere, as in Otter. Everything else is one level down.

| Tab | What lives there | Flows |
|---|---|---|
| **Today** | Week strip and streak, today's Sermon Week step or devotional, cards due, last Sunday's note, a Record card on Sundays | DAY-01, DAY-02, REV-04, REV-05 |
| **Notes** | Library by month, search, folders and series, the **+** sheet for links, files, scans and typed notes | LIB-01 to LIB-05, CAP-01, CAP-05, CAP-06, CAP-11 |
| **Record** (centre) | One tap to record; shows the live timer while recording | CAP-02, CAP-03, CAP-04 |
| **Bible** | Reader, search, scan-to-study, Ask, My Verses, verse cards | BIB-01 to BIB-09 |
| **Me** | Streaks and progress, prayer list, reminders, subscription, privacy and data, help | DAY-03, DAY-04, DAY-08, ACC-01 to ACC-07, GRO-01 |

## Which flows move which number

| Funnel step | Number to watch | Flows |
|---|---|---|
| Install → quiz finished | Quiz completion | [ACT-01](#act-01), [ACT-02](#act-02), [ACT-03](#act-03) |
| Quiz → trial | Paywall-to-trial rate | [ACT-04](#act-04), [ACT-07](#act-07), [ACT-08](#act-08) |
| Trial → first note | First note within 24 hours | [ACT-09](#act-09), [CAP-01](#cap-01), [CAP-05](#cap-05), [CAP-07](#cap-07), [NOTE-01](#note-01) |
| Trial → paid | Trial conversion | [DAY-01](#day-01), [REV-01](#rev-01), [DAY-04](#day-04), [ACC-02](#acc-02) |
| Week 2 and beyond | Second-Sunday capture, DAU/WAU | [REV-05](#rev-05), [REV-04](#rev-04), [DAY-02](#day-02), [DAY-05](#day-05) |
| Reviews and referrals | Rating volume, shares per user | [ACT-05](#act-05), [NOTE-06](#note-06), [BIB-07](#bib-07), [GRO-01](#gro-01) |

## Build order

### Launch (P0, 32 flows)

Everything needed to charge money: onboarding and paywall, reliable capture from the microphone, a link or a file, the sermon note with trustworthy Scripture, flashcards, a lite Today tab, the library, and subscription plumbing.

[ACT-01](#act-01), [ACT-02](#act-02), [ACT-03](#act-03), [ACT-06](#act-06), [ACT-07](#act-07), [ACT-09](#act-09), [CAP-01](#cap-01), [CAP-02](#cap-02), [CAP-03](#cap-03), [CAP-04](#cap-04), [CAP-05](#cap-05), [CAP-06](#cap-06), [CAP-07](#cap-07), [CAP-09](#cap-09), [CAP-10](#cap-10), [NOTE-01](#note-01), [NOTE-02](#note-02), [NOTE-03](#note-03), [NOTE-04](#note-04), [NOTE-06](#note-06), [REV-01](#rev-01), [DAY-01](#day-01), [DAY-04](#day-04), [LIB-01](#lib-01), [LIB-02](#lib-02), [LIB-03](#lib-03), [LIB-04](#lib-04), [LIB-05](#lib-05), [ACC-01](#acc-01), [ACC-02](#acc-02), [ACC-03](#acc-03), [ACC-04](#acc-04)

**Done when:** A churchgoer can install on a Wednesday, pay, get notes from last Sunday's livestream, review them, and record next Sunday with the phone locked without losing a second.

### Parity (P1, 23 flows)

Match HolyNote: the daily devotional with streaks and widgets, the Bible reader, scan-to-study, chat, verse cards, sign-in and sync, plus our Sermon Week plan.

[ACT-04](#act-04), [ACT-05](#act-05), [ACT-08](#act-08), [ACT-10](#act-10), [CAP-08](#cap-08), [CAP-11](#cap-11), [NOTE-05](#note-05), [NOTE-07](#note-07), [REV-04](#rev-04), [REV-05](#rev-05), [DAY-02](#day-02), [DAY-03](#day-03), [DAY-05](#day-05), [BIB-01](#bib-01), [BIB-02](#bib-02), [BIB-03](#bib-03), [BIB-04](#bib-04), [BIB-05](#bib-05), [BIB-06](#bib-06), [BIB-07](#bib-07), [BIB-08](#bib-08), [ACC-05](#acc-05), [ACC-07](#acc-07)

**Done when:** Every HolyNote feature in the teardown has an equivalent, and Sermon Week plans are live.

### Edge (P2, 10 flows)

Pull ahead where competitors are thin: memory verses, quizzes, weekly recap, prayer list, audio Bible, retention offers, gifting, small groups and church pages.

[REV-02](#rev-02), [REV-03](#rev-03), [DAY-06](#day-06), [DAY-07](#day-07), [DAY-08](#day-08), [BIB-09](#bib-09), [ACC-06](#acc-06), [GRO-01](#gro-01), [GRO-02](#gro-02), [GRO-03](#gro-03)

## Flow inventory

Priority: **P0 Launch** (needed to charge money), **P1 Parity** (match HolyNote), **P2 Edge** (where we beat it). Size is a rough engineering estimate: S ≈ days, M ≈ 1–2 weeks, L ≈ 2+ weeks.

| ID | Flow | Area | Priority | Size | Number it moves |
|---|---|---|---|---|---|
| [ACT-01](#act-01) | Welcome & promise | Onboarding & paywall | P0 | S | Quiz start rate |
| [ACT-02](#act-02) | Faith & habits quiz | Onboarding & paywall | P0 | M | Quiz completion and drop-off per question |
| [ACT-03](#act-03) | Setup animation & plan summary | Onboarding & paywall | P0 | S | Reach-paywall rate |
| [ACT-04](#act-04) | Commitment step | Onboarding & paywall | P1 | S | Trial start rate vs control |
| [ACT-05](#act-05) | Social proof & rating ask | Onboarding & paywall | P1 | S | Ratings per 1,000 installs, average rating |
| [ACT-06](#act-06) | Permission priming | Onboarding & paywall | P0 | S | Opt-in rate per permission |
| [ACT-07](#act-07) | Paywall with trial timeline | Onboarding & paywall | P0 | M | Paywall → trial, trial → paid, refund rate |
| [ACT-08](#act-08) | Paywall exit offer | Onboarding & paywall | P1 | S | Exit-offer conversion, blended revenue per install |
| [ACT-09](#act-09) | First-note activation | Onboarding & paywall | P0 | M | Share of trials with a first note within 24 hours |
| [ACT-10](#act-10) | Account & backup | Onboarding & paywall | P1 | M | Sign-in rate, multi-device users |
| [CAP-01](#cap-01) | New-note sheet | Capture | P0 | S | Source mix, time from sheet to capture start |
| [CAP-02](#cap-02) | Live recording | Capture | P0 | L | Recordings finished / started |
| [CAP-03](#cap-03) | Background, lock screen & recovery | Capture | P0 | M | Recovered recordings, lock-screen interactions |
| [CAP-04](#cap-04) | Save & details | Capture | P0 | S | Share of notes with preacher or church filled |
| [CAP-05](#cap-05) | Import from a link | Capture | P0 | M | Share of first notes that come from links |
| [CAP-06](#cap-06) | Import audio file | Capture | P0 | S | Imports per active user |
| [CAP-07](#cap-07) | Processing & ready notification | Capture | P0 | M | Median time to ready, failure rate per stage |
| [CAP-08](#cap-08) | Attach slide or handout photo | Capture | P1 | S | Photos per note |
| [CAP-09](#cap-09) | Recording consent & AI privacy notice | Capture | P0 | S | none |
| [CAP-10](#cap-10) | Permission denied recovery | Capture | P0 | S | Recovery rate after denial |
| [CAP-11](#cap-11) | Typed notes with verse auto-insert | Capture | P1 | M | Typed notes per week |
| [NOTE-01](#note-01) | Sermon note | Sermon note | P0 | L | Note opens in the 6 days after a sermon |
| [NOTE-02](#note-02) | Transcript & synced playback | Sermon note | P0 | M | Transcript opens, seeks per open |
| [NOTE-03](#note-03) | Scripture references | Sermon note | P0 | M | References corrected per note (lower is better) |
| [NOTE-04](#note-04) | Edit, highlight & reflect | Sermon note | P0 | M | Notes edited, reflections written |
| [NOTE-05](#note-05) | Ask about this sermon | Sermon note | P1 | M | Questions per note |
| [NOTE-06](#note-06) | Share & export | Sermon note | P0 | M | Shares per note, installs from shared links |
| [NOTE-07](#note-07) | Report or regenerate AI output | Sermon note | P1 | S | Reports per 100 notes |
| [REV-01](#rev-01) | Flashcard session | Remember | P0 | M | Decks finished per active user per week |
| [REV-02](#rev-02) | Memory verse practice | Remember | P2 | M | Verses memorised per user |
| [REV-03](#rev-03) | Sermon quiz | Remember | P2 | S | Quiz completion |
| [REV-04](#rev-04) | Daily review queue | Remember | P1 | M | Daily review completion |
| [REV-05](#rev-05) | Sermon Week plan | Remember | P1 | M | Days completed per sermon week, second-Sunday capture rate |
| [DAY-01](#day-01) | Today | Daily habit | P0 | M | DAU/WAU, Today opens per week |
| [DAY-02](#day-02) | Daily devotional session | Daily habit | P1 | L | Sessions completed per user per week |
| [DAY-03](#day-03) | Completion & streak | Daily habit | P1 | S | 7-day and 30-day streak share |
| [DAY-04](#day-04) | Reminders | Daily habit | P0 | S | Reminder opt-in, Sunday capture rate |
| [DAY-05](#day-05) | Widgets | Daily habit | P1 | M | Users with a widget installed |
| [DAY-06](#day-06) | Devotional archive | Daily habit | P2 | S | Archive opens |
| [DAY-07](#day-07) | Weekly recap | Daily habit | P2 | M | Recap views, second-Sunday capture rate |
| [DAY-08](#day-08) | Prayer list | Daily habit | P2 | M | Requests added, prayers logged |
| [BIB-01](#bib-01) | Bible reader | Scripture | P1 | L | Chapters read per week |
| [BIB-02](#bib-02) | Verse actions | Scripture | P1 | M | Highlights per reader session |
| [BIB-03](#bib-03) | Bible search | Scripture | P1 | M | Searches per user, result tap rate |
| [BIB-04](#bib-04) | Scan a passage | Scripture | P1 | M | Scans that reach a study |
| [BIB-05](#bib-05) | Passage study | Scripture | P1 | M | Studies saved |
| [BIB-06](#bib-06) | Ask (Bible chat) | Scripture | P1 | M | Chats per active user, thumbs-down rate |
| [BIB-07](#bib-07) | Verse card creator | Scripture | P1 | M | Cards shared, installs from shares |
| [BIB-08](#bib-08) | My Verses & highlights | Scripture | P1 | S | Saved verses per user |
| [BIB-09](#bib-09) | Listen to the Bible | Scripture | P2 | M | Listening minutes |
| [LIB-01](#lib-01) | Notes library | Library | P0 | M | Library opens, notes reopened |
| [LIB-02](#lib-02) | Search notes & transcripts | Library | P0 | M | Searches that end in an open note |
| [LIB-03](#lib-03) | Folders, series & filters | Library | P0 | S | Notes filed |
| [LIB-04](#lib-04) | First-run empty states | Library | P0 | S | Empty-state CTA tap rate |
| [LIB-05](#lib-05) | Note actions | Library | P0 | S | Accidental-delete restores |
| [ACC-01](#acc-01) | Settings hub | Account & settings | P0 | S | none |
| [ACC-02](#acc-02) | Subscription management | Account & settings | P0 | S | Billing-related support tickets |
| [ACC-03](#acc-03) | Expired & locked states | Account & settings | P0 | S | Win-back conversions from gated actions |
| [ACC-04](#acc-04) | Data & privacy | Account & settings | P0 | M | none |
| [ACC-05](#acc-05) | Help & feedback | Account & settings | P1 | S | Tickets per 1,000 users |
| [ACC-06](#acc-06) | Cancellation survey & retention offer | Account & settings | P2 | M | Save rate |
| [ACC-07](#acc-07) | Bible & language preferences | Account & settings | P1 | S | Non-English share |
| [GRO-01](#gro-01) | Gift a free week | Growth & community | P2 | M | Invites sent, invited trials |
| [GRO-02](#gro-02) | Small-group sharing | Growth & community | P2 | M | Groups created, members per group |
| [GRO-03](#gro-03) | Church pages | Growth & community | P2 | L | Churches onboarded, members per church |

## Flows in detail

Each flow covers **why** it earns its place (evidence from HolyNote, competitors or Mobbin), **how** to build it screen by screen, the states that usually get forgotten, Mobbin references for the pattern, and build notes. The references are analog apps, because Mobbin has no faith apps.

### Onboarding & paywall

Turn an install into a paying user who has already seen a finished sermon note.

<a id="act-01"></a>
#### ACT-01 · Welcome & promise · P0 Launch · size S

**Why.** The first screen decides whether people start the quiz. HolyNote opens on a Bible hero with a "saved" notification card that shows the outcome, a Start button and a log-in link. The promise needs to land in one line: you will remember this Sunday's sermon.

**How.**

1. Hero that shows the outcome: a finished sermon-note card with a big idea, two key points and a verse chip. Headline "Remember every sermon". Subline "Record or paste a sermon. Get notes, Scripture and review cards in minutes."
2. Primary **Get started**, secondary **I already have an account** (sign in or restore purchases).
3. Demo screen: a sermon waveform turns into transcript, summary, verse chips and a flashcard (Wispr Flow sells speed with a live counter the same way).
4. Trust screen in Liven's three-row layout, filled with privacy facts instead of vanity stats: "Notes stay on your iPhone", "Audio goes to AI only when you ask", "Works with your translation".
5. Bridge: "A few questions to set up your sermon notebook" (Life Reset says what the answers are for).

**States and edge cases.**

- Returning user: sign in or restore, then skip the quiz.

**What the best apps do (Mobbin, iOS).** One to four screens before the first question: a returning-user path on screen one, one value or trust screen, then a bridge that says why you're about to be asked questions (Life Reset, Liven). Brilliant skips the bridge and goes straight to its first question.

- [Brilliant: one promise, then straight to the questions](https://mobbin.com/screens/046e9734-3a30-4bec-83c0-fd8a5aae1dd4?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Wispr Flow: speed shown as a live counter (structure only)](https://mobbin.com/screens/bf901c6e-7f27-4175-b3aa-00569cc67f58?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Liven: welcome, trust rows and a bridge (flow)](https://mobbin.com/flows/ba9958ef-dd21-4a03-9ba1-2e5a3f5b51e3?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Life Reset: intro that says what the answers are for](https://mobbin.com/screens/8fd948f0-9fc3-4df9-87d9-aba4d823ae44?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Fetch the RevenueCat offering here so the paywall renders instantly later.

**Watch:** Quiz start rate

<a id="act-02"></a>
#### ACT-02 · Faith & habits quiz · P0 Launch · size M

**Why.** The quiz builds investment before the price, segments users, and feeds personalisation (translation, reminder time, tone). HolyNote asks about 13 questions: time with God, where you hear teaching, church background, age, closeness to God, Scripture understanding, what you do when confused, desired change, struggles, an open reflection and goals. HolyNote has the strongest revenue in the category despite (or because of) its long quiz.

**How.**

1. One question per screen with a progress bar and back arrow. Single-select cards with a bold label and a context line advance on tap (Insight Timer). Multi-select chips say what's missing in the button (Mindvalley). Back keeps answers.
2. After key answers, a one-line reaction (Brilliant's mascot replies to each pick). Start with 5 core questions (church frequency, current note habit, goals, translation, service time) and A/B test HolyNote's ~13.
3. 8–12 questions. **How do you keep sermon notes today?** (paper, notes app, voice memos, I don't). **How often are you at church?** **Where do you hear teaching?** (in person, livestream, YouTube, podcasts). **When is your main service?** (day and time, used for the Sunday reminder). **What do you want most?** (remember sermons, understand the Bible, pray more, grow daily). **How well do you know the Bible?** **Church background** (denominations, Other, Prefer not to say). **Preferred translation.** **How much time can you give daily?** (2, 5, 10 min). Optional: **What are you carrying right now?**
4. Insert 1–2 screens that reflect an answer back ("You take notes on paper. We'll turn your recording into notes with every verse linked.").

**States and edge cases.**

- "Prefer not to say" on every sensitive question. Free text is always skippable.

**What the best apps do (Mobbin, iOS).** One question per screen, progress bar and back on top, four to six full-width icon cards. Single-select advances on tap (Insight Timer) or enables Continue. Multi-select highlights picks and the button says what's missing (Mindvalley). Brilliant asks only three questions and reacts to each answer with a short line.

- [Brilliant: time-of-day question with a reply after each pick](https://mobbin.com/screens/81e83c70-504c-45c6-a079-b37dd104fa98?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [ABY Journal: current-habit question with subtitles](https://mobbin.com/screens/9336ad32-74ed-4fd2-ac4b-8ed0e9a7ac68?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Insight Timer: question that advances on tap](https://mobbin.com/screens/07e9dfdd-a34a-4618-b8e4-e45b9f651936?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Mindvalley: multi-select chips with the count in the button](https://mobbin.com/screens/05879569-0ed7-48d1-b5ca-538a927e4c01?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Keep raw answers on the device. Send only coarse, de-identified answers to analytics: religious belief is special-category data under GDPR.
- Drive the question list from remote config so you can A/B test quiz length.

**Watch:** Quiz completion and drop-off per question

<a id="act-03"></a>
#### ACT-03 · Setup animation & plan summary · P0 Launch · size S

**Why.** A short "building your plan" sequence makes the answers feel used and previews the value. HolyNote shows a progress list with Yes/No questions near 90%, then a Ready screen listing five features with checkmarks and an "I'm ready" button.

**How.**

1. Loader, 3–5 seconds: "Setting up your sermon notebook" with checks built from the answers ("Sunday 10:30 reminder", "KJV verse links", "Summary and flashcards after each sermon"), as Mindvalley ticks off chosen goals. Use timed checks, not a fake percentage.
2. One or two Yes/No pop-ups mid-way ("Do you want to remember the verses your pastor reads?"), which double as small commitments.
3. "Your sermon plan" in Happier's row layout: when we remind you, what you get after each sermon, when you review. **Continue** opens the paywall, whose timeline starts with a checked "Plan created" (Centr, Brilliant).

**What the best apps do (Mobbin, iOS).** Loader: a title, bar or ring, and a checklist that echoes the answers (Mindvalley). Result: the answers played back with one CTA (Finch's starter plan, Happier's "Your Plan" with the reminder time). The result often becomes the checked first row of the paywall timeline (Centr, Brilliant).

- [Mindvalley: loader that ticks off your chosen goals](https://mobbin.com/screens/537c192c-f1a8-4bb5-98a1-f988c736f85b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Happier Meditation: "Your Plan" with the reminder time](https://mobbin.com/screens/4d8c0a15-a717-4aa5-8455-3aa3cbf332de?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Finch: ring loader, then a starter plan (flow)](https://mobbin.com/flows/19212698-61fe-43ca-9144-60c9e73bbcd2?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Centr: plan result as step one of the trial](https://mobbin.com/screens/81e1e56c-84e0-4829-8e66-6485b12195cb?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Client-only animation. Use the time to warm the Bible database and paywall.

**Watch:** Reach-paywall rate

<a id="act-04"></a>
#### ACT-04 · Commitment step · P1 Parity · size S

**Why.** Committing to a small, stated intention raises follow-through. HolyNote has "commitment pop-ups" before the paywall, and habit apps on Mobbin use the same move: an "I commit to" checklist with a stat, a finger signature, or a hold-to-confirm.

**How.**

1. "This week I want to:" checklist pre-filled from their quiz goals ("Remember Sunday's message", "Spend 5 minutes in the Word each day").
2. Hold-to-commit button with a haptic ramp, or a simple **Amen** button.
3. Keep the tone humble: an intention, not a vow.

**What the best apps do (Mobbin, iOS).** Habit apps close onboarding with a small pledge. Mindvalley lists "I commit to:" items with a stat underneath. Me+ and Ladder ask for a finger signature. Life Reset uses a fingerprint hold. Jomo and Ahead keep it to one big "YES, I will" or a drawn checkmark.

- [Mindvalley: "I commit to:" list with a stat](https://mobbin.com/screens/5df3334f-6460-4179-8b0a-8f8a62088778?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Me+: "Let's make a contract" with finger signature](https://mobbin.com/screens/9128f41e-cd39-4904-a1e6-7910f9d411e2?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Ladder: commit to goals and sign](https://mobbin.com/screens/02625aa5-4a53-43eb-b7eb-3eedc58bdf73?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Jomo: "Ready to commit?" with one button](https://mobbin.com/screens/55e368d0-6f66-41f8-a8d6-e2c0da5ec61e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Ahead: commit by drawing a checkmark](https://mobbin.com/screens/46463c2d-34a5-40fa-9564-bd7c5f444ac9?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Ship behind an experiment flag and compare trial-start rate with and without it.

**Watch:** Trial start rate vs control

<a id="act-05"></a>
#### ACT-05 · Social proof & rating ask · P1 Parity · size S

**Why.** Rating volume drives conversion and ranking: Bible Note leads the category with 25K ratings while most rivals have under 20. Ask when people are happy, not at random.

**How.**

1. Onboarding: one testimonial matched to the previous answer (Brilliant, Liven), using real reviews only. Then a rating pre-prompt after the plan result (ABY Journal, Liven). "Rate us" calls the system review API and "Not now" continues. Keep stars decorative and never filter by sentiment (App Review 5.6.1).
2. In the app: call the system review prompt right after a success moment. Good moments are the first note generated, the third devotional completed and the first deck finished.

**What the best apps do (Mobbin, iOS).** Proof is a one-screen interstitial between questions, often tied to the last answer (Liven, Brilliant). The rating ask is a custom screen with decorative stars, a review and a skip, placed after the user has put in effort, then handed to the system review sheet (ABY Journal, Liven).

- [ABY Journal: rating ask mid-onboarding with a skip](https://mobbin.com/screens/3143f57c-defc-43ec-9081-a8c9a656b470?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Liven: rating pre-prompt late in onboarding](https://mobbin.com/screens/c8fe3b69-9ca3-40dd-bc3d-d722a3e5b4e2?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Brilliant: testimonial between steps](https://mobbin.com/screens/e266dff4-966e-42f1-8309-11d8e3661e5d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- expo-store-review (SKStoreReviewController). Apple shows it at most 3 times a year, so spend the prompts on the best moments.

**Watch:** Ratings per 1,000 installs, average rating

<a id="act-06"></a>
#### ACT-06 · Permission priming · P0 Launch · size S

**Why.** iOS shows each permission dialog once. A denied microphone kills the core feature, so explain the benefit first and ask at the moment of use.

**How.**

1. **Notifications** in onboarding, right after the service-time question: "Get a reminder before church and a 3-minute review each day", then the system prompt.
2. **Microphone** just in time on the first Record tap: "To record sermons, allow the microphone. Audio stays on your phone until you generate notes."
3. **Camera** just in time on the first Scan.

**States and edge cases.**

- Denied: see CAP-10.

**What the best apps do (Mobbin, iOS).** Notifications are asked in onboarding right after the user states a goal, with a mock system dialog and a soft decline (Brilliant). Microphone and camera are asked at first use (Spotify, Quizlet), with copy saying when the sensor is on and where data goes. Alan offers a manual fallback next to the permission button.

- [Brilliant: notification ask with a mock dialog](https://mobbin.com/screens/e538aa16-c301-4734-a606-ea7d78278ba2?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Spotify: mic ask that says when it's on](https://mobbin.com/screens/0831a00e-8379-44a1-8992-f3e79dcd3cdb?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Quizlet: camera ask in context](https://mobbin.com/screens/072e15bd-5d4c-482b-a8f3-6396080fc6cc?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Alan: permission ask with a manual fallback](https://mobbin.com/screens/61f5f316-3f0b-4e90-aaa3-729b64df4f34?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Info.plist usage strings that match the pre-prompt copy (App Review checks this).

**Watch:** Opt-in rate per permission

<a id="act-07"></a>
#### ACT-07 · Paywall with trial timeline · P0 Launch · size M

**Why.** This is where the money comes from. HolyNote runs a hard paywall right after onboarding: $9.99/week with a 3-day trial (introduced by a "your free trial is enabled" screen), or $59.99/year with no trial. A trial timeline that says exactly when billing starts lowers the fear of being charged, and with it billing complaints.

**How.**

1. Two plan cards: **Weekly**, "3 days free, then $X/week", and **Yearly**, "$Y/year" with "Save N%" against 52 weeks. The billed amount is the largest number on each card (5 Minute Journal). Put the trial on the card, not in a toggle: Liven uses a toggle, but App Review has rejected some trial-toggle paywalls.
2. Dated timeline while Weekly is selected: checked "Plan created" → Today → Day 2 reminder → Day 3 billing on Dec 1 (Vocabulary). The CTA and the disclosure line under it follow the selected plan (Skillshare).
3. Footer: Restore, Terms, Privacy. Corner X shown immediately vs after 2–3 seconds, decided by experiment.
4. After purchase: the system "You're all set", then schedule the Day 2 trial reminder notification.

**States and edge cases.**

- Purchase cancelled or failed: stay on the paywall with a short message.
- Offline: show cached prices or a retry state, never a blank screen.
- Already subscribed: Restore, then skip.

**What the best apps do (Mobbin, iOS).** Timeline (today, reminder, charge day, often dated) above plan cards, a savings badge on the annual card, a disclosure line under the CTA, and Restore, Terms and Privacy in the footer. Default plan varies: Weekly in Liven, Yearly in Cal AI and Skillshare. Cal AI puts the trial on the yearly row only. Close is a corner X, grey "Cancel" text or only a back arrow.

- [Liven: weekly plan with a free-trial toggle](https://mobbin.com/screens/adf87bfe-afec-4489-814f-0178df8a087b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [5 Minute Journal: 3-day trial timeline with "no payment now"](https://mobbin.com/screens/0b03c06a-63c8-43dd-87ed-58fecc57f0a1?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Vocabulary: dated timeline with a trial-reminder toggle](https://mobbin.com/screens/32238af5-552f-4ac3-bede-16981f4c23d3?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Cal AI: trial on the yearly plan only](https://mobbin.com/screens/b730224e-cacd-450a-98b4-74cb2be349e7?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Skillshare: disclosure line follows the selected plan (flow)](https://mobbin.com/flows/74cad4ce-4680-4706-a02e-4f49fad5db0b?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- RevenueCat Offerings and Paywalls (editable without an app release) plus Experiments for hard vs soft paywall and weekly vs annual default.
- One entitlement, `premium`, checked everywhere through a single hook.

**Watch:** Paywall → trial, trial → paid, refund rate

<a id="act-08"></a>
#### ACT-08 · Paywall exit offer · P1 Parity · size S

**Why.** A one-time discount when someone closes the paywall recovers part of the people who would otherwise leave. It only works if it's shown once and the deadline is real.

**How.**

1. First close only: one price, the struck original and a dismiss link (Finch's "Skip this one-time offer"). No fake countdown.
2. "No thanks" returns to the paywall in the hard variant, or to the app with gated actions in the soft variant.

**What the best apps do (Mobbin, iOS).** Exit offers are one price, the struck original and a dismiss link. Finch says "Offer expires when you exit this screen" and offers "Skip this one-time offer".

- [Finch: one-time offer with a skip link](https://mobbin.com/screens/f58ab869-a56d-4d44-bba4-9c41158451b3?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Build it as an introductory price in a second RevenueCat offering. Apple allows one introductory offer per subscription group per customer. Store "exit offer seen" so it shows once.

**Watch:** Exit-offer conversion, blended revenue per install

<a id="act-09"></a>
#### ACT-09 · First-note activation · P0 Launch · size M

**Why.** The aha moment is a finished sermon note. People install on any day, but sermons happen on Sunday. HolyNote solves this with YouTube and file import. A trial converts when the person sees value inside the trial window, so the first session must end with a note.

**How.**

1. Right after purchase: "Let's make your first sermon note" with three options: **Paste last Sunday's sermon link**, **Import audio**, **Try a sample sermon** (pre-generated, instant).
2. Choosing Record on a weekday explains "We'll remind you Sunday at 10:30 to tap record" and confirms the reminder.
3. One coach screen pointing at the big Record button (Alma), then a home with one dominant action and a "Getting started 0 of 3" checklist (Liven): make a note, review its cards, set the Sunday reminder.

**States and edge cases.**

- No link to hand: offer the sample sermon.
- Link fails: show the sample and keep a retry.

**What the best apps do (Mobbin, iOS).** Confirmation is the system alert. The next screen teaches the main control (Alma) or asks one last preference (Skillshare). The first-run home leads with one dominant action and a "0 of 3" checklist (Liven). Brainly labels first AI notes "AI Draft" until saved.

- [Alma: coach screen pointing at the main button](https://mobbin.com/screens/26a6f92b-fd7b-452c-9f07-8e0a19fc7a2f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Liven: home with one big first action and a 0-of-3 routine](https://mobbin.com/screens/f619b32b-6cd8-4b5f-8acd-a7f3673a502e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Skillshare: success, personalise, loader, home (flow)](https://mobbin.com/flows/74cad4ce-4680-4706-a02e-4f49fad5db0b?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Bundle 1–2 sample sermons you have rights to, with pre-computed outputs.

**Watch:** Share of trials with a first note within 24 hours

<a id="act-10"></a>
#### ACT-10 · Account & backup · P1 Parity · size M

**Why.** HolyNote stores everything on the device. Competitor reviews complain that notes don't carry over between iPhone and iPad. Ask for sign-in only after the person has something to lose.

**How.**

1. Optional "Back up your notes" after purchase or after the first note (Liven's position, Mindvalley's "save your results" framing): Sign in with Apple first, email second, **Not now**. Offering Google login means Sign in with Apple is required too (App Review 4.8), and accounts need in-app deletion (5.1.1(v)).
2. Settings → Account: signed-in state, sync status, sign out, delete account.

**States and edge cases.**

- Signed out: everything keeps working locally.

**What the best apps do (Mobbin, iOS).** Every welcome has a log-in path. New accounts come after the questions, framed as saving your results, before the paywall (Brilliant, Skillshare) or after it (Liven). Three of four offer Sign in with Apple. Nobody showed an optional backup-account step for a local-first app.

- [Brilliant: account before the paywall, Apple first](https://mobbin.com/screens/b94a1af9-383c-448c-8765-3272131dd76e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Mindvalley: account framed as saving your results](https://mobbin.com/screens/7bf3bc49-73f5-4e90-b19f-c7d53aebf8c7?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Liven: account after the paywall (flow)](https://mobbin.com/flows/ba9958ef-dd21-4a03-9ba1-2e5a3f5b51e3?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Anonymous RevenueCat user ID at install, aliased on sign-in.
- Sync through your backend, or CloudKit if you want "no account needed" sync across Apple devices.

**Watch:** Sign-in rate, multi-device users

### Capture

Get the sermon into the app reliably: live in a pew with the phone locked, from a link, or from a file.

<a id="cap-01"></a>
#### CAP-01 · New-note sheet · P0 Launch · size S

**Why.** One entry point for every input, with recording one tap from anywhere. In a pew there are only seconds before the sermon starts. HolyNote's centre button opens a menu (Record Sermon, Add from YouTube, Import audio, Study or scan Scripture). Otter makes the centre tab a microphone and keeps imports one level down.

**How.**

1. Centre tab = **Record**. One tap starts recording with a haptic and no sound, and creates the note straight away ("Recording…" in the library).
2. A **+** in the Notes header (and in empty states) opens a sheet of icon rows: **Paste a link**, **Import audio or video**, **Scan or study a passage**, **Type notes** (P1).
3. While recording, the centre tab shows the live timer and reopens the recorder.

**States and edge cases.**

- Link on the clipboard: offer "Use copied link" at the top of the sheet.

**What the best apps do (Mobbin, iOS).** Recording is one tap from home: Otter makes the centre tab a big microphone. Every other source sits one level down, in a "+" sheet (Otter, Fabric) or an Import grid (ElevenReader: Paste a link, Upload a file, Scan text, Write text). Fabric's list (Note, Voice note, Upload, Camera, Link) is the closest match to Record / Link / File / Scan.

- [Fabric: + menu with voice note, upload, camera and link](https://mobbin.com/screens/a1786f37-6366-44fb-86f4-860e7ebd2a5e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Otter AI: home with a centre microphone tab](https://mobbin.com/screens/3059c3e5-4853-457d-8f55-ae1c435586ca?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [ElevenReader: Import tab with paste link, upload, scan and write](https://mobbin.com/screens/499ce035-77a7-4fa7-9254-e3f3db60c2d5?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Otter AI: + sheet: live meeting or import a file](https://mobbin.com/screens/591c97c2-eb0b-49d7-9f45-309c58b0baa0?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Use the system paste control where possible to avoid iOS's paste permission alert.

**Watch:** Source mix, time from sheet to capture start

<a id="cap-02"></a>
#### CAP-02 · Live recording · P0 Launch · size L

**Why.** This is the core capture. The worst competitor reviews are about recordings that silently failed. Marking moments (Sermon Keeper, SermonFlow, Spirit Notes) and typing alongside (HolyNote, Faith Notes) replace what people do with pen and paper today.

**How.**

1. The recorder is a notes page, as in Granola and Fabric: the typing area fills the screen, dark by default for a dim sanctuary. Typed lines are stamped with the current time, and typing "John 3:16" offers to insert the verse from the local Bible.
2. Bottom bar within thumb reach: timer, live level meter (proof the app can hear), **Pause/Resume**, a large **Mark** button and **Stop**.
3. **Mark** drops a chip into the notes ("12:41 · Moment") with a haptic. Quick tags: Scripture, Quote, Application, Prayer. Add a note to it later.
4. Live transcript is an optional panel that starts collapsed, which also keeps audio on the phone until the user asks for AI.
5. Under the bar: "Keeps recording with your phone locked." **Stop** asks "End recording?", because a stray tap at minute 40 loses the rest of the sermon.

**States and edge cases.**

- Near-silence for 60 seconds: banner "We can barely hear the speaker. Move closer?"
- Phone call or Siri interrupts: auto-pause, then a notification to resume.
- Low storage or battery: warn before starting.
- Over 2 hours: keep recording, warn about processing time.

**What the best apps do (Mobbin, iOS).** Every recorder shows elapsed time and a level meter or waveform, with Stop in a contrasting colour, and most have Pause. In Granola and Fabric the typed notes are the main surface and the transcript is secondary (a tab, overlay or dropdown). Only Otter puts a highlight button in the recording bar. Brink's bookmark sheet shows what a mark can hold: time, auto label, note and clip.

- [Granola: notes page while recording, "keeps transcribing with your phone locked"](https://mobbin.com/screens/e96bd18e-eec7-49cf-87c3-ff38ab46a47e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Otter AI: live transcript with pause, stop and highlight](https://mobbin.com/screens/d944a395-8fb1-4ef3-969b-b5d8fdd62eb8?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Fabric: My notes / Transcript tabs with a floating record pill](https://mobbin.com/screens/325b348f-5710-41f7-a879-dd9e18c494b3?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Notion: inline recording block, paused state](https://mobbin.com/screens/80d07c1b-b56f-4b06-a69a-8fe23be0f637?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Brink: bookmark a moment with a note (structure only)](https://mobbin.com/screens/8dce49b3-ca4b-40d2-b2ae-44bba3fee9ce?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- iOS background audio mode. AAC mono at 48–64 kbps (about 22–29 MB per hour).
- Write to disk continuously so a crash loses seconds, not the sermon.
- Store marks and typed notes as offsets from recording start.

**Watch:** Recordings finished / started

<a id="cap-03"></a>
#### CAP-03 · Background, lock screen & recovery · P0 Launch · size M

**Why.** Most people lock their phone in church. "Transcription failed when the lock screen engaged" (Faith Notes review) and "I thought it was recording and it wasn't" (Sermon Scribe review) are the category's most damaging failures. Faith Notes now advertises lock-screen pause and crash recovery.

**How.**

1. Persistent recording bar on every screen (HolyNote has one): red dot, timer, tap to return.
2. Live Activity and Dynamic Island: timer, **Pause** and **Mark** buttons (P1).
3. After a crash or force-quit, on next launch: "We recovered a 47-minute recording from Sunday 10:32" → **Save & generate**.

**States and edge cases.**

- Recording ended by the system: local notification explaining what happened and that the audio so far is safe.

**What the best apps do (Mobbin, iOS).** Live Activities show elapsed time and one main control (Stop or End). Apple Journal adds a waveform, Granola a camera button. Inside the app the recording stays visible as a floating pill (Beside) or a pinned bar (Evernote). None of the results showed interruption, crash-recovery or low-storage states, so those are ours to design.

- [Apple Journal: lock-screen Live Activity with waveform and stop](https://mobbin.com/screens/19223d1d-da28-4082-adb1-5771944b5d47?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Beside: floating recorder pill over other screens](https://mobbin.com/screens/415f59ca-e04d-4923-a1c6-e9658d5d3687?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Granola: expanded Live Activity with camera and End](https://mobbin.com/screens/68a8fed7-ea39-426f-8353-f114d87780dd?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Apple Journal: Dynamic Island while recording](https://mobbin.com/screens/71538161-0f89-4e20-a575-5276efcd7cc9?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Evernote: recording bar pinned while typing](https://mobbin.com/screens/3ea49725-0f9a-4005-81bd-523ad8e47f21?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- ActivityKit widget extension with App Intents for the buttons (iOS 17+).
- On launch, scan the recordings folder for unfinalised files.

**Watch:** Recovered recordings, lock-screen interactions

<a id="cap-04"></a>
#### CAP-04 · Save & details · P0 Launch · size S

**Why.** Preacher, church, series and date power search later (Faith Notes and Spirit Notes organise by preacher). On Mobbin, AI note apps (Notion, Fabric, Granola) never block the user with a save form: the note gets an automatic title and details are added later.

**How.**

1. No form after Stop. The note opens immediately titled "Sermon · Sun, Nov 30" with the church from the profile. Audio, typed notes and marks work offline.
2. A toast offers **Add details**: a half-height sheet with Speaker (remembered list), Church, Date, Series (pick or create) and Main passage (pre-filled once Scripture is found).
3. Notes generate automatically after the first-time consent (CAP-09), unless the user turned on "Ask before sending audio".
4. After processing, suggest a title from the content with **Accept** / **Edit**.

**States and edge cases.**

- Under 30 seconds: "Discard short recording?"

**What the best apps do (Mobbin, iOS).** AI note apps never stop the user with a save form. Notion titles a meeting with the date and time at the start and replaces it with a content-based title after processing. Fabric names the note itself. Granola lets you file the note from the recording sheet. Only simple recorders have a Save/Retry step.

- [Notion: automatic date-time title before recording](https://mobbin.com/screens/6ccdfc13-82d6-4f67-88ce-2700a0aa6a51?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Apple Notes: recording menu with rename, save to Files, share, delete](https://mobbin.com/screens/a863d460-df87-410e-8517-fe8e3e34b308?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Notion: content-based title after processing](https://mobbin.com/screens/ac829a85-6eb1-4c89-80f2-668d3ca1c1c2?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Fabric: voice note named by AI, no naming step](https://mobbin.com/screens/4020b3dd-ac0b-4fc0-939e-d6bbae3a065d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Pre-fill speaker and series from last Sunday. User edits always beat AI suggestions.

**Watch:** Share of notes with preacher or church filled

<a id="cap-05"></a>
#### CAP-05 · Import from a link · P0 Launch · size M

**Why.** Gives value on any day of the week and serves online attendees. HolyNote asks where people hear teaching (YouTube, podcasts), and HolyNote, Berea and Bible Note Taker import YouTube.

**How.**

1. Paste field with a **Paste** button and examples (YouTube video, podcast episode, church MP3).
2. Preview card: thumbnail, title, duration. Optional trim ("Sermon starts at 34:10"), since livestreams include worship and announcements.
3. **Generate notes** → processing (CAP-07).

**States and edge cases.**

- Unsupported, private or still-live link: say which, and how to fix it.
- Three-hour service: suggest trimming to the sermon.

**What the best apps do (Mobbin, iOS).** Link import is one field with a paste shortcut and a button that stays disabled until there is input. Blinkist adds a sample link you can copy to try it. Otter offers "Paste URL from clipboard". No result showed a resolved link preview or a trim step, which our long livestreams need.

- [Blinkist: paste-a-link sheet with sample link (structure only)](https://mobbin.com/screens/bbf58a53-b45d-4853-b9f8-28488d6150fb?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Otter AI: URL field with "Paste URL from clipboard"](https://mobbin.com/screens/8188ee4c-9d4d-49f9-8df8-8cdb6946fe71?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Speechify: Paste Link to Listen](https://mobbin.com/screens/702c8759-ee34-4836-a8ac-2d0aa1f92d07?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Fetch on the server. Cache by URL so a popular sermon is processed once, which also enables church pages later (GRO-03).
- Clear YouTube's terms with counsel before launch (see Risks). Podcasts via the RSS enclosure URL are safe.

**Watch:** Share of first notes that come from links

<a id="cap-06"></a>
#### CAP-06 · Import audio file · P0 Launch · size S

**Why.** Many people already record with Voice Memos, and churches publish MP3s. 5 of the 8 competitor listings we read support file import.

**How.**

1. Files picker (audio and video) → optional trim → details → **Generate notes**.
2. Share extension (P1): Voice Memos, Files or WhatsApp → Share → our app → Save sheet.

**States and edge cases.**

- Unsupported format or over the size limit: explain and suggest trimming.

**What the best apps do (Mobbin, iOS).** Files come through the system picker filtered to supported types, the filename becomes the title, and a pill across the top shows upload progress with Cancel while the user stays on the list. Otter checks the import quota before uploading.

- [Otter AI: "Uploading 1 of 1 … 47%" pill with Cancel](https://mobbin.com/screens/6bf30084-5976-41bf-aa42-b0439b3c4eaa?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Otter AI: importing a file (flow)](https://mobbin.com/flows/8ac718a2-7d63-4cfd-bc88-5aecfa4cbe1f?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Otter AI: Files picker limited to audio](https://mobbin.com/screens/866f3e24-3f65-4678-9459-bf49b46299a7?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- expo-document-picker. Share Extension target. Convert video to audio on the server with ffmpeg.

**Watch:** Imports per active user

<a id="cap-07"></a>
#### CAP-07 · Processing & ready notification · P0 Launch · size M

**Why.** A 45-minute sermon takes a while to transcribe and summarise. People need to see progress and feel safe leaving. HolyNote shows a percentage with Cancel.

**How.**

1. Checklist inside the note with named steps (Uploading with % and MB → Transcribing → Finding Scripture → Writing notes → Making flashcards), mirrored in a small toast, as Notion does.
2. Add what Notion lacks: a time estimate ("About 3 minutes for a 45-minute sermon") and "You can lock your phone. We'll notify you." Ask for notification permission here if it wasn't granted.
3. Show each output as soon as it exists (transcript first), even if a later step fails.
4. Push notification: "Your notes for 'Grace That Holds' are ready." Tapping it opens the note. The library row shows the same progress.

**States and edge cases.**

- Offline: queued, retries automatically when back online.
- Upload failed: Retry, audio kept safe.
- No speech or under 2 minutes: explain, keep the audio.
- One stage failed: show what worked, retry the rest.

**What the best apps do (Mobbin, iOS).** Notion shows named steps as a checklist inside the note (Uploading audio ✓, Transcribing…) and repeats the current step in a toast, then "Summary ready" with the generated title. Failures get one plain sentence and a retry for the step that failed. Wispr Flow retries automatically. None showed a time estimate or a ready notification, so we add both.

- [Notion: checklist of processing steps](https://mobbin.com/screens/a483c1af-bd45-4751-aa6b-d510acd34ac2?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Notion: "taking longer than expected" with Retry summary](https://mobbin.com/screens/d40064c8-ea3b-417c-b760-5180febdd867?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Notion: "Summary ready" toast naming the note](https://mobbin.com/screens/ac829a85-6eb1-4c89-80f2-668d3ca1c1c2?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Wispr Flow: automatic "Retrying transcription"](https://mobbin.com/screens/45fa45f3-336e-40a0-8ff7-b3035da0b448?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Background upload (URLSession background session). Server job queue with stage updates the app polls or streams. Idempotent job IDs.

**Watch:** Median time to ready, failure rate per stage

<a id="cap-08"></a>
#### CAP-08 · Attach slide or handout photo · P1 Parity · size S

**Why.** Pastors put outlines and verses on screens. HolyNote lets you attach a slide or handout photo, and Sermon Keeper's "Scan the Slide" captures the text.

**How.**

1. Camera button inside the recorder: snap the screen, and the photo is pinned at that timestamp.
2. On-device OCR pulls the text. Detected verses become references in the note.

**Build notes.**

- Apple Vision text recognition on device. Images stay local.

**Watch:** Photos per note

<a id="cap-09"></a>
#### CAP-09 · Recording consent & AI privacy notice · P0 Launch · size S

**Why.** Trust and compliance. HolyNote tells users to record only with permission and that audio goes to AI only when they choose. Some churches have recording policies.

**How.**

1. First Record tap: one-time sheet with three lines. "Record with permission." "Audio stays on your phone." "When you tap Generate, audio is sent securely to be transcribed, then deleted from our servers."
2. Settings → Privacy repeats this in full.

**What the best apps do (Mobbin, iOS).** Consent is usually a small line by the start button (Notion) or a setting (Beside). Full sheets appear only when other people are recorded, and they say who hears it and how long it is kept (X). Evernote's per-file Transcribe button matches HolyNote's "AI only when you ask". No note app explained audio going to AI, so this copy is ours to write.

- [X: recording notice with retention (structure only)](https://mobbin.com/screens/a9b09fb6-0e68-4301-9b2e-3d02a6300ae8?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Evernote: Transcribe button on each audio attachment](https://mobbin.com/screens/0eddd04a-e96d-4c4e-89ac-b311dd621919?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Beside: Recording Consent setting with the exact message](https://mobbin.com/screens/097d8daa-3c84-45f0-a49c-b85076539aaa?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Make the retention policy real (delete raw audio after processing) and keep the App Store privacy label accurate.

<a id="cap-10"></a>
#### CAP-10 · Permission denied recovery · P0 Launch · size S

**Why.** Without the microphone the core feature is dead, and iOS won't ask twice.

**How.**

1. Blocked state: "Microphone access is off", the two steps to turn it on, an **Open Settings** button, and alternatives (Paste a link, Import audio).

**What the best apps do (Mobbin, iOS).** The denied state is usually one sentence and one Settings button (Copilot). Better ones show each permission's status (Truecaller) or offer another way forward (Sonos). Superlist confirms "Microphone enabled" when the user comes back.

- [Microsoft Copilot: microphone denied, one button (structure only)](https://mobbin.com/screens/f7eb3829-05da-4a2a-a987-e71c6c0d22fa?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Truecaller: permission checklist with status (structure only)](https://mobbin.com/screens/dbeae924-9c68-493c-8d1d-aa8a7594c14a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Sonos: What if I don't allow microphone access?](https://mobbin.com/screens/dd171753-8f72-4edf-bf9b-eb90e13fead7?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Superlist: "Microphone enabled" confirmation](https://mobbin.com/screens/009aa75c-009f-47ef-9442-3101fbc9e152?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Linking.openSettings(). Re-check permission when the app returns to the foreground.

**Watch:** Recovery rate after denial

<a id="cap-11"></a>
#### CAP-11 · Typed notes with verse auto-insert · P1 Parity · size M

**Why.** Some churches don't allow recording, and some people prefer to write. Spirit Notes' most-praised feature is typing "John 3:16" and getting the verse inserted. Faith Notes does the same with "/John 3:16".

**How.**

1. Simple editor with headings and bullets. Typing a reference shows an inline chip: "Insert John 3:16 (KJV)?"
2. Optional **Tidy my notes** turns rough notes into the same sections a recorded sermon gets.

**Build notes.**

- Reference parser for book names, abbreviations and ranges, run on each keystroke against the local Bible database.

**Watch:** Typed notes per week

### Sermon note

The product itself: an accurate, editable note with Scripture you can trust.

<a id="note-01"></a>
#### NOTE-01 · Sermon note · P0 Launch · size L

**Why.** This is the product. Competitors converge on main message, key points, Scripture used, application and reflection questions. HolyNote adds insights, a prayer and flashcards.

**How.**

1. Header: title and one metadata row (date, duration, preacher, church), as in Otter. Share in the header.
2. Tabs, as in Otter and Fabric: **Summary** (default) · **Transcript** · **My notes** (typed notes and marks) · **Ask**. A mini player stays docked on every tab, so any point can be replayed from the summary.
3. Summary, in this order: Big idea (1–2 sentences) → Key points (3–5, each with a timestamp that plays that moment) → Scripture chips with "See all 6" (NOTE-03) → Live it out (2–3 steps) → Reflect (3 questions, answered in place) → Prayer → a **Review 8 cards** row.
4. An "Ask about this sermon…" field at the bottom of Summary (Otter).

**States and edge cases.**

- Partly ready (notes done, cards pending): show what's done with a small spinner on the rest.
- A section failed: inline Retry.
- User edited a section: keep the edit when regenerating others.

**What the best apps do (Mobbin, iOS).** Otter, Fabric and Coursera put summary and transcript in sibling tabs, with bullets first and action items after. Beside and Attio use one scroll of headings instead. Otter docks the player on Transcript and an "Ask Otter…" field on Summary, and Beside ends its summary with a mini player card.

- [Otter AI: detail with Summary / Transcript / AI Chat tabs and docked player](https://mobbin.com/screens/eb81aa40-a47d-4aff-ba64-0941dd7897f1?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Beside: one-scroll summary with share row and mini player](https://mobbin.com/screens/9505530d-a164-4173-95ef-97d40634deed?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Otter AI: Summary tab with action items and an Ask field](https://mobbin.com/screens/c400fc3b-410a-4d60-9506-3c95b91129ce?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Fabric: My notes / Transcript / Summary tabs](https://mobbin.com/screens/2b97cdc6-e03e-4811-94a7-1d5c8bf648da?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- The LLM returns strict JSON (sections plus references only). Verse text comes from the local Bible, never from the model.
- Track "generated" vs "edited" per section.

**Watch:** Note opens in the 6 days after a sermon

<a id="note-02"></a>
#### NOTE-02 · Transcript & synced playback · P0 Launch · size M

**Why.** People want to check exactly what was said. SermonFlow and Spirit Notes sell tap-to-jump transcripts. HolyNote shows timestamps only "when reliable timing is available", which leaves room to do better.

**How.**

1. Paragraphs with timestamps in a left column (YouTube). The whole paragraph is the tap target to play from there.
2. While playing, tint the sentence being spoken and scroll with it (Otter, ElevenReader). A floating "back to now" arrow returns after the user scrolls away.
3. Player: play/pause, 15-second skips, a rate button (1×, 1.25×, 1.5×, 2×), sleep timer (Brink).
4. Search with "1 of 9" and arrows in a bottom bar (Apple Podcasts, P1). Marks and typed notes appear inline at their time.
5. Select text: Highlight, Copy, Make flashcard, Ask.

**States and edge cases.**

- No reliable timing: show the plain transcript and hide seek controls.

**What the best apps do (Mobbin, iOS).** The current line is marked by colour while the text stays put: a shaded phrase (Otter, ElevenReader), dimmed surroundings (Brink) or a grey row (YouTube). Timestamps sit in a left column (YouTube) or beside the speaker (Otter). Speed is a text button showing the rate. Apple Podcasts searches with "1 of 9" and arrows.

- [Otter AI: transcript with the spoken phrase highlighted](https://mobbin.com/screens/0bfcde88-51e6-414c-b7df-a4c49bd8e953?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Apple Podcasts: transcript search, "1 of 9" with arrows](https://mobbin.com/screens/9a3bcdb4-3777-4e38-866c-5243f84eaa7d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [ElevenReader: read-along with the current sentence boxed](https://mobbin.com/screens/a056a95b-9dba-46c1-bc17-35e379cdcb50?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [YouTube: transcript sheet with a timestamp column](https://mobbin.com/screens/e24a7719-000b-44d2-a50c-3af1d0d99593?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Brink: podcast transcript with sleep timer](https://mobbin.com/screens/dc4bf431-8eb4-45c6-aa53-fe16e0a95733?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Use a transcription model that returns segment timestamps. Virtualised list for hour-long transcripts.

**Watch:** Transcript opens, seeks per open

<a id="note-03"></a>
#### NOTE-03 · Scripture references · P0 Launch · size M

**Why.** The verses are what people most want to keep, and AI can invent or misquote references. This flow is both a feature and an accuracy safeguard.

**How.**

1. Scripture list (from "See all" in Summary): references in sermon order, each with its first line and the time the preacher cited it.
2. Tap one: verse sheet with full text, translation switch, **Open in Bible**, **Make flashcard**, **Highlight**.
3. **Fix** opens a book, chapter and verse picker to correct a wrong reference. **Add verse** covers ones the AI missed.

**States and edge cases.**

- Reference not found in the chosen translation (versification differences): fall back to KJV and say so.

**Build notes.**

- Detect references with a deterministic parser over the transcript ("John chapter three verse sixteen", "John 3:16") plus the LLM, then validate every one against canonical chapter and verse counts.

**Watch:** References corrected per note (lower is better)

<a id="note-04"></a>
#### NOTE-04 · Edit, highlight & reflect · P0 Launch · size M

**Why.** People trust notes they can correct and make their own. Losing typed text is a top complaint (Spirit Notes reviews).

**How.**

1. "…" on each summary section: **Edit** (a plain sheet with Cancel and Save, like Rodeo), **Regenerate**, **Copy**. Regenerate previews the new text with Cancel and Apply (P1). A quiet "Saved" confirms autosave.
2. Selection menu on Summary and Transcript: Highlight, Add note (a sheet quoting the passage, as Matter does), Copy, Share, **Make flashcard**, so the user's own marks feed the deck.
3. Reflection questions are answered in place under each question (How We Feel), and a **My reflection** section closes every note.

**What the best apps do (Mobbin, iOS).** Annotation starts in the selection menu with Highlight as a named item (Fable, Matter). Matter's note sheet quotes the passage above the field. AI rewrite controls sit on the AI block (ClickUp's Regenerate, Deepstash's Rephrase and Enhance with Apply), and Brainly tags AI text "AI Draft" until saved. No app regenerated one section of a long note, so that's ours.

- [Fable: highlight with colour, share, delete and comment](https://mobbin.com/screens/6487b41a-21c0-4eb0-aa99-19f8fa11bc93?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Matter: note sheet quoting the passage](https://mobbin.com/screens/9f101faf-c885-45fd-86cf-fb072e89d36c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [ClickUp: AI answer with Regenerate](https://mobbin.com/screens/5ff80253-48a3-4c00-bbcf-8673b6010408?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Rodeo: edit summary sheet](https://mobbin.com/screens/1d880af0-8f1e-4b42-b815-4a4a415a524c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [How We Feel: answer kept under its reflection question](https://mobbin.com/screens/4f9428d2-baba-4e4e-8c72-a5807083f471?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Local-first SQLite with debounced autosave on every change, plus per-section undo history.

**Watch:** Notes edited, reflections written

<a id="note-05"></a>
#### NOTE-05 · Ask about this sermon · P1 Parity · size M

**Why.** Half the competitors have AI chat (SermonFlow ships 30+ prompts), and HolyNote pins a chat input to the bottom of each note. Scoping the chat to one sermon keeps answers grounded in what was preached.

**How.**

1. **Ask** tab, plus the "Ask about this sermon…" field on Summary (Otter).
2. Empty state: the sermon card and 3–4 questions generated from this sermon (Mindvalley's lesson chat): "What did the pastor say about forgiveness?", "How do I apply this at work?", "Write a prayer from this sermon".
3. A removable **This sermon** scope chip (Brainly's file chip). Removing it widens to all sermons and general Bible questions.
4. Select transcript text → Ask, and it lands as a quote chip in the composer (Perplexity). Answers cite timestamps and verses as tappable chips, which no reference app does yet.

**States and edge cases.**

- Question unrelated to the sermon: answer briefly and offer the general Ask (BIB-06).

**What the best apps do (Mobbin, iOS).** The entry is a tab beside Summary and Transcript (Otter) or a field on the summary (Otter, Fabric). Scope shows as a chip (Brainly's file chip) or a content card (Mindvalley's lesson). Suggestions appear before the first message (Otter) and after answers (Mindvalley, Perplexity). None cite tappable timestamps.

- [Mindvalley: chat about one lesson with suggested questions](https://mobbin.com/screens/04f358bd-347f-400a-8b9b-3a4484471e1f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Otter AI: AI Chat sheet over a meeting](https://mobbin.com/screens/d49ef3f7-5d6c-4aca-93ad-762c25e81b01?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Brainly: chat scoped to a file chip](https://mobbin.com/screens/c4d4cddc-7a2f-4a46-8085-04db0c25eef4?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Perplexity: quoted text as a chip in the composer](https://mobbin.com/screens/181b0438-4252-4c71-a36c-acb69bcda63d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Put the transcript in context (or retrieve chunks for very long ones). Store chats per note.

**Watch:** Questions per note

<a id="note-06"></a>
#### NOTE-06 · Share & export · P0 Launch · size M

**Why.** "You can't export anything other than the audio" is a real review complaint. Sermon Keeper exports PDF, text and email, SermonFlow PDF, and Spirit Notes a share link. Every shared note is also an ad for the app.

**How.**

1. One sheet with tabs **Send · Link · Export** (Craft).
2. Send: round buttons for Copy summary, Copy transcript, Share as image (Beside).
3. Export: PDF and Markdown with section toggles (Summary, Scripture, Reflection questions, Transcript, My notes), then the iOS share sheet with the file name and size.
4. Link (P1): preview and **Create link**, then Copy link and **Stop sharing**. Share as image (P1): pick a quote or verse, a template and a link toggle, then Save image (MD Vinyl).

**What the best apps do (Mobbin, iOS).** A custom step first, then the iOS share sheet. Craft groups Share, Publish, Export As and Transfer as tabs. Beside puts Copy Link and Copy Text right on the note. Share-as-image is its own composer with templates and an "Include link" toggle (MD Vinyl). Nobody showed Markdown export or revoking a link.

- [Craft: share sheet with Share / Publish / Export tabs](https://mobbin.com/screens/5fd074ba-6106-4dd9-95c4-2a1ea74a99f0?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [MD Vinyl: share as image with templates and link toggle](https://mobbin.com/screens/fc1aeece-939e-4f66-ab4f-181da5d1a3bb?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Unfold: export this page or all pages as PDF](https://mobbin.com/screens/d1c0043f-18aa-452b-9b0e-a627216a8bb8?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- PDF on device (expo-print). Share links are server-rendered pages with an app download button.

**Watch:** Shares per note, installs from shared links

<a id="note-07"></a>
#### NOTE-07 · Report or regenerate AI output · P1 Parity · size S

**Why.** AI gets things wrong, and theology is sensitive. A visible way to flag errors builds trust and gives you quality data.

**How.**

1. "…" on any AI section: **Regenerate** or **Report a problem** (wrong verse, misrepresents the sermon, theological concern, other).

**What the best apps do (Mobbin, iOS).** AI answers end with a rating control ("Are these results useful?" in Google, "Was this answer helpful? No / Partially / Yes" in Klook). Brainly labels AI text "AI Draft" until a person saves it.

- [Klook: "Was this answer helpful?" with three options](https://mobbin.com/screens/ea8f4e8d-c133-4722-88ea-071f7d1ba921?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Brainly: "AI Draft" tag until saved](https://mobbin.com/screens/f0bc1726-1c0b-4cd1-a94d-c6f58fcda3e7?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Log reports with the prompt and model version so you can fix patterns.

**Watch:** Reports per 100 notes

### Remember

Turn one sermon into something people still remember on Thursday.

<a id="rev-01"></a>
#### REV-01 · Flashcard session · P0 Launch · size M

**Why.** Remembering the sermon is HolyNote's promise. Bible Note, the category leader, gets "excellent flash cards" named in reviews and splits cards into Scripture Memory, Devotional Insight and Practical Application.

**How.**

1. Deck page per sermon (Quizlet): card carousel, count, modes (Flashcards, Quiz, Memorise verse) and three buckets: Not studied, Still learning, Mastered.
2. Session: close, "3 / 8" and a thin progress line. "Tap the card to flip", then swipe right for **Got it** and left for **Review again**, with undo. A speaker button plays the sermon clip the card came from.
3. End screen: "Got it 6 · Needs review 2", **Review again**, the missed cards as a list, and the streak tick (CapWords, Vocabulary).
4. Three card types: Scripture (reference → verse), Key point (question → answer), Application (situation → what you'll do).

**States and edge cases.**

- Generating: "Making your cards…".
- Sermon too short for good cards: generate fewer, never filler. An empty deck offers "Create from my highlights".

**What the best apps do (Mobbin, iOS).** Quizlet is the model: a set page with modes and Not studied / Still learning / Mastered buckets, then a session with "n / total", a thin progress line, "Tap the card to flip", swipe left or right with coloured counters and undo, and "Way to go!" with two next steps. CapWords ends with "Got it" vs "Needs review" and the streak.

- [Quizlet: swiping a card to Know](https://mobbin.com/screens/5dacac8f-b958-417c-bae8-e70c4ac3273f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Quizlet: end of session with next steps](https://mobbin.com/screens/20636ebc-0eec-4627-9917-7a9c1dd91f74?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Quizlet: completing a flashcard set (flow)](https://mobbin.com/flows/6e6d62b6-eadd-492e-86bc-8e893d074802?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Quizlet: set page with study modes](https://mobbin.com/screens/98362fa0-3d46-424b-88c8-6805491d7f50?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [CapWords: review summary with streak](https://mobbin.com/screens/43ae2042-624d-4cd4-805b-13c78b3138af?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- 6–10 cards per sermon from the LLM as JSON. Store review state per card for REV-04.

**Watch:** Decks finished per active user per week

<a id="rev-02"></a>
#### REV-02 · Memory verse practice · P2 Edge · size M

**Why.** Memorising the week's key verse is an established church habit. Fill-in-the-blank and word-bank exercises make it active instead of passive.

**How.**

1. Pick the sermon's key verse (or any verse) and read it once.
2. Rounds that blank more words each time from a tile bank (Ahead, Duolingo), with attempts and a hint (Babbel), ending with first letters only.
3. Matching round: references to verse text (Nibble). Completion adds the verse to "Verses I know".

**What the best apps do (Mobbin, iOS).** Blanks fill from word tiles under the sentence, with the button disabled until done (Ahead, Duolingo). Babbel adds attempts and a hint, and Nibble has a matching exercise. No app does progressive memorisation, so the rounds are ours to design.

- [Ahead: fill in the blank from a word bank](https://mobbin.com/screens/12f765b4-92c9-468d-b628-a36845862ace?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Duolingo: form the sentence from tiles](https://mobbin.com/screens/06acbeb1-0adc-4a46-8c88-faa24d106899?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Babbel: attempts and a hint](https://mobbin.com/screens/22c0a95b-e826-4a3f-b82c-ab18906f8c5b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Nibble: matching exercise](https://mobbin.com/screens/14bf49fd-28c1-4f00-8092-351c5a2a6be9?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Exercises are generated locally from verse text, so no AI is needed.

**Watch:** Verses memorised per user

<a id="rev-03"></a>
#### REV-03 · Sermon quiz · P2 Edge · size S

**Why.** Berea has a quiz mode. Multiple choice is a lighter check than flashcards and suits small groups.

**How.**

1. "Your quiz is being prepared" state (Copilot), then five multiple-choice questions on the main points and passages.
2. Feedback in place: the right answer turns green, and a sheet shows the transcript line where the pastor said it, in the slot Vocabulary uses for "Used in a sentence". **I don't know** sends the item to review (Nibble).
3. Score ring at the end, and missed items go to the review queue.

**What the best apps do (Mobbin, iOS).** Answer, check, then feedback in place with the next button (Vocabulary, Preply). Vocabulary adds a usage line, which is where the sermon quote goes. Copilot shows a "quiz being prepared" state, Nibble offers "I don't know", and Vocabulary ends with a score ring.

- [Vocabulary: multiple-choice feedback with a usage line](https://mobbin.com/screens/816622f3-68c5-4ce2-9a55-cf3820b4e07a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Microsoft Copilot: quiz being prepared](https://mobbin.com/screens/17855fa2-3bd1-4a62-8506-b290910f6f14?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Vocabulary: score ring at the end](https://mobbin.com/screens/ccbbbc71-0862-4b97-9d9c-551f3daf3723?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Generated with the note, stored with correct answer and explanation.

**Watch:** Quiz completion

<a id="rev-04"></a>
#### REV-04 · Daily review queue · P1 Parity · size M

**Why.** Spaced repetition is what makes flashcards stick over weeks. A Readwise-style daily review keeps older sermons alive and gives a reason to open the app every day.

**How.**

1. Today card: "6 cards due today" with **Start review** and **Later** (Headway, CapWords), mixing this week's and older sermons.
2. The session mixes due cards, one saved quote with Share and Reflect, and one reflection question. Each card shows the sermon sentence it came from (Headway).
3. Finish with the streak and a calendar (CapWords). Optional notification "6 cards due, about 2 minutes" at the user's chosen time.

**States and edge cases.**

- Nothing due: "All caught up" with the next review date (Cleo).

**What the best apps do (Mobbin, iOS).** Review starts from a count: "Repeat 2 cards" (Headway), Duolingo's "Mistakes 3". CapWords pairs Start with "Review later". Headway shows a saved word inside its source sentence. Cleo locks the next review with a date. Reminders pair a time wheel with days (Babbel). Readwise's daily review didn't come up.

- [Headway: Repetition tab, "Repeat 2 cards"](https://mobbin.com/screens/be1d02b1-0cae-4045-bb28-2fb90803e138?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Babbel: review reminder days and time](https://mobbin.com/screens/f03166f4-4681-41c7-92cc-ed753b0a0b39?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Duolingo: today's review with Mistakes count](https://mobbin.com/screens/7bb8916e-d373-43c3-9614-70afaf9abfed?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [CapWords: Start review / Review later](https://mobbin.com/screens/82632e2b-07b1-46ea-9e5c-59f917f9fb5b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- SM-2 or FSRS scheduling (open-source implementations exist). Store ease, interval and due date per card.

**Watch:** Daily review completion

<a id="rev-05"></a>
#### REV-05 · Sermon Week plan · P1 Parity · size M

**Why.** This is our main differentiator. HolyNote's daily teachings look generic, and no competitor turns your own Sunday sermon into a six-day plan. It joins the weekly job (capture) to the daily habit (study).

**How.**

1. After processing: **Make this my week** → six short days. Mon: key verse and 2 cards. Tue: one key point and a reflection question. Wed: a cross-reference reading. Thu: application check-in ("Did you…?"). Fri: prayer from the sermon. Sat: recap quiz.
2. Today shows the day's step, and completing it counts toward the streak.
3. Saturday ends with "Ready for tomorrow?" and the Sunday reminder.

**States and edge cases.**

- Missed days: roll forward, never pile up.

**Build notes.**

- Generate the plan JSON together with the note. Schedule one local notification per day.

**Watch:** Days completed per sermon week, second-Sunday capture rate

### Daily habit

Sermons happen weekly. These flows give people a reason to open the app every day.

<a id="day-01"></a>
#### DAY-01 · Today · P0 Launch · size M

**Why.** HolyNote makes Today its first tab: a daily verse card, streak, and Verse → Teaching → Prayer. A sermon-only app is used once a week, and a weekly subscription can't live on that.

**How.**

1. Header: greeting, streak count, week strip (S M T W T F S with checks).
2. Main card: today's Sermon Week step (REV-05) or today's devotional (DAY-02).
3. "Cards due" card (REV-04), a "Last Sunday" card linking to the latest note, and on Sundays a **Record today's sermon** card.

**States and edge cases.**

- Brand-new user with no sermon: daily verse plus a **Make your first note** card.

**What the best apps do (Mobbin, iOS).** Ritual apps open on a "today" screen: greeting, streak, a week strip with checkmarks, and one or two session cards (stoic.'s Morning Preparation and Evening Reflection, 5 Minute Journal's morning and evening reflection). 5 Minute Journal adds a weekly recap card that unlocks on Sunday, and a quote card on Home.

- [stoic.: today with week strip, streak and two session cards](https://mobbin.com/screens/cbc978a1-1dd3-42c3-9851-75b6d82daac9?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [5 Minute Journal: home with completed reflections and weekly recap](https://mobbin.com/flows/6c40b07e-1b7e-4388-892c-408ac9b8d8f8?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [5 Minute Journal: quote card at the top of Home](https://mobbin.com/screens/29dc0db6-6912-467b-b096-6495f2738774?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Launch a lite version (verse, cards due, last sermon) and add the full devotional in P1.

**Watch:** DAU/WAU, Today opens per week

<a id="day-02"></a>
#### DAY-02 · Daily devotional session · P1 Parity · size L

**Why.** HolyNote's habit engine is Verse → Teaching → Prayer, finished with "Amen". Calm, stoic. and 5 Minute Journal on Mobbin use the same short, stepped ritual with morning and evening cards.

**How.**

1. Step 1, Verse: verse card with a share button, then swipe.
2. Step 2, Teaching: 150–250 words tied to the verse, or to the user's own sermon. Then **Next: Prayer**.
3. Step 3, Prayer: a short prayer and an **Amen** button that completes the day.
4. Optional reflection prompt with a text field, saved to the journal.

**States and edge cases.**

- Offline: a week of content is prefetched.

**What the best apps do (Mobbin, iOS).** Short, stepped rituals: Calm's Daily Reflection is a full-screen prompt, a reflection field, a "completed your 1st reflection" screen and a share card. stoic.'s evening reflection runs feelings chips → a short summary → a question → "Evening complete" back on Home. Insight Timer shows a scripture verse with a short reflection under it, close to HolyNote's Teaching step. 5 Minute Journal and stoic. accept spoken answers with a live transcript.

- [Calm: completing a daily reflection (flow)](https://mobbin.com/flows/97019a9c-3f5c-4742-a5ed-e1a961026144?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [stoic.: daily journal prompt from a 7-day theme (flow)](https://mobbin.com/flows/8165f421-cd01-40f3-ae23-e1ad1398ba43?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [stoic.: completing an evening reflection (flow)](https://mobbin.com/flows/caaebbe1-a298-4bfc-bf6e-58ce8f261e37?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Insight Timer: Bible verse with a short reflection](https://mobbin.com/screens/2e82e0a6-c12a-41fe-9e35-18cb09042e4d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [5 Minute Journal: prompt answered by voice with transcript](https://mobbin.com/screens/f428c771-bcb0-494a-bab6-7448fda2232b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Decide the content source (see Risks): AI with editorial review, licensed devotionals, or public-domain classics such as Spurgeon's *Morning and Evening*, which Berea already uses.

**Watch:** Sessions completed per user per week

<a id="day-03"></a>
#### DAY-03 · Completion & streak · P1 Parity · size S

**Why.** Completion moments reinforce the habit. HolyNote shows a streak with a month calendar and "two more days to three". Its streak counts only days actually completed.

**How.**

1. Two streaks side by side, as Open shows: a **day streak** for the daily session and a **Sunday streak** (weeks with a captured or imported sermon plus at least one review).
2. After Amen: a short celebration with a haptic, the streak count, the week strip filling in and "Next milestone in 2 days", with Continue and Share (Insight Timer).
3. Progress screen: month calendar, a 12-week dot grid, totals (sermons, minutes, cards reviewed, longest streak) and milestone badges (first sermon; 4, 12, 26 and 52 weeks).
4. Grace day (P2): one missed day per week doesn't reset a long streak (Numo's "pause & preserve").

**What the best apps do (Mobbin, iOS).** A streak number over a 7-day strip, totals, badges with locked ones greyed out, and a full-screen celebration after the action that counts, with one button and Share. Weekly streaks are common (Open, Beli, Happier). Numo's "pause & preserve" and Headspace's softer schedule copy ease the pressure.

- [Open: day streak and week streak side by side](https://mobbin.com/screens/520499f8-5d63-41c7-9b66-787efd6a06ce?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Insight Timer: streak after a session, "Next milestone in 6 days"](https://mobbin.com/screens/3a74a615-658c-463c-b117-afac5989f66e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Beli: weekly streak and celebration (flow)](https://mobbin.com/flows/05cb4c71-c57c-49c3-94b2-cbb1f1f75345?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Happier Meditation: milestone badges, daily and weekly (flow)](https://mobbin.com/flows/c4c1796c-c441-4621-928c-da8588350c37?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Numo: skip a day without losing the streak (flow)](https://mobbin.com/flows/4f17a940-d4f7-4961-a8a2-91c03a9ff309?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Compute streaks from completion records in the user's time zone. Never trust the device clock alone for milestones you reward.

**Watch:** 7-day and 30-day streak share

<a id="day-04"></a>
#### DAY-04 · Reminders · P0 Launch · size S

**Why.** The Sunday reminder drives the weekly capture. Faith Notes added Sunday reminders, Sermon Keeper reminds an hour before service and sends a midweek recap, and HolyNote added daily reminders in v1.7.3.

**How.**

1. Onboarding step "Set your week": service time on a wheel, review days as weekday circles, and two mock notifications ("Ready to capture today's sermon?", "8 cards from 'Faith Over Fear'") above **Allow and save**, which triggers the iOS prompt.
2. Settings → Reminders: a list of cards with toggles for Sunday service (day, time, minutes before), daily devotional, cards due and midweek recap.
3. Each card previews its notification copy.

**States and edge cases.**

- Notifications off at the system level: show a banner with **Turn on**.

**What the best apps do (Mobbin, iOS).** One sheet: toggle, time (wheel or chips), days (circles or a repeat list that includes "Every Sunday"), Save. Before the iOS prompt, apps show a mock notification (Vocabulary, Lovi). Reminders are edited later from a list of cards with toggles (TIDE).

- [Breathwrk: reminder with time and weekday circles (flow)](https://mobbin.com/flows/903ff948-629b-4655-840e-82434a3389e9?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Vocabulary: sample notification above the schedule](https://mobbin.com/screens/e992e0e3-bea7-4f37-b9bc-5dd096236d7d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [TIDE: reminder cards to edit later (flow)](https://mobbin.com/flows/87d59643-1820-490d-b9f8-2c5b04b6f526?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Whering: repeat list with "Every Sunday" (flow)](https://mobbin.com/flows/29ca2a57-ce87-4ca5-b374-01a76f477c7e?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Lovi: lock-screen preview before the permission prompt](https://mobbin.com/screens/0a3b1dd9-7406-4ab4-b067-2a177ac4a6f7?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Local notifications through expo-notifications, rescheduled whenever settings change.

**Watch:** Reminder opt-in, Sunday capture rate

<a id="day-05"></a>
#### DAY-05 · Widgets · P1 Parity · size M

**Why.** HolyNote's Hourly Verse widget keeps it on the home and lock screen all day. A widget is a daily touch point that costs the user nothing.

**How.**

1. Widgets: Verse (small, medium, lock screen), Streak and today's step, Cards due, and a one-tap **Record** widget or Control Center control.
2. In-app "Add the widget" guide with three steps (HolyNote keeps one in Help).

**What the best apps do (Mobbin, iOS).** Widget help is one screen: a mockup of the real widget, 2–5 numbered steps and one button (Ladder, Vocabulary). Moonlitt splits Home Screen and Lock Screen into tabs. Headway puts "Add lock screen widget" rows with previews right on Home.

- [Headway: widget and wallpaper setup rows on Home](https://mobbin.com/screens/bb5cf860-a707-459b-b276-1c6fc663daa3?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Vocabulary: install-widget screen with two steps](https://mobbin.com/screens/63802e05-866b-448e-a91a-7909fb958878?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Ladder: widget steps with a real preview](https://mobbin.com/screens/613f7bb6-5a8b-43f1-8a29-c7a3940dd5e8?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Moonlitt: Home Screen and Lock Screen widget tabs](https://mobbin.com/screens/23e4c891-ebef-40e5-bc29-6aff1d6b3123?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- WidgetKit extension added with @bacons/apple-targets, sharing data through an App Group. Hourly timeline entries for the verse.

**Watch:** Users with a widget installed

<a id="day-06"></a>
#### DAY-06 · Devotional archive · P2 Edge · size S

**Why.** A HolyNote reviewer asks to go back to previous days so they can share teachings. It's a cheap fix for a stated complaint.

**How.**

1. Calendar or list of past days → read-only session → share.

**What the best apps do (Mobbin, iOS).** TIDE lets people browse past days' quotes from a date strip with "Today" pinned, which is the simple fix for HolyNote's "go back to previous days" complaint.

- [TIDE: daily quotes browsed by date](https://mobbin.com/screens/522e8e3f-5c80-485e-963b-141e1995b727?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Keep completed session content locally.

**Watch:** Archive opens

<a id="day-07"></a>
#### DAY-07 · Weekly recap · P2 Edge · size M

**Why.** 5 Minute Journal unlocks an AI weekly recap on Sundays. For us, Saturday evening or Sunday morning is the natural moment to recap the week and prepare for the next sermon.

**How.**

1. "Your week" story: sermon title, verses reviewed, streak, cards mastered, one reflection you wrote.
2. Ends with the Sunday reminder confirmation and a share card.

**What the best apps do (Mobbin, iOS).** 5 Minute Journal puts a "Weekly recap" card on Home that unlocks on Sunday after enough entries ("Requires 2 more entries", then "Unlocks Sunday"). It's a direct model for a Saturday-night or Sunday-morning sermon recap.

- [5 Minute Journal: weekly recap card waiting on more entries](https://mobbin.com/flows/6c40b07e-1b7e-4388-892c-408ac9b8d8f8?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Built from local data, so no AI call is needed.

**Watch:** Recap views, second-Sunday capture rate

<a id="day-08"></a>
#### DAY-08 · Prayer list · P2 Edge · size M

**Why.** Berea has a prayer journal with answered-prayer tracking, and HolyNote's daily session ends in prayer. A personal prayer list brings people back on days without a sermon.

**How.**

1. Add a request (title, note, person, category). **Pray** logs a prayer. **Mark answered** adds a date and note.
2. The daily prayer step can include one or two of your requests.

**States and edge cases.**

- Empty list: example requests and an **Add** button.

**What the best apps do (Mobbin, iOS).** Journals put the question first and save it with the answer (Liven). Lists add items inline or with one big button, collapse finished items into their own section, and record who did what and when (Alexa, Amie, Slack). No reference had "mark answered with a note", so that step is ours.

- [Liven: journal led by prompts with "Suggest a question"](https://mobbin.com/screens/8d10063c-ceff-4668-a314-0714cded6d09?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Amazon Alexa: list with a Completed section](https://mobbin.com/screens/5bfa4fd9-0058-4c67-ba77-36d9b7ba7edc?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Amie: inline add row and "Hide 9 done"](https://mobbin.com/screens/b9163ae3-b642-4262-9c00-6d801ff5df19?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Slack: open and completed segments](https://mobbin.com/screens/054dcddf-43f1-4e84-9d42-1ae63a06504b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Local only by default. Prayer requests are deeply personal.

**Watch:** Requests added, prayers logged

### Scripture

Bible reader, scan-to-study, chat and verse cards: everything around the verses a sermon cites.

<a id="bib-01"></a>
#### BIB-01 · Bible reader · P1 Parity · size L

**Why.** 7 of 8 competitors have a reader, and every Scripture link in a note needs somewhere to land. HolyNote ships offline KJV and WEB with reading settings, including a dyslexia-friendly mode.

**How.**

1. Chapter view with verse numbers. Top bar, as in Headway: Back, **John 3** (opens the picker), translation, **Read | Listen**, **Aa**. "Next chapter" at the end of each chapter.
2. Picker sheet with tabs **Books | Highlights | Notes** (Fable). Books lists the Old and New Testament, and each book expands into a grid of chapter numbers.
3. **Aa** sheet: size −/+ with a percentage, line spacing, theme (Light, Sepia, Dark), font including a dyslexia-friendly one, Reset (Apple Books, Blinkist).
4. Reopens where the user left off.

**What the best apps do (Mobbin, iOS).** Top bar: back, contents and Aa, sometimes a listen control (Headway's Read | Listen). Text settings open in a sheet with size steps, 3–6 themes and a font choice (Apple Books; Matter adds spacing and width). Contents is a sheet with the current chapter marked, and Fable combines Contents, Highlights and Notes as tabs. No reading app on Mobbin has a chapter-number grid.

- [Headway: reader with Read / Listen and text settings](https://mobbin.com/screens/8e482e49-c1c0-48d2-ad69-129002330361?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Fable: Contents / Highlights / Notes sheet](https://mobbin.com/screens/a52dd380-49fa-4ad8-9e61-dad04a724cb5?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Apple Books: Themes & Settings](https://mobbin.com/screens/e934326b-c637-4937-9a5f-6b05c3cc0a08?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Brainly: book index with expandable chapters](https://mobbin.com/screens/0698892a-537f-4a3f-9811-07447ae63ead?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Ship public-domain texts in SQLite (KJV, WEB, BSB). Add licensed translations later (see Risks).

**Watch:** Chapters read per week

<a id="bib-02"></a>
#### BIB-02 · Verse actions · P1 Parity · size M

**Why.** Selecting verses to highlight, annotate, copy and share is the core Bible-app gesture. HolyNote adds an AI action to the selection menu.

**How.**

1. Tap verse numbers to select one or more verses. The action bar shows 4–5 colour dots with labels people can rename (Fable-style, e.g. Promise, Prayer, Command), then **Note**, **Copy**, **Share as image**, **Ask**, **Study**, **Flashcard**.
2. Tapping an existing highlight opens a shorter menu: change colour, Note, Copy, Ask, Remove (Matter).
3. The note editor is a sheet with the verse quoted at the top.

**What the best apps do (Mobbin, iOS).** A bar above the selection holds 3–5 actions. Colours sit on the bar (Fable, with labelled colours) or behind one Highlight action (Pocket, Medium). Tapping an existing highlight shows a shorter menu (Matter). AI is a selection action: Matter's Co-Reader, and Perplexity puts "Ask follow up" first.

- [Fable: labelled highlight colours](https://mobbin.com/screens/c491cd50-9a5b-41ff-9e6b-a60dab87d0c7?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Matter: menu on an existing highlight](https://mobbin.com/screens/ee97ab8f-d8de-4f53-8e01-d7f7180ede9f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Perplexity: selection menu with "Ask follow up" first](https://mobbin.com/screens/9f61959b-8ac5-497f-a58a-a6db44e100be?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Store highlights by translation-independent verse ID so they survive a translation switch.

**Watch:** Highlights per reader session

<a id="bib-03"></a>
#### BIB-03 · Bible search · P1 Parity · size M

**Why.** Finding a half-remembered verse is a daily need. HolyNote has search with suggestion chips.

**How.**

1. One field that accepts references ("jn 3 16" jumps straight to John 3:16) or words. Before typing: recent searches and topic chips (Love, Fear, Peace).
2. Results grouped by book with a count per book. Each row reads "John 3:16" plus the verse with the match in bold (Apple Books). Filters for testament, book and translation, and a "more context" toggle.
3. Inside a chapter or a sermon: find-in-page with "n of N" and arrows (Brink).

**States and edge cases.**

- No results: offer to ask the question in **Ask** instead.

**What the best apps do (Mobbin, iOS).** Two modes. A list of snippets showing where each match is (Apple Books with chapter and page, Craft), and find-in-page with "n of N" and arrows (Brink, Apple Podcasts, Matter). Obsidian adds "show more context".

- [Apple Books: Search Book with located snippets](https://mobbin.com/screens/df9458bb-93ae-4866-b225-8d4a0f9e23d4?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Brink: find in transcript, "2 of 107"](https://mobbin.com/screens/85897856-0025-41a1-8ed1-87c5b8e8e6dc?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Obsidian: search options with more context](https://mobbin.com/screens/d5cd0788-a269-495d-9ab3-3d3487e4129f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- SQLite FTS5 index per translation plus the shared reference parser.

**Watch:** Searches per user, result tap rate

<a id="bib-04"></a>
#### BIB-04 · Scan a passage · P1 Parity · size M

**Why.** HolyNote's scan is review-first: on-device OCR, the user confirms the verses, then the AI study runs. Spirit Notes (VerseSnap) and Sermon Keeper (SOAP scan) do the same. It suits people carrying a paper Bible.

**How.**

1. Camera with corner brackets and "Fit the verses inside the frame", flash, import from Photos, and a keyboard button to type a reference instead (Brainly). A **1 page / 2 pages** switch, because an open Bible is a two-page spread (Speechify).
2. Crop step with handles: "Crop to the verses you want to study".
3. Confirm sheet over the frozen photo: "Is this John 3:16–21?" with Book, Chapter and Verse chips, and the canonical text next to the crop thumbnail (as eBay pairs a scan with the stock photo). **Study this passage** / **Choose a different passage** / **Rescan** (Quizlet).
4. Chips open pickers: searchable book list, chapter grid, verse grid with range selection.

**States and edge cases.**

- Low confidence: the top three passages plus "None of these" → manual entry (AllTrails, GoodRx).
- Nothing readable: stay on the crop with "Try more light or a flatter page" and Retake.
- Camera denied: explain, link to Settings, offer photo import and typing.

**What the best apps do (Mobbin, iOS).** A dark full-screen camera with corner brackets and one line of guidance, flash at the top, gallery bottom-left, shutter centre. Cropping is a separate step (Brainly says what to crop to). Speechify handles two-page spreads. Confirm screens state the result in plain words before the slow step, with accept, edit and rescan (Quizlet). Low confidence lists alternates (AllTrails), and there's always "None of these" (GoodRx).

- [Brainly: scan camera with type and voice beside the shutter (flow)](https://mobbin.com/flows/29c4fca6-448d-49a1-ba38-111511e9f36f?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Quizlet: "Here's what we scanned" with Edit and Rescan](https://mobbin.com/screens/2c66cb2e-4d24-4048-a31f-e096aebc990a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [eBay: scan shown next to the matched item (structure only)](https://mobbin.com/screens/7bcf303d-f7fa-4b88-bddb-d7f4e212996f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Speechify: 1 page / 2 pages scanning (flow)](https://mobbin.com/flows/90ce235a-e941-450a-98b3-37536fbb7ad6?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [AllTrails: ranked alternates with confidence (structure only)](https://mobbin.com/screens/98552e34-bb44-42c0-9fd3-68d289e66308?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [GoodRx: "None of these" way out (structure only)](https://mobbin.com/screens/bcb79d15-0e66-4c76-8356-291d6eac391c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- On-device OCR, then match the text against the local Bible with an n-gram index to find book, chapter and verses. The photo never leaves the phone.

**Watch:** Scans that reach a study

<a id="bib-05"></a>
#### BIB-05 · Passage study · P1 Parity · size M

**Why.** The payoff for a scan or a tapped verse. HolyNote shows "Building your study…" and then sections with a reflection card. Sermon Keeper uses SOAP (Scripture, Observation, Application, Prayer), a format many churchgoers already know.

**How.**

1. Show the passage immediately (from the database), then named steps ("Reading the surrounding chapter…") and each section as it arrives (Comet).
2. Header: reference, translation, Change, and a one-line AI note. Collapsible sections with the first one open (Google's homework answers): Context → What it means → Key words → Cross-references → Apply it → Reflect (answer field) → Prayer. A SOAP layout is a good option for church audiences.
3. Cross-references are verse chips that open a preview sheet (Perplexity). Then an **Ask more** list and a text field (Opera).
4. Action row: **Save to notes**, Share, Copy, thumbs up/down. Saved studies reopen as notes with the same headings.

**States and edge cases.**

- A section failed: keep everything else and retry that section.

**What the best apps do (Mobbin, iOS).** Answers come in short labelled sections that collapse (Google's homework answers) or open a detail page (Brainly). Sources appear as inline chips (Perplexity). After the answer: 3–4 follow-ups and a field (Opera's "Ask more"), a rating control and a one-line accuracy note. Saving is weak everywhere, so a clear "Save to notes" is an easy win.

- [Google: homework answer in labelled, collapsible sections (flow)](https://mobbin.com/flows/fe68a6fc-7407-458e-b570-f127d1e4a1c2?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Perplexity: answer with source chips and follow-ups](https://mobbin.com/screens/fe1aa2bb-e46b-45b2-ac6f-e2cb4916cbf1?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Opera: "Ask more" list with an AI disclaimer](https://mobbin.com/screens/29b1e003-fd89-40de-bc29-4f573e1c09f5?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Comet: answer in progress with named steps](https://mobbin.com/screens/53bbb46b-728b-435d-8565-935d856601a7?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Brainly: saved study note with headings](https://mobbin.com/screens/11bcb27e-b155-4ea7-b20d-60d90a0d0521?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- LLM returns JSON. Every cross-reference is validated. Label the study as AI-generated.

**Watch:** Studies saved

<a id="bib-06"></a>
#### BIB-06 · Ask (Bible chat) · P1 Parity · size M

**Why.** Half the competitors ship AI chat. HolyNote's "Ask, Reflect, Grow" offers chips for explaining a verse, finding a verse, faith guidance and writing a prayer.

**How.**

1. Start screen: greeting and four starters mixing study ("Explain John 3:16 in context") and life ("What does the Bible say about worry?"), plus a **Scan a passage** starter with a camera icon (DoorDash). Camera and mic buttons in the input.
2. Under the input, say what it is not, as Mindvalley does: "AI can make mistakes. Check answers against Scripture, and bring personal matters to your pastor."
3. Answers carry verse chips (open the reader), follow-up chips and thumbs (TikTok's Tako).
4. History with New chat and Delete. Opening Ask from a verse or study attaches that passage as context.

**States and edge cases.**

- Crisis language (self-harm, abuse): a supportive reply with crisis resources, never a theological lecture.
- Off-topic: a gentle redirect.

**What the best apps do (Mobbin, iOS).** Greeting, 3–4 starters and a field. Starters are short verb phrases (Gemini) or needs in the first person (Mindvalley, Meta AI). The disclaimer is one line with Learn more, under the greeting (DoorDash) or the field (TikTok). Mindvalley's says what the assistant is not, which suits a faith product.

- [DoorDash: start screen with disclaimer and camera starters](https://mobbin.com/screens/50355271-1076-45df-a1f9-deec4b86072e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Mindvalley: Eve AI starters and "not professional advice" note](https://mobbin.com/screens/1086af93-5300-41b7-8339-90c8aab9d1cc?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [TikTok: Tako answer with follow-up chips](https://mobbin.com/screens/ccfbc6dd-339b-4a90-b5e3-3f2c83020f04?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Google Gemini: "Where should we start?" starters](https://mobbin.com/screens/3c2493a3-d5b1-4f03-99de-8f04202062bb?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- System prompt with a denomination-neutral stance, tuned by the user's tradition only if they shared it. Per-user rate limits.

**Watch:** Chats per active user, thumbs-down rate

<a id="bib-07"></a>
#### BIB-07 · Verse card creator · P1 Parity · size M

**Why.** Shareable verse images spread the app. HolyNote's card editor offers Story format and themes, and Calm's share card comes with a free guest pass.

**How.**

1. Pick the verses (or a key point) by tapping lines, as in Spotify's lyric picker.
2. Editor: the preview fills the screen. Swipe between backgrounds (stoic., Ahead), colour swatches, text that shrinks to fit, format (Story 9:16, Square, Wallpaper). Reference and translation always printed on the card.
3. Share row: Stories, Messages, Save image, Copy text, More (Lovi), plus a toggle to hide the watermark (stoic.).

**States and edge cases.**

- Too long: "Cards fit up to 4 verses".
- Photo access denied when saving: explain and link to Settings.

**What the best apps do (Mobbin, iOS).** The preview fills most of the screen. Style changes by swiping (stoic., Ahead) or swatches (Spotify). One row of round buttons puts Save and Copy text next to the social apps (Lovi). The app mark is on the card, and stoic. lets people hide it. Spotify's lyric picker is the model for choosing verses.

- [Spotify: select lyrics line by line](https://mobbin.com/screens/f36c7efc-82cd-44b0-ad6f-28a27f78a7a0?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [stoic.: quote card with backgrounds and a watermark toggle](https://mobbin.com/screens/a5d4bf11-033d-44a0-95d7-f20e38195420?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Lovi: share row with Stories, Save, Copy text](https://mobbin.com/screens/47b36f7b-b406-4afe-b2f0-6eedb21cac71?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Ahead: carousel of quote card designs](https://mobbin.com/screens/74e13641-639c-4680-af25-a95d8bcb86f0?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Render with react-native-view-shot or Skia. Always print the translation name (many licences require it).

**Watch:** Cards shared, installs from shares

<a id="bib-08"></a>
#### BIB-08 · My Verses & highlights · P1 Parity · size S

**Why.** People collect verses. HolyNote has a "My Verses" list.

**How.**

1. Library-wide list of highlights and notes (Medium's Highlighted tab), filtered by colour label and book, sorted in Bible order or by most recent (Udemy). Notes show the quoted verse with a colour bar (Fable).
2. Tap → reader at that verse.

**States and edge cases.**

- Empty: "Long-press a verse to highlight it."

**What the best apps do (Mobbin, iOS).** Highlight lists exist per book (Fable's Notes tab, the quoted text with a colour bar) and across the library (Medium's Highlighted tab). Udemy adds a filter and "Sort by most recent".

- [Fable: Notes tab with quoted passages](https://mobbin.com/screens/e230df45-7333-4256-9b8a-72eda20baa15?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Medium: Highlighted tab across the library](https://mobbin.com/screens/d029d138-2f1e-4517-be89-1e6a85390df6?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Udemy: notes list with filter and sort](https://mobbin.com/screens/d31f2be8-8693-4d7a-b103-e2f22b28af8c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Reads the same highlight table as BIB-02.

**Watch:** Saved verses per user

<a id="bib-09"></a>
#### BIB-09 · Listen to the Bible · P2 Edge · size M

**Why.** Bible Note added an audio Bible. Listening on the commute adds daily time without needing a screen.

**How.**

1. Play a chapter with follow-along highlighting, speed control and a sleep timer.

**What the best apps do (Mobbin, iOS).** Listening starts from a Read / Listen switch (Headway) or a play button, leading to a docked player with word highlighting, a voice picker and speed (Speechify).

- [Speechify: listening with word highlighting (flow)](https://mobbin.com/flows/90ce235a-e941-450a-98b3-37536fbb7ad6?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Headway: Read / Listen switch in the reader](https://mobbin.com/screens/8e482e49-c1c0-48d2-ad69-129002330361?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Start with high-quality TTS. License narrated audio later.

**Watch:** Listening minutes

### Library

Where months of sermons live and how people find one again.

<a id="lib-01"></a>
#### LIB-01 · Notes library · P0 Launch · size M

**Why.** Where sermons live. HolyNote's home has a search bar, recent notes, folders and a central record button.

**How.**

1. Notes tab: search bar, **All / Folders** switch, list grouped by month. Each row shows title, preacher · date, duration and the first key point, or a progress state while processing.
2. Pinned notes on top. Sort by date or title.
3. Record from the centre tab button (CAP-01).

**States and edge cases.**

- Empty: see LIB-04.

**What the best apps do (Mobbin, iOS).** Lists run newest first under date headers. Folders come second (Otter's dropdown, Granola's icon). Cards lead with title and time, then a preview, media or tag. Granola pins a live recording bar to the bottom of the list, and Pillow shows totals ("199 recordings · 3h 25m").

- [Otter AI: home with folders dropdown and centre mic](https://mobbin.com/screens/9c865a72-9ca6-472b-9d78-77da748a488e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Granola: notes grouped by time with a live recording bar](https://mobbin.com/screens/978cd9f4-a931-4b41-8088-cbb7a5b2bf22?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [stoic.: history grouped by day with filter and search](https://mobbin.com/screens/3b75b9c1-6d60-43c7-b03b-53efaab5a62f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Pillow: recordings with tag chips and totals](https://mobbin.com/screens/468c98ef-a83e-4877-b92c-6f793736fb42?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Paginated query over the local database. The list must stay fast at 500+ notes.

**Watch:** Library opens, notes reopened

<a id="lib-02"></a>
#### LIB-02 · Search notes & transcripts · P0 Launch · size M

**Why.** Faith Notes sells search by date, topic and speaker. After a few months, search becomes the main way back into old sermons.

**How.**

1. Search titles, notes, transcripts and Scripture. Show recent searches and filter chips (Preacher, Church, Book of the Bible, Date).
2. Results show the matching snippet highlighted. Transcript hits open at that timestamp.

**States and edge cases.**

- No results: suggest removing a filter.

**What the best apps do (Mobbin, iOS).** Field on top, then scope and filter chips, a result count with Sort, and results with the match highlighted. Otter groups transcript hits under each recording with several highlighted lines. Applied filters become removable chips with Clear (Evernote).

- [Otter AI: transcript search with date and folder filters](https://mobbin.com/screens/864ecc14-664b-41cb-a997-39d7191c7a11?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Evernote: applied filter chips and highlighted snippets](https://mobbin.com/screens/ac298483-58b6-4b07-ad5b-1d70bab34b25?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Notion: filter sheet with sort and "Title only"](https://mobbin.com/screens/ae3beaf9-9095-4831-ae5e-430bb28d9dd4?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- SQLite FTS5 over notes and transcript segments.

**Watch:** Searches that end in an open note

<a id="lib-03"></a>
#### LIB-03 · Folders, series & filters · P0 Launch · size S

**Why.** HolyNote has folders with pin, rename, move and delete. Spirit Notes organises by preacher, tags and notebooks. Sermon series are how churches already organise teaching.

**How.**

1. Create a folder, move notes, rename, delete.
2. Series suggested by AI from title and preacher (P1). Filter by preacher or church (P1).

**Build notes.**

- A folder is a column on the note, and a series is a separate entity.

**Watch:** Notes filed

<a id="lib-04"></a>
#### LIB-04 · First-run empty states · P0 Launch · size S

**Why.** A new library is empty, and that empty state is the best place to ask for the first note.

**How.**

1. "Your sermons will live here" with **Record**, **Paste a link** and **Try a sample** buttons.
2. The same pattern applies to empty folders, Scripture, cards and chats, each with its own next step.

**What the best apps do (Mobbin, iOS).** Illustration, a short title, one line on what will appear, and the main action in the body, with a second way in for importing ([untitled], ElevenLabs). Weaker versions point at a control elsewhere (Otter) or offer nothing (Kino). Nobody offered sample content, which a hard paywall makes worth adding.

- [[untitled]: first-project empty state with Add Audio](https://mobbin.com/screens/a871be3f-acf8-4265-9462-b4ddf5fea9dd?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [ElevenLabs: "Nothing here yet" with Recording and Audio chips](https://mobbin.com/screens/0e7f1893-0673-4143-852f-809d9c17fb32?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Fitbit: empty weekly stats with a tip card](https://mobbin.com/screens/e4c24273-d765-4a7a-8894-32e6bde66ca3?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Kino: "NO RECORDINGS" with no action (counter-example)](https://mobbin.com/screens/0632f9a4-f0ba-4f23-8058-a228c86541b5?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- One reusable EmptyState component with an illustration slot and up to three actions.

**Watch:** Empty-state CTA tap rate

<a id="lib-05"></a>
#### LIB-05 · Note actions · P0 Launch · size S

**Why.** Basic hygiene that HolyNote covers: pin, move, rename, delete.

**How.**

1. Swipe or long-press: **Pin**, **Move**, **Rename**, **Share**, **Delete** (confirm, then an Undo toast).

**Build notes.**

- Soft-delete with a 30-day Recently Deleted folder.

**Watch:** Accidental-delete restores

### Account & settings

Subscription, privacy and data plumbing that protects ratings and trust.

<a id="acc-01"></a>
#### ACC-01 · Settings hub · P0 Launch · size S

**Why.** Required plumbing. HolyNote groups premium status, data management, help, app info and legal.

**How.**

1. Sections: Subscription · Reminders · Bible & language · Appearance · Privacy & data · Help & feedback · About and legal.

**What the best apps do (Mobbin, iOS).** Settings group into account and subscription, preferences, data, and support and legal. Destructive rows are red, set apart and say what will happen.

- [Tiimo: grouped settings with account and subscription first](https://mobbin.com/screens/a70332c5-eb5a-4f01-8e14-1348848f6aae?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Copilot: account and subscription groups](https://mobbin.com/screens/212ce76a-aae4-4628-8d13-c24d1f0ba170?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Plain grouped list. Show the app version and a support ID for bug reports.

<a id="acc-02"></a>
#### ACC-02 · Subscription management · P0 Launch · size S

**Why.** Billing confusion becomes 1-star reviews. A Bible Note reviewer complains their card kept being charged.

**How.**

1. Plan, status and renewal date. "Trial ends on Thursday" during trials.
2. **Manage subscription** opens the App Store sheet. **Restore purchases**.

**States and edge cases.**

- Billing problem (grace period): banner asking them to update payment.

**What the best apps do (Mobbin, iOS).** The subscription row shows status and renewal date next to Manage, Restore and Redeem. Bears Gratitude puts a one-line reason above Restore Purchases.

- [Copilot: "renews on …" with Manage and gift months](https://mobbin.com/screens/212ce76a-aae4-4628-8d13-c24d1f0ba170?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Bears Gratitude: restore purchases explained (flow)](https://mobbin.com/flows/4faa856f-be64-4b3b-82fd-26cec0802560?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- RevenueCat CustomerInfo and its manage-subscriptions helper.

**Watch:** Billing-related support tickets

<a id="acc-03"></a>
#### ACC-03 · Expired & locked states · P0 Launch · size S

**Why.** HolyNote keeps saved notes readable after Premium ends. Locking people out of their own sermon notes causes angry reviews and refund requests.

**How.**

1. Library stays readable. Gated actions (Record, Import, Generate, Study, Ask) open the paywall with context, for example "Renew to record this Sunday".

**Build notes.**

- One `requirePremium(action)` helper so every gate behaves the same.

**Watch:** Win-back conversions from gated actions

<a id="acc-04"></a>
#### ACC-04 · Data & privacy · P0 Launch · size M

**Why.** Required by App Review (account deletion when accounts exist) and GDPR, and a chance to be more trustworthy than HolyNote, whose label declares audio and sensitive info linked to the user.

**How.**

1. Plain explainer of what goes to AI and when.
2. **Export everything** (P1, a ZIP of PDFs or Markdown plus audio), **Delete all data**, **Delete account**, iCloud backup toggle.

**States and edge cases.**

- Delete: confirm with the count of notes and hours of audio that will go.

**What the best apps do (Mobbin, iOS).** Export is explained before it runs (Matter emails a CSV, Bluesky shows progress). Deletion lives in a red "danger zone" that says it can't be undone (Orbit). Meta AI is the clearest model for explaining stored voice data, with "Delete all" and a dated list.

- [Orbit: export and a "danger zone" for local data](https://mobbin.com/screens/90dc96dc-13b9-40c2-9737-be338150c8f6?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Matter: export and delete with consequences spelled out](https://mobbin.com/screens/e9014346-a7d7-4a1c-ad17-9472196024f9?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Meta AI: what voice data is stored, with Delete all](https://mobbin.com/screens/06c56451-7e63-4df5-96ad-cabce73c2c88?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Server-side deletion job. Keep the privacy label in sync with reality.

<a id="acc-05"></a>
#### ACC-05 · Help & feedback · P1 Parity · size S

**Why.** HolyNote's Help covers recording, importing, scanning, subscriptions and the widget. Good self-serve help keeps support load down and ratings up.

**How.**

1. FAQ: recording tips, importing, scanning, widgets, subscriptions.
2. **Contact support** with device info and the support ID attached. **Request a feature**.

**Build notes.**

- Remote FAQ content so you can update it without a release.

**Watch:** Tickets per 1,000 users

<a id="acc-06"></a>
#### ACC-06 · Cancellation survey & retention offer · P2 Edge · size M

**Why.** You can't block an iOS cancellation, but you can catch people on the way out with a reason survey and an offer that fits the reason.

**How.**

1. Manage subscription → "Before you go" reasons (too expensive, not using it, missing a feature, technical problem).
2. Tailored response: a discount offer, a reminder schedule, or a support contact. Then continue to the App Store.

**What the best apps do (Mobbin, iOS).** Status page → cheaper plan or value recap → 5–8 reasons plus Other → an offer matched to the reason → confirmation with the end date and Resume. Pillow follows "too expensive" with 25% off for 24 hours. Natural AI recaps the value before a small cancel link.

- [Pillow: reason survey then a matching discount (flow)](https://mobbin.com/flows/80a23e9d-b50b-4328-98a3-cb8b665ec0d0?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Givingli: "Why are you leaving?" with 8 reasons (flow)](https://mobbin.com/flows/6f2ce926-e665-4025-93be-b15e8b8b7254?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Oportun: switch to yearly before cancelling (flow)](https://mobbin.com/flows/11cd0be4-270e-43ac-a0a2-e4c78b414cea?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Natural AI: value recap before cancelling (flow)](https://mobbin.com/flows/19ba6362-2f7b-443b-aeb8-59fefcf55979?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- RevenueCat Customer Center with promotional offers.

**Watch:** Save rate

<a id="acc-07"></a>
#### ACC-07 · Bible & language preferences · P1 Parity · size S

**Why.** HolyNote supports 12 languages and lets users pick the Bible translation that AI answers quote.

**How.**

1. Default translation (with a note that AI answers quote it), app language, and the language AI writes in.

**Build notes.**

- Localise from day one with string catalogs, even if you launch English-only.

**Watch:** Non-English share

### Growth & community

Loops that bring in the next user: gifts, small groups, churches.

<a id="gro-01"></a>
#### GRO-01 · Gift a free week · P2 Edge · size M

**Why.** Calm gives a free guest pass when you share a reflection. Faith content is shared naturally in families and small groups.

**How.**

1. **Give a friend a free week** in Settings and after milestones. Every share card carries an invite link.
2. The sender gets a reward when the friend starts a trial.

**What the best apps do (Mobbin, iOS).** A headline about what each side gets, one share button with a copyable link or code, reward tiers and a history. Wellness apps call it a guest pass and put it on the profile (Headspace, Waking Up). Calm attaches a free 30-day guest pass to a shared reflection card, which suits shared verse cards.

- [Numo: invite friends for free time, with tiers](https://mobbin.com/screens/e4cf86fb-112d-4af5-9c88-8a0342467ba3?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Calm: share a reflection card with a free guest pass](https://mobbin.com/flows/97019a9c-3f5c-4742-a5ed-e1a961026144?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Headspace: 30-day guest pass on the profile](https://mobbin.com/screens/bb0004ec-e553-4e4d-a10e-1e21e59c8781?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Greenlight: invite by QR code or share (structure only)](https://mobbin.com/screens/c7f95630-20aa-4214-8cf4-02b5e359361e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- RevenueCat promotional entitlements or offer codes, plus deep links.

**Watch:** Invites sent, invited trials

<a id="gro-02"></a>
#### GRO-02 · Small-group sharing · P2 Edge · size M

**Why.** Spirit Notes' shared link lets others add their thoughts, and Sermon Scribe added group sharing. Small groups discuss Sunday's sermon midweek, which fits the Sermon Week plan.

**How.**

1. **Share with my group** → web link with the summary and discussion questions. Members add reflections. The leader sees who joined.

**Build notes.**

- Web page on the same backend as share links (NOTE-06).

**Watch:** Groups created, members per group

<a id="gro-03"></a>
#### GRO-03 · Church pages · P2 Edge · size L

**Why.** No competitor sells to churches, and churches already publish sermons to YouTube and podcasts. A church page that pre-generates notes for every member is a B2B wedge and an acquisition channel.

**How.**

1. A church claims its page and connects its YouTube or podcast feed. Each sermon is processed automatically.
2. Members follow their church and find notes waiting on Sunday afternoon.
3. Church dashboard and a church plan.

**Build notes.**

- Reuses link import (CAP-05) and the URL cache.

**Watch:** Churches onboarded, members per church

## Data model

Local-first: SQLite on the device is the source of truth, and the server only processes audio and syncs when the user signs in.

| Entity | Key fields | Notes |
|---|---|---|
| `note` | id, title, source (recording, link, file, typed), source_url, audio_path, duration, preacher, church, series_id, folder_id, recorded_at, status, pinned | Status drives the processing card |
| `transcript_segment` | note_id, start_ms, end_ms, text | Tap-to-seek and full-text search |
| `mark` | note_id, t_ms, kind (point, verse, question, photo), text | From the Mark button, typed notes and slide photos |
| `note_section` | note_id, kind (big_idea, key_points, apply, questions, prayer, insights), body_json, generated_at, edited | Keeps user edits apart from AI output |
| `scripture_ref` | owner (note or study), book, chapter, verse_from, verse_to, origin (parser, ai, user), t_ms | Validated against canonical verse counts |
| `card` | note_id, type (scripture, point, apply), front, back, due_at, interval, ease, reps, lapses | Spaced-repetition state |
| `week_plan_day` | note_id, day (1–6), kind, payload_json, completed_at | Sermon Week plan |
| `study` | ref, title, sections_json, reflection, created_at | From a scan or a tapped verse |
| `chat`, `message` | scope (note, study, general), scope_id; role, body, created_at | |
| `highlight` | verse_id, color, note | Translation-independent verse IDs |
| `devotional_day` | date, verse_ref, teaching_id, prayer_id, completed_at | Streak is derived from this |
| `prayer` | title, note, person, category, answered_at | Never leaves the device unless synced |
| `reminder` | kind, weekday, time, enabled | |
| `bible_verse` | translation, verse_id, book, chapter, verse, text | Read-only database shipped with the app, with an FTS5 index |

## Tech notes

This session has Expo, RevenueCat, OpenAI, OpenRouter and a Railway backend connected, so these notes assume an Expo (React Native) app with an API on Railway. Adjust them if that's wrong.

- **Recording.** Enable iOS background audio. Record AAC mono at 48–64 kbps (about 22–29 MB an hour) and write to disk continuously. Finalise on stop, and recover unfinalised files at launch. On an audio-session interruption, auto-pause and send a local notification. Check whether the current `expo-audio` covers background recording; if not, write a small native module.
- **Live Activity and widgets.** Add a WidgetKit/ActivityKit extension (for example with `@bacons/apple-targets`), App Intents for the Pause and Mark buttons, and an App Group for shared data.
- **Upload.** Use a background URLSession upload so processing starts even if the app is closed. Make uploads resumable for hour-long files.
- **Processing pipeline (server).** Queue → normalise and split with ffmpeg (OpenAI's transcription endpoint has a per-file upload limit, 25 MB at last check, so chunk with overlap) → transcribe with a model that returns segment timestamps → merge → detect Scripture (deterministic parser first, LLM second, validate everything) → generate summary, cards and week plan as strict JSON through OpenRouter → push notification. Store the stage for the processing card.
- **Accuracy rule.** The model only ever returns references. Verse text always comes from the bundled Bible database.
- **Cost check.** Verify current prices first. At 2025 list prices, transcription ran $0.003–0.006 a minute, so a 45-minute sermon cost roughly $0.15–0.30 plus a few cents of LLM. A fair-use cap (for example 10 hours of audio a week) blocks abuse.
- **On-device OCR.** Apple Vision text recognition (or ML Kit) through a native module. Match the recognised text to the local Bible with an n-gram index to identify the passage.
- **Storage and search.** `expo-sqlite` with FTS5 for notes, transcripts and Bible text. Debounced autosave on every edit.
- **Subscriptions.** `react-native-purchases` with RevenueCat Paywalls, Experiments for paywall tests, and Customer Center for cancellation flows.
- **Notifications.** `expo-notifications` for local reminders, and Expo push or APNs for "notes ready".
- **Analytics.** One event per flow step (`quiz_answered`, `paywall_viewed`, `trial_started`, `recording_started`, `recording_finished`, `note_ready`, `deck_finished`, `week_day_completed`). Never send faith answers together with a user identifier.

## Risks and decisions

| Risk or decision | Why it matters | Recommendation |
|---|---|---|
| Hard vs soft paywall | HolyNote is the only fully hard-paywalled app and has the strongest revenue estimate. Others give 1–5 free notes | Launch hard, with RevenueCat Experiments ready to test "first sermon free" as the challenger |
| YouTube import | Downloading YouTube audio conflicts with YouTube's Terms of Service, yet it is the best weekday activation path | Get legal advice before launch. Ship podcast, RSS and MP3 links regardless |
| Bible licensing | NIV, ESV, NLT, NKJV and CSB need publisher licences. KJV (public domain in the US, Crown copyright in the UK), WEB and BSB are free | Launch with KJV, WEB and BSB. License the popular versions once revenue justifies it |
| Religious data | Faith answers are special-category data under GDPR Article 9. HolyNote's label declares "sensitive info" linked to the user | Keep quiz answers on the device. Get explicit consent before anything leaves the phone |
| AI accuracy and theology | One wrong verse or doctrinal overreach costs trust | Verse text never comes from the model. Denomination-neutral prompts, a report button, AI output labelled as AI |
| Recording and sermon copyright | Sermons belong to churches, and some forbid recording | Consent notice and personal-use framing. Share links carry summaries, not full transcripts, unless the church opts in |
| Weekly-only usage | One use a week can't sustain a weekly subscription | Treat the daily loop (Today, Sermon Week, review queue, widgets) as core, not polish |
| Crisis conversations | People bring grief, abuse and self-harm to faith apps | Crisis detection in chat with local resources and a gentle tone |
| Daily content source | Generic AI devotionals can feel hollow or drift doctrinally | Build from the user's sermon first. Fill gaps with public-domain classics (for example Spurgeon) and reviewed AI content |
| App Review | Weekly plans and hard paywalls get extra scrutiny | Show price, trial length and renewal terms on the paywall. Working Restore. No fake urgency |

## How this was researched

- **Mobbin MCP, iOS only.** 79 searches: five parallel research passes (onboarding and paywall, capture, note and study, Scripture, library and retention) plus targeted searches for daily rituals and commitment screens. Mobbin has no faith or Bible apps: searches for HolyNote, YouVersion, Hallow, Glorify and Bible Chat returned none. Every reference is an analog from one of 98 apps, chosen because it solves the same job. Apps from other domains are marked "structure only".
- **HolyNote.** App Store listing, screensdesign.com screen captions and onboarding video chapters, and mwm.ai download milestones. Revenue and download numbers are third-party estimates and unverified.
- **Competitors.** Eight App Store listings. Two more (Pneuma Notes, Bible Recorder and Note Taker) returned 404.
- **Raw notes.** [mobbin-references/](mobbin-references/) holds each pass's full findings, with every screen and flow link and the searches that came up empty.
- **Limits.** Mobbin shows static screens, so animation, timing (such as paywall close-button delay) and App Review outcomes can't be seen. Mobbin preview images expire 30 days after retrieval; the links to Mobbin pages don't.
