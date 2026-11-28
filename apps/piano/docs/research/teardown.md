# mymusic5: Sheet Music & Piano teardown

Researched 2026-11-28. mymusic5 is not on Mobbin (see [mobbin-check.md](mobbin-check.md)), so this teardown comes from its App Store listing and store screenshots, third-party directories, and MPAG's own pages:

- App Store: https://apps.apple.com/us/app/mymusic5-sheet-music-piano/id6739216869 (listing, in-app purchase list, privacy label, 6 iPhone screenshots, 10 most recent reviews)
- iTunes Lookup API: https://itunes.apple.com/lookup?id=6739216869&country=us
- MWM (download milestones, ratings worldwide, satisfaction by month): https://mwm.ai/apps/mymusic5-sheet-music-piano/6739216869
- MPAG company site: https://www.mpaghq.com/en
- mymusic5 seller page: https://www.mymusic5.com/artist-onboarding
- Google Play listing (package `com.mpaghq.mymusicfive`): https://play.google.com/store/apps/details?id=com.mpaghq.mymusicfive

Anything marked *inferred* is our reading of a screenshot or a review, not something a source states.

## At a glance

| | |
|---|---|
| Name | mymusic5: Sheet Music & Piano. Tagline in the description: "FIVE, Practice Made Easy." |
| Promise | "mymusic5 listens to your playing in real time, turns sheet music pages automatically, and gives you instant feedback on every note and rhythm." |
| Developer | MPAG Inc. (Korea). MPAG says MyMusicSheet is now known as mymusic5 (mpaghq.com) |
| Category | Music (also Utilities). Age 4+. 238.6 MB. iOS 16.6+, iPhone and iPad |
| Released | App Store first release **2026-04-09**. v1.95.0 shipped 2026-11-27 ("improved overall stability, performance, and various features"). The user's chart says "Released Nov 12", which is neither the store release date nor the latest version date; it may be a chart-entry date. MWM files the app under "apps released in March 2025", which suggests an earlier release in another storefront or on Android (*inferred*) |
| Rating | 3.77 from 186 US ratings on 2026-11-28 (3.78 from 187 a few hours later). MWM shows 4.1 from 1.8K ratings worldwide and 3.4 from 567 written reviews, with 280 five-star and 189 one-star reviews: a polarised spread. Google Play shows about 4.4 to 4.6 (search summary, not checked on the page) |
| Languages | 9: Dutch, English, French, German, Italian, Japanese, Korean, Spanish, Chinese |
| Price | Free download. Two kinds of purchase: **Cash packs** (a coin currency) and a **Starter Pack** subscription |
| Traction (estimates) | User's chart tool: about 30K downloads and about $100K revenue last month, so roughly $3.30 per download. MWM: 100K+ downloads, milestone reached in August 2026; "Outside top 30" in US Free Music on the day we checked |
| Catalogue | "Over 600,000 sheet music pieces": Anime, K-Pop, Pop, Classical, Jazz, Ensemble, Film Scores, CCM. "Popular YouTuber arrangements added daily". "Multiple difficulty levels for every piece" |

## Pricing (App Store in-app purchase list, US)

| Product | Price | Per 100 Cash |
|---|---|---|
| 300 Cash | $3.99 | $1.33 |
| 375 Cash | $4.99 | $1.33 |
| 750 Cash | $9.99 | $1.33 |
| 1500 Cash | $19.99 | $1.33 |
| 3750 Cash | $49.99 | $1.33 |
| 7500 Cash | $99.99 | $1.33 |
| Starter Pack (1 Month) | $5.99 | |
| Starter Pack (1 year) | $29.99 | |

- Every pack costs the same per coin, so buying more gives no discount (calculated from the list above).
- One reviewer's example: a sheet priced at 459 coins, when "the cheapest amount you can buy is 750 for $10" (App Store review, 2026-10-20). At $1.33 per 100 coins, 459 coins is about $6.10, and the rest of the pack stays in the wallet.
- The Starter Pack gives "10 leveled sheet music pieces" (description). The store screenshot labels it "10 Curated Song for Every Level" and shows songs at Lv.2 to Lv.8.
- A reviewer says printing through printer apps needs "the lifetime" (2026-06-29). No lifetime product appears in the US in-app purchase list, so it may be sold on the website (*inferred*).
- The library screenshot marks two purchased sheets as **"Expired"** (Golden, Flower D...) and one as "Free". So some purchases are time-limited (*inferred*). MWM's review summary mentions "a 90-day access plan". Older Trustpilot reviews of mymusicsheet.com mention download windows of one year or 90 days.

## Business model behind the store

- **Creators supply the catalogue.** The seller page says "50% of the Sales Revenue is paid to the seller", lists "10,000+ creators" and "100+ top-tier musicians", and claims "100M+" active users in "150+" countries (MPAG's own marketing numbers, fetched 2026-11-28).
- **MPAG holds the licences.** "mymusic5 has contracts with several copyright associations and international publishers", and "some songs may have regional sales restrictions due to copyright issues" (seller page).
- **YouTube is the funnel.** A search summary of the partners page (partners.mymusic5.com, which did not render for us) says creators "add mymusic5 sheet links to your videos and earn $0.40 for every purchase". A five-star reviewer came "due to several notable piano players such as Gabriel Piano using this as their primary sheet music store" (2026-11-14), and others arrived from the website with a free-sheet coupon (2026-10-26, 2026-09-23).
- **Official deals.** In June 2026 MPAG signed with Tracks (Japan's DOVA-SYNDROME BGM platform) for official sheet music, and it has released official scores with HYBE's New Epic Base and for Nexon games such as MapleStory (Asia Business Daily, archyde).

## Information architecture (from the 6 store screenshots)

The sources show no tab names. The screenshots show these screens:

1. **Practice (landscape).** A grand staff with a playhead and a triangle marker. A tooltip reads "Ready to find the right octave?". Note-name chips sit left of the staff in solfège ("Do", "Mi"), and a missed note is a red chip. A bottom bar has Play, a loop icon, "0.75x" and a hand icon. A mode switcher offers **Practice** (AI badge), **Challenge** (AI badge) and **4-Hands**. A second shot shows an orange "3" count-in and played notes in orange on the staff.
2. **Store.** "Hits & New Sheet Music", "600K + Titles", blurred score covers (The Fate of Ophelia / Taylor Swift, Flower Dance / DJ Okawari).
3. **Starter Pack.** "Start Your Journey With Our Pro Starter Pack", a "Basic" badge, a "Starter Pack" button, then cards with level tags: Lv.2 Always With Me (Yumi Kimura), Lv.3 The Fate of Ophelia (Taylor Swift), Lv.6 Golden (K-Pop Demon Hunters), Lv.7 Merry-Go-Round of Life, Lv.8 First S... Beethoven's "Sonata 3rd mov." appears too.
4. **Auto-flip player.** A floating toolbar: "108bpm", "Both Hands", Play, "Auto-Flip", "Report". A metronome pop-up shows 129 with minus/plus and a 30 to 240 range.
5. **Library.** "Purchased" shelf with "AI PLAY" badges and Free/Expired labels, an "Added" shelf for uploads, and an "Add Sheet Music" button. Header claims "PDF Viewer" and "Easy Uploads".
6. **Promo.** "Master a Song Just in 7 days. Flawless real-time AI coaching."

*Inferred:* the "AI PLAY" badge sits only on purchased sheets, not on uploaded ones, so listening practice and auto-flip seem to need a sheet from the store. Uploaded PDFs look view-only.

## Onboarding

No source shows the onboarding screens. screensdesign.com has no page for mymusic5. What reviews and the privacy label show:

- An account is needed: the label declares Email Address, and reviewers "sign up" to get the welcome coupon.
- The welcome offer is the main hook from the website. It often fails: "I couldn't figure out why I didn't get my coupon" (2026-10-26), "initially it didn't apply, which it seems a lot of people have this issue" (2026-10-20), "didn't get at first and had to contact support" (2026-09-26), "it simply did not work" (2026-09-23), "they only offer 30% off" (2026-06-08).
- Free viewing is limited: "I could view 1 music sheet a day… I can only view it for 30 SECONDS… You can't screenshot it or screen record" (2026-08-30).

## Main flows (as far as sources show)

- **Find a sheet.** Search and browse a 600K catalogue by genre and creator. Each sheet has a level (Lv.1 to Lv.8 seen).
- **Buy.** Top up Cash in a fixed pack, then spend coins on the sheet. A free first sheet is promised for new users.
- **Practise.** "AI Practice: real-time feedback on notes, rhythm, and octave". "AI Challenge: test your skills in a game-like format". "Ensemble: play along with accompaniment". Section repeat, tempo control, built-in metronome, one hand or both.
- **Play hands-free.** "The app listens through the microphone, follows your playing note by note, and turns pages at exactly the right moment." Works with acoustic or digital pianos. MIDI supported.
- **Library.** Purchased, uploaded and PDF sheets in one place, with a PDF viewer.
- **Report.** A "Report" button on the player toolbar (screenshot).

## Privacy label (developer-declared)

| Section | Data |
|---|---|
| Data used to track you | Usage Data: Advertising Data |
| Not linked to you: third-party advertising | Advertising Data |
| Not linked to you: analytics | Device ID, Advertising Data, Other Usage Data |
| Not linked to you: product personalisation | Advertising Data, Other Usage Data |
| Not linked to you: app functionality | Email Address, **Audio Data**, Device ID, Product Interaction, Advertising Data, Other Usage Data, Crash Data, Other Diagnostic Data |

Audio Data is collected for app functionality, which fits the listening features (*inferred*: some audio processing may run on their servers).

## What reviewers say (App Store, 10 most recent, plus MWM summary)

| Theme | Evidence |
|---|---|
| Support is fast and fixes things | "customer service responding in less than an hour on a weekend" (★5, 2026-11-14). "very helpful, responsive" (★4, 2026-11-13). Coupon "fixed" after one email (★5, 2026-11-09). Answer "within 24 hours" (★5, 2026-10-26). MWM: customer support is the second most mentioned topic (17) |
| The catalogue and the creators | Came for Gabriel Piano (2026-11-14). "it has one of my favorite piano artist's sheet music" (2026-06-29). "the only one that has the music sheet I'm looking for" (2026-08-30) |
| Coins in fixed packs | "I wish users could pay directly for the sheet music they want rather than having to purchase coins first… pay the exact price for each piece" (★4, 2026-11-13). 459-coin sheet vs a 750-coin minimum (★4, 2026-10-20). Android reviewers say sheets can't be bought by card directly (search summary of Google Play reviews) |
| Too expensive for the quality | "even a very basic single-line score can cost more than $5" and "the quality was extremely poor considering the price" (★1, 2026-09-23). "maybe a little expensive" (2026-10-20). Google Play reviewers say prices "nearly doubled since the app launched" (search summary) |
| Promotions that fail | Six of the 10 most recent reviews describe a coupon or welcome offer that did not work as promised at first (2026-11-09, 10-26, 10-20, 09-26, 09-23, 06-08) |
| Locked viewing and printing | 30-second view, no screenshots (★1, 2026-08-30). Printing needs "the lifetime" (★5, 2026-06-29) |
| AI features | MWM: "AI features" is the most mentioned topic (28 mentions). No recent US review describes how well the listening works |

MWM's satisfaction score by month dropped from +54.9 in May 2026 to +14.8 to +18.2 in June to August, then recovered to +46.4 in September and +38.0 in October. Its reviews summary says "mostly positive", with pricing structure and PDF download as the negative topics.

## What mymusic5 gets right

1. **The catalogue is what people search for.** Anime, K-pop, game and YouTuber arrangements, in levels, from 10,000+ creators. Fans arrive from their favourite pianist's video.
2. **Practice is built into the sheet.** Listening feedback, auto page turning, loops, tempo and accompaniment sit on the sheet you just bought, so the purchase turns into a practice session straight away.
3. **Licensing is solved for them.** Contracts with copyright associations and publishers let creators sell covers of chart songs legally.
4. **Support turns bad moments into five-star reviews.** All four of the most recent reviews (2026-10-26 to 2026-11-14) praise support by name.
5. **Coins earn money twice.** Fixed packs leave a balance that pulls people back to buy again (*inferred* from the 459 vs 750 example).

## Gaps we can exploit

| Gap | Evidence |
|---|---|
| A song that isn't in the catalogue can't be played | "This app is the only one that has the music sheet I'm looking for" (2026-08-30). Anything Piano reviewer: "a piece from a game I really wanted to play on piano. But sadly there was no sheet music for it" (2026-11-14). HN: a beginner who "mostly just care[s] about learning OSTs from games and shows" built his own practice app (2026-11-25) |
| You can't pay the price of one sheet | Coin packs only (reviews 2026-11-13, 2026-10-20) |
| Expensive per piece, uneven quality | "more than $5" for a single-line score (2026-09-23) |
| You can't see the whole sheet before paying | 30-second view (2026-08-30) |
| Sheets can expire, printing is gated | "Expired" labels in the store screenshot; print needs "the lifetime" (2026-06-29) |
| The welcome offer often fails | 6 of the 10 most recent reviews |
| AI practice seems tied to store sheets | "AI PLAY" badges only on purchased sheets in the screenshot (*inferred*) |
| One level per purchase | Each sheet is one arrangement at one level. Moving up a level means buying another arrangement (*inferred* from level tags per card) |
