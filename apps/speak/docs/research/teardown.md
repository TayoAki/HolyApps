# Talko: Learn English with AI teardown

Researched 2026-11-28. Talko is not on Mobbin (see [Is Talko on Mobbin?](#is-talko-on-mobbin) below), so this teardown comes from its App Store listing, its nine App Store screenshots, its website and two app-intelligence directories:

- App Store: https://apps.apple.com/us/app/talko-learn-english-with-ai/id6762030901 (listing, IAP list, version history, privacy label, ratings histogram and 10 reviews, pulled 2026-11-28)
- screensdesign.com (a 45-screen walkthrough with captions, onboarding order and paywall): https://screensdesign.com/apps/talko-learn-english-with-ai/
- mwm.ai (downloads milestones, ratings, satisfaction score, trust index): https://mwm.ai/apps/talko-learn-english-with-ai/6762030901
- talkogo.com (developer site): https://www.talkogo.com/

Anything marked *inferred* is our reading of screenshots or captions, not something a source states.

## At a glance

| | |
|---|---|
| Name / subtitle | Talko: Learn English with AI, "Speaking & Language Practice" |
| Promise | "Freezing Up? Tongue-Tied? Can't Get the Words Out?" Realistic everyday conversations for "international students, travelers, and newcomers" |
| Developer | Soly Limited (only app under this seller account, per iTunes lookup of artist id 1892570287). Bundle id `com.talko.ai.language.learning`. Contact talko@talkogo.com |
| Released | **2026-05-04** on the App Store (v1.0.1 May 9). The user's chart tool says "Released Nov 23": that is likely the date it entered the chart they track, not the launch (*inferred*). v1.4.1 shipped 2026-11-25 |
| Release cadence | 21 versions in 7 months, 5 of them between Nov 2 and Nov 25, 2026. Every release note is the same line: "We've fixed a few issues and made learning smoother than ever." |
| Rating | **4.7 from 6,431 ratings** on the store page (lookup API: 6,387). Histogram: 5★ 5,549 (86%), 4★ 395, 3★ 150, 2★ 89, 1★ 248 (3.9%) |
| Chart | #91 in Education on the store page on 2026-11-28. The user's tool shows #80 |
| Price | Free download. "Talko Pro" Weekly **$9.99** and **$14.99**, Yearly **$59.99** and **$119.00** (both listed, so probably price tests or regional tiers, *inferred*). 3-day free trial on weekly (screensdesign) |
| Paywall placement | **Early**: right after a 3-screen feature carousel, before any question (screensdesign, 00:12–00:29) |
| Traction (estimates) | User's tool: ~60K downloads and ~$50K revenue last month. screensdesign: $131.4K revenue and 70K installs (period not stated). mwm: 100K+ downloads, reached in October 2026; 6.7K ratings; satisfaction score (NASS) +75.4 over Nov 2025 to Oct 2026, +76.5 in October |
| Marketing claims in screenshots | "#1 App for English Learners", "50x cheaper than a tutor", "5M+ users". The 5M figure conflicts with mwm's 100K+ downloads and is not verified |
| Platforms | iPhone and iPad, iOS 15+. 261.4 MB |
| Interface languages | English plus 16: Filipino, French, German, Hindi, Indonesian, Italian, Japanese, Korean, Portuguese, Russian, Simplified Chinese, Spanish, Thai, Traditional Chinese, Turkish, Vietnamese |
| Privacy label (developer-declared) | Used to track: location. Linked to you: usage data (product interaction). Not linked: coarse location, device ID, diagnostics. **No audio data or user content is declared**, although the app records the learner's voice for feedback (*inferred*: the label looks incomplete) |
| Current App Store event | "MAJOR UPDATE: Meet Animated Videos", "Explore everyday English through animated videos!", running 2026-11-25 to 2026-12-26 |

## Information architecture

Three tabs are visible in a screenshot: **Home**, **Clips** and **me**. Home is a learning path; Clips holds the animated video content (*inferred* from the tab name and the Nov 25 event); me holds profile and settings. A "My Topics" dropdown and a **PRO** badge sit at the top of the topic browser.

## Onboarding (screensdesign walkthrough, in order)

1. App Tracking Transparency prompt, before anything else
2. Splash, then a 3-screen feature carousel (scenario-based speech practice, real-life scenarios, a progress chart with statistics), each with Continue
3. **Paywall** (Talko Pro weekly, 3-day free trial shown as "3-day free trial activated" on a toggle, "Try for Free", a feature comparison, then the system purchase sheet)
4. Native language (cards with flags)
5. **Time in the country**: "how long have you been in the US", first option preselected
6. Goals: "What Conversations do you want to master first?", choose up to 2 of 4 cards: Handle daily life by yourself (getting a card, seeing a doctor, filing taxes), Advance your career (job interviews, meetings, managing up), Know and defend your rights (billing disputes, rental issues, facing discrimination), Build your social life (making friends, chatting, understanding cultural memes)
7. Goal validation (a social-proof statistic)
8. Gender
9. Age
10. Speaking level (four options from "Just getting few words" to "I express my social nuance", per screenshot 9)
11. Listening level
12. Daily time (5 minutes selected in the walkthrough)
13. Plan generation
14. Rating warm-up modal with five stars and "Maybe Later", then the **system rating prompt**, before the user has had a single conversation
15. Plan roadmap: progress graph, social proof, a fast-food lesson preview, **Get my plan**

About 9 questions, with the paywall before all of them. The rating prompt arrives before any value is delivered.

## Main flows observed

**Home (learning path)**
- A card "Master fast-food ordering" over a path of hexagon steps with checkmarks, and a character illustration (screenshot 3)
- Tapping a step opens a sheet: "Roleplay · Order like a local" with **Continue** and **Start Over**

**A lesson has four steps** (screenshots 4 to 7, captions "See & Spot", "Listen & Repeat", "Practice & Perfect", "Speak & Shine")
1. **See & Spot**: a short scene (illustrated photo of a fast-food counter or a restaurant host) plays with dialogue bubbles and a pause control, then **Start Learning**
2. **Listen & Repeat**: the tutor explains ("The cashier might start with: 'Hi! What can I get for you?'"), with speaker icons, highlighted key words, and **Text**, **Translation** and **Slow** chips; a large mic button with a waveform. Repeating earns an "x1" badge
3. **Practice & Perfect**: "Reply in English:" with an audio prompt, a big card showing the expected answer "Cheeseburger, please.", arrows to move between cards, and a "Bravo!" panel with **Continue**. The answer is scripted (*inferred*: the learner must say the card)
4. **Speak & Shine**: roleplay. A scene description at the top ("You walk into a fast-food burger joint..."), chat bubbles with the tutor's lines, Text / Translation / Slow chips, a "You can say: No, thanks. Just the cheeseburger." suggestion bubble, a **mic button** and a lightbulb hint button. The mic button means the learner taps to talk (*inferred*: no hands-free mode is shown anywhere)

**AI tutor**
- A cartoon 3D-style young woman with blond hair is the tutor in most screenshots. Screenshot 2 shows her correcting "Can you make me a burger?" with "Do you mean 'Can I get a burger?'", with the wrong words in red and the fix in green
- The description says each AI character "has its own personality and speaking style". screensdesign mentions a roadside-assistance roleplay with "I'm Ready"

**Topic browser** ("Real-Life English Scenarios")
- "My Topics" with categories such as Food & Dining (Mastering Fast-Food Ordering, Dine in at a Fine Restaurant, No hassle delivery talk) and Asking for Directions (How to ask for directions politely, Mastering the bus). screensdesign also lists Directions and Transportation, Safe banking and Call 911

**Other screens** (screensdesign captions)
- Mic permission system prompt inside the first lesson, a 3-minute lesson intro, "Keep it up!" progress modal with Quit, "Getting Around" level progress
- Settings: active Talko Pro card, **Interaction Mode: "In Native Language"**, edit goals (two of four selected), language, and **CEFR level** (A1&A2)

## What Talko gets right

1. **It sells a situation, not a language.** The listing and onboarding are about renting, the doctor, the police, the job interview. The "time in the US" question tells newcomers the app is for them.
2. **A structured lesson around each scenario.** Watch, repeat, practise the reply, then roleplay. A beginner is never dropped into open conversation cold.
3. **Bilingual from the start.** 16 interface languages, native-language interaction mode, and Translation and Slow chips on every line.
4. **Monetisation is aggressive and it works.** Paywall before the quiz, a trial toggle, weekly pricing at $9.99 to $14.99, and an early rating prompt. The result is 4.7 stars on 6.4K ratings and about $50K revenue last month (user's estimate) within seven months of launch.
5. **It ships constantly.** Five releases in November alone.

## Gaps we can exploit

| Gap | Evidence |
|---|---|
| The core conversation is turn-by-turn with a mic button, and practice replies are scripted | Screenshots 2, 5, 6 and 7 show a mic button on every speaking screen and a fixed expected answer card ("Cheeseburger, please."). Competitor reviews in the last 30 days complain about press-to-talk and rigid expected answers (see [last-30-days.md](last-30-days.md)) |
| The cartoon art reads as a kids' app to some adults | 2026-11-25 1★ review: "The app advertisement was misleading. It made me believe that it was for kids." The Nov 25 event pushes animated videos further in that direction |
| The paywall comes before the learner hears a single word | screensdesign: paywall at 00:12, first conversation only after purchase and quiz |
| A rating prompt before any value | screensdesign steps 14 and 15 |
| Help in your own language is a setting, not a move inside the conversation | Settings shows "Interaction Mode: In Native Language". Nothing shows a learner saying a word in Spanish mid-sentence and getting the English back (*inferred* from the screens available) |
| Fixed topic catalogue | The topic browser lists preset scenarios. No source shows "practise my own situation" (Speak has "Create your own lesson", see [competitors.md](competitors.md)) |
| Privacy label does not declare audio | The label lists location for tracking and usage data, but no audio or user content |
| Recent reviews are thin | The 6 reviews dated 2026-11-04 to 11-26 are short ("Todo: Bien", "Chaparrito"), mostly in Spanish. Most of the 6.4K ratings come without text (mwm: 4,900 of them) |

## Is Talko on Mobbin?

No. Searched on 2026-11-28:

| Query | Platform | Result |
|---|---|---|
| "Talko English learning app AI conversation screen" (standard) | ios | No Talko. Returned Brainly, Bumble, Lloyds, Claude, Comet, Notion AI chat screens |
| "Talko English speaking practice" (standard) | web | No Talko. Returned Babbel, Codecademy, ElevenLabs, Duolingo |
| "Talkogo AI English tutor" (the website's spelling) | ios | No Talko. Returned WhatsApp, Snapchat, TikTok, Brainly, Perplexity, Claude |

Parent and sibling apps: Soly Limited publishes no other app (iTunes lookup of the seller id returns Talko only), so there is no sibling to check.

**Closest competitor that is on Mobbin: Speak** (Speakeasy Labs, 4.8 from 67.9K ratings), with its onboarding, paywall, course path, roleplay, Free Talk, Create your own lesson, corrections, Saved Lines and membership screens indexed. Duolingo (including Max roleplay) and Babbel are also indexed. These are the primary references in [flow-spec.md](flow-spec.md) and [mobbin-references/](mobbin-references/).
