# The wedge

Researched 2026-11-28. Working name: **Keyleaf** (slug `piano`, bundle id `com.holyapps.piano`). Sources are in [teardown.md](teardown.md), [competitors.md](competitors.md) and [last-30-days.md](last-30-days.md).

## 1. The wedge in one sentence

**We win on turning any song you love into clean sheet music at the level you can actually play, ready to practise within two minutes and paid for per song with no coins, for self-taught pianists whose song isn't in a catalogue or isn't worth a coin pack.**

The product promise on screen: "Any song. Your level. Real sheet music."

## 2. Evidence

### What users said

| Date | Source | Quote | Points at |
|---|---|---|---|
| 2026-11-13 | mymusic5, App Store ★4 | "I wish users could pay directly for the sheet music they want rather than having to purchase coins first… pay the exact price for each piece" | One price per song |
| 2026-11-14 | Anything Piano, App Store ★5 | "I had this piece from a game I really wanted to play on piano. But sadly there was no sheet music for it… it's like a dream come true" | The song isn't in any catalogue |
| 2026-11-25 | Hacker News, Aurelia | "a complete beginner at piano… mostly just care about learning OSTs from games and shows… everything felt either outdated or not focused on ease of learning" | Game and show music, ease for beginners |
| 2026-11-02 | Falling Note, App Store ★3 | "abysmally overpriced… two initial transcriptions before the app locks… thirty seconds… $149 a year" | AI rivals price people out |
| 2026-11-03 | Falling Note, App Store ★4 | "Why all of a sudden is there a 15 minute limit per week on songs? Paying 150 a year should let me have unlimited." | Caps erode trust |
| 2026-10-29 | Anything Piano, App Store ★4 | "You can only get a few songs using the Ai before it asks you to pay a subscription… some kind of a free plan. Even if it was just once a month" | Low-commitment entry |
| 2026-11-07 | Reprise, App Store ★4 | "I tried a full song arrangement and only got the vocals and it 80% accurate" | Full transcriptions of mixes are unreliable; simplified levels are safer |
| 2026-11-19 | Anything Piano, App Store ★3 | detects "the notes that come next… ruined all my learning experience" | Listening feedback must be conservative |
| 2026-11-27 | Hacker News, ScoreTagger | Note names on a sheet remove one of "2 mental translation processes" | Beginners need note names on real notation |
| Context, 2026-10-20 | mymusic5, App Store ★4 | "a sheet that costs 459 coins… the cheapest amount you can buy is 750 for $10" | The coin wallet over-charges single purchases |
| Context, 2026-08-30 | mymusic5, App Store ★1 | 30-second view; "I'm willing to make one myself by ear" | People will make their own sheet if they can |
| Context, 2026-07-17 / 10-02 | Anything Piano, App Store | wants "a sheet music mode in addition to the piano roll" and an "editing feature" | Sheet music plus correction is the missing pair |

### Numbers

- mymusic5 makes about $100K a month on about 30K downloads (user's chart estimate), about $3.30 per download, mostly from single-sheet coin purchases (*inferred* from the in-app purchase list). People already pay per song.
- Three "any song" apps launched in 2026 and gathered ratings fast: Reprise 611 (since June), Falling Note 378 (since March), Anything Piano 225 (since July), against 186 for mymusic5 (since April). The job is real.
- The best-rated any-song apps charge $39.99 (Reprise) to $179.99 (Anything Piano) a year; only small ones go lower (NoteFlow AI at $20.99 to $27.99 a year, 66 ratings, reviews about crashes). Piano2Notes is the only one that sells a single transcription for a one-time price ($2.99 token), and it returns a raw transcription, not an arrangement at your level (competitors.md).

### What we infer

- A beginner arrangement needs the **melody and the chords**, not every note. Those survive messy transcriptions better than full piano parts (*inferred* from the Reprise and dettato comments; to be measured).
- The coin wallet earns money from leftover balances, which is why mymusic5 keeps it (*inferred*).

## 3. Why mymusic5 can't or won't fix it quickly

- **Its business is a licensed marketplace.** It pays sellers "50% of the Sales Revenue", lists "10,000+ creators" and has "contracts with several copyright associations and international publishers" (seller page). Arranging any song for free with AI would undercut the creators who drive its YouTube funnel and could break its publisher deals. Its 2026 news is about more official catalogue deals (DOVA-SYNDROME, HYBE, Nexon), not user-generated arrangements.
- **Coins are the revenue engine.** Flat-priced packs with no bulk discount leave balances behind. Switching to one price per sheet means giving up that leftover money (*inferred*).
- **Its practice tools are tied to store sheets.** "AI PLAY" sits on purchased sheets, not uploads (screenshot, *inferred*). Making uploads playable would need recognition of arbitrary PDFs, which is a different and harder problem.
- **The AI rivals made other choices.** Anything Piano is piano-roll-first and its sheet view is still in development; Falling Note and Anything Piano sell $144 to $180 a year with tight free limits and new caps; Reprise and Piano2Notes output a raw transcription and send people to other software to fix it. Any of them could add level arrangements and a fair price, so on them our edge is focus and speed, not a moat. We say so in Risks.

## 4. Who it's for first

**Self-taught players, roughly 13 to 30, with a keyboard or digital piano at home, who learn anime, game, K-pop and pop songs from YouTube and TikTok piano covers.** Many read slowly or not at all, which is why note names and a Level 1 matter. This is the same audience that buys from mymusic5 through creator links (Gabriel Piano reviewer, 2026-11-14) and the audience of the any-song apps (game-music reviewer, 2026-11-14; Aurelia, 2026-11-25).

- **Where they gather** (*inferred*, Reddit and YouTube were not reachable from here): comments under piano covers asking for sheets, r/piano and r/pianolearning, TikTok piano tutorials, Discord servers of cover creators.
- **What they search** (*inferred* from the App Store titles that rank for these terms): "[song] piano sheet music", "[song] easy piano", "[song] piano tutorial", "turn a song into sheet music", "audio to sheet music", "piano app any song".
- **App Store keywords to target:** any song, sheet music, piano, easy, beginner, transcribe, notes. Avoid the target's name.

## 5. How it shows up in the first session

Under two minutes from first open to playing their own song:

1. **0:00** Welcome: "Any song. Your level. Real sheet music." One button.
2. **0:10** Three taps: pick the level card that looks playable (four tiny notation samples), say what you play on (keyboard with USB/Bluetooth, digital piano, acoustic piano), pick a genre.
3. **0:25** "Add a song you love": **Choose a file** (Files, AirDrop, Voice Memos), **Listen to it playing** (hold the phone near a speaker for 15 to 60 seconds), or **Try a free classic** (holiday carols are on top in December).
4. **0:40** The app suggests the most-repeated 45 seconds (usually the chorus) on a waveform. One tick confirms it's for personal practice.
5. **0:45 to 1:30** A checklist runs: "Listening for notes", "Finding the beat", "Writing the melody", "Adding left-hand chords".
6. **1:30** The song's name over a clean **Level 1** sheet: melody in the right hand, in an easy key, with note names on each note. "Play the first line" starts wait mode; the app waits for each note through the mic or MIDI and the sheet moves on as you play.
7. **1:50** One tap on **Level 2** adds a left-hand root note under the same melody.

The moment of difference: their song, which mymusic5 doesn't have or sells for a coin pack, appears as sheet music they can read, in full, with no coupon and no 30-second limit.

## 6. What we copy as table stakes, and what we skip

**Copy (table stakes):** mic and MIDI input with wait mode; loop a passage; tempo slider; metronome and count-in; one hand or both; playback of the arrangement; the sheet follows you (auto-scroll, which is our version of auto page turn); levels per song; a library; PDF viewer for sheets people already own (P1); print; note names in letters or Do-Re-Mi; fast in-app support.

**Skip on purpose:**
- A licensed catalogue of chart songs, and any store of other people's arrangements.
- Coins, wallets or credit packs. Every purchase is one App Store product with one price.
- Link import from YouTube or streaming services (Terms of Service and App Review risk). Files, recordings and MIDI only.
- Public sharing of arrangements of copyrighted songs. Sharing is for performance clips (P2) and public-domain pieces.
- Claims about which wrong note you played in mic mode. Mic mode waits for expected notes; MIDI gives note-level marks.
- Reading arbitrary PDFs into playable scores (optical music recognition). PDFs are view-only.
- 4-hands ensemble, challenges with leaderboards, and video export with falling-note effects (DeepPiano's pitch) at launch.

## 7. The number that proves it

**Bring-your-own first play rate:** the share of new installs that add their own song (file, recording, MIDI or MusicXML) and finish the first section of it in wait mode within 24 hours of install.

**Target: 30% in the first 30 days after launch.**

Guardrails we watch next to it: arrangements that reach "ready" (target 90% or more of submissions), median time from tapping Arrange to seeing the sheet (target 60 seconds or less for a 60-second clip), and the share of first arrangements reported as "wrong notes" (target under 20%).

## 8. Risks, and what would change our mind

| Risk | What we do | Change our mind if |
|---|---|---|
| Transcription of full band mixes is too messy even for Level 1 | Start users on the chorus, show a confidence note, steer to piano covers, solo recordings and MIDI when confidence is low, and give them the note editor. Measure per source type | Fewer than half of first arrangements from full mixes are kept (practised again within 7 days) after 4 weeks. Then lead with piano recordings, MIDI and classics, and add source separation as a server worker |
| Copyright and App Review | Personal-use framing and a consent tick, no catalogue, no public sharing of copyrighted arrangements, no link downloading, DMCA contact and a report button | Apple rejects the build on 5.2 grounds or a rights holder complains. Then restrict to user recordings of their own playing, MIDI, MusicXML and public domain |
| mymusic5 buyers want one creator's specific arrangement | We don't compete for those sales | Interviews show most of our installs only want creator arrangements; then partner with independent arrangers who sell outside mymusic5 |
| An AI rival ships level arrangements with editing at our price | Ship faster, keep the one-song price, focus on readable notation | Reprise, Falling Note or Anything Piano ships editable Level 1 to 3 sheet music at $40 a year or less. Then compete on the practice loop and support speed |
| Mic detection is unreliable on acoustic pianos | Wait mode only checks expected notes, chords count when most notes are heard, hands-separate default, MIDI recommended | Users report "it skipped ahead" or "it didn't hear me" in more than 15% of mic sessions |
| Bring-your-own first play rate under 15% after 4 weeks | Test onboarding that starts with a classic and moves to "now your song" on day 2 | It stays under 15% with both orders. Then the wedge is not working |

## 9. Alternatives considered

1. **A fair-price sheet store: one price per sheet, no coins, no expiry.** It answers the loudest mymusic5 complaint directly. It lost because it needs a licensed catalogue and a supply of arrangers. mymusic5 already has 10,000+ creators and publisher contracts, and a new two-sided marketplace can't deliver value in the first two minutes. We keep the pricing idea (one App Store purchase per song) inside the wedge.
2. **Listening practice and page turns for the PDFs you already own.** It would work with any store's sheets. It lost because turning a photographed or PDF piano score into playable notes (optical music recognition) is not reliable with the vision models on OpenRouter, and open-source recognisers need a Python and GPU stack outside a small Node API. forScore, Piascore and Newzik already own the PDF reader. We ship a plain PDF viewer as P1 parity.
3. **A real-time AI coach for public-domain classics.** It avoids licensing entirely. It lost because mymusic5's buyers want anime, K-pop and pop rather than classics, mic wrong-note detection is unreliable (Piano Tree removed it), and Simply Piano, flowkey and Skoove already cover structured learning with huge catalogues. Public-domain pieces stay in Keyleaf as the free shelf.

## Buildability

- **Notes from audio** come from Spotify's open-source Basic Pitch model (Apache-2.0), which has an npm package that runs in Node with TensorFlow.js. This is the one part that is not an OpenRouter call, because no hosted model there returns timed note events. It runs inside the same small Node API at no API cost.
- **Arranging** (beat, key, melody, chords, levels, MusicXML) is deterministic TypeScript in a shared package that runs on the server and on the phone.
- **OpenRouter** (the only provider available; the shared key has a small budget) handles the parts language models are good at, all on `google/gemini-2.5-flash-lite`: the practice coach's one-line tips (about $0.0001 each), cleaning up song titles from file names, and (P1) lyric lines with rough times to help find the chorus (about $0.001 a minute of audio).
- **Fallback if the server can't host Basic Pitch:** launch with MIDI and MusicXML import plus the free classics, which keeps level arrangements and practice but loses "from any recording".
