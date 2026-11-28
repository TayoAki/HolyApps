# The last 30 days: WorkBuddy and phone-first work agents

Window: **2026-10-29 to 2026-11-28**. Researched 2026-11-28.

**Method.** The `/last30days` skill's engine is not installed in this container, so this was done by hand:

- App Store reviews: US and China store pages for WorkBuddy, plus the store pages of eight competitors (scraped from the embedded JSON, about 10 to 18 reviews each).
- Hacker News: Algolia `search_by_date` with `created_at_i>1793232000` for WorkBuddy, phone agents, approvals, Dispatch, OpenClaw and Manus, then the full text of the relevant comments.
- WebSearch (extended mode) for news, reviews and Reddit threads. Reddit returns 403 here, so Reddit posts are cited only through search-result snippets or the articles that quote them, and marked that way.

Items outside the window are kept in a separate **Background** section so they don't get counted as fresh evidence.

## 1. WorkBuddy itself

| Date | Source | What it says |
|---|---|---|
| 2026-11-21 | [US App Store review](https://apps.apple.com/us/app/workbuddy-ai-work-agent/id6761374913) ★1 | "Cannot sign in with Apple ID… it keeps asking me for my WeChat login… I can only use it on my MacBook not the mobile app" |
| 2026-11-17 | US App Store review ★1 | "升级后没有远程控制了" (after the update, remote control is gone) |
| 2026-11-13 | US App Store review ★5 | Other agents are "Over priced and does nothing. Burning credit." |
| 2026-11-11 | US App Store review ★1 | "Slop app slop app" |
| 2026-11-08 | US App Store review ★1 | "为啥不支持gmail登陆… 国际版根本无法实现手机和电脑的联动" (why no Gmail login; the international version can't link phone and computer at all) |
| 2026-11-06 | US App Store review ★5 | General praise |
| 2026-11-04 | US App Store review ★1 | International version needs a mainland China phone number to verify |
| 2026-10-30 | US App Store review ★1 | "无法登陆国际版" (can't log in to the international version) |
| 2026-10-30 | [Tencent News](https://news.qq.com/rain/a/20261030A0BFEF00) | New: control the Mac screen from the phone (app ≥2.7.0, macOS ≥5.9.3, screen-recording and accessibility permissions, one phone at a time, PC must stay on) |
| 2026-11-03 | [China App Store review](https://apps.apple.com/cn/app/id6761374913) ★5 | Uses it because the free plan takes your own DeepSeek API key: "便宜是王道" (cheap is king) |
| 2026-11-08 | China App Store review ★5 | Tencent's ecosystem and MCP plugins are the edge, but on models alone it "can't catch Codex and Claude Code" |
| 2026-11-14 | China App Store review ★1 | The app-publishing feature fails with pipeline errors; "fix it or take it down" |
| 2026-11-04 | [Hacker News](https://news.ycombinator.com/item?id=50362428) | "WorkBuddy – AI Workspace from Tencent", 1 point, 0 comments. On the Tencent Hy4 thread a commenter says it is "the most popular of its kind in China" ([comment](https://news.ycombinator.com/item?id=50362671)) |
| 2026-11-24 | [HN comment](https://news.ycombinator.com/item?id=50634063) | "opencode and workbuddy both had free/near-free events for hy4-flash… a lot of model-agnostic folks fly to wherever is pouring out free tokens" |
| 2026-11-25 | App Store | v2.11.0, "Stability and experience improvements" (four releases in the window, none with a real note) |

**Reading.** In the window, 5 of the 6 US 1-star reviews are about getting in (Apple ID, Gmail, mainland phone number) or about the phone-to-computer link. None complain about output quality. The people writing them want the product and can't reach it on the phone. Several write in Chinese while using the international version, so a share of WorkBuddy's US audience is Chinese-speaking people outside mainland China (*inferred*).

## 2. What the agent category shipped in the window

| Date | Product | What happened |
|---|---|---|
| 2026-11-26 | **Manus** iOS v26.20.1, "Introducing Manus 2.0" ([App Store](https://apps.apple.com/us/app/id6740909540)) | "Remote Control: Control your computer or cloud computer from your phone." Manus Studio collaboration on your computer. "Buy a phone number or cloud computer for Manus." 4.73 from 41K ratings |
| 2026-11-19 to 11-23 | **ChatGPT** mobile redesign with a **Dots** tab ([India TV News, 11-23](https://www.indiatvnews.com/technology/news/chatgpt-mobile-app-gets-new-dots-tab-and-redesigned-interface-here-s-what-s-changing-2026-11-23-1060186), [explainx](https://explainx.ai/blog/chatgpt-dots-mobile-tab-plus-business-rollout-november-2026)) | Starts with Pro users who have a Dot plus some Plus users; Business from 11-20. Not in the EEA, UK, Switzerland or South Korea at first |
| 2026-11-24 | **Genspark** SecondBrain VoicePad ([Manila Times / PR Newswire](https://www.manilatimes.net/2026/11/24/tmt-newswire/pr-newswire/genspark-launches-secondbrain-voicepad-the-fully-customizable-ai-gadget/2476917), [Unite.AI](https://www.unite.ai/genspark-launches-secondbrain-voicepad-for-dictation-and-ai-agents/)) | A $169 five-key desktop controller for dictation and triggering agent workflows. Genspark's app updated 11-25 |
| 2026-11-12 | **Doubao Work** (ByteDance) ([21jingji](https://www.21jingji.com/article/20261112/herald/54cc47c578fa7de6af3cfb1718641013.html), [The Paper](https://www.thepaper.cn/newsDetail_forward_34468275)) | Adds Kimi K3.1 Pro, GLM 5.3 and DeepSeek V4.1 Flash to its office agent, with credit multipliers per model. Team and enterprise plans got them on 10-29 |
| 2026-11-24 / 11-25 | **OpenClaw** iOS app v2026.11.70 and core v2026.11.10 ([App Store](https://apps.apple.com/us/app/id6780396132), [GitHub releases](https://github.com/openclaw/openclaw/releases)) | Adds a getting-started guide "with computer setup and pairing instructions". iOS app is 3.52 from 82 ratings |
| 2026-11-17 | **Claude**: Microsoft 365 write tools on by default from Dec 9 ([HN](https://news.ycombinator.com/item?id=50538262)) | The thread is where a commenter describes building a phone approval queue (section 3) |
| 2026-11-20 | Signal: "Restricting AI agents in mobile operating systems platforms from capturing data" ([HN, 584 points, 350 comments](https://news.ycombinator.com/item?id=50572348)) | Signal asks Apple and Google for OS controls that keep screen-reading agents out of private apps. Phone-control agents face platform pushback |
| 2026-11-12 | Show HN: [Senku](https://news.ycombinator.com/item?id=50468886) | An Android agent that drives your phone in the background because cloud agents keep needing your OTPs and "amazon blocking personal agents" |
| 2026-11-24 | Show HN: [Horus](https://news.ycombinator.com/item?id=50627186), [Agentic Phones Are Here](https://news.ycombinator.com/item?id=50626339), [Hermes Agent controlling a rooted Android](https://news.ycombinator.com/item?id=50629729) | Hobbyists wiring agents into old Android phones. Small threads (1 to 5 points) |

## 3. What people say they want from a phone-first work agent

**Results, not chat.** 2026-11-09, [HN, "Ask HN: What are you working on?"](https://news.ycombinator.com/item?id=50422176), building Loop after "several months holding my newborn in one hand and trying to talk to agents one-handed on my phone": "Every mobile UI is still based around chat, which is a really poor mobile UX when you're doing multiple things at once! So I built Loop around the idea that agent results are the important unit of work."

**Approve from the phone, don't drive from it.** 2026-11-18, [HN](https://news.ycombinator.com/item?id=50540325): "i ended up making a small approval queue app for this, my agents ask before anything that writes or sends and i approve from my phone". 2026-11-08, [HN](https://news.ycombinator.com/item?id=50418840): runs Codex as a headless agent and built a phone PWA that shows "the reason Codex supplied, the command being run, and the key being requested. I authorize it with my passkey".

**The agent should run in the cloud, the phone is just where you talk to it.** 2026-11-25, [HN](https://news.ycombinator.com/item?id=50637088): "I have Claude running in the cloud doing headless browsing for me… I just talk to it on my phone, instead of pulling up a browser." Same thread: stores like Chewy block agents. The thread's story, "LLM agents work for their parent companies, not for you", got 1,032 points ([HN](https://news.ycombinator.com/item?id=50627340)).

**Phone apps for agents are still rough.** OpenClaw iOS reviews: 2026-11-20 ★3 "the text is tiny and difficult to read… the changes revert when I leave the settings page"; 2026-11-07 ★5 "buggy but still exceptional… multiple concurrent sessions running, long sessions… voice communication". Claude iOS 2026-11-20 ★3: "the keyboard and text area take two-thirds of the screen and you are no longer able to see the" reply. Claude iOS 2026-11-11 ★4: "Please always support simple select all and copy all".

**Free access has to be real.** Kimi iOS 2026-11-17 ★1: "Every single time I send a message to Kimi I get the same response: 'Too many people are chatting with Kimi; a subscription will grant you priority access.'… How am I supposed to decide if I want to pay when I can't even test the product?" WorkBuddy China 2026-11-03: chose it for the free tier and own-key option. HN 2026-11-24: users "fly to wherever is pouring out free tokens".

**Costs that surprise.** Perplexity iOS 2026-10-28 ★4 (one day before the window): "watch out for 'Computer' mode $$$… extremely agitating and unclear". Dots: secondhand summaries of r/ChatGPT and r/codex posts (October to November, exact dates not visible) describe it as slow, losing permissions and with "vague and not persistent" status ([Emergent](https://emergent.sh/learn/chatgpt-dots-review), [metedata](https://metedata.substack.com/p/chatgpt-dot-review-your-chief-of)). Treat these as secondhand.

## 4. Background (older than 30 days, context only)

- **Claude Cowork on mobile**, 2026-07-07: phones "monitor and steer work but don't run it"; local-file work needs the desktop awake; you get a phone notification when Claude needs permission ([TechCrunch](https://techcrunch.com/2026/07/07/the-coding-agent-wars-are-spilling-into-the-rest-of-the-office-claude-cowork/), [Engadget](https://www.engadget.com/2209495/now-you-can-direct-anthropic-claude-cowork-ai-from-your-phone/)).
- **Claude Dispatch** (phone to desktop), research preview since 2026-03 ([Forbes, 03-20](https://www.forbes.com/sites/ronschmelzer/2026/03/20/claude-dispatch-lets-you-control-claude-cowork-with-your-phone/)). "Your desktop must be awake and running the Claude Desktop app for Dispatch tasks to execute" ([aimadetools, 04-18](https://www.aimadetools.com/blog/what-is-claude-dispatch/)). GitHub issues report the phone showing the desktop as "Asleep" or "Can't reach your desktop" while it is awake ([#75416](https://github.com/anthropics/claude-code/issues/75416), [#67682](https://github.com/anthropics/claude-code/issues/67682); dates not checked, GitHub API blocked here).
- **OpenClaw mobile apps**, 2026-06-30: companions to a self-hosted gateway, "receive and approve actions", 2.2 stars at launch, "unable to pair" ([TechRadar](https://www.techradar.com/pro/openclaw-reveals-ios-and-android-mobile-apps-at-last-but-initial-reviews-make-for-tough-reading)). A dev.to post (Aug 9): "The phone should be the approval layer, not the control plane" ([dev.to](https://dev.to/lars_winstand/i-thought-running-openclaw-from-my-phone-was-the-goal-then-i-realized-the-phone-should-only-say-3o61)).
- **ChatGPT Dots**, launched 2026-09-29 at DevDay: always-on agents for Pro ($100+) and Business Premium, not in the EEA, UK or Switzerland at launch ([TechCrunch](https://techcrunch.com/2026/09/29/openai-launches-dots-its-bubbly-agentic-avatar/), [CBS](https://www.cbsnews.com/news/sam-altman-openai-dots-chatgpt-agents-safety/)).
- **Gemini Spark** (since renamed Task), announced 2026-05-19: a cloud agent that "works in the background 24/7, even if your phone and laptop are turned off", first for US AI Ultra subscribers ([Android Authority](https://www.androidauthority.com/google-gemini-spark-3668600/), [insidea](https://insidea.com/blog/ai/how-to-use-gemini-spark)).
- **WorkBuddy international launch**, 2026-05-28: remote control from Slack, Telegram and Discord bots ([Tencent News](https://news.qq.com/rain/a/20260528A06INB00)). Phone and desktop sync complaints in the China store: 2026-09-17, 2026-10-22 (twice).
- **Credit burn**: Manus reviews say a failed task can burn 1,000 to 4,000+ credits and refunds are hard ([zemith](https://www.zemith.com/en/learn/manus-review), [botcrawl](https://botcrawl.com/manus-ai-refund-problem/)); Genspark App Store 2026-05-10: "10,000 points… for a single 48-slide project"; 2026-03-10: "cut off mid chat… prompted to upgrade to the $200/mo+ plan".

## 5. Themes

| Theme | Evidence in the window | What it means for us |
|---|---|---|
| Can't get in on the phone | 5 WorkBuddy US 1-star reviews (10-30 to 11-21) | Apple, Google and email sign-in, worldwide, on day one. Sell in USD through the App Store |
| The phone should not need the computer | WorkBuddy 11-17 and 11-08; Tencent's own 10-30 feature still needs the Mac on; Manus 2.0 adds a cloud computer (11-26); HN 11-25 | Run every task in the cloud. The phone starts it, approves it and opens the result |
| Results are the unit of work, not the chat | HN 11-09 (Loop); WorkBuddy and Manus both end in files | A task screen built around the plan, the live steps and the files, with chat as a side door |
| Approvals belong on the phone | HN 11-18, HN 11-08 | A "Needs you" inbox and lock-screen prompts before anything that sends, spends or deletes |
| Free must be usable, cost must be visible | Kimi 11-17; WorkBuddy CN 11-03; HN 11-24; Perplexity 10-28 | A free first task with no card, a cost range before every run, credits back when a run fails |
| Phone-control agents meet platform resistance | Signal on HN 11-20 (584 points); Senku 11-12 | Don't build screen control. Work through files, links and the web |
