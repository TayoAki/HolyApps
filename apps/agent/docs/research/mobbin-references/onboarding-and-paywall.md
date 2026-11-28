# Mobbin references: Onboarding, sign-in and paywall

Research notes from the Mobbin MCP pass (iOS), 2026-11-28. WorkBuddy is not on Mobbin, so these are agent and AI-assistant apps that solve the same job. Links open on Mobbin; preview images expire after 30 days. The synthesised recommendations live in [../flow-spec.md](../flow-spec.md) (ACT-01 to ACT-08, ACC-03).

## 1. Welcome and promise

**References**
- [Grok Bot: onboarding (flow)](https://mobbin.com/flows/64ee69d7-63e5-4aa7-8e0a-c0e304ba777a?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `64ee69d7-63e5-4aa7-8e0a-c0e304ba777a`. Splash "Your team of always-on agents that finish the work." with a single Sign in button; a web sign-in sheet with Google, GitHub and Apple icons plus name and email; a 6-box email code with "Resend in 28"; a Data Sharing toggle card; then a hard gate "Grok Bot requires an Ultra subscription" with Get Ultra.
- [Sesame: onboarding (flow)](https://mobbin.com/flows/9f61667b-2810-4470-8bee-01237426d659?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `9f61667b-2810-4470-8bee-01237426d659`. "Continue with Apple" and "Continue with Google" over a plain background; "Personal agents for curious people" over rows of example prompts; a "What's your nickname?" field with Skip.
- [Microsoft Copilot: onboarding (flow)](https://mobbin.com/flows/b83a3666-782d-4077-a2ad-8fee91eae1cd?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `b83a3666-782d-4077-a2ad-8fee91eae1cd`. "Hi, I'm Copilot, your AI companion." with Microsoft, Apple, Google and "Continue as a guest"; birthdate and country; a 2×3 voice picker; home "Hey Sam, how can I help?" with chips.

**Pattern.** Agent apps put the outcome in one line and the sign-in buttons on the same screen. None ask more than two setup questions before the first prompt. Grok Bot is the only one with a hard paywall before use.

**Recommendation for Offload**
- One welcome screen with the promise and the sign-in buttons on it (ACT-01, ACT-02).
- No guest mode: we need an identity to hold credits and limit the free first task to one per person.

## 2. Sign-in

**References**
- [Microsoft Copilot: sign-in sheet](https://mobbin.com/screens/ebfa68cb-3ed1-48b9-970a-3898ab6e60f5?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `ebfa68cb-3ed1-48b9-970a-3898ab6e60f5`. "Meet your AI companion" over "Once you sign in, you can create images, upload files…", a black "Continue as <email>" for a remembered account, then Microsoft, Apple, Google.
- [Sora: log in or sign up](https://mobbin.com/screens/f024af3b-61de-4721-9333-90a9e795b76a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `f024af3b-61de-4721-9333-90a9e795b76a`. A web sheet on auth.openai.com: email field and Continue, "OR", then Google, Microsoft, Apple and phone; Terms | Privacy.
- [Grok: create your account](https://mobbin.com/screens/42041911-1f23-42ca-b575-2937da3c6bc5?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `42041911-1f23-42ca-b575-2937da3c6bc5`. X, email, Apple, Google; "Already have an account? Sign in".
- [Ahead: sign-up sheet](https://mobbin.com/screens/4efa1931-dfd5-4a43-b6a0-67efe0805122?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `4efa1931-dfd5-4a43-b6a0-67efe0805122`. Bottom sheet with Google, a black Apple button, and "Sign up with Email" as a grey text link.
- [mymind: create a new account](https://mobbin.com/screens/3f73aa6a-ca32-4d5c-bc1f-245a32456134?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `3f73aa6a-ca32-4d5c-bc1f-245a32456134`. Apple and Google only, "Sign in here" as an outlined secondary button.
- [Grok: onboarding (flow)](https://mobbin.com/flows/3a247841-4bd7-410a-b0b6-bb1f00d8e34d?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `3a247841-4bd7-410a-b0b6-bb1f00d8e34d`. Welcome with Skip, Google, Apple, X and "Other options"; a web sheet with a Cloudflare human check, email and password; lands on home with mode tiles.

**Pattern.** Two or three provider buttons, Apple always present, email as the fallback (often a text link). The web-sheet sign-ins (Sora, Grok) add a captcha and a password form, which is slower than a native Apple sheet.

**Recommendation for Offload**
- Native Apple and Google sheets, then email with a 6-digit code (no passwords). No phone number at all, the opposite of WorkBuddy's mainland-phone requirement.
- Plain-language errors; never "This sign-in was blocked for security reasons" (a WorkBuddy review, 10-04).

**Gaps**
- No reference showed region-specific sign-in failures or copy for them.

## 3. One setup question

**References**
- [Granola: pick the best fit for your daily work](https://mobbin.com/screens/45bad451-d2b5-476e-9213-3ce7e336a292?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `45bad451-d2b5-476e-9213-3ce7e336a292`. Four icon cards (Investing, Customer facing, Recruiting, Startup/Generalist), the selected card outlined, Continue.
- [monday.com: fill-in-the-blank](https://mobbin.com/screens/afc450f6-8ad6-425d-918e-24bc814abea5?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `afc450f6-8ad6-425d-918e-24bc814abea5`. "I want to manage More Workflows and I mainly work on ____" with option pills and a progress bar.
- [Grok Bot: which tools do you use every day?](https://mobbin.com/screens/ded9ba6d-ad34-4252-9d91-590222e6308e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `ded9ba6d-ad34-4252-9d91-590222e6308e`. A 3-column logo grid (Google, Slack, Notion, Salesforce, Microsoft 365, LinkedIn, Zoom, GitHub, Jira, Figma, HubSpot, Canva) and Skip.
- [Tiimo: biggest need right now](https://mobbin.com/screens/87a21a68-a749-4c03-96b3-e58d86fc0a10?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `87a21a68-a749-4c03-96b3-e58d86fc0a10`. Outlined pill options and "Something else".
- [Beside: bridge screen](https://mobbin.com/screens/1f123bc7-1a6e-4d6b-bfb8-d68c8946e671?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `1f123bc7-1a6e-4d6b-bfb8-d68c8946e671`. "Great! Now tell me about your business" with "Train your AI in under 2 mins".

**Pattern.** Work apps ask one or two questions with big cards and use the answer to tailor the first screen.

**Recommendation for Offload**
- One question ("What do you need done most?"), four cards, advance on tap; an optional work-type chips screen (ACT-03).

## 4. How it works and trust

**References**
- [Muse: a few things to know](https://mobbin.com/screens/6f49da05-5008-414f-9614-29f5486eb7ae?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `6f49da05-5008-414f-9614-29f5486eb7ae`. Three icon rows: "Can take actions for you" (with your approval… may make mistakes, review its work), "Works around the clock" (keeps working after you close the app), "Stay in control" (which apps, which actions need approval in Settings); a terms line; Get started.
- [Muse: completing account setup (flow)](https://mobbin.com/flows/521dff1d-eb2c-4671-93c6-0783820a43b0?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `521dff1d-eb2c-4671-93c6-0783820a43b0`. Setup happens in chat: it asks your name, offers three names for itself as tappable options, then says "I have my own computer, so I can get things done while you're away. With your approval, I can manage apps like your email and calendar." and shows a "Connect your apps" card (Gmail, Google Calendar).

**Pattern.** Muse is the clearest: three promises (acts for you, works while you're away, you stay in control) before the first task.

**Recommendation for Offload**
- Three rows: runs in the cloud, asks before it spends, price before you start (ACT-04).

## 5. Notification priming

**References**
- [Fixtured: never miss a moment](https://mobbin.com/screens/fac12af3-b7ad-4ea7-a2ef-ab09e53a3d37?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `fac12af3-b7ad-4ea7-a2ef-ab09e53a3d37`. "Enable notifications to receive:" three sample notification cards, each with a title and a one-line purpose; Continue.
- [Pillow: don't miss important reports](https://mobbin.com/screens/814f7829-304b-49f2-851b-9dadb978258c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `814f7829-304b-49f2-851b-9dadb978258c`. Illustration, one paragraph, Skip and Continue.
- [Vocabulary: get words throughout the day](https://mobbin.com/screens/81aab042-f4eb-4128-ae7b-db400cfda18b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `81aab042-f4eb-4128-ae7b-db400cfda18b`. A real-looking banner, a frequency stepper and a time window, "Allow and Save".
- [Chick-fil-A: keep up with your rewards](https://mobbin.com/screens/6bff2339-b553-4737-aa73-bf717675a956?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `6bff2339-b553-4737-aa73-bf717675a956`. "No, thanks" and "Allow".
- [Polestar: permission explainer](https://mobbin.com/screens/e68a327e-1320-4f7c-b6ee-1ebe4b3287ca?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `e68a327e-1320-4f7c-b6ee-1ebe4b3287ca`. "Accept the popup request in the next step. If you don't, you can always change this in the settings" with Continue and "Skip for now".

**Pattern.** The best primers show what the notifications will say and give a soft no.

**Recommendation for Offload**
- Prime at the first Start, with two sample notifications (file ready, quick question), not during onboarding (ACT-05).

## 6. Paywalls

**References**
- [Perplexity: get the most accurate answers](https://mobbin.com/screens/2cb0db02-fd17-4c97-a35c-39d808e531c1?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `2cb0db02-fd17-4c97-a35c-39d808e531c1`. Model-name marquee, Pro | Max segmented control, a Free vs Pro table (Access to Computer, deep research, connectors, more usage), Yearly $300 (-14%, $25/mo) and Monthly $30 cards, Get Pro, Restore top right.
- [Claude: get more Claude](https://mobbin.com/screens/f9f3aa7f-0066-4a51-bb84-0eeb438b9fd0?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `f9f3aa7f-0066-4a51-bb84-0eeb438b9fd0`. A Pro card with monthly vs annual radio cards (Save 17%), Get Pro plan, "Everything in Free, plus" checks, "Limits apply" link; a Max card below ("5x or 20x more usage than Pro").
- [ChatGPT: get ChatGPT Go](https://mobbin.com/screens/44631623-18ba-40ae-afbd-6436c459f7ae?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `44631623-18ba-40ae-afbd-6436c459f7ae`. Go | Plus toggle, Free vs Go table, "Upgrade for S$10.98", "Auto-renews monthly. Cancel anytime."
- [Raycast: power up your Mac](https://mobbin.com/screens/bfb0bf23-3101-4237-b86f-fa2dad70ea1a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `bfb0bf23-3101-4237-b86f-fa2dad70ea1a`. Monthly | Yearly toggle with -28%, Pro and Advanced AI tier cards, "Try free for 2 weeks", a renewal disclosure line.
- [Beside: free trial enabled](https://mobbin.com/screens/aacc9503-be4e-481d-b6e4-df0dba561324?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `aacc9503-be4e-481d-b6e4-df0dba561324`. A "Free trial enabled" toggle card, "Due today $0.00", Yearly with a 45% DISCOUNT badge and a per-week price, Monthly, "Start my free week".
- [Grok: SuperGrok](https://mobbin.com/screens/85704820-d600-4d30-9a78-f1ad48aba7f6?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `85704820-d600-4d30-9a78-f1ad48aba7f6`. Feature rows with subtitles, Monthly (struck $30, FREE badge) vs Yearly $300 ($25/month), Skip top right.

**Pattern.** AI apps sell tiers with a Free vs paid table or an "Everything in Free, plus" list, and put yearly and monthly side by side with a savings badge. Trials appear as a toggle (Beside) or in the CTA (Raycast).

**Recommendation for Offload**
- Plus | Pro toggle, a three-row comparison (credits, tasks at once, Best mode), yearly and monthly cards with the billed amount largest, CTA that follows the selection, disclosure line (ACT-07). Put the trial on the yearly card, not a toggle.

## 7. Out of credits

**References**
- [Manus: upgrade your plan for instant full credits](https://mobbin.com/screens/5323e916-eb68-4aeb-88d4-9b991721bc0b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `5323e916-eb68-4aeb-88d4-9b991721bc0b`. Pro $59.98/month with an "On free trial" badge, a credits dropdown ("8,000 credits / month"), an Annual (Save $119.78) toggle, a feature list (credits, research, website deployment, slides, 20 concurrent tasks, 20 scheduled tasks), Cancel anytime, Upgrade now.
- [X/Grok: usage limit inline](https://mobbin.com/screens/ec331ba6-f66b-4870-8299-079aba04b269?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `ec331ba6-f66b-4870-8299-079aba04b269`. The answer says "This feature is not available at your subscription level", then an inline card "You have reached the usage limit now, please come back later" with Upgrade.
- [Grok Bot: runs on Ultra](https://mobbin.com/screens/f6d13969-a642-445e-80f9-274d96486e9a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `f6d13969-a642-445e-80f9-274d96486e9a`. Three checks, S$399.98/mo, Subscribe, Restore, renewal disclosure.
- [CapCut: credit balance](https://mobbin.com/screens/041081ca-4562-487a-b6d4-e718965c0281?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `041081ca-4562-487a-b6d4-e718965c0281`. Credit packs in a grid (149 for $1.49 up to 1,999 for $19.99) and a Buy button with the price on it; a note that purchased credits can't be refunded.

**Pattern.** Limit moments either open a full upgrade sheet (Manus, Grok Bot) or drop an inline card in the answer (X). Packs come as a grid (CapCut).

**Recommendation for Offload**
- A sheet that says exactly how many credits this task needs vs what you have, with Plus, Pro, a pack and "Run it on Fast" as options (ACC-03).

**Gaps**
- No reference showed a cost estimate on the limit screen itself.
