# WorkBuddy - AI Work Agent teardown

Researched 2026-11-28. WorkBuddy is not on Mobbin (see [mobbin-check.md](mobbin-check.md)), so this teardown comes from its App Store listings (US and China), its six US screenshots, the international docs at workbuddy.ai, Tencent press coverage and third-party reviews:

- US App Store: https://apps.apple.com/us/app/workbuddy-ai-work-agent/id6761374913 (iTunes lookup, store page with IAP list, version history and 10 reviews)
- China App Store: https://apps.apple.com/cn/app/id6761374913 (lookup, IAP list in CNY, 10 reviews)
- Docs: [Quick Start](https://www.workbuddy.ai/docs/workbuddy/Quickstart), [Pricing](https://www.workbuddy.ai/docs/workbuddy/pricing), [Assistant Remote Control](https://www.workbuddy.ai/docs/workbuddy/From-Beginner-to-Expert-Guide/Function-Description/Assistant-Remote-Control), [Changelog](https://www.workbuddy.ai/docs/workbuddy/Changelog)
- Tencent News: [international version launch, 2026-05-28](https://news.qq.com/rain/a/20260528A06INB00), [phone controls the PC screen, 2026-10-30](https://news.qq.com/rain/a/20261030A0BFEF00)
- Tencent Cloud developer community: [WeChat mini program and App remote control guide, 2026-07-10](https://cloud.tencent.com/developer/article/2706774)
- [Developers Digest: Tencent WorkBuddy explained, 2026-10-16](https://www.developersdigest.tech/blog/tencent-workbuddy-explained-pricing-free-models-2026)

Anything marked *inferred* is our reading, not something a source states.

## At a glance

| | |
|---|---|
| Name / bundle | WorkBuddy - AI Work Agent, `com.tencent.workbuddy.app`. China listing name: "WorkBuddy - AI 办公我帮你" |
| Promise | "describe what you need, and it plans the steps, does the work, and hands back finished deliverables — not just chat." Screenshot tagline: "Your Work. Handled." |
| Developer | Tencent Technology (Shanghai) Company Limited. Built by the team behind CodeBuddy, Tencent's coding agent (Developers Digest, other reviews) |
| Category | Utilities (primary), Productivity. Age 17+ ("Unrestricted Web Access"). iOS 15.1+, 423 MB, iPhone and iPad |
| Languages on the listing | English, Chinese |
| Released | US lookup `releaseDate` is **2026-09-21**, the day v2.4.0 "Seamless Local and Cloud Integration" shipped. But the version history goes back to v1.0.1 on 2026-05-28, and the China listing's `releaseDate` is 2026-05-20. The user's chart tool says "Released Nov 18", which is likely the US chart-entry date (*inferred*) |
| Rating | **US 3.29 from 45 ratings.** China 3.41 from 1,868 ratings |
| Traction (user's chart tool, estimates) | US rank #99, ~1M downloads and ~$100K revenue last month. A Hacker News commenter on 2026-11-04 called it "the most popular of its kind in China"; Tencent says it is one of China's most used productivity agents by DAU, with no number (Developers Digest) |
| Update pace | 10 releases between 2026-09-21 and 2026-11-25 (2.4.0 → 2.11.0). Every note since 2.5.0 says only "Stability and experience improvements" |
| Privacy label (developer-declared) | Data linked to you: Contact Info, User Content, Identifiers, Usage Data, Diagnostics |

## Pricing

**In the app (App Store).** The listing says: "Subscriptions and skill installations are currently available only in mainland China." Six auto-renewing products, named in Chinese on the US page:

| Plan | US store price | China price (description and CN page) |
|---|---|---|
| Standard monthly (个人标准版连续包月) | $9.99 | ¥70 |
| Advanced monthly (个人高级版连续包月) | $19.99 | ¥140 |
| Ultimate monthly (个人旗舰版连续包月) | $99.99 | ¥708 |
| Standard yearly | $99.99 | ¥678 |
| Advanced yearly | $199.99 | ¥1,348 |
| Ultimate yearly | $999.99 | ¥6,788 |

**On the web (international, workbuddy.ai/docs/pricing).** Free: 100 credits a month plus a limited-time 30 credits a day. Pro: $10/month ($7 first month for new users) or $96/year, 2,000 credits a month (1,000 base + 1,000 bonus) plus 50 a day. Team: $40/seat/month. Top-up: 500 credits for $15 (Pro only). Credits expire monthly. The same page lists code-completion features, so it looks shared with CodeBuddy (*inferred*). The pricing page does not say how many credits a task uses. Changelog 5.9.4 added a confirmation before "high-cost tools such as image processing and video generation".

**Models.** Runs Tencent Hunyuan (Hy3, Hy4) and third-party models (DeepSeek, GLM, Kimi, MiniMax) through Tencent's TokenHub gateway. New accounts got 1M free tokens per model until 2026-12-31 (Developers Digest). Free DeepSeek access is the main reason r/DeepSeek threads recommend it (same source).

## What the product is

WorkBuddy is a **desktop agent first** (macOS and Windows, plus a web app). The phone app is a remote and a viewer, with a cloud mode added later.

**Desktop (from the Quick Start).** Task input with a mode switch (Daily Office, Code Development), skill shortcuts, `@` to reference files, `/` for skills and commands, and a model picker. Below the input: **Select Workspace** and **Default Permissions** for local folders. Sidebar: New Task, Assistant, Experts · Skills · Connectors, Automation. A right-hand results panel shows artifacts, workspace files, changes and previews. Connectors use MCP: GitHub, GitLab, Jira, Confluence, Google Drive, Gmail, Notion, Slack (international launch note).

**Remote control, three generations.**
1. **Chat bots (desktop does the work).** Bind WeChat by QR code (China) or a Slack, Telegram or Discord bot with your own tokens (international). Send a task from the chat app; the desktop runs it and replies. "The computer must be powered on, running WorkBuddy AI, and connected to a normal network", with an "Allow Running When Locked" setting (Remote Control doc).
2. **Phone app as a remote (v1.2.0, 2026-08-07).** "Supports viewing and starting desktop tasks on the phone." The app has a "connect to computer" mode that needs the same WeChat account as the desktop, and a "cloud" mode that runs tasks in a cloud sandbox with no PC (Tencent Cloud guide, 2026-07-10). App sign-in: QQ, WeChat or "other". Phone-number login arrived in v1.0.2.
3. **Phone controls the PC screen (2026-10-30).** A floating window or full-screen landscape view of the Mac desktop with touch, a virtual mouse, the phone keyboard and shortcuts. Needs app v2.7.0+ and macOS app v5.9.3+, screen-recording, system-audio and accessibility permissions, and one phone at a time. Meant for moments when the agent needs a human to log in or grant a permission (Tencent News).

## Screens (six US screenshots)

1. **Home**: robot mascot, "Work Less, Deliver More", suggestion chips Slides Creation, Video Generation, Deep Research, Documentation, and Refresh. The header reads "WorkBuddy" with a "Cloud" label under it.
2. **Easy Input**: a task "Turn these receipts into an expense summary." with three receipt photos and "Calling tool". The **+** sheet holds Take photo, Photos/Videos, Add file, then rows for **Scheduled Tasks** and **Experts**.
3. **Clear Steps**: a prompt to compare project-management tools, "2 task steps >", a one-paragraph plan, then "Calling tools…" with a checklist (Read SKILL.md, Searched the web for…, Comparing pricing and features). Composer: "Replying…", a voice button, an **Auto** model pill, **+** and a stop button. Bottom tabs: **Tasks, Scheduled Tasks, Discover, Profile**.
4. **Expert Know-How**: Experts screen with search, a featured "Content Creation" card (Content Creator Team, Content Creator), **Experts | Teams** tabs, category chips (All, Operations HR, Content Creative, Industry…), and two-column expert cards (Visual Storytelling Expert, Engineering Practice Expert, Senior Developer, Content Creator) with a one-line bio and a tag.
5. **Mobile Access**: a research task with a markdown table (toolbar: copy, download, expand, share) and an **Artifacts** sheet listing SaaS_Market_Report.pdf (4.8 MB), Competitor_Comparison.md, Market_Overview.png, each with upload and share buttons, plus "Batch actions".
6. **Phone Control**: the same task on a laptop and a phone. The phone header shows the machine name ("Sandio's MacBook Pro") where other screenshots show "Cloud", so each task runs either on the user's computer or in the cloud.

## Feature history (from the version notes, translated)

| Version, date | What shipped |
|---|---|
| 1.0.1, 2026-05-28 | Push notification when a task finishes. "Expert teams" for complex tasks |
| 1.0.2, 06-04 | Phone-number login. Connect an ima knowledge base. Share files from other apps into WorkBuddy. Share outputs as a file or link |
| 1.0.3, 06-12 | Multi-select Tencent Docs and ima docs into a chat |
| 1.1.0, 06-30 | Projects. Tasks can use phone abilities such as setting an alarm or sharing to another app |
| 1.1.2, 07-10 | Tablet layout. Read the conversation aloud |
| 1.2.0, 08-07 | View and start desktop tasks from the phone. View docs, sheets and slides |
| 1.3.0, 08-30 | Library for outputs and documents |
| 1.3.2, 09-08 | Buy membership plans. See the credit balance |
| 2.4.0, 09-21 | "Seamless Local and Cloud Integration" (US release date) |
| 2.7.0, 10-21 | Required for phone-controls-PC (Tencent News, 10-30) |
| 2.5.0 → 2.11.0 | "Stability and experience improvements" only |

## What reviewers say

**US App Store, newest 10 (2026-10-04 to 2026-11-21).** Eight are 1-star, and seven of those eight are about signing in or linking the phone to the computer, not about output quality. In the last 30 days (from 2026-10-29) there are eight reviews: six 1-star, five of them about access:

- 2026-11-21 ★1 "Cannot sign in with Apple ID": "I'm using the international version and signing in with my Apple ID but in the app it keeps asking me for my WeChat login… I can only use it on my MacBook not the mobile app"
- 2026-11-17 ★1 "远程控制": "升级后没有远程控制了" (remote control is gone after the update)
- 2026-11-08 ★1 "为啥不支持gmail登陆" (why no Gmail login): "国际版根本无法实现手机和电脑的联动" (the international version can't link phone and computer at all)
- 2026-11-04 ★1 "国际版为什么要大陆手机才能验证" (why does the international version need a mainland phone): no mainland number, no verification code
- 2026-10-30 ★1 "无法登陆国际版" (can't log in to the international version)
- 2026-10-13 ★1 "为什么app不能用gmail登陆": the desktop supports Gmail, the app doesn't
- 2026-10-04 ★1 "This sign-in was blocked for security reasons. Please try again later."
- 2026-11-11 ★1 "Slop"
- 2026-11-13 ★5 "Grateful": other brands are "Over priced and does nothing. Burning credit. But WorkBuddy AI is 100 percent the best"
- 2026-11-06 ★5: general praise, found through a friend

**China App Store, newest 10 (2026-05-27 to 2026-11-14).** Complaints are about the phone being a weak second screen:

- 2026-10-22 ★5 (text is negative): "everyone in the comments reports phone and desktop tasks not syncing… what's the point of this design?" Compares unfavourably with Doubao.
- 2026-10-22 ★3: phone–PC status sync is slow; moving files between phone and PC is awkward (needs a file-transfer helper); no plain chat on the phone, "every conversation costs credits"; library files have to go through WeChat to reach the phone.
- 2026-09-17 ★2: wants all-device sync; "pure chat tasks shouldn't depend on the computer being on"; after the PC is off, the phone can't see history.
- 2026-09-21 ★1: model choice keeps jumping back to Hy fast; Hy fast burns more tokens than DeepSeek Pro.
- 2026-08-17 ★3: the phone app doesn't show credits; tasks get stuck with no sign of progress ("Coze has a ring so you know roughly").
- 2026-11-14 ★1: the app-publishing feature fails with pipeline errors.
- 2026-11-03 ★5: uses it because the free tier can plug in your own DeepSeek API key; "cheap is king".
- 2026-11-08 ★5: Tencent ecosystem and MCP plugins are the advantage, "in a single ecosystem and model ability it really can't catch Codex and Claude Code".
- 2026-10-24 ★3: no step-by-step tutorial for users over 60; starter credits too few to feel the value.
- 2026-05-27 ★5: wants memory shared across chats, more output types (HTML), and "extract a workflow from a task I liked" so it can be reused.

## What WorkBuddy gets right

1. **It sells deliverables, not chat.** Every screenshot ends in a file (PDF, markdown, image, table) with share and upload buttons. The Artifacts sheet makes the output the unit of work.
2. **It shows its work.** "2 task steps", "Calling tools…" and a live checklist make a long task feel alive.
3. **Inputs are phone-native.** Camera, photos, files and voice sit one tap from the composer; the receipts-to-expense-sheet example is a phone job.
4. **Experts and templates lower the blank-box problem.** Categories, expert cards and teams give people a starting point.
5. **Scheduled tasks get a whole tab**, which gives a reason to come back without a new prompt.
6. **Cheap entry.** Web Pro is $10/month with daily bonus credits, and free model events (DeepSeek, Hy4) pull in price-sensitive users.

## Gaps we can exploit

| Gap | Evidence |
|---|---|
| International users can't sign in on the phone | Seven of the eight 1-star reviews in the newest 10 (above). App sign-in offers QQ, WeChat, phone (Tencent Cloud guide) |
| The phone can't buy anything outside mainland China | Listing: subscriptions and skill installs are mainland-China only. US IAPs are CNY tiers |
| The phone depends on a computer being on | Remote Control doc; China reviews 2026-09-17 and 2026-10-22; remote control disappeared after an update for one user (2026-11-17) |
| Phone and desktop don't sync | China reviews 2026-10-22 (two) |
| Cost is invisible | Pricing page gives no per-task cost; the phone didn't show credits (2026-08-17); model picker jumps to a model that burns more (2026-09-21) |
| Stuck tasks look the same as working tasks | China review 2026-08-17 |
| Files are hard to get out on the phone | China review 2026-10-22 (via WeChat only) |
| Release notes say nothing | Every note since 2.5.0 is "Stability and experience improvements", so users can't tell what changed or why remote control vanished (*inferred*) |
| English is second | The US store page shows Chinese product names; English docs are thinner than Chinese (Developers Digest) |
