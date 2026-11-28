# Dreamina AI: Image&Video Maker teardown

Researched 2026-11-28. Dreamina is not on Mobbin (see [mobbin-check.md](mobbin-check.md)), so this teardown comes from its US App Store listing, its store screenshots, its own posts on X, third-party pricing write-ups and Trustpilot. Its sibling CapCut is on Mobbin, and CapCut's AI Lab runs the same Seedance models; those screens are used as the closest view of how ByteDance builds this flow.

- App Store: https://apps.apple.com/us/app/dreamina-ai-image-video-maker/id6749606485 (listing, 8 IAP prices, 10 recent reviews, version history, privacy label, 6 screenshots)
- Trustpilot: https://www.trustpilot.com/review/dreamina.capcut.com (fetched 2026-11-28)
- Dreamina on X: global app launch with Cast (https://x.com/dreamina_ai/status/2052388051159257091), US launch post (https://x.com/dreamina_ai/status/2100239061436796964), face-upload rule (https://x.com/dreamina_ai/status/2036339383910146112)
- Plan credit amounts: WaveSpeed (https://wavespeed.ai/blog/cost-and-billing/dreamina-pricing-2026/) and Zemith (https://www.zemith.com/en/learn/dreamina-pricing), both checked November 2026. Free daily credits: Dreamina help page (https://dreamina.capcut.com/ai-video/free-ai-video-credits-limits-exports)

Anything marked *inferred* is our reading, not something a source states. No source we could reach shows Dreamina's onboarding screens or its paywall screen; screensdesign.com has no Dreamina page.

## At a glance

| | |
|---|---|
| Name | Dreamina AI: Image&Video Maker. No subtitle in the US listing |
| Promise (description) | "Imagination is the source of all creation." An "AI-powered creative platform designed for innovators and dreamers" |
| Developer | BYTEDANCE PTE. LTD. (CapCut team). Contact dreaminaglobal@bytedance.com |
| Category | Graphics & Design. 13+ on the store page (12+ in the lookup API), "Contains User-Generated Content", age assurance in-app controls |
| Released | The lookup API says first released **2026-08-20**, which is the date of version 2.1.0. The version history goes back to 1.0.0 on 2025-09-02, so the app existed before and *inferred* became available in the US store on 2026-08-20. Dreamina's US launch post ("New semester ... Meet Cast") fits a late-August US launch. The user's chart says "Released Nov 13": that is the date version 2.1.4 shipped (2026-11-13), not the first release |
| Current version | 2.2.0, 2026-11-24. Release notes for 2.1.3 (Oct 30), 2.1.4 (Nov 13) and 2.2.0 (Nov 24) are identical: "Meet Cast" and "Explore Props" |
| Rating | 2.89 from 56 ratings on 2026-11-28 (2.91 from 58 later the same day). User's chart: 3.0 (56). Trustpilot (web and app combined): 1.3 "Bad" from 90 reviews |
| Size, platform | 396 MB, iOS 15+, English only |
| Traction (user's chart, estimates) | US #32 in Graphics & Design, about 100K downloads and about $100K revenue in the last month |
| Privacy label (developer-declared) | **Used to track you:** Identifiers. **Linked to you:** Location, Contact Info, User Content, Identifiers, Usage Data, Diagnostics. **Not linked:** Other Data |
| Models | Seedance 2.0 powers Cast (release notes). The create panel in the screenshots lists video models "S2.0 Fast", "3.5 Pro", "3.0 Pro", "3.0 Fast", "3.0". Seedance 2.5 launched on Dreamina's web platform on 2026-07-31 (PR Newswire) |

## Pricing

In-app purchases listed on the US store page:

| Product | Price |
|---|---|
| Basic Monthly Subscription | $15.00 |
| Basic Member_One - Month | $18.00 |
| Standard Monthly Subscription | $36.00 |
| Advanced Monthly Subscription | $79.00 |
| Credits Pack | $10.00, $15.00, $30.00, $45.00 |

What the plans buy, from third-party write-ups checked in November 2026 (not visible in the app sources):

- Basic $15 = 1,575 credits a month, Standard $36 = 3,885, Advanced from $79 = 8,645, Ultra $520 = 59,000 (web only). Several write-ups also mention a $0.29 first-month Basic offer (WaveSpeed, Zemith).
- Seedance 2.5 uses about 37 credits per second, so Basic buys roughly **42 seconds of 720p video a month** (Zemith's estimate).
- US free accounts get **120 credits a day** that do not roll over (Dreamina help page). AI Media Studio says 120 credits is about one 5-second Seedance 2.0 clip at 720p. That matches the 2026-11-18 App Store review: "1 is not enough". A 2026-09-02 review said "you get five free video creations every day", so *inferred* the free allowance shrank between September and November.
- Credits are shared between the mobile and web apps (2026-10-15 review).

## Information architecture (from the 6 store screenshots)

The bottom bar has **three tabs**: Home (house icon), a centre create tab (diamond icon) and Profile (avatar). The screenshots show:

1. **Cast feed.** A full-screen vertical video. Right rail: like (5208), comment (24), share or save (37) and **Remix**. Caption "@ThisIdealNotAI · Cast of 2 / @Aura @Max at the claw machine."
2. **Co-star invite.** A card with two faces: "You're invited to co-star / Step into endless stories together", button **Follow back to co-star**.
3. **Props.** Two avatars, a spinning-top prop: "@Aura and @Max face off in a sunset beach dance battle for the magical spinning top."
4. **Create panel.** Prompt "Model in deep blue dress, playing piano.", a model chip "Video S2.0 Fast", "9:16", an **AI Image / AI Video** switch, a row of model tiles (S2.0 Fast, 3.5 Pro, 3.0 Pro, 3.0 Fast, 3.0) and "Aspect ratio: 9:16".
5. **Image creation.** A prompt bar "Giant whale in the desert" with a "+" for references.
6. **Get inspired.** A two-column masonry feed of images with titles ("Full-speed rider", "Colorful bubble figure") and creator names.

So in the US app Dreamina is a **social video app with a creation tool inside**: the feed and Cast lead, the create panel is one tab.

## Main flows (from the listing, screenshots and reviews)

**Create an image.** Text prompt, reference image ("Intelligent Reference": composition, colour and aesthetic), aspect ratio. Posters with stylised text ("Poster Perfect"). Smart editing: variations, add or remove elements.

**Create a video.** Text-to-video or image-to-video, model tiles, aspect ratio. Reviewers report a **prompt character limit** (2026-11-04) and **reference uploads blocked by region**: "sorry, uploading reference images is unavailable in your region" (2026-09-25). Dreamina's X account says uploads with "realistic human faces" are blocked "due to platform compliance requirements".

**Cast and Props.** Create an "AI self", invite friends to co-star (US-only bonus generations for invites, per Dreamina's US post), add effect props. Powered by Seedance 2.0.

**Community.** Feed, likes, comments, follows, Remix. A reviewer asks for a **block button** to stop harassment (2026-10-18).

**Downloads.** On mobile, downloads carry a watermark even on a paid web plan; the reviewer has to share to get around it (2026-10-15). Trustpilot reviewers describe a visible "AI" mark on paid exports (search summary of Trustpilot; not re-verified).

**Library and sync.** "The mobile and web apps dont share the same database. So what you create on the web app wont appear on the mobile app and vice-versa" (2026-10-15). By contrast CapCut's AI image screen on Mobbin says "Only images generated within the last 30 days can be viewed here".

## What reviewers say

App Store (10 newest reviews on the store page, 2026-08-20 to 2026-11-18):

| Date | Stars | What they say |
|---|---|---|
| 2026-11-18 | 5 | "I think 10 or at least 5 videos a day would be good, 1 is not enough" |
| 2026-11-04 | 5 | Remove the character limit on prompts; add "a character feature like Sora" |
| 2026-10-18 | 2 | "Dreamina needs a BLOCK button" for harassment |
| 2026-10-15 | 2 | Mobile and web libraries not shared; mobile slower and "get stuck loading once generation is complete"; watermark on mobile downloads despite the top web plan; "not UI/UX friendly" |
| 2026-09-25 | 2 | Reference upload "unavailable in your region" |
| 2026-09-12 | 1 | Paid $15 a month but the app "continues to say I'm not upgraded"; daily credits never go up; wants to use a real photo for Cast |
| 2026-09-02 | 3 | Great quality and speed, then "suspicious activity can't create at this time" on all accounts, no explanation, no reply from support |
| 2026-08-28, 08-20 (x2) | 5 | Easy, impressive, fun templates |

Trustpilot (1.3 from 90 reviews; 17 one-star reviews dated 2026-11-12 to 2026-11-27 on the first page): cannot find the account tab to cancel (Nov 27, twice), renewal charged without notice (Nov 14), a $0.36 Black Friday offer charged then refunded with the plan never activated (Nov 24), a paid Advanced account restricted after about two videos with "Couldn't generate due to unusual activity in your account. Try again later." (Nov 25), "UNLIMITED SEEDANCE 2.5 FOR A WEEK ... NEED TO WAIT 24 HOURS +++ FOR A GENERATION" (Nov 23), and refunds refused (Nov 17). Full list with links in [last-30-days.md](last-30-days.md).

## What Dreamina gets right

1. **The models are strong and the price per clip is low.** Seedance 2.0 and 2.5 rank among the best video models, and reviewers praise quality and speed when generation works (2026-09-02, 2026-08-20).
2. **Posters with real text.** Seedream renders headline text well. Our own test of Seedream 5.0 Flash through OpenRouter produced a correct "NIGHT MARKET / Fri 7pm - Elm St" poster in 16.7 s for $0.018.
3. **A social loop.** Cast, co-star invites and Remix give people a reason to come back and to invite friends, which a creation tool alone does not.
4. **Free daily credits.** A daily allowance brings people back every day, even if one clip is too few.
5. **Model choice in one panel.** Image and video, several model tiers and aspect ratio sit in one sheet.

## Gaps we can exploit

| Gap | Evidence |
|---|---|
| You pay for clips you throw away, and the app does not show what you are about to spend in a way people trust | Trustpilot November reviews; competitor reviews in the same 30 days (Google Flow "294 credits for one usable 30-second clip", Kling "took all my credits for both the original request and the edit", Runway "generate without telling me how much it costs") |
| Blocks and account restrictions arrive after payment and with no reason | "suspicious activity can't create at this time" (App Store 2026-09-02); "Couldn't generate due to unusual activity in your account" on a paid Advanced plan (Trustpilot 2026-11-25); "unavailable in your region" (App Store 2026-09-25) |
| Billing that people cannot see or control | Cannot find where to cancel (Trustpilot Nov 27 x2), renewal without notice (Nov 14), plan not applied after paying (App Store 2026-09-12, Trustpilot Nov 24) |
| Watermark on paid downloads from mobile | App Store 2026-10-15; Trustpilot (search summary) |
| Libraries split across mobile and web; CapCut keeps AI images 30 days | App Store 2026-10-15; CapCut screen on Mobbin |
| One free video a day, short prompt limit | App Store 2026-11-18, 2026-11-04 |
| Mobile generation slow or stuck at the end | App Store 2026-10-15; Trustpilot Nov 23 (24-hour waits) |
| Community without blocking | App Store 2026-10-18 |
