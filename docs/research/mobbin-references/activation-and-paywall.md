# Mobbin references: Onboarding, permissions and paywall

Research notes from a Mobbin MCP search pass (iOS), 2026-11-28. Mobbin has no faith apps, so these are analog apps that solve the same job. Links open on Mobbin; image links in this file expire after 30 days. The synthesised recommendations live in [../flow-spec.md](../flow-spec.md).

## 1. Welcome and value-prop intro

**References**
- [Brilliant: one promise, then straight to questions](https://mobbin.com/screens/046e9734-3a30-4bec-83c0-fd8a5aae1dd4?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `046e9734-3a30-4bec-83c0-fd8a5aae1dd4` (screen 2 of 15, flow `7ffbd4f0-78d1-49be-bf0d-9c90cac00e8c`). Illustration, "The best way to learn math and computer science", Continue, "Log in" link; screen 3 is the first question.
- [Liven: welcome, trust stats, bridge](https://mobbin.com/flows/ba9958ef-dd21-4a03-9ba1-2e5a3f5b51e3?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) flow `ba9958ef-dd21-4a03-9ba1-2e5a3f5b51e3`, screens 2-5. "Get started" / "I already have an account"; three laurel rows ("Millions of users' choice", "96% satisfaction score", "Science based approach"); then "Let's personalize Liven for you!" under a 3-segment bar.
- [Life Reset: intro that says what the answers are for](https://mobbin.com/screens/8fd948f0-9fc3-4df9-87d9-aba4d823ae44?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `8fd948f0-9fc3-4df9-87d9-aba4d823ae44`. "We will use the answers to design a tailor-made life reset program for you", "Let's start".
- [Wispr Flow: speech-to-text speed as the pitch](https://mobbin.com/screens/bf901c6e-7f27-4175-b3aa-00569cc67f58?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `bf901c6e-7f27-4175-b3aa-00569cc67f58`. "4x faster than typing" over a "Typing 45 wpm" counter, Get started. Voice keyboard, cited for structure.

**Pattern.** One to four screens before the first question: a path for returning users on screen one, one value or trust screen, then a bridge that says why you're asking (Life Reset, Liven). Brilliant skips the bridge.

**Recommendation for our sermon-notes app**
1. Welcome: one-line promise, "Get started", "I already have an account" (sign in and restore).
2. Demo: one animated screen where a sermon waveform turns into transcript, summary, verse chips and a flashcard (Wispr Flow's idea).
3. Trust: Liven's three rows, filled with privacy facts instead of vanity stats: "Notes stay on your iPhone", "Audio goes to AI only when you pick an AI feature", "Works with your translation".
4. Bridge: "A few questions to set up your sermon notebook".

**Gaps**
- The screen search for a self-improvement welcome with a value proposition returned mostly retail and finance apps, so welcome evidence comes from flows.

## 2. Onboarding questionnaire

**References**
- [Brilliant: time-of-day question with a mascot that replies](https://mobbin.com/screens/81e83c70-504c-45c6-a079-b37dd104fa98?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `81e83c70-504c-45c6-a079-b37dd104fa98` (flow screens 3-9). "How will learning fit into your day?": four icon cards with a bold label plus context ("Morning routine during breakfast or my commute"); after a pick the bubble replies ("Cosines over coffee? Nice."). Three questions in total.
- [ABY Journal: current-habit question](https://mobbin.com/screens/9336ad32-74ed-4fd2-ac4b-8ed0e9a7ac68?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `9336ad32-74ed-4fd2-ac4b-8ed0e9a7ac68`. "That resonates... And, your current relationship with journaling?" New to this / Hot and cold / Regular practice, each with a subtitle; Continue.
- [Insight Timer: question that advances on tap](https://mobbin.com/screens/07e9dfdd-a34a-4618-b8e4-e45b9f651936?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `07e9dfdd-a34a-4618-b8e4-e45b9f651936`. "When would you like to practice?" Morning / Afternoon / Evening / Not sure rows with arrows, no Continue.
- [Mindvalley: multi-select chips with the count in the button](https://mobbin.com/screens/05879569-0ed7-48d1-b5ca-538a927e4c01?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `05879569-0ed7-48d1-b5ca-538a927e4c01`. "Select 6 growth areas", chips under Body / Career Growth / Soul (Spirituality, Meditation); the button reads "Select 4 more" until met; percent progress and Skip.

**Pattern.** One question per screen, progress bar and back on top, four to six full-width icon cards. Single-select advances on tap or enables Continue; multi-select highlights each pick and the button says what's missing. Three or four real questions, with a reaction or proof screen between them.

**Recommendation for our sermon-notes app.** Five questions, about eight screens:
1. "How often do you go to church?" Weekly / 2-3 times a month / Occasionally / Mostly online. Advance on tap.
2. "How do you take sermon notes today?" ABY-style cards: Paper notebook / Notes app / In my Bible's margins / I just listen. A one-line reaction follows (Brilliant).
3. "What do you want from sermons?" Multi-select: Remember what I heard / Grow in my faith / Study the Bible deeper / Share with my group.
4. "Which Bible translation do you read?" Six cards, "Other" (searchable list) and "Not sure". Check licensing before showing NIV, ESV, NKJV or NLT text.
5. "When is your main service?" Day and time; drives reminders (section 5).
Back keeps answers. No Skip.

**Gaps**
- Not searched (budget): a long searchable list for the translation picker.

## 3. Plan-building loader and plan result

**References**
- [Mindvalley: loader that ticks off your goals](https://mobbin.com/screens/537c192c-f1a8-4bb5-98a1-f988c736f85b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `537c192c-f1a8-4bb5-98a1-f988c736f85b` (screen 11 of 13). "Browsing 800 hours of content to find the best in" while the chosen outcomes check off; then "Congratulations, your recommended programs are ready".
- [Finch: ring loader, then a starter plan](https://mobbin.com/flows/19212698-61fe-43ca-9144-60c9e73bbcd2?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) flow `19212698-61fe-43ca-9144-60c9e73bbcd2`, screens 5-6. "Generating your self-care goals with Lee...", then "Sam Lee's starter plan" (seven small goals), "Let's do it!".
- [Happier Meditation (Ten Percent Happier): "Your Plan"](https://mobbin.com/screens/4d8c0a15-a717-4aa5-8455-3aa3cbf332de?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `4d8c0a15-a717-4aa5-8455-3aa3cbf332de`. Four icon rows, one reading "We'll remind you to practice each day at 8:10 AM"; Get Started.
- [Centr: plan result as step one of the trial](https://mobbin.com/screens/81e1e56c-84e0-4829-8e66-6485b12195cb?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `81e1e56c-84e0-4829-8e66-6485b12195cb`. "HERE'S HOW YOUR FREE TRIAL WORKS": a checked "Your Personal Plan was created", then "Your 7 day free trial starts today".

**Pattern.** Loader: title, bar or ring, and a checklist echoing the answers. Result: name or answers played back, one CTA. The result often becomes the checked first row of the paywall timeline (Centr; Brilliant's paywall opens with a struck-through "Set your learning goals", [screen 15](https://mobbin.com/screens/e54dd53d-62d8-4e5d-8955-920db2669848?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `e54dd53d-62d8-4e5d-8955-920db2669848`).

**Recommendation for our sermon-notes app**
- Loader, 3-5 seconds: "Setting up your sermon notebook" with checks built from the answers ("Sunday 10:30 reminder", "NKJV verse links", "Summary and flashcards after each sermon"). Nothing runs on a server here, so use timed checks, not a fake percentage.
- Result: "Your sermon plan" in Happier's layout: when we remind you, what you get after each sermon, when you review. Continue opens the paywall, whose timeline starts with a checked "Plan created".

**Gaps**
- None.

## 4. Social proof and rating request

**References**
- [Liven: rating pre-prompt late in onboarding](https://mobbin.com/screens/c8fe3b69-9ca3-40dd-bc3d-d722a3e5b4e2?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `c8fe3b69-9ca3-40dd-bc3d-d722a3e5b4e2`, screen 18 of 20, after paywall, account, notifications and plan. Review card, "Do you like us as much as we like you?"; "I want to help, let's go!" / "I don't want to help".
- [ABY Journal: rating ask mid-flow](https://mobbin.com/screens/3143f57c-defc-43ec-9081-a8c9a656b470?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `3143f57c-defc-43ec-9081-a8c9a656b470`. Progress bar still on top; "Enjoying ABY so far? Give us a rating", laurel stars, review card, "Rate ABY" / "Skip for now".
- [Headway: low-effort framing](https://mobbin.com/screens/aeda59cd-5d19-4ef8-90e9-a940c32611d5?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `aeda59cd-5d19-4ef8-90e9-a940c32611d5`. "It'll take less than a minute", "1-3 sentences are enough", Continue.
- [Brilliant: testimonial between steps](https://mobbin.com/screens/e266dff4-966e-42f1-8309-11d8e3661e5d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `e266dff4-966e-42f1-8309-11d8e3661e5d`, screen 11 of 15. "You're on your way!", five stars, one quote signed "Jacob S.".
- [Liven: proof matched to an answer](https://mobbin.com/screens/aaadd26d-e10c-4f64-b96f-c8bd6bf8916b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `aaadd26d-e10c-4f64-b96f-c8bd6bf8916b`, right after the gender question. "Over 1M men have chosen Liven" with a source footnote.

**Pattern.** Proof is a one-screen interstitial between questions, often tied to the last answer. The rating ask is a custom screen (decorative stars, a review, yes and usually skip) after the user has put in effort, handing off to the system review sheet.

**Recommendation for our sermon-notes app**
- One testimonial after Q2, matched to the answer. Real reviews only; leave it out until you have them.
- Rating pre-prompt after the plan result: "Rate us" calls the system review API, "Not now" continues. The system may not show its sheet, so continue either way. Keep stars decorative and don't filter by sentiment (App Review 5.6.1 disallows custom review prompts). Ask again after the first AI summary is opened.

**Gaps**
- No faith-app testimonials on Mobbin; the system review sheet after a pre-prompt isn't captured.

## 5. Permission priming

**References**
- [Brilliant: notifications right after the time question](https://mobbin.com/screens/e538aa16-c301-4734-a606-ea7d78278ba2?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `e538aa16-c301-4734-a606-ea7d78278ba2`, screen 10 of 15. Mock system dialog with the mascot pointing at Allow, "Reach your daily goal with reminders", "Allow notifications" / "No thanks".
- [Spotify: mic ask that says when it's on](https://mobbin.com/screens/0831a00e-8379-44a1-8992-f3e79dcd3cdb?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `0831a00e-8379-44a1-8992-f3e79dcd3cdb`. "Your microphone will only be on while you're making a music request" and "You're in control"; Continue / Not now.
- [Quizlet: camera ask in context](https://mobbin.com/screens/072e15bd-5d4c-482b-a8f3-6396080fc6cc?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `072e15bd-5d4c-482b-a8f3-6396080fc6cc`. Inside card creation: "Scan text from an image. Create a set by using pictures of your notes, worksheets, or documents", "Allow camera".
- [Alan: camera ask with a manual fallback](https://mobbin.com/screens/61f5f316-3f0b-4e90-aaa3-729b64df4f34?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `61f5f316-3f0b-4e90-aaa3-729b64df4f34`. "Give permission" / "Enter email manually". Denied state: [Microsoft Copilot](https://mobbin.com/screens/f7eb3829-05da-4a2a-a987-e71c6c0d22fa?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `f7eb3829-05da-4a2a-a987-e71c6c0d22fa`, "Please allow microphone access in your settings so we can chat".

**Pattern.** Notifications are asked during onboarding as reminders for a goal just stated, with a mock dialog and a soft decline. Mic and camera are asked at first use (Quizlet, Spotify), except in voice-first apps such as [Wispr Flow](https://mobbin.com/screens/9ab0732f-4f26-4516-888c-8934dfe144eb?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `9ab0732f-4f26-4516-888c-8934dfe144eb`, which asks during onboarding. Good copy says when the sensor is on and where the data goes.

**Recommendation for our sermon-notes app**
- Notifications: right after Q5, Brilliant-style, previewing "Sunday 10:15: ready to capture today's sermon?". Allow / Not now. If denied, don't ask again; show "Reminders off" with Open Settings in settings.
- Microphone: priming sheet at the first Record tap with Spotify's two points: "The mic is on only while you record" and "Audio stays on your iPhone; it goes to AI only when you tap Summarize". Denied: Open Settings plus "Import audio instead".
- Camera: at the first "Scan passage" tap, a Quizlet-style card; denied fallback "Type the reference instead" (Alan).
- Write the mic and camera usage strings to match; the system dialog shows them.

**Gaps**
- No recording app whose mic priming mentions on-device storage; no "scan printed text, then confirm the range" flow (Quizlet is closest).

## 6. Account creation and sign-in

**References**
- [Brilliant: account before the paywall](https://mobbin.com/screens/b94a1af9-383c-448c-8765-3272131dd76e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `b94a1af9-383c-448c-8765-3272131dd76e`, screen 12 of 15. "Create a free account to discover your personalized learning path"; Apple / Google / Facebook, "Continue with email", "Existing user? Log in". Paywall at 15.
- [Mindvalley: account as "save your results"](https://mobbin.com/screens/7bf3bc49-73f5-4e90-b19f-c7d53aebf8c7?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `7bf3bc49-73f5-4e90-b19f-c7d53aebf8c7`, last of 13, after "your recommended programs are ready". Email form, then Apple / Google / Facebook.
- [Liven: account after the paywall](https://mobbin.com/flows/ba9958ef-dd21-4a03-9ba1-2e5a3f5b51e3?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) flow `ba9958ef-dd21-4a03-9ba1-2e5a3f5b51e3`, screens 13-15. Paywall at 13, then "Create account" (email only, username prefilled).
- [Skillshare: account before the paywall, skip on welcome](https://mobbin.com/flows/74cad4ce-4680-4706-a02e-4f49fad5db0b?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) flow `74cad4ce-4680-4706-a02e-4f49fad5db0b`, screens 1-5. "Skip for now" on welcome; sign-up in an in-app browser; paywall at 4-5.

**Pattern.** Every welcome has a log-in path. New accounts come after the questions, framed as saving the result, before the paywall (Brilliant, Skillshare) or after it (Liven). Three of four offer Sign in with Apple.

**Recommendation for our sermon-notes app.** Notes live on the device, so don't require an account. After purchase, offer an optional "Back up your notes" screen (Sign in with Apple first, email second, "Not now"): Liven's position, Mindvalley's framing. States: sign-in cancelled (stay), email in use (offer Log in), offline (Retry or skip). Adding Google login means also offering Sign in with Apple or an equivalent (App Review 4.8); accounts need in-app deletion (5.1.1(v)).

**Gaps**
- No optional post-purchase backup-account screen found; guest use appears only as Skillshare's "Skip for now".

## 7. Hard paywall and exit offer

**References**
- [Liven: weekly plan with an "Enable free trial" toggle](https://mobbin.com/screens/adf87bfe-afec-4489-814f-0178df8a087b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `adf87bfe-afec-4489-814f-0178df8a087b`, screen 13 of 20. Weekly $7.99 (selected, toggle inside the card), Annually $59.99, Lifetime $99.99; "Billed weekly, subscription is auto-renewable. Cancel anytime."; small × top left, Restore top right.
- [5 Minute Journal: 3-day trial timeline](https://mobbin.com/screens/0b03c06a-63c8-43dd-87ed-58fecc57f0a1?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `0b03c06a-63c8-43dd-87ed-58fecc57f0a1`. Today / In 2 Days reminder / In 3 Days full access; the annual price "$39.99" large with "$3.33 per month" small; Restore Purchase, "NO PAYMENT NOW"; X top right.
- [Vocabulary: dated timeline](https://mobbin.com/screens/32238af5-552f-4ac3-bede-16981f4c23d3?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `32238af5-552f-4ac3-bede-16981f4c23d3`. "You won't be charged anything today"; struck-through "Install the app", Today, Mar 26 reminder, Mar 27 member; "Reminder before trial ends" toggle.
- [Cal AI: trial on yearly only](https://mobbin.com/screens/b730224e-cacd-450a-98b4-74cb2be349e7?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `b730224e-cacd-450a-98b4-74cb2be349e7`. "Start your 3-day FREE trial to continue"; "3 DAYS FREE" banner on the yearly row, Monthly without trial; Terms, Privacy, Restore; only a back arrow.
- [Skillshare: disclosure follows the selection](https://mobbin.com/flows/74cad4ce-4680-4706-a02e-4f49fad5db0b?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) flow `74cad4ce-4680-4706-a02e-4f49fad5db0b`, screens 4-5. "SAVE 71%" badge; the line under the CTA switches from "Then $99.00 per year" to "Then $29.00 per month".
- [Finch: one-time offer](https://mobbin.com/screens/f58ab869-a56d-4d44-bba4-9c41158451b3?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `f58ab869-a56d-4d44-bba4-9c41158451b3`. "One-time offer applied", struck price beside "S$ 59.98 per year (save 40%)", "Skip this one-time offer", "Offer expires when you exit this screen!".

**Pattern.** Timeline (today, reminder, charge day, often dated) above plan cards; savings badge on the annual card; disclosure line under the CTA; Restore, Terms, Privacy in the footer. Default plan: Weekly in Liven, Yearly in Cal AI and Skillshare. Close: corner X, grey "Cancel" text ([CapWords](https://mobbin.com/screens/0f35f98f-fbcf-4dde-ac19-67c67ea35d91?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `0f35f98f-fbcf-4dde-ac19-67c67ea35d91`) or only a back arrow (Cal AI). Exit offers: one price, struck original, a dismiss link.

**Recommendation for our sermon-notes app** (weekly with a 3-day trial, yearly without)
- Two cards: Weekly "3 days free, then $X/week" and Yearly "$Y/year" with "Save N%" against 52 weeks. The billed amount is the largest number on each card (5 Minute Journal).
- Timeline only while Weekly is selected: checked "Plan created", Today, Day 2 reminder, Day 3 billing with the date (Vocabulary). CTA and disclosure follow the plan (Skillshare).
- Carry the trial on the card, not a toggle. Liven uses one, but App Review has rejected some trial-toggle paywalls; check current guidance.
- Footer: Restore, Terms, Privacy. Corner X; Mobbin can't show timing, so A/B immediate against a 2-3 second delay.
- States: prices loading (skeleton, CTA disabled), purchasing (spinner in CTA), cancelled or failed (inline message), products failed (error, Retry; Restore still works), nothing to restore ("No active subscription found").
- Exit offer: first close only; discounted first year, no fake countdown; "No thanks" returns to the paywall (no free tier). Build it as an introductory price; Apple allows one per subscription group per customer.

**Gaps**
- Close-button timing can't be seen in static screenshots.
- The plan-card search found no standalone free-trial toggle; Liven's came from a flow.

## 8. Post-purchase welcome and first-run home

**References**
- [Alma: coach screen pointing at the main button](https://mobbin.com/screens/26a6f92b-fd7b-452c-9f07-8e0a19fc7a2f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `26a6f92b-fd7b-452c-9f07-8e0a19fc7a2f`, right after purchase (flow `afe2cc2a-7672-43f7-b75c-15c1ff369a52`). "You can track food or ask questions with the big green button", home mock with the + highlighted, "Let's go!".
- [Skillshare: success, personalize, loader, home](https://mobbin.com/flows/74cad4ce-4680-4706-a02e-4f49fad5db0b?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) flow `74cad4ce-4680-4706-a02e-4f49fad5db0b`, screens 7-11. System "You're all set" alert, topic picker, "Hang on while we personalize your homepage!", home.
- [Liven: home with one big first action](https://mobbin.com/screens/f619b32b-6cd8-4b5f-8acd-a7f3673a502e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `f619b32b-6cd8-4b5f-8acd-a7f3673a502e`. "How do you feel right now?" with a large "+ Log mood" ring, quick actions, "Today's routine 0 of 3 completed".
- [Brainly: AI notes labelled as drafts](https://mobbin.com/screens/f0bc1726-1c0b-4cd1-a94d-c6f58fcda3e7?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `f0bc1726-1c0b-4cd1-a94d-c6f58fcda3e7`. "These are the first notes from your conversation. Save any you want to keep", sections tagged "AI Draft".

**Pattern.** Confirmation is the system alert. The next screen teaches the main control (Alma) or asks one last preference (Skillshare). The first-run home leads with one dominant action and a "0 of 3" checklist (Liven).

**Recommendation for our sermon-notes app**
- After purchase: system alert, then one coach screen, "Capture your first sermon", showing Record (primary), Import audio and Scan a passage (Alma). Then the optional backup account.
- Empty home: large Record button ("Record this Sunday's sermon"), Import and Scan as secondary, "Next service: Sunday 10:30, reminder on", "Getting started 0 of 3", and one sample sermon note showing transcript, summary, verses and flashcards.
- States: recording (persistent bar with timer), processing (per-section progress, "AI Draft" tags as in Brainly), AI failed or offline (audio stays on the device, Retry), permission denied (section 5).

**Gaps**
- The empty-home search returned full note lists and bare notepads; no record-first empty home.
- No custom post-purchase welcome beyond the system alert.

## Visual references

All references are iOS; 14 Mobbin calls were used (2 flow, 12 screen searches). image_url links expire after 30 days. Links for screens found inside flows use Mobbin's /screens/{id} pattern; each was checked by downloading its image. Every screen of the 8 flows cited is saved in /tmp/claude-0/-home-user-HolyApps/336f6003-67d1-59d6-a913-7bba0096da66/scratchpad/mobbin_imgs/ (contact sheets in /tmp/claude-0/-home-user-HolyApps/336f6003-67d1-59d6-a913-7bba0096da66/scratchpad/sheets/); the scratchpad can be cleared.

1. Welcome
   - Brilliant `046e9734-3a30-4bec-83c0-fd8a5aae1dd4`: image_url https://mobbin.com/api/mcp/short/omvHPzB5 · [mobbin_url](https://mobbin.com/screens/046e9734-3a30-4bec-83c0-fd8a5aae1dd4?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
   - Wispr Flow `bf901c6e-7f27-4175-b3aa-00569cc67f58`: image_url https://mobbin.com/api/mcp/short/a2KKRWNP · [mobbin_url](https://mobbin.com/screens/bf901c6e-7f27-4175-b3aa-00569cc67f58?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
2. Questionnaire
   - Brilliant `81e83c70-504c-45c6-a079-b37dd104fa98`: image_url https://mobbin.com/api/mcp/short/GS0EMuUe · [mobbin_url](https://mobbin.com/screens/81e83c70-504c-45c6-a079-b37dd104fa98?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
   - ABY Journal `9336ad32-74ed-4fd2-ac4b-8ed0e9a7ac68`: image_url https://mobbin.com/api/mcp/short/eCzeo080 · [mobbin_url](https://mobbin.com/screens/9336ad32-74ed-4fd2-ac4b-8ed0e9a7ac68?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
3. Loader and plan result
   - Mindvalley `537c192c-f1a8-4bb5-98a1-f988c736f85b`: image_url https://mobbin.com/api/mcp/short/Z5abdYtx · [mobbin_url](https://mobbin.com/screens/537c192c-f1a8-4bb5-98a1-f988c736f85b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
   - Happier Meditation `4d8c0a15-a717-4aa5-8455-3aa3cbf332de`: image_url https://mobbin.com/api/mcp/short/eloeBxgB · [mobbin_url](https://mobbin.com/screens/4d8c0a15-a717-4aa5-8455-3aa3cbf332de?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
4. Social proof and rating
   - ABY Journal `3143f57c-defc-43ec-9081-a8c9a656b470`: image_url https://mobbin.com/api/mcp/short/RTCMa4KM · [mobbin_url](https://mobbin.com/screens/3143f57c-defc-43ec-9081-a8c9a656b470?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
   - Liven `c8fe3b69-9ca3-40dd-bc3d-d722a3e5b4e2`: image_url https://mobbin.com/api/mcp/short/6KLTxFVH · [mobbin_url](https://mobbin.com/screens/c8fe3b69-9ca3-40dd-bc3d-d722a3e5b4e2?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
5. Permission priming
   - Brilliant `e538aa16-c301-4734-a606-ea7d78278ba2`: image_url https://mobbin.com/api/mcp/short/TSupqmHX · [mobbin_url](https://mobbin.com/screens/e538aa16-c301-4734-a606-ea7d78278ba2?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
   - Spotify `0831a00e-8379-44a1-8992-f3e79dcd3cdb`: image_url https://mobbin.com/api/mcp/short/J7ICL4Vj · [mobbin_url](https://mobbin.com/screens/0831a00e-8379-44a1-8992-f3e79dcd3cdb?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
6. Account
   - Brilliant `b94a1af9-383c-448c-8765-3272131dd76e`: image_url https://mobbin.com/api/mcp/short/nUKSZHDC · [mobbin_url](https://mobbin.com/screens/b94a1af9-383c-448c-8765-3272131dd76e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
   - Mindvalley `7bf3bc49-73f5-4e90-b19f-c7d53aebf8c7`: image_url https://mobbin.com/api/mcp/short/Mc8Ro2WZ · [mobbin_url](https://mobbin.com/screens/7bf3bc49-73f5-4e90-b19f-c7d53aebf8c7?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
7. Paywall
   - Liven `adf87bfe-afec-4489-814f-0178df8a087b`: image_url https://mobbin.com/api/mcp/short/xPGKFwYd · [mobbin_url](https://mobbin.com/screens/adf87bfe-afec-4489-814f-0178df8a087b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
   - 5 Minute Journal `0b03c06a-63c8-43dd-87ed-58fecc57f0a1`: image_url https://mobbin.com/api/mcp/short/r4GB7eNv · [mobbin_url](https://mobbin.com/screens/0b03c06a-63c8-43dd-87ed-58fecc57f0a1?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
8. Post-purchase and first-run home
   - Alma `26a6f92b-fd7b-452c-9f07-8e0a19fc7a2f`: image_url https://mobbin.com/api/mcp/short/CgbGyf3T · [mobbin_url](https://mobbin.com/screens/26a6f92b-fd7b-452c-9f07-8e0a19fc7a2f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
   - Liven `f619b32b-6cd8-4b5f-8acd-a7f3673a502e`: image_url https://mobbin.com/api/mcp/short/YJscUkh1 · [mobbin_url](https://mobbin.com/screens/f619b32b-6cd8-4b5f-8acd-a7f3673a502e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
