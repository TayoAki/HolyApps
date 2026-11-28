# Last 30 days: what piano players said (2026-10-29 to 2026-11-28)

Researched 2026-11-28. The `/last30days` skill's engine is not installed in this container, so this was done by hand with the sources the brief allows:

- **App Store reviews** for mymusic5 and 20 competitors (10 most recent per app, scraped from each store page).
- **Hacker News** through the Algolia API (`created_at_i > 1793232000`), queries: piano, sheet music, music transcription, musescore, MusicXML, page turn.
- **WebSearch** in extended mode, about 20 queries (app name plus review, reddit, pricing, alternative; category plus reddit 2026).
- **WebFetch** of pages the search pointed to (MWM, MPAG seller page, Piano Tree blog, kobi.music, The Upcoming).

**What is thin.** Reddit returns 403 here and WebSearch refuses the reddit.com domain filter. Twelve queries that named r/piano, r/pianolearning or r/learnpiano returned no Reddit threads, only listings and blogs. YouTube searches returned no dated creator videos about mymusic5 or piano sheet apps. So the Reddit and YouTube voice is missing from this file. App Store reviews and Hacker News carry most of the 30-day evidence. Items outside the window are marked "context".

## 1. mymusic5 users (App Store, US)

Source: https://apps.apple.com/us/app/mymusic5-sheet-music-piano/id6739216869?see-all=reviews

| Date | ★ | What they said |
|---|---|---|
| 2026-11-14 | 5 | "I had downloaded this app due to several notable piano players such as Gabriel Piano using this as their primary sheet music store… customer service responding in less than an hour on a weekend. I also received free sheet music on sign up." |
| 2026-11-13 | 4 | "I wish users could pay directly for the sheet music they want rather than having to purchase coins first. It would be much more convenient and straightforward to pay the exact price for each piece of sheet music instead of having to buy coins in set amounts." |
| 2026-11-09 | 5 | "lots of sheet music… I had a problem with a coupon and the mymusic5 team was quick to respond to my email and get the issue fixed!" |
| 2026-10-26 (context) | 5 | Came from the website for one song; the sign-up coupon didn't appear until support explained it. |
| 2026-10-20 (context) | 4 | "if you just wanted to buy one sheet that costs 459 coins, well the cheapest amount you can buy is 750 for $10… I downloaded the app to get the 1 free sheet promotion, initially it didn't apply, which it seems a lot of people have this issue." |

Context from MWM (data as of 2026-11-27): 100K+ downloads, 4.1 from 1.8K ratings worldwide, 3.4 from 567 written reviews (189 one-star). Satisfaction recovered to +46.4 in September and +38.0 in October after a summer dip. Source: https://mwm.ai/apps/mymusic5-sheet-music-piano/6739216869

**Read:** in the window, the praise is for support and the catalogue; the complaint is the coin wallet. Nobody in the window comments on the AI listening.

## 2. People using "any song" AI piano apps (App Store, US)

| Date | App | ★ | What they said | Link |
|---|---|---|---|---|
| 2026-11-19 | Anything Piano | 3 | "whenever I play a key this thing detects that I'm playing the notes that come next which is extremely annoying and ruined all my learning experience." | [store](https://apps.apple.com/us/app/id6761146933?see-all=reviews) |
| 2026-11-14 | Anything Piano | 5 | "I had this piece from a game I really wanted to play on piano. But sadly there was no sheet music for it… Holy guacamole it's like a dream come true. I was surprised how accurately it transcribed the notes." | same |
| 2026-10-29 | Anything Piano | 4 | "You can only get a few songs using the Ai before it asks you to pay a subscription. Then, no more songs… it would be great if there was a way to get at least a few songs… on some kind of a free plan. Even if it was just once a month." | same |
| 2026-11-07 | Reprise | 4 | "I tried a full song arrangement and only got the vocals and it 80% accurate… to pay a weekly or yearly subscription to not have consistent accuracy is why I give the 3 star." (later raised to 4) | [store](https://apps.apple.com/us/app/id6779112344?see-all=reviews) |
| 2026-11-04 | Reprise | 4 | Wants "up to 20 minute file uploads" and options when exporting MIDI so long notes "don't blur together, specifically with chords." | same |
| 2026-11-03 | Falling Note | 4 | "I've been paying for pro the whole time. Why all of a sudden is there a 15 minute limit per week on songs? Paying 150 a year should let me have unlimited." | [store](https://apps.apple.com/us/app/id6760156164?see-all=reviews) |
| 2026-11-03 | Falling Note | 5 | "the loop button doesn't seem to be working anymore since the last update." | same |
| 2026-11-02 | Falling Note | 3 | "Very, very well designed but abysmally overpriced… You get two initial transcriptions before the app locks further transcribing behind a paywall. You don't even get to hear the entirety of said transcriptions (thirty seconds)… you pay $149 a year." | same |
| 2026-11-26 | DeepPiano | 1 | "Scam and fake ad… fake demo on social media but it can't work in the app at all." | [store](https://apps.apple.com/us/app/id6642699519?see-all=reviews) |

Context (before the window, same apps): Anything Piano users ask for "a sheet music mode in addition to the piano roll" (2026-07-17) and an "editing feature" (2026-10-02). Reprise users praise "Songs that I could never find the sheet music for now come alive" (2026-09-22).

**Read:** demand for "the song nobody arranged" is real and people pay for it. In the window the complaints are about price, free limits, caps and accuracy on full mixes, not about the idea.

## 3. Other sheet-music and learn-piano apps (App Store, US)

| Date | App | ★ | What they said | Link |
|---|---|---|---|---|
| 2026-10-31 | MuseScore | 5 | "my favorite feature has got to be the audio playback, where you can listen to and control the speed of most scores… i've gotten better at reading music by being able to hear how it's written." Mentions "an occasional audio sync glitch" on long medleys. | [store](https://apps.apple.com/us/app/id835731296?see-all=reviews) |
| 2026-11-17 | Artie | 2 | "The learn function actually waits til you play, but I wish the free play was also like that… The app barely ha[s songs]." | [store](https://apps.apple.com/us/app/id6746756746?see-all=reviews) |
| 2026-11-03 | Piascore | 2 | "Since the last update, it has been consistently deleting my markings." | [store](https://apps.apple.com/us/app/id406141702?see-all=reviews) |

No review in the window for Simply Piano, flowkey, Musicnotes, Sheet Music Direct, Skoove, Yousician, Piano Marvel or Harmono in the 10-review samples.

## 4. Hacker News

| Date | Post | What it shows | Link |
|---|---|---|---|
| 2026-11-17 | "Show HN: I made an audio-to-MIDI model 60x more efficient" (dettato), 311 points | An open audio-to-MIDI model (about 20M parameters) that its author says beats MuScriptor 1.3B. Commenters on 11-20: it "works pretty well on solo instruments, but definitely gets confused when multiple instruments are played at the same time"; it provides note offset and velocity; one asks for "a way to map audio offset in a recording to labels in sheet music" because "even beat detection in fairly standard jazz recordings fails often". The author says it doesn't produce playable sheet music. | [HN](https://news.ycombinator.com/item?id=50526023) · [page](https://kobi.music/research/dettato) |
| 2026-11-27 | "Sheetlytic – Take a photo of sheet music and hear it play" | Built by a piano teacher's husband because "students return home after their lessons and forget how a piece is supposed to sound." | [HN](https://news.ycombinator.com/item?id=50666520) |
| 2026-11-27 | "Put note names on PDF/image sheet music" (scoretagger.com) | The author argues that reading a new piece involves two "mental translation processes" and note names remove one. | [HN](https://news.ycombinator.com/item?id=50672398) |
| 2026-11-25 | "Aurelia – Open-source 3D MIDI piano practice app" | "a complete beginner at piano—I bought a cheap MIDI keyboard and mostly just care about learning OSTs from games and shows… everything felt either outdated or not focused on ease of learning, so I… built Aurelia." A commenter compares it to Synthesia. | [HN](https://news.ycombinator.com/item?id=50642011) |
| 2026-11-05 | "Show HN: Get Better at Piano with Noodle" | An improvisation companion for digital pianos. A commenter asks for Android support. | [HN](https://news.ycombinator.com/item?id=50377933) |
| 2026-11-10 | "Sheet Music Deserves Better, So We Built Our Own Company [video]" | 1 point, no discussion. | [HN](https://news.ycombinator.com/item?id=50435619) |

**Read:** builders keep making their own tools for the same three gaps: hearing what a sheet sounds like, reading it (note names), and playing the game or show music they love. Open audio-to-MIDI models are getting smaller and better, but they still struggle with full mixes and beat placement.

## 5. Web articles and pages

| Date | Source | What it says |
|---|---|---|
| 2026-11-11 | The Upcoming, "The seven best piano learning apps for adult beginners" (sponsored, affiliate links) | Lists Skoove, flowkey, Yousician, Simply Piano, Piano Marvel, Playground Sessions, Pianote. Notes that Piano Marvel scores "download and print as a PDF", Playground has "printable sheet music for everything it teaches", and Pianote "has no microphone or MIDI input". [link](https://www.theupcoming.co.uk/2026/11/11/the-seven-best-piano-learning-apps-for-adult-beginners/) |
| Updated 2026-09-02 (context) | Piano Tree blog | "This is why Piano Tree's microphone mode does not flag wrong notes… We had it, the detection was not reliable enough to do it with confidence, and we removed it." Mic detection can confirm single notes and clean chords, but not which wrong note you played. [link](https://piano-tree.com/blog/piano-app-acoustic-piano) |
| Fetched 2026-11-28 (context) | mymusic5 seller page | "50% of the Sales Revenue is paid to the seller"; "contracts with several copyright associations and international publishers"; "10,000+ creators". [link](https://www.mymusic5.com/artist-onboarding) |
| 2026-06-16 (context) | Asia Business Daily | MPAG to launch official sheet music for 18,000 DOVA-SYNDROME tracks through mymusic5. [link](https://view.asiae.co.kr/en/article/2026061609274031646) |
| 2026-09-26 (context) | Trustpilot, Simply Piano | A reviewer charged £118.32 for an annual plan they say they had cancelled. [link](https://uk.trustpilot.com/review/www.simplypiano.com) |

## What the 30 days point to

1. **The song you want is often not in any catalogue**, and players will pay to get it on paper: the Anything Piano game-music review (11-14), the Aurelia author (11-25), Reprise's "never find the sheet music" (context), mymusic5's "only one that has the sheet" (context).
2. **Price shape matters as much as price.** Coins in packs (mymusic5, 11-13), two free tries and 30-second previews (Falling Note, 11-02), a silent 15-minute cap on a $150 plan (11-03), "a few songs then no more" (Anything Piano, 10-29).
3. **Accuracy on full mixes is the weak point of AI transcription** (Reprise 11-07, dettato thread 11-20). A product that needs only melody and chords for beginners is less exposed than one that promises the full arrangement (*inferred*).
4. **Listening feedback must be honest.** Detection that races ahead (Anything Piano 11-19) ruins practice; one app removed wrong-note flags rather than be wrong (Piano Tree, context).
5. **Support speed is mymusic5's real strength** in the window (11-14, 11-13, 11-09). A rival has to match it.
