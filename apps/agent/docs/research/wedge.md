# The wedge

Working name **Offload** (slug `agent`, bundle id `com.holyapps.agent`). Researched 2026-11-28. Sources are in [last-30-days.md](last-30-days.md), [teardown.md](teardown.md) and [competitors.md](competitors.md).

## 1. The wedge in one sentence

**We win on handing off a work task from your phone and getting the finished file back with no computer switched on, for people outside mainland China who can't use WorkBuddy's phone app.**

Sign in with Apple, Google or an email code. Describe the task or snap the receipts. See the plan and the price. Lock the phone. Get a push when the PDF, spreadsheet or deck is ready, open it, send it.

## 2. Evidence

### What users said (last 30 days)

| Date | Source | Quote or fact |
|---|---|---|
| 2026-11-21 | [WorkBuddy US review ★1](https://apps.apple.com/us/app/workbuddy-ai-work-agent/id6761374913) | "it keeps asking me for my WeChat login… I can only use it on my MacBook not the mobile app" |
| 2026-11-17 | WorkBuddy US review ★1 | "升级后没有远程控制了" (after the update, remote control is gone) |
| 2026-11-08 | WorkBuddy US review ★1 | No Gmail login; "国际版根本无法实现手机和电脑的联动" (the international version can't link phone and computer at all) |
| 2026-11-04 | WorkBuddy US review ★1 | Verification needs a mainland China phone number |
| 2026-10-30 | WorkBuddy US review ★1 | "无法登陆国际版" (can't log in to the international version) |
| 2026-11-25 | [HN comment](https://news.ycombinator.com/item?id=50637088) | "I have Claude running in the cloud doing headless browsing for me… I just talk to it on my phone, instead of pulling up a browser." |
| 2026-11-09 | [HN comment (Loop)](https://news.ycombinator.com/item?id=50422176) | "Every mobile UI is still based around chat, which is a really poor mobile UX… agent results are the important unit of work" |
| 2026-11-18 | [HN comment](https://news.ycombinator.com/item?id=50540325) | "my agents ask before anything that writes or sends and i approve from my phone" |
| 2026-11-17 | [Kimi US review ★1](https://apps.apple.com/us/app/id6474233312) | "How am I supposed to decide if I want to pay when I can't even test the product?" |

**The two strongest pieces:** (1) five of WorkBuddy's six US 1-star reviews in the window are people who want it and can't get in or can't reach their computer from the phone; none complain about output quality. (2) Even Tencent's newest phone feature (2026-10-30) only works while a Mac stays on with screen-recording and accessibility permissions, and the user on 2026-11-17 lost remote control in an update.

### Market facts (last 30 days)

- Tencent's phone-controls-PC feature, 2026-10-30, needs app ≥2.7.0, macOS app ≥5.9.3, the PC on and online, and one phone at a time ([Tencent News](https://news.qq.com/rain/a/20261030A0BFEF00)).
- Manus 2.0 on iOS, 2026-11-26: "Control your computer or cloud computer from your phone" and "Buy a phone number or cloud computer for Manus" ([App Store](https://apps.apple.com/us/app/id6740909540)). The strongest rival is moving toward a cloud computer per user.
- ChatGPT's mobile redesign with a Dots tab, from 2026-11-19, starts with Pro ($100+) users ([India TV News](https://www.indiatvnews.com/technology/news/chatgpt-mobile-app-gets-new-dots-tab-and-redesigned-interface-here-s-what-s-changing-2026-11-23-1060186)).
- Signal's call to restrict screen-reading agents on mobile OSes got 584 points on HN, 2026-11-20 ([HN](https://news.ycombinator.com/item?id=50572348)).
- User's chart data (estimates): WorkBuddy is #99 in the US with about 1M downloads and $100K revenue last month, rated 3.3 from 45 ratings. The China listing has 1,868 ratings.

### What we infer

- People are installing WorkBuddy in the US at volume and bouncing at sign-in. 45 US ratings against an estimated 1M downloads a month is consistent with few installs reaching real use, though App Store rating prompts and the September US launch also play a part (*inferred*).
- Many of the locked-out users write in Chinese while using the international version, so a large share are Chinese speakers outside mainland China (*inferred*).
- The US App Store has no work agent at $9.99 a month that a US user can actually buy: WorkBuddy's $9.99 tier is China-only, Manus starts at $19, Genspark at $24.99 (*inferred* from IAP lists).

## 3. Why WorkBuddy can't or won't fix it quickly

- **Region and payments.** The listing says subscriptions and skill installs are "available only in mainland China", and the US store shows CNY-tier products. Selling in the US means a different billing setup, pricing and support (*inferred*). Phone sign-in runs on WeChat, QQ and mainland phone numbers, which fits China's real-name rules for online services; a non-China account path is a policy decision, not a bug fix (*inferred*).
- **Company focus.** WorkBuddy is a desktop agent from the CodeBuddy team. Every phone feature since v1.2.0 (2026-08-07) makes the phone a remote for the desktop: view desktop tasks, then bots, then screen control. The international answer to mobile is Slack, Telegram and Discord bots that need your own tokens.
- **Ecosystem.** Its advantage is Tencent's ecosystem (WeChat, QQ, WeCom, Tencent Docs, ima). A China reviewer (2026-11-08) names that as the reason to use it. International users get the leftovers.
- **Signals from shipping.** Ten releases since the US launch, all with the note "Stability and experience improvements". Nothing in the notes addresses international sign-in (*inferred*).
- **Manus is the real competitor for this wedge, not WorkBuddy.** Manus already runs in the cloud and sells in the US. We beat it on price ($9.99 vs $19+), on a phone screen built around the plan, the approvals and the files instead of a chat log, and on a cost shown before every run with credits back on failure. Manus's own 2.0 push into remote control and cloud computers points its roadmap at heavier, pricier tasks (*inferred*).

## 4. Who it's for first

**First audience:** solo professionals outside mainland China who do report, spreadsheet and slide work between meetings and away from a desk. Two groups:

1. **Chinese-speaking professionals abroad** (freelancers, students, small cross-border sellers) who already tried WorkBuddy and hit the WeChat wall. Ship English and Simplified Chinese at launch.
2. **English-speaking solo operators** (consultants, recruiters, realtors, small-agency staff) who want deliverables, not chat, and won't pay $20 to $100 a month for an agent.

**Where they gather** (*inferred*, no traffic data): App Store search; r/ChatGPT, r/AI_Agents, r/ClaudeAI, r/DeepSeek (where WorkBuddy's free models are discussed); Hacker News Show HN; Product Hunt; Xiaohongshu and WeChat groups for overseas Chinese.

**What they search** (*inferred*, no keyword tool): "WorkBuddy", "WorkBuddy international", "WorkBuddy 国际版", "AI work agent", "AI agent app", "Manus alternative", "AI report generator", "receipts to expense report", "AI slides from phone".

## 5. How it shows up in the first session

The moment is the push notification with a real file, about 90 seconds after install, with the phone locked.

| Time | What the user sees |
|---|---|
| 0:00 | Welcome: "Hand it off. Get the file back." **Continue with Apple** (also Google, email). No phone number, no WeChat |
| 0:10 | One question: "What do you need done most?" Research & reports, Spreadsheets & expenses, Slides, Writing |
| 0:20 | Home with three starter cards for that choice, e.g. "Turn receipts into an expense sheet" (camera, or "Use sample receipts") |
| 0:35 | Plan sheet: 4 steps, outputs "Expenses.xlsx + Summary.pdf", "About 1 min", cost **"Free: your first task"**, "You can lock your phone. We'll notify you." |
| 0:45 | Tap **Start**. Notification priming ("Get told when your file is ready"), system prompt, Allow |
| 0:50 | Phone locked. Live Activity: "Reading receipts · step 2 of 4 · 0:21" |
| 1:35 | Push: "Expenses.xlsx is ready · 3 receipts · $214.60 total". Tap: result card, open the sheet, **Share** to Mail |

What they feel: no account wall, no computer, no guessing what it costs, and a file at the end rather than a long chat reply.

## 6. What we copy and what we skip

**Copy (table stakes):** a plan before the run; live step list with tool calls; camera, photos, files and voice in the composer; finished files (PDF, DOCX, XLSX, PPTX, Markdown, CSV); deep research with sources; templates by job; scheduled repeat tasks; credits with a visible balance; share and export; task-done push; a speed/quality picker (Auto, Fast, Best).

**Skip deliberately:**
- Desktop app, phone-controls-PC, and Slack/Telegram/Discord/WeChat bot relays.
- Tencent ecosystem connectors (Tencent Docs, ima, WeCom) and China payments.
- Video generation and app publishing at launch (slow, costly, WorkBuddy's own publish pipeline draws 1-star reviews).
- A code development mode.
- A marketplace of hundreds of expert personas; we ship about 24 starter templates.
- Browser automation that logs into the user's accounts, buying phone numbers for the agent, and enterprise roles and audit logs.

## 7. The number that proves it

**First-session delivery rate: the share of new sign-ups who open a finished file from their first task within 30 minutes of signing up. Target 60% by the end of week 4.**

Guardrails: sign-in success above 95% of attempts from non-China storefronts; task failure rate under 5%; median time from Start to first file under 3 minutes for starter tasks.

## 8. Risks, and what would change my mind

| Risk | Signal to watch | What we'd do |
|---|---|---|
| Tencent ships Apple and Google sign-in plus USD in-app purchase for the international app | WorkBuddy release notes and US reviews, weekly | Our access edge shrinks to price and phone UX. Lean harder on cost preview, refunds and the task screen |
| Manus adds a $9.99 plan | Manus IAP list | Compete on the first-task experience and free trial; consider a lower Lite plan |
| Cloud-only can't reach files on the user's computer | Share of tasks where users ask for "my files", "my laptop" | Files app picker and share sheet at launch; P2 web upload link and email-in; a desktop bridge only if more than 30% of tasks need it |
| Our XLSX/PPTX look worse than Manus or Genspark | Result ratings, "open file" to "share" rate | Template-based renderers, preview before share, one-tap regenerate |
| Long research runs blow the margin | Cost per task vs credits charged | Hard per-task budget, cheaper models for page reading, cap research depth on Plus |
| The Chinese-speaking audience is smaller than we think | Device language of sign-ups | Keep zh-Hans if over 10% of sign-ups, otherwise drop it to P2 |
| "Offload" collides with "Offload AI" (a shopping app, 4.5 from 392 ratings) on the App Store | Name search before submission | Rename before launch; the working name is internal |

**What would change my mind:** if fewer than 30% of sign-ups start a task in week 1, the problem isn't access, it's the blank box, and the wedge should move to templates and experts. If most first tasks fail on quality rather than access, the wedge should move to one narrow deliverable (for example, expense sheets from receipts) done better than anyone.

## 9. Alternatives considered

1. **Control your own computer from the phone** (WorkBuddy's headline, Manus 2.0, Claude Dispatch). Lost: it needs a native desktop companion with screen capture, input injection, accessibility permissions and a relay through home networks, none of which Expo plus a small Node API can build. The incumbents' versions break (Dispatch users report the desktop showing "Asleep"; WorkBuddy's vanished after an update on 11-17), and platform owners are pushing back on screen-reading agents (Signal, 11-20). Partial plan we keep: P2 "send files from your computer" through a web upload link and an email address.
2. **Honest credits as the wedge** (cost before the run, refunds on failure). Lost as the headline: it's a pricing policy any rival can copy in one release, and most credit-burn complaints are older than 30 days. Kept as a principle inside the main flows (RUN-01, RUN-08, ACC-02).
3. **An approvals inbox for agents that act in your accounts** (send email, book, buy). Lost for launch: Gmail write access needs restricted OAuth scopes and Google's security assessment, the trust bar is high, and the evidence comes from developers on HN rather than WorkBuddy's audience. Kept: in-task questions and approvals (RUN-05, RUN-06) and P2 connectors (ACC-07).
