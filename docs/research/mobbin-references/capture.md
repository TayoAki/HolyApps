# Mobbin references: Capture: recording, importing and processing

Research notes from a Mobbin MCP search pass (iOS), 2026-11-28. Mobbin has no faith apps, so these are analog apps that solve the same job. Links open on Mobbin; image links in this file expire after 30 days. The synthesised recommendations live in [../flow-spec.md](../flow-spec.md).

## 1. Starting a capture

**References**
- [Otter AI: home with a center mic tab](https://mobbin.com/screens/3059c3e5-4853-457d-8f55-ae1c435586ca?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `3059c3e5-4853-457d-8f55-ae1c435586ca`. The middle tab is a large blue mic, and a "+" in the header holds the other sources. Each card shows the title, time, length and a summary snippet.
- [Otter AI: "+" bottom sheet](https://mobbin.com/screens/591c97c2-eb0b-49d7-9f45-309c58b0baa0?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `591c97c2-eb0b-49d7-9f45-309c58b0baa0`. It has two full-width rows: "Add Otter to a live meeting" and "Import audio or video file".
- [Fabric: "+" menu](https://mobbin.com/screens/a1786f37-6366-44fb-86f4-860e7ebd2a5e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `a1786f37-6366-44fb-86f4-860e7ebd2a5e`. A list of icons with labels: Note, Voice note, Upload, Camera, Link, Create new space. This is the closest match to Record / Import / Scan / Link.
- [ElevenReader: Import tab](https://mobbin.com/screens/499ce035-77a7-4fa7-9254-e3f3db60c2d5?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `499ce035-77a7-4fa7-9254-e3f3db60c2d5`. A center "+" tab opens a 2x2 grid: Paste a link, Upload a file, Scan text, Write text. The home screen repeats these as an "Upload & listen" row ([67ca761b](https://mobbin.com/screens/67ca761b-e802-41ad-ae8d-77d7f6421130?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).
- [Notion: compose menu](https://mobbin.com/screens/1d364040-ca74-40f4-a675-27492539f171?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `1d364040-ca74-40f4-a675-27492539f171`. The compose button opens "AI Meeting Notes / Chat / Page". The empty Meetings tab says "No meetings yet" and has a single "Start new meeting" link ([191a2416](https://mobbin.com/screens/191a2416-092d-487a-ab01-0ae3c3c64873?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).

**Pattern.** Recording is one tap from home. Otter uses a center tab; an older Otter home used a floating mic button ([136beef0](https://mobbin.com/screens/136beef0-4132-4c2b-ba4b-1010d04a9cbe?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)). Every other source is one level down: in a "+" sheet or menu (Otter, Fabric) or in an Import tab (ElevenReader). Notion is the outlier, because its recording is a block inside a new page.

**Recommendation for our sermon-notes app**
- Put a Record button in the center of the tab bar so recording starts in one tap. In a pew, the user has a few seconds before the sermon begins.
- A "+" in the header opens a sheet with Record live, Import audio or video, Paste YouTube or podcast link, and Scan a Bible passage, laid out as icon rows like Fabric's.
- Tapping Record creates the note right away. It shows in the library as "Recording…" at once, like Fabric's greyed "Untitled voice" card ([3aea1b2d](https://mobbin.com/screens/3aea1b2d-376d-49dc-99c2-066c7afe82e6?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).
- Start with a haptic only, no sound, because the church is quiet.
- Empty library: one line, a "Record your first sermon" button and a secondary "Import a recording" (like Notion's empty tab).

**Gaps**
- I found no audio-first app that offers Scan next to Record. Fabric's Camera row is the nearest.

## 2. Live recording screen

**References**
- [Otter AI: recording with a live transcript](https://mobbin.com/screens/d944a395-8fb1-4ef3-969b-b5d8fdd62eb8?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `d944a395-8fb1-4ef3-969b-b5d8fdd62eb8`. Tabs: Summary / Transcript / AI Chat / Comments. Transcript lines arrive with timestamps ("0:05 The 18th, 2021…"). The bottom bar has a waveform with 0:12, then "+", Pause, a red Stop and a highlighter button.
- [Granola: note sheet while recording](https://mobbin.com/screens/e96bd18e-eec7-49cf-87c3-ff38ab46a47e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `e96bd18e-eec7-49cf-87c3-ff38ab46a47e`. Typed notes fill the screen ("Write notes here..."), with an "Add to folder" chip and photo and camera icons. The copy reads "Granola will keep transcribing even with your phone locked." The bar holds Pause, 00:05, green level bars and a black "End".
- [Fabric: typed notes with a transcript overlay](https://mobbin.com/screens/325b348f-5710-41f7-a879-dd9e18c494b3?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `325b348f-5710-41f7-a879-dd9e18c494b3`. "My notes | Transcript" tabs. A grey live-transcript panel floats above a black pill with translate, mic, level, a red dot, 00:00:30 and "Stop".
- [Notion: inline recording block](https://mobbin.com/screens/02ba7855-7392-4218-acc7-1c9521149bdb?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `02ba7855-7392-4218-acc7-1c9521149bdb`. A Notes dropdown, waveform, Pause, red Stop, and "AI will summarize the notes and transcript". When paused, the waveform turns into dots and a "Resume" button appears ([80d07c1b](https://mobbin.com/screens/80d07c1b-b56f-4b06-a69a-8fe23be0f637?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).
- [Apple Journal: recorder in the style of Voice Memos](https://mobbin.com/screens/018e61b8-f87d-4388-8f76-5dee1efbb9b7?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `018e61b8-f87d-4388-8f76-5dee1efbb9b7`. A scrolling red waveform with a playhead and time ruler, a large 00:03.94, skip ±15, a red pause pill, a transcript icon and Done.
- [Brink: bookmark sheet in a podcast player (structure only)](https://mobbin.com/screens/8dce49b3-ca4b-40d2-b2ae-44bba3fee9ce?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `8dce49b3-ca4b-40d2-b2ae-44bba3fee9ce`. "Selected Time 22:38" on a waveform scrubber, a notes field prefilled with "Moment at 22:38", and a "Save Audio Snippet" toggle with a 30-second clip length.

**Pattern.** Every app shows elapsed time and a level meter or waveform, with a Stop/End in a different color. Most also have Pause (Otter, Granola, Notion, Journal); Fabric offers Resume after Stop ([79802f39](https://mobbin.com/screens/79802f39-c4c9-40c8-ac72-e98c1da5fdc9?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)). The transcript is always secondary: a tab in Otter, an overlay in Fabric, a dropdown in Notion. Granola and Fabric make the typing area the main surface. Only Otter puts a marking button in the recording bar, and its Comments tab later shows a highlight stamped "24:16" ([81fdc087](https://mobbin.com/screens/81fdc087-78cb-4b04-996c-4b53043b196d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)). Brink shows what a mark can hold: a time, an automatic label, a note and an audio clip.

**Recommendation for our sermon-notes app**
- Make the notes editor the main surface, as Granola and Fabric do, and make it dark by default for a dim sanctuary.
- Bottom bar, within thumb reach: timer, level meter, Pause, a large "Mark" button and Stop. Mark drops a chip into the notes ("12:41 Moment") with quick tags (Scripture, Quote, Application, Prayer). A sheet like Brink's lets the user add a note to it later.
- Make the live transcript an optional panel that can be collapsed, as in Fabric, and turn it off by default. That keeps the audio on the device until the user picks an AI feature.
- Under the bar, show "Keeps recording with your phone locked" (Granola).
- Stop opens a small "End recording?" sheet, because a stray tap at minute 40 loses the rest of the sermon.
- States to design: starting at 00:00:00 (Fabric [5f1897f2](https://mobbin.com/screens/5f1897f2-0d52-491b-b00e-cedb9fb7364b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)), recording, paused (Notion), and saving ("Saving voice note...", Fabric).

**Gaps**
- No app showed a list of marks during recording.
- No warning for silence or low input level.

## 3. Long and background recording

**References**
- [Apple Journal: Live Activity on the lock screen](https://mobbin.com/screens/19223d1d-da28-4082-adb1-5771944b5d47?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `19223d1d-da28-4082-adb1-5771944b5d47`. A purple waveform, 0:19 and one round Stop button.
- [Apple Journal: Dynamic Island](https://mobbin.com/screens/71538161-0f89-4e20-a575-5276efcd7cc9?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `71538161-0f89-4e20-a575-5276efcd7cc9`. The compact view has the waveform on the left and 0:14 on the right.
- [Granola: expanded Live Activity](https://mobbin.com/screens/68a8fed7-ea39-426f-8353-f114d87780dd?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `68a8fed7-ea39-426f-8353-f114d87780dd`. The app icon, "Taking notes... 1:39", a camera button and "End".
- [Beside: floating recorder over other screens](https://mobbin.com/screens/415f59ca-e04d-4923-a1c6-e9658d5d3687?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `415f59ca-e04d-4923-a1c6-e9658d5d3687`. A dark vertical pill on the right edge (logo, 0:05, level bars, Stop) stays on top while the user is in Settings. It appears when a toggle is turned on ([235b3a27](https://mobbin.com/screens/235b3a27-3b2f-4960-b10f-bf255ac84139?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).
- [Evernote: recording bar while typing](https://mobbin.com/screens/3ea49725-0f9a-4005-81bd-523ad8e47f21?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `3ea49725-0f9a-4005-81bd-523ad8e47f21`. A red bar under the navigation (Stop, waveform, 00:07), an "Audio recording in progress" chip in the note, and the keyboard open.
- [AllTrails: paused state on the lock screen (structure only)](https://mobbin.com/screens/8f7d0932-8181-43c9-89fd-b7307737212d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `8f7d0932-8181-43c9-89fd-b7307737212d`. A yellow "Paused" pill next to the activity name.

**Pattern.** Live Activities show elapsed time and one main control (Stop or End). Journal adds a waveform and Granola adds a camera button. Inside the app, the recording stays visible as a floating pill (Beside) or a pinned bar (Evernote). Notion's home card says "now with background recording" ([56bedefe](https://mobbin.com/screens/56bedefe-9bc9-4103-a9cb-b1433206ffa1?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)). Polarsteps does the opposite and shows a banner, "Do not lock your screen or close Polarsteps" ([a907b40a](https://mobbin.com/screens/a907b40a-7836-405e-9e8b-4f0630bb060f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).

**Recommendation for our sermon-notes app**
- Live Activity: waveform, elapsed time, Pause/Resume and Mark, using interactive Live Activity buttons (iOS 17+). Marking a moment without unlocking the phone is the feature that matters most in a pew. Make the paused state obvious, like AllTrails' pill.
- Dynamic Island: a red dot and the time in compact view, Mark and Stop in expanded view.
- When the user leaves the recording screen, for example to read the passage in a Bible tab, show a mini bar above the tab bar with the timer and Mark. Tapping it returns to the recording.
- Interruptions: if a call or another app takes the audio, pause automatically, change the Live Activity to "Paused: call", send a "Tap to resume" notification, and show a Resume banner when the user comes back.
- Save audio in chunks. After a crash, offer something like "Recovered 42 min of audio".
- Before starting, check that storage and battery will last about 60 minutes, and warn once if not.

**Gaps**
- No interruption, crash-recovery or low-storage states came up in the background-recording results. I did not search for them separately.

## 4. Importing

**References**
- [Otter AI: importing a file (flow)](https://mobbin.com/flows/8ac718a2-7d63-4cfd-bc88-5aecfa4cbe1f?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `8ac718a2-7d63-4cfd-bc88-5aecfa4cbe1f`. It goes from the "+" sheet to a quota dialog, "Pro offers 10 imports per month", with "Continue to import" ([397e25bd](https://mobbin.com/screens/397e25bd-c20b-4083-9b74-725547d9f4b5?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)). Then a top pill reads "Uploading 1 of 1 ... 47%" with Cancel ([6bf30084](https://mobbin.com/screens/6bf30084-5976-41bf-aa42-b0439b3c4eaa?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)), and the new item "Engineering Key Review Meeting_2" appears ([436ce49b](https://mobbin.com/screens/436ce49b-4ad5-41a1-8fe1-4489e8c04cc5?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).
- [Otter AI: Files picker](https://mobbin.com/screens/866f3e24-3f65-4678-9459-bf49b46299a7?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `866f3e24-3f65-4678-9459-bf49b46299a7`. The system picker, open at iCloud Drive › Downloads. The audio file "kick-off, 2.7 MB" can be picked and a Word file is greyed out. The note takes the filename as its title ([09f4c402](https://mobbin.com/screens/09f4c402-590e-4aa0-8ef1-fbfe66a870b6?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).
- [Blinkist: paste-a-link sheet (structure only)](https://mobbin.com/screens/bbf58a53-b45d-4853-b9f8-28488d6150fb?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `bbf58a53-b45d-4853-b9f8-28488d6150fb`. A sample podcast card with "Copy" ("Copy this link to quick start with Blinkist AI"), a field with a "Paste" button inside it, and "Extract Insights", which stays disabled until the field is filled.
- [Speechify: Paste Link to Listen](https://mobbin.com/screens/702c8759-ee34-4836-a8ac-2d0aa1f92d07?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `702c8759-ee34-4836-a8ac-2d0aa1f92d07`. A full screen with one field ("any-website.com/..."), a lightbulb tips icon and a disabled "Listen" button.
- [Otter AI: meeting link dialog](https://mobbin.com/screens/8188ee4c-9d4d-49f9-8df8-8cdb6946fe71?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `8188ee4c-9d4d-49f9-8df8-8cdb6946fe71`. A "Meeting URL" field, a "Paste URL from clipboard" link and "Add now".
- [Neuecast: podcast feed alert (structure only)](https://mobbin.com/screens/da4ed110-318c-4ce6-9604-748e3e5455d9?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `da4ed110-318c-4ce6-9604-748e3e5455d9`. A system alert, "Enter the podcast feed URL", with Cancel and OK.

**Pattern.** Files come through the system picker, limited to supported types. A pill across the top shows upload progress with Cancel while the user stays on the list, and the filename becomes the title. Links get one field, a shortcut to paste, and a button that stays disabled until there is input. Otter checks the import quota before the upload starts.

**Recommendation for our sermon-notes app**
- File: the system picker limited to audio and video, plus a share extension so "Share › [App]" works from Voice Memos, Files and the YouTube app.
- Link: one field. When the screen opens, offer any YouTube or podcast link on the clipboard, like Otter's "Paste URL from clipboard". After pasting, show a preview card (thumbnail, title, channel, duration) before an "Import sermon" button.
- Church livestreams often run 90 minutes or more with the sermon in the middle, so add start and end trim handles on the preview.
- Progress: a top pill with Cancel, as in Otter. The item appears in the library right away with an "Importing" badge.
- Errors: unsupported or private link, no audio track, file too long, and offline (keep it in a queue).

**Gaps**
- No link preview card with a resolved YouTube title and thumbnail, and no screen for trimming before import.

## 5. Saving and naming

**References**
- [Notion: new meeting with an automatic title](https://mobbin.com/screens/6ccdfc13-82d6-4f67-88ce-2700a0aa6a51?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `6ccdfc13-82d6-4f67-88ce-2700a0aa6a51`. The title is prefilled as "Meeting @Today 12:02 PM" before recording. After processing, the block gets a title taken from the content, "iPhone and AirPods Product Announcement" ([ac829a85](https://mobbin.com/screens/ac829a85-6eb1-4c89-80f2-668d3ca1c1c2?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).
- [Fabric: note named by AI](https://mobbin.com/screens/4020b3dd-ac0b-4fc0-939e-d6bbae3a065d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `4020b3dd-ac0b-4fc0-939e-d6bbae3a065d`. The note is "Untitled voice note" while recording, and the home card later reads "Practical UX Des...". There is no naming step.
- [Granola: "Add to folder" chip](https://mobbin.com/screens/e96bd18e-eec7-49cf-87c3-ff38ab46a47e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `e96bd18e-eec7-49cf-87c3-ff38ab46a47e`. The user files the note from the recording sheet itself.
- [Apple Notes: recorder's ⋯ menu](https://mobbin.com/screens/a863d460-df87-410e-8517-fe8e3e34b308?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `a863d460-df87-410e-8517-fe8e3e34b308`. Rename, Save Audio to Files, Share Audio, and Delete in red.
- [Telegram: naming before recording (structure only)](https://mobbin.com/screens/7a4f6c3c-7a71-4a3f-a92c-759f70e99061?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `7a4f6c3c-7a71-4a3f-a92c-759f70e99061`. A "Start Recording" alert with a prefilled name field, "Daily standup recording".
- [[untitled]: Cancel / Save / Retry](https://mobbin.com/screens/8a8ae0fd-0f4b-4369-b2ee-18dd88e7fb15?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `8a8ae0fd-0f4b-4369-b2ee-18dd88e7fb15`. A default title of "New Recording", a dB readout, and three actions under the waveform.

**Pattern.** AI note apps never stop the user with a save form. They use a date-and-time title at the start (Notion), the filename for imports (Otter), and a title from the content after processing (Notion, Fabric). Folder and other details are set on the recording screen (Granola) or from a menu (Apple Notes). Only simple recorders have a Save/Retry step.

**Recommendation for our sermon-notes app**
- No form after Stop. Set the title when recording starts, for example "Sermon · Sun, Nov 30", with the church from the user's profile.
- After the summary, suggest a title based on the content, with Accept and Edit.
- A half-height "Details" sheet, opened from the note header and offered once in a toast after Stop: Title, Speaker (from a remembered list), Church, Date (automatic), Series (pick or create), and Main passage (prefilled from the Scripture found).
- Prefill the speaker and series from last Sunday.
- For recordings under 30 seconds, ask "Discard short recording?" (compare [untitled]'s Cancel and Retry).

**Gaps**
- No recording sheet had speaker or series fields.

## 6. Processing state

**References**
- [Notion: uploading step](https://mobbin.com/screens/a36c0cce-9fbf-4a7d-85d2-cb49b46eab6f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `a36c0cce-9fbf-4a7d-85d2-cb49b46eab6f`. The block shows "Uploading audio". A toast at the bottom reads "Uploading meeting / Keep the app open for faster processing" with a progress ring.
- [Notion: transcribing step](https://mobbin.com/screens/a483c1af-bd45-4751-aa6b-d510acd34ac2?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `a483c1af-bd45-4751-aa6b-d510acd34ac2`. A checklist shows "✓ Uploading audio" and "Transcribing" with a spinner, and the toast changes to "Transcribing meeting".
- [Notion: ready toast](https://mobbin.com/screens/ac829a85-6eb1-4c89-80f2-668d3ca1c1c2?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `ac829a85-6eb1-4c89-80f2-668d3ca1c1c2`. "Summary ready / 'iPhone and AirPods Product Announcement' is ready to view" with a check mark.
- [Notion: retry](https://mobbin.com/screens/d40064c8-ea3b-417c-b760-5180febdd867?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `d40064c8-ea3b-417c-b760-5180febdd867`. A warning triangle on the block opens a popover: "Summary is taking longer than expected. You can retry to continue." with "Retry summary".
- [Otter AI: upload pill](https://mobbin.com/screens/026bddda-198c-4f6d-999f-d813f930d8af?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `026bddda-198c-4f6d-999f-d813f930d8af`. "Uploading 1 of 1 ... 95%" with Cancel. When the note is opened, a loader sits under its tabs ([cdc8891b](https://mobbin.com/screens/cdc8891b-2831-40ce-9071-243d472872d0?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).
- [Wispr Flow: automatic retry](https://mobbin.com/screens/45fa45f3-336e-40a0-8ff7-b3035da0b448?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `45fa45f3-336e-40a0-8ff7-b3035da0b448`. A "Retrying transcription" toast over a list with a skeleton row.

**Pattern.** Notion shows named steps as a checklist inside the note and repeats the current step in a toast at the bottom. Otter shows the upload percentage in a pill at the top. Fabric shows a spinner on the tab that isn't ready yet, its Summary tab ([79802f39](https://mobbin.com/screens/79802f39-c4c9-40c8-ac72-e98c1da5fdc9?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)). When processing finishes, the message names the generated title. A failure gets one plain sentence and a retry for the step that failed. Offline is a toast, "Working offline / Last sync on…" ([a335360d](https://mobbin.com/screens/a335360d-a12e-4032-8d58-c465a9fc181a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)). None of the results showed a time estimate or "we'll notify you".

**Recommendation for our sermon-notes app**
- After Stop, open the note right away. The audio, typed notes and marks all work without AI or a network.
- "Generate study" leads to the consent sheet (flow 8), then a checklist: Uploading (percentage and MB), Transcribing, Finding Scripture, Writing summary, Making flashcards. Each step gets a check mark, and the toast repeats the current one.
- Add what Notion is missing: a time estimate ("About 3 min for a 45-min sermon") and "You can lock your phone. We'll notify you when it's ready." Ask for notification permission at that moment. Upload in the background so the user never has to keep the app open.
- Show the transcript as soon as it exists, even if a later step fails.
- Show errors per step with "Retry [step]" as Notion does, retry once automatically as Wispr Flow does, and queue uploads while offline: "Will upload when you're back online".

**Gaps**
- No processing result showed a time estimate, a "ready" notification or an upload-failed screen.

## 7. Microphone permission denied

**References**
- [Microsoft Copilot: denied state (structure only)](https://mobbin.com/screens/f7eb3829-05da-4a2a-a987-e71c6c0d22fa?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `f7eb3829-05da-4a2a-a987-e71c6c0d22fa`. A full screen reading "Please allow microphone access in your settings so we can chat", with an X and "Allow access".
- [Truecaller: permission checklist (structure only)](https://mobbin.com/screens/dbeae924-9c68-493c-8d1d-aa8a7594c14a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `dbeae924-9c68-493c-8d1d-aa8a7594c14a`. Each permission has a status: Notifications has a green check, Contacts has a red "!" and "Permission is needed", and Microphone is listed below. There is a privacy line and an "Open settings" button.
- [Sonos: microphone help with an alternative (structure only)](https://mobbin.com/screens/dd171753-8f72-4edf-bf9b-eb90e13fead7?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `dd171753-8f72-4edf-bf9b-eb90e13fead7`. It lists what the microphone is used for, then a highlighted card, "What if I don't allow microphone access?", that explains the manual alternative.
- [Todoist: Ramble permission screen](https://mobbin.com/screens/a0eb481c-fba0-45c9-bdd0-b413c7c9f285?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `a0eb481c-fba0-45c9-bdd0-b413c7c9f285`. Example task cards sit above an "Enable Microphone" button.
- [Superlist: access granted](https://mobbin.com/screens/009aa75c-009f-47ef-9442-3101fbc9e152?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `009aa75c-009f-47ef-9442-3101fbc9e152`. "Superlist uses AI to summarize your audio into tasks, notes, or meeting summaries" and a "✅ Microphone enabled" pill.
- [[untitled]: system alert text](https://mobbin.com/screens/28f4773f-d4a0-4aba-a4f8-ee695799e345?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `28f4773f-d4a0-4aba-a4f8-ee695799e345`. The alert reads "We only use the microphone while you are recording audio."

**Pattern.** Before the system alert, apps explain what the microphone is for or show the result: Todoist's example tasks, and Superlist's AI explanation (shown here after access was granted). The denied state is usually one sentence and one button: Copilot, and OpenPhone's "Please enable access to microphone to make calls and record audio" ([b0d2d05a](https://mobbin.com/screens/b0d2d05a-7ef6-442f-ae1c-d1825a836622?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)). The better ones show each permission's status (Truecaller) or offer another way forward (Sonos).

**Recommendation for our sermon-notes app**
- Ask the first time the user taps Record, not during onboarding. First show a screen with a sample sermon note and a privacy line ("Recordings stay on your iPhone"), then the system alert with text like [untitled]'s.
- If access is denied, replace the recording screen with "Microphone is off for [App]", three steps (Settings › [App] › Microphone), an "Open Settings" button, and "Import a recording instead" as the alternative, as Sonos does.
- When the user comes back from Settings, check again and go straight to recording with a "Microphone enabled" confirmation, as Superlist does.
- Write separate copy for when Screen Time restricts recording, since Settings can't fix that.

**Gaps**
- No denied state from a recording or note app, and no screen with numbered steps for Settings.

## 8. Recording consent and AI privacy

**References**
- [Notion: consent line next to the start button](https://mobbin.com/screens/6ccdfc13-82d6-4f67-88ce-2700a0aa6a51?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `6ccdfc13-82d6-4f67-88ce-2700a0aa6a51`. Beside "Start transcribing", a truncated line begins "By starting, you confi...". During recording, a scrolling line shows "...being transcribed has..." ([02ba7855](https://mobbin.com/screens/02ba7855-7392-4218-acc7-1c9521149bdb?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).
- [Beside: Recording Consent setting](https://mobbin.com/screens/097d8daa-3c84-45f0-a49c-b85076539aaa?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `097d8daa-3c84-45f0-a49c-b85076539aaa`. A toggle and the exact message callers hear: "This call is recorded. To opt out, please ask the other party to stop recording."
- [X: "This Space is being recorded" (structure only)](https://mobbin.com/screens/a9b09fb6-0e68-4301-9b2e-3d02a6300ae8?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `a9b09fb6-0e68-4301-9b2e-3d02a6300ae8`. A REC badge, who will hear the recording, and how long it is kept ("X always keeps copies of Spaces for a limited time…"), with Learn more.
- [Evernote: Transcribe on an audio attachment](https://mobbin.com/screens/0eddd04a-e96d-4c4e-89ac-b311dd621919?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `0eddd04a-e96d-4c4e-89ac-b311dd621919`. Each audio chip has a green "Transcribe" button, so transcription is something the user chooses.
- [Duolingo ABC: privacy promise on the microphone screen (structure only)](https://mobbin.com/screens/5ac02ec1-67f7-4297-ba40-53d95c97e9a0?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `5ac02ec1-67f7-4297-ba40-53d95c97e9a0`. "We won't store any voice data!"

**Pattern.** Consent is either a small line of text by the start button (Notion) or a setting (Beside). Full sheets appear only when other people are being recorded, and they say who will hear it and how long it is kept (X). Evernote's per-file Transcribe button matches HolyNote's approach of sending audio only when the user asks.

**Recommendation for our sermon-notes app**
- Under the Record button: "Stays on this iPhone".
- The first time the user picks an AI feature, show a "How your audio is handled" sheet. It says what is sent (only this recording's audio), where it goes (the AI service), how long it is kept (state the real period), and that notes stay on the device. Buttons: "Continue" and "Not now". Don't show it again after Continue.
- Label AI buttons with what they send, for example "Generate study (uploads audio)".
- In Settings, add an "Ask before sending audio" toggle and a link to the full policy.
- On the microphone permission screen, add a line that doesn't block anything: "Some churches don't allow recording. Check first."

**Gaps**
- No note app explained that audio is sent to AI. Notion's full consent text is cut off, so I couldn't read it.

## Visual references

All screens are iOS. The image URLs expire after 30 days, so download the images rather than linking to them.

1. **Starting a capture**: Fabric menu `a1786f37-6366-44fb-86f4-860e7ebd2a5e`, image https://mobbin.com/api/mcp/short/YUaBWQ6y, [Mobbin](https://mobbin.com/screens/a1786f37-6366-44fb-86f4-860e7ebd2a5e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp). Otter home `3059c3e5-4853-457d-8f55-ae1c435586ca`, image https://mobbin.com/api/mcp/short/BIaiUYPV, [Mobbin](https://mobbin.com/screens/3059c3e5-4853-457d-8f55-ae1c435586ca?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp).
2. **Live recording**: Granola `e96bd18e-eec7-49cf-87c3-ff38ab46a47e`, image https://mobbin.com/api/mcp/short/ERCq8Qap, [Mobbin](https://mobbin.com/screens/e96bd18e-eec7-49cf-87c3-ff38ab46a47e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp). Otter `d944a395-8fb1-4ef3-969b-b5d8fdd62eb8`, image https://mobbin.com/api/mcp/short/0b7jd9sV, [Mobbin](https://mobbin.com/screens/d944a395-8fb1-4ef3-969b-b5d8fdd62eb8?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp).
3. **Background recording**: Journal Live Activity `19223d1d-da28-4082-adb1-5771944b5d47`, image https://mobbin.com/api/mcp/short/siwGBYFP, [Mobbin](https://mobbin.com/screens/19223d1d-da28-4082-adb1-5771944b5d47?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp). Beside floating pill `415f59ca-e04d-4923-a1c6-e9658d5d3687`, image https://mobbin.com/api/mcp/short/MRYb8DnV, [Mobbin](https://mobbin.com/screens/415f59ca-e04d-4923-a1c6-e9658d5d3687?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp).
4. **Importing**: Otter upload pill `6bf30084-5976-41bf-aa42-b0439b3c4eaa`, image https://mobbin.com/api/mcp/short/wN0yGDqS, [Mobbin](https://mobbin.com/screens/6bf30084-5976-41bf-aa42-b0439b3c4eaa?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp). Blinkist paste-a-link sheet `bbf58a53-b45d-4853-b9f8-28488d6150fb`, image https://mobbin.com/api/mcp/short/WdUHPbDr, [Mobbin](https://mobbin.com/screens/bbf58a53-b45d-4853-b9f8-28488d6150fb?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp).
5. **Saving and naming**: Notion automatic title `6ccdfc13-82d6-4f67-88ce-2700a0aa6a51`, image https://mobbin.com/api/mcp/short/0nFnUPeI, [Mobbin](https://mobbin.com/screens/6ccdfc13-82d6-4f67-88ce-2700a0aa6a51?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp). Apple Notes menu `a863d460-df87-410e-8517-fe8e3e34b308`, image https://mobbin.com/api/mcp/short/ZyodP6uj, [Mobbin](https://mobbin.com/screens/a863d460-df87-410e-8517-fe8e3e34b308?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp).
6. **Processing**: Notion steps `a483c1af-bd45-4751-aa6b-d510acd34ac2`, image https://mobbin.com/api/mcp/short/6FzQy2X4, [Mobbin](https://mobbin.com/screens/a483c1af-bd45-4751-aa6b-d510acd34ac2?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp). Notion retry `d40064c8-ea3b-417c-b760-5180febdd867`, image https://mobbin.com/api/mcp/short/mxYGWybm, [Mobbin](https://mobbin.com/screens/d40064c8-ea3b-417c-b760-5180febdd867?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp).
7. **Microphone denied**: Copilot `f7eb3829-05da-4a2a-a987-e71c6c0d22fa`, image https://mobbin.com/api/mcp/short/5NAhkQq7, [Mobbin](https://mobbin.com/screens/f7eb3829-05da-4a2a-a987-e71c6c0d22fa?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp). Truecaller `dbeae924-9c68-493c-8d1d-aa8a7594c14a`, image https://mobbin.com/api/mcp/short/HX4wMWaW, [Mobbin](https://mobbin.com/screens/dbeae924-9c68-493c-8d1d-aa8a7594c14a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp).
8. **Consent and privacy**: X recording notice `a9b09fb6-0e68-4301-9b2e-3d02a6300ae8`, image https://mobbin.com/api/mcp/short/2p9M72nL, [Mobbin](https://mobbin.com/screens/a9b09fb6-0e68-4301-9b2e-3d02a6300ae8?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp). Evernote Transcribe `0eddd04a-e96d-4c4e-89ac-b311dd621919`, image https://mobbin.com/api/mcp/short/HyqOc8lb, [Mobbin](https://mobbin.com/screens/0eddd04a-e96d-4c4e-89ac-b311dd621919?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp).

## Recording and note-taking apps on Mobbin (iOS)

- **Found, from your list:**
  - Otter (listed as "Otter AI")
  - Granola
  - Notion (AI Meeting Notes)
  - Speechify (link import only)
  - ChatGPT: the only screen seen was its dictation "Transcribing" state, not a record mode ([0069ce94](https://mobbin.com/screens/0069ce94-7f48-4420-b6eb-594f6f5bbdbd?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).
- **Not in any of the 14 searches:** Apple Voice Memos, Just Press Record, Plaud, Limitless, Superwhisper, Descript, Riverside, Fathom, Fireflies, AudioPen, Voicenotes. That they didn't show up doesn't prove Mobbin lacks them.
- **Other capture apps found and used above:** Fabric, Beside, Apple Journal, Apple Notes, Evernote, Wispr Flow, ElevenReader, Blinkist, Brink.

I used 14 Mobbin calls. I opened every screen cited from inside a flow at full size before describing it.
