# Mobbin references: Song page, score, levels and practice

Research notes from a Mobbin MCP search pass (iOS), 2026-11-28. Duolingo's Music course is the only piano-practice product on Mobbin; the rest are analogs (a musicians' audio app, language and quiz apps, workout countdowns). Links open on Mobbin; image links expire after 30 days. Everything cited here is saved in the Mobbin collection "Keyleaf flows (mymusic5 rival)". The synthesised recommendations live in [../flow-spec.md](../flow-spec.md).

## 1. Song page and practice modes (SONG-01, PRAC-01)

**References**
- [Duolingo: Perform Hot Cross Buns](https://mobbin.com/screens/fd1798ab-8a92-4752-b815-7cfa89489814?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `fd1798ab-8a92-4752-b815-7cfa89489814`. Landscape card on pink: "Perform Hot Cross Buns, Zari's version", an illustration of a character with a keytar, a HIGH SCORE tile (0), a STARS tile (three empty stars) and one "PLAY +20 XP" button.
- [Speak: roleplay with two modes](https://mobbin.com/screens/8e6149f0-02f6-4b24-b8fa-029f51b26f3d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `8e6149f0-02f6-4b24-b8fa-029f51b26f3d`. A segmented control at the top (Chat mode / Immersive mode), a scene description, a "Tasks" card with three unchecked goals, "View phrasebook" and a blue "Start lesson".
- [Brilliant: Level 1 lesson card](https://mobbin.com/screens/8ad69ea6-81ed-4197-863d-ccba9f524a8f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `8ad69ea6-81ed-4197-863d-ccba9f524a8f`. "Thinking in Code", a purple "LEVEL 1" label, an illustration, then a card with two steps (Warm up, checked; Repeating Patterns) and one "Start".

**Pattern.** One start button. The mode is a segmented control above it. The song card shows the best result so far (score, stars) so a replay has a target.

**Recommendation for Keyleaf**
- Song page: title, artist, source, level chips (1 2 3 4) with the current level filled, a sheet preview of the first lines, the best result at this level (stars), and one "Practise" button. A segmented control "Wait for me / Play along" sits above it. Secondary: Listen, Loop a part, Print.

## 2. Notation with live feedback (SONG-02, PRAC-02, SONG-08)

**References**
- [Duolingo Music: lesson (flow)](https://mobbin.com/flows/3220cb10-b230-442a-8e23-6faa0a191e6b?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `3220cb10-b230-442a-8e23-6faa0a191e6b`. Nineteen landscape screens: rhythm reading, "Drag the notes to the keys", "Fill in the time signature", "Match the pairs", and the unit path.
- [Duolingo: "Oops"](https://mobbin.com/screens/1ccd10c2-415c-4a2d-8c09-2238a643511d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `1ccd10c2-415c-4a2d-8c09-2238a643511d`. A treble staff turned into a lane: colour-coded notes (C purple, D orange, E green) with their letter on the note head travel to a playhead line; a three-key keyboard on the left has the same colours; an avatar says "Oops" on a miss.
- [Duolingo: "Great! x12"](https://mobbin.com/screens/907ba910-67eb-45f1-bf53-7195f3c84c6c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `907ba910-67eb-45f1-bf53-7195f3c84c6c`. The hit note glows green on the playhead and on the key, and a streak counter reads "Great! x12".
- [Duolingo: "Perfect!"](https://mobbin.com/screens/32ee1c70-7f9d-494b-bd0d-7871cb911650?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `32ee1c70-7f9d-494b-bd0d-7871cb911650`. The final note lands with a burst and "Perfect!".
- [Duolingo: Play the following notes](https://mobbin.com/screens/8505e175-db90-4203-adbe-c995b0532e3a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `8505e175-db90-4203-adbe-c995b0532e3a`. "Play the following notes" with a queue of four round note tokens (C C E E) beside the keys, a listening icon above them, and the first key highlighted.
- [Apple Music: Sing (structure only)](https://mobbin.com/screens/d4a6d414-51a2-4b37-8a3a-aa279a037e0f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `d4a6d414-51a2-4b37-8a3a-aa279a037e0f`. The current lyric line is large and bright, the next lines dimmed, the view scrolls with playback; a vocal slider sits on the right.

**Pattern.** Feedback is shown on the note itself (glow, colour) and in one short word ("Great!", "Oops", "Perfect!"), with a streak counter for consecutive hits. Letter names on note heads and matching key colours help beginners. Karaoke-style views keep the current line bright and the next ones visible.

**Recommendation for Keyleaf**
- Real staff notation (not a lane), rendered from MusicXML. The cursor is a vertical bar over the current notes. Hit notes turn green; in wait mode the next expected notes pulse softly. A short word appears at the top right for streaks ("8 in a row") and nothing scolding on a miss in mic mode.
- Level 1 and 2: letter names (or Do-Re-Mi) inside note heads, as Duolingo does.
- The current system is full contrast; the next system is visible below so the eye can read ahead (Apple Music Sing). The page scrolls one system at a time as you finish a line.

**Gaps**
- No sheet-music renderer with a live cursor is on Mobbin. Engraving quality is ours to get right (OpenSheetMusicDisplay or Verovio).

## 3. Levels (SONG-03, PROG-04)

**References**
- [Brilliant: level cards (flow)](https://mobbin.com/flows/20ad012b-2683-4c0c-beb8-8ff62c6f509e?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `20ad012b-2683-4c0c-beb8-8ff62c6f509e`. Four level cards, each with a sample and a one-line description.
- [Tolan: "Level 2!"](https://mobbin.com/screens/434afe5a-4578-4531-a329-54663d478fcc?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `434afe5a-4578-4531-a329-54663d478fcc`. "Level 2!" with a green "READING UNLOCKED!" badge on a card, "Read now" and "Continue".
- [Edits: Beats with Off / Less / More](https://mobbin.com/screens/aaf68682-a415-4c66-a1d5-7695dac7c04b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `aaf68682-a415-4c66-a1d5-7695dac7c04b`. Beat markers as dots under a waveform, the selected one in yellow, a "Delete" button, and "Generate beats: Off / Less / More" as a three-part segmented control with a reset icon.

**Pattern.** A level is a visible, named step with a sample of what changes. Moving up is celebrated with a badge and an immediate "use it now" action. Edits shows how a few-step density control looks.

**Recommendation for Keyleaf**
- Level switcher as four chips over the sheet (1 First notes · 2 Easy · 3 Both hands · 4 Full). Switching re-renders in place and keeps the cursor on the same bar. A one-line caption says what changed ("Level 2 adds a left-hand note on each bar").
- When the user plays a section at a level with 90% or more notes hit twice, show "Ready for Level 2?" with "Try Level 2" and "Not yet" (Tolan's pattern).

## 4. Tempo, loop, key and BPM (SONG-04, SONG-06, PRAC-04)

**References**
- [[untitled]: loop region with speed and pitch](https://mobbin.com/screens/88c9ca8d-9522-4a82-9749-e47b1523d8b4?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `88c9ca8d-9522-4a82-9749-e47b1523d8b4`. A selected region, "Hold to loop", Speed 80%, Pitch 0 st, region times, and "adjust" / "stems" tabs.
- [[untitled]: varispeed at 100%](https://mobbin.com/screens/21f7cf8d-9db4-4513-a2ef-819baf617e8b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `21f7cf8d-9db4-4513-a2ef-819baf617e8b`. The same panel before a region is set: VARISPEED and GAIN pills, Speed and Pitch rulers with a centre marker.
- [[untitled]: key picker](https://mobbin.com/screens/8c18917c-95a5-4c93-bea3-993fe16aa182?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `8c18917c-95a5-4c93-bea3-993fe16aa182`. A popover from the "Set Key" tag: a row of sharps/flats (C#/Db, D#/Eb, F#/Gb, G#/Ab, A#/Bb), a row of naturals (C to B) and Minor / Major buttons.
- [[untitled]: BPM popover](https://mobbin.com/screens/ca5f91e5-900c-441a-9d46-f800b5e4f4f9?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `ca5f91e5-900c-441a-9d46-f800b5e4f4f9`. "Key: A Maj · BPM: Set BPM" tags under the title; the BPM popover has minus, a BPM field, plus and a fine ruler.

**Pattern.** Musician tools keep speed as a percentage on a ruler, a loop as a region with handles, and key and tempo as small tags that open compact pickers.

**Recommendation for Keyleaf**
- Bottom practice bar: Play/Pause, tempo as a percentage (40% to 120%, steps of 5), loop toggle, hands (Right / Left / Both), metronome. Loop is set by tapping the first and last bar on the sheet (bars highlight), with a "Hold to loop" shortcut on the current line.
- Key and tempo tags on the song page open the key picker and BPM popover; changing key re-arranges on the device.

## 5. Count-in (PRAC-01)

**References**
- [Alan: "Starting in 5"](https://mobbin.com/screens/75be4461-ac40-494f-8fe6-69289a2e2058?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `75be4461-ac40-494f-8fe6-69289a2e2058`. "Starting in" above a large purple 5, the goal below ("Walk 300 steps in the next 5 min to complete the challenge") and a red "Cancel challenge".

**Recommendation for Keyleaf**
- One bar of metronome clicks with a big beat number over the sheet ("1 2 3 4"), the goal underneath ("Bars 1 to 4, right hand, 70%"). In wait mode there is no count-in; the app waits for the first note.

## 6. Session results (PRAC-05, PRAC-07)

**References**
- [Babbel: results with "Correct my mistakes"](https://mobbin.com/screens/3f19cfed-6f89-46fc-b1af-188088273652?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `3f19cfed-6f89-46fc-b1af-188088273652`. "Awesome! Continue learning and challenge yourself!", "Answered correctly: 12/15", a row of streak dots with a flame, "Learn every day to keep your streak alive", then "Correct my mistakes (3)" (outline) and "Continue learning" (filled).
- [Uxcel: Exercise complete](https://mobbin.com/screens/190e3dd2-239c-4f71-8eb3-b9cc2ab459f0?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `190e3dd2-239c-4f71-8eb3-b9cc2ab459f0`. Two of three stars filled, "Exercise complete!", rows for XP 250, Accuracy 97, Hints 0, Time 03:59, and Continue.
- [Quizlet: You're learning!](https://mobbin.com/screens/ed1ddb57-4ef7-47a5-a9f5-60aafbbf2014?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `ed1ddb57-4ef7-47a5-a9f5-60aafbbf2014`. A 70% donut, Correct 7 and Incorrect 3, "Next steps" with "Practice with Learn" (filled) and "Take a new test", then the answers below.
- [Duolingo: completing a music lesson (flow)](https://mobbin.com/flows/93f3e3ec-a6f7-44c4-9319-81930368110a?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `93f3e3ec-a6f7-44c4-9319-81930368110a`. Ends on "You made 0 mistakes" with three stat tiles.

**Pattern.** A headline, one main number, a short list of stats, and two next steps: fix what went wrong, or carry on. The fix button carries the count ("Correct my mistakes (3)").

**Recommendation for Keyleaf**
- Summary sheet: stars for the section, "Notes hit 46/52", time practised, and the bars that needed most waits shown as a strip of bar numbers. Buttons: "Loop bars 9–12 (slow)" (built from the weakest bars) and "Play the next section". A one-line coach tip from the server sits above the buttons.

## 7. Sound check (PRAC-06)

**References**
- [Babbel: microphone sensitivity](https://mobbin.com/screens/aca1437e-12f6-4343-ba19-5cf51515d5d6?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `aca1437e-12f6-4343-ba19-5cf51515d5d6`. Settings > Microphone: "Say something! Adjust the sensitivity until the dot stays in the green area while you speak." A Volume bar with a moving dot and a Sensitivity slider.
- [[untitled]: recorder with dB](https://mobbin.com/screens/8a8ae0fd-0f4b-4369-b2ee-18dd88e7fb15?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `8a8ae0fd-0f4b-4369-b2ee-18dd88e7fb15`. A "0.0 dB" readout and a live level trace.

**Recommendation for Keyleaf**
- "Play middle C" with a live level bar and a big note name that shows what the app hears. Then "Play C–E–G together". Pass: "Sounds good." Fail: tips (move the phone onto the music stand, lift the sustain pedal, quiet room) and a sensitivity slider like Babbel's.

## 8. Print and export (SONG-07)

**References**
- [Canva: Save as](https://mobbin.com/screens/22db95ee-5140-45da-92dc-2c9ae2c9102f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `22db95ee-5140-45da-92dc-2c9ae2c9102f`. A sheet listing JPG, PNG (Suggested badge, checked), PDF Standard, PDF Print, SVG, MP4 Video and GIF, each with a "Best for…" line.
- [Craft: Share & Export](https://mobbin.com/screens/177ef850-67cd-4fda-b3ab-3d5004b5dc1c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `177ef850-67cd-4fda-b3ab-3d5004b5dc1c`. "Export As / Transfer" tabs, then rows for PDF, Print, MS Word, Image, Markdown, E-mail and links.

**Recommendation for Keyleaf**
- Export sheet with "Best for" lines: Print (AirPrint), PDF ("best for printing and sharing with your teacher"), MusicXML ("open in MuseScore, Sibelius, Dorico"), MIDI ("open in GarageBand or a DAW").

## 9. Fixing a note (SONG-05)

**References**
- [Edits: Beats](https://mobbin.com/screens/aaf68682-a415-4c66-a1d5-7695dac7c04b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `aaf68682-a415-4c66-a1d5-7695dac7c04b`. Selecting one marker shows a single contextual action (Delete) under the timeline.
- [[untitled]: key picker](https://mobbin.com/screens/8c18917c-95a5-4c93-bea3-993fe16aa182?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `8c18917c-95a5-4c93-bea3-993fe16aa182`. A compact popover for a musical choice.

**Pattern (structure only).** Select one item, get a short row of actions for that item.

**Recommendation for Keyleaf**
- Tap a note in edit mode: it turns blue and a floating bar shows ▲ ▼ (semitone), "Octave", "Longer", "Shorter", "Delete", "Hear it". Tap a chord symbol: a picker of the chords that fit the bar. Undo in the header.

**Gaps**
- No notation editor or piano-roll editor is on Mobbin. The editing interaction is ours to design and test.
