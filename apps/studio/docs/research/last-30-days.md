# Last 30 days: what people say about Dreamina and AI video apps

Window: **2026-10-29 to 2026-11-28**. Researched 2026-11-28.

**Method.** The `/last30days` skill's engine is not installed in this container, so this was done by hand with the sources the brief lists:

- App Store review pages (embedded JSON, about 10 to 18 newest reviews per app) for Dreamina and 8 competitors
- Trustpilot through WebFetch (the page blocks curl)
- Hacker News Algolia API with `created_at_i > 1793232000`
- WebSearch in extended mode. Reddit returns 403 here and the search tool cannot reach reddit.com; searches for Reddit threads about Dreamina returned only review and vendor sites, so **no Reddit thread is cited**
- OpenRouter's public model lists and our own test calls (dated, below)

Quotes are copied from the source. Where a source is a vendor blog or an aggregator, it says so. Items just outside the window are marked "background".

## 1. Dreamina in the window

| Date | Source | What it says |
|---|---|---|
| 2026-10-30 | Dreamina 2.1.3 on the App Store | Release notes: "Meet Cast: Powered by Dreamina Seedance 2.0, Cast lets you create your AI self and co-star with friends." and "Explore Props" |
| 2026-10-30 | [Trustpilot](https://www.trustpilot.com/review/dreamina.capcut.com), 1 star | "Undue payments. No answers to our mails. Watch out": "we have found more than €800 in payments under the name Dreamina on our company's card" |
| 2026-11-04 | [App Store](https://apps.apple.com/us/app/dreamina-ai-image-video-maker/id6749606485), 5 stars | "maybe removing the character limit so we can do longer a way better prompts" and "add a character feature like Sora" |
| 2026-11-12 to 11-27 | [Trustpilot](https://www.trustpilot.com/review/dreamina.capcut.com) | 17 one-star reviews on the first page in this span. TrustScore 1.3 from 90 reviews |
| 2026-11-13 | App Store | Version 2.1.4 ships (same Cast and Props notes). This is the "Released Nov 13" date in the user's chart |
| 2026-11-14 | Trustpilot, 1 star | "I was charged another $15 for the second month without receiving any advance notification about the renewal." |
| 2026-11-17 | Trustpilot, 1 star | "I paid $95 for Dreamina, and the service was a huge disappointment." Refund refused after almost a month of contact (review body dated Oct 16) |
| 2026-11-18 | App Store, 5 stars | "I think 10 or at least 5 videos a day would be good, 1 is not enough" |
| 2026-11-23 | Trustpilot, 1 star | "UNLIMITED SEEDANCE 2.5 FOR A WEEK? TOTALLY SCAM!! NEED TO WAIT 24 HOURS +++ FOR A GENERATION" |
| 2026-11-24 | Trustpilot, 1 star | "$0.36 Black Friday offer charged, then refunded and gone": "the plan was never activated and my account stayed on Free." |
| 2026-11-24 | Trustpilot, 1 star | "AVOID THIS FINANCIAL TRAP": "Deceptive marketing and a predatory system designed to drain your wallet." |
| 2026-11-24 | App Store | Version 2.2.0 ships (same notes) |
| 2026-11-25 | Trustpilot, 1 star | "Paid for Dreamina Advanced, but video generation keeps getting blocked!": "After approximately TWO video generations, my account repeatedly gets restricted with the following error: 'Couldn't generate due to unusual activity in your account. Try again later.'" |
| 2026-11-27 | Trustpilot, 1 star (two reviews) | "cant find my account tab anywhere ! cant cancel subscription!!!!!" and "i cant find way to cancel this subscription" |
| Nov 2026 | [WaveSpeed](https://wavespeed.ai/blog/cost-and-billing/dreamina-pricing-2026/), [Zemith](https://www.zemith.com/en/learn/dreamina-pricing) (third-party, checked November 2026) | Basic $15 = 1,575 credits; Seedance 2.5 is about 37 credits a second, so Basic is about 42 seconds of 720p video |
| current | [Dreamina help](https://dreamina.capcut.com/ai-video/free-ai-video-credits-limits-exports) | US free accounts get 120 credits a day, no rollover. [AI Media Studio](https://www.ai-media-studio.com/dreamina-pricing) says that is about one 5-second Seedance 2.0 clip at 720p |

Background (before the window, same app): reference uploads "unavailable in your region" (App Store 2026-09-25), "suspicious activity can't create at this time" with no reply from support (2026-09-02), paid plan not applied (2026-09-12), mobile and web libraries not shared and watermark on mobile downloads despite the top web plan (2026-10-15), "Dreamina needs a BLOCK button" (2026-10-18). Dreamina's own X post (March 2026) says uploads with realistic human faces are blocked for "platform compliance requirements" ([link](https://x.com/dreamina_ai/status/2036339383910146112)).

**Themes, in the users' words.** Money first: renewals, promos that do not apply, no way to cancel, refunds refused. Then blocks: "unusual activity", region and face rules, all after payment. Then limits: one free video a day, prompt length. Nobody in the window complains about image or video quality.

## 2. Competitors in the window

| Date | App | Source | What it says |
|---|---|---|---|
| 2026-10-29 | Runway | [App Store](https://apps.apple.com/us/app/runway-ai-image-video/id1665024375), 2 stars | "it would generate without telling me how much it costs before so I used up credits without deciding for myself even when I asked it to stop. The first video (900 credits- 30 second video) needed editing and the edit cost me another 900 credits" ... "I don't believe it should generate without giving the cost first" |
| 2026-10-30 | Google Flow | [App Store](https://apps.apple.com/us/app/google-flow/id6751294549), 3 stars | Editing your own photo gives "alll same face same features" and "it deosn have FIDELITY" |
| 2026-11-04 | AI Video (HUBX) | [App Store](https://apps.apple.com/us/app/ai-video-ai-video-generator/id6478868302), 3 stars | Templates for pets and kids disappeared after renewing; "When I did do my own prompt, there is no sound" |
| 2026-11-06 | Kling AI | [App Store](https://apps.apple.com/us/app/kling-ai-ai-image-video-maker/id6738049229), 1 star | The video "turned out terrible" and the edit "still turned out awful and unusable ... HOWEVER they took all my credits for both the original request and the edit." Refund refused: "it was my fault their system could not the video right" |
| 2026-11-06 | PixVerse Lite | [App Store](https://apps.apple.com/us/app/pixverse-lite/id6767802142), 5 stars | "every time I even add an image of my wife in a wedding dress or a bathing suit, which you helped create now these images are not compliant" |
| 2026-11-07 | Runway | App Store, 2 stars | "every single time it gets something wrong you pay every regeneration you pay every conversation you pay" ... "40 coins per message and you don't even tell anybody" |
| 2026-11-08 | Runway | App Store, 1 star | "I didn't realize one short video would cost ALL of my credits in my Pro subscription" and a revision "would cost several hundred more credits" |
| 2026-11-12 | AI Video (HUBX) | App Store, 2 stars | "Great quality, but you have to pay for everything" |
| 2026-11-18 | Google Flow | App Store, 3 stars | Opens as an iPhone-sized window on iPad |
| 2026-11-19 | PixVerse Lite | App Store, 1 star | Photos of the reviewer's own children rejected with "The uploaded image is not compliant." Also: "the AI completely ignores them and generates whatever it wants ... You still charge me credits for these awful results! Why should I pay for the AI's mista[kes]" |
| 2026-11-21 | PixVerse Lite | App Store, 2 stars | The same cartoon character accepted once and rejected in a new pose: "randomly accepts some images and rejects others without clearly explaining why" |
| 2026-11-26 | Google Flow | App Store, 1 star | "294 credits for one usable 30-second clip": "It took 10 generations and 294 credits to get ONE usable result." Flow's agent "rewrote my prompts without showing me what it sent." Support: "working as intended", credits are non-refundable |
| 2026-11-27 | Turbogen (vendor) | [DEV Community](https://dev.to/turbogen_app/how-much-does-ai-video-cost-per-second-in-2026-seedance-25-vs-kling-40-vs-grok-imagine-15-vs-3o7e) | Per-second prices at 720p: Seedance 2.5 $0.108 to $0.118, Kling 4.0 $0.106, Grok Imagine 1.5 $0.014, Veo 3.1 Lite $0.016. "A clip that rendered fine but has the wrong motion is a successful job on every provider." "A cheap second that you throw away is the most expensive kind." Written by a company that sells video generation |

Background, just before the window: Runway App Store review 2026-10-25: "I would suggest doing stills first to make sure everything is good before creating." Adobe Firefly community, March 2026: "Allow a video preview. Just a few frames to see if it works. I'm wasting a lot of credits on things that don't work!!!!", and Adobe's reply "every generation (even a preview) requires credits because AI processing itself has a cost" ([thread](https://community.adobe.com/feature-requests-405/allow-a-video-preview-just-a-few-frames-to-see-if-it-works-i-m-wasting-a-lot-of-credits-on-things-that-don-t-work-1552023)). invideo's FAQ (updated August 2026) recommends iterating on "cheap image credits" and spending video credits only on the locked frame ([link](https://invideo.io/faq/how-do-you-avoid-wasting-credits-on-failed-ai-video/); vendor).

## 3. Market moves in the window

| Date | What happened | Source |
|---|---|---|
| 2026-11-04 | OpenAI Images 2.6 (API models GPT-Image-2.6 Flare and Sunburst; GIFs, reference images, SVG). An HN commenter: "Still has the gross artifacts (visible watermarking) that the other GPT-Image-2.* has." | [OpenAI](https://openai.com/da-DK/index/introducing-images-2-6/), [HN 50373267](https://news.ycombinator.com/item?id=50373267) |
| 2026-11-04 | Kling 4.0 Flash available | [search summary](https://finance.yahoo.com/technology/ai/articles/kling-ai-launches-kling-image-163300875.html) |
| 2026-11-05 | Google Gemini Omni 1.2 Flash: native video up to 15 s, multi-turn editing, third parties report about 30% lower 720p price (about $0.07 a second) | [Google blog](https://blog.google/innovation-and-ai/technology/developers-tools/introducing-gemini-omni-1-2-flash/) |
| 2026-11-11 | HN on Sora: "OpenAI was more than fine killing Sora with no replacement." (Sora's app closed 2026-04-26 and its API 2026-09-24, per [Wikipedia](https://en.wikipedia.org/wiki/Sora_(text-to-video_model)) and [The Hill](https://thehill.com/policy/technology/5799879-openai-sora-video-app-shutdown/)) | [HN 50458615](https://news.ycombinator.com/item?id=50458615) |
| 2026-11-13 | Show HN video generator: "I used the cheapest model (Minimax H3) and didn't regenerate any shots that had issues." The builder pitches "a cheaper but better HiggsField" | [HN 50479313](https://news.ycombinator.com/item?id=50479313), [HN 50478107](https://news.ycombinator.com/item?id=50478107) |
| 2026-11-17 | Kling Image 4.0 (8K, long text rendering, sets of up to 10 related images) | [GlobeNewswire](https://www.globenewswire.com/news-release/2026/11/23/3408138/0/en/kling-ai-launches-kling-image-4-0-with-photographic-realism-and-native-8k-generation.html) |
| 2026-11-17 | `bytedance/seedance-2.5-flash` appears in OpenRouter's video model list (the cheaper tier of the model Dreamina sells) | `https://openrouter.ai/api/v1/videos/models`, `created` field |
| 2026-11-24 | Show HN, 21 points: keeping faces consistent across 24 AI comic pages. "It's hard enough to have ONE character be consistent in a series of images ... a Herculean struggle!" | [HN 50631791](https://news.ycombinator.com/item?id=50631791) |
| Nov 2026 | Meta Vibes | No Vibes news found in the window. The newest coverage is the November 2025 Europe rollout |

## 4. What we can build on (checked 2026-11-28)

**OpenRouter** (reachable through the proxy; the key worked):

- `GET /api/v1/videos/models` lists **30 video models**, among them `bytedance/seedance-2.0`, `-2.0-fast`, `-2.0-mini`, `-2.5`, `-2.5-flash`, `google/veo-3.1`, `-3.1-fast`, `-3.1-lite`, `google/gemini-omni-1.2-flash`, `x-ai/grok-imagine-video-1.5`, `-1.5-lite`, `minimax/hailuo-3`, `-3-max`, `alibaba/wan-3.0`, `runway/gen-4.5`, `runway/aleph-2` (editing), `black-forest-labs/flux-3-video`, and HeyGen avatar models. Jobs are async: `POST /api/v1/videos`, poll `polling_url`, download `/api/v1/videos/{id}/content`. Optional `callback_url` webhook. `frame_images` (first or last frame) and `input_references` are supported per model.
- `GET /api/v1/images/models` lists **68 image models**, among them `bytedance-seed/seedream-5-5`, `seedream-5-0-flash`, `seedream-5-0-lite`, `openai/gpt-image-2.6-flare`, `-2.6-sunburst`, `openai/gpt-image-2`, `-1-mini`, `google/gemini-nano-banana-2.1`, `black-forest-labs/flux-3-image`, `-klein`, `recraft/recraft-v4.1-flash-v2`, `qwen/qwen-image-2.1-turbo`, `microsoft/mai-image-2.7-flash`. `POST /api/v1/images` is synchronous and returns a URL or base64.
- Prices from the endpoints listing (per image): Seedream 5.5 $0.02 ($0.035 high-res), Seedream 5.0 Flash $0.018, FLUX.3 Klein $0.008 to $0.014, Recraft V4.1 Flash v2 $0.007, Qwen Image 2.1 Turbo $0.0184. Video per second: Grok Imagine 1.5 Lite $0.02 (480p) / $0.03 (720p), Veo 3.1 Lite $0.03 to $0.08, Veo 3.1 Fast $0.08 to $0.12, Gemini Omni 1.2 Flash $0.023 (360p) / $0.0695 (720p), Seedance by video tokens (2.0 Mini $0.0000035 per token, about $0.035 a second at 480p).

**OpenAI direct.** `GET https://api.openai.com/v1/models` returned 401 from this container: the proxy sent an OpenRouter key to OpenAI ("Incorrect API key provided: sk-or-v1..."), which the coordinator confirmed. So everything is specced on OpenRouter. OpenAI's image models are available through OpenRouter (`openai/gpt-image-2.6-flare` and others). **OpenAI has no video model to call**: Sora's API was reported shut down on 2026-09-24, and no Sora model is in OpenRouter's list.

**Our test calls** (total spend $0.27):

| Test | Model | Output | Wall time | Cost |
|---|---|---|---|---|
| Poster still with headline text | `bytedance-seed/seedream-5-0-flash` | 1536x2048 JPEG; "NIGHT MARKET" and "Fri 7pm - Elm St" spelled correctly | 16.7 s | $0.018 |
| Text-to-video, 4 s, 480p, 9:16, no audio | `bytedance/seedance-2.0-mini` | 496x864, 24 fps H.264; no visible watermark in the frame checked | 94 s | $0.142 |
| Image-to-video from that poster (base64 data URL as `first_frame`), 3 s, 480p, 3:4 | `x-ai/grok-imagine-video-1.5-lite` | 480x640 with AAC audio; poster text kept intact | 27 s | $0.07 |
| Idea to four keyframe prompts (strict JSON schema) | `openai/gpt-6-luna` | 4 frames with image and motion prompts | 5.1 s | $0.0002 |
| Preview still, 9:16 at 1K (`/api/v1/images`) | `black-forest-labs/flux-3-image-klein` | 768x1360 JPEG via a signed URL | 6.9 s | $0.009 |
| Preview still through chat completions (`modalities: ["image","text"]`) | `google/gemini-3.1-flash-lite-image` | 768x1376 JPEG as a base64 data URL in `message.images` | 4.5 s | $0.034 |

## 5. Signals ranked for the wedge

1. **Paying for misses** is the loudest complaint across every app in the window (Dreamina, Kling, Runway, PixVerse, Google Flow). One reviewer counted 10 generations for one usable clip.
2. **Not knowing the cost before tapping Generate** (Runway twice; Dreamina's promos and renewals).
3. **Blocks with no reason, after payment** (Dreamina "unusual activity", PixVerse "not compliant").
4. **Too little free use** (Dreamina "1 is not enough"; HUBX "pay for everything").
5. **Character consistency** (Sora's cameo is gone; Dreamina shipped Cast; HN comic builder).

Signals 1 to 3 are the same promise from the user's side: do not take my money for something I did not get. That is the wedge in [wedge.md](wedge.md).
