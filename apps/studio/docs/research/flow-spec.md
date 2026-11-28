# Flow spec: Proofreel, our Dreamina competitor

_Every flow to build for an AI image and video maker that competes with Dreamina by showing cheap previews before any video credit is spent: what to build, in what order, how, and why._

Researched 2026-11-28. Sources: Dreamina's App Store listing, screenshots, reviews and Trustpilot; 8 competitor App Store listings; OpenRouter's live model lists and six paid test calls ($0.27); Mobbin pattern research across 37 iOS apps (35 searches).

**Mobbin collection:** [Proofreel flows (Dreamina rival)](https://mobbin.com/collections/5b176023-9c7b-4d8e-a207-0f29dfd179c0/mobile/screens?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) (private to the workspace). 78 items (66 screens, 12 flows); each item's comment names the flow IDs it supports.

Companion files: [Teardown](teardown.md) · [Mobbin check](mobbin-check.md) · [Last 30 days](last-30-days.md) · [Competitors](competitors.md) · [Wedge](wedge.md) · [Mobbin reference notes](mobbin-references/)

## Summary

- **What Dreamina is.** ByteDance's AI image and video app (CapCut team), US release 2026-08-20, built on Seedance and Seedream. In the US it is a social video app first (feed, Cast, co-star invites) with a create panel inside. Plans $15, $36 and $79 a month plus credit packs of $10 to $45. Rating 2.9 (56); Trustpilot 1.3 (90). The user's chart: about 100K downloads and $100K revenue last month.
- **The job.** "Help me make a short clip or a poster I actually want to post, without wasting money finding it."
- **Table stakes.** Text-to-image, posters with text, text-to-video, image-to-video, references, aspect ratios, quality tiers, save and share. **Where reviews hurt** (all apps, last 30 days): paying for misses, cost not shown before generating, blocks with no reason after payment, cancellation hidden, one free video a day, watermarks on paid mobile exports, split libraries.
- **How to win.** [The wedge](wedge.md): **no wasted video credits.** Four free still previews come before any video second is spent; the price is on the button; failures refund themselves and a miss refunds in one tap; every charge is in a ledger; plans are priced in seconds of video.
- **45 flows in 12 areas:** 31 to launch (P0), 10 to reach parity with Dreamina (P1), 4 to pull ahead (P2).
- **About the references.** Dreamina is not on Mobbin. CapCut (same company, same Seedance models) and Sora are, and they anchor the create, price and cameo patterns. The rest comes from AI creation apps (Grok, Google Photos, Character AI, ElevenLabs, Canva, Riveo, TikTok) and from billing and account patterns in non-AI apps (Manus, Perplexity, Ahead, Babbel), marked "structure only" where the domain differs.

## Build brief

### Name, ids, stack

| | |
|---|---|
| Working name | **Proofreel** (not on the US App Store as of 2026-11-28). Tagline: "Pick the shot. Then make it move." |
| Slug / bundle id | `studio` / `com.holyapps.studio` |
| Mobile | Expo (React Native, TypeScript), expo-router tabs, `expo-image`, `expo-video`, `expo-image-picker`, `expo-media-library`, `expo-sharing`, `expo-notifications`, `expo-haptics`, `expo-secure-store`, `expo-sqlite`, `expo-file-system`, `react-native-purchases` (RevenueCat), `@shopify/react-native-skia` for the brush mask |
| Server | Node 22 + TypeScript, Hono + zod (the same stack as `/server` in this repo), Postgres for users, ledger and jobs, an S3-compatible bucket for media (a Railway bucket works), a worker process for render jobs |
| Providers | **OpenRouter only.** Direct OpenAI calls fail here (the proxy injects an OpenRouter key for `api.openai.com`, so it returns `invalid_api_key`), and OpenAI has no video model to call (Sora's API was shut down on 2026-09-24). OpenAI image models are used through OpenRouter. See "Two OpenRouter routes" below |
| Contract | One shared file `src/api/contract.ts` copied to the server, as the HolyNote apps do |

### Two OpenRouter routes for media (both verified with this key on 2026-11-28)

| Route | Models | How results come back | Used for |
|---|---|---|---|
| **Dedicated media endpoints**: `POST /api/v1/images` (sync) and `POST /api/v1/videos` (async job) | 68 image models in `GET /api/v1/images/models` (Seedream, FLUX.3, GPT Image 2.6, Nano Banana, Recraft, Qwen) and 30 video models in `GET /api/v1/videos/models` (Seedance, Veo 3.1, Gemini Omni, Grok Imagine, Hailuo, Wan, Runway). These are not all in the general `/api/v1/models` list | Images: `data[].url` (signed, redirects, expires within 24 h) or `b64_json`, plus `usage.cost`. Videos: a job `id` and `polling_url`, then `GET /api/v1/videos/{id}/content` | **Default for everything** (previews, posters, clips) |
| **Chat completions with `modalities: ["image","text"]`** | The image-output models in `/api/v1/models`: `google/gemini-3.1-flash-lite-image`, `google/gemini-3.1-flash-image`, `google/gemini-nano-banana-2.1`, `google/gemini-3-pro-image`, `openai/gpt-5-image-mini`, `openai/gpt-5-image`, `openai/gpt-5.4-image-2` | `choices[0].message.images[0].image_url.url` is a base64 data URL (measured: JPEG 768x1376 for 9:16 via `image_config.aspect_ratio`) | **Fallback** for previews and edits if `/api/v1/images` fails |

The two video models in `/api/v1/models` (`google/gemini-omni-1.2-flash`, `-1.1-flash`) list `/api/v1/videos` among their endpoints, so video always goes through the async `/api/v1/videos` job route, never chat completions.

### Cost per generation, and the development budget

The OpenRouter key has about **$97 left for all four apps**. Build and test against a mock provider; spend real money only on a few end-to-end checks.

| Generation | Model | Our cost | User pays |
|---|---|---|---|
| Frame plan for one idea | `openai/gpt-6-luna` | $0.0002 (measured) | Free |
| Preflight check | `openai/gpt-6-luna` | about $0.0005 | Free |
| Set of 4 previews | `black-forest-labs/flux-3-image-klein` 1K | $0.036 (measured $0.009 each, 6.9 s) | 4 previews |
| Poster or poster preview | `bytedance-seed/seedream-5-0-flash` | $0.018 each (measured, 16.7 s) | 1 preview each |
| HD still | `bytedance-seed/seedream-5-5` | $0.02 to $0.035 | 3 previews |
| Brush edit | `openai/gpt-image-2.6-flare` | about $0.02 to $0.05 | 2 previews |
| Draft clip, 4 s 480p | `x-ai/grok-imagine-video-1.5-lite` | $0.08 (measured $0.07 for 3 s, 27 s) | 2 seconds |
| Standard clip, 6 s 720p | `x-ai/grok-imagine-video-1.5-lite` / `google/veo-3.1-lite` | $0.18 / $0.30 | 6 seconds |
| Best clip, 6 s 720p | `google/veo-3.1-fast` / `bytedance/seedance-2.0` | $0.60 / about $0.90 | 18 seconds |

Rules for the build agent:

- `GEN_PROVIDER=mock` is the default in development and tests: it returns bundled sample stills and clips after a fake delay (start from the five real outputs of our test calls in [samples/](samples/): two previews, a poster and two clips), with realistic `progress` values, failures and refunds, so every flow can be built and tested at $0.
- `GEN_PROVIDER=openrouter` only with a server-side spend cap (`OPENROUTER_DAILY_USD_CAP`, default $2) that refuses new jobs once reached, and logs `usage.cost` per call.
- Real end-to-end budget for the whole build: about **$2**: one preview set ($0.04), one poster ($0.02), three Draft clips ($0.24), two Standard clips ($0.36 to $0.60), one Best clip (up to $0.90).

### Tabs and app map

Four tabs. Create is the home tab because the product is the tool, not a feed.

| Tab | What lives there | Flows |
|---|---|---|
| **Create** | Composer with Video · Image · Poster modes, "Animate a photo" card, idea starters, the free-today pill and the seconds pill (opens Seconds), running-render pill | CRE-01 to CRE-06, PRV-01 to PRV-04, GEN-01 |
| **Ideas** | Curated example grid with "Use this prompt", templates | INS-01, INS-02 |
| **Library** | Everything you made, grouped by idea: previews, clips, posters, refunded items; filters, search, select | LIB-01 to LIB-04, RES-01 to RES-05, EDT-01 to EDT-03 |
| **Me** | Seconds and ledger, plan, invite (P2), characters (P2), settings, data, help | PAY-01 to PAY-04, ACC-01, ACC-02, GRO-01, CAST-01 |

Modal screens: Onboarding (ACT-01 to ACT-03), Paywall (ACT-04), Sign in (ACT-05), Preview grid (PRV-01, PRV-02), Render (GEN-01), Result (RES-01), Miss sheet (RES-03), Top-up sheet (PAY-02), Preflight sheet (PRV-04, SAFE-02), Photo rules (SAFE-01), Editors (EDT-01, EDT-02).

### API the app needs

All routes are under `/v1`, JSON, bearer token from `/v1/auth/*`. Money values are integers: `seconds` (whole seconds of Standard video) and `previews` (count).

```ts
// Auth
POST /v1/auth/anonymous   { deviceId: string, deviceCheckToken?: string }
  -> { userId: string, token: string }
POST /v1/auth/apple       { identityToken: string, anonymousToken?: string }   // merges the anonymous account
POST /v1/auth/google      { idToken: string, anonymousToken?: string }
POST /v1/auth/email/start { email: string } -> { sent: true }
POST /v1/auth/email/verify{ email: string, code: string, anonymousToken?: string }
  -> { userId, token }

GET  /v1/me -> {
  userId, plan: 'free'|'plus'|'pro', renewsAt?: string, store?: 'app_store',
  balance: { seconds: number, freeSecondsToday: number, planSeconds: number, purchasedSeconds: number,
             previewsToday: number, planPreviews: number, missRefundsLeft: number, resetsAt: string },
  limits: { maxDurationS: number, tiers: ('draft'|'standard'|'best')[], watermark: boolean },
  consents: { photoRules?: string }   // accepted-at timestamp
}

// Uploads (reference photos, photos to animate)
POST /v1/uploads { contentType: 'image/jpeg'|'image/png'|'image/heic', bytes: number }
  -> { assetId: string, putUrl: string }            // presigned PUT, 15 min
POST /v1/uploads/:assetId/complete -> { assetId, w, h }

// Cost and checks (CRE-06, PRV-04)
POST /v1/quote {
  kind: 'previews'|'render'|'image'|'edit',
  tier?: 'draft'|'standard'|'best', durationS?: 4|6|8|10, aspect: '9:16'|'1:1'|'4:5'|'16:9'|'3:4',
  audio?: boolean, count?: number
} -> { quoteId: string, seconds: number, previews: number, enough: boolean, shortBy?: number, expiresAt: string }

POST /v1/preflight {
  quoteId: string, prompt: string, referenceAssetIds: string[], sourceAssetId?: string, mode: 'video'|'image'|'poster'|'animate'
} -> {
  decision: 'allow'|'reroute'|'decline',
  reasons: { code: string, message: string }[],        // plain-language, shown to the user
  suggestions: { label: string, prompt?: string }[],   // e.g. "Use a cartoon version"
  model: { tier: string, id: string, note?: string },  // e.g. note "Real faces go to Veo Lite. Same price."
  promptSent: string                                   // the exact text we will send
}

// Previews (PRV-01, PRV-02): synchronous, streams each tile as it lands
POST /v1/previews { prompt: string, mode: 'video'|'image'|'poster', aspect: string,
                    styleChips?: string[], referenceAssetIds?: string[], ideaId?: string }
  -> text/event-stream of { type:'plan', ideaId, framePrompts: string[] }
                      then { type:'tile', index: 0..3, previewId, url, w, h }
                      then { type:'done', previewsLeftToday: number }
POST /v1/previews/:previewId/reroll { prompt?: string } -> { previewId, url, w, h, previewsLeftToday }

// Renders (GEN-01 to GEN-03, RES-01 to RES-05)
POST /v1/renders {
  quoteId: string, ideaId?: string, previewId?: string, sourceAssetId?: string,
  prompt: string, motionPrompt?: string, tier: 'draft'|'standard'|'best',
  durationS: number, aspect: string, audio: boolean, parentRenderId?: string   // retakes and extends
} -> { renderId: string, status: 'queued', chargedSeconds: number, balance: Me['balance'] }
GET  /v1/renders/:id -> {
  id, status: 'queued'|'generating'|'finalizing'|'ready'|'failed'|'refunded',
  progress?: number, etaS?: number, stage?: string,
  videoUrl?: string, posterUrl?: string, w?: number, h?: number, durationS?: number,
  chargedSeconds: number, refund?: { seconds: number, reason: string, at: string },
  error?: { code: string, message: string }
}
POST /v1/renders/:id/keep   { action: 'save'|'share'|'download' } -> { ok: true }   // locks the miss refund
POST /v1/renders/:id/miss   { reason: 'ignored_prompt'|'weird_motion'|'not_like_preview'|'bad_quality'|'other', note?: string }
  -> { refundedSeconds: number, balance, missRefundsLeft: number }
POST /v1/renders/:id/retry  -> same as POST /v1/renders (free once after a failure)

// Images, posters and edits
POST /v1/images { previewId?: string, prompt: string, aspect: string, mode: 'image'|'poster', hd: boolean, referenceAssetIds?: string[] }
  -> { assetId, url, w, h, chargedPreviews: number }
POST /v1/edits  { assetId: string, op: 'replace'|'remove', maskPngBase64: string, prompt?: string }
  -> { assetId, url, chargedPreviews: number }
POST /v1/prompt/help { prompt: string, mode: string } -> { options: string[] }   // 3 rewrites

// Library
GET    /v1/library?cursor&filter=all|video|image|poster|favorite&q= -> { items: LibraryItem[], nextCursor?: string }
GET    /v1/library/:id -> LibraryItem & { prompt, promptSent, tier, model, aspect, cost, refund?, previewId? }
PATCH  /v1/library/:id { favorite?: boolean }
DELETE /v1/library/:id

// Seconds and plans
GET  /v1/ledger?cursor -> { entries: { id, at, kind: 'free_grant'|'plan_grant'|'purchase'|'charge'|'refund'|'expire'|'referral',
                                       seconds: number, previews: number, bucket: 'free'|'plan'|'purchased', label: string, refId?: string }[], nextCursor? }
POST /v1/webhooks/revenuecat      // grants plan seconds on purchase and renewal, credits consumables, ends plans
POST /v1/webhooks/openrouter      // video job callback (signature verified)

// Ideas
GET /v1/inspiration?cursor&tag -> { items: { id, mediaUrl, posterUrl, prompt, mode, aspect, tags }[] }
GET /v1/templates -> { items: { id, title, demoUrl, needs: { photos: number }, durationS, tier, seconds } [] }

// Safety, account, growth
POST /v1/consents { kind: 'photo_rules', version: string } -> { acceptedAt }
POST /v1/reports  { assetId: string, reason: string, note?: string }
POST /v1/devices  { expoPushToken: string }
GET  /v1/account/export -> { url }      // zip of creations and ledger, emailed link
POST /v1/account/delete -> { scheduledFor }
GET  /v1/referral -> { code, link, earnedSeconds }     // P2
```

### Models and providers

All through OpenRouter. Prices are from OpenRouter's model and endpoint listings on 2026-11-28; "measured" means we called it from this container that day. Keep the map in server config so models can change without an app release, and run a 20-prompt bake-off of the Standard candidates before launch.

| Feature | Model id | Why | Cost and speed |
|---|---|---|---|
| Idea to four frame prompts and a motion prompt (PRV-01), prompt help (CRE-05) | `openai/gpt-6-luna` (fallback `anthropic/claude-haiku-5.5`) | Cheap, fast, strict JSON schema, image input | Measured: 5.1 s, $0.0002 per plan |
| Preflight: classify prompt and uploaded images, pick a route (PRV-04) | `openai/gpt-6-luna` with image input and a JSON schema | Same model, one call | About $0.0005 per check (estimate) |
| Still previews (PRV-01) | `black-forest-labs/flux-3-image-klein` at 1K (fallback via chat completions: `google/gemini-3.1-flash-lite-image`) | Cheapest general image model listed; good enough for picking a shot | Measured: 6.9 s, $0.009, 768x1360. Fallback measured: 4.5 s, $0.034 |
| Poster previews and finals with text (CRE-01 Poster, RES-01) | `bytedance-seed/seedream-5-0-flash` | Renders headline text correctly | Measured: 16.7 s, $0.018, 1536x2048 |
| HD still (RES-05, image mode final) | `bytedance-seed/seedream-5-5` | Newest Seedream, up to 10 references | $0.02, or $0.035 high-res (listed) |
| Brush edits (EDT-01) | `openai/gpt-image-2.6-flare` (fallback `google/gemini-nano-banana-2.1`) | Supports a markup overlay to guide where the edit applies | Token-priced, about $0.02 to $0.05 per edit (estimate) |
| Draft motion (PRV-03, free clips) | `x-ai/grok-imagine-video-1.5-lite` at 480p (alternative `google/gemini-omni-1.2-flash` at 360p, $0.023/s, first and last frame) | One of the cheapest video models with first-frame support; kept the poster text in our test | Measured: 3 s clip in 27 s, $0.07 (with audio) |
| **Standard video** (default) | `x-ai/grok-imagine-video-1.5-lite` at 720p; candidate `google/veo-3.1-lite` at 720p for 9:16 and 16:9 | Cheap, many aspect ratios, 1 to 15 s, first frame, audio | $0.03/s (Grok Lite), $0.03 to $0.05/s (Veo Lite) |
| **Best video** | `google/veo-3.1-fast` 720p with audio for 9:16 and 16:9; `bytedance/seedance-2.0` 720p for other shapes and character work | Top quality tiers; Seedance keeps characters consistent | $0.10/s (Veo Fast 720p), about $0.15/s (Seedance 2.0 720p by token math) |
| Text-to-video without a still (rare; e.g. user skips previews) | `bytedance/seedance-2.0-mini` 480p or 720p | Cheap Seedance | Measured: 4 s 480p in 94 s, $0.142 |
| Video upscale (EDT-03, P1) | `black-forest-labs/flux-video-upscale` | Only upscaler listed | 3.5 cents per megapixel-second (listed) |
| Extend (RES-05, P1) | Same model with `previous_job_id`, or a new job with the last frame as `first_frame` (`return_last_frame` on Seedance 2.0 Mini) | Continuation | Same per-second price |

Rules the server enforces:

- Every paid video is **image-to-video from the still the user picked** (`frame_images: [{ type: 'image_url', image_url: { url }, frame_type: 'first_frame' }]`). Data URLs work (measured with Grok Imagine 1.5 Lite); for large stills use a signed HTTPS URL from our bucket.
- Download every output at once and store it: OpenRouter's image URLs redirect (302) to signed storage and expire within 24 hours, and video content needs the API key.
- Pass `watermark: false` only where the model allows it (Seedance passthrough); add our own corner mark to free exports with ffmpeg.
- Do not combine `frame_images` and `input_references` unless the model's policy is confirmed (OpenRouter's docs: Alibaba, xAI and HeyGen reject the combination; Seedance ignores the references).

### Monetization

Plans are priced in **seconds of finished Standard video** and **previews**, anchored to Dreamina's $15 Basic (about 42 seconds of 720p by third-party math) and $36 Standard.

| Plan | Price | Seconds | Previews | Also |
|---|---|---|---|---|
| Free | $0 | 4 a day (clips up to 4 s, small corner mark) | 8 a day | 1 miss refund a week |
| **Plus** | **$14.99 / month** or **$99.99 / year** | 150 a month | 400 a month | Clips up to 10 s, clean exports, 5 miss refunds a month |
| **Pro** | **$34.99 / month** | 400 a month | 1,000 a month | Best tier (3 seconds per second), 15 miss refunds a month |
| Seconds packs | $4.99 / 40 s, $12.99 / 120 s, $29.99 / 300 s | Never expire | | Usable on any plan |

- Spend order: free today, then plan seconds, then purchased seconds (Ahead's model). Plan seconds reset at renewal; purchased seconds never expire.
- **Paywall placement:** (1) after the first kept clip, as a dismissible sheet; (2) when a render needs more seconds than the user has, as the top-up sheet with plans on Free; (3) when a Free user taps Best, clean export or a clip over 4 s; (4) Me, Plan. Never before the first preview.
- **No free trial at launch** (generation costs make trials easy to abuse). Free is the trial. First experiment: Plus intro offer "first month $4.99".
- **RevenueCat:** entitlements `plus`, `pro`. Offering `default` with packages `$rc_monthly` (`com.holyapps.studio.plus.monthly`), `$rc_annual` (`com.holyapps.studio.plus.annual`) and `pro_monthly` (`com.holyapps.studio.pro.monthly`). Offering `topup` with consumables `com.holyapps.studio.seconds.40`, `.seconds.120`, `.seconds.300`. App user id = our `userId` (anonymous first, aliased on sign-in). The server is the source of truth for balances; it grants on RevenueCat webhooks (`INITIAL_PURCHASE`, `RENEWAL`, `NON_RENEWING_PURCHASE`, `PRODUCT_CHANGE`, `CANCELLATION`, `EXPIRATION`, `BILLING_ISSUE`) idempotently by transaction id.
- **Unit economics at full use** (worst case, Standard on Grok Lite or Veo Lite, previews on FLUX Klein): Plus $4.50 to $7.50 video + $3.60 previews = $8.10 to $11.10 against $12.74 net (Apple Small Business Program, 15%). Pro $12 to $20 + $9 = $21 to $29 against $29.74 net. Typical use is lower; watch margin weekly.

### Offline vs server

| Works offline | Needs the server |
|---|---|
| Library list, thumbnails and any clip already downloaded (cached in `expo-sqlite` + `expo-file-system`) | Previews, renders, edits, prompt help, preflight |
| Composer drafts (saved locally on every keystroke) | Quotes and the balance (show the last known balance greyed with "Offline") |
| Ledger as last loaded (read-only) | Purchases, sign-in, ideas and templates feed |
| Saving a downloaded clip to Photos | Miss refunds and reports |

When offline, the priced button reads "You're offline" and is disabled; nothing is queued, so nobody is charged later by surprise.

### Risky to build, and the fallback

| Risk | What could go wrong | Fallback |
|---|---|---|
| Video latency | 27 s to 94 s measured for 3 to 4 s clips; longer clips and busy providers can take minutes | Background renders, push on completion via OpenRouter's `callback_url` webhook (poll as a backup every 15 s from the worker), a 10-minute timeout that refunds and offers a retry on another model |
| Preview speed | Four stills must land in under about 20 s or the free step feels slow | Generate the four in parallel (Klein measured 6.9 s per image) and stream tiles as they land; if Klein is slow or down, use `google/gemini-3.1-flash-lite-image` through chat completions (measured 4.5 s, but $0.034 each) |
| Provider moderation after charging | A provider rejects a prompt or a face mid-job | Preflight first; on a provider rejection refund automatically and show the provider's reason in plain words; route real faces away from Seedance |
| Cost blow-up on Free | Farms of free accounts | Apple DeviceCheck on the anonymous account, per-device caps, remote-config caps, free seconds only after the first preview |
| Single vendor | OpenRouter outage | Every tier has a second model from a different provider; on total outage, the priced button reads "Video is down right now. Previews still work." and nothing is charged |
| Push and background | Expo cannot keep polling while the app is closed | The server sends the push; the app reconciles running renders on launch with `GET /v1/renders/:id` |
| Watermark and AI labels | Removing visible marks while laws and platforms require AI disclosure | Keep providers' invisible marks (SynthID on Veo and Gemini), write C2PA or XMP "AI-generated" metadata, and remind users to use TikTok's AI label in the share sheet. Legal check before launch |

## The core loop: one idea

| Step | What happens | Cost to the user | Flows |
|---|---|---|---|
| **Idea** | Type or pick an idea; choose Video, Image or Poster | Free | [CRE-01](#cre-01), [CRE-02](#cre-02), [CRE-05](#cre-05) |
| **Preview** | Four stills arrive in about 20 s; re-roll any one | Previews (free allowance) | [PRV-01](#prv-01), [PRV-02](#prv-02) |
| **Check** | Preflight confirms the request will go through, the exact prompt and the price | Free | [PRV-04](#prv-04), [CRE-06](#cre-06) |
| **Make it move** | The chosen still becomes a 4 to 10 s clip in the background | Seconds, on the button | [GEN-01](#gen-01), [GEN-02](#gen-02) |
| **Keep or refund** | Save or share it, or say it missed and get the seconds back; failures refund themselves | Refund if it misses | [RES-01](#res-01), [RES-02](#res-02), [RES-03](#res-03), [GEN-03](#gen-03) |
| **Again** | Another take, extend, a poster from the same still, or a new idea | As above | [RES-05](#res-05), [EDT-02](#edt-02) |

## Which flows move which number

| Funnel step | Number to watch | Flows |
|---|---|---|
| Install → first preview | Share of installs with four previews in session one; time to first tile | [ACT-01](#act-01), [ACT-02](#act-02), [ACT-03](#act-03), [PRV-01](#prv-01) |
| Preview → first clip | Share of preview sets that become a render | [PRV-02](#prv-02), [CRE-06](#cre-06), [PRV-04](#prv-04), [GEN-01](#gen-01) |
| Clip → kept | **Keep rate** (saved, shared or downloaded within 24 h), the wedge metric | [RES-01](#res-01), [RES-02](#res-02), [RES-03](#res-03) |
| Kept → paid | Paywall view → purchase; revenue per install | [ACT-04](#act-04), [PAY-02](#pay-02), [PAY-04](#pay-04) |
| Paid → retained | Month-2 renewal; refunds per 100 rendered seconds; billing tickets | [PAY-01](#pay-01), [PAY-03](#pay-03), [GEN-03](#gen-03), [SAFE-02](#safe-02) |
| Reviews and referrals | Rating, share-to-install | [RES-02](#res-02), [GRO-01](#gro-01), [GRO-02](#gro-02) |

## Build order

### Launch (P0, 31 flows)

Everything needed to charge money with the full wedge: onboarding to a free preview and clip, the composer with the price on the button, previews, preflight, background renders with automatic refunds, the result with keep and miss, the library, seconds and plans, photo rules, and account basics.

[ACT-01](#act-01), [ACT-02](#act-02), [ACT-03](#act-03), [ACT-04](#act-04), [ACT-05](#act-05), [ACT-06](#act-06), [CRE-01](#cre-01), [CRE-02](#cre-02), [CRE-03](#cre-03), [CRE-04](#cre-04), [CRE-06](#cre-06), [PRV-01](#prv-01), [PRV-02](#prv-02), [PRV-04](#prv-04), [GEN-01](#gen-01), [GEN-02](#gen-02), [GEN-03](#gen-03), [RES-01](#res-01), [RES-02](#res-02), [RES-03](#res-03), [LIB-01](#lib-01), [LIB-02](#lib-02), [LIB-03](#lib-03), [PAY-01](#pay-01), [PAY-02](#pay-02), [PAY-03](#pay-03), [PAY-04](#pay-04), [SAFE-01](#safe-01), [SAFE-02](#safe-02), [ACC-01](#acc-01), [ACC-02](#acc-02)

**Done when:** a new user installs, gets four free previews and one free 4-second clip inside 2 minutes without an account, buys Plus, renders paid clips with the price on the button, gets seconds back automatically when a render fails and with one tap when a clip misses, sees every charge in the ledger, cancels in two taps, and finds every clip in the library on a second device after signing in.

### Parity (P1, 10 flows)

Match the rest of Dreamina's creation features: prompt help, motion drafts, feedback and reporting, next steps (extend, variations), brush edits, editable poster text, upscale, bulk library actions, inspiration and templates.

[CRE-05](#cre-05), [PRV-03](#prv-03), [RES-04](#res-04), [RES-05](#res-05), [EDT-01](#edt-01), [EDT-02](#edt-02), [EDT-03](#edt-03), [LIB-04](#lib-04), [INS-01](#ins-01), [INS-02](#ins-02)

**Done when:** every Dreamina creation feature in the teardown (images, posters, video, references, smart editing, inspiration) has an equivalent, still priced on the button.

### Edge (P2, 4 flows)

Pull ahead where Dreamina is social: invites, share pages, saved characters and short stories.

[GRO-01](#gro-01), [GRO-02](#gro-02), [CAST-01](#cast-01), [CAST-02](#cast-02)

## Flow inventory

Priority: **P0 Launch** (needed to charge money, including the full wedge), **P1 Parity** (match Dreamina), **P2 Edge**. Size: S ≈ days, M ≈ 1 to 2 weeks, L ≈ 2+ weeks.

| ID | Flow | Area | Priority | Size | Number it moves |
|---|---|---|---|---|---|
| [ACT-01](#act-01) | Welcome & promise | Onboarding & paywall | P0 | S | Start rate |
| [ACT-02](#act-02) | "What do you want to make first?" | Onboarding & paywall | P0 | S | First-preview rate by answer |
| [ACT-03](#act-03) | Free first idea (previews and a clip) | Onboarding & paywall | P0 | M | Share of installs with a kept clip in session one |
| [ACT-04](#act-04) | Paywall in seconds and previews | Onboarding & paywall | P0 | M | Paywall view → purchase |
| [ACT-05](#act-05) | Sign in & sync | Onboarding & paywall | P0 | M | Sign-in rate after first kept clip |
| [ACT-06](#act-06) | Notification ask at the first render | Onboarding & paywall | P0 | S | Push opt-in rate |
| [CRE-01](#cre-01) | Create home | Create | P0 | M | Ideas started per active user |
| [CRE-02](#cre-02) | Composer | Create | P0 | M | Time from open to first preview |
| [CRE-03](#cre-03) | Quality, length, shape & sound | Create | P0 | S | Tier mix, average seconds per render |
| [CRE-04](#cre-04) | Reference photos & "Animate a photo" | Create | P0 | M | Share of renders from a user photo |
| [CRE-05](#cre-05) | Prompt help | Create | P1 | S | Help used per idea, keep rate with help |
| [CRE-06](#cre-06) | Price on the button | Create | P0 | S | Render-start rate; "cost" support tickets (lower is better) |
| [PRV-01](#prv-01) | Four still previews | Preview | P0 | M | Time to first tile, previews per render |
| [PRV-02](#prv-02) | Pick, tweak or re-roll one | Preview | P0 | S | Re-rolls per idea, preview → render rate |
| [PRV-03](#prv-03) | Motion draft | Preview | P1 | M | Draft → Standard render rate |
| [PRV-04](#prv-04) | Preflight before charging | Preview | P0 | M | Provider rejections after charge (target 0) |
| [GEN-01](#gen-01) | Render progress & background | Generate | P0 | M | Median time to ready, abandon rate |
| [GEN-02](#gen-02) | Ready notification | Generate | P0 | S | Push open rate |
| [GEN-03](#gen-03) | Failure & automatic refund | Generate | P0 | S | Failure rate per model, refund latency |
| [RES-01](#res-01) | Result screen | Result | P0 | M | Keep rate |
| [RES-02](#res-02) | Save & share | Result | P0 | S | Shares per kept clip |
| [RES-03](#res-03) | "Not what I asked" refund | Result | P0 | M | Miss rate per model and tier |
| [RES-04](#res-04) | Rate & report a result | Result | P1 | S | Thumbs-down rate, reports per 1,000 renders |
| [RES-05](#res-05) | Next steps: another take, extend, animate, HD | Result | P1 | M | Renders per idea |
| [EDT-01](#edt-01) | Brush edit | Edit | P1 | M | Edits per still, keep rate after edit |
| [EDT-02](#edt-02) | Editable poster text | Edit | P1 | M | Posters exported |
| [EDT-03](#edt-03) | Upscale & export quality | Edit | P1 | S | 1080p exports per paid user |
| [LIB-01](#lib-01) | Library | Library | P0 | M | Library opens per week |
| [LIB-02](#lib-02) | Item details & reuse | Library | P0 | S | Ideas started from the library |
| [LIB-03](#lib-03) | First-run empty states | Library | P0 | S | Empty-state CTA tap rate |
| [LIB-04](#lib-04) | Select, favorite & delete | Library | P1 | S | Bulk saves |
| [INS-01](#ins-01) | Ideas gallery with "Use this prompt" | Inspiration | P1 | M | Ideas started from Ideas |
| [INS-02](#ins-02) | Templates | Inspiration | P1 | M | Template renders, keep rate on templates |
| [PAY-01](#pay-01) | Seconds & ledger | Seconds & plans | P0 | M | Billing tickets per 1,000 payers |
| [PAY-02](#pay-02) | Top-up sheet | Seconds & plans | P0 | S | Top-up conversion when short |
| [PAY-03](#pay-03) | Manage & cancel plan | Seconds & plans | P0 | S | Refund requests to Apple (lower is better) |
| [PAY-04](#pay-04) | Free daily allowance | Seconds & plans | P0 | S | Day-2 and day-7 return |
| [SAFE-01](#safe-01) | Photo rules & consent | Safety | P0 | S | Uploads declined after consent (lower is better) |
| [SAFE-02](#safe-02) | Declined with a reason | Safety | P0 | S | Declines that end in an edited, allowed request |
| [ACC-01](#acc-01) | Me, settings & help | Account | P0 | S | Tickets per 1,000 users |
| [ACC-02](#acc-02) | Data controls & delete account | Account | P0 | S | none |
| [GRO-01](#gro-01) | Invite: give 20 s, get 20 s | Growth | P2 | S | Invites sent, invited installs |
| [GRO-02](#gro-02) | Public share page | Growth | P2 | M | Installs from shared links |
| [CAST-01](#cast-01) | Saved characters | Characters & stories | P2 | L | Renders with a character, keep rate |
| [CAST-02](#cast-02) | Short story (2 to 4 shots) | Characters & stories | P2 | L | Stories finished |

## Flows in detail

Each flow covers **why** it earns its place, **how** to build it, the states that usually get forgotten, the Mobbin references behind the pattern (iOS), build notes, and the number to watch. Full Mobbin notes are in [mobbin-references/](mobbin-references/).

### Onboarding & paywall

Get a new user to four free previews and one free clip before asking for anything.

<a id="act-01"></a>
#### ACT-01 · Welcome & promise · P0 Launch · size S

**Why.** The first screen has to say the wedge in one line. Dreamina opens on a social feed; our promise is that you pick the shot before you pay. Reviewers across apps in the last 30 days complain about paying for misses (see [wedge.md](wedge.md)).

**How.**

1. Full-screen loop (bundled MP4, 6 s): four stills appear in a 2x2 grid, a finger taps one, it fills the screen and starts moving.
2. Headline "Pick the shot. Then make it move." Subline "Free previews first. You only spend video seconds on the one you choose."
3. **Start** (primary), "I already have an account" (text link to ACT-05).
4. Tiny footer: Terms · Privacy.

**States and edge cases.**

- Returning user with an account: skip to Create after sign-in.
- Reduce Motion on: show the four stills and the chosen one as a static frame.

**What the best apps do (Mobbin, iOS).** Photoroom goes from a splash to a single question and then straight to a sample result. CapCut asks one "What will you use CapCut for?" question with Skip.

- [Photoroom: onboarding with a sample image (flow)](https://mobbin.com/flows/80139c78-5c46-460c-96e2-8f0d9f576f57?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [CapCut: one question, then the tool grid (flow)](https://mobbin.com/flows/9d3bcbd5-5d50-4575-ada6-bca52e7b4833?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Create the anonymous account (`POST /v1/auth/anonymous` with a DeviceCheck token) in the background on this screen, and fetch the RevenueCat offering.

**Watch:** Start rate

<a id="act-02"></a>
#### ACT-02 · "What do you want to make first?" · P0 Launch · size S

**Why.** One answer sets the composer mode and the example prompt, so the first preview is one tap away. A long quiz has no evidence here; Dreamina's audience comes to make something now.

**How.**

1. Title "What do you want to make first?" Four full-width rows with an icon and a one-line example: **A clip from an idea** ("my dog as a chef flipping pancakes"), **Animate a photo** ("make my photo move"), **A poster** ("a flyer for Friday's night market"), **Just exploring**.
2. Tapping a row advances. Skip in the corner equals "Just exploring".

**States and edge cases.**

- "Animate a photo" goes to the photo picker after SAFE-01's rules.

**What the best apps do (Mobbin, iOS).** One question with large rows and a Skip, then the tool.

- [CapCut: "What will you use CapCut for?" (flow)](https://mobbin.com/flows/9d3bcbd5-5d50-4575-ada6-bca52e7b4833?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Photoroom: one question per screen (flow)](https://mobbin.com/flows/80139c78-5c46-460c-96e2-8f0d9f576f57?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Store the answer locally and send it with analytics; it also picks which Ideas row shows first.

**Watch:** First-preview rate by answer

<a id="act-03"></a>
#### ACT-03 · Free first idea (previews and a clip) · P0 Launch · size M

**Why.** This is where the user feels the wedge (see [wedge.md](wedge.md), section 5). Dreamina gives about one free 5-second clip a day and reviewers say "1 is not enough"; our free clip is one they picked from four previews.

**How.**

1. The composer opens in the chosen mode with an editable example prompt and the button **Show 4 previews · Free**.
2. PRV-01 runs. Under the grid: "Previews are free. 4 of 8 left today."
3. The user picks a tile; the button becomes **Make it move · 4 s · Free today**.
4. Render starts (GEN-01) with the notification ask (ACT-06).
5. On ready, RES-01. After the first save or share, a light sheet: "Nice. Want more like this?" with the plan cards (ACT-04) and **Not now**.

**States and edge cases.**

- Poster mode: the free result is the HD poster (no video), and the button reads **Make the poster · Free**.
- Free seconds already used on this device (reinstall): the button shows the price and opens the top-up sheet.
- Preview generation fails: retry once automatically, then show "Previews are slow right now" with a retry; previews are not counted.

**What the best apps do (Mobbin, iOS).** Photoroom offers "Use a sample image" so the first result is guaranteed. ElevenLabs drops the user into an empty canvas that says "Start creating now". Canva states the cost as a sentence under the button ("Use 1 of 500 credits").

- [Photoroom: sample image and first result (flow)](https://mobbin.com/flows/80139c78-5c46-460c-96e2-8f0d9f576f57?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [ElevenLabs: first image from an empty canvas (flow)](https://mobbin.com/flows/0da3c00f-4284-4f7f-9be2-8715b551fc77?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Canva: the cost line under the button (flow)](https://mobbin.com/flows/233e777f-3e07-4872-bf9d-9155a2519182?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- The free clip is Standard 720p, 4 s, image-to-video from the chosen still, with a small corner mark added on export.

**Watch:** Share of installs with a kept clip in session one

<a id="act-04"></a>
#### ACT-04 · Paywall in seconds and previews · P0 Launch · size M

**Why.** Everyone sells abstract credits; Dreamina's $15 plan is about 42 seconds of video and the app does not say so. Pricing in seconds makes the value plain and matches the price on the button.

**How.**

1. Header: the user's last kept clip looping in a small card, "Make more like this."
2. Two plan cards (Discord-style stacked cards, Plus pre-selected):
   - **Plus · $14.99/month** · "150 seconds of video a month · 400 previews · clean exports · up to 10 s clips · 5 misses refunded" · a toggle "Pay yearly: $99.99 (save 44%)".
   - **Pro · $34.99/month** · "400 seconds · 1,000 previews · Best quality · 15 misses refunded".
3. Under the cards: "About $0.10 per second on Plus. Seconds you don't use reset on renewal. Bought seconds never expire."
4. **Continue** (system purchase sheet), then "You have 150 seconds." and back to where they were.
5. A visible row "Keep using Free: 4 seconds and 8 previews a day, small mark on exports" with its own button.
6. Footer: Restore purchases · Terms · Privacy · "Cancel anytime in Me, Plan".

**States and edge cases.**

- Purchase pending or failed: say so and keep the user's place.
- Already Plus: show Pro and the packs only.

**What the best apps do (Mobbin, iOS).** Replika sells video generation as "5 videos" and "15 videos". Grok lists "longer, 720p videos" as a plan benefit. Google Photos keeps "No subscription" as a visible option with what it means.

- [Replika: packs named in videos](https://mobbin.com/screens/7f976de3-1ae2-49b4-83b9-aa546553fe07?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Discord: two stacked plan cards with their own buttons](https://mobbin.com/screens/ea458d1d-9527-428e-ba09-ea4d1e09b641?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Grok: plan benefits in video length and resolution](https://mobbin.com/screens/85704820-d600-4d30-9a78-f1ad48aba7f6?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Google Photos: a visible "No subscription" choice](https://mobbin.com/screens/d4420f81-23e6-4284-9ec4-6871d71ba5fa?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Build the paywall in code (not a RevenueCat template) so the numbers come from `/v1/me` limits and stay in sync with the server's plan table.

**Watch:** Paywall view → purchase

<a id="act-05"></a>
#### ACT-05 · Sign in & sync · P0 Launch · size M

**Why.** Dreamina's mobile and web libraries do not share a database (App Store 2026-10-15). One account and one library everywhere is table stakes, and seconds must survive a new phone.

**How.**

1. After the first kept clip or the first purchase, a sheet: "Keep your clips and seconds on every device." **Continue with Apple**, **Continue with Google**, **Use email** (6-digit code), **Not now**.
2. Me shows "Not signed in · Your clips are only on this phone" until done.

**States and edge cases.**

- Signing in to an account that already exists: merge the anonymous account's library and balance into it, and show "Added 3 clips and 12 seconds".
- Sign out: clips stay on the server; the device shows a fresh anonymous state.

**What the best apps do (Mobbin, iOS).** Riveo asks after use, framed as sync ("Sign in to keep Riveo in sync across devices") with the coin balance visible. Sora's login puts email first, then providers.

- [Riveo: sign in to sync, with the balance shown](https://mobbin.com/screens/01bf273f-b84b-4656-9851-c5eaa35d7c72?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Sora: log in or sign up](https://mobbin.com/screens/f024af3b-61de-4721-9333-90a9e795b76a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Google sign-in requires Sign in with Apple as well (App Review 4.8). Account deletion in app is required (ACC-02). Alias the RevenueCat user on sign-in.

**Watch:** Sign-in rate after the first kept clip

<a id="act-06"></a>
#### ACT-06 · Notification ask at the first render · P0 Launch · size S

**Why.** Renders take 30 to 90 seconds; Dreamina's mobile app gets "stuck loading once generation is complete" (App Store 2026-10-15). A push lets people leave and come back to a finished clip.

**How.**

1. When the first render starts, a sheet over the render screen: "You can leave. We'll send you the clip when it's ready." **Notify me** (then the system prompt) and **I'll wait here**.
2. If denied, the result still appears in Library with a badge on the tab.

**What the best apps do (Mobbin, iOS).** Character AI asks at exactly this moment: "You can close this while it's generating."

- [Character AI: close while it generates](https://mobbin.com/screens/8fd8ac57-8ba7-4a18-b659-81f4d8dc0bc1?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Chick-fil-A: one sentence on what you'll be told](https://mobbin.com/screens/6bff2339-b553-4737-aa73-bf717675a956?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- `expo-notifications`, register the Expo push token with `POST /v1/devices`.

**Watch:** Push opt-in rate

### Create

Turn an idea into a priced request in as few taps as possible.

<a id="cre-01"></a>
#### CRE-01 · Create home · P0 Launch · size M

**Why.** Dreamina's create panel is one tab behind a feed. Ours is the home: the composer is always ready, with a few starting points above it.

**How.**

1. Header: the free-today pill ("Free today: 4 s · 8 previews") and the seconds pill ("142 s"), which opens PAY-01. A running-render pill appears when something is rendering ("1 rendering").
2. Hero card **Animate a photo** (opens the photo picker).
3. "Start from an idea": a horizontal row of six example cards from INS-01 (looping clips with a one-line prompt). Tapping one fills the composer.
4. "Continue": the last two ideas with their chosen still.
5. The composer (CRE-02) pinned at the bottom.

**States and edge cases.**

- First run: no "Continue" row; the example prompt comes from ACT-02.
- Offline: cards from cache; the composer button reads "You're offline".

**What the best apps do (Mobbin, iOS).** CapCut's AI Lab puts the composer at the bottom under starting rows; Grok's Imagine home leads with "Animate your photos" and templates. ElevenLabs' New menu shows example thumbnails per mode.

- [CapCut: AI Lab home](https://mobbin.com/screens/e15cac12-14d5-436d-be50-e3b6dd928f71?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Grok: Imagine home with "Animate your photos"](https://mobbin.com/screens/933b4b64-7399-4913-ad89-6bb0bfee938b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [CapCut: AI Lab with the free-credits toast (flow)](https://mobbin.com/flows/c4c31281-375e-4cb1-8094-264d7273ae8d?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [ElevenLabs: New menu with examples (flow)](https://mobbin.com/flows/0da3c00f-4284-4f7f-9be2-8715b551fc77?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Example cards are our own renders, bundled for the first launch and refreshed from `/v1/inspiration`.

**Watch:** Ideas started per active user

<a id="cre-02"></a>
#### CRE-02 · Composer · P0 Launch · size M

**Why.** A reviewer asked to remove Dreamina's prompt character limit (2026-11-04). Google Flow's agent rewrote prompts "without showing me what it sent" (2026-11-26). The composer must take long prompts and never hide what we send.

**How.**

1. Mode switch: **Video · Image · Poster**.
2. Reference thumbnails above the text (CRE-04), "+" to add.
3. Text field, up to 2,000 characters; a counter appears after 1,500. Placeholder per mode ("Describe the scene and what moves").
4. Row of chips: style (CRE-05 chips), settings (CRE-03 summary "Standard · 6 s · 9:16"), and a help icon (CRE-05).
5. Primary button: **Show 4 previews · Free** (or "· 1 preview" if the free allowance is gone and the user is on a plan). After a preview is chosen, it becomes the priced **Make it move** button (CRE-06).
6. A small "Skip previews" link renders text-to-video directly at the shown price.

**States and edge cases.**

- Draft saved locally on every change and restored after a crash.
- Paste of a very long prompt: keep the first 2,000 characters and say so.

**What the best apps do (Mobbin, iOS).** CapCut puts references, a mode chip and a model chip on the composer, with model, duration and aspect in a sheet below. Grok uses an Image / Video switch on the composer. CapCut's agent states the plan in words before running.

- [CapCut: composer with model, duration and aspect](https://mobbin.com/screens/ec28fdc3-9ab5-4616-b15e-3a657ea9ae8f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Grok: composer with an Image / Video switch](https://mobbin.com/screens/339af501-90ac-4230-bd22-b0a145e38190?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [CapCut: agent states model and length before generating (flow)](https://mobbin.com/flows/6959bb66-1364-4c89-a32a-53d189057f6b?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- The server returns `promptSent` from preflight; the app shows it under "Exact prompt" in the price breakdown (CRE-06).

**Watch:** Time from open to first preview

<a id="cre-03"></a>
#### CRE-03 · Quality, length, shape & sound · P0 Launch · size S

**Why.** People choose a tier, not a model. Dreamina's panel lists model codes (S2.0 Fast, 3.5 Pro, 3.0 Pro). Tiers with a plain description and a cost signal are easier, and let us swap models behind them.

**How.**

1. A sheet from the settings chip:
   - **Quality:** Draft (480p, fastest, half price), Standard (720p, 1 s per s), Best (720p, slower, 3 s per s; Pro only, locked badge otherwise). One line under each.
   - **Length:** 4 · 6 · 8 · 10 s (10 s locked on Free).
   - **Shape:** icons 9:16, 4:5, 1:1, 16:9.
   - **Sound:** on or off (on by default where the model supports it).
2. The sheet's footer shows the live price: "6 s at Standard uses 6 seconds."

**States and edge cases.**

- A shape the tier's model does not support (Veo only does 9:16 and 16:9): the server routes to the other model in the tier; the app does not need to know.

**What the best apps do (Mobbin, iOS).** Grok's sheet has Duration, Resolution and Aspect Ratio. TikTok offers Fast vs High quality with the cost per row ("⚡14 tries"). GitHub groups models by "Use fewer credits" and "Use more credits"; Fabric shows usage dots.

- [Grok: video settings sheet](https://mobbin.com/screens/1883752b-95d5-4ed3-92dc-927e1574aee8?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [TikTok: Fast vs High quality with cost per row](https://mobbin.com/screens/693e4bef-1de6-4a1a-b30c-55044d85c549?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [TikTok: model, refine prompt, aspect and duration rows](https://mobbin.com/screens/18a7e4da-3502-464c-aa9c-da20179b7ced?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [GitHub: models grouped by credit use (structure only)](https://mobbin.com/screens/dd3b0165-b93d-41c1-b8e6-2a40f9988134?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Fabric: cost dots per model (structure only)](https://mobbin.com/screens/14efd075-e797-44ea-9698-610847dcca3a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- The tier-to-model map lives on the server (see the Models table).

**Watch:** Tier mix, average seconds per render

<a id="cre-04"></a>
#### CRE-04 · Reference photos & "Animate a photo" · P0 Launch · size M

**Why.** Dreamina blocks reference uploads in some regions ("unavailable in your region", App Store 2026-09-25) and blocks realistic faces. "Animate a photo" is the most common entry in competitor apps (Grok, Google Photos, Sora). We allow references and say up front what will not work.

**How.**

1. "+" opens the photo picker (up to 4 references; 1 photo for Animate).
2. The first time, SAFE-01's rules sheet.
3. Each reference shows as a thumbnail with a role chip: **Look like this** (style), **Keep this subject**, or **Start from this** (first frame, Animate mode).
4. Animate mode skips PRV-01: the photo is the still. The button reads **Make it move · 4 s**.

**States and edge cases.**

- HEIC: convert on device to JPEG. Over 10 MB: downscale to 2048 px.
- A photo with a real face: preflight decides the route (PRV-04).

**What the best apps do (Mobbin, iOS).** CapCut's composer says "Reference up to 9 images & 3 videos. Use only media you have rights and consent for." ElevenLabs shows each reference as an "@Image 1" chip.

- [CapCut: references with a rights line](https://mobbin.com/screens/e15cac12-14d5-436d-be50-e3b6dd928f71?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [ElevenLabs: reference chips in the composer (flow)](https://mobbin.com/flows/0da3c00f-4284-4f7f-9be2-8715b551fc77?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Upload with `POST /v1/uploads` (presigned PUT). Strip EXIF GPS on device.

**Watch:** Share of renders from a user photo

<a id="cre-05"></a>
#### CRE-05 · Prompt help · P1 Parity · size S

**Why.** New users write short prompts and get generic results. A HN commenter spent "about a month ... learning how to write prompts for Seedance" (2026-11-04).

**How.**

1. Style chips above the field: Cinematic, Cartoon, Anime, Handheld phone, Claymation, Product shot. Each adds one phrase.
2. A help icon: "Help me write it" returns three rewrites as radio cards; **Apply** replaces the text, **Cancel** keeps it.

**What the best apps do (Mobbin, iOS).** Grab shows three rewrites with Apply; Suno puts style chips above the prompt.

- [Grab: three rewrites to choose from (structure only)](https://mobbin.com/screens/a5456765-a7ec-4ec5-be32-895793924700?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Suno: style chips above the prompt](https://mobbin.com/screens/f9a9d522-038c-4973-87eb-32326e1c05e9?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- `POST /v1/prompt/help` with `openai/gpt-6-luna`, free and rate-limited to 20 a day.

**Watch:** Help used per idea, keep rate with help

<a id="cre-06"></a>
#### CRE-06 · Price on the button · P0 Launch · size S

**Why.** The wedge's second mechanic. Runway reviewers: "it would generate without telling me how much it costs before" (2026-10-29) and "one short video would cost ALL of my credits" (2026-11-08). ByteDance already shows a cost next to Generate in CapCut; we make it the button itself and say what happens on failure.

**How.**

1. The primary button shows the cost: **Make it move · 6 s**. For Best: **Make it move · 6 s (uses 18)**.
2. One line under it: "Uses 6 of your 142 seconds. Refunded if it fails." Free: "Free today. Then 4 more seconds tomorrow."
3. Tapping the line opens a breakdown: tier, length, sound, the model's name, the exact prompt (from preflight), and "If it misses, you can get the seconds back."
4. If the balance is short: the button reads **Get 4 more seconds** and opens PAY-02.
5. A confirm step only when one render uses more than 25% of the balance: "This uses 30 of your 100 seconds."

**States and edge cases.**

- Quote expired (settings changed): re-quote silently.
- Plan changed mid-session: refresh `/v1/me` on app foreground.

**What the best apps do (Mobbin, iOS).** CapCut shows "Estimated credits needed 20 · Credits left 0" above Generate, and a confirm dialog with "Don't remind again". TikTok puts the cost on the button ("Generate ⚡14"). CapCut's older AI screen reads "Use needed 1 · Free uses left 2".

- [CapCut: estimated credits next to Generate](https://mobbin.com/screens/255c9aa0-5141-4ffe-9a83-21b7c371638d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [CapCut: "Credits will be consumed" confirm (flow)](https://mobbin.com/flows/0ea5e1f5-22d2-4fe2-baa3-f37e05e77420?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [TikTok: cost on the Generate button](https://mobbin.com/screens/18a7e4da-3502-464c-aa9c-da20179b7ced?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [CapCut: "Use needed 1 · Free uses left 2"](https://mobbin.com/screens/22ba503b-abe5-4e74-bf1c-7976f8e1eeb0?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- The server prices from `POST /v1/quote` and charges exactly the quoted amount in `POST /v1/renders`; the client never computes prices.

**Watch:** Render-start rate after a quote; tickets about cost (lower is better)

### Preview

The wedge's first mechanic: find the shot on the cheap step.

<a id="prv-01"></a>
#### PRV-01 · Four still previews · P0 Launch · size M

**Why.** "I would suggest doing stills first to make sure everything is good before creating" (Runway review, 2026-10-25). Google Flow: 10 generations for one usable clip (2026-11-26). Four stills cost about $0.04 against $0.12 or more for one short clip.

**How.**

1. Tapping **Show 4 previews** opens a full-screen grid: 2x2 tiles in the chosen shape, each with a shimmer placeholder.
2. Tiles fill in one by one as they land (target under 20 s for all four). Each is a different take on the idea (wide, close, different moment) from the planner.
3. Under the grid: the prompt (tap to edit), "Previews are free. 4 of 8 left today." (or "396 previews left this month").
4. Tapping a tile selects it (ring and a check) and enables **Make it move · 6 s** (CRE-06). Poster and Image modes show **Make it HD** instead.

**States and edge cases.**

- One tile fails: show a retry icon on that tile; it does not count.
- Out of previews: the button reads "Get more previews" (PAY-02 with Plus).
- The user leaves mid-load: tiles keep coming; the idea appears in Library with its previews.

**What the best apps do (Mobbin, iOS).** CapCut and Character AI use a 2x2 grid with a clear selected state and a Regenerate action. Grok links each still to its video with a play button.

- [CapCut: 2x2 results with Modify and Regenerate](https://mobbin.com/screens/22ba503b-abe5-4e74-bf1c-7976f8e1eeb0?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Character AI: pick one of four with a ring](https://mobbin.com/screens/2855405c-7adc-42be-8b55-77af1287c326?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Grok: a play button on each still to animate it](https://mobbin.com/screens/12a25220-4cf0-4f37-ba32-1c526c5149bf?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Server: one `gpt-6-luna` call returns four frame prompts plus a motion prompt (strict JSON schema, measured 5.1 s), then four parallel `POST /api/v1/images` calls (FLUX.3 Klein for Video and Image; Seedream 5.0 Flash for Poster). Stream tiles to the app with server-sent events.

**Watch:** Time to first tile, previews per render

<a id="prv-02"></a>
#### PRV-02 · Pick, tweak or re-roll one · P0 Launch · size S

**Why.** Rerolling everything wastes the good tiles. Letting people fix one tile, or edit the prompt for the chosen one, keeps them on the cheap step until they are sure.

**How.**

1. Each tile has a small re-roll icon (one preview).
2. Long-press a tile: "Change this one" opens its frame prompt for editing; **Re-roll** makes a new version of that tile only.
3. "More like this" under a selected tile makes three new takes around it.
4. The selected still opens full-screen with a motion field: "What moves?" prefilled from the planner ("the dog flips the pancake, steam rises").

**What the best apps do (Mobbin, iOS).** Wabi shows the prompt in a card with **Edit**; Character AI keeps the prompt editable under the grid.

- [Wabi: prompt card with Edit](https://mobbin.com/screens/bcd7962d-da4c-4cc7-a0ea-16f4d05f2d59?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Character AI: prompt and Generate under the grid](https://mobbin.com/screens/2855405c-7adc-42be-8b55-77af1287c326?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- `POST /v1/previews/:id/reroll`. Keep all versions in the idea so the user can go back.

**Watch:** Re-rolls per idea, preview → render rate

<a id="prv-03"></a>
#### PRV-03 · Motion draft · P1 Parity · size M

**Why.** A still shows the look, not the motion. "A clip that rendered fine but has the wrong motion is a successful job on every provider" (Turbogen, 2026-11-27). A 4-second 480p draft costs us about $0.08 (we measured $0.07 for 3 s with audio) and lets people check the motion before paying for 720p.

**How.**

1. On the selected still: **Try the motion · 2 s** (a 4-second 480p draft uses 2 seconds of balance, half the Standard rate).
2. The draft plays in the tile with a "Draft" badge.
3. **Make it in Standard · 6 s** uses the same still, the same motion prompt and the same seed.

**What the best apps do (Mobbin, iOS).** Grok offers 480p and 720p in its settings; no app frames 480p as a cheap check.

- [Grok: 480p and 720p in one sheet](https://mobbin.com/screens/1883752b-95d5-4ed3-92dc-927e1574aee8?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Draft on `x-ai/grok-imagine-video-1.5-lite` 480p; Standard on the same model at 720p with the same `seed` so motion carries over.

**Watch:** Draft → Standard render rate, keep rate after a draft

<a id="prv-04"></a>
#### PRV-04 · Preflight before charging · P0 Launch · size M

**Why.** Dreamina restricts paid accounts after generation ("Couldn't generate due to unusual activity", Trustpilot 2026-11-25); PixVerse rejects photos "without clearly explaining why" (2026-11-21). Checking first and explaining before any seconds move is the third mechanic of the wedge.

**How.**

1. When the user taps the priced button, the app calls `POST /v1/preflight` (target under 1.5 s; the button shows a spinner).
2. **Allow:** the render starts.
3. **Reroute:** a short sheet: "This photo shows a real person. We'll use Veo Lite for this one. Same price." **Continue**.
4. **Decline:** a sheet with the reason in one sentence ("We don't make videos that put a real person in sexual or violent scenes"), "No seconds used", and up to two suggestions ("Use a cartoon version", "Remove the name"). **Edit prompt** returns to the composer.

**States and edge cases.**

- Preflight times out: allow and rely on the automatic refund (GEN-03) if the provider declines.
- Repeated declines in a row (5 in 10 minutes): a cool-down notice with the reason, never a silent account block.

**What the best apps do (Mobbin, iOS).** Google Arts & Culture says what the feature cannot do before processing and offers two next steps.

- [Google Arts & Culture: "Images of People" before processing](https://mobbin.com/screens/d4260145-ba1f-458d-9d72-dcaab86d4834?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- One `gpt-6-luna` call with the prompt and the reference images, a strict schema of policy categories (minors, sexual content, real-person likeness, public figures, violence, brands and characters), and a route table per model (Seedance: no realistic faces).
- Keep our own rules in code too (a keyword list for minors and sexual terms) so a model failure cannot allow them.

**Watch:** Provider rejections after charge (target 0)

### Generate

Make waiting cheap and failures free.

<a id="gen-01"></a>
#### GEN-01 · Render progress & background · P0 Launch · size M

**Why.** Dreamina's mobile renders are "slower ... and get stuck loading" (2026-10-15) and a Trustpilot reviewer waited "24 HOURS" (2026-11-23). Our measured renders took 27 to 94 seconds.

**How.**

1. The chosen still fills the screen with a slow zoom. A bar with the percentage when the provider reports `progress`, and a stage line: "Queued" → "Making frames" → "Finishing".
2. "About 40 seconds" from our running median for that model and length.
3. **Leave** (back to Create; the running-render pill shows the count) and **Cancel** (only while queued; refunds in full).
4. On ready: the screen turns into RES-01 if the user is still there.

**States and edge cases.**

- App closed: the server keeps going; the push opens RES-01.
- Over 3 minutes: "Taking longer than usual. We'll refund it if it isn't done in 10 minutes."

**What the best apps do (Mobbin, iOS).** Character AI lets you close and notifies; Google Photos gives a time estimate and a percentage; TikTok shows the percentage over the source frame. WHOOP asks you not to leave, which we avoid.

- [Character AI: "You can close this while it's generating"](https://mobbin.com/screens/8fd8ac57-8ba7-4a18-b659-81f4d8dc0bc1?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Google Photos: "This may take about a minute" with a percentage](https://mobbin.com/screens/c99ceb78-91cc-43d3-a055-352407f25919?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [TikTok: percentage over the source frame](https://mobbin.com/screens/eab224f1-efe4-4b74-a834-1ac257729aba?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [WHOOP: "Please don't leave this screen" (pattern to avoid)](https://mobbin.com/screens/e7c9bc50-3282-43b5-b047-46a1f083eea5?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [CapCut: "Generating video · 0%" in the AI agent (flow)](https://mobbin.com/flows/6959bb66-1364-4c89-a32a-53d189057f6b?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Worker submits `POST /api/v1/videos` with `callback_url` pointing at `/v1/webhooks/openrouter`; it also polls `polling_url` every 15 s as a backup and maps `status_detail` to our stages.
- The app polls `GET /v1/renders/:id` every 3 s only while the screen is open.

**Watch:** Median time to ready, abandon rate

<a id="gen-02"></a>
#### GEN-02 · Ready notification · P0 Launch · size S

**Why.** The push is the moment the user returns; it should carry the result, not just an alert.

**How.**

1. Push: title "Your clip is ready", body the first 40 characters of the prompt, with the poster frame as the notification image.
2. Tapping opens RES-01 for that render.
3. In-app (if the app is open elsewhere): a toast with the thumbnail and **View**.

**What the best apps do (Mobbin, iOS).** Character AI promises a notification "to view your video creation" when you leave.

- [Character AI: notify when done](https://mobbin.com/screens/8fd8ac57-8ba7-4a18-b659-81f4d8dc0bc1?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Expo push with a mutable-content image (notification service extension) or a plain push in v1.

**Watch:** Push open rate

<a id="gen-03"></a>
#### GEN-03 · Failure & automatic refund · P0 Launch · size S

**Why.** Kling "took all my credits for both the original request and the edit" (2026-11-06); Adobe users report credits gone after errors (background). No app on Mobbin shows credits being returned.

**How.**

1. A failed render's tile and result screen say what happened in one line ("The video service timed out"), then "**6 seconds returned**".
2. **Try again** (free retry once with the same settings) and **Try Standard instead** if it was Best.
3. A ledger line: "+6 s · Refunded: service timed out".
4. If a provider declined on content: the reason in plain words (SAFE-02) and "No seconds used".

**What the best apps do (Mobbin, iOS).** TikTok shows "Couldn't generate" with no reason or cost. ElevenLabs shows an abuse error with an upsell. Both are what we do differently.

- [TikTok: "Couldn't generate" with no reason](https://mobbin.com/screens/053fc817-caad-4a11-bab2-e91d6137f4f4?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [ElevenLabs: block plus upsell (pattern to avoid)](https://mobbin.com/screens/029f68d6-8908-4448-8504-f6b879fd18fa?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Refund on `failed`, `cancelled`, `expired`, our 10-minute timeout, a download error, or an output shorter than half the requested length. Refunds are ledger entries, never edits to the charge.

**Watch:** Failure rate per model, time from failure to refund

### Result

Keep it, share it, or get the seconds back.

<a id="res-01"></a>
#### RES-01 · Result screen · P0 Launch · size M

**Why.** This is where the keep rate is decided. Grok keeps the prompt and settings on the result; Google Photos pairs Save and Share with a feedback pair.

**How.**

1. The clip loops full screen (tap for sound and pause). Top: close and "...".
2. Two big buttons: **Save** and **Share** (RES-02).
3. A row: the prompt (tap to expand), a chip "Standard · 6 s · 9:16", thumbs (RES-04).
4. Below: **Another take**, **Extend 4 s** (P1), **Use as reference** (RES-05).
5. A text link: "Not what you asked for? Get your 6 seconds back." (RES-03).
6. Image and Poster results have **Save**, **Share**, **Make it move**, **Edit** (EDT-01, EDT-02).

**States and edge cases.**

- Free result: a corner mark on the export only (not on screen), and a line "Exports from Free have a small mark."
- Miss already used or the clip already saved: the link reads "Refund window closed: you saved this clip".

**What the best apps do (Mobbin, iOS).** Google Photos: Save, Share, Refine and thumbs. Grok: the prompt with a "480p · 6s" chip, heart, regenerate, download and share. CapCut's agent adds next-step suggestions.

- [Google Photos: photo-to-video result](https://mobbin.com/screens/f3c3f6f8-66e2-44f2-837d-461657b1fe24?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Grok: video result with the prompt and settings](https://mobbin.com/screens/c6d4d8f6-9b0d-4d06-85a4-21122bb5048c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [CapCut: result with next steps in the agent](https://mobbin.com/screens/1cf44b6f-81df-438a-b12c-bb0fe4e93593?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- `expo-video` with looping; preload the next frame poster.

**Watch:** Keep rate

<a id="res-02"></a>
#### RES-02 · Save & share · P0 Launch · size S

**Why.** Dreamina adds a watermark to mobile downloads even on the top plan; the reviewer has to share to get around it (2026-10-15). Paid exports must be clean everywhere.

**How.**

1. **Save** writes to Photos (720p, or 1080p on Best) with a haptic and "Saved to Photos".
2. **Share** opens a row: TikTok, Instagram, Messages, Save, More (system sheet).
3. Free exports carry a small corner mark; the sheet says "Remove the mark with Plus".
4. The first share to TikTok shows a one-time tip: "Turn on TikTok's AI-generated label when you post."
5. Either action calls `POST /v1/renders/:id/keep`.

**What the best apps do (Mobbin, iOS).** Locket puts round share targets above Edit and Save; YouTube shows quality options with file sizes.

- [Locket: share targets above Save](https://mobbin.com/screens/143778c7-747e-434e-9994-bf16edaf60c7?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [YouTube: download quality with file sizes](https://mobbin.com/screens/517082c8-d4c5-445e-a6b6-f66749318344?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Grok: download and share on the result](https://mobbin.com/screens/c6d4d8f6-9b0d-4d06-85a4-21122bb5048c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- `expo-media-library` for Save, `expo-sharing` for the sheet. The server renders the watermarked file for Free with ffmpeg and writes "AI-generated" metadata on every export.

**Watch:** Shares per kept clip

<a id="res-03"></a>
#### RES-03 · "Not what I asked" refund · P0 Launch · size M

**Why.** The wedge's promise in one tap. PixVerse: "You still charge me credits for these awful results!" (2026-11-19). Google Flow support called non-refundable credits "working as intended" (2026-11-26).

**How.**

1. The link on RES-01 opens a sheet "What went wrong?" with five radio rows: Ignored my prompt · Weird motion or bodies · Looks different from the preview · Bad quality · Other (note field).
2. **Get 6 seconds back** (disabled until a reason is picked).
3. On submit: "6 seconds are back. 4 refunds left this month." The clip is marked "Refunded" and kept as a low-res watermarked reference in the idea.
4. Next step buttons: **Try again with a different take** and **Edit the prompt**.

**States and edge cases.**

- Rules: within 24 hours of ready, before Save, Share or full-quality download, and within the plan's monthly cap (Free 1 a week, Plus 5, Pro 15).
- Cap reached: "You've used this month's refunds. They reset on Dec 14." with a link to give feedback (RES-04).
- Abuse signals (same user refunds over 50% of renders for a week): cap drops to 1 and the user sees why.

**What the best apps do (Mobbin, iOS).** Acorns uses a four-reason sheet with a disabled Submit until one is chosen. No AI app on Mobbin refunds a delivered result.

- [Acorns: reasons sheet with Submit (structure only)](https://mobbin.com/screens/1b491c6f-c796-4ac8-b9c2-f5fa742c3e6b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- `POST /v1/renders/:id/miss`. Reasons feed model routing: if "not like the preview" is high for a model, switch the tier's default.

**Watch:** Miss rate per model and tier (guardrail: under 10% of rendered seconds)

<a id="res-04"></a>
#### RES-04 · Rate & report a result · P1 Parity · size S

**Why.** Thumbs give quality data per model even when the user keeps the clip. A report path is required for generated media that people share.

**How.**

1. Thumbs up or down on RES-01. Thumbs down opens a short reason sheet (same reasons as RES-03, no refund).
2. "..." → **Report** with reasons (sexual content, minor, real person without consent, hateful, other); the item is hidden from the user's library pending review if it is a minor or sexual report.

**What the best apps do (Mobbin, iOS).** Google Photos pairs thumbs with "Send feedback"; CapCut's toolbar has a Feedback action.

- [Google Photos: thumbs and Send feedback](https://mobbin.com/screens/f3c3f6f8-66e2-44f2-837d-461657b1fe24?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [CapCut: Feedback in the result toolbar](https://mobbin.com/screens/ad8e2146-70da-4bb5-a6af-d0848a76d28b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Acorns: reason sheet (structure only)](https://mobbin.com/screens/1b491c6f-c796-4ac8-b9c2-f5fa742c3e6b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- `POST /v1/reports`; reports page someone within 24 hours (email to the team in v1).

**Watch:** Thumbs-down rate per model, reports per 1,000 renders

<a id="res-05"></a>
#### RES-05 · Next steps: another take, extend, animate, HD · P1 Parity · size M

**Why.** Kept clips lead to more clips when the next step is one tap and priced. Meta AI offers Extend and Restyle on a result; Grok and Sora animate stills.

**How.**

1. **Another take · 6 s**: same still, new seed.
2. **Extend 4 s · 4 s**: continues from the last frame.
3. On stills and posters: **Make it move · 6 s**, **Make it HD · 3 previews**.
4. **Use as reference**: opens the composer with this result as a "Keep this subject" reference.

**What the best apps do (Mobbin, iOS).** Meta AI's toolbar: Lip sync, Music, Voice, Edit, Extend, Restyle. Sora's "Animate image" takes a photo and a motion prompt. Grok's play icon animates a still.

- [Meta AI: Extend and Restyle on a result](https://mobbin.com/screens/4a967f5f-1bef-4d51-b5ed-c8bb5652177c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Sora: animate image (flow)](https://mobbin.com/flows/f974de45-cc8b-49eb-8947-4464f2069ede?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Grok: animate a still with one tap](https://mobbin.com/screens/12a25220-4cf0-4f37-ba32-1c526c5149bf?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [CapCut: follow-up suggestions on a result](https://mobbin.com/screens/1cf44b6f-81df-438a-b12c-bb0fe4e93593?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Extend uses `previous_job_id` where the model supports it, else a new image-to-video job from the last frame (extract with ffmpeg), then concatenate on the server.

**Watch:** Renders per idea

### Edit

Fix a still before paying to animate it.

<a id="edt-01"></a>
#### EDT-01 · Brush edit · P1 Parity · size M

**Why.** Dreamina's "Smart Editing" adds or removes elements. Fixing one detail on a still is cheaper than rerolling it.

**How.**

1. **Edit** on a still or poster opens the canvas: paint a mask (red overlay), brush size slider, Erase, Undo, a magnifier under the finger.
2. A field "What should go here?" (empty means remove).
3. **Apply · 2 previews**. The result replaces the still with Undo available; the original stays in the idea.

**What the best apps do (Mobbin, iOS).** ChatGPT: "Draw over the area to remove" with a vertical size slider. CapCut: Brush and Erase with a size slider and Reset.

- [ChatGPT: remove area by drawing](https://mobbin.com/screens/2136a9fd-0a15-4292-aa3c-3af51b0cc93e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [CapCut: custom removal with brush and erase](https://mobbin.com/screens/0fce915d-55c0-45d7-b1d1-d9ce6565240e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Draw the mask with Skia, export a PNG at the image size, send to `POST /v1/edits`; the server calls `openai/gpt-image-2.6-flare` with the image as `input_references` and the mask as `markup`.

**Watch:** Edits per still, keep rate after an edit

<a id="edt-02"></a>
#### EDT-02 · Editable poster text · P1 Parity · size M

**Why.** Dreamina's "Poster Perfect" bakes text into the image; a typo means a reroll. Our test poster spelled the text right, but people change dates and names.

**How.**

1. On a poster, **Edit text** detects the headline area and lays an editable text layer over it (the generated text is painted out with EDT-01's remove).
2. Tap the text: edit, choose from 8 fonts, colour, size; drag and pinch to move and resize.
3. **Save** flattens on the server into a new poster; the editable version stays in the idea.

**What the best apps do (Mobbin, iOS).** Canva selects a text box on a poster with a "Text styles" sheet; CapCut has Fonts, Styles, Effects tabs.

- [Canva: text box and text styles on a poster](https://mobbin.com/screens/11532e13-1b67-4148-a0f5-cda29f4d89be?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [CapCut: text editor with font tabs](https://mobbin.com/screens/95a4b892-72a3-4518-82cf-119ba3a1a8aa?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Ask the planner for the headline text and its box when generating a poster; store it so EDT-02 knows where the text is. Compose with `sharp` on the server.

**Watch:** Posters exported

<a id="edt-03"></a>
#### EDT-03 · Upscale & export quality · P1 Parity · size S

**Why.** Paid users expect 1080p for posting; Dreamina's plans sell resolution.

**How.**

1. On a kept clip: **Export** row "720p · 12 MB" or "1080p · 28 MB (Plus) · 2 s".
2. For stills: **Make it HD · 3 previews** (2K).

**What the best apps do (Mobbin, iOS).** Riveo's export row states resolution, fps and size; YouTube lists sizes per quality; CapCut has Upscale in the result toolbar.

- [Riveo: export settings with size](https://mobbin.com/screens/4f7929da-15d3-40e0-8197-85cac5f81594?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [YouTube: quality rows with file sizes](https://mobbin.com/screens/517082c8-d4c5-445e-a6b6-f66749318344?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [CapCut: Upscale in the toolbar](https://mobbin.com/screens/ad8e2146-70da-4bb5-a6af-d0848a76d28b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- `black-forest-labs/flux-video-upscale` for video; `bytedance-seed/seedream-5-5` at 2K for stills.

**Watch:** 1080p exports per paid user

### Library

Everything you made, kept until you delete it, on every device.

<a id="lib-01"></a>
#### LIB-01 · Library · P0 Launch · size M

**Why.** Dreamina's libraries are split between mobile and web; CapCut shows AI images only for 30 days. Ours keeps everything, grouped by idea.

**How.**

1. Chips: All · Videos · Images · Posters · Favorites.
2. A three-column grid, newest first. Videos show duration; status dots for "Rendering" and "Refunded".
3. Group by idea: tapping a tile opens the idea (its previews, takes and the kept clip).
4. Search by prompt text.

**States and edge cases.**

- Rendering items appear at once with a progress ring.
- Offline: cached grid, "Showing what's on this phone".

**What the best apps do (Mobbin, iOS).** ChatGPT's library has type chips, a grid and a search pill.

- [ChatGPT: library with chips and search](https://mobbin.com/screens/040a4a3a-8d7b-40f3-81c5-142d8f43cce0?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- `GET /v1/library` with cursor paging; thumbnails via `expo-image` with disk cache; mirror rows in `expo-sqlite`.

**Watch:** Library opens per week

<a id="lib-02"></a>
#### LIB-02 · Item details & reuse · P0 Launch · size S

**Why.** The ledger tells you what you spent; the item tells you what you got for it. Reusing a prompt is the cheapest way to make a series.

**How.**

1. "..." → **Details**: prompt (Copy, Reuse), exact prompt sent, tier, length, shape, model, date, "Cost: 6 s" and any refund ("Refunded 6 s · Not like the preview").
2. **Reuse** opens the composer with the prompt, settings and the same still as a reference.

**What the best apps do (Mobbin, iOS).** Wabi shows the prompt in a card with Edit; ElevenLabs confirms copy with a toast; CapCut's older screen warns that images vanish after 30 days.

- [Wabi: prompt card with Edit](https://mobbin.com/screens/bcd7962d-da4c-4cc7-a0ea-16f4d05f2d59?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [ElevenLabs: "Prompt successfully copied"](https://mobbin.com/screens/550d019f-31ac-40e6-b38f-7cc7d81c9349?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [CapCut: "Only images generated within the last 30 days" (contrast)](https://mobbin.com/screens/ad8e2146-70da-4bb5-a6af-d0848a76d28b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Watch:** Ideas started from the library

<a id="lib-03"></a>
#### LIB-03 · First-run empty states · P0 Launch · size S

**Why.** Empty screens should lead back to the free first idea.

**How.**

1. Library empty: three example clips with "Make your first clip. Previews are free." and **Start**.
2. Favorites empty: "Tap the heart on anything you love."
3. Ideas tab before the feed loads: skeleton cards.

**What the best apps do (Mobbin, iOS).** ElevenLabs: "Nothing here yet / Start creating now". CapCut: "Your projects will appear here. Start creating now."

- [ElevenLabs: "Nothing here yet" (flow)](https://mobbin.com/flows/0da3c00f-4284-4f7f-9be2-8715b551fc77?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [CapCut: empty projects on the home (flow)](https://mobbin.com/flows/9d3bcbd5-5d50-4575-ada6-bca52e7b4833?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Watch:** Empty-state CTA tap rate

<a id="lib-04"></a>
#### LIB-04 · Select, favorite & delete · P1 Parity · size S

**How.**

1. **Select** in the header; tap tiles; a bar with Save, Share, Favorite, Delete.
2. Delete asks once; deleted items stay in "Recently deleted" for 30 days.

**What the best apps do (Mobbin, iOS).** TikTok's picker has a "Select multiple" toggle and hearts on tiles.

- [TikTok: "Select multiple" with hearts](https://mobbin.com/screens/1a9a739c-dea3-470e-b6c9-c1246eb7eb9a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Watch:** Bulk saves

### Inspiration

Starting points that teach good prompts, without a social feed.

<a id="ins-01"></a>
#### INS-01 · Ideas gallery with "Use this prompt" · P1 Parity · size M

**Why.** Dreamina's community feed is where reviewers met harassment and asked for a block button (2026-10-18). A curated gallery gives the inspiration without the moderation load.

**How.**

1. Ideas tab: a two-column masonry grid of our own examples with tags (Pets, Memes, Posters, Cinematic, Cartoons, Food).
2. Tap: full screen with the prompt and settings, **Use this prompt** (fills the composer) and **Animate my photo like this** where it applies.
3. Weekly refresh of 30 new examples.

**What the best apps do (Mobbin, iOS).** Google Arts & Culture shows the prompt as editable tokens with Remix. Grok's home mixes templates and a feed.

- [Google Arts & Culture: ArtRemix with the prompt shown](https://mobbin.com/screens/1140ef34-2aec-4055-8bfc-9c8c656b1e81?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Grok: templates and feed on the home](https://mobbin.com/screens/933b4b64-7399-4913-ad89-6bb0bfee938b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Examples are rendered by us with the same pipeline and stored with their prompt and settings; `GET /v1/inspiration`.

**Watch:** Ideas started from Ideas

<a id="ins-02"></a>
#### INS-02 · Templates · P1 Parity · size M

**Why.** Template apps (HUBX, PixVerse, Pika) earn by turning a photo into a trend in one tap. A HUBX reviewer was upset when pet and kid templates disappeared (2026-11-04).

**How.**

1. A "Templates" row at the top of Ideas: looping demos with a title ("Pet chef", "Snow globe", "Comic panel").
2. Detail: the demo full screen, "Needs 1 photo · 6 s · uses 6 seconds", **Use**.
3. Use: photo picker (SAFE-01 rules), preflight, render. No previews needed (the template is the look).

**What the best apps do (Mobbin, iOS).** Riveo shows a full-screen demo with Use Template; Shopee states what the template needs ("1 photo(s)/video(s)").

- [Riveo: template detail with Use Template](https://mobbin.com/screens/91293603-676f-4e71-a673-f9cb74bc4945?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Shopee: template with what it needs](https://mobbin.com/screens/edfe2443-4f87-4e34-a23f-1da45274d403?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Grok: "Create from template" carousel](https://mobbin.com/screens/933b4b64-7399-4913-ad89-6bb0bfee938b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- A template is a server record: prompt with slots, tier, length, model and a demo.

**Watch:** Template renders, keep rate on templates

### Seconds & plans

Make money visible: what you have, what you spent, what renews.

<a id="pay-01"></a>
#### PAY-01 · Seconds & ledger · P0 Launch · size M

**Why.** Dreamina reviewers could not see what they paid for or find cancel (Trustpilot, November). A ledger is the proof behind the promise.

**How.**

1. Seconds screen (from the seconds pill or Me): the big number "142 seconds", then three rows: "Free today 4 s · refreshes in 5 h", "Plus 120 of 150 · resets Dec 14", "Bought 18 · never expire", and "Used in this order: free, plan, bought."
2. Previews the same way.
3. Plan card (PAY-03) and **Get more seconds** (PAY-02).
4. Ledger: one row per event with a thumbnail, label and amount ("Dog chef · Standard 6 s · -6 s", "Refund · Not like the preview · +6 s", "Plus renewal · +150 s", "Pack · +120 s").

**What the best apps do (Mobbin, iOS).** Manus splits credits by source and lists every task's cost. Perplexity shows renewal date, sources and usage by type. Ahead says which balance is used first.

- [Manus: credits by source and a per-task ledger](https://mobbin.com/screens/b3d70466-76e7-4b79-8826-062591d623d6?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Perplexity: usage by type with renewal info](https://mobbin.com/screens/701331f1-0613-4b0a-9630-afbe8883e1fd?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Ahead: daily usage first, then credits](https://mobbin.com/screens/dbee17fb-d099-432f-b798-8b920cc8a92c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Balances are sums over `ledger_entry` by bucket with expiry; never store a mutable balance without its entries.

**Watch:** Billing tickets per 1,000 payers

<a id="pay-02"></a>
#### PAY-02 · Top-up sheet · P0 Launch · size S

**Why.** When a render needs more than the balance, the fix should be one sheet that shows the exact shortfall.

**How.**

1. Sheet: "You need 4 more seconds for this clip."
2. Three packs: 40 s $4.99 · 120 s $12.99 (marked "Best value") · 300 s $29.99. "Seconds you buy never expire."
3. On Free: a Plus card above the packs ("150 seconds every month for $14.99").
4. After purchase: back to the composer with the button ready.

**What the best apps do (Mobbin, iOS).** Riveo shows the requirement, the balance and refill packs; BitePal names the exact shortfall; Replika sells packs in videos.

- [Riveo: requirement, balance and packs](https://mobbin.com/screens/cb027d86-017a-4aec-9edd-786396673bc0?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [BitePal: "You need +95 coins" (structure only)](https://mobbin.com/screens/966b9ef8-f4f9-4469-8711-daf12ad8ad96?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Coffee Meets Bagel: two packs with savings (structure only)](https://mobbin.com/screens/e6891359-8605-48b8-b7bb-e5ba45b0e9f6?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Replika: packs named in videos](https://mobbin.com/screens/7f976de3-1ae2-49b4-83b9-aa546553fe07?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- RevenueCat offering `topup`; credit on the `NON_RENEWING_PURCHASE` webhook; show the new balance only after the server confirms.

**Watch:** Top-up conversion when short

<a id="pay-03"></a>
#### PAY-03 · Manage & cancel plan · P0 Launch · size S

**Why.** "cant find my account tab anywhere ! cant cancel subscription" (Trustpilot, 2026-11-27, two reviews) and "charged another $15 ... without ... notification" (2026-11-14).

**How.**

1. Plan card on the Seconds screen and in Me: plan, price, "Renews Dec 14 for $14.99", what renews ("150 seconds, 400 previews").
2. **Manage or cancel** opens Apple's subscription sheet directly.
3. Cancelled state: "Plus ends Dec 14. Your seconds stay until then. Bought seconds never expire."
4. A push 2 days before an annual renewal: "Your Plus year renews on Jan 3 for $99.99."

**What the best apps do (Mobbin, iOS).** Babbel goes Settings → Manage subscription → the system sheet with the renewal sentence. Happier shows period, type and dates in one card.

- [Babbel: manage and cancel (flow)](https://mobbin.com/flows/64873d99-94eb-4d08-b5f7-51665d171b43?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Happier Meditation: subscription details card (flow)](https://mobbin.com/flows/4d8fac02-1faa-473a-99e2-a0908265e7d8?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Finimize: Manage subscription in the account list (flow)](https://mobbin.com/flows/6fd7d261-1880-441f-a0ae-598b7d0483a8?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- `Purchases.showManageSubscriptions()`; plan state from `/v1/me` (server, from webhooks), not from the device cache.

**Watch:** Refund requests to Apple (lower is better)

<a id="pay-04"></a>
#### PAY-04 · Free daily allowance · P0 Launch · size S

**Why.** Dreamina's free tier is about one clip a day and its reviewer wants more; another says daily credits "never" went up after claiming (2026-09-12). Ours refreshes by itself and is spent on a clip the user already picked.

**How.**

1. Pill on Create: "Free today: 4 s · 8 previews". At zero: "Free again in 5 h" and a Plus link.
2. Refresh at local midnight, no claim button.
3. First-day bonus: the first idea's previews do not count against the 8.

**What the best apps do (Mobbin, iOS).** Ahead shows "Daily included usage 94% remaining · Refreshes in 2 hours". CapCut toasts "150 free credits ... Use them before they expire".

- [Ahead: daily usage with a refresh countdown](https://mobbin.com/screens/dbee17fb-d099-432f-b798-8b920cc8a92c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [CapCut: free credits toast (flow)](https://mobbin.com/flows/c4c31281-375e-4cb1-8094-264d7273ae8d?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- A daily `free_grant` ledger entry created lazily on the first request of the day (user's time zone from the device); remote-config caps.

**Watch:** Day-2 and day-7 return

### Safety

Say the rules before the upload and the reason before the charge.

<a id="safe-01"></a>
#### SAFE-01 · Photo rules & consent · P0 Launch · size S

**Why.** PixVerse reviewers upload their children's photos and get "not compliant" after paying (2026-11-19). Dreamina blocks realistic faces outright. We state the rules once, before the first upload.

**How.**

1. Before the first photo: a sheet "Before you add photos" with four lines: "Your photos, or ones you have permission to use" · "No one under 18" · "No nudity" · "Real people only with their consent". **I agree** and **Not now**.
2. Stored with a version and timestamp (`POST /v1/consents`); shown again when the rules change.
3. A link "What we don't make" in Me, Help.

**What the best apps do (Mobbin, iOS).** CapCut lists responsibilities before upload; YouTube shows a one-paragraph responsibility notice; MacroFactor gives bullet tips including "Avoid including photos of other people".

- [CapCut: upload terms before AI features](https://mobbin.com/screens/757b8736-ddfd-44bc-ab58-793cc0045d7f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [YouTube: "You're responsible for the content"](https://mobbin.com/screens/f7b37979-69f4-4d89-823c-4d067621ef6c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [MacroFactor: short photo rules (structure only)](https://mobbin.com/screens/ba123d07-7dc0-469f-ad8a-e02a4e660623?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [YouTube: "Only use photos of others with their permission"](https://mobbin.com/screens/f00f9716-3664-4030-8ef2-ae5669206a8e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Minors are a hard decline in preflight for any edit that sexualises, undresses or depicts violence; consult counsel on animating photos of minors at all before launch.

**Watch:** Uploads declined after consent (lower is better)

<a id="safe-02"></a>
#### SAFE-02 · Declined with a reason · P0 Launch · size S

**Why.** "suspicious activity can't create at this time" with no reply (Dreamina, 2026-09-02); "Couldn't generate due to unusual activity" on a paid plan (2026-11-25). A block without a reason reads as theft when money is involved.

**How.**

1. Request-level declines (PRV-04, GEN-03): the rule in one sentence, "No seconds used", up to two edits that would pass.
2. Account-level holds (abuse signals): a status screen in Me: "Creating is paused until Dec 2" with the reason ("Many refunds in a short time"), what still works (library, exports), and **Contact us** with a 48-hour reply promise. Unused seconds are never removed by a hold.

**What the best apps do (Mobbin, iOS).** Google Arts & Culture explains and offers alternatives; TikTok's "Account check" lists restricted items and why. ElevenLabs' abuse error with an upsell is what not to do.

- [Google Arts & Culture: explain and offer next steps](https://mobbin.com/screens/d4260145-ba1f-458d-9d72-dcaab86d4834?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [TikTok: account check with the restriction listed](https://mobbin.com/screens/e9c9ec82-ed60-4f3a-8428-9f9602fcd705?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [ElevenLabs: abuse block with an upsell (pattern to avoid)](https://mobbin.com/screens/029f68d6-8908-4448-8504-f6b879fd18fa?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Watch:** Declines that end in an edited, allowed request

### Account

<a id="acc-01"></a>
#### ACC-01 · Me, settings & help · P0 Launch · size S

**How.**

1. Me: account row (signed in or "Sign in to sync"), Seconds and plan, Notifications, Data (ACC-02), Help, Terms, Privacy, version.
2. Help: short FAQ (what previews are, how refunds work, what we don't make, how to cancel) and **Contact us** (form with the user id and last render id attached; reply within 48 hours).

**What the best apps do (Mobbin, iOS).** Finimize's account list keeps Manage subscription, Help Center and Report a Bug together; Perplexity's account page keeps Manage subscription next to data controls.

- [Finimize: account list with Manage subscription (flow)](https://mobbin.com/flows/6fd7d261-1880-441f-a0ae-598b7d0483a8?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Perplexity: account with subscription and data options](https://mobbin.com/screens/c023e009-ad50-4c91-b735-9eef21544192?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Watch:** Tickets per 1,000 users

<a id="acc-02"></a>
#### ACC-02 · Data controls & delete account · P0 Launch · size S

**Why.** App Review requires in-app account deletion. Dreamina's privacy label declares location and identifiers used for tracking; ours can be simpler and say so.

**How.**

1. Data: "Use my creations to improve Proofreel" (off by default), **Download my data** (emailed zip of creations and ledger), **Delete all creations**, **Delete account**.
2. Delete account: what happens ("Your clips and unused seconds are deleted. Cancel your Plus subscription in Apple's settings to stop billing." with a button to that sheet), type DELETE to confirm, "Deletion scheduled. Done within 30 days."

**What the best apps do (Mobbin, iOS).** Grok's data controls list deletions separately and confirm the schedule; Sora explains what each deletion removes.

- [Grok: data controls and scheduled deletion](https://mobbin.com/screens/1dad1418-043f-48a6-a017-6561e930cdf3?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Perplexity: data retention toggle and delete account](https://mobbin.com/screens/c023e009-ad50-4c91-b735-9eef21544192?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Sora: what each deletion removes](https://mobbin.com/screens/00aa6949-110a-415f-b678-478fb221f779?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- No third-party ad or tracking SDKs; the privacy label should declare no tracking.

**Watch:** none

### Growth

<a id="gro-01"></a>
#### GRO-01 · Invite: give 20 s, get 20 s · P2 Edge · size S

**Why.** Dreamina rewards co-star invites with free generations (US only, per its US post). A seconds-for-seconds invite fits our unit.

**How.**

1. Me → Invite: "Give 20 seconds, get 20 seconds when your friend makes their first clip. Up to 200 seconds a month." Link with **Copy** and **Share**, and "Earned so far: 40 s".

**What the best apps do (Mobbin, iOS).** Manus gives credits to both sides with an invitation history; Fable states a monthly limit in the terms line.

- [Manus: invite to get credits with history](https://mobbin.com/screens/679a5e09-2b3a-4efd-82a9-3f8e0ae3ce13?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Fable: give $5, get $5 with a monthly limit](https://mobbin.com/screens/fc4ee19b-f6e7-4943-a456-96e0d5ef806a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Watch:** Invites sent, invited installs

<a id="gro-02"></a>
#### GRO-02 · Public share page · P2 Edge · size M

**How.**

1. "Share link" on a kept clip creates a page with the clip, its prompt (optional), "Made with Proofreel" and an App Store button; **Stop sharing** removes it.

**What the best apps do (Mobbin, iOS).** No Mobbin search was run for this flow; it is a server-rendered web page.

**Watch:** Installs from shared links

### Characters & stories

<a id="cast-01"></a>
#### CAST-01 · Saved characters · P2 Edge · size L

**Why.** A Dreamina reviewer wants "a character feature like Sora" (2026-11-04); Sora is gone and Dreamina's Cast fills the gap. A HN builder calls keeping characters consistent "a Herculean struggle" (2026-11-24). We add it once the core is trusted, with consent rules.

**How.**

1. Me → Characters → **New**: pick 3 to 6 images of the same character (generated characters and pets first; a real adult only with a consent step and a live selfie check), a name and "Who can use this: Only me".
2. In the composer, characters appear as chips above the field; picking one adds its images as "Keep this subject" references.
3. Edit or delete a character at any time; deleting removes its images from future renders.

**What the best apps do (Mobbin, iOS).** Sora's cameo flow captures the face with head movements, sets "Who can use this" and shows a Cameos row in the composer. YouTube offers "Make a video with my avatar" with a permission line.

- [Sora: creating a cameo (flow)](https://mobbin.com/flows/f29633d8-7356-4c8c-83f4-4ba634fc25f5?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [Sora: cameos in the create screen (flow)](https://mobbin.com/flows/f974de45-cc8b-49eb-8947-4464f2069ede?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)
- [YouTube: "Make a video with my avatar"](https://mobbin.com/screens/f00f9716-3664-4030-8ef2-ae5669206a8e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Build notes.**

- Route character renders to `bytedance/seedance-2.0` or `-2.5` with `input_references` (strong consistency) for non-photoreal characters; real faces go to a model that accepts them, after consent.

**Watch:** Renders with a character, keep rate

<a id="cast-02"></a>
#### CAST-02 · Short story (2 to 4 shots) · P2 Edge · size L

**How.**

1. **Story** mode: two to four shot cards in a row, each with a prompt; each gets PRV-01 previews; the user picks one still per shot.
2. **Make the story · 24 s** renders each shot (same character references) and joins them with a cut; reorder by drag.

**What the best apps do (Mobbin, iOS).** Instagram reorders clips by drag with durations shown. No iOS app on Mobbin showed a storyboard of AI shots.

- [Instagram: drag to reorder clips](https://mobbin.com/screens/91105a8f-b74f-493e-b8ee-a1a9dfe0a6ae?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)

**Watch:** Stories finished

## Data model

Server-side Postgres is the source of truth (balances and media must sync). The app mirrors the library and ledger in `expo-sqlite` for offline reading.

| Entity | Key fields | Notes |
|---|---|---|
| `user` | id, created_at, apple_sub, google_sub, email, plan (free, plus, pro), plan_renews_at, rc_app_user_id, tz, hold_until, hold_reason | Anonymous first; merged on sign-in |
| `device` | id, user_id, devicecheck_hash, expo_push_token, created_at | Free-tier caps per device |
| `ledger_entry` | id, user_id, at, kind (free_grant, plan_grant, purchase, charge, refund, expire, referral, adjust), bucket (free, plan, purchased), seconds, previews, expires_at, ref_type, ref_id, label, store_txn_id | Balance = sum by bucket of unexpired entries; idempotent on store_txn_id |
| `quote` | id, user_id, kind, tier, duration_s, aspect, audio, seconds, previews, expires_at | Charged amount must equal the quote |
| `idea` | id, user_id, mode, prompt, prompt_sent, aspect, style_chips, motion_prompt, created_at | Groups previews and renders |
| `preview` | id, idea_id, version, idx, frame_prompt, model, asset_id, cost_usd, status | Re-rolls add versions |
| `render` | id, user_id, idea_id, preview_id, source_asset_id, parent_render_id, tier, duration_s, aspect, audio, model, seed, provider_job_id, status, stage, progress, charged_seconds, cost_usd, video_asset_id, poster_asset_id, error_code, kept_at, refunded_at, refund_reason, created_at, finished_at | `kept_at` closes the miss window |
| `asset` | id, user_id, kind (upload, preview, image, poster, video, export), storage_key, w, h, duration_ms, bytes, watermarked, created_at | Copied from OpenRouter at once |
| `miss_claim` | id, render_id, reason, note, seconds, created_at | Counts against the monthly cap |
| `consent` | user_id, kind, version, accepted_at | Photo rules, character consent |
| `report` | id, user_id, asset_id, reason, note, status | Reviewed within 24 h |
| `inspiration_item`, `template` | id, media, prompt, settings, tags, active | Curated by us |
| `character` (P2) | id, user_id, name, asset_ids, consent_id, visibility | Only me in v1 |

## Tech notes

- **OpenRouter images.** `POST https://openrouter.ai/api/v1/images` with `{ model, prompt, aspect_ratio, resolution, input_references?, response_format: 'url' }` returns `{ data: [{ url, media_type }], usage: { cost } }`. The URL redirects (302) to signed storage and expires within 24 hours: fetch with redirects followed and copy to our bucket.
- **OpenRouter videos.** `POST /api/v1/videos` with `{ model, prompt, duration, resolution, aspect_ratio, generate_audio, frame_images?, seed?, callback_url }` returns `{ id, polling_url, status: 'pending' }`. Poll `polling_url` (statuses `pending`, `in_progress`, `completed`, `failed`, `cancelled`, `expired`; `status_detail` and `progress` while running). Download `GET /api/v1/videos/{id}/content?index=0` with the API key. `usage.cost` arrives on completion; store it on the render. Validate duration, resolution and aspect against `GET /api/v1/videos/models` at boot (unsupported values return 400).
- **Measured on 2026-11-28 from this container:** FLUX.3 Klein preview 6.9 s / $0.009; Gemini 3.1 Flash Lite Image via chat completions 4.5 s / $0.034 (base64 in `message.images`); Seedream 5.0 Flash poster 16.7 s / $0.018; Seedance 2.0 Mini 4 s 480p text-to-video 94 s / $0.142; Grok Imagine Video 1.5 Lite 3 s 480p image-to-video from a base64 first frame 27 s / $0.07; `gpt-6-luna` frame plan 5.1 s / $0.0002.
- **Node behind the proxy.** As in `/server/README.md`, start Node with `NODE_USE_ENV_PROXY=1` in this kind of container so `fetch` uses `HTTPS_PROXY`.
- **Worker.** A Postgres-backed job queue (for example `pg-boss`) runs submit, poll, download, watermark, store and notify; each step is idempotent so a crash resumes.
- **Watermark and metadata.** ffmpeg overlay for Free exports; write "AI-generated" metadata (XMP or C2PA) on all exports.
- **Purchases.** `react-native-purchases`; the server trusts RevenueCat webhooks (verify the authorization header) and grants into the ledger.
- **Analytics events.** `onboarding_answer`, `previews_requested`, `preview_tile_ready`, `preview_selected`, `quote_shown`, `preflight_result`, `render_started`, `render_ready`, `render_failed`, `render_kept`, `miss_claimed`, `paywall_viewed`, `purchase_completed`, `topup_completed`. Keep rate = `render_kept` within 24 h / `render_ready`.

## Risks and decisions

| Risk or decision | Why it matters | Recommendation |
|---|---|---|
| Free tier cost | About $0.19 per fully active free user per day (8 previews + 4 s) | Launch with it; cap by device; cut free seconds to weekly if free cost passes 25% of revenue |
| Miss refunds | The promise can be gamed | Only before keep, within 24 h, monthly caps, abuse signals that lower the cap with a visible reason |
| Standard model quality | Grok Imagine 1.5 Lite is cheapest but untested at 720p for quality | 20-prompt bake-off against Veo 3.1 Lite and Seedance 2.0 Mini before launch; keep the map in config |
| Real faces and minors | Seedance blocks realistic faces; minors are a legal and safety line | Preflight routing, consent sheet, hard declines for sexual or violent edits of real people and any minor; counsel review |
| Seconds as a unit | Different tiers cost us differently | Best costs 3 per second and says so on the button |
| Hard vs soft paywall | Dreamina is free-first; template apps hard-paywall | Free-first with the paywall after the first kept clip; test a stricter variant later |
| OpenAI direct | Not reachable with the right key from this container; no OpenAI video exists | Use OpenAI image models through OpenRouter only |
| AI disclosure | Platforms and some US states require AI labels | Invisible provider marks kept, metadata on exports, TikTok label tip; legal check |
| Social features | Feeds bring harassment and moderation load | No public feed at launch; curated Ideas only |

## How this was researched

- **Mobbin MCP, iOS (plus web for the Mobbin check).** 35 searches: 6 for the Mobbin check (Dreamina and CapCut on iOS and web, Dreamina flows, Sora cameo), then 29 across onboarding, paywall, create, previews, progress, results, failure, credits, top-up, ledger, safety, editing, library, inspiration, templates, settings, invites and characters. Dreamina is not on Mobbin; CapCut and Sora are. 78 references from 37 apps are saved to the collection with flow IDs as comments. A burst of comment calls hit "Too Many Requests" once; they were retried later and all 78 comments were posted.
- **Dreamina.** App Store listing, version history, privacy label, screenshots and 10 reviews; Trustpilot; Dreamina's own X posts and help page; third-party pricing write-ups (marked as such).
- **Competitors.** Eight App Store listings with prices and recent reviews (see [competitors.md](competitors.md)).
- **Last 30 days.** App Store reviews, Trustpilot, Hacker News, web search; no Reddit (blocked here). See [last-30-days.md](last-30-days.md).
- **Providers.** OpenRouter's `/api/v1/models`, `/api/v1/videos/models`, `/api/v1/images/models` and endpoint pricing, read on 2026-11-28; six paid test calls ($0.27 total), covering both the dedicated media endpoints and chat-completions image output. OpenAI's API returned 401 from this container (the proxy injects an OpenRouter key).
- **Limits.** Mobbin shows static screens, so motion, timing and App Review outcomes can't be seen. No source showed Dreamina's own onboarding or paywall screens. Third-party pricing for Dreamina's credits was not verified in the app.
