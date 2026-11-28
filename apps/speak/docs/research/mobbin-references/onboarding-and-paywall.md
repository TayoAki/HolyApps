# Mobbin references: Onboarding & paywall

Research notes from a Mobbin MCP search pass (iOS), 2026-11-28. Talko isn't on Mobbin; Speak, Duolingo and Babbel are, so they are the primary references. Links open on Mobbin; image links from the tool expire after 30 days. The synthesised recommendations live in [../flow-spec.md](../flow-spec.md). Every item here is saved in the collection "Pausa flows (Talko rival)" with its flow IDs as a comment.

Searches in this area: "language learning app onboarding" (flows), "choose your native language list with flags during onboarding", "microphone access explanation screen before the system permission prompt", "onboarding step asking the user to say a first sentence out loud", "personalized learning plan summary at the end of onboarding", "language learning app paywall with free trial timeline and plan options", "Speak paywall", "one-time discount offer shown after closing the subscription screen", "daily practice reminder setup with time picker in onboarding", "asking for feedback on how the session went with emoji or stars after finishing a lesson".

## 1. Welcome and questions

**References**
- [Speak: onboarding (flow, 25 screens)](https://mobbin.com/flows/77b22c97-2cb0-450b-aa54-d31b96617ec5?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `77b22c97-2cb0-450b-aa54-d31b96617ec5`. A blue "Speak" splash; "👋 Welcome! We have a few short questions to learn about you and your goals. This will help us to build the best study plan for you!" over a circular tutor video with **Start Now**; a notification priming screen "⏰ Great! Want us to help?" with "Not right now" behind the system alert; "How would you rate your Spanish?" with five cards, Level 0 "I know a few words" to Level 4 "I can speak with a native speaker without straining"; and a home "Welcome back Sam Lee" with "Next up in course", a 3-minute video lesson card, **Start a free trial**, "0 days, start a new streak" and "Jump-in lessons". Tabs: Home, Free Talk, Challenge, Profile.
- [Duolingo: onboarding (flow, 24 screens)](https://mobbin.com/flows/7d7aacbe-213b-471e-8b1f-b5b7087bcb65?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `7d7aacbe-213b-471e-8b1f-b5b7087bcb65`. The owl asks "What would you like to learn?" (flag list), "How much Korean do you know?" (five rows with signal-bar icons from "I'm new to Korean" to "I can discuss most topics in detail"), "What's your daily learning goal?" (5, 10, 15, 20 min/day labelled Casual to Intense, button "I'M COMMITTED"), "Where would you like to start?" (Start from scratch, RECOMMENDED / Find my level), "I'll cheer you on from your home screen!" with **ADD WIDGET** / NOT NOW, and "Since you know a few words, let's start at Score 10!".
- [Babbel: onboarding (flow, 28 screens)](https://mobbin.com/flows/78aaba88-e477-4ba8-b178-a7c7ac7bf41e?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `78aaba88-e477-4ba8-b178-a7c7ac7bf41e`. Big multilingual type (Hello, Salut, Hej, Ciao); "Why do you want to learn Dutch?" multi-select with checkboxes including "Live abroad or plan to"; "Which skills would you like to focus on? Select a maximum of 3 skills"; social proof "Join millions of Babbel subscribers, Over 10 million subscriptions sold"; "Sign up for free and start learning" with email and more options.
- [Duolingo: How much French do you know?](https://mobbin.com/screens/ed5fd27f-19fb-48a9-ae0f-4481e5b7671a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `ed5fd27f-19fb-48a9-ae0f-4481e5b7671a` The same signal-bar rows with the second option selected and CONTINUE.

**Pattern.** One welcome screen that says questions are coming (Speak), then single-select level cards with a one-line description each, a multi-select motivation list, and a daily-time question. Babbel caps a multi-select at 3 and says so. Duolingo reacts to an answer ("Since you know a few words…").

**Recommendation for Pausa**
- Welcome with one promise and **Start talking**, no carousel and no tracking prompt.
- Level as four cards in plain words, not CEFR codes; situations as a multi-select capped at 3 with the count in the button; daily time with three options.
- Add the question Talko asks and these apps don't: "How long have you been in the US?"
- React to the situation pick in one line, as Duolingo does.

**Gaps**
- No language app on Mobbin asks about time in a country or upcoming appointments.

## 2. Native language

**References**
- [CapWords: Choose Your Native Language](https://mobbin.com/screens/31d4a598-7837-423a-a23b-0c5a6943ef6b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `31d4a598-7837-423a-a23b-0c5a6943ef6b` A logo, "Choose Your Native Language" in serif type, a list of flag rows (English selected with a black outline, Chinese, English (British), Spanish, Japanese, Korean, German) and a dark **Next** pill.
- [Discord: Language list](https://mobbin.com/screens/446307c6-560b-4469-9fce-5e21c761c7dd?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `446307c6-560b-4469-9fce-5e21c761c7dd` Each row shows the language in its own name in bold and the English name below ("Español / Spanish", "Español, LATAM / Spanish, LATAM"), a flag and a radio button.
- [Speak: Language Course](https://mobbin.com/screens/a34e69ea-dca7-46e4-bc8d-d206080d1e59?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `a34e69ea-dca7-46e4-bc8d-d206080d1e59` Settings screen: "Speak shows you lessons specifically created for your native language." Two rows, "I speak: English" and "I am learning: French", each with a chevron.

**Pattern.** A flag list with one selection and a fixed button. Showing the native name first makes the list readable to someone who doesn't read English well.

**Recommendation for Pausa**
- Native names first with English under them; Español and Português (Brasil) at the top; the rest searchable.
- Switch the interface language the moment Spanish or Portuguese is picked.

**Gaps**
- None of these explain that the language is used for help inside conversations; our screen says so.

## 3. Microphone priming

**References**
- [Spotify: DJ mic priming](https://mobbin.com/screens/0831a00e-8379-44a1-8992-f3e79dcd3cdb?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `0831a00e-8379-44a1-8992-f3e79dcd3cdb` An illustration, "Want DJ to play something? Just ask.", a row "DJ will need mic access: Your microphone will only be on while you're making a music request", a row "You're in control: Your voice data will be used to improve the Spotify experience. You can opt out at any time in Settings", **Continue** and "Not now".
- [Duolingo ABC: Allow speaking exercises](https://mobbin.com/screens/5ac02ec1-67f7-4297-ba40-53d95c97e9a0?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `5ac02ec1-67f7-4297-ba40-53d95c97e9a0` The owl, "Allow speaking exercises: Your little learner will practice reading words and sentences aloud when you allow microphone access and speech recognition. We won't store any voice data!", CONTINUE.
- [Sonos: Allowing microphone access](https://mobbin.com/screens/dd171753-8f72-4edf-bf9b-eb90e13fead7?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `dd171753-8f72-4edf-bf9b-eb90e13fead7` A help sheet listing what the mic is used for, then an orange box "What if I don't allow microphone access?" explaining the manual alternative.

**Pattern.** Say when the mic is on, what happens to voice data, and what the user loses without it, then show the system prompt.

**Recommendation for Pausa**
- "Pausa listens only while you're in a conversation" plus "We don't keep your voice recordings", then the system prompt.
- A denied state with Open Settings and a typing alternative, like Sonos's fallback box.
- A 2-second level check after permission, so no first session starts with a dead mic.

**Gaps**
- No app showed a level check right after permission.

## 4. A voice step inside onboarding

**References**
- [Mindtrip: voice interview intro](https://mobbin.com/screens/175c31a8-920c-4424-8e2f-f2a0174e2aea?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `175c31a8-920c-4424-8e2f-f2a0174e2aea` "Let's talk about how you like to travel." A paragraph on what it will ask, a black **Start voice interview** button with a mic icon, and "Skip interview" at the bottom.
- [Numo: Braindump tasks with your voice](https://mobbin.com/screens/95582ff5-a3fc-456b-9064-a3f31a5255eb?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `95582ff5-a3fc-456b-9064-a3f31a5255eb` A large red record button inside concentric circles, a grey tip "You can mention the time for your task or if it's a routine ;)" and a language chip "English".
- [Sesame: calling an AI agent (flow)](https://mobbin.com/flows/8a613815-7299-4889-9ef6-d15536074324?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `8a613815-7299-4889-9ef6-d15536074324` A beige screen with the agent name "Maya" in a pill, a round call button "Start a call" and a "Send a text" field; "Connecting..."; in-call with a red hang-up, "0:05", mic and speaker; after the call, a 5-star card "Your call with Maya 2m 45s".

**Pattern.** Voice-first products let the user speak during onboarding, with one big control and an easy skip. Sesame ends a call with a summary card that shows its length.

**Recommendation for Pausa**
- Put the free 3-minute conversation (ACT-05) between the quiz and the paywall, with one **Start** and a quiet skip.
- End it on a recap that shows the seconds they spoke, like Sesame's call card.

**Gaps**
- No language app on Mobbin puts a real conversation before its paywall.

## 5. Plan summary

**References**
- [Speechify: finalizing your listening plan](https://mobbin.com/screens/540cc010-4a98-4510-a075-b44abc2464bb?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `540cc010-4a98-4510-a075-b44abc2464bb` "Sam, we are finalizing your listening plan" with rows ticked green (Reading Profile: Work; Main Usage: …), a row at 61% with a progress bar, and a card mid-load "Do you have a learning disability like ADHD or dyslexia?" with No / Yes.
- [Liven: personalized program is ready](https://mobbin.com/screens/73b8df64-3d5e-4f04-9562-01a7e906c079?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `73b8df64-3d5e-4f04-9562-01a7e906c079` Bunting at the top, "Alex Smith, your personalized program is ready!" and five emoji rows ("Up to 5 minutes daily", "Science-based support"), **Continue**.

**Pattern.** A loader that echoes the answers as checked rows with one question mid-way, then a short "ready" list.

**Recommendation for Pausa**
- Tick off level, first situations, partner speed and reminder time; ask "Do you want Pausa to wait longer when you pause?" mid-load.

## 6. Paywall, trial and reminder

**References**
- [Speak: paywall](https://mobbin.com/screens/77414034-af28-4040-ad58-d67ae6ab6718?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `77414034-af28-4040-ad58-d67ae6ab6718` "Join over 5 million users who already learn with Speak!" Two plan cards: Premium ("Billed $129.98 / year, $10.83 / month", checked) and Premium Plus with a BEST VALUE tag ($259.98 / year). Laurels with "4.8 / 5 STARS, More than 140,000 reviews", "✓ No payment due now. Cancel anytime.", **Try for $0.00, then $129.98 per year**, "View More Plans".
- [Speak: trial reminder](https://mobbin.com/screens/bbf327aa-adec-46a7-8fd2-70a2dc7edb38?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `bbf327aa-adec-46a7-8fd2-70a2dc7edb38` "Try the very best of Speak. First week's on us." A bell mascot, "In 5 days, we'll remind you by email that your trial is about to end", small print "Your subscription starts Mar 12, cancel 24 hours before in the App Store", **Continue**.
- [CapWords: paywall](https://mobbin.com/screens/06f156bf-18f7-4bdc-b26c-14bf726efb69?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `06f156bf-18f7-4bdc-b26c-14bf726efb69` "Join CapWords, Make faster progress in Korean". A "Best Value" card "Try it free, $1.67 / Month, Billed S$ 19.98 per year" and a 1 Month card, Restore, Privacy, Terms, long legal text, a gradient **Start 3 days free trial** and "Try 3 days free, then S$19.98/year".
- [Buddy: How your free trial works](https://mobbin.com/screens/d81d0d25-b0c2-4138-a32e-759950886662?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `d81d0d25-b0c2-4138-a32e-759950886662` A timeline header (Today: "Get instant access…") over a sheet with three plans (1 month, 12 months "SAVE 57%" with "7 days free", Unlimited), a box "Try 7-days for free, then $71.98/year. You can cancel anytime." and **TRY FREE & SUBSCRIBE**.

**Pattern.** Yearly first and marked as best value, a weekly or monthly per-unit price on the card, the trial terms in one line under the CTA ("No payment due now"), and a reminder promise. Speak puts the reminder on its own screen with the start date.

**Recommendation for Pausa**
- Yearly $69.99 preselected with "$1.35 a week", Weekly $9.99, both with 3 days free; a dated timeline (Today, Day 2 reminder, Day 3 charge); "No charge today. We'll remind you a day before." under the CTA.
- Show the phrase from their first conversation at the top, so the paywall is about their progress.

**Gaps**
- No paywall referenced the user's own first session.

## 7. Exit offer

**References**
- [Sunlitt: one-time offer](https://mobbin.com/screens/0c960695-73aa-4a20-ac28-86648ddf5246?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `0c960695-73aa-4a20-ac28-86648ddf5246` Dark background, "ONE-TIME OFFER, Save 50% on your first year", $14.98 struck, "$6.98, It's less than $0.58 /month!", "Close this page, and it's gone forever.", **Continue**, "✓ Cancel Anytime".

**Pattern.** One price, the struck original, the per-month equivalent, and a line that it disappears on close.

**Recommendation for Pausa**
- First year $39.99 with $69.99 struck and "77 cents a week". No countdown.

## 8. Reminders

**References**
- [Uxcel: set a daily reminder](https://mobbin.com/screens/c132292c-29be-4abb-97cc-f79c3caacd87?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `c132292c-29be-4abb-97cc-f79c3caacd87` "Start a design learning habit and set a daily reminder. You can always change this later." A single "12:00 PM" field with a chevron, **Save & continue**, "I'll do this later".
- [Babbel: Set reminders](https://mobbin.com/screens/2a6c63e3-9c80-46a1-a5dd-a2e05902411f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `2a6c63e3-9c80-46a1-a5dd-a2e05902411f` "Set regular learning reminders to reach your goal" with day chips, a toggle, a time wheel over "8:00 AM" and **Confirm**.

**Pattern.** One time, optional days, and a "later" link.

**Recommendation for Pausa**
- Default 7:30 pm (after work, *inferred* for our audience), weekday chips, Save and Not now; reminder copy in their language that names a situation.

## 9. Account and rating

**References**
- [Speak: Let's sign you up to continue](https://mobbin.com/screens/3b88f3b6-0b11-48f1-85bf-ab1aebe3bf2e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `3b88f3b6-0b11-48f1-85bf-ab1aebe3bf2e` Continue with Email, Google, Apple, Facebook; Terms and Privacy; "Already have an account? Log in".
- [Liven: Lesson complete with rating](https://mobbin.com/screens/6083e40f-14a7-4c98-94f6-db9baf1bfe0b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `6083e40f-14a7-4c98-94f6-db9baf1bfe0b` A green tree icon, "Lesson complete! Great job completing the lesson…", "Please rate your experience" with five stars (the last a heart-eyes star) and an optional text box, **Continue**.

**Pattern.** Sign-up as a single sheet of providers; rating attached to a completed lesson rather than to onboarding.

**Recommendation for Pausa**
- Accounts optional and offered after the third session; rating asked after a successful conversation, never in onboarding (Talko asks before any use).
