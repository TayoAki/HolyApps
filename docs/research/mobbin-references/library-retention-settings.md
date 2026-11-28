# Mobbin references: Library, streaks, reminders, settings and growth

Research notes from a Mobbin MCP search pass (iOS), 2026-11-28. Mobbin has no faith apps, so these are analog apps that solve the same job. Links open on Mobbin; image links in this file expire after 30 days. The synthesised recommendations live in [../flow-spec.md](../flow-spec.md).

# Sermon-notes app: library, retention and account flows (iOS references from Mobbin)

## 1. Home / library

**References**
- [Otter AI: Home with the record button in the tab bar](https://mobbin.com/screens/9c865a72-9ca6-472b-9d78-77da748a488e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screen `9c865a72-9ca6-472b-9d78-77da748a488e`. It has top tabs (Conversations, Calendar, Action Items), a "Today" header with a "Home" folder dropdown, and search, + and bell at top right. The tab bar is Home, Channels, a blue mic in the center, AI Chat and Account.
- [Granola: notes grouped by time, with a live recording bar](https://mobbin.com/screens/978cd9f4-a931-4b41-8088-cbb7a5b2bf22?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screen `978cd9f4-a931-4b41-8088-cbb7a5b2bf22`. "My notes" has "Coming up" and "Earlier today" sections, and each card shows an icon, title and time. A folder icon sits at top left. An "Ask anything" pill and a black "New note · 00:44" bar with a live level meter stay pinned to the bottom.
- [stoic.: History grouped by day](https://mobbin.com/screens/3b75b9c1-6d60-43c7-b03b-53efaab5a62f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screen `3b75b9c1-6d60-43c7-b03b-53efaab5a62f`. There's a "Days" grouping dropdown plus filter and search buttons. Date headers sit above cards showing title, time, preview and photo. The tab bar is Home, Quotes, Explore, History, Trends.
- [5 Minute Journal: entries on a date rail](https://mobbin.com/screens/8d0645f6-10b7-4e0a-ad3f-c0df0b9b6e42?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screen `8d0645f6-10b7-4e0a-ad3f-c0df0b9b6e42`. It has a list/grid toggle, a weekday-and-date column, and a small-caps source label above each entry. The tab bar is Home, Journal, Guides, Insights.
- [Journal: entry cards that keep the prompt and the audio](https://mobbin.com/screens/397f417c-3b05-4aa6-bfdd-df8a9fb9ae52?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screen `397f417c-3b05-4aa6-bfdd-df8a9fb9ae52`. The prompt sits in a coloured header above a media grid with a 0:09 audio clip, then the title, body and date. The search field at the bottom holds "Journal" and "Reflections" filter tokens.
- [Pillow: recordings with tag chips and totals](https://mobbin.com/screens/468c98ef-a83e-4877-b92c-6f793736fb42?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screen `468c98ef-a83e-4877-b92c-6f793736fb42`. Tag chips sit above a summary line, "199 recordings · 3h 25m 40s". Each row has a play button, time, duration and a category pill.

**Pattern.** Most apps list items newest first under date headers. Folders come second: a dropdown in Otter, an icon in Granola. Cards start with title and time, then add a preview, media or tag. The create action sits in the middle of the tab bar (Otter), in a pinned bottom control (Granola) or as a + in the top bar. Tab bars have 4–5 items, and a profile tab holds stats and settings (see sections 4 and 10).

**Recommendation**
- Tab bar: Home (this week), Library, Record in the center, Review, Profile. Record opens a sheet with "Record live" and "Import audio", the same two entries ElevenLabs shows (section 3). Importing is half of how people capture sermons, so it shouldn't be hidden.
- Library: group by Sunday date. Each card shows the AI title, speaker and series, duration, 1–2 Scripture chips and "8 cards due". Add chips for All, Series, Speakers, Books and Favorites, plus a Pillow-style total ("38 sermons · 24 h").
- Show a pinned recording bar on every tab, as Granola does, so people can browse older notes during a sermon.
- States: skeleton cards while loading. A processing card stays in the list ("Transcribing… 40%"). A failed card has a Retry button, like [Alan's inline error card](https://mobbin.com/screens/d2fd4e09-8370-44f4-837c-108b9380edae?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) (`d2fd4e09-8370-44f4-837c-108b9380edae`: "Retry in a few seconds", Retry).

**Gaps**
- Voice Memos, Apple Notes, Bear, Craft and Day One didn't appear in category searches, and named lookups didn't fit the budget.
- No screens for creating, moving or renaming folders turned up.

## 2. Search

**References**
- [Otter AI: transcript search with date and folder filters](https://mobbin.com/screens/864ecc14-664b-41cb-a997-39d7191c7a11?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screen `864ecc14-664b-41cb-a997-39d7191c7a11`. The query is "start:05/15/2026 product". Dropdown chips include Folders, a selected date and End date, then "3 results" and Sort. Each recording shows date, time and length, then three transcript lines with a speaker icon and the term highlighted.
- [Evernote: applied filter chips and highlighted snippets](https://mobbin.com/screens/ac298483-58b6-4b07-ad5b-1d70bab34b25?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screen `ac298483-58b6-4b07-ad5b-1d70bab34b25`. The FILTERS row has an applied tag chip with ×, chips to add filters (Attachments, Checkboxes, Daily Notes) and Clear. Results ("2 RESULTS") show a highlighted snippet, thumbnail, time and tag.
- [Microsoft Outlook: scope chips and Top Results](https://mobbin.com/screens/4b28ebe4-1550-4225-a606-4a2a63df97a6?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screen `4b28ebe4-1550-4225-a606-4a2a63df97a6`. Chips for All, Email, People, Files and Events, a "4 Filter" button, then "Top Results" followed by sections by type. Cited for structure only.
- [Notion: filter sheet](https://mobbin.com/screens/ae3beaf9-9095-4831-ae5e-430bb28d9dd4?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screen `ae3beaf9-9095-4831-ae5e-430bb28d9dd4`. A bottom sheet with "Last edited: Newest first", a "Title only" toggle and "Created by".
- [Obsidian: match options and sort](https://mobbin.com/screens/40054822-0783-4ed1-b6c2-ae5cb1afe1a9?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screen `40054822-0783-4ed1-b6c2-ae5cb1afe1a9`. An "Aa" match-case toggle, "2 results" and a sort set to "File name (A to Z)".

**Pattern.** The field is at the top, then a row of scope and filter chips, a result count with Sort, and results with the match highlighted in a snippet. Apps with transcripts group hits under each recording and show several lines per recording (Otter). Filters you've applied become chips you can remove, with a Clear button (Evernote).

**Recommendation**
- Before typing: recent searches and quick chips (Speakers, Series, Books of the Bible, This month).
- Results: group by sermon and show up to three highlighted hits from the transcript, summary or notes. Each hit has a timestamp that starts playback at that point, following Otter's layout.
- Scope chips: All, Transcript, My notes, Scripture, Flashcards. Use a Notion-style filter sheet for speaker, series, date range and book. Sort by Relevance or Newest.
- Build the index on the device, so search works offline and matches the promise that notes stay on the phone.
- States: no results ("No matches for 'grace'", with a button to clear filters), and a note on any sermon that is still processing.

**Gaps**
- The screen before typing, with recent searches, didn't appear because the query targeted results.
- Scripture-aware search (for example "Rom 8") has no analog on Mobbin.

## 3. Empty states for new users

**References**
- [[untitled]: first-project empty state](https://mobbin.com/screens/a871be3f-acf8-4265-9462-b4ddf5fea9dd?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screen `a871be3f-acf8-4265-9462-b4ddf5fea9dd`. An illustration, "Start your first project", a black "Add Audio" button, and a link at the bottom: "Learn how to import into [untitled]".
- [ElevenLabs: record or upload](https://mobbin.com/screens/0e7f1893-0673-4143-852f-809d9c17fb32?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screen `0e7f1893-0673-4143-852f-809d9c17fb32`. "Nothing here yet" and "Record or upload audio…", with "+ Recording" and "+ Audio" chips at the bottom.
- [Otter AI: empty Home](https://mobbin.com/screens/9c865a72-9ca6-472b-9d78-77da748a488e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screen `9c865a72-9ca6-472b-9d78-77da748a488e`. "Start capturing ideas by recording or importing notes", with the mic in the tab bar as the only action.
- [Spotify for Creators: first episode](https://mobbin.com/screens/5f504448-16e0-49ae-9491-aa1674ba22cf?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screen `5f504448-16e0-49ae-9491-aa1674ba22cf`. An illustration, "Add an episode / Upload and publish your first episode", and a + button at bottom right.
- [Fitbit: empty weekly stats](https://mobbin.com/screens/e4c24273-d765-4a7a-8894-32e6bde66ca3?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screen `e4c24273-d765-4a7a-8894-32e6bde66ca3`. "0 min" over an empty week chart with "You'll see data from completed sessions here", and a tip card with "Take me there".
- [Kino: no recordings](https://mobbin.com/screens/0632f9a4-f0ba-4f23-8058-a228c86541b5?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screen `0632f9a4-f0ba-4f23-8058-a228c86541b5`. "NO RECORDINGS / Start a recording to store it here" with no button. This is the counter-example.

**Pattern.** An icon or illustration, a short title and one line saying what will appear here. The stronger versions put the main action in the body and add a second way in for importing ([untitled], ElevenLabs). The weaker ones point to a control elsewhere (Otter) or offer nothing (Kino).

**Recommendation**
- Home on first run: illustration, "Your first sermon starts here", a primary "Record Sunday's sermon" button and a secondary "Import audio" (Files, Voice Memos, share sheet). Add a "How it works" link covering record, AI notes and review cards.
- Add "Open a sample sermon" so someone who subscribes midweek sees a summary, Scripture and cards before Sunday. No reference shows this, but a hard paywall makes it worth having.
- Give Review ("Cards appear after your first sermon") and Progress (Fitbit's empty chart) their own empty states.
- Ask for microphone access the first time someone taps Record, not at launch.

**Gaps**
- No empty state offering sample content turned up.

## 4. Streaks, progress and stats

**References**
- [Open: day streak and week streak side by side](https://mobbin.com/screens/520499f8-5d63-41c7-9b66-787efd6a06ce?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screen `520499f8-5d63-41c7-9b66-787efd6a06ce`. A strip for Aug 24–30 with completed days filled, "2 DAY STREAK" next to "1 WEEK STREAK", and a row for best day streak, classes, minutes and best week streak.
- [Beli: weekly streak and its celebration (flow)](https://mobbin.com/flows/05cb4c71-c57c-49c3-94b2-cbb1f1f75345?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), flow `05cb4c71-c57c-49c3-94b2-cbb1f1f75345`. A "Current Streak 1 week" card on the profile, then a full-screen "125 week streak!" with "Got it!".
- [Happier Meditation: milestone badges (flow)](https://mobbin.com/flows/c4c1796c-c441-4621-928c-da8588350c37?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), flow `c4c1796c-c441-4621-928c-da8588350c37`. The profile shows a "Last 4 Weeks" dot grid. The Milestones page has rows for Daily Streaks, Weekly Streaks (2, 3, 4 and 5 weeks) and My Journey (First Session up to 10 Sessions). Locked badges are grey.
- [Insight Timer: streak screen after a session](https://mobbin.com/screens/3a74a615-658c-463c-b117-afac5989f66e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screen `3a74a615-658c-463c-b117-afac5989f66e`. "1 consecutive day", a week track ending in a star, and "Next milestone in 6 days", with Continue and "Share progress".
- [Numo: streak with a skip allowance (flow)](https://mobbin.com/flows/4f17a940-d4f7-4961-a8a2-91c03a9ff309?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), flow `4f17a940-d4f7-4961-a8a2-91c03a9ff309`. "It's your longest streak, don't stop!", a Share button, week dots, and "Pause & preserve: You can skip a day without losing your streak".
- [Calm: stats on the profile](https://mobbin.com/screens/38edc186-e331-4d9b-8fec-3b1a5412c6b8?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screen `38edc186-e331-4d9b-8fec-3b1a5412c6b8`. A "5 Mindful Days" badge, Total Sessions, Mindful Minutes and Longest Streak, with a "Share My Stats" button.

**Pattern.** A streak number over a 7-day strip, a grid of totals, a shelf of badges with locked ones greyed out, and a full-screen celebration after the action that counts, with one button and a share link. Weekly streaks show up in Open, Beli, Happier and [Finch's weekly milestones](https://mobbin.com/flows/06c82412-8f84-4bda-acda-e9bb065ca508?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) ("2 days of Productivity goals done this week!"). Numo's pause and [Headspace's "Meditate on a schedule that feels good"](https://mobbin.com/screens/bb0004ec-e553-4e4d-a10e-1e21e59c8781?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) ease the pressure.

**Recommendation**
- A week runs Sunday to Saturday. It counts once the user captures or imports a sermon and finishes at least one review. Importing later in the week counts too, for missed services or livestreams.
- Show a "6-week streak" chip on Home. The Progress screen gets a Sunday-to-Saturday strip (a capture dot on Sunday, review dots on other days), a 12-week dot grid like Happier's, and totals: sermons, minutes, cards reviewed and longest streak.
- Milestones: first sermon, 4, 12, 26 and 52 weeks, 100 and 500 cards, and a finished series.
- Celebrate after the review that completes the week, with "Next milestone in 2 weeks" and Share (Insight Timer, Beli).
- Give one grace week per quarter, like Numo's pause. Use Fitbit's zero state before any data exists.

**Gaps**
- No screen for losing or repairing a streak turned up, and Duolingo didn't come up.

## 5. Reminder setup

**References**
- [Breathwrk: reminder with time and weekday circles (flow)](https://mobbin.com/flows/903ff948-629b-4655-840e-82434a3389e9?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), flow `903ff948-629b-4655-840e-82434a3389e9`. A sheet with a toggle, an Exercise picker, "Time 9:00 am", seven weekday circles and Save. Tapping Time opens a wheel.
- [Whering: repeat list that includes "Every Sunday" (flow)](https://mobbin.com/flows/29ca2a57-ce87-4ca5-b374-01a76f477c7e?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), flow `29ca2a57-ce87-4ca5-b374-01a76f477c7e`. A time wheel, a repeat list (Everyday, Every Monday … Every Sunday) and a "Reminders on" toggle. The bell in the header turns on after saving.
- [TIDE: list of reminders to edit later (flow)](https://mobbin.com/flows/87d59643-1820-490d-b9f8-2c5b04b6f526?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), flow `87d59643-1820-490d-b9f8-2c5b04b6f526`. A Reminders row on the profile sits beside "Home Screen Widgets". Each reminder card shows type, time, "Weekdays" or "Everyday", a toggle and Setup.
- [Bears Gratitude: reminder with a reason (flow)](https://mobbin.com/flows/4faa856f-be64-4b3b-82fd-26cec0802560?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), flow `4faa856f-be64-4b3b-82fd-26cec0802560`. Copy explains why before "Set a daily reminder", then hour and minute chips, AM/PM and Off/On.
- [Vocabulary: sample notification above the schedule](https://mobbin.com/screens/e992e0e3-bea7-4f37-b9bc-5dd096236d7d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screen `e992e0e3-bea7-4f37-b9bc-5dd096236d7d`. A mock notification with a word and its definition, then "How many", Start, End and "Allow and Save".
- [Lovi: lock-screen preview](https://mobbin.com/screens/0a3b1dd9-7406-4ab4-b067-2a177ac4a6f7?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screen `0a3b1dd9-7406-4ab4-b067-2a177ac4a6f7`. A mock notification on a lock screen, "We won't spam, pinky promise!", with Next and "Not now".

**Pattern.** One sheet: a toggle, a time (wheel or chips), days (circles or a repeat list), then Save. Before the iOS permission dialog, apps show a mock notification (Vocabulary, Lovi, and [Strava](https://mobbin.com/screens/c43f3937-d7e3-4af8-9a56-1bb85e63a06d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), `c43f3937-d7e3-4af8-9a56-1bb85e63a06d`). Reminders are edited later from Profile as a list of cards with toggles (TIDE).

**Recommendation**
- Onboarding step "Set your week": pick the service time on a wheel, then review days as weekday circles (default Wed and Fri), each with a time. Show two mock notifications: "Ready to capture today's sermon?" and "8 cards from 'Faith Over Fear'". The button "Allow and save" triggers the iOS prompt.
- Settings > Reminders lists TIDE-style cards for Sunday capture, midweek review and an optional verse of the day.
- States: if notifications are denied, show a banner with "Open iOS Settings". If the step is skipped, show a Home card offering reminders after the first sermon.

**Gaps**
- No screen for recovering from denied notifications turned up.
- No reminder tied to a weekly event time turned up.

## 6. Daily content and widgets

**References**
- [5 Minute Journal: quote card at the top of Home](https://mobbin.com/screens/29dc0db6-6912-467b-b096-6495f2738774?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screen `29dc0db6-6912-467b-b096-6495f2738774`. A quote over a photo, a mood check-in marked "Completed", and a streak flame at top left.
- [Waking Up: daily quote opt-in](https://mobbin.com/screens/17f552f8-7a09-4137-a21d-463234c96f4b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screen `17f552f8-7a09-4137-a21d-463234c96f4b`. A quote card with a "Read by" credit and a "Turn Quotes On" button.
- [TIDE: quotes browsed by day](https://mobbin.com/screens/522e8e3f-5c80-485e-963b-141e1995b727?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screen `522e8e3f-5c80-485e-963b-141e1995b727`. A strip of days with "Today", then a full-bleed photo, the date, the quote, the author and a like count.
- [Headway: widget setup rows on Home](https://mobbin.com/screens/bb5cf860-a707-459b-b276-1c6fc663daa3?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screen `bb5cf860-a707-459b-b276-1c6fc663daa3`. "Add wallpaper" and "Add lock screen widget" rows, each with "Set up" and a carousel of quote previews.
- [Vocabulary: install-widget screen](https://mobbin.com/screens/63802e05-866b-448e-a91a-7909fb958878?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screen `63802e05-866b-448e-a91a-7909fb958878`. A word-of-the-day widget drawn on a phone outline, two steps and "Install widget".
- [Ladder: widget steps with a real preview](https://mobbin.com/screens/613f7bb6-5a8b-43f1-8a29-c7a3940dd5e8?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screen `613f7bb6-5a8b-43f1-8a29-c7a3940dd5e8`. A phone mockup showing the actual widget, Steps 1–3 and "GOT IT".

**Pattern.** Daily content is either the top card on Home (5 Minute Journal) or a feature you opt into (Waking Up). Past days can be browsed from a date strip (TIDE). Widget help is a single screen: a mockup of the real widget, 2–5 numbered steps and one button. [Moonlitt](https://mobbin.com/screens/23e4c891-ebef-40e5-bc29-6aff1d6b3123?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) splits it into Home Screen and Lock Screen tabs. [ABY Journal](https://mobbin.com/screens/4f9d087f-492e-4bc9-92ec-31064a5c5800?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) shows widget-sized cards with an AI recap of yesterday and a dated quote with a refresh icon.

**Recommendation**
- A Home card for the week: a key line or verse from the user's latest sermon, with a "Review 5 cards" button. Before the first sermon, fall back to a general verse of the day.
- Widgets: a small "Verse from Sunday", a medium "Cards due plus streak", and a lock-screen line. Build the setup screen like Ladder and Vocabulary, with Moonlitt's tabs. Offer it after the first sermon and in Settings > Widgets.
- A daily reflection question drawn from Sunday's sermon, which links into section 7.
- State: before any sermon exists, the widget shows a "Record Sunday's sermon" link into the app.

**Gaps**
- No screen for choosing what a widget shows turned up.
- No translation picker for verse content turned up.

## 7. Reflection prompts and prayer list

**References**
- [Liven: journal led by prompts](https://mobbin.com/screens/8d10063c-ceff-4668-a314-0714cded6d09?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screen `8d10063c-ceff-4668-a314-0714cded6d09`. A "Suggest a question" card at the top, entries by date with the question as the title, and a "Write out your thoughts" button.
- [5 Minute Journal: prompt with a voice answer](https://mobbin.com/screens/f428c771-bcb0-494a-bab6-7448fda2232b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screen `f428c771-bcb0-494a-bab6-7448fda2232b`. The prompt above numbered answers, and a sheet that switches between Voice and Transcribed, with the transcript and delete, play and confirm buttons.
- [stoic.: live transcript while speaking](https://mobbin.com/screens/96e1253c-d357-4a72-8e70-98e06ec5ba05?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screen `96e1253c-d357-4a72-8e70-98e06ec5ba05`. A timer, the transcript as it forms, and pause and confirm buttons.
- [Amazon Alexa: shared list with a Completed section](https://mobbin.com/screens/5bfa4fd9-0058-4c67-ba77-36d9b7ba7edc?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screen `5bfa4fd9-0058-4c67-ba77-36d9b7ba7edc`. An "Add Item" button, Share in the header, sort and group chips, and a COMPLETED section. Rows read "Alex completed, a few seconds ago".
- [Amie: add in line, hide done items](https://mobbin.com/screens/b9163ae3-b642-4262-9c00-6d801ff5df19?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screen `b9163ae3-b642-4262-9c00-6d801ff5df19`. A "New todo" row inside the list and a "Hide 9 done" toggle.
- [Slack: open and completed segments](https://mobbin.com/screens/054dcddf-43f1-4e84-9d42-1ae63a06504b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screen `054dcddf-43f1-4e84-9d42-1ae63a06504b`. Segments for All, Open items and Completed items.

**Pattern.** Journals put the question first, save it with the answer and offer a new question on demand. They also accept spoken answers with a live transcript. Lists add items in line or with one big button, collapse finished items into their own group, and record who did what and when.

**Recommendation**
- A Reflect step after each sermon: three questions from the sermon, with a shuffle. Users type or speak (transcribed on the device), and answers are saved under the sermon and searchable.
- Prayer list: Praying and Answered segments, an inline add row with an optional link to a sermon or verse, and a "Mark answered" sheet with an optional note. Answered items show their date and stay collapsed by default.
- Empty state: two example requests that can be added with one tap.

**Gaps**
- No step for marking an item answered with a note turned up.
- Apart from Alexa's, no list shared by several people turned up.

## 8. Settings and account

**References**
- [Copilot: account and subscription groups](https://mobbin.com/screens/212ce76a-aae4-4628-8d13-c24d1f0ba170?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screen `212ce76a-aae4-4628-8d13-c24d1f0ba170`. Account has a Face ID toggle, "Export your transactions", "More privacy choices" and a red delete row. Subscription shows "renews on Sep 18, 2026", Refresh, Manage and "Gift months of service".
- [Tiimo: grouped settings](https://mobbin.com/screens/a70332c5-eb5a-4f01-8e14-1348848f6aae?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screen `a70332c5-eb5a-4f01-8e14-1348848f6aae`. An "Account & subscription" group with Restore purchase, Redeem offer code and Delete account, then legal rows.
- [Orbit: export and delete for data stored on the device](https://mobbin.com/screens/90dc96dc-13b9-40c2-9737-be338150c8f6?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screen `90dc96dc-13b9-40c2-9737-be338150c8f6`. Export as CSV, a red "DANGER ZONE" label, and "Delete all subscriptions" with "cannot be undone".
- [Matter: export and delete with consequences spelled out](https://mobbin.com/screens/e9014346-a7d7-4a1c-ad17-9472196024f9?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screen `e9014346-a7d7-4a1c-ad17-9472196024f9`. "Receive an email with a CSV of your Matter library", and a red delete row with a warning.
- [Meta AI: explanation of stored voice data](https://mobbin.com/screens/06c56451-7e63-4df5-96ad-cabce73c2c88?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screen `06c56451-7e63-4df5-96ad-cabce73c2c88`. Copy explains what is stored and what is never stored, then a "Delete all" button and a list of dated transcripts. There is also an [empty version](https://mobbin.com/screens/c48eeb7a-46ff-464b-bbaa-849b22a85892?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp).
- [Bears Gratitude: restore purchases explained (flow)](https://mobbin.com/flows/4faa856f-be64-4b3b-82fd-26cec0802560?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), flow `4faa856f-be64-4b3b-82fd-26cec0802560`. A one-line reason sits above the "Restore Purchases" button.

**Pattern.** Settings group into account and subscription, preferences, data, and support and legal. The subscription row shows status and renewal date next to Manage, Restore and Redeem. Destructive rows are red, set apart, and say what will happen. Export is explained before it runs, and [Bluesky](https://mobbin.com/screens/5504b81b-c497-4b6a-a21f-e4c59927365b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) shows its loading state.

**Recommendation**
- A plan card at the top ("Annual · renews …") with Manage subscription, Restore purchases and Redeem code.
- Sermon defaults (church, speaker, translation, summary length, cards per sermon), then Reminders, Widgets and Appearance.
- Privacy & AI, written as plainly as Meta AI's: notes stay on this iPhone, and audio or text leaves the device only when the user taps an AI action. Include a history of what was sent and a "Delete all AI history" button.
- Data: export everything (PDF or Markdown, plus audio), then a danger zone with "Delete all sermons" and delete account if accounts exist. Apple requires account deletion inside the app if users can create an account.
- Help: FAQ, contact, feature requests and a rating link.
- States: restoring shows a spinner, then "Restored" or "No purchases found". Export shows progress. Deleting requires typed confirmation.

**Gaps**
- No screen explaining AI processing of user content turned up; Meta AI's was the closest.
- No success or failure screens for restoring purchases turned up.

## 9. Cancellation and win-back

**References**
- [Pillow: reason survey, then a matching discount (flow)](https://mobbin.com/flows/80a23e9d-b50b-4328-98a3-cb8b665ec0d0?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), flow `80a23e9d-b50b-4328-98a3-cb8b665ec0d0`. The plan page leads to "the main reason you want to cancel?", screen `3c5ddd32-90ec-4923-8205-4830433af05f`. Its options include "The sleep analysis was not accurate" and Other with a 180-character box. After "too expensive" comes a 25%-off offer with a 24-hour countdown and "Start annual plan" / "No, thanks". The end screen shows "Cancelled" with the date access ends.
- [Givingli: reason survey (flow)](https://mobbin.com/flows/6f2ce926-e665-4025-93be-b15e8b8b7254?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), flow `6f2ce926-e665-4025-93be-b15e8b8b7254`. "Why are you leaving?" offers 8 options, from "Too expensive" to "Upgraded by accident". "Submit Feedback" stays disabled until one is chosen. The end state reads "Cancelled, ends on 21 Jun 2026".
- [Oportun: switch plan before cancelling (flow)](https://mobbin.com/flows/11cd0be4-270e-43ac-a0a2-e4c78b414cea?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), flow `11cd0be4-270e-43ac-a0a2-e4c78b414cea`. "Yearly plan 33% off" sits above "Cancel subscription". Comments are optional with a Skip button. The end screen has "Resume subscription" and "What happens after you cancel?".
- [Natural AI: value recap before cancelling (flow)](https://mobbin.com/flows/19ba6362-2f7b-443b-aeb8-59fefcf55979?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), flow `19ba6362-2f7b-443b-aeb8-59fefcf55979`. A "Total Saved" figure and a list of benefits come before a small "Cancel subscription" link. Reasons are multi-select with a comment box. Afterwards there is a "Reactivate your subscription" button.

**Pattern.** The usual order is:
1. Status page.
2. A cheaper plan or a recap of what the user gets.
3. A survey with 5–8 reasons plus Other.
4. An offer matched to the reason.
5. A confirmation with the date access ends and a Resume button.

**Recommendation**
1. Recap: "14 sermons, 320 cards, 9-week streak". Add "Your notes stay on this iPhone either way", and decide what a lapsed user can still open.
2. Reasons: too expensive, only some Sundays, AI notes not accurate, church already provides notes, switched apps, and Other.
3. A response matched to the reason: a discount for price (Pillow), a monthly plan for "only some Sundays", and tips plus support for accuracy.
4. Hand off to Apple's subscription sheet, since Apple handles the actual cancellation.
5. Back in the app, show "Ends on [date]" with Resume (Oportun). After the subscription expires, show the recap and an offer the next time the app opens.

**Gaps**
- The hand-off to Apple's cancel sheet wasn't captured.
- No pause option and no win-back screens after expiry turned up.

## 10. Referral, invites and sharing with a group

**References**
- [Numo: invite friends for free time](https://mobbin.com/screens/e4cf86fb-112d-4af5-9c88-8a0342467ba3?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screen `e4cf86fb-112d-4af5-9c88-8a0342467ba3`. "Friends get free 30 days, you get free lifetime", with reward tiers: a free month for 1 friend, 6 months for 3.
- [Origin: reward ladder tied to annual plans](https://mobbin.com/screens/a00cf8f5-505f-4189-9ad2-e47f0b793bda?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screen `a00cf8f5-505f-4189-9ad2-e47f0b793bda`. Rewards step up to "Unlock lifetime access", with counts of annual subscribers and sign-ups.
- [Headspace: guest pass on the profile](https://mobbin.com/screens/bb0004ec-e553-4e4d-a10e-1e21e59c8781?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screen `bb0004ec-e553-4e4d-a10e-1e21e59c8781`. "30-Day Guest Pass / Send free access to new members", placed under Stats.
- [Waking Up: share row](https://mobbin.com/screens/a7601c36-0f94-484c-9cd9-584685b050ca?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screen `a7601c36-0f94-484c-9cd9-584685b050ca`. The first row of the More list reads "Give a free month of unlimited access."
- [Greenlight: invite history with a QR code](https://mobbin.com/screens/c7f95630-20aa-4214-8cf4-02b5e359361e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screen `c7f95630-20aa-4214-8cf4-02b5e359361e`. History and Invite tabs, "No pending invites yet", and Scan and Share buttons.
- [Vinted: link plus how it works](https://mobbin.com/screens/692de8b8-7649-4c56-8ae4-e585912d3b25?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screen `692de8b8-7649-4c56-8ae4-e585912d3b25`. An invite link with a copy button, "Share invite link" and "How referrals work".

**Pattern.** A headline about what each side gets, one share button with a link or code you can copy, reward tiers, a history with an empty state, and a terms link. Wellness apps call it a guest pass and put it on the profile.

**Recommendation**
- A "Give a month" guest pass on Profile and after milestone celebrations. Share it by link or QR code; Greenlight's Scan fits handing a phone over at church. The friend gets a month free, for example through App Store offer codes. The person who invites gets a free month for each friend who pays, up to a cap.
- Sharing a sermon with a group: the summary as an image or PDF, or an invite to review its cards. For people without the app, the link leads to the trial.
- An invite history with "No invites yet" as its empty state.

**Gaps**
- Sharing with a small group (a shared deck, group progress) wasn't searched.
- The referral results were mostly fintech and shopping apps, cited for structure only.

## Visual references
Image links expire 30 days after retrieval, so download any you want to keep. Screens from flows link to their flow.

1. Library: Otter AI `9c865a72-9ca6-472b-9d78-77da748a488e`, [image](https://mobbin.com/api/mcp/short/YHeoUhzo), [Mobbin](https://mobbin.com/screens/9c865a72-9ca6-472b-9d78-77da748a488e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp). Granola `978cd9f4-a931-4b41-8088-cbb7a5b2bf22`, [image](https://mobbin.com/api/mcp/short/90Ei5OZE), [Mobbin](https://mobbin.com/screens/978cd9f4-a931-4b41-8088-cbb7a5b2bf22?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
2. Search: Otter AI `864ecc14-664b-41cb-a997-39d7191c7a11`, [image](https://mobbin.com/api/mcp/short/jWPC6FRZ), [Mobbin](https://mobbin.com/screens/864ecc14-664b-41cb-a997-39d7191c7a11?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp). Evernote `ac298483-58b6-4b07-ad5b-1d70bab34b25`, [image](https://mobbin.com/api/mcp/short/ZOzp735M), [Mobbin](https://mobbin.com/screens/ac298483-58b6-4b07-ad5b-1d70bab34b25?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
3. Empty states: [untitled] `a871be3f-acf8-4265-9462-b4ddf5fea9dd`, [image](https://mobbin.com/api/mcp/short/6OVrfAJT), [Mobbin](https://mobbin.com/screens/a871be3f-acf8-4265-9462-b4ddf5fea9dd?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp). ElevenLabs `0e7f1893-0673-4143-852f-809d9c17fb32`, [image](https://mobbin.com/api/mcp/short/hOz34dhF), [Mobbin](https://mobbin.com/screens/0e7f1893-0673-4143-852f-809d9c17fb32?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
4. Streaks: Open `520499f8-5d63-41c7-9b66-787efd6a06ce`, [image](https://mobbin.com/api/mcp/short/L6HSJYoT), [Mobbin](https://mobbin.com/screens/520499f8-5d63-41c7-9b66-787efd6a06ce?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp). Insight Timer `3a74a615-658c-463c-b117-afac5989f66e`, [image](https://mobbin.com/api/mcp/short/yh8k16L6), [Mobbin](https://mobbin.com/screens/3a74a615-658c-463c-b117-afac5989f66e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
5. Reminders: Breathwrk `2225b9cd-a2ca-40d0-b4b0-5e281e5ac791`, [image](https://mobbin.com/api/mcp/short/E9C7iXFl), [Mobbin flow](https://mobbin.com/flows/903ff948-629b-4655-840e-82434a3389e9?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp). Vocabulary `e992e0e3-bea7-4f37-b9bc-5dd096236d7d`, [image](https://mobbin.com/api/mcp/short/m1MMhb27), [Mobbin](https://mobbin.com/screens/e992e0e3-bea7-4f37-b9bc-5dd096236d7d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
6. Daily content and widgets: Headway `bb5cf860-a707-459b-b276-1c6fc663daa3`, [image](https://mobbin.com/api/mcp/short/Dwvz9qZ5), [Mobbin](https://mobbin.com/screens/bb5cf860-a707-459b-b276-1c6fc663daa3?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp). Vocabulary `63802e05-866b-448e-a91a-7909fb958878`, [image](https://mobbin.com/api/mcp/short/AMRZ0N9G), [Mobbin](https://mobbin.com/screens/63802e05-866b-448e-a91a-7909fb958878?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
7. Reflection and prayer list: Liven `8d10063c-ceff-4668-a314-0714cded6d09`, [image](https://mobbin.com/api/mcp/short/5oNU9eRO), [Mobbin](https://mobbin.com/screens/8d10063c-ceff-4668-a314-0714cded6d09?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp). Amazon Alexa `5bfa4fd9-0058-4c67-ba77-36d9b7ba7edc`, [image](https://mobbin.com/api/mcp/short/qV9ZaQDI), [Mobbin](https://mobbin.com/screens/5bfa4fd9-0058-4c67-ba77-36d9b7ba7edc?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
8. Settings: Copilot `212ce76a-aae4-4628-8d13-c24d1f0ba170`, [image](https://mobbin.com/api/mcp/short/CSgr2xJ4), [Mobbin](https://mobbin.com/screens/212ce76a-aae4-4628-8d13-c24d1f0ba170?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp). Orbit `90dc96dc-13b9-40c2-9737-be338150c8f6`, [image](https://mobbin.com/api/mcp/short/hFg5NxAc), [Mobbin](https://mobbin.com/screens/90dc96dc-13b9-40c2-9737-be338150c8f6?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
9. Cancellation: Pillow offer `06cd6479-d9bb-47eb-8a0e-5440c79b7286`, [image](https://mobbin.com/api/mcp/short/X4ndlJkd), [Mobbin flow](https://mobbin.com/flows/80a23e9d-b50b-4328-98a3-cb8b665ec0d0?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp). Givingli reasons `d915195a-7bf3-4dd6-8a69-db3e8bedebdb`, [image](https://mobbin.com/api/mcp/short/DT7bgVQF), [Mobbin flow](https://mobbin.com/flows/6f2ce926-e665-4025-93be-b15e8b8b7254?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
10. Referral: Numo `e4cf86fb-112d-4af5-9c88-8a0342467ba3`, [image](https://mobbin.com/api/mcp/short/yhqWDXXV), [Mobbin](https://mobbin.com/screens/e4cf86fb-112d-4af5-9c88-8a0342467ba3?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp). Headspace `bb0004ec-e553-4e4d-a10e-1e21e59c8781`, [image](https://mobbin.com/api/mcp/short/nQLNr9tO), [Mobbin](https://mobbin.com/screens/bb0004ec-e553-4e4d-a10e-1e21e59c8781?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

All references are iOS. I used 14 Mobbin searches. I also downloaded five flow screens to confirm which screen ids show the Breathwrk, Givingli and Pillow screens cited above.
