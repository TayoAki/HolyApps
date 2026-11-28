# Mobbin references: Home, progress & settings

Research notes from a Mobbin MCP search pass (iOS), 2026-11-28: Today, the first-run checklist, streaks, progress, widgets, settings, subscription, locked states, privacy, languages, help and cancellation. The synthesised recommendations live in [../flow-spec.md](../flow-spec.md).

Searches in this area: "language learning app home with today's practice card and streak counter", "first-time home screen with a getting started checklist", "learning progress screen with minutes practiced per day bar chart and level", "language learning app settings with native language and level preferences", "privacy settings to delete voice recordings and conversation history", plus results from the paywall and Speak searches.

## 1. Today

**References**
- [Babbel: home](https://mobbin.com/screens/832f5742-a189-409a-8bb1-06f5ed82bb60?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `832f5742-a189-409a-8bb1-06f5ed82bb60` "Hi, Jane Doe" with a streak pill and profile icon, "Today / Learning plan" tabs, "Newcomer (A1) - Course 1, 8/12 lessons completed" with a ring, a lesson card with **Repeat**, a "Time to review" card with **Review now**, and tabs Home, Review (badge 21), Explore.
- [stoic.: home (structure only)](https://mobbin.com/screens/43f0d9ab-935e-4e60-bc0e-e36e1b00b568?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `43f0d9ab-935e-4e60-bc0e-e36e1b00b568` A streak pill, "good evening.", a week strip with checks, two large cards ("Morning Preparation" and "Evening Reflection") each with **Begin**, "34,105 people checked-in today!", and "Your Practices".
- Speak's onboarding flow and Q&A lesson flow (in [onboarding-and-paywall.md](onboarding-and-paywall.md) and [conversation.md](conversation.md)) show its home ("Next up in course", Start) and course path.

**Pattern.** Greeting, streak, one dominant card for today, a review card when items are due.

**Recommendation for Pausa**
- Greeting and week strip; one large "Today's situation" card with **Start**; "Say yesterday's phrases" when due; "Coming up" for a dated real situation; the last recap line.

## 2. First-run checklist

**References**
- [Strava: get started (structure only)](https://mobbin.com/screens/91cd1603-5d79-4dfa-914c-3bb3bdcf78a5?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `91cd1603-5d79-4dfa-914c-3bb3bdcf78a5` "You've joined the world's largest team! Here's how to get started using Strava:" with a 0/4 bar and rows (Upload your first activity, Follow three people (0/3), Add a profile picture, Connect a device with **Connect** / "I don't have one").
- [Preply: Get started on Preply](https://mobbin.com/screens/c3d369c6-c1bd-4deb-8daa-62903d11d95b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `c3d369c6-c1bd-4deb-8daa-62903d11d95b` Numbered steps: 1 "Find your tutor" (checked), 2 "Take your trial lesson" expanded with the tutor photo, "Monday, Dec 2 at 7:00 PM" and **Join lesson**, a "Before your lesson" sub-task, 3 "Set up your learning schedule".

**Pattern.** A short list with a count, the next step expanded, done items checked.

**Recommendation for Pausa**
- "Your first 3 days": first conversation (checked), practise saved phrases, a second situation, prepare for something real or set a reminder.

## 3. Streak and session complete

**References**
- [CapWords: day streak](https://mobbin.com/screens/e5673646-4d12-4608-9c2a-af50f16b39f6?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `e5673646-4d12-4608-9c2a-af50f16b39f6` Flying confetti, "2 Day streak", "You learned 4 words In total with a 75% rate. Got it! 3 & Needs review 1", **Review Again**, and a month calendar with two days marked.
- [Mimo: Lesson complete](https://mobbin.com/screens/b5772854-5c51-4fca-b828-0df669bfa4d4?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `b5772854-5c51-4fca-b828-0df669bfa4d4` A robot mascot, "Lesson complete! You're one step closer to reaching your goals!", three tiles (12 Exercises, 120 XP earned, 100% Accuracy), a daily goal bar 120/200 XP, **Continue**.

**Pattern.** The streak number large, one or two numbers about today, a next action.

**Recommendation for Pausa**
- Streak, the week strip, one number ("12 phrases saved this week"). A streak counts a conversation, a review or a drill. No XP.

## 4. Progress

**References**
- [Speechify: Statistics](https://mobbin.com/screens/85db90f3-d24c-4c10-8bd9-de8653b486c1?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `85db90f3-d24c-4c10-8bd9-de8653b486c1` "Time Listened" with Week / Month / 6 Months / Year tabs, "39m Daily Average, Goal: 15m", "4h 36m Total", a bar chart with a green goal line, then "Words Listened".
- [Vocabulary: Word stats](https://mobbin.com/screens/ab8cfc23-fe79-4778-84ee-ddc2895aab55?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `ab8cfc23-fe79-4778-84ee-ddc2895aab55` A test-score row, "Your streak" card with the week's checks, four tiles (128 Read, 4 Favorited, 7 Saved, 10 Practices), and "You outrank 4% of learners" with a bell curve and **Practice now**.

**Pattern.** A time chart against a goal, a streak card, a few count tiles.

**Recommendation for Pausa**
- Minutes spoken per day against the goal, conversations by life area, phrases saved, and lifelines per conversation trending down. A level card that says what's needed for the next level.

## 5. Widgets

**References**
- [Speak: widgets](https://mobbin.com/screens/91ee559c-d53f-4bff-b5cd-f853f38cf4c3?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `91ee559c-d53f-4bff-b5cd-f853f38cf4c3` A large "UP NEXT: Arrive and get seated" widget with three rows (Tutor Lesson, Speaking Drill, Tutor Q&A), a medium version with two rows, and a small streak widget "4 days" with S M T W checks and a flame.
- Duolingo's onboarding flow (in [onboarding-and-paywall.md](onboarding-and-paywall.md)) asks to add a streak widget.

**Recommendation for Pausa**
- Small streak + "Practise 2 min"; medium "Today's situation" with Start.

## 6. Settings, subscription and locked states

**References**
- [Speak: Manage Membership](https://mobbin.com/screens/85a90815-c1b0-4f69-9d70-45f93d8fd866?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `85a90815-c1b0-4f69-9d70-45f93d8fd866` "Settings › Manage Membership", a yellow card "Speak Premium Member, Alex4067, Member since Mar 2026, Annual Plan, Cancelled, Expires on March 10, 2026", then rows See All Subscriptions, Get Subscription History, Resubscribe to Speak.
- [Speak: Get Full Access](https://mobbin.com/screens/2642be4f-23ca-4940-a04f-80f42d87c3b8?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `2642be4f-23ca-4940-a04f-80f42d87c3b8` The course path "UNIT 1 New Destinations" with a "Welcome!" card, then an inline card with a crown, "Get Full Access: Get unlimited access to all of Speak lessons" and **Get Premium**, then locked lesson cards.
- Perplexity's voice settings (in [conversation.md](conversation.md)) group voice, subtitles and speaking rate.

**Pattern.** Membership as a card with status and dates; locked content shown, with one inline upgrade card.

**Recommendation for Pausa**
- Pausa Pro card with plan, status and the date; Manage subscription, Restore, Change plan.
- Locked: show scenarios and keep saved phrases and recaps usable; the paywall opens on Start. The daily live limit offers standard voice.

## 7. Privacy and data

**References**
- [Meta AI: Voice activity log](https://mobbin.com/screens/06c56451-7e63-4df5-96ad-cabce73c2c88?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `06c56451-7e63-4df5-96ad-cabce73c2c88` "See, listen to and delete stored recordings and transcripts of stored voice activity… Transcripts for calling and messaging are never stored." A blue **Delete all** button and a list of transcripts with dates.
- [Microsoft Copilot: Privacy](https://mobbin.com/screens/373caae8-42d0-45f5-b69d-431649c7b41c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `373caae8-42d0-45f5-b69d-431649c7b41c` Toggles "Model training on text" (on) and "Model training on voice" (off), "Personalisation" (on), "View, export or delete history", and **Delete my account** with "You'll lose access to your account and all your conversations".
- [Sesame: switching to incognito mode (flow)](https://mobbin.com/flows/53ea086c-7a08-4f75-b915-32c4de72c548?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `53ea086c-7a08-4f75-b915-32c4de72c548` "Miles, Incognito Mode": "Calls made here are never saved or added to memory." with "Start an incognito call" and "Texting is disabled in Incognito Mode".

**Pattern.** Plain statements about what is stored, separate toggles for voice, a history with delete-all, account deletion in the same place.

**Recommendation for Pausa**
- Three plain statements at the top (no voice recordings kept, transcripts on the phone, 30-day server text logs), conversation history with delete, an off-by-default "Help improve Pausa" toggle, export, delete account.

## 8. Languages and level

**References**
- [Babbel: My languages](https://mobbin.com/screens/b99d4fd8-4a1f-43f3-a1df-6a1633fa6e06?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `b99d4fd8-4a1f-43f3-a1df-6a1633fa6e06` "I speak… American English" with a chevron, then "I want to learn" with flag rows (Spanish (Latin America), Spanish (Spain), French…).
- Speak's Language Course and Discord's language list (in [onboarding-and-paywall.md](onboarding-and-paywall.md)).

**Recommendation for Pausa**
- I speak, App language, My level (A1, A2, B1 in plain words), My situations; a prompt to move up when lifelines drop.

## 9. Help, feedback and cancellation

**References**
- [Lime: Ride complete (structure only)](https://mobbin.com/screens/7163b4c1-37e9-40d6-9166-219986336c73?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `7163b4c1-37e9-40d6-9166-219986336c73` "How was your ride?" five stars, "What was the issue?" chips (Overcrowded Parking, Acceleration, Cost, App Bug…), **Submit**.
- [Headspace: Would 50% off help?](https://mobbin.com/screens/c995f167-095b-40b4-b8e1-13e2a3c54cc1?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `c995f167-095b-40b4-b8e1-13e2a3c54cc1` A smiling sun, "Original price $69.99/yr" struck, "Your price $34.99/yr", "Stick with Headspace to get 50% off your subscription for the next year", a note that access continues until a date, **Unlock 50% off** and **Continue with cancellation**.

**Pattern.** Rating then reason chips; a retention offer that shows the access-until date and keeps cancel one tap away.

**Recommendation for Pausa**
- Report chips specific to voice AI (It cut me off, It didn't understand me, A correction was wrong, Too fast, Too hard, Too easy).
- Cancel survey first; offer a discount only for "Too expensive"; congratulate "My English is better now".
