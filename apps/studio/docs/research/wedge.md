# The wedge: no wasted video credits

Working name **Proofreel** (slug `studio`, bundle id `com.holyapps.studio`). Researched 2026-11-28. Sources: [last-30-days.md](last-30-days.md), [teardown.md](teardown.md), [competitors.md](competitors.md).

## 1. The wedge in one sentence

**We win on no wasted video credits for casual short-video creators: you pick the shot from free previews before a single video second is spent, the price is on the button, and a miss gives your seconds back.**

It is one promise ("you do not pay for what you did not get") delivered by three mechanics that a new user meets in order: free still previews, the exact cost on the Generate button, and refunds that happen in the app instead of in a support email.

## 2. Evidence

### What users said in the last 30 days (2026-10-29 to 2026-11-28)

| Date | App | Quote | Link |
|---|---|---|---|
| 2026-11-26 | Google Flow | "It took 10 generations and 294 credits to get ONE usable result." Support answered that credits are non-refundable | [App Store](https://apps.apple.com/us/app/google-flow/id6751294549) |
| 2026-11-06 | Kling AI | "they took all my credits for both the original request and the edit" and refused a refund | [App Store](https://apps.apple.com/us/app/kling-ai-ai-image-video-maker/id6738049229) |
| 2026-11-19 | PixVerse | "You still charge me credits for these awful results! Why should I pay for the AI's mista[kes]" | [App Store](https://apps.apple.com/us/app/pixverse-lite/id6767802142) |
| 2026-10-29 | Runway | "it would generate without telling me how much it costs before ... I don't believe it should generate without giving the cost first" | [App Store](https://apps.apple.com/us/app/runway-ai-image-video/id1665024375) |
| 2026-11-08 | Runway | "I didn't realize one short video would cost ALL of my credits in my Pro subscription" | [App Store](https://apps.apple.com/us/app/runway-ai-image-video/id1665024375) |
| 2026-11-25 | Dreamina | Paid Advanced plan restricted after about two videos: "Couldn't generate due to unusual activity in your account. Try again later." | [Trustpilot](https://www.trustpilot.com/review/dreamina.capcut.com) |
| 2026-11-24 | Dreamina | "$0.36 Black Friday offer charged, then refunded and gone ... my account stayed on Free" | [Trustpilot](https://www.trustpilot.com/review/dreamina.capcut.com) |
| 2026-11-27 | Dreamina | "cant find my account tab anywhere ! cant cancel subscription!!!!!" (two reviews that day) | [Trustpilot](https://www.trustpilot.com/review/dreamina.capcut.com) |
| 2026-11-18 | Dreamina | "1 is not enough" free videos a day | [App Store](https://apps.apple.com/us/app/dreamina-ai-image-video-maker/id6749606485) |
| 2026-11-27 | Turbogen (vendor post) | "A clip that rendered fine but has the wrong motion is a successful job on every provider." | [DEV Community](https://dev.to/turbogen_app/how-much-does-ai-video-cost-per-second-in-2026-seedance-25-vs-kling-40-vs-grok-imagine-15-vs-3o7e) |

Just before the window, the fix was asked for in plain words: "I would suggest doing stills first to make sure everything is good before creating" (Runway App Store review, 2026-10-25) and "Allow a video preview. Just a few frames to see if it works" (Adobe Firefly community, March 2026, where Adobe replied that "every generation (even a preview) requires credits").

**The two strongest pieces:** the Google Flow review (10 generations, 294 credits, one usable clip, refund refused, 2026-11-26) and the Dreamina Trustpilot run (17 one-star reviews between 2026-11-12 and 11-27, nearly all about money and blocks rather than quality).

### Numbers

- Dreamina's $15 Basic plan buys about **42 seconds of 720p video** a month (Zemith's estimate from 1,575 credits at about 37 credits a second, checked November 2026). The free tier is about **one 5-second clip a day** (120 credits; Dreamina help page and AI Media Studio).
- Our own tests through OpenRouter on 2026-11-28: a still preview costs **$0.009** and took **6.9 s** (FLUX.3 Klein, measured; a poster with text on Seedream 5.0 Flash cost $0.018 and took 16.7 s); a 3-second image-to-video clip from that still costs **$0.07** and took **27 s** (Grok Imagine Video 1.5 Lite, measured); a 4-second Seedance 2.0 Mini clip cost **$0.142** and took **94 s**. So four previews cost less than a fifth of one short clip.

### What we infer (not stated by any source)

- *Inferred:* when one usable clip takes several renders, most of what people pay for is discarded. Showing four cheap stills first moves the trial and error to the cheap step.
- *Inferred:* rendering the final video from the still the user picked (as its first frame) keeps the video close to what they approved. Our image-to-video test kept the poster's layout and text intact.
- *Inferred:* most anger in these reviews comes from surprise (cost, renewal, block) rather than from the price itself. A visible price, a visible ledger and in-app refunds remove the surprise.

## 3. Why Dreamina can't or won't fix it quickly

- **Business model.** Dreamina sells abstract credits across web and mobile. Every reroll is revenue. Free previews and in-app refunds lower credit spend per user, so the change has to win a pricing argument inside ByteDance, not just a design review (*inferred*). Adobe stated the incumbent view outright: "every generation (even a preview) requires credits."
- **Company focus.** The US app is a social video app: the feed and Cast lead, and the create panel is one of three tabs. Every release note since 2026-10-30 is the same Cast and Props text. Their roadmap is the social loop, not the cost of a miss.
- **Compliance at platform scale.** ByteDance blocks realistic faces and some regions outright (its own X post; App Store 2026-09-25) and restricts accounts for "unusual activity" without saying why. At their scale, explaining each block helps abusers, so the silent block is a deliberate trade-off (*inferred*). A small app can afford to check before charging and say why.
- **Tech is not the barrier.** CapCut already has Upscale and model tiers. This is a pricing and product choice, which is exactly why it is slow for an incumbent and quick for us.

## 4. Who it's for first

**Casual short-video creators in the US** who make AI clips and posts for TikTok, Reels, Shorts and group chats: pet clips, memes, birthday and event posters, "what if" scenes. They have tried Dreamina, CapCut's AI Lab, Pika or template apps, or lost Sora when it closed. They have a few dollars to spend and hate losing it to a bad roll (*inferred* from the reviews above).

- **Where they gather:** TikTok (AI video and Seedance or Dreamina hashtags), YouTube "best AI video app" comparisons, r/aivideo and Sora's orphaned communities, App Store search (*inferred*; we could not read Reddit from here).
- **What they search:** "AI video generator", "image to video", "AI video app no watermark", "Dreamina alternative", "Sora alternative", "AI poster maker" (*inferred* search terms; validate with the user's app-intelligence tool before setting App Store keywords).
- **Second audience:** small sellers and organisers who need a poster plus a short promo clip a week (Dreamina's "Poster Perfect" use case).

## 5. How it shows up in the first session

The difference must land before any paywall and within 2 minutes:

| Time | What the user sees |
|---|---|
| 0:00 | Welcome: four stills appear, the user's finger picks one, it starts moving. "Pick the shot. Then make it move." **Start** |
| 0:15 | One question: "What do you want to make first?" (A clip from an idea · Animate a photo · A poster · Just exploring) |
| 0:25 | The composer opens with an editable example prompt. The button reads **Show 4 previews · Free** |
| 0:45 | Four 9:16 stills arrive one by one (target under 20 s). A line under them: "Previews are free. 4 of 8 left today." |
| 1:00 | The user taps one, can re-roll just that one, then taps **Make it move · 4 s · Free today** |
| 1:05 | Render starts. "You can close the app. We'll send you the clip." with the notification prompt |
| 1:40 | The clip arrives (target under 60 s at 720p). **Save** or **Share**. Under it: "Not what you asked for? Get your seconds back." |

The paywall appears only after the first kept clip or when the free seconds run out, and it prices plans in seconds of video, not credits.

## 6. What we copy and what we skip

**Copy as table stakes:** text-to-image, posters with real text, text-to-video, image-to-video ("Animate a photo"), reference images, aspect ratios, quality tiers, a prompt helper, a synced library across devices, clean paid exports, background rendering with notifications, an inspiration gallery with "Use this prompt", templates, brush edits, upscale.

**Skip deliberately:**

- **A public community feed with comments and messages.** It drives harassment ("Dreamina needs a BLOCK button") and moderation work. We ship a curated gallery instead.
- **Cast-style real-face avatars at launch.** Seedance rejects realistic faces for compliance, consent is hard to prove, and minors' photos are a hard line (PixVerse reviewers uploading their children). Saved characters come later (P2) with consent rules.
- **A web app at launch.** One account and one library from day one, so a web client can be added without the split Dreamina has.
- **Clips over 10 s, multi-shot stories, lip sync, talking avatars, music videos.** P2 or never.
- **Weekly plans.** They fit template apps; they clash with a trust-first promise.

## 7. The number that proves it

**Keep rate: the share of rendered video clips that the user saves, shares or downloads within 24 hours. Target: 60% or more for paying users by day 30 after launch.**

Baseline *inferred* from the Google Flow review (1 kept out of 10) and our assumption that Dreamina-style apps keep under 25%; measure our own baseline with a 10% holdout that skips previews (RevenueCat Experiments or a remote-config flag).

Guardrails: miss refunds under 10% of rendered seconds; gross margin per paying user above 35% after Apple's cut.

## 8. Risks, and what would change our mind

| Risk | Mitigation |
|---|---|
| Free previews and free seconds cost real money (about $0.07 for 8 previews plus $0.12 for 4 seconds per fully active free user per day) | Caps in remote config per day and per device; Apple DeviceCheck to stop multi-account farming; drop free seconds to weekly if free cost passes 25% of revenue |
| Refund abuse ("miss" everything, keep the file) | A miss is only allowed before the clip is saved, shared or downloaded at full quality; monthly caps per plan; the refunded clip stays as a watermarked low-res reference |
| The video drifts from the chosen still | Always render as image-to-video with the chosen still as `first_frame`; fall back to a model that supports first frames |
| Provider moderation blocks after we charged | Preflight check before charging; automatic refund when a provider declines; route real-face inputs away from Seedance |
| Latency (27 to 94 s measured) | Background renders, push on completion via OpenRouter's `callback_url`, a 10-minute timeout that refunds |
| Dreamina copies it | Ship fast and own the trust story in reviews; our pricing in seconds and the public ledger are hard for them to match without repricing web and mobile together |

**What would change our mind:** the holdout keeps clips as often as the preview group (previews do not matter); fewer than half of video renders start from a preview (people skip the step); miss refunds pass 20% of rendered seconds (quality, not waste, is the problem); or Dreamina ships free previews and in-app refunds before our launch.

## 9. Alternatives considered

1. **"You and your friends in AI videos"** (Sora's cameo gap, Dreamina's Cast). Lost: Dreamina just shipped it with its own model; the models we can call through OpenRouter restrict realistic faces (Seedance) and real-person consent and minors make it legally heavy for a first release. Kept as P2 (CAST-01) with consent rules.
2. **Poster and flyer maker with editable text** for small businesses. Lost: no complaint signal in the 30-day window, and Canva and Adobe Express own the category. Kept as table stakes (posters) and P1 (EDT-02 editable text layer).
3. **Every model in one app** (Runway, Krea, Higgsfield's pitch). Lost: crowded, and a casual user does not feel model choice in the first two minutes. We still route between many models behind three quality tiers.
