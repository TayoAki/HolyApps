# The last 30 days: AI English speaking practice

Window: **2026-10-29 to 2026-11-28**. Researched 2026-11-28.

**How this was gathered.** The `/last30days` skill's engine isn't installed in this container, so this was done by hand: App Store pages and "see all reviews" pages for Talko and 9 competitors (reviews filtered to the window), Hacker News through the Algolia API (stories and comments after 2026-10-29), WebSearch in extended mode (English, Spanish and Portuguese queries), and direct fetches of the pages the searches returned. **Reddit returns 403 here, and WebSearch can't be restricted to reddit.com from this agent** (the domain filter is refused). WebSearch returned no Reddit threads with dates in the window, only blogs that claim to summarise Reddit. So there are no Reddit quotes below; that is a gap, not a finding. TikTok and YouTube results were undated or sponsored, so they are listed as background only.

Everything quoted is copied from the source. Anything marked *inferred* is our reading.

## 1. The free alternative is changing its voice, and people say it cuts them off

- **2026-11-10**, Interesting Engineering, "OpenAI pulls the plug on two major voice modes as GPT-Live takes over": ChatGPT's Advanced and Standard voice leave the model picker on **December 11, 2026** and GPT-Live becomes the only voice. The article says GPT-Live can "listen and speak simultaneously" and "can stay silent when someone needs time to think". https://interestingengineering.com/ai-robotics/chatgpt-drops-two-voice-modes-december-2026
- **2026-11-11**, Android Headlines, "ChatGPT Is Killing Off Standard Voice Modes and Users Are Frustrated": "Longtime users complain that GPT-Live jumps into conversations too quickly, cutting off their train of thought before they finish a point." https://www.androidheadlines.com/2026/11/openai-retires-chatgpt-older-voice-modes.html
- Same week (dates not shown on the result): OpenAI Developer Community threads "Please Reconsider Retiring Standard and Advanced Voice Until GPT Live Can Reliably Preserve Conversational Context" and "Dissatisfaction with GPT-Live and loss of the original quality of the Sol voice (Advanced Mode)". https://community.openai.com/t/please-reconsider-retiring-standard-and-advanced-voice-until-gpt-live-can-reliably-preserve-conversational-context/1415100 · https://community.openai.com/t/dissatisfaction-with-gpt-live-and-loss-of-the-original-quality-of-the-sol-voice-advanced-mode/1419026
- *Inferred:* if native speakers feel cut off by ChatGPT's new default voice, beginners who stop mid-sentence to find a word will feel it more. ChatGPT also corrects only when asked and has no lessons, per the comparison blogs below.

## 2. A builder of an AI English tutor hit the same wall

- **Nov 20** (the page shows month and day but not the year; *inferred* 2026 from the models it names), DEV Community, "I built an AI English speaking tutor on my own. Here's what broke.": "Language learners pause in the middle of sentences to find a word, and the AI jumped in every time." The author's fix was push-to-talk with voice activity detection turned off. Other findings: "33 of 37 first speaking sessions on mobile had zero learner turns" (an empty turn sent during the iOS mic permission dialog), a single live audio model "cut the time to the tutor's first word to about one second", and a 12-minute session estimated at $0.11 cost about $0.40 in the provider console, because context is re-billed every turn. https://dev.to/alpayhann/i-built-an-ai-english-speaking-tutor-on-my-own-heres-what-broke-48l7

## 3. App Store reviews dated inside the window

**Talko** (6 reviews in the window, all from the store page)
- 2026-11-25 ★1 "I thought it was for kids.": "The app advertisement was misleading. It made me believe that it was for kids."
- 2026-11-26 ★5 "Maravillosos plan": "Estoy segura que es la mejor desicion aprender English es muy buena esta aplicación"
- 2026-11-23 ★5 "Chaparrito", 2026-11-21 ★5 "Todo: Bien", 2026-11-19 ★5 "Reseña tallo: Thank you so Much is very easy and practical", 2026-11-04 ★4 "A NEW DAY!: I do appreciate your help, So let's start as soon as possible!"
- *Inferred:* Talko's recent reviewers are mostly Spanish-speaking beginners. The reviews are too short to say what they use.

**Competitors**
- **Speak**, 2026-11-05 ★4: "One of the biggest issues with the app is when it cannot understand you for some of the simplest Spanish, and you find yourself yelling 'el' at the phone to try and get it to register or it completely hears you incorrectly."
- **Loora**, 2026-11-07 ★3: "the repetitive questions start getting really annoying. What's your favorite movie? What's your favorite… well, another one of those favorite things. When you explain that you don't have any favorite things, it promises not to use the word 'favorite' anymore, but then keeps asking the same kind of questions lesson after lesson."
- **Praktika**, 2026-11-02 ★5: "it speaks to you fully in the language you're learning which is like immersion in a way but if you don't actually know the words you won't have an easy time learning."
- **Talkpal**, 2026-11-26 ★5: "As a beginner, I was afraid of this app, however I found the repeat and translate buttons which made conversations easier. I don't speak fluently and insert my native English from time to time. The AI understands completly and helps me learn new words as a child would."
- **Learna**, 2026-11-10 ★4: "the amount they charge by the week is ridiculous. When I signed up I was told I would be notified before they started charging my account after the trial. I was not notified."
- **ELSA Speak**, 2026-11-25 ★1: "I paid for this app, successfully created an account, and cannot even log in... my refund request was denied... Save your money and use BoldVoice instead."
- **YayTalk**, 2026-11-02 to 11-18, four ★5 first-day reviews ("Thanks Joanna for teaching me during my first lesson", "It was really encouraging to learn the way how explain and correct you to talk and pronounce correctly").
- Just before the window, **Learna**, 2026-10-19 ★1: "You constantly have to press and hold the microphone button every time you want to say something... What I want is to be able to sit at my computer, put my phone next to me, open the app, and simply start talking to my AI tutor naturally, without constantly touching the screen."

Links: [Talko](https://apps.apple.com/us/app/id6762030901) · [Speak](https://apps.apple.com/us/app/id1286609883) · [Loora](https://apps.apple.com/us/app/id1552708303) · [Praktika](https://apps.apple.com/us/app/id1624701477) · [Talkpal](https://apps.apple.com/us/app/id6468219825) · [Learna](https://apps.apple.com/us/app/id6478287397) · [ELSA](https://apps.apple.com/us/app/id1083804886) · [YayTalk](https://apps.apple.com/us/app/id6743074605)

## 4. Trustpilot: Fluently (an AI tutor app), Nov 4 to 9

- 2026-11-06, "RR", ★5 titled "I hope for better in future": "I need to work hard to catch up with my AI tutor." The company replied that users can slow the tutor's pace, adjust its level, enable translations or use Push-to-Talk.
- 2026-11-06, Paul Rolfe, ★5: "Finding it easy to have a conversation without the fear and embarrassment of being corrected."
- All 23 reviews on the page were 5 stars. https://www.trustpilot.com/review/getfluently.app?page=5
- A search summary of earlier Fluently Trustpilot pages described reviewers saying the tutor interrupts "even though they selected the 'don't interrupt' option". We did not open those pages, so their dates are unknown. https://au.trustpilot.com/review/getfluently.app?page=4

## 5. Hacker News

- **2026-11-03**, "Practice speaking Japanese with real YouTube videos, graded line by line", 116 points, 41 comments. Comment by JoeDaDude, who built his own tutor: "I can speak Japanese into it, it gets recognized, and - all too eagerly - the chatbot corrects my mistakes." Comment by ranger_danger: "I just want an easy-to-use offline AI chatbot that I can converse with in Japanese to practice with at native speed. Does this not exist yet?" https://news.ycombinator.com/item?id=50352577
- **2026-11-05**, "Show HN: I moved to Barcelona and outgrew Duolingo, so I built this": "I wanted to actually use the language, but in a safe environment. For example, practising ordering in a restaurant in an app before trying it in real life... it worked in some situations, and in others I failed completely. People speak too fast, use different words, and you can't practise every situation." https://news.ycombinator.com/item?id=50380157
- **2026-11-16**, "Duolingo uses screen time permission to block uninstall", 39 points, 30 comments. Several comments say Duolingo doesn't build conversation: "I found duolingo entirely useless as a language learning app. It is just an addictive memory and pattern recognition game." https://news.ycombinator.com/item?id=50520825
- **2026-11-26**, "Show HN: Unscript – Practice speaking English as the script gradually disappears" (1 point). https://news.ycombinator.com/item?id=50656666 · **2026-11-23**, "Show HN: 11 Three.js towns to practise 9 languages, live voice and open chat" (1 point). https://news.ycombinator.com/item?id=50614568
- *Inferred:* indie builders are converging on the same jobs (rehearse a real situation, speak without a script), but none has traction.

## 6. What Talko and the charts did this month

- Talko shipped v1.3.0 (Nov 2), 1.3.1 (Nov 5), 1.3.2 (Nov 12), 1.3.3 (Nov 16), 1.4.0 (Nov 24) and 1.4.1 (Nov 25), all with the same generic note.
- Talko's App Store event "Meet Animated Videos" ("Make English come alive with animated stories!") runs 2026-11-25 to 2026-12-26.
- US Education chart positions on the store pages, 2026-11-28: Duolingo #1, **Learna #4**, Babbel #23, Speak #28, **YayTalk #29**, Praktika #48, **Talko #91**, Loora #186, Talkpal #192. Three of the four AI-English apps above Talko (Learna, YayTalk and Talko itself) sell weekly plans.
- mwm.ai, October 2026: Talko's monthly satisfaction score +76.5, 100K downloads reached that month. https://mwm.ai/apps/talko-learn-english-with-ai/6762030901

## 7. Comparison blogs dated 2026 (vendor-written, background only)

These are written by companies that sell competing apps, so we use them only for what they say about ChatGPT's limits:
- talkdrill.com, "Best AI English Speaking Practice Apps 2026": ChatGPT voice "corrects your English only when you ask" and free voice has a daily limit "OpenAI does not publish as a number". https://www.talkdrill.com/blog/compare/best-ai-english-speaking-apps-2026/
- fluvia.chat, "Free alternatives to Praktika": Speak "asks for a payment method before they start". https://fluvia.chat/en/blog/free-alternatives-to-praktika-for-english-speaking-practice
- TechTudo (Brazil), April and June 2026 comparisons, cited by search: ChatGPT had "the most balanced performance" among general AIs. Outside the window. https://www.techtudo.com.br/comparativo/2026/04/qual-e-a-melhor-ia-para-aprender-ingles-testamos-as-4-principais-do-mercado-edsoftwares.ghtml

## 8. Context just outside the window

- **2026-09-24**, Wisconsin Watch / PBS Wisconsin: Literacy Green Bay cut from 15 ESL classes to 8 after federal refugee-resettlement cuts, with a 300-person waitlist; state funding for Wisconsin Literacy fell from $2,857,703 (2025) to $737,890 (2026). https://wisconsinwatch.org/2026/09/wisconsin-literacy-green-bay-immigrants-refugees-english-education-federal-cuts/
- Spanish and Portuguese searches ("mejor app para practicar inglés hablando con IA 2026", "app para treinar conversação em inglês com IA vale a pena 2026") returned only vendor blogs and sponsored TikToks (Praktika, Stimuler, Immigo, 1000English), none dated in the window. 1000English sells "App de inglês para Imigrantes" focused on work and daily life. https://1000-english.com/

## What the month points to

| Signal | Source and date | Strength |
|---|---|---|
| AI voice partners cut people off mid-thought | Android Headlines 11-11 (GPT-Live), dev.to 11-20, Fluently Trustpilot (undated), Hablo 2025 | Strong and fresh, from several directions |
| The fix everyone ships is a button (push-to-talk), which users dislike | dev.to 11-20, Duolingo, Fluently reply 11-06; Learna 10-19, Lingo AI 09-29, YayTalk 07-10 complaints | Strong |
| Beginners need their own language inside the conversation | Talkpal 11-26, Praktika 11-02, Talko's Spanish-language reviews | Medium (two clear reviews plus audience mix) |
| Recognition errors feel like being marked wrong | Speak 11-05, Langua 07-16 | Medium |
| Generic topics get repetitive; people want their real situation | Loora 11-07, HN 11-05 | Medium |
| Weekly price and trial surprises anger users | Learna 11-10 | Medium |
| Cartoon style reads as childish | Talko 11-25 | One review |
