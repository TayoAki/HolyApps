# AI work agent competitors

Researched 2026-11-28 from each app's US App Store listing (iTunes lookup plus the store page's embedded IAP list and newest reviews), with Mobbin screens where noted. Listings are developer-written, privacy labels are developer-declared, and IAP lists show every price point without saying which is current. China-only agents (Doubao Work, Zhipu AutoGLM's phone agent) are covered at the end because they don't compete for US downloads.

## The field

| App | Ratings (US) | Pricing (USD, App Store) | Free access | Notable |
|---|---|---|---|---|
| [WorkBuddy](https://apps.apple.com/us/app/id6761374913) (Tencent) | 3.3 · 45 | $9.99 / $19.99 / $99.99 a month, $99.99 / $199.99 / $999.99 a year, **sold only in mainland China**. Web: Pro $10/mo or $96/yr | Web Free: 100 credits/mo + 30/day promo. Phone: blocked for most non-China users at sign-in | Desktop-first agent. Phone runs tasks on your computer or in a cloud sandbox. Experts and teams, scheduled tasks tab, artifacts sheet, phone controls the Mac screen (10-30) |
| [Manus](https://apps.apple.com/us/app/id6740909540) | 4.73 · **41K** | Basic $19/mo, Plus $39/mo, Pro $20 to $200 tiers, 2,000 credits for $20 | Free plan with 300 credits on the profile screen (Mobbin); a review thanks it for "300 credits every day" | The direct rival. Cloud computer per task, Wide Research with parallel sub-agents, slides, sheets, websites. **v26.20.1 (11-26): "Remote Control: Control your computer or cloud computer from your phone"**, buy a phone number for the agent. Mail-a-task address. Usage ledger per task |
| [Genspark AI Workspace](https://apps.apple.com/us/app/id6739554054) | 4.71 · 4.5K | Plus $24.99/mo (10K credits) up to $99.99/mo (44K), $239.99/yr; packs $19.99 and $39.99 | Not stated in the listing | Super Agent, AI Slides, AI Sheets, AI Docs, AI Developer, phone calls. $169 VoicePad hardware (11-24) |
| [ChatGPT](https://apps.apple.com/us/app/id6448311069) | 4.82 · 12.6M | Go $8, Plus $19.99, Pro $100 / $200 / $500; 100 credits $4 | Free tier | **Dots** always-on agents (Pro and Business, Sep 29), Dots tab in the mobile redesign (Nov 19+). Codex on the phone can drive a Mac with Approve / Always approve / Deny (Mobbin). Deep research, scheduled tasks |
| [Claude](https://apps.apple.com/us/app/id6473753684) | 4.73 · 317K | Pro $20/mo or $214.99/yr, Max $124.99, Ultra $249.99; usage credits $20 to $700 | Free tier | Cowork tab on mobile (Jul): steer desktop or cloud tasks, notification when it needs permission. Dispatch: text a task to your desktop (desktop must be awake). Projects, connectors, memory |
| [Perplexity](https://apps.apple.com/us/app/id1668000334) | 4.82 · 530K | Pro $20/mo or $200/yr, Max $200; credit packs $5 to $50 | Basic search free | "Computer" agent mode in Pro: parallel sub-tasks, skills, builds PDFs and decks (Mobbin). Artifacts library filtered by type. Usage and Credits screen with auto-refill |
| [Kimi](https://apps.apple.com/us/app/id6474233312) (Moonshot) | 4.72 · 5.4K | $19 / $39 / $99 / $199 a month, $180.99/yr | Free tier, but a 11-17 review says every message returns "Too many people are chatting with Kimi" | "Your Personal AI Agent": research, slides, documents |
| [OpenClaw](https://apps.apple.com/us/app/id6780396132) | 3.52 · 82 | Free app; you bring a model subscription or API key | Free, but needs your own gateway on a computer or server | Open source. Phone is a node for chat, voice, **approvals**, sharing and device automations. Setup is the hurdle ("a little advanced for the average user", 11-07 review) |

Background, China only: **Doubao Work** (ByteDance) added Kimi, GLM and DeepSeek models on 11-12 with per-model credit multipliers, and a China reviewer of WorkBuddy calls Doubao's phone-desktop sync "much better" (10-22). **Zhipu AutoGLM** drives Android apps through ADB; its iOS app has 9 US ratings. Neither sells in the US.

## Feature frequency (8 apps above)

| Tier | Features |
|---|---|
| **Table stakes** (most apps) | Prompt box with attachments (camera, photos, files) · voice input · live progress while it works · finished files (PDF, docs, slides, sheets) · share/export · credits or usage limits · a model or speed picker |
| **Common** (about half) | Deep research with sources · scheduled or recurring tasks · templates, experts or GPT-style gallery · projects with shared files · connectors (Gmail, Drive, Calendar) · task-done push notification |
| **Uncommon** (2 or 3 apps) | Phone controls a desktop (WorkBuddy, Manus 2.0, Claude Dispatch, ChatGPT Codex) · approvals on the phone (ChatGPT Codex, OpenClaw, Claude Cowork) · per-task usage ledger (Manus, Perplexity) · email-a-task address (Manus) |
| **Single-app standouts** | Manus phone number and cloud computer for the agent · Perplexity artifacts filtered by type · Genspark hardware VoicePad · WorkBuddy expert teams · OpenClaw self-hosting |

## What reviewers complain about

| Complaint | App | What it means for us |
|---|---|---|
| Can't sign in without WeChat or a mainland phone; Gmail and Apple ID missing on mobile | WorkBuddy (5 US 1-star reviews in the last 30 days) | Apple, Google and email-code sign-in worldwide, tested from a non-China storefront before every release |
| Remote control vanished after an update; phone and desktop tasks don't sync | WorkBuddy (US 11-17, CN 10-22 ×2, 09-17) | No desktop dependency. Tasks live on our server and every device sees the same list |
| "Pure chat tasks shouldn't depend on the computer being on" | WorkBuddy (CN 09-17) | Cloud by default. The phone never waits for a laptop |
| Credits burn on failed or useless runs, refunds are hard | Manus (third-party reviews), Genspark (05-10: 10,000 points for one deck) | Show a cost range before the run and refund automatically when a run fails |
| No sign of how much a task will cost or when credits run out | Manus (07-27), Genspark (03-11, 05-18), WorkBuddy (CN 08-17), Perplexity (10-28) | Credits pill on every screen, cost on every task, ledger in Me |
| Free tier is unusable | Kimi (11-17) | The first task is free and actually runs |
| Tasks look stuck with no progress | WorkBuddy (CN 08-17) | Step timeline with elapsed time and a "still working" heartbeat |
| Says the task is done when it isn't | Manus (06-20: "confidently announcing that a task is complete while leaving behind little evidence") | Every task ends with files you can open, or it is marked failed |
| Tiny text, settings that don't stick, keyboard covers the answer | OpenClaw (11-20), Claude (11-20) | Dynamic Type everywhere; composer collapses while reading |
| Exports misaligned in Word/PDF | Genspark (02-20) | Build files from templates we test, preview the real file before sharing |

## Pricing takeaways

- WorkBuddy's US App Store tiers are $9.99, $19.99 and $99.99 a month, but nobody outside mainland China can buy them. Its web Pro is $10/month. Manus starts at $19/month, Genspark at $24.99, ChatGPT Plus, Claude Pro and Perplexity Pro at about $20, and always-on agents (Dots, Claude Max, Grok Bot Ultra) at $100 or more.
- **A $9.99 plan that a US user can actually buy has no direct competitor among the agent apps above** (*inferred* from the IAP lists). That is our anchor.
- Every agent meters with credits. The complaints are not about credits as such, but about not knowing the cost before a run and paying for failed runs.
- Free access ranges from none (WorkBuddy on the phone) to 300 credits (Manus). A real free first task is cheap for us (estimated $0.05 to $0.30 of model cost, see flow-spec) and is the strongest answer to the Kimi and WorkBuddy complaints.
