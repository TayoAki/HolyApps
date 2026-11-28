# Mobbin references: Sermon note, transcript, flashcards and review

Research notes from a Mobbin MCP search pass (iOS), 2026-11-28. Mobbin has no faith apps, so these are analog apps that solve the same job. Links open on Mobbin; image links in this file expire after 30 days. The synthesised recommendations live in [../flow-spec.md](../flow-spec.md).

## 1. AI note detail screen

**References**
- [Otter AI: meeting detail, Transcript tab](https://mobbin.com/screens/eb81aa40-a47d-4aff-ba64-0941dd7897f1?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `eb81aa40-a47d-4aff-ba64-0941dd7897f1`. Title, a metadata row (date, "24:34", owner), text tabs Summary, Transcript, AI Chat, Comments, and a docked player with "1x" and 5-second skips.
- [Otter AI: Summary tab](https://mobbin.com/screens/c400fc3b-410a-4d60-9506-3c95b91129ce?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `c400fc3b-410a-4d60-9506-3c95b91129ce`. Checkbox action items with an assignee avatar. An "Ask Otter..." field sits at the bottom where the player was.
- [Fabric: voice note, Summary tab](https://mobbin.com/screens/2b97cdc6-e03e-4811-94a7-1d5c8bf648da?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `2b97cdc6-e03e-4811-94a7-1d5c8bf648da`. Tabs "My notes", "Transcript", "Summary"; bullets, then "Action Items" reading "No action items identified."
- [Beside: summary sheet](https://mobbin.com/screens/9505530d-a164-4173-95ef-97d40634deed?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `9505530d-a164-4173-95ef-97d40634deed`. One scroll: share buttons, an "AI Summary" card, "To-Do List", and a mini player card with "See Transcription".

**Pattern**
Otter, Fabric and [Coursera](https://mobbin.com/screens/f2025259-0409-4494-a732-ee3aaea95127?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) (as a segmented control) put summary and transcript in sibling tabs. Inside the summary, bullets come first and action items after. Beside and [Attio](https://mobbin.com/screens/5214cfb1-0f3a-47c2-be49-2ff2898b007f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) use one scroll of headings instead. Otter shows the player on Transcript and an Ask field on Summary. Beside ends the sheet with a mini player card.

**Recommendation for our sermon-notes app**
- Header: sermon title and one metadata row (date, duration, preacher, church), as in Otter.
- Tabs: Summary, Transcript, Ask, My notes (Otter, Fabric).
- Summary order: Core message, Main points, Scripture, Reflection questions, This week, then a "Review 12 cards" row. My opinion is to make each Scripture reference a chip that opens the verse in a sheet.
- A mini player on every tab (Beside's card, Otter's controls), so a point can be replayed from the summary.
- States: a processing block with one line of copy, like [Notion](https://mobbin.com/screens/3f7d6a14-0672-40c7-8c5f-35c22ed22e01?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)'s "AI will summarize the notes and transcript". Empty sections keep their heading and one line, as Fabric does. My opinion is to show a failed transcription as a banner with "Try again".

**Gaps**
- A progress state during generation: only Notion's copy and [Evernote](https://mobbin.com/screens/4cb35ea6-0f81-4555-bfba-6e38be84ca11?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)'s "Transcribe" button with a spinner came up.
- A failed-transcription error state: not found.

## 2. Transcript synced with audio

**References**
- [Otter AI: transcript during playback](https://mobbin.com/screens/0bfcde88-51e6-414c-b7df-a4c49bd8e953?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `0bfcde88-51e6-414c-b7df-a4c49bd8e953`. "Speaker 1" with a numbered avatar and "0:03". The phrase being spoken has a green background.
- [ElevenReader: read-along](https://mobbin.com/screens/a056a95b-9dba-46c1-bc17-35e379cdcb50?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `a056a95b-9dba-46c1-bc17-35e379cdcb50`. The current sentence sits on light-blue boxes, with the current words darker. Below are 15-second skips and "1x".
- [Brink: podcast transcript](https://mobbin.com/screens/dc4bf431-8eb4-45c6-aa53-fe16e0a95733?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `dc4bf431-8eb4-45c6-aa53-fe16e0a95733`. The current sentence is white and the rest dimmed. It also has "Transcribed with AI", "Resync", Translate and search chips, and a sleep timer.
- [YouTube: transcript sheet](https://mobbin.com/screens/e24a7719-000b-44d2-a50c-3af1d0d99593?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `e24a7719-000b-44d2-a50c-3af1d0d99593`. A blue timestamp column. The current row is bold on a grey band.
- [Apple Podcasts: transcript search](https://mobbin.com/screens/9a3bcdb4-3777-4e38-866c-5243f84eaa7d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `9a3bcdb4-3777-4e38-866c-5243f84eaa7d`. A bottom bar with "1 of 9" and up and down arrows. Each match is boxed in the text.

**Pattern**
The current line is marked by colour while the text stays put: a shaded phrase (Otter, ElevenReader), dimmed surroundings (Brink) or a grey row (YouTube). Timestamps sit in a left column (YouTube, Coursera) or beside the speaker (Otter). [Granola](https://mobbin.com/screens/2ab4ec98-0de2-40ee-87b5-a30d7cbcd58b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) labels speakers with letter avatars. Speed is a text button showing the rate: "1x" in Otter, "1.5x Speed" in [Speechify](https://mobbin.com/screens/da943507-790f-4488-a5c2-34016da8dae7?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp).

**Recommendation for our sermon-notes app**
- Paragraphs grouped by speaker, timestamps in a left column (YouTube). My opinion is to make the whole paragraph the tap target for seeking.
- Tint the sentence being spoken and scroll with it (Otter, ElevenReader). A floating down-arrow button, like the one on [Otter's live transcript](https://mobbin.com/screens/e01cb2e6-b43c-4ccc-8765-9012fde4a1a7?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), brings the user back after they scroll away.
- Player: 15-second skips (ElevenReader), a rate button (Otter), a sleep timer (Brink). Search: Apple Podcasts' bottom bar.
- Live recording: the latest words in grey and earlier ones in black, as [stoic.](https://mobbin.com/screens/f4608b7d-8d4b-4535-9f21-ddb44212a2be?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) shows them.
- States: my opinion is to show a "Transcribing" placeholder under a working player, one line when search finds nothing, and the text alone when the audio is missing.

**Gaps**
- Editing a transcript line or renaming a speaker: not found.
- A speed picker sheet: only speed buttons came up.

## 3. Editing and annotating an AI note

**References**
- [Fable: adding a highlight (flow)](https://mobbin.com/flows/1ffe4ae6-4bb4-4f78-b1e5-cb684a3b3e5f?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `1ffe4ae6-4bb4-4f78-b1e5-cb684a3b3e5f`. Selection menu "React, Tab, Highlight, Discuss". The [next step](https://mobbin.com/screens/6487b41a-21c0-4eb0-aa99-19f8fa11bc93?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `6487b41a-21c0-4eb0-aa99-19f8fa11bc93` adds "Set Color, Share, Delete" and "Add a comment".
- [Matter: adding a note (flow)](https://mobbin.com/flows/a036686e-02ed-48e5-b8c3-b2a745b2470a?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `a036686e-02ed-48e5-b8c3-b2a745b2470a`. Its [Notebook sheet](https://mobbin.com/screens/9f101faf-c885-45fd-86cf-fb072e89d36c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `9f101faf-c885-45fd-86cf-fb072e89d36c` quotes the marked passage above the note field.
- [ClickUp: AI answer with Regenerate](https://mobbin.com/screens/5ff80253-48a3-4c00-bbcf-8673b6010408?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `5ff80253-48a3-4c00-bbcf-8673b6010408`. "Share" and "Regenerate" under the answer, and a field "What would you like AI to do?".
- [Rodeo: edit summary](https://mobbin.com/screens/1d880af0-8f1e-4b42-b815-4a4a415a524c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `1d880af0-8f1e-4b42-b815-4a4a415a524c`. A sheet with Cancel, "Edit summary" and Save around plain text.
- [ABY Journal: guided reflection](https://mobbin.com/screens/5c0e4735-be8c-426b-9e69-83c2c7ca148e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `5c0e4735-be8c-426b-9e69-83c2c7ca148e`. A sentence template with fill-in pills ("thankful", "reason for emotion") and "Finished!".

**Pattern**
Annotation starts in the selection menu, with Highlight as a named item (Fable, [Matter](https://mobbin.com/flows/6b5cd7a5-daa1-4d41-a0a3-59add077542d?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)). Fable keeps colour, share, delete and comment on one screen. Matter opens a sheet for the note. AI rewrite controls sit on the AI block: ClickUp's "Regenerate", the circular arrow in [Craft](https://mobbin.com/screens/9a1e6066-99e8-4b6d-8a95-de973748565e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)'s panel header, and [Deepstash](https://mobbin.com/screens/c139797d-6ce8-4fc1-bf6d-3b38024f8f33?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)'s "Rephrase" and "Enhance" chips with "Apply". [Brainly](https://mobbin.com/screens/f0bc1726-1c0b-4cd1-a94d-c6f58fcda3e7?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) tags AI text "AI Draft" until it is saved.

**Recommendation for our sermon-notes app**
- A "..." menu on each summary section: Edit (Rodeo's sheet), Regenerate, Copy. Regenerate previews the new text with Cancel and Apply, as [Grab](https://mobbin.com/screens/ee95f845-1dc1-4b6c-876b-3b3eff6c4691?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) does.
- Selection menu on Summary and Transcript: Highlight, Add note, Copy, Share (Fable, Matter). My opinion is to add "Make flashcard" so the user's own marks feed the deck.
- Reflection questions are answered in place. [How We Feel](https://mobbin.com/screens/4f9428d2-baba-4e4e-8c72-a5807083f471?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) keeps the answer under its "Reflection" question, and ABY Journal's pills suit short answers.
- States: my opinion is to dim the old text while regenerating, keep it with "Try again" on failure, and confirm before discarding edits.

**Gaps**
- Regenerating one section of a long note: only whole-answer regenerate came up (ClickUp, Craft).
- Version history or undo after an AI rewrite: not found.

## 4. Ask AI about this note

**References**
- [Otter AI: AI Chat sheet](https://mobbin.com/screens/d49ef3f7-5d6c-4aca-93ad-762c25e81b01?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `d49ef3f7-5d6c-4aca-93ad-762c25e81b01`. A question, a bulleted answer, and "Ask Otter..." with an "Exp" chip.
- [Otter AI: suggested prompts](https://mobbin.com/screens/d75bf1eb-c144-49bf-be4b-a0e73d032ac0?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `d75bf1eb-c144-49bf-be4b-a0e73d032ac0`. Prompt cards with sparkle icons, each about past meetings.
- [Brainly: chat scoped to a PDF](https://mobbin.com/screens/c4d4cddc-7a2f-4a46-8085-04db0c25eef4?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `c4d4cddc-7a2f-4a46-8085-04db0c25eef4`. A "Biology.pdf" chip on the message and a removable one in the composer.
- [Mindvalley: chat about a lesson](https://mobbin.com/screens/04f358bd-347f-400a-8b9b-3a4484471e1f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `04f358bd-347f-400a-8b9b-3a4484471e1f`. Lesson card on top, "Here's what you can ask next" chips, and "Ask Eve AI..." with a disclaimer under it.
- [Perplexity: quoted context](https://mobbin.com/screens/181b0438-4252-4c71-a36c-acb69bcda63d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `181b0438-4252-4c71-a36c-acb69bcda63d`. Follow-ups marked "↳" and a quote chip ("café-style") in the composer.

**Pattern**
The entry is either a tab beside Summary and Transcript ([Otter](https://mobbin.com/screens/eb81aa40-a47d-4aff-ba64-0941dd7897f1?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)) or a field on the summary ([Otter](https://mobbin.com/screens/c400fc3b-410a-4d60-9506-3c95b91129ce?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), and "Ask" in [Fabric](https://mobbin.com/screens/2b97cdc6-e03e-4811-94a7-1d5c8bf648da?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)'s bottom bar). Scope shows as a chip (Brainly) or a content card (Mindvalley). Suggestions appear before the first message (Otter) and after answers (Mindvalley, Perplexity).

**Recommendation for our sermon-notes app**
- An Ask tab, plus an "Ask about this sermon..." field on Summary (Otter).
- Empty state: the sermon card and three or four questions generated from it (Mindvalley, Otter), such as "What did the pastor say about forgiveness?"
- A "This sermon" chip (Brainly). My opinion is to let removing it widen the scope to all sermons and general Bible questions.
- Select transcript text, tap Ask, and it lands as a quote chip (Perplexity).
- A disclaimer under the input (Mindvalley). My opinion is to word it as study help that points back to Scripture and the church.
- States: my opinion is to show a typing indicator, an error bubble with "Try again", and a disabled field when offline.

**Gaps**
- Answers that cite tappable transcript timestamps: not found.
- Suggestions generated from one recording: Otter's span all meetings.

## 5. Share and export

**References**
- [Craft: share sheet](https://mobbin.com/screens/5fd074ba-6106-4dd9-95c4-2a1ea74a99f0?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `5fd074ba-6106-4dd9-95c4-2a1ea74a99f0`. Segmented tabs "Share, Publish, Export As, Transfer"; "Publish to the Web" with a preview and "Create Link".
- [Beside: share row](https://mobbin.com/screens/9505530d-a164-4173-95ef-97d40634deed?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `9505530d-a164-4173-95ef-97d40634deed`. Notes, Copy Link, Copy Text, Slack and Invite as round buttons inside the note.
- [Unfold: export](https://mobbin.com/screens/d1c0043f-18aa-452b-9b0e-a627216a8bb8?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `d1c0043f-18aa-452b-9b0e-a627216a8bb8`. "This Page" or "All Pages", then "To device", "PDF", "Other apps".
- [MD Vinyl: share as image](https://mobbin.com/screens/fc1aeece-939e-4f66-ab4f-181da5d1a3bb?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `fc1aeece-939e-4f66-ab4f-181da5d1a3bb`. Card preview, templates A to D, an "Include Link" toggle, "Copy Link", "Save Image".
- [Visible: export file](https://mobbin.com/screens/9554dd1b-8cac-4a0c-9cff-3e446e78001d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `9554dd1b-8cac-4a0c-9cff-3e446e78001d`. "Export CSV" with the iOS share sheet showing the file name and size on top.

**Pattern**
A custom step comes first, then the file goes to the iOS share sheet (Visible, [Buddy](https://mobbin.com/screens/b04ffada-2312-40a9-b8e1-175aef434d10?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)). Craft groups share, publish and export as tabs. Beside puts copy actions on the note. Share as image is a separate composer with templates (MD Vinyl), and [stoic.](https://mobbin.com/screens/438c2e3e-0cfb-4b54-b019-bbe4b2f67db3?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) puts a share icon on its quote card.

**Recommendation for our sermon-notes app**
- A share icon in the note header opens one sheet with tabs Send, Link, Export (Craft).
- Send: Copy summary, Copy transcript, Share as image (Beside's round buttons).
- Export: PDF and Markdown with a scope choice (Unfold). My opinion is to make the scope a set of toggles: Summary, Scripture, Reflection questions, Transcript, My notes.
- Link: a preview and "Create link" (Craft). My opinion is to add Copy link and Stop sharing after it.
- Share as image: pick a quote or verse, a template and the link toggle, then Save image (MD Vinyl).
- Settings: "Export all sermons", handed to the share sheet (Visible).
- States: my opinion is to show "Preparing PDF" progress and a retry toast when a link fails, and to keep Copy working offline.

**Gaps**
- Markdown export: not seen.
- Revoking a public link: not seen.

## 6. Flashcards study session

**References**
- [Quizlet: completing a flashcard set (flow)](https://mobbin.com/flows/6e6d62b6-eadd-492e-86bc-8e893d074802?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `6e6d62b6-eadd-492e-86bc-8e893d074802`. Seven screens from set page to end screen.
- [Quizlet: set page](https://mobbin.com/screens/98362fa0-3d46-424b-88c8-6805491d7f50?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `98362fa0-3d46-424b-88c8-6805491d7f50`. Card carousel, "68 terms", and modes Flashcards, Learn, Test, Match, Blast.
- [Quizlet: card front](https://mobbin.com/screens/80a4c6a5-566b-4005-a227-16ff5eac01e0?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `80a4c6a5-566b-4005-a227-16ff5eac01e0`. "1 / 68", orange and green counters at the edges, "Swipe left to mark Still learning", undo.
- [Quizlet: swiping to Know](https://mobbin.com/screens/5dacac8f-b958-417c-bae8-e70c4ac3273f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `5dacac8f-b958-417c-bae8-e70c4ac3273f`. The card tilts right with a green border and "Know".
- [Quizlet: end of session](https://mobbin.com/screens/20636ebc-0eec-4627-9917-7a9c1dd91f74?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `20636ebc-0eec-4627-9917-7a9c1dd91f74`. "Way to go! You've studied all the terms.", "Practice more", "Take a test".
- [CapWords: review summary](https://mobbin.com/screens/43ae2042-624d-4cd4-805b-13c78b3138af?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `43ae2042-624d-4cd4-805b-13c78b3138af`. "2 Day streak", "Got it! 2" and "Needs review 2", "Review Again", and a calendar.

**Pattern**
The session bar has close, "n / total" and a thin progress line ([Quizlet at 21 / 68](https://mobbin.com/screens/ad4f40a2-d30d-4f74-ad6b-f9c3565a7b18?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)). The hint under the card goes from "Tap the card to flip" ([Quizlet](https://mobbin.com/screens/a6fa907d-6b71-4ae5-89d8-0c67e196bd09?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)) to the swipe instruction. End screens are a celebration with two next steps (Quizlet), a tick or cross per item ([Vocabulary](https://mobbin.com/screens/09632393-abdf-4476-88d9-52fabb059b70?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)), or a ratio with a streak (CapWords, [Vocabulary](https://mobbin.com/screens/ccbbbc71-0862-4b97-9d9c-551f3daf3723?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)). The set page carries "Not studied", "Still learning" and "Mastered" buckets ([Quizlet](https://mobbin.com/screens/439e68be-eb63-4fb8-985a-ab27b24e3ff2?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).

**Recommendation for our sermon-notes app**
- A deck page per sermon (Quizlet): carousel, card count, modes Flashcards, Quiz, Memorize verse, and the three buckets.
- Session: Quizlet's layout, right for "Got it", left for "Review again", plus undo. My opinion is to have the speaker button play the sermon clip for that card.
- Card types: my opinion is to start with three: reference to verse text, main point to explanation, question to answer.
- End: CapWords' "Got it" and "Needs review" split with "Review again", then the missed cards as a list (Vocabulary).
- States: my opinion is to show "Making your cards" while generating, "Create from my highlights" on an empty deck, and a retry on failure.

**Gaps**
- Editing or deleting an AI-generated card: not found.
- A first-run swipe tutorial: not seen.

## 7. Quiz and practice modes

**References**
- [Vocabulary: multiple choice feedback](https://mobbin.com/screens/816622f3-68c5-4ce2-9a55-cf3820b4e07a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `816622f3-68c5-4ce2-9a55-cf3820b4e07a`. The right answer turns green with a tick. A sheet has "That's correct!", "Used in a sentence" and "Next word".
- [Ahead: fill in the blank](https://mobbin.com/screens/12f765b4-92c9-468d-b628-a36845862ace?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `12f765b4-92c9-468d-b628-a36845862ace`. A "RECAP" tag. The placed word leaves a grey slot in the word bank, with "Check" below.
- [Duolingo: form the sentence](https://mobbin.com/screens/06acbeb1-0adc-4a46-8c88-faa24d106899?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `06acbeb1-0adc-4a46-8c88-faa24d106899`. A blank line, word tiles, and "CONTINUE" disabled until filled.
- [Preply: answer feedback](https://mobbin.com/screens/7e66d995-cad6-4fea-b1ac-c9e345f08687?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `7e66d995-cad6-4fea-b1ac-c9e345f08687`. The selected answer and a "Well done!" banner above "Continue".
- [Microsoft Copilot: quiz loading](https://mobbin.com/screens/17855fa2-3bd1-4a62-8506-b290910f6f14?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `17855fa2-3bd1-4a62-8506-b290910f6f14`. "Your quiz is being prepared and will be ready shortly!" over a greyed question and "Start Quiz".

**Pattern**
Answer, check, then feedback in place with the next button (Vocabulary, Preply); Vocabulary adds a usage line. Blanks fill from tiles under the sentence, with the button disabled until done (Ahead, Duolingo, and [Acorns](https://mobbin.com/screens/be40c370-87f2-4894-bd2b-c2112a3a9816?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) with "Tap or drag the term"). Progress is a top bar (Duolingo, Ahead) or "Question 1 of 4" (Acorns). Variations: [Babbel](https://mobbin.com/screens/22c0a95b-e826-4a3f-b82c-ab18906f8c5b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)'s "Attempts 2/3" and "Hint", an "I don't know" answer in [Nibble](https://mobbin.com/screens/b154590d-1c76-43e2-8526-ca68f700e290?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), and a [Nibble](https://mobbin.com/screens/14bf49fd-28c1-4f00-8092-351c5a2a6be9?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) matching exercise.

**Recommendation for our sermon-notes app**
- Sermon quiz: a short multiple-choice quiz on the main points and passages, behind Copilot's preparing state.
- Verse memorization: Ahead's tiles with Babbel's attempts and hint. My opinion is to run rounds that blank more words each time, ending with first letters only.
- Matching: references to verse text (Nibble).
- Feedback: the transcript line goes in Vocabulary's "Used in a sentence" slot. My opinion is to show the right answer and "Add to review" after a miss.
- "I don't know" (Nibble) sends the item to review. The session ends with a score ring ([Vocabulary](https://mobbin.com/screens/ccbbbc71-0862-4b97-9d9c-551f3daf3723?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).
- States: my opinion is to add a retry on generation failure and "Not enough content for a quiz yet" for short sermons.

**Gaps**
- A wrong-answer feedback screen: not in the results.
- Progressive verse memorization: not found.

## 8. Spaced repetition and daily review

**References**
- [Headway: Repetition tab](https://mobbin.com/screens/be1d02b1-0cae-4045-bb28-2fb90803e138?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `be1d02b1-0cae-4045-bb28-2fb90803e138`. Tabs "Summaries 3", "Repetition 2", "Highlights 1", a "Spaced Repetition" banner, and "Repeat 2 cards" above a "Words" deck.
- [Duolingo: Today's review](https://mobbin.com/screens/7bb8916e-d373-43c3-9614-70afaf9abfed?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `7bb8916e-d373-43c3-9614-70afaf9abfed`. A "Unit Rewind" card with "START +20 XP", and a "Mistakes" row with a red "3".
- [CapWords: review entry](https://mobbin.com/screens/82632e2b-07b1-46ea-9e5c-59f917f9fb5b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `82632e2b-07b1-46ea-9e5c-59f917f9fb5b`. "Start Review" with "Review later" under it.
- [Fabric: daily recap](https://mobbin.com/screens/b0de8bea-341f-4846-b4d8-bc73e87331f6?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `b0de8bea-341f-4846-b4d8-bc73e87331f6`. "Wednesday, April 1st summary", "Top highlights", and "Set up Recaps" for email summaries.
- [Babbel: set reminders](https://mobbin.com/screens/f03166f4-4681-41c7-92cc-ed753b0a0b39?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `f03166f4-4681-41c7-92cc-ed753b0a0b39`. Weekday chips, "Same time for selected days", "8:00 AM", "Confirm".

**Pattern**
Review starts from a count: "Repeat 2 cards" (Headway), "Mistakes" with 3 (Duolingo), "For review 20" ([Cleo](https://mobbin.com/screens/55459f0d-6d76-41bc-b1bf-697ad394c16a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), a finance app, cited for structure only). CapWords pairs the start button with "Review later". Fabric shows a daily summary of saved items. [Headway](https://mobbin.com/screens/c391093e-bd2f-4f96-bf71-ffa1ad5d0e45?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) shows a saved word inside its source sentence. Reminders pair a time wheel with days (Babbel, [Calm](https://mobbin.com/screens/6d39ad82-b826-4742-a7cd-a711aafe52a9?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)). [Uxcel](https://mobbin.com/screens/4f92b924-44f1-4ae3-80f7-6ba30a68875b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) asks during onboarding, with "You can always change this later."

**Recommendation for our sermon-notes app**
- Home card: "6 cards due today" with "Start review" and "Later" (Headway, CapWords).
- The review mixes due cards, one saved quote with share and reflect actions ([stoic.](https://mobbin.com/screens/438c2e3e-0cfb-4b54-b019-bbe4b2f67db3?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)'s "Journal About It"), and one reflection question. Cards show the sermon sentence they came from (Headway).
- Finish with CapWords' streak and calendar.
- Reminders: days and time (Babbel), with Uxcel's "change this later" note. My opinion is to ask after the first sermon is processed and default to weekday mornings plus Saturday.
- States: when nothing is due, show "All caught up" with the next review date, like Cleo's locked "Review on Tue 20". My opinion is to send an empty library to Record and show a banner when notifications are off.

**Gaps**
- An Anki-style deck list with due counts per deck: closest was Headway's "Repeat 2 cards".
- Readwise's daily review: not in the results. Fabric's recap was the nearest.
- A notification permission or denied state: not seen.

## Visual references

image_url links expire after 30 days, so download them for the doc.

1. AI note detail
   - `eb81aa40-a47d-4aff-ba64-0941dd7897f1` Otter AI. image_url: https://mobbin.com/api/mcp/short/ULFSk3YY · mobbin_url: https://mobbin.com/screens/eb81aa40-a47d-4aff-ba64-0941dd7897f1?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp
   - `9505530d-a164-4173-95ef-97d40634deed` Beside. image_url: https://mobbin.com/api/mcp/short/aFBEbN74 · mobbin_url: https://mobbin.com/screens/9505530d-a164-4173-95ef-97d40634deed?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp
2. Transcript synced with audio
   - `0bfcde88-51e6-414c-b7df-a4c49bd8e953` Otter AI. image_url: https://mobbin.com/api/mcp/short/BGWB2oc1 · mobbin_url: https://mobbin.com/screens/0bfcde88-51e6-414c-b7df-a4c49bd8e953?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp
   - `9a3bcdb4-3777-4e38-866c-5243f84eaa7d` Apple Podcasts. image_url: https://mobbin.com/api/mcp/short/CN7NIgMy · mobbin_url: https://mobbin.com/screens/9a3bcdb4-3777-4e38-866c-5243f84eaa7d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp
3. Editing and annotating
   - `6487b41a-21c0-4eb0-aa99-19f8fa11bc93` Fable. image_url: https://mobbin.com/api/mcp/short/CIKmeVNp · mobbin_url: https://mobbin.com/screens/6487b41a-21c0-4eb0-aa99-19f8fa11bc93?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp
   - `9f101faf-c885-45fd-86cf-fb072e89d36c` Matter. image_url: https://mobbin.com/api/mcp/short/n8dLbFTE · mobbin_url: https://mobbin.com/screens/9f101faf-c885-45fd-86cf-fb072e89d36c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp
4. Ask AI about this note
   - `04f358bd-347f-400a-8b9b-3a4484471e1f` Mindvalley. image_url: https://mobbin.com/api/mcp/short/AXiktF5C · mobbin_url: https://mobbin.com/screens/04f358bd-347f-400a-8b9b-3a4484471e1f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp
   - `d49ef3f7-5d6c-4aca-93ad-762c25e81b01` Otter AI. image_url: https://mobbin.com/api/mcp/short/eds9XNTO · mobbin_url: https://mobbin.com/screens/d49ef3f7-5d6c-4aca-93ad-762c25e81b01?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp
5. Share and export
   - `5fd074ba-6106-4dd9-95c4-2a1ea74a99f0` Craft. image_url: https://mobbin.com/api/mcp/short/WYfSvpm2 · mobbin_url: https://mobbin.com/screens/5fd074ba-6106-4dd9-95c4-2a1ea74a99f0?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp
   - `fc1aeece-939e-4f66-ab4f-181da5d1a3bb` MD Vinyl. image_url: https://mobbin.com/api/mcp/short/p13GloWs · mobbin_url: https://mobbin.com/screens/fc1aeece-939e-4f66-ab4f-181da5d1a3bb?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp
6. Flashcards study session
   - `5dacac8f-b958-417c-bae8-e70c4ac3273f` Quizlet. image_url: https://mobbin.com/api/mcp/short/clTfjnfR · mobbin_url: https://mobbin.com/screens/5dacac8f-b958-417c-bae8-e70c4ac3273f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp
   - `20636ebc-0eec-4627-9917-7a9c1dd91f74` Quizlet. image_url: https://mobbin.com/api/mcp/short/gYeeCRLW · mobbin_url: https://mobbin.com/screens/20636ebc-0eec-4627-9917-7a9c1dd91f74?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp
7. Quiz and practice modes
   - `816622f3-68c5-4ce2-9a55-cf3820b4e07a` Vocabulary. image_url: https://mobbin.com/api/mcp/short/ocRrcU0p · mobbin_url: https://mobbin.com/screens/816622f3-68c5-4ce2-9a55-cf3820b4e07a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp
   - `12f765b4-92c9-468d-b628-a36845862ace` Ahead. image_url: https://mobbin.com/api/mcp/short/kWktapHu · mobbin_url: https://mobbin.com/screens/12f765b4-92c9-468d-b628-a36845862ace?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp
8. Spaced repetition and daily review
   - `be1d02b1-0cae-4045-bb28-2fb90803e138` Headway. image_url: https://mobbin.com/api/mcp/short/SDMgqlFf · mobbin_url: https://mobbin.com/screens/be1d02b1-0cae-4045-bb28-2fb90803e138?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp
   - `f03166f4-4681-41c7-92cc-ed753b0a0b39` Babbel. image_url: https://mobbin.com/api/mcp/short/cZNsS3kZ · mobbin_url: https://mobbin.com/screens/f03166f4-4681-41c7-92cc-ed753b0a0b39?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp
