# Mobbin references: Scenarios & practice

Research notes from a Mobbin MCP search pass (iOS), 2026-11-28: the scenario library, briefs, custom situations, characters, free talk, phone calls, pocket cards, saved phrases and speaking drills. The synthesised recommendations live in [../flow-spec.md](../flow-spec.md).

Searches in this area: "roleplay scenario library grouped by real-life situations in a language app", "create your own AI roleplay by describing the situation in a text field", "topic browser with category tabs and scenario cards in a speaking practice app", "saved phrases list with audio play buttons and translations in a language app", "pronunciation feedback after repeating a sentence with words highlighted by accuracy", "listen and repeat exercise with a slow playback button", plus the Sesame flows search.

## 1. Scenario library

**References**
- [Speak: Topics](https://mobbin.com/screens/ac9f3c9b-dbb1-410c-b904-31a617816bec?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `ac9f3c9b-dbb1-410c-b904-31a617816bec` "Community | Topics" tabs, a "Roleplay" filter, a 2-column grid of cards with 3D characters in scenes ("Meet a New Friend", "At a Crêperie", "At a Nike Store", "At a Coffee Shop"), and a floating **+ Create your own** button. Tabs: Home, Free Talk, Review, Challenge, Profile.
- [Vocabulary: Explore topics](https://mobbin.com/screens/f592721a-7312-4d20-8116-e0f961ebf28c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `f592721a-7312-4d20-8116-e0f961ebf28c` Four shortcut tiles (Favorites, Collections, Your own words, History), a section "About ourselves" with illustrated topic cards (Emotions, Human body) with checkmarks, and a floating search field.
- [Alan: Breathing exercises (structure only)](https://mobbin.com/screens/6f628c89-4d9d-45a4-b31b-cc176d549270?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `6f628c89-4d9d-45a4-b31b-cc176d549270` Category rows ("Motivation", "Important event", "Relaxation") of square cards with a duration chip ("1 min") and a heart; "Important event" holds "Before a test" and "Before a date".

**Pattern.** A grid or rows of scene cards with a title and duration; a "create your own" entry on the same screen; search on top.

**Recommendation for Pausa**
- Rows by life area (Health, Home, Food, Work, Money, School, Transport, Safety, Social, Phone) with photo-style cards, English and native titles, minutes and a done check.
- "Prepare for a real conversation" and "Free talk" as two large cards above the rows. Alan's "Important event" row is the right idea for our "Coming up" situations.

**Gaps**
- Speak's cards are cartoon-like 3D characters; nothing adult and photographic for this category came up.

## 2. Scenario brief

**References**
- [Speak: At a Crêperie](https://mobbin.com/screens/8e6149f0-02f6-4b24-b8fa-029f51b26f3d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `8e6149f0-02f6-4b24-b8fa-029f51b26f3d` "Roleplay" header with a Chat mode / Immersive mode toggle, a round character portrait, "At a Crêperie" and a short scene paragraph, a translucent **Tasks** panel with three empty circles ("Ask the waiter for the menu", "Ask the waiter for his recommendation", "Order a Nutella crêpe"), **View phrasebook** and **Start lesson**.
- Speak's Q&A lesson flow (in [conversation.md](conversation.md)) opens with a warm-up section.

**Pattern.** Scene in two sentences, 3 tasks as a checklist, an optional phrasebook, one start button.

**Recommendation for Pausa**
- Same structure, with native text under each task, key phrases with play, and an optional 30-second warm-up.

## 3. Create your own situation

**References**
- [Speak: Create your own lesson](https://mobbin.com/screens/2dbc3eef-819c-4503-9163-6de6fa5ac1bc?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `2dbc3eef-819c-4503-9163-6de6fa5ac1bc` A character portrait, three fields with magic-wand icons: "Your role" ("A coffee shop barista with a secret t…"), "AI's Role" ("A renowned coffee critic."), "Describe the scenario and topic" (a paragraph), a Chat / Immersive toggle and **Start**.

**Pattern.** Three structured fields filled by the user or by AI.

**Recommendation for Pausa**
- One field instead of three: "What's coming up? Tell us in your language", with dictation and example chips. The server writes the roles, tasks and phrases.
- Add a date, so we can remind them the evening before.

**Gaps**
- Speak's form is for invented roleplays. No app frames it as "practise the real conversation you have tomorrow".

## 4. Characters

**References**
- [Sesame: changing AI agent (flow)](https://mobbin.com/flows/78df2155-f1fa-4a90-bef2-720d5ae86b8b?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `78df2155-f1fa-4a90-bef2-720d5ae86b8b` A sheet "Select your agent" over the home: "Charlie: A friendly, straight talker who helps you work things out." with page dots and **Select Charlie**; the home then shows "Charlie" in the top pill.
- [Character AI: Create a Character](https://mobbin.com/screens/ccb530e1-f252-4dee-8b98-e7335416c107?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `ccb530e1-f252-4dee-8b98-e7335416c107` Dark form: a "Voice" row (Sam, play button, **Change**), a "Greeting" text area, "Write for me", "Add New Greeting".
- [Speechify: voices by language](https://mobbin.com/screens/2536e674-d362-41f4-9346-fa5c18b60471?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `2536e674-d362-41f4-9346-fa5c18b60471` Language chips (Français, العربية, Português, हिन्दी, 日本語), then a list of named voices with portraits, a "Premium" tag and "Brasil · Male" or "Portugal · Female".

**Pattern.** A character is a name, one line of personality and a voice sample; accent is a label.

**Recommendation for Pausa**
- 6 characters with a name, one line ("Ana: patient, speaks slowly"), an accent label and a play sample; picked in Free talk and Prepare.

## 5. Free talk and phone calls

**References**
- [Speak: chatting with Tutor (flow)](https://mobbin.com/flows/713a7d7b-ca8f-49e4-8722-d4e9ee07771e?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `713a7d7b-ca8f-49e4-8722-d4e9ee07771e` A text chat titled "Tutor" with a bot avatar, "Tap here to speak!" over a mic button and a "Send a message" field.
- Speak's free-talk flow and Sesame's calling flow (in [conversation.md](conversation.md)) cover open conversation and the phone-call layout.

**Recommendation for Pausa**
- Free talk uses the same conversation screen with topic chips and remembers a few facts between sessions.
- Phone scenarios reuse Sesame's call layout (caller, timer, mute, speaker, end), plus a phone-line filter and a keypad for menus.

## 6. Pocket card

**References**
- Messages' translate sheet (in [conversation.md](conversation.md)) pairs a translation with play, Copy and Add to Favorites.
- [Speak: Saved Lines](https://mobbin.com/screens/226b3b70-10ba-46c6-9acc-b7e7950a16a4?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `226b3b70-10ba-46c6-9acc-b7e7950a16a4` (see section 7).

**Gaps**
- The search "translation shown full screen in large text to show another person" returned no such screen. The full-screen "Show" view is ours to design.

## 7. Saved phrases

**References**
- [Speak: Saved Lines](https://mobbin.com/screens/226b3b70-10ba-46c6-9acc-b7e7950a16a4?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `226b3b70-10ba-46c6-9acc-b7e7950a16a4` "Saved Lines", a search field, "Recent" with rows like "Quelles crêpes vous avez ? 🔊 / What kind of crepes do you have?" and a "…" menu each, and **Review Saved Lines** at the bottom.
- [Babbel: All items](https://mobbin.com/screens/f49fcd5e-25cb-41ba-9646-9a77fe40540c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `f49fcd5e-25cb-41ba-9646-9a77fe40540c` "Review › All items" with stage chips (All, Stage 1, Stage 2, Stage 3), "3 items", **Play all**, and rows with a photo, the word, a speaker, the translation and a bookmark.

**Pattern.** Phrase, speaker, translation, a menu; a single review button.

**Recommendation for Pausa**
- The same list, grouped by scenario, with a source tag (Lifeline, Hint, From a conversation) and **Practise 5 now**.

## 8. Say-it-back and listen-and-repeat

**References**
- [CapWords: phrase card](https://mobbin.com/screens/6a6db198-c314-44a6-bc3d-8d8beac946b8?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `6a6db198-c314-44a6-bc3d-8d8beac946b8` "0 / 5", a card with IPA "/œ̃ kɔʁnɛ də ɡlas/" and a speaker, "un cornet…" and "ice cream cone" in big type, and "Hold to speak → master the word!" above a mic.
- [Headway: Library, Repetition](https://mobbin.com/screens/be1d02b1-0cae-4045-bb28-2fb90803e138?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `be1d02b1-0cae-4045-bb28-2fb90803e138` "Spaced Repetition: Tap to see how it works" with a brain mascot, **Repeat 2 cards** and a "Words" deck tile.
- [Babbel: home](https://mobbin.com/screens/832f5742-a189-409a-8bb1-06f5ed82bb60?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `832f5742-a189-409a-8bb1-06f5ed82bb60` A "Time to review" card ("Review your words and phrases, new and old.") with **Review now**.
- [Duolingo: Max roleplay recording](https://mobbin.com/screens/255e5cef-eff5-49a3-b645-60eeba667138?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `255e5cef-eff5-49a3-b645-60eeba667138` A character at a café, her line "Bonjour, vous voulez prendre le coq au vin ?" with TRANSLATE, and a recording bar with a dotted waveform and a stop button.
- [Duolingo: completing a speaking lesson (flow)](https://mobbin.com/flows/eeed3ac8-ec59-44f8-9758-a08ada0a1063?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `eeed3ac8-ec59-44f8-9758-a08ada0a1063` "Respond in French" with **TAP TO SPEAK**, a sheet "Help us improve your lessons! Anonymously share your speech…" with ALLOW / DON'T ALLOW, and "Lesson complete!" with XP, accuracy and time tiles.
- [Quizlet: Study this one!](https://mobbin.com/screens/609a3ede-102a-42c0-bf90-c216edda5713?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `609a3ede-102a-42c0-bf90-c216edda5713` "Correct answer / You said" layout (also in [conversation.md](conversation.md)).
- Speak's listening drill with "Can't speak now" (in [conversation.md](conversation.md)).

**Pattern.** One card at a time, hold to speak, a check or a "you said" comparison, spaced review entry points on home.

**Recommendation for Pausa**
- Show the native text and ask for the English (production, not recognition); show "We heard: …" with matched words, then Got it / Again; 1, 3, 7, 14-day spacing.
- For repeat drills, mark words heard or not heard instead of a percentage.

**Gaps**
- No screen in the results shows per-word pronunciation highlighting. We use a word-level "heard / not heard" view, which `gpt-transcribe` can support honestly.

## 9. Fixes to work on

**References**
- [Speak: Correction sheet](https://mobbin.com/screens/c7abdc8b-c155-424c-b22c-ac79535784e0?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `c7abdc8b-c155-424c-b22c-ac79535784e0` (also in [conversation.md](conversation.md)): said, better, why, Retry.

**Gaps**
- No app groups a learner's repeated errors across sessions.
