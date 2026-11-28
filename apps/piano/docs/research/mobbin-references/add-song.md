# Mobbin references: Adding a song and turning it into an arrangement

Research notes from a Mobbin MCP search pass (iOS), 2026-11-28. No transcription or sheet-music app is on Mobbin (Moises, MuseScore, Simply Piano and mymusic5 all came back empty), so these are analogs: music-recognition screens, creator upload screens, audio clip pickers and AI processing screens. Links open on Mobbin; image links expire after 30 days. Everything cited here is saved in the Mobbin collection "Keyleaf flows (mymusic5 rival)". The synthesised recommendations live in [../flow-spec.md](../flow-spec.md).

## 1. The entry point (ADD-01)

**References**
- [Weverse: empty playlist with two tiles](https://mobbin.com/screens/99c5dfe9-441a-40da-a770-2c7f6164ecd2?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `99c5dfe9-441a-40da-a770-2c7f6164ecd2`. Two large dark tiles at the top, "+ Add song" and "My Library", above "No playlist. Create a playlist by adding songs or connecting to My Library."
- [Telegram: Audio attachment](https://mobbin.com/screens/6a4a3df9-5ae0-4610-a6d3-32369f8fe432?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `6a4a3df9-5ae0-4610-a6d3-32369f8fe432`. A sheet with one full-width "Select from Files" row, an illustration, "Send and receive files of any type, up to 2 GB", and a tab strip (File, Location, Checklist, Audio, Contact).
- [Spotify for Creators: Upload](https://mobbin.com/screens/b4165b7a-9222-485a-841c-77d47a14f583?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `b4165b7a-9222-485a-841c-77d47a14f583`. An upload icon, "Upload. Publish a finished episode from a single file. Supported file types: mp3, m4a, wav", a "Select a file" button, and a bottom card "Need to record an episode?"
- [Deezer: Search with SongCatcher](https://mobbin.com/screens/e2c8c5f1-613c-4c7b-a197-9157d03334af?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `e2c8c5f1-613c-4c7b-a197-9157d03334af`. A purple "What's this song? Tap to identify music or sing/hum" card sits between the search field and "Recent searches", with genre tiles below.

**Pattern.** Adding is one obvious button, and each source is a big target with a one-line description. Upload screens name the accepted formats up front and offer the other route (record) as a secondary card. Deezer puts "listen to identify" right inside search, next to typed search.

**Recommendation for Keyleaf**
- Centre tab "+" opens a sheet with three large rows: **Choose a file** ("MP3, M4A, WAV or a video from Files"), **Listen to a song playing** ("Hold your phone near the speaker"), **Import MIDI or MusicXML**. A fourth, smaller row: **Open a PDF to read** (view only).
- Repeat "Add a song you love" as the empty state of the Songs tab and of Home.

## 2. Choosing a file (ADD-02, ADD-04)

**References**
- [Spotify for Creators: Upload](https://mobbin.com/screens/b4165b7a-9222-485a-841c-77d47a14f583?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `b4165b7a-9222-485a-841c-77d47a14f583` (as above).
- [ElevenLabs: picked file row](https://mobbin.com/screens/81b818b5-6fa8-4a4c-a438-d09d01d6f83b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `81b818b5-6fa8-4a4c-a438-d09d01d6f83b`. After picking, the file shows as a row with a headphones icon, its name and ".mp3 · 9:00", an "Upload more files" link and a full-width Continue.

**Pattern.** System picker, then a confirmation row with the file's format and length before anything heavy happens.

**Recommendation for Keyleaf**
- After the Files picker, show the file as a row (name, format, length) and go straight to "Pick the part" (ADD-05). Reject files over 10 minutes with a clear line and a "Pick a part instead" button.

## 3. Listening to a song playing nearby (ADD-03)

**References**
- [Shazam: Listening for music](https://mobbin.com/screens/dbaaabb8-3e1a-42b3-b08a-742054c4924c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `dbaaabb8-3e1a-42b3-b08a-742054c4924c`. Full blue screen with pulsing rings around the logo, "Listening for music. Make sure your device can hear the song clearly", and a close button.
- [Deezer: SongCatcher](https://mobbin.com/screens/2cc90f8e-15a6-4b08-85e7-e111caf5542e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `2cc90f8e-15a6-4b08-85e7-e111caf5542e`. "Identifying the music around you…" with a ring animation and a fallback at the bottom: "Want to sing or hum instead? Sing now".
- [YouTube Music: play, sing or hum](https://mobbin.com/screens/c084de53-c77a-4191-ae2b-ed47292b7075?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `c084de53-c77a-4191-ae2b-ed47292b7075`. A gradient sheet with one line, "Play, sing, or hum a song", a history icon and one round waveform button.
- [[untitled]: new recording](https://mobbin.com/screens/8a8ae0fd-0f4b-4369-b2ee-18dd88e7fb15?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `8a8ae0fd-0f4b-4369-b2ee-18dd88e7fb15`. A musicians' app recorder: "0.0 dB" readout at the top left, "New Recording", a timer bubble (00:00.34) on a playhead, a red level trace, and Cancel / Save / Retry.

**Pattern.** Listening screens are full-screen, animated, and carry one instruction about placement ("make sure your device can hear the song clearly"). Deezer offers a fallback if listening fails. The musicians' recorder shows a dB readout and offers Retry.

**Recommendation for Keyleaf**
- Full-screen listening view: pulsing rings, a timer counting up to 60 seconds, a live level bar, and "Hold your phone near the speaker. Turn the volume up." A progress ring fills to the 15-second minimum, then "Stop and use this" is enabled. Stop at 60 seconds automatically.
- If the level stays low for 5 seconds: "We can barely hear it. Move closer or turn it up." If it's still low at the end: offer "Choose a file instead".

## 4. Picking the part to arrange (ADD-05)

**References**
- [[untitled]: loop region on a waveform](https://mobbin.com/screens/88c9ca8d-9522-4a82-9749-e47b1523d8b4?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `88c9ca8d-9522-4a82-9749-e47b1523d8b4`. A selected region drawn on the waveform with two white handles and a yellow playhead, "0:08 / 1:11", a "Hold to loop" button, Speed 80% and Pitch 0 st rulers, and a mini waveform with the region's times (0:07.59 to 0:14.82). Key and BPM tags sit under the title.
- [Edits: select the portion](https://mobbin.com/screens/48ae3095-3682-4b71-a1e2-b44e67f25a8d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `48ae3095-3682-4b71-a1e2-b44e67f25a8d`. A yellow-outlined clip on a timeline with "Drag to select the portion of the clip that you want in your audio", and cancel / confirm icons.
- [WhatsApp: song clip window](https://mobbin.com/screens/640937db-144b-46a0-923e-d2501fb9eccf?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `640937db-144b-46a0-923e-d2501fb9eccf`. A song card (title, artist) over a blurred cover, and a fixed 15-second window you drag along the waveform.
- [Messenger: clip with lyrics](https://mobbin.com/screens/5bd11b62-52a7-4ba2-b82f-35055f2b379f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `5bd11b62-52a7-4ba2-b82f-35055f2b379f`. Lyrics fill the sheet with the current line in blue, a "Remove lyrics" chip, a duration control (30) and the selection window on the waveform.

**Pattern.** A highlighted window on a waveform with handles, a play button to hear the selection, and the times shown. Messenger shows lyrics so people can find the part they want by words.

**Recommendation for Keyleaf**
- Pre-select the most repeated 30 to 60 seconds (usually the chorus) and say so: "We picked the part that repeats most." Handles to adjust, play to hear it, "Whole song" chip to take everything (up to 10 minutes).
- P1: show lyric lines along the waveform at their rough start times (from an audio-input model on OpenRouter) so people can find "the part that goes…". Lyrics are a finding aid only and never appear on the sheet.

**Gaps**
- None of the clip pickers suggests a section automatically.

## 5. Processing and the ready moment (ADD-06)

**References**
- [Brainly: Generating your notes](https://mobbin.com/screens/5dcf2f0b-0988-470d-b180-52b26ec69833?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `5dcf2f0b-0988-470d-b180-52b26ec69833`. A mascot, "Generating your notes. This may take a moment", and four step cards: Reading the conversation (checked), Identifying key concepts (checked), Structuring your notes (spinner, with a sub-caption "Ordering topics so they flow naturally…"), Final touches (grey).
- [CapCut: Processing 30%](https://mobbin.com/screens/292da231-da03-40fe-a540-7c5c7f88db54?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `292da231-da03-40fe-a540-7c5c7f88db54`. "Processing... 30%", "Translation will take about 1 minutes. After your media is uploaded, you can minimize this screen and view the progress in 'Recent tasks'", a vertical step list (Verify, Upload, Translate highlighted, Download) and a Minimize button.
- [Brainly: It's ready!](https://mobbin.com/screens/d8477686-4cbc-4ab3-9509-de8da59e2e0a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `d8477686-4cbc-4ab3-9509-de8da59e2e0a`. Two buttons after generation: "Review questions" and "Practice now!".

**Pattern.** Named steps, a sub-caption on the current one, a time estimate, and permission to leave (Minimize) with a place to find progress later. The handover offers check-first or go.

**Recommendation for Keyleaf**
- Steps: Uploading (with %) → Listening for notes → Finding the beat → Writing the melody → Adding left-hand chords → Making 4 levels. Sub-caption on the active step ("Most songs take about 30 seconds").
- "You can leave this screen. We'll let you know." The song row in the library shows the same progress. Push or local notification when ready if the app is in the background.
- When ready: open the sheet at the user's level with "Play the first line" and "Look it over".

## 6. Viewing a PDF you already own (ADD-07)

**References**
- [Polarsteps: book page viewer (structure only)](https://mobbin.com/screens/dacbba04-e74b-4b8e-9397-e439473dff48?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `dacbba04-e74b-4b8e-9397-e439473dff48`. Page spread on a dark background, up and down page buttons and first/last jumps on the left, and a vertical "5-6 / 14" counter.

**Pattern.** Big page-turn targets and a page counter, nothing else on screen.

**Recommendation for Keyleaf**
- PDF reader in landscape or portrait with tap zones (right third = next page, left third = back), a page counter, and optional Bluetooth page-turner support (they send arrow keys).

**Gaps**
- No sheet-music reader is on Mobbin; forScore and Piascore are not indexed.
