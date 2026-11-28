# Mobbin references: Scan, AI study, chat, reader and verse sharing

Research notes from a Mobbin MCP search pass (iOS), 2026-11-28. Mobbin has no faith apps, so these are analog apps that solve the same job. Links open on Mobbin; image links in this file expire after 30 days. The synthesised recommendations live in [../flow-spec.md](../flow-spec.md).

# Scripture study flows: analogous iOS patterns on Mobbin

## 1. Scan with camera

**References**
- [Brainly: photo search with a crop step](https://mobbin.com/flows/29c4fca6-448d-49a1-ba38-111511e9f36f?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), flow `29c4fca6-448d-49a1-ba38-111511e9f36f`. The camera screen (`2cbc402b`) has corner brackets, flash and photo-library icons at top right, and keyboard and mic icons on either side of the shutter. Next comes a crop box with handles, captioned "Crop only one question", with Cancel/Done (`82740e24`). Then a light sweep passes over the cropped line (`ebc704c4`), followed by "Preparing answers… Your learning resource is on the way!" (`3363169f`).
- [Google: Lens homework search](https://mobbin.com/flows/fe68a6fc-7407-458e-b570-f127d1e4a1c2?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), flow `fe68a6fc-7407-458e-b570-f127d1e4a1c2`. Homework mode frames a printed question with the line "Take a photo of a homework question" and Translate/Search/Homework chips (`9c8e39a1`). After capture, the photo stays at the top inside crop brackets, and the recognised question fills a search field in the sheet below (`c68ea55c`).
- [Speechify: scanning text](https://mobbin.com/flows/90ce235a-e941-450a-98b3-37536fbb7ad6?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), flow `90ce235a-e941-450a-98b3-37536fbb7ad6`. A "2 pages | 1 page" switch with a "Center the middle line between two pages" guide, a Gallery button, and Next with a page-count badge (`33a5da73`). The review screen has a "1 of 2" pager, Add/Skew/Crop/Columns/More, and a Listen button (`a872cbf8`).
- [Apple Notes: cropping a page](https://mobbin.com/flows/c0894672-e88d-4bb5-9c8a-e9878d6448d0?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), flow `c0894672-e88d-4bb5-9c8a-e9878d6448d0`. Four corner handles, a magnifier loupe while you drag one (`a21c041c`), and X and check buttons.

**Pattern.** A dark full-screen camera with corner brackets and one line of guidance. Flash sits at the top, the gallery at bottom left, and the shutter in the centre with mode chips nearby. Cropping is a separate step with handles. Of these apps, only [Brainly](https://mobbin.com/flows/29c4fca6-448d-49a1-ba38-111511e9f36f?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) tells you what to crop to, and it also puts typing and voice next to the shutter. Variations:
- [Speechify](https://mobbin.com/flows/90ce235a-e941-450a-98b3-37536fbb7ad6?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) handles two-page spreads.
- [Google](https://mobbin.com/flows/fe68a6fc-7407-458e-b570-f127d1e4a1c2?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) has no confirm step. It shows the recognised text in an editable search field above the answer.
- [Evernote](https://mobbin.com/flows/e0ddfb22-4447-4f93-a7b0-2df508b94791?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) shows "Looking…" while it searches for a page.
- [Craft](https://mobbin.com/flows/bf11aae4-0cc7-41af-ada7-250144711e68?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) and [Apple Notes](https://mobbin.com/flows/911b29ef-b014-4444-80b3-c36d0d2e4bb9?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) use a half-height Live Text camera with an Insert button that puts the text straight into the note.

**Recommendation for our sermon-notes app**
1. Capture screen: brackets, the line "Fit the verses inside the frame", flash, photo import, and a keyboard button so people can type a reference instead ([Brainly](https://mobbin.com/flows/29c4fca6-448d-49a1-ba38-111511e9f36f?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)). Add a 1-page/2-page switch, because an open Bible is a two-page spread ([Speechify](https://mobbin.com/flows/90ce235a-e941-450a-98b3-37536fbb7ad6?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).
2. Crop screen: a box with handles, one instruction ("Crop to the verses you want to study") and Cancel/Done ([Brainly](https://mobbin.com/flows/29c4fca6-448d-49a1-ba38-111511e9f36f?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).
3. Processing: a sweep over the crop, then one line of wait copy ([Brainly](https://mobbin.com/flows/29c4fca6-448d-49a1-ba38-111511e9f36f?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).
4. States:
   - Camera access denied: explain why, link to Settings, and offer photo import and typing.
   - Nothing readable: stay on the crop screen with "Try more light or a flatter page" and Retake.
   - Low light: suggest the flash.
   - Inside a sermon note, offer "Insert scanned verses" as a Live Text sheet ([Craft](https://mobbin.com/flows/bf11aae4-0cc7-41af-ada7-250144711e68?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).

**Gaps**
- Photomath, Gauth, Microsoft Lens and Adobe Scan did not come up in either scan-flow search.
- No screen for a blurry photo or "no text found" came up.

## 2. Confirm and correct

**References**
- [Quizlet: "Here's what we scanned"](https://mobbin.com/screens/2c66cb2e-4d24-4048-a31f-e096aebc990a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), `2c66cb2e-4d24-4048-a31f-e096aebc990a`. A sheet over the camera with the recognised text in a box, an Edit link, Search as the primary button and Rescan as a text button.
- [eBay: "We found your card"](https://mobbin.com/screens/7bcf303d-f7fa-4b88-bddb-d7f4e212996f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), `7bcf303d-f7fa-4b88-bddb-d7f4e212996f`. "Your scan" sits next to "Stock photo", above the identified title and its attributes. "See market data" is the primary button and "Match to a different card" the secondary. Structure only.
- [AllTrails: Alternates](https://mobbin.com/screens/98552e34-bb44-42c0-9fd3-68d289e66308?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), `98552e34-bb44-42c0-9fd3-68d289e66308`. Ranked matches with confidence badges (23%, 6%, 5%), the line "Inaccurate results? Try scanning again with a clear, full view." and a "1 / 10 results" pager. Structure only.
- [GoodRx: match list](https://mobbin.com/screens/bcb79d15-0e66-4c76-8356-291d6eac391c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), `bcb79d15-0e66-4c76-8356-291d6eac391c`. Candidate rows, then "No images match? Double check prescription details" with an edit button, "None of these" and "Skip for now". Structure only.
- [Vivid: period picker](https://mobbin.com/screens/cd5ee5c8-cfb8-45c7-a120-86101d5287fb?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), `cd5ee5c8-cfb8-45c7-a120-86101d5287fb`. A grid of months under year headings with Jan–Mar selected as a range, then "Select period". Structure only.

**Pattern.** Show the result in plain words before the slow step, with one action each to accept, correct and rescan ([Quizlet](https://mobbin.com/screens/2c66cb2e-4d24-4048-a31f-e096aebc990a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)). When confidence is low, list alternates with their scores ([AllTrails](https://mobbin.com/screens/98552e34-bb44-42c0-9fd3-68d289e66308?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)). Always offer a way out: "None of these" ([GoodRx](https://mobbin.com/screens/bcb79d15-0e66-4c76-8356-291d6eac391c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)) or "Match to a different card" ([eBay](https://mobbin.com/screens/7bcf303d-f7fa-4b88-bddb-d7f4e212996f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)). [Brex](https://mobbin.com/screens/288d5842-7c1b-4f2d-9ff4-d8c25d48d1d1?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) puts "Select manually" right under the recognised merchant (structure only).

**Recommendation for our sermon-notes app**
- A sheet over the frozen photo asks "Is this John 3:16–21?".
  - It has chips for Book, Chapter and Verses, plus Translation when one is detected.
  - The canonical verse text sits next to the crop thumbnail, the way [eBay](https://mobbin.com/screens/7bcf303d-f7fa-4b88-bddb-d7f4e212996f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) pairs the scan with the stock photo.
  - Buttons: "Study this passage" (primary), "Choose a different passage" (secondary) and "Rescan" (text button), as in [Quizlet](https://mobbin.com/screens/2c66cb2e-4d24-4048-a31f-e096aebc990a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp).
- Tapping a chip opens a picker: a searchable list of books, a grid of chapters, or a grid of verses where you select a range ([Vivid](https://mobbin.com/screens/cd5ee5c8-cfb8-45c7-a120-86101d5287fb?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).
- States:
  - Low confidence: show the top three passages ([AllTrails](https://mobbin.com/screens/98552e34-bb44-42c0-9fd3-68d289e66308?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)) plus "None of these", which leads to manual entry ([GoodRx](https://mobbin.com/screens/bcb79d15-0e66-4c76-8356-291d6eac391c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).
  - No match: "We couldn't match a passage", with Enter manually and Rescan.
- Keep an "Edit text" option for paraphrased or partial verses ([Quizlet](https://mobbin.com/screens/2c66cb2e-4d24-4048-a31f-e096aebc990a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).

**Gaps**
- No screen came up that splits a recognised reference into separately editable fields, so the pickers above are borrowed from other domains.
- The search for editing recognised text mostly returned editors for adding text over photos (WhatsApp, TikTok, CapCut).

## 3. AI study result

**References**
- [Google: homework answer](https://mobbin.com/flows/fe68a6fc-7407-458e-b570-f127d1e4a1c2?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screens `8d10ee12` and `5ba6214b`. It opens with "Generative AI is experimental. Info quality may vary." Then come the sections "What you're solving for", "What's given in the problem" and "Helpful information", collapsible Steps 1–4, a Solution block, and an "Are these results useful? Yes / No" bar.
- [Brainly: answer](https://mobbin.com/flows/29c4fca6-448d-49a1-ba38-111511e9f36f?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screen `7722eec0`. A question header with an expand chevron, "Other results" and "See 2 answers", and a Community/Expert-Verified switch. Below sit the answer card and two rows, "Explanation" and "Examples & Evidence".
- [Perplexity: answer](https://mobbin.com/screens/fe1aa2bb-e46b-45b2-ac6f-e2cb4916cbf1?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), `fe1aa2bb-e46b-45b2-ac6f-e2cb4916cbf1`. Source chips inline in the text ("youtube +1") and an action row (share, download, rewrite, copy, "10 sources"). Below that, three related questions marked ↳ and an "Ask a follow up…" field.
- [Opera: "Ask more"](https://mobbin.com/screens/29b1e003-fd89-40de-bc29-4f573e1c09f5?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), `29b1e003-fd89-40de-bc29-4f573e1c09f5`. Copy, share and thumbs buttons, a collapsible "Ask more" list with + on each question, and "AI responses may contain errors. Learn more".
- [Comet: answer in progress](https://mobbin.com/screens/53bbb46b-728b-435d-8565-935d856601a7?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), `53bbb46b-728b-435d-8565-935d856601a7`. "Gathering current AI stock developments…", with each search it runs listed underneath.

**Pattern.** Answers come in short labelled sections. Long sections either collapse ([Google](https://mobbin.com/flows/fe68a6fc-7407-458e-b570-f127d1e4a1c2?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)) or open a detail page ([Brainly](https://mobbin.com/flows/29c4fca6-448d-49a1-ba38-111511e9f36f?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)). Sources appear inline as chips ([Perplexity](https://mobbin.com/screens/fe1aa2bb-e46b-45b2-ac6f-e2cb4916cbf1?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)). After the answer come 3–4 follow-up questions and a text field. Most screens have a rating control, such as [Klook](https://mobbin.com/screens/ea8f4e8d-c133-4722-88ea-071f7d1ba921?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)'s "Was this answer helpful? No / Partially / Yes", and a one-line accuracy note. Brainly shows trust differently, with "Expert-Verified" and "Answer powered by Brainly Experts".

Saving is weak in this set. Perplexity has a download icon, and [ChatGPT](https://mobbin.com/screens/af47775e-11ee-4dd8-bebd-665ff9405c44?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)'s row is copy, thumbs, share and more. Brainly's ["Biology Note"](https://mobbin.com/screens/11bcb27e-b155-4ea7-b20d-60d90a0d0521?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) shows a saved study note laid out with headings, subheadings and bullets.

**Recommendation for our sermon-notes app**
- Header: the reference, the translation, and a Change link.
- Sections: Context, Meaning, Key words, Cross-references and Application, as collapsible blocks with the first one open ([Google](https://mobbin.com/flows/fe68a6fc-7407-458e-b570-f127d1e4a1c2?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).
- Cross-references as verse chips that open a preview sheet ([Perplexity](https://mobbin.com/screens/fe1aa2bb-e46b-45b2-ac6f-e2cb4916cbf1?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).
- Below the sections, an "Ask more" list and a text field ([Opera](https://mobbin.com/screens/29b1e003-fd89-40de-bc29-4f573e1c09f5?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).
- Action row: Save to notes, Share, Copy and thumbs. Put the disclaimer under the header ([Google](https://mobbin.com/flows/fe68a6fc-7407-458e-b570-f127d1e4a1c2?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)). A reviewed-by-pastors line could do what Brainly's Expert-Verified badge does.
- Loading: show the passage right away, then named steps ("Reading the surrounding chapter…") and each section as it arrives ([Comet](https://mobbin.com/screens/53bbb46b-728b-435d-8565-935d856601a7?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).
- Error: keep the passage on screen and offer Retry on each failed section.
- Saved studies reopen as notes with the same headings ([Brainly note](https://mobbin.com/screens/11bcb27e-b155-4ea7-b20d-60d90a0d0521?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).

**Gaps**
- No AI answer with a visible Save or Bookmark control came up.
- No section for key terms or a glossary came up.

## 4. AI chat ("Ask about Scripture")

**References**
- [DoorDash: AI start screen](https://mobbin.com/screens/50355271-1076-45df-a1f9-deec4b86072e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), `50355271-1076-45df-a1f9-deec4b86072e`. "Hi Alex, how can I help?" with "This feature uses AI; it can make mistakes… Learn more" right below it. Four starter pills follow, two with camera icons ("Snap your grocery list or a recipe"). The text field shows an attached photo and has a camera button.
- [Mindvalley: Eve AI start](https://mobbin.com/screens/1086af93-5300-41b7-8339-90c8aab9d1cc?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), `1086af93-5300-41b7-8339-90c8aab9d1cc`. A greeting and four starter cards in a 2×2 grid, written in the first person ("I'm feeling stressed, tired, or seeking better sleep."). Under the text field: "EVE AI provides general information only. It is not medical, financial, therapeutic, or professional advice…".
- [Snapchat: My AI](https://mobbin.com/screens/4af84478-ff05-467d-b4ca-a8ce67659ca7?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), `4af84478-ff05-467d-b4ca-a8ce67659ca7`. A card titled "My AI Is Your Assistant" with a privacy link and four starter rows, each with an emoji.
- [Google Gemini: start](https://mobbin.com/screens/3c2493a3-d5b1-4f03-99de-8f04202062bb?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), `3c2493a3-d5b1-4f03-99de-8f04202062bb`. "Where should we start?" with four short emoji pills.
- [TikTok: Tako answer](https://mobbin.com/screens/ccfbc6dd-339b-4a90-b5e3-3f2c83020f04?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), `ccfbc6dd-339b-4a90-b5e3-3f2c83020f04`. Follow-up chips with arrows, thumbs, share and copy buttons, and "AI can make mistakes. Learn more" under the text field.

**Pattern.** A greeting, 3–4 starters and a text field. Starters are either short verb phrases ([Gemini](https://mobbin.com/screens/3c2493a3-d5b1-4f03-99de-8f04202062bb?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [Copilot](https://mobbin.com/screens/d65a7ae7-1860-478b-a8b5-a5fccdf842b2?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)) or needs written in the first person ([Mindvalley](https://mobbin.com/screens/1086af93-5300-41b7-8339-90c8aab9d1cc?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [Meta AI](https://mobbin.com/screens/628238b2-938f-404a-8f99-10c1d4aabd46?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)). The disclaimer is one line with a Learn more link. It sits under the greeting ([DoorDash](https://mobbin.com/screens/50355271-1076-45df-a1f9-deec4b86072e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)) or under the text field ([TikTok](https://mobbin.com/screens/ccfbc6dd-339b-4a90-b5e3-3f2c83020f04?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), and [Binance](https://mobbin.com/screens/328de467-6852-4d42-b971-16e3b5b8f69c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) with "Verify its outputs!"). Mindvalley's version says what the assistant is not, which suits a faith product.

**Recommendation for our sermon-notes app**
- Start screen: a greeting and four starters, mixing study ("Explain John 3:16 in context") and life questions ("What does the Bible say about worry?").
- Add a "Scan a passage" starter with a camera icon ([DoorDash](https://mobbin.com/screens/50355271-1076-45df-a1f9-deec4b86072e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)), and give the text field camera and mic buttons.
- Under the text field: "AI can make mistakes. Check answers against Scripture, and bring personal matters to your pastor. Learn more" ([Mindvalley](https://mobbin.com/screens/1086af93-5300-41b7-8339-90c8aab9d1cc?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).
- Answers carry verse chips, follow-up chips and thumbs ([TikTok](https://mobbin.com/screens/ccfbc6dd-339b-4a90-b5e3-3f2c83020f04?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).
- States:
  - Loading: typing dots ([WHOOP](https://mobbin.com/screens/ebd02f7f-dd31-4972-8902-2327feb39c09?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).
  - Error: a Retry button under the message that failed.
- When chat is opened from a verse or a study, attach that passage as context.

**Gaps**
- The start screens of ChatGPT, Claude and Perplexity did not come up in the search for starter prompts.

## 5. Reader

**References**
- [Headway: Read/Listen reader](https://mobbin.com/screens/8e482e49-c1c0-48d2-ad69-129002330361?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), `8e482e49-c1c0-48d2-ad69-129002330361`. The top bar has close, a "Read | Listen" switch, a contents icon and "AA". A sheet offers background colours and "Text size - 110%" with −/+.
- [Apple Books: Themes & Settings](https://mobbin.com/screens/e934326b-c637-4937-9a5f-6b05c3cc0a08?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), `e934326b-c637-4937-9a5f-6b05c3cc0a08`. Size buttons, scroll and dark-mode toggles, a brightness slider, six theme tiles (Original, Quiet, Paper, Bold, Calm, Focus) and Customise.
- [Fable: Contents](https://mobbin.com/screens/a52dd380-49fa-4ad8-9e61-dad04a724cb5?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), `a52dd380-49fa-4ad8-9e61-dad04a724cb5`. One sheet with "Contents | Highlights | Notes | Tabs", the current chapter tinted, and Done.
- [Brainly: Book index](https://mobbin.com/screens/0698892a-537f-4a3f-9811-07447ae63ead?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), `0698892a-537f-4a3f-9811-07447ae63ead`. A book header, then chapter rows with expand chevrons.
- [Speechify: listening to a scan](https://mobbin.com/flows/90ce235a-e941-450a-98b3-37536fbb7ad6?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), screen `3b962861`. Words highlight as they are read, with a voice picker, 1.5x speed, skip buttons and a scrubber.

**Pattern**
- Top bar: back, contents and Aa, and sometimes a listen control.
- Text settings open in a sheet or popover with size steps, 3–6 themes and a font choice. [Matter](https://mobbin.com/screens/2f2d99b3-2374-4391-9430-ec905a4adfa9?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) adds spacing and width.
- Contents opens in a sheet with the current chapter marked. [Apple Books](https://mobbin.com/screens/3f69946c-6ee0-499d-970f-2858d5e846d2?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) adds page numbers and [ElevenReader](https://mobbin.com/screens/807a9a64-1522-464b-b4b8-7852703450c8?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) adds durations.
- Listening starts from a Read/Listen switch ([Headway](https://mobbin.com/screens/8e482e49-c1c0-48d2-ad69-129002330361?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)) or a play button (Matter), which leads to a player docked at the bottom ([Speechify](https://mobbin.com/flows/90ce235a-e941-450a-98b3-37536fbb7ad6?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).

**Recommendation for our sermon-notes app**
- Reader: chapter heading and verse numbers. The top bar holds Back, "John 3" (tap to open the picker), Read/Listen and Aa ([Headway](https://mobbin.com/screens/8e482e49-c1c0-48d2-ad69-129002330361?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).
- Picker sheet with tabs for Books, Highlights and Notes ([Fable](https://mobbin.com/screens/a52dd380-49fa-4ad8-9e61-dad04a724cb5?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).
  - The Books tab lists the Old and New Testament. Each book expands ([Brainly](https://mobbin.com/screens/0698892a-537f-4a3f-9811-07447ae63ead?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)) into a grid of chapter numbers.
  - For the grid, borrow the layout of [Klarna's size grid](https://mobbin.com/screens/79547ce3-be20-4a4a-99d9-3b7936779ad1?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) or [GoHenry's year grid](https://mobbin.com/screens/2955b892-2208-48f1-bbac-c5e15fddee3c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) (structure only).
- Text settings: size −/+ with a percentage, Light/Sepia/Dark themes, font, line spacing, and Reset to default ([Blinkist](https://mobbin.com/screens/59c25ef7-b6d3-414b-b736-421f755abc6c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).
- Listen: a docked player with word highlighting and speed control ([Speechify](https://mobbin.com/flows/90ce235a-e941-450a-98b3-37536fbb7ad6?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).
- States:
  - A placeholder layout while a chapter loads.
  - An offline banner.
  - A "Next chapter" button at the end of each chapter.
  - "Audio not available for this translation".

**Gaps**
- The search for a chapter picker with a grid of numbers found no reading app, only size, year and month grids.
- Kindle did not come up in the searches for text settings or contents.

## 6. Text selection actions

**References**
- [Fable: highlight palette](https://mobbin.com/screens/c491cd50-9a5b-41ff-9e6b-a60dab87d0c7?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), `c491cd50-9a5b-41ff-9e6b-a60dab87d0c7`. Four colours with labels (Important, Quote, Favorite, Poetic) and arrows for more options. Earlier highlights are underlined.
- [Matter: highlight menu](https://mobbin.com/screens/ee97ab8f-d8de-4f53-8e01-d7f7180ede9f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), `ee97ab8f-d8de-4f53-8e01-d7f7180ede9f`. Tapping an existing highlight shows Note, Copy, Co-Reader and Remove (in red).
- [Perplexity: selection menu](https://mobbin.com/screens/9f61959b-8ac5-497f-a58a-a6db44e100be?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), `9f61959b-8ac5-497f-a58a-a6db44e100be`. "Ask follow up" comes first, then Copy, Select All, Look Up, Translate, Search Web and Share.
- [Fable: Notes tab](https://mobbin.com/screens/e230df45-7333-4256-9b8a-72eda20baa15?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), `e230df45-7333-4256-9b8a-72eda20baa15`. Each note shows the quoted text with a coloured bar, then the note itself.
- [Medium: Highlighted tab](https://mobbin.com/screens/d029d138-2f1e-4517-be89-1e6a85390df6?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), `d029d138-2f1e-4517-be89-1e6a85390df6`. A library tab listing highlights with the source title and author.

**Pattern**
- A bar above the selection holds 3–5 actions. Colours sit directly on the bar ([Fable](https://mobbin.com/screens/c491cd50-9a5b-41ff-9e6b-a60dab87d0c7?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)), or the bar offers a single Highlight action ([Pocket](https://mobbin.com/screens/340108ed-e7d6-4ea5-99ff-9f331c94b3be?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [Medium](https://mobbin.com/screens/b14f7259-5a06-4b23-aee7-d6a3d789b27a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).
- Tapping an existing highlight brings up a shorter menu ([Matter](https://mobbin.com/screens/ee97ab8f-d8de-4f53-8e01-d7f7180ede9f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).
- AI appears as a selection action: Matter's Co-Reader and [Perplexity](https://mobbin.com/screens/9f61959b-8ac5-497f-a58a-a6db44e100be?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)'s Ask follow up.
- Highlight lists exist both per book (Fable) and across the whole library ([Medium](https://mobbin.com/screens/d029d138-2f1e-4517-be89-1e6a85390df6?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)). [Udemy](https://mobbin.com/screens/d31f2be8-8693-4d7a-b103-e2f22b28af8c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) adds a filter and "Sort by most recent".

**Recommendation for our sermon-notes app**
- Selection bar: 4–5 colour dots with labels people can rename (as in Fable; for example Promise, Prayer, Command), then Note, Copy, Share as image and Ask.
- Tapping an existing highlight: change colour, Note, Copy, Ask and Remove ([Matter](https://mobbin.com/screens/ee97ab8f-d8de-4f53-8e01-d7f7180ede9f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).
- Note editor: a sheet with the verse quoted at the top ([Fable notes](https://mobbin.com/screens/e230df45-7333-4256-9b8a-72eda20baa15?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).
- Lists: Highlights and Notes tabs inside the reader, plus a library screen. The library screen can be filtered by colour and book, and sorted in Bible order or by most recent ([Medium](https://mobbin.com/screens/d029d138-2f1e-4517-be89-1e6a85390df6?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [Udemy](https://mobbin.com/screens/d31f2be8-8693-4d7a-b103-e2f22b28af8c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).
- States:
  - Empty list: "Long-press a verse to highlight it."
  - Sync failure: keep the highlight on the device and show a retry badge.

**Gaps**
- The selection menus in Kindle and Apple Books did not come up.
- No screen for selecting several verses by tapping their numbers came up. Spotify's line picker (flow 7) is the closest.

## 7. Share a verse as an image card

**References**
- [Spotify: Select lyrics](https://mobbin.com/screens/f36c7efc-82cd-44b0-ad6f-28a27f78a7a0?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), `f36c7efc-82cd-44b0-ad6f-28a27f78a7a0`. "Select lyrics, 2 lines selected". Each line is a tappable block, selected lines turn dark, and a Continue button follows.
- [Spotify: share sheet](https://mobbin.com/screens/f19fe4c3-cd4f-47d1-a112-7047c47e3d23?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), `f19fe4c3-cd4f-47d1-a112-7047c47e3d23`. A card preview with three colour swatches and an edit icon, then Copy link, Messages, WhatsApp, Status and More. The card shown is a playlist, not lyrics.
- [stoic.: quote card](https://mobbin.com/screens/a5d4bf11-033d-44a0-95d7-f20e38195420?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), `a5d4bf11-033d-44a0-95d7-f20e38195420`. Photo backgrounds you swipe between, Instagram/Messages/More, and a "Hide stoic. Watermark" toggle.
- [Lovi: Share affirmation](https://mobbin.com/screens/47b36f7b-b406-4afe-b2f0-6eedb21cac71?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), `47b36f7b-b406-4afe-b2f0-6eedb21cac71`. A gradient card with "to Stories", Post, Copy Text, Save and Other, plus a Close button.
- [Ahead: quote cards](https://mobbin.com/screens/74e13641-639c-4680-af25-a95d8bcb86f0?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), `74e13641-639c-4680-af25-a95d8bcb86f0`. A carousel of designs with page dots, the quote with its attribution, and Stories/Message/Share.

**Pattern.** The preview fills most of the screen. People change the style by swiping ([stoic.](https://mobbin.com/screens/a5d4bf11-033d-44a0-95d7-f20e38195420?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [Ahead](https://mobbin.com/screens/74e13641-639c-4680-af25-a95d8bcb86f0?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)) or with colour swatches ([Spotify](https://mobbin.com/screens/f19fe4c3-cd4f-47d1-a112-7047c47e3d23?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)). One row of round buttons puts Save and Copy Text next to the social apps ([Lovi](https://mobbin.com/screens/47b36f7b-b406-4afe-b2f0-6eedb21cac71?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [Me+](https://mobbin.com/screens/9ad9887b-c105-4405-a280-a5f66c47fc1d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)). The app's logo is on the card, and stoic. lets people hide it.

**Recommendation for our sermon-notes app**
1. Select the verses ([Spotify](https://mobbin.com/screens/f36c7efc-82cd-44b0-ad6f-28a27f78a7a0?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).
2. Card editor: backgrounds to swipe through, colour swatches, and text that shrinks to fit. The reference and translation always appear on the card, like Ahead's attribution line.
3. Share row: Stories, Messages, Save image, Copy text and More ([Lovi](https://mobbin.com/screens/47b36f7b-b406-4afe-b2f0-6eedb21cac71?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)), plus a toggle to hide the watermark ([stoic.](https://mobbin.com/screens/a5d4bf11-033d-44a0-95d7-f20e38195420?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).

States:
- A spinner on the preview while the image renders.
- "Cards fit up to 4 verses" when the selection is too long.
- Photo-library access denied.

**Gaps**
- Spotify's finished lyrics card did not come back, and neither did quote sharing from Headway or Kindle.

## 8. Search inside a large body of text

**References**
- [Apple Books: Search Book](https://mobbin.com/screens/df9458bb-93ae-4866-b225-8d4a0f9e23d4?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), `df9458bb-93ae-4866-b225-8d4a0f9e23d4`. Each result shows the chapter, the page number and a snippet with the search term in bold. The search field sits at the bottom.
- [Craft: Find](https://mobbin.com/screens/5a9dd1b3-5d00-41e2-b668-ad6ef5babfb7?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), `5a9dd1b3-5d00-41e2-b668-ad6ef5babfb7`. "3 Results" with up/down arrows, and snippet rows with the matches in bold.
- [Brink: Search Transcript](https://mobbin.com/screens/85897856-0025-41a1-8ed1-87c5b8e8e6dc?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), `85897856-0025-41a1-8ed1-87c5b8e8e6dc`. "2 of 107" with arrows. Matches are bold and the current one is boxed.
- [Fabric: search in a transcribed note](https://mobbin.com/screens/79945cae-c044-4fd0-bc63-ebaccaf7db39?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), `79945cae-c044-4fd0-bc63-ebaccaf7db39`. Tabs for "My notes | Transcript | Summary", a find bar showing "1 of 1", and the match highlighted.
- [Obsidian: search options](https://mobbin.com/screens/d5cd0788-a269-495d-9ab3-3d3487e4129f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), `d5cd0788-a269-495d-9ab3-3d3487e4129f`. Toggles for "Collapse results", "Show more context" and "Explain search terms", plus a result count and sort.

**Pattern.** Search works in two ways:
- A list of snippets that shows where each one is ([Apple Books](https://mobbin.com/screens/df9458bb-93ae-4866-b225-8d4a0f9e23d4?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [Craft](https://mobbin.com/screens/5a9dd1b3-5d00-41e2-b668-ad6ef5babfb7?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).
- Find-in-page, which highlights matches in the text and steps through them with "n of N" and arrows ([Brink](https://mobbin.com/screens/85897856-0025-41a1-8ed1-87c5b8e8e6dc?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [Apple Podcasts](https://mobbin.com/screens/09b2f408-5d5c-4c9f-8a86-073314f4a033?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [Matter](https://mobbin.com/screens/1e9f8555-8720-428f-91d1-cc5f335b801f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).

**Recommendation for our sermon-notes app**
- Bible search:
  - Results are grouped by book, with a count for each book.
  - Each row reads like "John 3:16" followed by the verse, with the match in bold ([Apple Books](https://mobbin.com/screens/df9458bb-93ae-4866-b225-8d4a0f9e23d4?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).
  - Filters for testament, book and translation, and a toggle to show more context ([Obsidian](https://mobbin.com/screens/d5cd0788-a269-495d-9ab3-3d3487e4129f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).
- Find in a chapter or a sermon: "n of N" with arrows ([Brink](https://mobbin.com/screens/85897856-0025-41a1-8ed1-87c5b8e8e6dc?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)). Make the Notes, Transcript and Summary tabs searchable one by one ([Fabric](https://mobbin.com/screens/79945cae-c044-4fd0-bc63-ebaccaf7db39?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).
- States:
  - Before typing: show recent searches.
  - A typed reference such as "jn 3 16" goes straight to the verse.
  - No results: offer to send the query to "Ask about Scripture".

**Gaps**
- Kindle search did not come up, and no result list with filter chips for sections came up.

## Visual references

Image links expire 30 days after they were fetched on 2026-11-28. Screens that come from a flow link to that flow.

- **1. Scan with camera**
  - `2cbc402b-0bd5-47aa-a828-dcd38e3e0714` Brainly camera. image_url: https://mobbin.com/api/mcp/short/t7P8Ujuu · mobbin_url: [flow, screen 1 of 6](https://mobbin.com/flows/29c4fca6-448d-49a1-ba38-111511e9f36f?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
  - `82740e24-1475-46c1-88ad-6e55c4d00aae` Brainly "Crop only one question". image_url: https://mobbin.com/api/mcp/short/sT7Svp1N · mobbin_url: [flow, screen 2 of 6](https://mobbin.com/flows/29c4fca6-448d-49a1-ba38-111511e9f36f?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- **2. Confirm and correct**
  - `2c66cb2e-4d24-4048-a31f-e096aebc990a` Quizlet. image_url: https://mobbin.com/api/mcp/short/p4xS7zXI · mobbin_url: https://mobbin.com/screens/2c66cb2e-4d24-4048-a31f-e096aebc990a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp
  - `7bcf303d-f7fa-4b88-bddb-d7f4e212996f` eBay. image_url: https://mobbin.com/api/mcp/short/BQEw7FWS · mobbin_url: https://mobbin.com/screens/7bcf303d-f7fa-4b88-bddb-d7f4e212996f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp
- **3. AI study result**
  - `8d10ee12-c96f-4289-9c80-0544e00c2d08` Google answer sections. image_url: https://mobbin.com/api/mcp/short/drgZEGcI · mobbin_url: [flow, screen 4 of 6](https://mobbin.com/flows/fe68a6fc-7407-458e-b570-f127d1e4a1c2?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
  - `fe1aa2bb-e46b-45b2-ac6f-e2cb4916cbf1` Perplexity. image_url: https://mobbin.com/api/mcp/short/3KIcVfNd · mobbin_url: https://mobbin.com/screens/fe1aa2bb-e46b-45b2-ac6f-e2cb4916cbf1?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp
- **4. AI chat**
  - `50355271-1076-45df-a1f9-deec4b86072e` DoorDash. image_url: https://mobbin.com/api/mcp/short/YkwL34pR · mobbin_url: https://mobbin.com/screens/50355271-1076-45df-a1f9-deec4b86072e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp
  - `1086af93-5300-41b7-8339-90c8aab9d1cc` Mindvalley. image_url: https://mobbin.com/api/mcp/short/NS0bPqkO · mobbin_url: https://mobbin.com/screens/1086af93-5300-41b7-8339-90c8aab9d1cc?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp
- **5. Reader**
  - `8e482e49-c1c0-48d2-ad69-129002330361` Headway. image_url: https://mobbin.com/api/mcp/short/lYYN18uO · mobbin_url: https://mobbin.com/screens/8e482e49-c1c0-48d2-ad69-129002330361?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp
  - `a52dd380-49fa-4ad8-9e61-dad04a724cb5` Fable Contents. image_url: https://mobbin.com/api/mcp/short/IX2DZpXF · mobbin_url: https://mobbin.com/screens/a52dd380-49fa-4ad8-9e61-dad04a724cb5?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp
- **6. Text selection**
  - `c491cd50-9a5b-41ff-9e6b-a60dab87d0c7` Fable palette. image_url: https://mobbin.com/api/mcp/short/G7GdyDxF · mobbin_url: https://mobbin.com/screens/c491cd50-9a5b-41ff-9e6b-a60dab87d0c7?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp
  - `ee97ab8f-d8de-4f53-8e01-d7f7180ede9f` Matter highlight menu. image_url: https://mobbin.com/api/mcp/short/KTMhjRne · mobbin_url: https://mobbin.com/screens/ee97ab8f-d8de-4f53-8e01-d7f7180ede9f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp
- **7. Share card**
  - `f36c7efc-82cd-44b0-ad6f-28a27f78a7a0` Spotify Select lyrics. image_url: https://mobbin.com/api/mcp/short/7cGePdcn · mobbin_url: https://mobbin.com/screens/f36c7efc-82cd-44b0-ad6f-28a27f78a7a0?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp
  - `a5d4bf11-033d-44a0-95d7-f20e38195420` stoic. quote card. image_url: https://mobbin.com/api/mcp/short/3CZxTDdQ · mobbin_url: https://mobbin.com/screens/a5d4bf11-033d-44a0-95d7-f20e38195420?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp
- **8. Search**
  - `df9458bb-93ae-4866-b225-8d4a0f9e23d4` Apple Books Search Book. image_url: https://mobbin.com/api/mcp/short/Sk6DTMRQ · mobbin_url: https://mobbin.com/screens/df9458bb-93ae-4866-b225-8d4a0f9e23d4?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp
  - `85897856-0025-41a1-8ed1-87c5b8e8e6dc` Brink Search Transcript. image_url: https://mobbin.com/api/mcp/short/Qp2NhK1R · mobbin_url: https://mobbin.com/screens/85897856-0025-41a1-8ed1-87c5b8e8e6dc?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp

Search log: 14 Mobbin calls (2 flow searches, 12 screen searches), so the budget is used up. I opened the image of every flow screen cited above to check which screen ID matches which image.
