# AI image and video app competitors

Researched 2026-11-28 from each app's US App Store listing (iTunes Lookup API for ratings and dates, store page for in-app purchase prices and the newest reviews). Listings are developer-written. Review quotes are from the last 30 days unless marked.

Not in the table: **Higgsfield** and **Hailuo/MiniMax** have no official US iOS app in iTunes Search (only third-party apps using their names). **Sora** closed its app on 2026-04-26 and its API on 2026-09-24. **CapCut** (BYTEDANCE, 4.6 from 1.13M ratings) is Dreamina's sibling; its AI Lab tab sells the same Seedance models (see [mobbin-check.md](mobbin-check.md)). **Grok** (X Corp., 4.87 from 1.64M) generates video with Grok Imagine inside a chat app.

## The field

| App | Ratings | Pricing (USD) | Free access | Notable |
|---|---|---|---|---|
| [Dreamina](https://apps.apple.com/us/app/dreamina-ai-image-video-maker/id6749606485) (target) | **2.9 · 56** | Basic $15/mo (also $18), Standard $36/mo, Advanced $79/mo; credit packs $10, $15, $30, $45 | 120 credits a day in the US, about one 5 s 720p clip | Seedance 2.0/2.5 and Seedream; Cast (AI self, co-star with friends), Props, community feed with Remix, posters with text |
| [Kling AI](https://apps.apple.com/us/app/kling-ai-ai-image-video-maker/id6738049229) | 4.7 · 35.8K | Standard $10/mo, Pro $37/mo, Premier $92/mo; Standard week $1.19 or $1.49; credits 330/$5 to 6,600/$100 | Not stated in the listing | Up to 30 s native 1080p or 4K, Video Extension to 3 min; 8K images, batch variations; community with "Clone & Try" |
| [Runway](https://apps.apple.com/us/app/runway-ai-image-video/id1665024375) | 4.5 · 21.2K | Standard $14.99/mo or $143.99/yr, Pro $35/mo, Max $95/mo; credits 1,000/$10 to 10,000/$100 | "Free to start" | Many models in one app (Seedance 2.5, Kling 3 Pro, Gen-4.5, Nano Banana); Runway Agent builds a whole video; consistent characters; phone and desktop sync |
| [Pika](https://apps.apple.com/us/app/pika-ai-video/id6680155400) | 4.7 · 4.3K | Standard $8.99/wk or $16/mo, Pro $14.99/wk, $35/mo, $199/yr, "Fancy" $48/wk; credits 1,500/$34.99, 6,000/$139.99 | Not stated | Effects on your own photos and videos: Pikaswaps (replace anything), Pikamemes (GIFs from a selfie), Pikadditions (drop objects into a video) |
| [PixVerse Lite](https://apps.apple.com/us/app/pixverse-lite/id6767802142) (seller AIVORA PTE. LTD.) | 4.4 · 3.5K | Elite $5.99/wk or $49.99/yr; credit packs $5, $20, $50, $100 | Templates to try | PixVerse V6 plus external models; up to 14 references; Motion Control; Modify Video; music videos; talking avatars |
| [Google Flow](https://apps.apple.com/us/app/google-flow/id6751294549) | 3.7 · 179 | No in-app purchases; uses Google AI plans | With a Google AI plan | Veo and Gemini Omni models; library synced with desktop; runs several generations in the background and notifies when ready |
| [Krea](https://apps.apple.com/us/app/krea-ai-images-and-videos/id6742134132) | 4.5 · 789 | Basic $9 to $10/mo, Pro $35/mo, Max $60 to $70/mo; compute units 10K/$20 to 50K/$100 | Not stated | Chat-driven creation across many image and video models (Flux, Ideogram, Kling, Hailuo, Runway); presets |
| [Meta AI](https://apps.apple.com/us/app/meta-ai/id1558240027) (Vibes) | 4.7 · 308K | Free | Free | Image creation and editing with presets; Vibes feed of AI videos to remix (launched 2025) |
| [AI Video - AI Video Generator](https://apps.apple.com/us/app/ai-video-ai-video-generator/id6478868302) (HUBX) | 4.5 · 29.9K | Weekly $4.99 to $14.99, yearly $39.99; coins 1,000/$11.99, 1,500/$14.99 | Almost none | Template and effect app: photo-to-video effects, trends, short clips |

## Feature frequency (9 apps above)

| Tier | Features |
|---|---|
| **Table stakes** (most apps) | Text-to-image, text-to-video, image-to-video, aspect ratio choice, a model or quality choice, save to Photos, credits plus a subscription |
| **Common** (about half) | Reference images, templates or effects, a community or inspiration feed, many third-party models in one app, editing (inpaint, swap, extend) |
| **Uncommon** (2 or 3 apps) | Sync with a desktop app (Runway, Flow), background generation with notifications (Flow), consistent characters (Runway, Dreamina Cast), long clips over 15 s (Kling, Seedance 2.5) |
| **Nobody** | A cheap preview before the paid render, automatic refunds shown in the app, a reason before a request is declined, a ledger of what each generation cost |

## What reviewers complain about

These complaints tell us which flows must be rock solid:

| Complaint | App | What it means for us |
|---|---|---|
| "took all my credits for both the original request and the edit" (2026-11-06) | Kling | A miss must be cheap to find out and cheap to undo |
| "generate without telling me how much it costs before" (2026-10-29); "40 coins per message ... you don't even tell anybody" (2026-11-07) | Runway | The price goes on the button, every time, including edits and chat |
| "It took 10 generations and 294 credits to get ONE usable result"; the agent "rewrote my prompts without showing me what it sent" (2026-11-26) | Google Flow | Show the exact prompt we send; preview before the expensive step |
| "The uploaded image is not compliant" for photos of the reviewer's own kids; "rejects others without clearly explaining why" (2026-11-19, 11-21) | PixVerse | Check uploads before charging and say why in plain words |
| "Couldn't generate due to unusual activity in your account" on a paid plan (2026-11-25); "suspicious activity can't create" (2026-09-02, background) | Dreamina | Never lock a paying user out silently; explain, refund, and give a path back |
| Cannot find where to cancel (2026-11-27); renewal without notice (2026-11-14) | Dreamina | Cancel and renewal dates are one tap from the balance screen |
| "1 is not enough" free videos a day (2026-11-18) | Dreamina | The free tier must let people get one result they like, not one roll of the dice |
| Watermark on paid mobile downloads; mobile and web libraries split (2026-10-15, background) | Dreamina | Paid exports are clean; one library everywhere |
| "you have to pay for everything" (2026-11-12) | HUBX | Free previews are the free tier |
| Same face on every edit, low fidelity (2026-10-30) | Google Flow | Character fidelity is a later edge, not a launch promise |

## Pricing takeaways

- Monthly plans cluster at **$9 to $16** (Kling $10, Krea $9 to $10, Runway $14.99, Pika $16, Dreamina $15 to $18) and **$35 to $37** (Kling, Runway, Pika, Krea, Dreamina $36). Weekly plans are common in template apps ($4.99 to $14.99) and Pika.
- Everyone sells abstract units (credits, coins, compute units). Nobody prices in what people actually buy: seconds of finished video. Dreamina's $15 Basic is about 42 seconds of 720p Seedance 2.5 by third-party math, and the app does not say so.
- Credit packs run $5 to $100. Dreamina's are $10 to $45.
- Our anchor: match Dreamina's $15 entry price, give more finished seconds than it, and make previews the free part.
