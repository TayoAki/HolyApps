# Mobbin references: Deliverables, the task list, files and schedules

Research notes from the Mobbin MCP pass (iOS unless marked web), 2026-11-28. The synthesised recommendations live in [../flow-spec.md](../flow-spec.md) (OUT-01 to OUT-06, TASK-01 to TASK-03, AUTO-01, AUTO-02).

## 1. The result at the end of a task

**References**
- [Manus (web): document result](https://mobbin.com/screens/e9e539af-f2c1-46e8-893d-c2d39082600b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `e9e539af-f2c1-46e8-893d-c2d39082600b`. A "Meeting Summary" document card rendered inline, "Task completed" with a check, "How was this result?" with five stars, "Suggested follow-ups", and a collapsed step chip "Deliver summary to user 3/3".
- [Manus (web): slide result with rating](https://mobbin.com/screens/e47673eb-4ae7-4313-af97-5a7461b8f366?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `e47673eb-4ae7-4313-af97-5a7461b8f366`. A slide cover preview, stars, an optional comment box, "Help Manus improve with my feedback", Skip comment and Submit.
- [Bevel: result card](https://mobbin.com/screens/190268cc-f8d8-4ad6-aa2f-af64e5fd7177?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `190268cc-f8d8-4ad6-aa2f-af64e5fd7177`. After "Thought for 8 seconds", a tappable card with an icon, a title and "8 exercises, 18 sets".
- [Grok Bot: file chip](https://mobbin.com/screens/835891dd-01b9-479b-8f61-77d20dbbce0f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `835891dd-01b9-479b-8f61-77d20dbbce0f`. "week-meal-prep.md 3.1 KB" chip in the reply, then a follow-up question.

**Pattern.** The best agents end with the artifact itself (preview card or chip), a done marker, a rating, and next steps.

**Recommendation for Offload**
- A result card with a page-1 preview, name, size, a one-line headline, Open, Share and Ask for changes; stars underneath (OUT-01).

## 2. Viewing files

**References**
- [Freeform: PDF viewer](https://mobbin.com/screens/d767e9ff-9188-4300-acd8-e76760fb0a25?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `d767e9ff-9188-4300-acd8-e76760fb0a25`. File name with a chevron ("PDF_File.pdf"), a page pill "1 of 1", and a bottom bar with •••, Preview and Share.
- [Satispay: export](https://mobbin.com/screens/0f78d64c-f57e-4c3e-839c-6b022bff3440?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `0f78d64c-f57e-4c3e-839c-6b022bff3440`. Page pill "1 of 2", then stacked Share, Download and Print buttons.
- [Withings: review your report](https://mobbin.com/screens/dd65c67f-9b15-41fa-8e33-6c7fe30a70c6?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `dd65c67f-9b15-41fa-8e33-6c7fe30a70c6`. "Here's what you will be sharing. Tap to zoom in." over a page preview, Close and Share.
- [PayPal: form preview](https://mobbin.com/screens/1d780c72-a592-49c0-9c7a-6762f7ee6de8?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `1d780c72-a592-49c0-9c7a-6762f7ee6de8`. Document preview, "Email Your Form" as the primary, "Download form" as a link, share icon at the top.
- [Linktree: file card](https://mobbin.com/screens/1556454c-72a0-4899-b19f-be47547b3bf5?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `1556454c-72a0-4899-b19f-be47547b3bf5`. "PDF File · Document" sheet with a page preview, View, share and close.

**Recommendation for Offload**
- Full-screen viewer with the name, a page pill, pinch zoom and a bottom bar with Share and Ask for changes (OUT-02).

## 3. Tables and spreadsheets

**References**
- [Public: inline table](https://mobbin.com/screens/90c5158a-0e7e-48de-962f-4f041871c69c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `90c5158a-0e7e-48de-962f-4f041871c69c`. "Used 1 tool", a heading and a bordered table (Index, Price, Day Change, July MTD) inside the answer.
- [MLS: wide table](https://mobbin.com/screens/e48df8e8-d5e8-4c56-970b-d5b34ffbc2d8?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `e48df8e8-d5e8-4c56-970b-d5b34ffbc2d8`. A table wider than the screen, with a cut-off column that scrolls sideways.
- [Lloyds: transactions card](https://mobbin.com/screens/04bb2a10-2599-44a9-8463-b58bf39d319e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `04bb2a10-2599-44a9-8463-b58bf39d319e`. A one-sentence answer, then a list card of rows with Show more.

**Pattern.** Inline tables in chat, sometimes too wide. WorkBuddy's own screenshot adds copy, download, expand and share on the table header.

**Recommendation for Offload**
- First rows inline with a sticky header and Expand; full view with sheet tabs and a frozen first column; share as XLSX or CSV and Copy as text (OUT-03).

**Gaps**
- No reference showed a spreadsheet viewer with tabs on a phone.

## 4. Slides

**References**
- [Manus: slide deck](https://mobbin.com/screens/f1d93ebc-3d48-411e-a324-a652cdb7c531?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `f1d93ebc-3d48-411e-a324-a652cdb7c531`. Slides stacked vertically as cards, each with a Preview | Code toggle and "6 / 7"; a floating "Change theme" button; share and ••• in the header.
- [Glassdoor: paged document](https://mobbin.com/screens/2b96448c-dde9-41ea-8939-2e85d9257138?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `2b96448c-dde9-41ea-8939-2e85d9257138`. File name and "Uploaded Mar 4, 2026", a page with left and right arrows, "1 / 4", an options button.
- [Speechify: select pages](https://mobbin.com/screens/81778ce2-a905-48ee-aeda-a89f11987d76?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `81778ce2-a905-48ee-aeda-a89f11987d76`. Two-column page thumbnails and "Select up to 10 pages".

**Recommendation for Offload**
- Vertical slide cards with counters, full-screen landscape on tap, Change theme without re-running research (OUT-04).

## 5. Reports with sources

**References**
- [Comet: answer with source chips](https://mobbin.com/screens/0a584c18-4690-4661-9a0d-d7b33917bee8?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `0a584c18-4690-4661-9a0d-d7b33917bee8`. "1 step completed >", H2 sections and bullets with inline source chips ("morningstar +2", "indexbox").
- [Raycast: sources sheet](https://mobbin.com/screens/43397bb3-caf7-4faa-b20e-e0ccbab0a579?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `43397bb3-caf7-4faa-b20e-e0ccbab0a579`. Circled numbers in the text and a "Sources" sheet of numbered rows (title and domain).
- [Perplexity: references](https://mobbin.com/screens/a355e53b-c3cc-4215-a81f-6cd31ff7ba27?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `a355e53b-c3cc-4215-a81f-6cd31ff7ba27`. A numbered References list with linked titles and snippets.
- [HYPE: sources sheet](https://mobbin.com/screens/4ab94a70-e75e-41c0-a0ca-90fde4edfd6d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `4ab94a70-e75e-41c0-a0ca-90fde4edfd6d`. Publisher, bold title and a three-line snippet per source, Close.
- [Superpower: citations](https://mobbin.com/screens/966bb3c4-40f6-4f43-9339-9d5af0805087?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `966bb3c4-40f6-4f43-9339-9d5af0805087`. "Citations · Supporting Studies" sheet with a document card and year.
- [Finimize: long report](https://mobbin.com/screens/6aef933a-e3de-4ae3-bd63-c06cdb6e99af?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `6aef933a-e3de-4ae3-bd63-c06cdb6e99af`. Title, byline and read time, a collapsible numbered table of contents.

**Recommendation for Offload**
- Report view with "Researched · N sources · read time", contents, inline numbers that open a Sources sheet with the quoted passage (OUT-05).

## 6. Sharing

**References**
- [Blackbird: system share sheet (structure only)](https://mobbin.com/screens/86b8f2db-1535-45ef-ace9-3a49f6fbf59b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `86b8f2db-1535-45ef-ace9-3a49f6fbf59b`. App row and action list.
- [Withings](https://mobbin.com/screens/dd65c67f-9b15-41fa-8e33-6c7fe30a70c6?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) and [Satispay](https://mobbin.com/screens/0f78d64c-f57e-4c3e-839c-6b022bff3440?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) above.

**Recommendation for Offload**
- A small pre-share sheet (format, link instead, Save to Files), then the system sheet (OUT-06).

## 7. The task list

**References**
- [Manus: searching Manus (flow)](https://mobbin.com/flows/d1337117-d729-4021-9f01-25df66f15855?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `d1337117-d729-4021-9f01-25df66f15855`. Home is a task list with All, Favorites and Scheduled chips; rows have an icon, title, last-message preview, time, a star and a shared icon; profile, bell and search in the header; a floating new-task button. Search starts empty and filters by text.
- [Manus (web): task filter](https://mobbin.com/screens/f5063f09-bba7-4e45-ba8d-2470c7907eec?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `f5063f09-bba7-4e45-ba8d-2470c7907eec`. All tasks, Non-project tasks, Favorites, Scheduled, Shared.
- [Cursor: all agents](https://mobbin.com/screens/efbfc13c-60c9-44e7-85a8-4e6fb8f5dc84?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `efbfc13c-60c9-44e7-85a8-4e6fb8f5dc84`. Drafts and Recents; rows with status (Draft, Closed, Open, No Changes) and diff counts; "Draft a task, message…" composer with mic.
- [Muse: activity sheet](https://mobbin.com/screens/e1abc323-7bcd-408e-b883-5ddb143b7b06?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `e1abc323-7bcd-408e-b883-5ddb143b7b06`. Today list with an in-progress detail sheet.
- [Muse: profile with tasks](https://mobbin.com/screens/98aff713-83ec-43ad-9d99-6f19f5e6d5d1?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `98aff713-83ec-43ad-9d99-6f19f5e6d5d1`. "Connected" status and five icon tabs (activity, approvals, browser, schedule, identity); "1 browser task · Starting browser…".

**Pattern.** Agent homes are lists of tasks with status words, filters and a new-task button. None put "needs you" items in their own section.

**Recommendation for Offload**
- Home sections Needs you, Running, Recent under the composer; filter chips and search (TASK-01).

**Gaps**
- No app separated tasks waiting on the user from tasks running.

## 8. Files library and projects

**References**
- [Perplexity: your artifacts](https://mobbin.com/screens/d19658ae-a6c6-4ce3-9771-8e624a121861?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `d19658ae-a6c6-4ce3-9771-8e624a121861`. A type filter menu (All types, Deep research report, Generated doc, DOCX, PDF, XLSX, app, PPT, image, video, code) with checks; a "Yesterday" group; "Search Artifacts" at the bottom.
- [Slack: files](https://mobbin.com/screens/3f150aac-2a62-48aa-9791-022f2f5a2250?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `3f150aac-2a62-48aa-9791-022f2f5a2250`. All / Created by you / Shared with you, "Filter: 6 Types", "Meeting Notes · Updated Sep 25th".
- [Google Drive: type filter](https://mobbin.com/screens/319c76bf-6c8a-4b7d-b2f8-fea827937e5d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `319c76bf-6c8a-4b7d-b2f8-fea827937e5d`. Type, People and Modified chips; a Type sheet (Documents, Spreadsheets, Presentations, Photos & Images, Forms, PDFs, Videos).
- [Dropbox: search results](https://mobbin.com/screens/2760c396-392a-4a45-8b13-9cce07eb14ad?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `2760c396-392a-4a45-8b13-9cce07eb14ad`. Thumbnails, source, modified date and size; a date sheet.
- [Manus (web): project](https://mobbin.com/screens/ff7034c2-0b45-4786-9264-d4c23716275a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `ff7034c2-0b45-4786-9264-d4c23716275a`. Project page with an Instructions card, a Files card, a Tasks list and "Your tasks stay private unless shared".
- [Brainly: pinned reference doc](https://mobbin.com/screens/4e5d56a8-3cb4-4ca6-8cc0-d4c7d05a29cd?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `4e5d56a8-3cb4-4ca6-8cc0-d4c7d05a29cd`. Companion | Notes | My Docs tabs; "Biology.pdf" pinned above the composer with an eye icon and X.

**Recommendation for Offload**
- Files tab with type chips and search (TASK-02); P2 projects with instructions and pinned files (TASK-03).

## 9. Schedules

**References**
- [Grok Bot: creating a routine (flow)](https://mobbin.com/flows/83c1109a-c769-49aa-9d0a-6bba10d28ed0?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `83c1109a-c769-49aa-9d0a-6bba10d28ed0`. Agent settings with Instructions, Routines ("No routines yet", "Add routine") and a Notifications toggle ("Get notified when this agent finishes or needs input"); a chat request "Set up a routine to generate meal prep every sunday" with a Google Calendar "Added" card; the routine row "Weekly meal prep · Every Sunday at 8:41 AM".
- [Saturn Calendar: adding an event in chat (flow)](https://mobbin.com/flows/e88f1622-ba5c-4273-8932-9a434fe7d5ba?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `e88f1622-ba5c-4273-8932-9a434fe7d5ba`. "Want me to make it a weekly thing?" with two quick replies.
- [Me+: creating a new task with AI (flow)](https://mobbin.com/flows/9dfe5bb4-1d31-44ed-bc03-e9414180b8df?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `9dfe5bb4-1d31-44ed-bc03-e9414180b8df`. A plan card that "Repeats every week on Sun, Mon, …" with accept, edit and discard.
- [Muse: AI agent (flow)](https://mobbin.com/flows/e2e83b76-ab77-401f-852d-2d4518045326?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `e2e83b76-ab77-401f-852d-2d4518045326`. A "Daily Gmail morning summary · Scheduled task" card with "View scheduled task".

**Pattern.** Schedules are created from a conversation, confirmed as a card with the rule in words, and listed in the agent's settings.

**Recommendation for Offload**
- "Repeat this" on a finished task with the rule in words and a cost per run and per month; the agent may offer it after weekly-sounding tasks (AUTO-01); a Repeat tab with next run, last result and pause (AUTO-02).

**Gaps**
- No reference showed cost per scheduled run.
