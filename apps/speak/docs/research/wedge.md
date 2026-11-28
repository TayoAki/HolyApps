# The wedge

Working name: **Pausa** (slug `speak`, bundle id `com.holyapps.speak`). Researched 2026-11-28. Sources are in [last-30-days.md](last-30-days.md), [competitors.md](competitors.md) and [teardown.md](teardown.md).

## 1. The wedge in one sentence

**We win on patience for Spanish- and Portuguese-speaking English beginners in the US: Pausa is the voice partner that waits while you find the word, and when the English won't come, lets you say it in your own language and hands you the English to say back, without touching the screen.**

Talko's own headline is "Freezing Up? Tongue-Tied? Can't Get the Words Out?" Pausa is built for that exact moment, the freeze, instead of around a mic button and a scripted answer.

## 2. Evidence

**What people said (dated, linked)**

| Date | Source | Quote | Points at |
|---|---|---|---|
| 2026-11-11 | [Android Headlines](https://www.androidheadlines.com/2026/11/openai-retires-chatgpt-older-voice-modes.html), on ChatGPT moving to GPT-Live only on Dec 11 | "Longtime users complain that GPT-Live jumps into conversations too quickly, cutting off their train of thought before they finish a point." | The free alternative interrupts, and that's native speakers |
| Nov 20 (year *inferred* 2026) | [DEV Community](https://dev.to/alpayhann/i-built-an-ai-english-speaking-tutor-on-my-own-heres-what-broke-48l7), builder of an AI English tutor | "Language learners pause in the middle of sentences to find a word, and the AI jumped in every time." He fell back to push-to-talk | The problem is real and specific to learners; the usual fix is a button |
| 2026-10-19 (10 days before the window) | [Learna](https://apps.apple.com/us/app/id6478287397) ★1, #4 in Education | "You constantly have to press and hold the microphone button every time you want to say something... simply start talking to my AI tutor naturally, without constantly touching the screen" | The button fix is hated |
| 2026-11-26 | [Talkpal](https://apps.apple.com/us/app/id6468219825) ★5 | "As a beginner, I was afraid of this app... I don't speak fluently and insert my native English from time to time. The AI understands completly" | Mixing in your own language is what makes a beginner stay |
| 2026-11-02 | [Praktika](https://apps.apple.com/us/app/id1624701477) ★5 | "it speaks to you fully in the language you're learning... if you don't actually know the words you won't have an easy time learning" | Full immersion loses beginners |
| 2026-11-06 | [Fluently on Trustpilot](https://www.trustpilot.com/review/getfluently.app?page=5) | "I need to work hard to catch up with my AI tutor." (The company's answer: slow the pace or use Push-to-Talk) | Pace and turn-taking are the pain; push-to-talk is the stock answer |
| 2026-11-05 | [Speak](https://apps.apple.com/us/app/id1286609883) ★4 | "you find yourself yelling 'el' at the phone to try and get it to register" | Recognition misses must never feel like the learner's fault |
| 2026-11-25 | [Talko](https://apps.apple.com/us/app/id6762030901) ★1 | "It made me believe that it was for kids." | Adults with real stakes want an adult product |

**Numbers**
- Talko's recent reviews (Nov 4 to 26) are mostly in Spanish, and its onboarding asks "how long have you been in the US" (screensdesign). Its audience is Spanish-speaking newcomers.
- The AI-English apps rising in the chart sell the same turn-by-turn mic-button conversation: Learna #4, YayTalk #29, Talko #91 (store pages, Nov 28).
- Duolingo, Fluently and the DEV builder all fixed interruptions with push-to-talk (Duolingo 2025 highlights via search; Fluently reply Nov 6; DEV Nov 20).

**What we infer**
- The whole category has picked one of two bad options: an open mic that cuts beginners off (GPT-Live, Hablo, Fluently), or a mic button that makes conversation feel like a walkie-talkie (Talko, Speak, Learna, Lingo AI, YayTalk). Nobody we found has made "the partner waits for you" the product.
- Nobody we found lets a beginner say the missing piece in Spanish **inside** the sentence and keep going. Talko has a native-language "Interaction Mode" setting and Translation chips, which translate the tutor; they don't rescue the learner.

## 3. Why Talko can't or won't fix it quickly

- **Its lesson engine is scripted.** Practice cards show the expected answer ("Cheeseburger, please.") and roleplay offers "You can say:" lines (screenshots 6 and 7). Accepting free, code-switched speech changes how lessons are graded, not just a setting (*inferred*).
- **Its content bet is produced media.** Illustrated characters, a 261 MB app and the "Meet Animated Videos" push (Nov 25 event) put its money into scenes and videos, the direction one reviewer called "for kids".
- **Its margin depends on cheap turns.** Turn-by-turn push-to-talk is cheaper than a live audio session, which runs about $0.02 to $0.04 per minute on OpenAI's realtime mini model (see the cost model in [flow-spec.md](flow-spec.md#build-brief)). Talko sells $59.99 a year; going hands-free raises its cost per user (*inferred*).
- **Its funnel is paywall-first.** The paywall comes before the quiz and the first conversation. The first-session experience isn't what it optimises.
- **The others:** Speak is a course company built around a mic button and 3D characters (Mobbin). Duolingo chose push-to-talk. ChatGPT is a general assistant whose new voice is tuned for full-duplex chat with fluent adults and corrects only when asked.

## 4. Who it's for first

- **First audience:** Spanish-speaking (Mexico, Central America, Venezuela, Colombia) and Brazilian Portuguese-speaking adults in the US, CEFR A1 to A2, in their first three years in the country, who have to handle the pharmacy, the doctor, the landlord, the school office, a job interview or a traffic stop in English.
- **Where they gather:** Spanish-language migration TikTok (for example a creator targeting EB-3 visa movers who tags #latinosenusa, #venezolanosenusa, #aprenderingles, found in search), Facebook and WhatsApp community groups by city and country of origin (*inferred*), and the waitlists of adult ESL programmes that are shrinking (Literacy Green Bay: 300 people waiting after funding cuts, Sep 24, 2026).
- **What they search** (*inferred*, no keyword-volume data available here): "app para practicar inglés hablando", "aprender inglés con IA", "inglés para inmigrantes", "cómo hablar inglés con el doctor", "app para treinar conversação em inglês", "aprender inglês nos EUA".
- Launch the interface in **Spanish, Brazilian Portuguese and English**. The lifeline works from any language the model understands, so other languages can follow without new content.

## 5. How it shows up in the first session

Before any paywall, within the first 2 minutes:

1. The user picks Español, then "At the pharmacy". A short brief: "You need something for a cough. The pharmacist will ask questions."
2. The pharmacist speaks first: "Hi there, what can I help you with today?" No button to press; the screen says **"Habla cuando quieras. Te espero."** (Speak when you're ready. I'll wait.)
3. The user says "I need... um..." and stops. A soft ring fills slowly around the pharmacist's avatar with "Take your time". Nobody talks over them. 6 seconds in, a chip appears: **"¿Atascado? Dilo en español"** (Stuck? Say it in Spanish).
4. The user says "...algo para la tos". A card slides up: *algo para la tos* → **something for a cough**, and the pharmacist says gently, "Try: I need something for a cough."
5. The user says it. The card turns green, the pharmacist answers "Sure. Is it a dry cough, or are you coughing stuff up?", and the conversation goes on.

That moment (froze, waited, rescued in my language, said it, kept going) is the product.

## 6. What we copy as table stakes, and what we skip

**Copy (table stakes)**
- A library of everyday US situations (pharmacy, doctor, landlord, school, bank, work, police stop, phone calls), each with a short brief and 2 to 3 tasks (Speak, Talko)
- Translation, replay and slow replay of every line (Talko, Speak, Duolingo)
- A hint for what to say next (Speak, Talko)
- Gentle corrections, shown and not spoken over the learner (Talko, Duolingo Max)
- An end-of-conversation recap with phrases to keep (Speak, Duolingo)
- Saved phrases with audio, a streak and a daily reminder
- Level and goals in onboarding; weekly and yearly plans with a 3-day trial (Talko)
- Push-to-talk and type-instead, as fallbacks only

**Skip on purpose**
- Cartoon or animated characters and a video "Clips" tab. Calm, adult visuals: photos of places, simple portraits or initials for characters
- A paywall before the user has spoken. The first 3-minute conversation is free
- A rating prompt before any value. Ask after a good session
- XP, leagues and gems
- Phoneme-level pronunciation scoring. ELSA owns it and OpenAI-only models can't do it reliably. We do an honest "we heard / try again" check instead
- 16 interface languages at launch. Three, done well
- App Tracking Transparency. We don't need cross-app tracking to launch

## 7. The number that proves it

**First-conversation completion: at least 50% of installs finish their first conversation with 4 or more spoken turns, within 10 minutes of opening the app.**

Why this one: the wedge is the first session. The DEV builder saw "33 of 37 first speaking sessions on mobile" end with zero learner turns. Talko puts a paywall before its first conversation, so most of its installs never reach one. If patience and the lifeline work, beginners will keep talking past the first freeze. Track alongside it, as guardrails: lifeline used in at least 30% of first conversations (the feature is found), and paywall-to-trial rate after the conversation.

## 8. Risks, and what would change our mind

| Risk | Mitigation |
|---|---|
| Realtime turn detection still cuts in, or waits so long it feels broken | `semantic_vad` with `eagerness: low`, tuned by remote config; a visible "I'm done" tap to answer now; a hold-to-think gesture; test with 20 real ES/PT beginners before launch |
| The model ignores the lifeline rules or answers in Spanish | Function calls (`show_lifeline`) drive the card, not free text; strict instructions; eval set of code-switched utterances |
| Cost per minute at heavy use, and the free first conversation | `gpt-realtime-2.1-mini`, cached instructions, short sessions by design, a daily fair-use limit, a cheaper "standard voice" fallback. Model in [flow-spec.md](flow-spec.md#build-brief) |
| ChatGPT's GPT-Live gets more patient ("can stay silent when someone needs time to think", Nov 10) and is free | Our edge is the lifeline, scenarios, corrections and recap for beginners, which a general assistant doesn't do by default |
| Talko ships a hands-free mode (it releases about weekly) | Move fast on the lifeline and the "prepare for a real conversation" flow, which its scripted engine can't copy as quickly |
| WebRTC in Expo needs a native module and a dev build | Ship with `react-native-webrtc` in a dev client; keep a push-to-talk HTTP pipeline that works everywhere |
| Learners lean on Spanish forever | Every lifeline requires saying the English back; the lifeline chip appears later as the level rises |
| Newcomers fear voice recordings | Audio isn't stored by default; transcripts stay on the phone; one-tap delete; plain-language privacy screen |

**What would change our mind:** in a two-week test, a push-to-talk variant gets the same or better first-conversation completion; or fewer than 10% of first conversations use the lifeline; or interviews show beginners prefer the control of a button over a partner that waits.

## 9. Alternatives considered

1. **"Rehearse your real appointment"** (describe tomorrow's situation, practise it, get a pocket card of phrases). Strong fit for newcomers and supported by the HN Barcelona post (Nov 5) and Loora's repetitive-questions review (Nov 7). It lost as the wedge because Speak already has "Create your own lesson" (Mobbin) and the 30-day evidence is thinner. It stays as a P1 feature (SCEN-03 and SCEN-07).
2. **"Talk before you pay"** (an honest free first conversation instead of Talko's early paywall). Real anger in reviews (Learna Nov 10, Loora Feb 25, Talkpal 2025), but it's a pricing tactic anyone can copy in a week, and every free minute costs money. It stays as ACT-05, the delivery mechanism for the wedge.
3. **"Adult design, not a kids' app."** One review (Talko, Nov 25) and easy to copy. It stays as a design rule.
