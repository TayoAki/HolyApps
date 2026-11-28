# Mobbin references: Conversation

Research notes from a Mobbin MCP search pass (iOS), 2026-11-28. This is the wedge area: the live voice screen, waiting for the learner, help in their own language, hints, corrections, captions, fallbacks and the recap. Language apps (Speak, Duolingo, Babbel) show the incumbent patterns; voice-AI apps (Sesame, Pi, Google Search Live, Meta AI, Claude) show hands-free patterns. The synthesised recommendations live in [../flow-spec.md](../flow-spec.md).

Searches in this area: "Speak language learning app speaking lesson with microphone", "Speak free talk conversation with AI tutor", "Speak speaking lesson with AI tutor feedback" (flows), "hands-free voice conversation with AI showing live captions of what is said", "language practice chat with a grammar correction shown on the learner's message", "language speaking practice hint sheet suggesting what to say next with translation", "speaking practice session results with fluency score and list of mistakes to fix", "voice call screen showing connection lost and reconnecting state", "Sesame voice call with AI companion" (flows), "speaking speed setting with slider for an AI voice", "press and hold to talk button in a voice chat screen", "listen and repeat exercise with a slow playback button", "translation shown full screen in large text to show another person".

## 1. The live voice screen

**References**
- [Google Search Live: Listening](https://mobbin.com/screens/b1ede01b-db3f-432e-8df6-2c659f1e96eb?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `b1ede01b-db3f-432e-8df6-2c659f1e96eb` White screen, "Listening... Speak now to continue the conversation", a soft orange glow line, a disclaimer, and three round buttons: Mute, Video, Transcript. CC, more and close at the top.
- [Pi: is listening](https://mobbin.com/screens/7f86354d-c06a-4c2f-8396-616c1ac2995c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `7f86354d-c06a-4c2f-8396-616c1ac2995c` "Home chat", "Pi is listening..", green hills, and four round buttons: more, CC, mic, close.
- [WhatsApp Meta AI: voice call](https://mobbin.com/screens/dec0a731-2082-472d-b294-c3503e650710?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `dec0a731-2082-472d-b294-c3503e650710` Black screen, "Meta AI 00:27", blue waveform bars, white captions of the AI's answer fading upward, and a dark bar with keyboard, speaker, mute and a red X.
- [Meta AI: voice orb](https://mobbin.com/screens/a13d716b-b9dc-4775-9934-b5c881b221a3?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `a13d716b-b9dc-4775-9934-b5c881b221a3` A blue and pink orb, "00:17", the answer as captions with a tone tag "[cheerful]", a "Talk or type…" field and a red "Stop" pill.
- [Speak: roleplay (incumbent)](https://mobbin.com/screens/bd1e2ff5-6a71-4579-b3c2-bd86055ef9f5?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `bd1e2ff5-6a71-4579-b3c2-bd86055ef9f5` A 3D-style character in a night street scene, a task pill "Ask the waiter for the menu" with a dropdown, the character's French line in a translucent card with hide-text, translate and stop icons and a flag, a lightbulb and a sparkle button on the right, a big blue mic button and the tutor-bot button.
- [Sesame: calling an AI agent (flow)](https://mobbin.com/flows/8a613815-7299-4889-9ef6-d15536074324?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `8a613815-7299-4889-9ef6-d15536074324` Start a call → "Connecting..." → in-call bar with red hang-up, timer, mic and speaker → star-rating card with the call length.

**Pattern.** Voice-AI apps make the state the whole screen (listening, speaking) with 3 or 4 round controls and captions as an option. Language apps keep the task on screen and the mic as the main control.

**Recommendation for Pausa**
- Voice-AI layout (portrait with a state ring, captions, 3 small controls) plus the language-app task pill at the top.
- No mic button as the main control. The large button is **I'm done**, shown only while the learner is speaking or paused.

**Gaps**
- No language app on Mobbin shows a hands-free conversation.

## 2. Waiting for the learner

**References**
- [Mindtrip: Listening](https://mobbin.com/screens/3022caa7-dc4d-4dcd-962e-76429b77e35b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `3022caa7-dc4d-4dcd-962e-76429b77e35b` A black circle with a waveform icon, "Listening...", the question text below, a progress bar, and "Skip interview".
- Google Search Live and Pi above: calm full-screen "listening" states.

**Pattern.** "Listening" is shown, but never "I'm waiting for you to finish your thought".

**Recommendation for Pausa**
- A ring that fills slowly with "Take your time" during a pause, then a lifeline chip at 6 seconds and a spoken offer of help at 15 seconds.
- A "You cut me off" button on the partner's caption for 5 seconds after it starts speaking.

**Gaps**
- No thinking-time indicator, no "you interrupted me" control and no adjustable patience setting anywhere in the results. This state is ours to design.

## 3. Help in your own language (the lifeline)

**References**
- [Meta AI: Live translation](https://mobbin.com/screens/eb2873d4-983a-4d92-8211-af4da5625271?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `eb2873d4-983a-4d92-8211-af4da5625271` Bubbles that show the original ("How you doing? How's the weather?") over the Spanish translation in bold, and a Spanish reply over its English translation. Bottom: "They speak: Spanish" ⇄ "You speak: English" and **Start**.
- [Meta AI: Speak now / Habla ahora](https://mobbin.com/screens/55a61904-5362-4e9a-b67d-f64d5a976d96?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `55a61904-5362-4e9a-b67d-f64d5a976d96` Live translation listening: "Speak now... / Habla ahora..." in two languages, "They speak Spanish / You speak English", **Stop**.
- [Messages: Translate sheet](https://mobbin.com/screens/79899ce9-2486-4070-a4ec-12dd1fffbfc5?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `79899ce9-2486-4070-a4ec-12dd1fffbfc5` "Detected as English (US)" with the source text, the Indonesian translation in blue with a play button, then Copy Translation, Add to Favorites, Open in Translate, Download Languages.

**Pattern.** Two languages stacked, original in one style and translation in another, with play, copy and save.

**Recommendation for Pausa**
- The lifeline card: the learner's own words on top in grey, the English below in large type, play (slow), and an automatic Saved check.
- Bilingual prompts where it matters ("Stuck? Say it in Spanish" in their language).

**Gaps**
- No app lets the learner speak their language mid-turn and get the English to say back. That is the wedge.

## 4. Hints

**References**
- [Speak: Hints ON](https://mobbin.com/screens/4d5267dc-14e2-41c0-8959-28393a5469f0?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `4d5267dc-14e2-41c0-8959-28393a5469f0` The same roleplay with a "Hints ON" pill and a "Hint" card at the bottom: "Bonjour ! Est-ce que je peux avoir la carte, s'il vous plaît ?" with translate and speaker icons, above the mic.
- [Speak: starting a free talk (flow)](https://mobbin.com/flows/c0e208fa-3747-4cfe-ba5c-c0b8d1fc4053?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `c0e208fa-3747-4cfe-ba5c-c0b8d1fc4053` Community and Topics lists with **Create your own**; Free Talk with the tutor's Spanish line and its English translation, a dashed "Press Record" field with a lightbulb, a "Stuck? Tap for a hint!" tooltip, a cancel X and send arrow after recording; the transcript at the end with "Everything looks good, nice work!".
- [Ahead: reply chips](https://mobbin.com/screens/29b3524d-623e-47bf-a483-96b3100d9ac7?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `29b3524d-623e-47bf-a483-96b3100d9ac7` A chat with the character "Kai", "select all that apply" and four emoji reply chips, above a "START SPEAKING" bar with keyboard and send buttons.

**Pattern.** A lightbulb button and a hint card with translation and audio; some apps show chips you can tap.

**Recommendation for Pausa**
- **Hint** opens 2 or 3 options with English, translation and play; the sheet closes when the learner starts speaking.

## 5. Corrections

**References**
- [Duolingo: Great and Revision](https://mobbin.com/screens/51aeb8a7-4a9a-4f3e-91b4-45a73602fd1f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `51aeb8a7-4a9a-4f3e-91b4-45a73602fd1f` A roleplay transcript where the learner's lines have cards: "Great ✓ Oui, s'il vous plaît" with "You correctly used punctuation with Oui…", and "Revision ✦ Je veux de l'eau" with "Use de l' for uncountable nouns…", each with thumbs down and up.
- [Speak: Correction sheet](https://mobbin.com/screens/c7abdc8b-c155-424c-b22c-ac79535784e0?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `c7abdc8b-c155-424c-b22c-ac79535784e0` Dark sheet of "Correction" cards: what you said in orange ("La crêpe, le fromage, s'il vous plaît."), the better version in green ("La crêpe au fromage…"), a short explanation, and **Retry**.
- [Quizlet: Study this one!](https://mobbin.com/screens/609a3ede-102a-42c0-bf90-c216edda5713?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `609a3ede-102a-42c0-bf90-c216edda5713` A red header with a worried face, the prompt, "Correct answer: epidemic", "You said: pandemic", **Continue**.

**Pattern.** Two lines (what you said, a better way), a one-sentence reason, and a retry or a rating.

**Recommendation for Pausa**
- A small chip under the learner's caption during the conversation, at most one every two turns; the full sheet (said, better, why in their language, play) on tap; thumbs on each.
- Everything else goes to the recap.

**Gaps**
- No app separates "you said it wrong" from "we heard it wrong". Ours offers "That's not what I said" on every correction.

## 6. Captions, translation and slow replay

**References**
- [Speak: completing a Q&A lesson (flow)](https://mobbin.com/flows/eed0e043-6c35-48a6-9a1d-b961328770b7?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `eed0e043-6c35-48a6-9a1d-b961328770b7` Course path with an "Introduce yourself" card and a Speaking Drill popover (play, mic, hint, **Start**); "Meet Someone New, Section 1: Warm-up, QUESTION 1/9" with the tutor's line and speaker, translate and hide-text icons; a hint line "Say, 'Nice to meet you!'"; a check on the learner's answer with retry; "Part 1 of 3 completed!".
- [Duolingo: Tap on a word](https://mobbin.com/screens/3d1e792b-518f-4038-bc2c-30e1a9017893?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `3d1e792b-518f-4038-bc2c-30e1a9017893` "Translate this sentence" with dotted-underlined words and a tooltip "Tap on a word to see its meaning!".
- [Duolingo: Tap what you hear](https://mobbin.com/screens/2be3324f-b03a-42fe-81de-150a9042866b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `2be3324f-b03a-42fe-81de-150a9042866b` A large speaker button and a smaller turtle button for slow audio, word tiles, and "CAN'T LISTEN NOW".
- [Babbel: dialogue](https://mobbin.com/screens/a20f1559-592f-460a-b50e-87f4e9760856?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `a20f1559-592f-460a-b50e-87f4e9760856` Chat bubbles with the Dutch line and the English translation in smaller type under each, **Listen to dialogue** and **Continue**.

**Pattern.** Three icons per line (play, translate, hide), a turtle for slow, tappable words, translation under the line.

**Recommendation for Pausa**
- Replay, slow and translate on the partner's caption; tap a word for its meaning; CC toggle.
- The learner's caption is tappable to fix a mis-hearing.

## 7. Push-to-talk and quiet fallbacks

**References**
- [Claude: Push to talk](https://mobbin.com/screens/f191a932-d66b-4694-9996-84691bab8420?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `f191a932-d66b-4694-9996-84691bab8420` A white screen with a tooltip "Hold to speak, release to send" over a large "Push to talk" pill, a settings gear on the left and an X on the right.
- [Speak: Can't speak now](https://mobbin.com/screens/8a1471fc-b4f0-4bd5-9bef-83969238d426?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `8a1471fc-b4f0-4bd5-9bef-83969238d426` A listening drill with a "Can't speak now" toggle at the top, a card with a green check "Salut ! / Hi!" and **Restart**, "1 of 2", and a player with OFF/CC, back, pause, forward and "1.25x".

**Pattern.** Push-to-talk is a single big pill with one instruction; quiet modes are a toggle at the top.

**Recommendation for Pausa**
- Hands-free by default; **Hold to talk** in settings and in the conversation sheet; **Type** always in the bottom bar.

## 8. Connecting, waiting and errors

**References**
- [Sesame: Connecting](https://mobbin.com/screens/ed737c3b-9af3-4653-90d3-08742af1e144?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `ed737c3b-9af3-4653-90d3-08742af1e144` "Maya" pill, "Connecting...", a red hang-up button, mic and speaker, and a "Send a text" field below.
- [Messages: unavailable](https://mobbin.com/screens/50b4930a-69c8-4511-947c-2852d1db4be7?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `50b4930a-69c8-4511-947c-2852d1db4be7` "Jane Doe is unavailable, FaceTime Video", **Call Again**, **Record Video**, **Close**.
- [Speak: loading reply](https://mobbin.com/screens/81883e53-7189-41c5-aed9-54e104cb493f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `81883e53-7189-41c5-aed9-54e104cb493f` The roleplay with the character's next line and a grey spinner box covering the character while the reply loads.

**Pattern.** A "Connecting..." line with hang-up always visible; a failure screen with retry and close; a spinner during the reply.

**Recommendation for Pausa**
- "Connecting…" with hang-up and "Type instead"; "Still thinking…" after 5 s; a retry once at 10 s; "Connection lost. Your conversation is saved." with Reconnect or recap; "Use standard voice" as the escape on every error.

**Gaps**
- No reconnect-with-context state in the results.

## 9. Voice and speed

**References**
- [Pi: Voice settings](https://mobbin.com/screens/c01222d5-3511-4da9-9c6e-3022224f3276?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `c01222d5-3511-4da9-9c6e-3022224f3276` "Playback speed" as a stepped track (0.5x, 0.75x, 1x Normal, 1.25x, 1.5x) and "Choose a voice for Pi" as a grid of 8 voices.
- [Perplexity: Voice settings](https://mobbin.com/screens/6152580f-fa86-4874-b466-a6a6e5890bd2?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `6152580f-fa86-4874-b466-a6a6e5890bd2` A voice list with play buttons, a "Subtitles: See the response transcript" toggle, an "AI speaking rate" slider at 1.0x, and **Save**.

**Pattern.** Speed as a few named steps, voices as a list with samples, subtitles as a toggle.

**Recommendation for Pausa**
- Speed (Slower, A bit slower, Normal), **Wait for me** (Normal, Longer, Longest), Corrections (During, Only in recap), Captions, Hands-free or Hold to talk.

## 10. Recap

**References**
- [Duolingo: Review your Roleplay feedback](https://mobbin.com/screens/35a6f682-bab6-4fc2-be70-b5fa58792795?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `35a6f682-bab6-4fc2-be70-b5fa58792795` "KEY TAKEAWAY: For uncountable nouns in French, always use 'de l''" with a rule card, then the transcript with Great cards and **CONTINUE**.
- [Vocabulary: Your results](https://mobbin.com/screens/2228254f-9ef2-457c-97cc-8545678fc17d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `2228254f-9ef2-457c-97cc-8545678fc17d` "Want to practice these words more? Add them to favorites or to your collections", then a list of words with ✓ or ✗, a speaker icon, the definition, a heart and a bookmark.
- Speak's free-talk flow (above) ends with "Everything looks good, nice work!" and a line-by-line transcript with bookmark icons.

**Pattern.** One takeaway first, then the transcript with feedback, and a way to keep items.

**Recommendation for Pausa**
- Tasks done and seconds spoken first (instant), then "Phrases you needed" (already saved), then up to 3 fixes, then one or two specific wins; **Practise these phrases**, **Try again**, **Done**.
