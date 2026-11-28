# Mobbin references: Handing off a task and running it

Research notes from the Mobbin MCP pass (iOS unless marked web), 2026-11-28. Manus is on Mobbin and is WorkBuddy's closest rival, so its screens are direct references; the rest are analogs. The synthesised recommendations live in [../flow-spec.md](../flow-spec.md) (ASK-01 to ASK-07, RUN-01 to RUN-10).

## 1. The composer

**References**
- [Manus: new task](https://mobbin.com/screens/076c5495-0a54-467a-82ea-defe2c64c016?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `076c5495-0a54-467a-82ea-defe2c64c016`. "Manus 1.6 Max" model menu in the header, a "3078" credits pill, "What can I do for you?", an "Explore what's in Manus Pro" chip, and a composer with +, a Gmail "+2" connector chip and send.
- [Manus (web): home](https://mobbin.com/screens/ffeccecc-2588-4e0d-a2ca-603a54e65aaa?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `ffeccecc-2588-4e0d-a2ca-603a54e65aaa`. Composer with chips (Create slides, Build website, Develop apps, Design, More), "Connect your tools to Manus", a credits pill and an account menu with Add credits.
- [Gemini: where should we start?](https://mobbin.com/screens/8cb0be56-3634-46eb-bc04-7fd121164726?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `8cb0be56-3634-46eb-bc04-7fd121164726`. Three chips (Create image, Create music, Help me learn), an attachment chip in the composer, a "Fast" pill, mic and send.
- [Meta AI: home](https://mobbin.com/screens/66d46b60-2981-4ef0-94d8-47b666468e04?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `66d46b60-2981-4ef0-94d8-47b666468e04`. "What are you thinking this afternoon?" with five suggestion rows that have thumbnails, a composer with +, Fast, mic and voice.
- [Tiimo: at your service](https://mobbin.com/screens/0640ab8f-9dbf-4612-8f3f-7295bd697ec6?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `0640ab8f-9dbf-4612-8f3f-7295bd697ec6`. Two rows of chips, "Ask anything", an ENGLISH language pill and a Speak button.

**Pattern.** A centered question, a composer with +, mic and a mode pill, and chips near the box. Manus is the only one with a credits balance in the header.

**Recommendation for Offload**
- Composer at the top of Home, chips from the user's work type under it, credits pill top right (ASK-01, ACC-02).

## 2. Attachments

**References**
- [Claude: add to chat](https://mobbin.com/screens/b5f09526-d0a5-41ba-b25b-e385ff3bbe08?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `b5f09526-d0a5-41ba-b25b-e385ff3bbe08`. Camera tile and recent photos, All photos; rows Add files, Add to project (Meal plan), Tool access (Auto); a Web search toggle; Connectors.
- [ChatGPT: attach sheet](https://mobbin.com/screens/161451c9-1525-49cf-acbd-54ca75b43187?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `161451c9-1525-49cf-acbd-54ca75b43187`. Camera and photo strip, then rows with subtitles: Create image, Thinking, Deep research ("Get a detailed report"), Web search, Add files ("Analyze or summarize"), Quizzes, Explore apps.
- [Manus: attach sheet](https://mobbin.com/screens/98127e4b-694d-4bb3-b679-94bf101931a4?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `98127e4b-694d-4bb3-b679-94bf101931a4`. "Limited photos access", Camera and Image tiles, a photo strip, rows Add files, Build website, Develop apps, Create slides and Create image with a model tag.
- [v0: add to chat](https://mobbin.com/screens/e3a09d77-f1fb-4ee3-8dd4-67cd0aeae80f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `e3a09d77-f1fb-4ee3-8dd4-67cd0aeae80f`. Camera, Photos and Files tiles; New Chat, Import from GitHub; Model row; Add MCP.
- [X/Grok: attached PDF in the composer](https://mobbin.com/screens/1449c0f8-2273-46e9-a846-3fa1430c0207?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `1449c0f8-2273-46e9-a846-3fa1430c0207`. A PDF thumbnail with an X above the prompt, quick-action cards, an Auto pill at the top.
- [Bevel: attach sheet](https://mobbin.com/screens/efae6d6f-221b-4aa4-8c4b-cb70423c12f5?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `efae6d6f-221b-4aa4-8c4b-cb70423c12f5`. Photo strip; Add files, Check-in ("Create a scheduled check-in"), Screen Context, Log food.

**Pattern.** A bottom sheet with camera and recent photos on top and labelled rows below. Attachments sit as chips or thumbnails inside the composer with a remove button.

**Recommendation for Offload**
- Camera, photos, Files, Paste a link and Scan a document in one sheet; chips with upload progress in the composer (ASK-02).

**Gaps**
- No reference showed a document-scan row in an AI composer.

## 3. Voice

**References**
- [Slack: recording an audio clip](https://mobbin.com/screens/24301e6f-0a19-4840-9750-173f971a38a9?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `24301e6f-0a19-4840-9750-173f971a38a9`. A bar with X, waveform, 0:02 and a blue check.
- [DeepSeek: hold to talk](https://mobbin.com/screens/c1dd1733-75df-4719-91fb-54cb511d260d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `c1dd1733-75df-4719-91fb-54cb511d260d`. "Release to send, slide up to cancel" with a waveform over the empty home.
- [Klook: hold to talk](https://mobbin.com/screens/da58d879-b608-4931-a4e9-7869a48979b0?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `da58d879-b608-4931-a4e9-7869a48979b0`. The same pattern in a large purple circle.
- [Speak: voice input](https://mobbin.com/screens/b2f18e4f-b179-4687-9786-c9aa9ec0ece6?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `b2f18e4f-b179-4687-9786-c9aa9ec0ece6`. A dotted level line, a red X and a big blue send arrow.

**Recommendation for Offload**
- Tap to record into a bar with cancel and confirm, text lands in the field for editing; long-press for hold-to-talk (ASK-03).

## 4. Mode and model picker

**References**
- [Claude: select model](https://mobbin.com/screens/fa4512d1-e46f-434d-8c89-9e83a3d0e090?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `fa4512d1-e46f-434d-8c89-9e83a3d0e090`. Rows with a name and a one-line use ("For complex tasks", "Most efficient for everyday tasks", "Fastest for quick answers"), a Pro badge, a greyed "Currently unavailable" row, an Extended toggle and More models.
- [Grok: mode popover](https://mobbin.com/screens/a2965031-64bf-4d8d-8116-c323b0c46c95?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `a2965031-64bf-4d8d-8116-c323b0c46c95`. Heavy, Expert ("Thinks hard"), Fast, Auto ("Chooses Fast or Expert") with a check mark.
- [v0: model popover](https://mobbin.com/screens/31f252d2-4fff-4189-94f9-05109632877a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `31f252d2-4fff-4189-94f9-05109632877a`. v0 Auto ("Auto-picks best model"), Mini ("Lightning fast"), Pro ("Speed and intelligence"), Max, Max Fast ("2.5x faster").
- [Perplexity: models](https://mobbin.com/screens/b8f4ebc1-c7ef-487c-b7e0-85074e19565f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `b8f4ebc1-c7ef-487c-b7e0-85074e19565f`. Best, then named models with max and New badges, a "With thinking" toggle under the selected one.
- [ElevenLabs: model cards](https://mobbin.com/screens/08d43ace-8945-4931-a825-6b2e91b390a8?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `08d43ace-8945-4931-a825-6b2e91b390a8`. Cards tagged "High quality" and "50% Cheaper".

**Pattern.** The friendliest pickers describe outcomes (fast, careful) and keep an Auto option on top. Only ElevenLabs states a relative cost.

**Recommendation for Offload**
- Auto, Fast, Best with a relative cost hint on each row; remember the choice (ASK-04).

## 5. Templates and starters

**References**
- [ChatGPT: GPTs](https://mobbin.com/screens/2fee2596-d692-458f-9c36-100a3e4f5eee?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `2fee2596-d692-458f-9c36-100a3e4f5eee`. Category chips (Top Picks, Images, Programming…) over a numbered list with icon, name, a two-line description and "By <author>".
- [Gemini: Gems](https://mobbin.com/screens/a4ecf184-8fba-4d10-b43c-23490bdc2a0e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `a4ecf184-8fba-4d10-b43c-23490bdc2a0e`. All Gems / Your Gems / By Google tabs; rows with a coloured icon, a name and one line.
- [Fabric: your actions](https://mobbin.com/screens/2b91f9e7-520d-48fc-b604-c3cc1628d270?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `2b91f9e7-520d-48fc-b604-c3cc1628d270`. "Create a new Action"; two-column cards ("/ Summarize", "/ List points") that show the prompt text.
- [Base: chat with AI agents](https://mobbin.com/screens/a3fd65a5-dbe5-4033-9fd8-a69ea8e40b5e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `a3fd65a5-dbe5-4033-9fd8-a69ea8e40b5e`. Horizontal agent cards with a name and one-line purpose.
- [Manus: template chip on a task](https://mobbin.com/screens/61020e0d-0c5b-4cc4-a5f4-5a2f33198a43?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `61020e0d-0c5b-4cc4-a5f4-5a2f33198a43`. "Slides (Cerulean)" chip above the prompt, then checked steps with tool chips.

**Pattern.** Galleries are lists with category chips; the item's promise is one line. None show the output files or a typical cost on the card.

**Recommendation for Offload**
- Template rows that show the output chips (XLSX, PDF) and "~10 credits", plus "Use a sample" (ASK-05, ACT-06).

## 6. Getting things in from outside the app

**References**
- [Manus: Mail Manus (flow)](https://mobbin.com/flows/cb7e118d-f8c2-408b-bb91-915450577ef3?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `cb7e118d-f8c2-408b-bb91-915450577ef3`. Profile sheet, then "Mail Manus" with a personal task address, Workflow email, Approved senders, and an Inbox tab ("No emails yet").
- [Blackbird: system share sheet (structure only)](https://mobbin.com/screens/86b8f2db-1535-45ef-ace9-3a49f6fbf59b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `86b8f2db-1535-45ef-ace9-3a49f6fbf59b`. App row (AirDrop, Mail, Matter, mymind) and actions (Copy, New Quick Note, Save to Files).

**Recommendation for Offload**
- Share extension with a small composer and suggested actions per file type (ASK-06); P2 email-in and a desktop upload link (ASK-07).

**Gaps**
- Mobbin returned no share-extension composer for an AI app (search 31).

## 7. Plan before the run

**References**
- [Manus: running task](https://mobbin.com/screens/59294d00-2e82-406d-a422-a8efa4cd10ab?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `59294d00-2e82-406d-a422-a8efa4cd10ab`. A plan paragraph ("I'll generate 50 creative poster designs… compile all the images into a ZIP"), step 1 checked with detail, step 2 a hollow circle, "Thinking", a bottom card with the current step and 00:16, a stop button.
- [Me+: creating a new task with AI (flow)](https://mobbin.com/flows/9dfe5bb4-1d31-44ed-bc03-e9414180b8df?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `9dfe5bb4-1d31-44ed-bc03-e9414180b8df`. "Your schedule is ready!" card with the plan's items and "Repeats every week on…", then Add to my schedule / Help me edit it / Discard plan.
- [Mimo: building with credits shown](https://mobbin.com/screens/bbdd642e-f639-4c04-bfe8-a8b22cfd0bc2?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `bbdd642e-f639-4c04-bfe8-a8b22cfd0bc2`. Current-step card ("Read site.webmanifest"), a "10 Credits" pill above the composer, "Basic model" selector.
- [Airtasker: posting a task (flow, structure only)](https://mobbin.com/flows/f9fb3893-b717-4c6d-8260-9cd0d01eb4ee?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `f9fb3893-b717-4c6d-8260-9cd0d01eb4ee`. A human-task marketplace that asks what, when, photos and budget, then shows "Task details" with the price on top. Not saved to the collection; cited only as structure.

**Pattern.** Agents start straight away (Manus). Planner apps show a card to accept, edit or discard first (Me+). Nobody shows a cost estimate before an AI task starts.

**Recommendation for Offload**
- A plan sheet with steps, files, time and a credit range, Start and Edit plan (RUN-01). This is the gap the wedge fills.

## 8. Live steps

**References**
- [Manus: steps with tool chips](https://mobbin.com/screens/61020e0d-0c5b-4cc4-a5f4-5a2f33198a43?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `61020e0d-0c5b-4cc4-a5f4-5a2f33198a43`. Checked step titles with a description, tool chips ("Searching bunny rabbit facts…", "Searching images…"), and a "Deliver the final presentation to user" card at the bottom.
- [Perplexity (Computer): parallel steps](https://mobbin.com/screens/70c2d0ff-7e27-41db-9f2a-1dcdd3a4b43b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `70c2d0ff-7e27-41db-9f2a-1dcdd3a4b43b`. The prompt with "Show more", a "Running tasks in parallel" tree (Loading skill research-assistant, Loading skill office/pdf), step rows with icons, "Now I have enough data to build the comprehensive PDF".
- [ChatGPT (Codex): working for 21s](https://mobbin.com/screens/fee76439-e4ce-4ff1-88fb-5f50a6bdf114?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `fee76439-e4ce-4ff1-88fb-5f50a6bdf114`. "Working for 21s", a collapsible "Listed files and ran 2 commands" group, a Follow up composer with stop.
- [Linktree: analysis checklist](https://mobbin.com/screens/6874265f-7b92-463b-9c84-1bd1a899fe88?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `6874265f-7b92-463b-9c84-1bd1a899fe88`. Done circles and spinning circles (Loading your links, Fetching your analytics, Checking your social integrations, Loading your account details).
- [Muse: in-progress sheet](https://mobbin.com/screens/e1abc323-7bcd-408e-b883-5ddb143b7b06?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `e1abc323-7bcd-408e-b883-5ddb143b7b06`. "In progress" badge, title, subtitle, time; MAIN list with a green check row and its result line, an orange ring "Running: Updating browser task" with "In progress" under it, "Working".
- [Bevel: thought steps then a result card](https://mobbin.com/screens/190268cc-f8d8-4ad6-aa2f-af64e5fd7177?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `190268cc-f8d8-4ad6-aa2f-af64e5fd7177`. "Thought for 8 seconds", five step rows, a result card "30-Minute Full Body Foundation, 8 exercises, 18 sets".
- [GitHub: queued agent session](https://mobbin.com/screens/153f6ad3-2b60-4ec8-a4db-95bda54c5b23?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `153f6ad3-2b60-4ec8-a4db-95bda54c5b23`. "Created just now · 1 session", a collapsible task row with a clock and "Queued…", a Follow up field.

**Pattern.** Steps as rows with three states (pending, running, done), expandable tool calls, an elapsed timer, and a final "deliver" step.

**Recommendation for Offload**
- Plan steps become live rows with a one-line detail and a heartbeat; "Still working on step 3" after 30 s of silence (RUN-02).

## 9. Running in the background

**References**
- [Cursor: Live Activity](https://mobbin.com/screens/f006d2ae-c165-4c39-b4a0-a9c901d02826?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `f006d2ae-c165-4c39-b4a0-a9c901d02826`. "Working" with 0:18, the task title, and repo and branch in the footer.
- [Granola: Live Activity](https://mobbin.com/screens/31f7fe7c-6dba-4732-b02a-7ec9ed9aa195?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `31f7fe7c-6dba-4732-b02a-7ec9ed9aa195`. "Taking notes… 1:26" with camera and End.
- [Zomato: Live Activity (structure only)](https://mobbin.com/screens/99dbb4c9-6b6a-427c-8917-0551486bfe8c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `99dbb4c9-6b6a-427c-8917-0551486bfe8c`. "Collecting your order", "Arriving in 7 mins", a three-stage track.
- [Character AI: close while generating](https://mobbin.com/screens/b20bd436-818d-4460-8990-8e3cd7cb1e59?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `b20bd436-818d-4460-8990-8e3cd7cb1e59`. "You can close this while it's generating" and "Once completed, you'll receive a notification", "Queued for generation…".
- [Muse: working pill](https://mobbin.com/screens/65cf51b5-b209-4154-a26b-f724b876cc4c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `65cf51b5-b209-4154-a26b-f724b876cc4c`. "Kit is working" under the avatar over the conversation.

**Recommendation for Offload**
- Live Activity with title, "Step 2 of 4 · <step>", timer and a stage bar; "Needs your answer" state; "You can lock your phone" line on the task screen (RUN-03).

## 10. Questions and approvals

**References**
- [ChatGPT (Codex): approval](https://mobbin.com/screens/760a26c6-bcae-480a-8757-7e58d975ea7b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `760a26c6-bcae-480a-8757-7e58d975ea7b`. Header shows the Mac ("…MacBook-Pro.local"); "Working for 13s", a "Pursuing goal 12s" pill; sheet "Do you want to allow me to inspect your macOS Trash before emptying it?" with the command in a mono box, Approve, Always approve, Deny, and "Tell Codex what to do".
- [Grok Bot: lettered options](https://mobbin.com/screens/835891dd-01b9-479b-8f61-77d20dbbce0f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `835891dd-01b9-479b-8f61-77d20dbbce0f`. A file chip, "Want me to tweak this…?" with one confirm row "This works ✓", then "Want a Sunday nudge…?" with A Remind me Sundays, B Just this once, C Something else for now.
- [Saturn Calendar: adding an event in chat (flow)](https://mobbin.com/flows/e88f1622-ba5c-4273-8932-9a434fe7d5ba?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `e88f1622-ba5c-4273-8932-9a434fe7d5ba`. After the event card, "Want me to make it a weekly thing?" with "Yes, every week" and "No, just this time".
- [SHEIN: confirm card (structure only)](https://mobbin.com/screens/3397c1eb-98a4-4ec7-8721-9d54db6de531?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `3397c1eb-98a4-4ec7-8721-9d54db6de531`. "Please confirm your shipping address" with the order and address, Confirm and Edit.

**Pattern.** Approvals name the action in a full sentence, show the exact thing that will happen, and offer approve, deny and a way to redirect. Questions come as tappable options.

**Recommendation for Offload**
- Pinned question and approval cards on the task screen, the same cards in Home → Needs you, push actions, and a default after 30 minutes for questions (RUN-05, RUN-06). No "Always approve" for spending.

## 11. Stop, errors and follow-ups

**References**
- [Cursor: archive this agent?](https://mobbin.com/screens/4d75fc8f-0ad0-4553-b6a9-2fca6ca0ad2d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `4d75fc8f-0ad0-4553-b6a9-2fca6ca0ad2d`. Two-button alert over a result with a Changes list.
- [Bevel: something went wrong](https://mobbin.com/screens/ce3d6d39-0356-43a0-be24-cd8bcf302c6f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `ce3d6d39-0356-43a0-be24-cd8bcf302c6f`. Inline "We couldn't load this right now. Please check your connection and try again." with a Retry pill; the composer stays usable.
- [DoorDash Dasher: let's give that another try](https://mobbin.com/screens/a8008758-8d21-4272-ab34-7dcf4fbf485d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `a8008758-8d21-4272-ab34-7dcf4fbf485d`. A checklist of what to fix before Retry.
- [Oura: can't load chat](https://mobbin.com/screens/9dbf6e35-9643-449f-9d0f-c89cc6248a49?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `9dbf6e35-9643-449f-9d0f-c89cc6248a49`. Full-screen "Wait a moment and try again." with Try again.
- [v0: deployment error (anti-pattern)](https://mobbin.com/screens/63640548-4dd7-4a66-b9a3-48e8b0a5328c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `63640548-4dd7-4a66-b9a3-48e8b0a5328c`. Shows "Not Found. [object Object]." to the user.
- [Manus (web): suggested follow-ups](https://mobbin.com/screens/e9e539af-f2c1-46e8-893d-c2d39082600b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `e9e539af-f2c1-46e8-893d-c2d39082600b`. Under the result: "Suggested follow-ups" rows (presentation script, slides, webpage).
- [ChatGPT: tappable next actions](https://mobbin.com/screens/4ded3b23-86cc-49f2-9fcc-c156c515156e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `4ded3b23-86cc-49f2-9fcc-c156c515156e`. A file tile, then a reply with dotted actions (summarize it, turn it into study notes, make flashcards, quiz you) and an action row.

**Recommendation for Offload**
- Stop with "deliver what's done", failures with a cause sentence, an automatic refund and cause-specific buttons, three suggested follow-ups under every result (RUN-07, RUN-08, RUN-09).

**Gaps**
- No reference showed a refund confirmation after a failed AI task. Manus's ledger shows a deleted task at "+0" but no refund row.

## 12. Replay of what the agent did

**References**
- [Manus: Manus's computer (flow)](https://mobbin.com/flows/52c9496e-4e6c-491c-a185-16d1a646b771?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `52c9496e-4e6c-491c-a185-16d1a646b771`. A task step with generated images, then "Manus's computer": file path, the image, "Manus is using Media viewer", a scrubber, previous/next and "Jump to live".
- [Muse: AI agent (flow)](https://mobbin.com/flows/e2e83b76-ab77-401f-852d-2d4518045326?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `e2e83b76-ab77-401f-852d-2d4518045326`. An activity list with outcome lines ("Comparison not completed; no options or artifact", "Interrupted", "Asked for confirmation…") and red unread dots; a "2 browser tasks" list; a "Daily Gmail morning summary · Scheduled task" card.

**Recommendation for Offload**
- P2 timeline of tool calls with sources and excerpts; no screen replay because we don't drive a screen (RUN-10).
