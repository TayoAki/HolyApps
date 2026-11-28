# Proofreel

An AI image and video app for iOS and Android that competes with Dreamina. Describe an idea, get four still previews for free, pick the shot, see the exact price on the button, and turn that still into a short clip. Working name **Proofreel**, slug `studio`, bundle id `com.holyapps.studio`.

**The wedge in one line: no wasted video credits.** Free still previews come before a single video second is spent, the price is on the button, a preflight explains a block in plain words before charging, and a miss or a failure gives the seconds back, visible in a ledger.

The research behind every screen is in [`docs/research/`](docs/research/) (start with [`wedge.md`](docs/research/wedge.md) and [`flow-spec.md`](docs/research/flow-spec.md)). Flow IDs such as `PRV-04` in code comments refer to the spec.

## Folder map

```
apps/studio/
  mobile/     Expo SDK 58 app (expo-router, TypeScript, zustand, expo-sqlite)
    app/        screens: (tabs) Create · Ideas · Library · Me, onboarding, previews, render, paywall, …
    src/        api (client + contract), components, lib (pricing labels, SSE), services, store, theme, ui
  server/     Node 22 API (Hono, zod, node:sqlite, ffmpeg, OpenRouter) — see server/README.md
  docs/       research/ (the spec) and screenshots/
```

## Run it

**Server** (port 8802; the mock provider needs no keys):

```bash
cd server && npm install && cp .env.example .env && npm run dev
```

**App on a phone** (development build; Expo Go can't do purchases, Sign in with Apple or push):

```bash
cd mobile && npm install
EXPO_PUBLIC_API_URL=http://<your-computer's-LAN-IP>:8802 npx expo run:ios     # or run:android
```

**App in a browser** (how it was tested here):

```bash
cd mobile
EXPO_PUBLIC_API_URL=http://localhost:8802 npx expo export --platform web --output-dir dist
# serve dist/ with any static server that sends COEP/COOP headers (expo-sqlite's web build needs them):
#   Cross-Origin-Embedder-Policy: credentialless   Cross-Origin-Opener-Policy: same-origin
# and falls back to index.html for unknown paths; then open http://localhost:8812
```

`npx expo start --web` also works for quick UI work (the Metro config adds those headers).

| Command | Where | What it does |
|---|---|---|
| `npm test` | mobile | Jest: pricing labels on the button, preview stream parser, formatting (10 tests) |
| `npm test` | server | Vitest: ledger rules, webhooks, providers, auth, every route (78 tests) |
| `npm run typecheck` | both | TypeScript, no emit |
| `npm run smoke` | server | End-to-end against a running server (real money with `GEN_PROVIDER=openrouter`) |

## Configuration

App (`.env.local` or the EAS build profile):

| Variable | Default | What it does |
|---|---|---|
| `EXPO_PUBLIC_API_URL` | `http://localhost:8802` | API server |
| `EXPO_PUBLIC_RC_IOS_KEY`, `EXPO_PUBLIC_RC_ANDROID_KEY` | empty | RevenueCat public SDK keys. Empty in a debug build means sandbox mode |
| `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`, `…_ANDROID_…`, `…_WEB_…` | empty | Google sign-in. Empty shows "not set up in this build" |
| `IOS_BUNDLE_ID`, `ANDROID_PACKAGE` | `com.holyapps.studio` | Store identifiers (`app.config.ts`) |

Server: every variable is in [`server/.env.example`](server/.env.example) with comments; the important ones are `GEN_PROVIDER` (`mock` or `openrouter`), `OPENROUTER_API_KEY`, `OPENROUTER_DAILY_USD_CAP`, `REVENUECAT_WEBHOOK_AUTH`, `AUTH_SECRET`, `PUBLIC_BASE_URL`, `DATA_DIR`, and the `MODEL_*` ids.

**Sandbox purchases.** In a debug build with no RevenueCat key, and always in the web preview, the paywall and top-up sheet show sample prices (Plus $14.99/month or $99.99/year, Pro $34.99/month, packs $4.99/$12.99/$29.99) and "buying" calls the server's sandbox endpoint, which runs the same grant code as the RevenueCat webhook, so the balance and ledger update for real. The plan card offers sandbox cancel, renew, end and payment-problem actions. Release builds on a phone never do this, and the server endpoint is off when `NODE_ENV=production`.

**RevenueCat setup the code expects.** Entitlements `plus` and `pro`. Offering `default` with packages `$rc_monthly` (`com.holyapps.studio.plus.monthly`), `$rc_annual` (`com.holyapps.studio.plus.annual`) and `pro_monthly` (`com.holyapps.studio.pro.monthly`); offering `topup` with `com.holyapps.studio.seconds.40`, `.seconds.120`, `.seconds.300`. App user id = our user id. A webhook to `/v1/webhooks/revenuecat` with an Authorization value equal to `REVENUECAT_WEBHOOK_AUTH`. No free trial (Free is the trial).

## Offline and server

| Works offline | Needs the server |
|---|---|
| The last known balance (greyed with "You're offline"), the cached library grid ("Showing what's on this phone"), the cached ledger, the composer draft (saved on every keystroke), settings | Previews, quotes, preflight, renders, edits, prompt help, purchases, sign-in, Ideas, refunds, reports |

When offline the priced button reads "You're offline" and is disabled: nothing is queued, so nothing is charged later.

## Flows

P0 is the launch bar; all 31 are built and were driven in a browser against the server.

| Flow | Name | Status | Where |
|---|---|---|---|
| ACT-01 | Welcome & promise | Built (four real previews appear, one is picked and plays its real clip; static with Reduce Motion) | `app/onboarding/index.tsx` |
| ACT-02 | "What do you want to make first?" | Built | `app/onboarding/question.tsx` |
| ACT-03 | Free first idea | Built (first set on us, a free 4 s clip, the light "Want more like this?" sheet after the first save) | Create → previews → render |
| ACT-04 | Paywall in seconds and previews | Built (numbers from the server's plan table, visible "Keep using Free") | `app/paywall.tsx` |
| ACT-05 | Sign in & sync | Built (email code works end to end; Apple and Google verified on the server against their keys; merge moves clips, bought seconds and plan) | `app/signin.tsx`, `server/src/services/users.ts` |
| ACT-06 | Notification ask at the first render | Built (web shows "works in the iPhone and Android app") | `app/render/[id].tsx` |
| CRE-01 | Create home | Built | `app/(tabs)/index.tsx` |
| CRE-02 | Composer | Built (2,000 characters, counter after 1,500, draft saved, "Skip previews") | `app/(tabs)/index.tsx` |
| CRE-03 | Quality, length, shape & sound | Built (locks by plan, live price) | `app/settings-sheet.tsx` |
| CRE-04 | Reference photos & "Animate a photo" | Built (upload by signed PUT, roles, first frame) | `app/(tabs)/index.tsx`, `src/services/photos.ts` |
| CRE-06 | Price on the button | Built (breakdown with model and exact prompt, confirm over 25%, top-up when short) | `src/components/RenderFlow.tsx`, `src/lib/price.ts` |
| PRV-01 | Four still previews | Built (streamed over SSE, failed tiles refunded) | `app/previews/[ideaId].tsx` |
| PRV-02 | Pick, tweak or re-roll one | Built (re-roll one, "Change this one", "More like this", "What moves?", every version kept) | `app/previews/[ideaId].tsx` |
| PRV-04 | Preflight before charging | Built (rules in code + GPT-6 Luna with image input; reroute and decline sheets) | `src/components/RenderFlow.tsx`, `server/src/services/quotes.ts` |
| GEN-01 | Render progress & background | Built (still with slow zoom, stage, %, ETA, Leave, Cancel while queued, running pill, Library badge) | `app/render/[id].tsx`, `src/components/RenderWatcher.tsx` |
| GEN-02 | Ready notification | Built (Expo push from the server with a deep link; in-app toast with View) | `server/src/push/expo.ts` |
| GEN-03 | Failure & automatic refund | Built (reason, "4 seconds returned", ledger line, one free retry) | `app/render/[id].tsx` |
| RES-01 | Result screen | Built | `app/render/[id].tsx`, `app/image/[id].tsx` |
| RES-02 | Save & share | Built (marked export on Free, share targets, TikTok AI-label tip) | `src/services/media.ts` |
| RES-03 | "Not what I asked" refund | Built (reasons, caps, 24 h window, closed by save/share) | `app/render/[id].tsx` |
| LIB-01 | Library | Built | `app/(tabs)/library.tsx`, `app/idea/[id].tsx` |
| LIB-02 | Item details & reuse | Built | `app/item/[id].tsx` |
| LIB-03 | First-run empty states | Built | Library, Favorites, Ideas skeletons |
| PAY-01 | Seconds & ledger | Built | `app/seconds.tsx` |
| PAY-02 | Top-up sheet | Built (exact shortfall, Plus card on Free) | `app/topup.tsx` |
| PAY-03 | Manage & cancel plan | Built (store sheet; sandbox actions) | `src/components/PlanCard.tsx` |
| PAY-04 | Free daily allowance | Built (lazy grant at local midnight, one per phone, first-day bonus) | server ledger, Create pills |
| SAFE-01 | Photo rules & consent | Built (versioned, stored) | `app/photo-rules.tsx` |
| SAFE-02 | Declined with a reason | Built (request declines; cool-down hold after 5 declines in 10 min with its status screen) | `app/hold.tsx` |
| ACC-01 | Me, settings & help | Built | `app/(tabs)/me.tsx`, `app/settings/help.tsx` |
| ACC-02 | Data controls & delete account | Built | `app/settings/data.tsx` |
| CRE-05 | Prompt help | Built (P1) | Create composer |
| PRV-03 | Motion draft | Built (P1): "Try the motion · 2 s", then "Make it in Standard" from the same still | previews and render screens |
| RES-04 | Rate & report | Built (P1) | `app/render/[id].tsx` |
| RES-05 | Next steps | Partly built (P1): Another take, Use as reference, Make it move on stills, Make it HD. **Extend 4 s not built** | `app/render/[id].tsx` |
| EDT-01 | Brush edit | Built (P1) with react-native-svg instead of Skia; no magnifier under the finger | `app/edit/[id].tsx` |
| EDT-02 | Editable poster text | Not built | |
| EDT-03 | Upscale & export quality | Not built (exports are the rendered resolution) | |
| LIB-04 | Select, favorite & delete | Built (P1), with Recently deleted for 30 days | `app/(tabs)/library.tsx` |
| INS-01 | Ideas gallery | Built (P1), our own outputs only | `app/(tabs)/ideas.tsx` |
| INS-02 | Templates | Built (P1) | `app/template/[id].tsx` |
| GRO-01, GRO-02, CAST-01, CAST-02 | P2 | Not built | |

## Screenshots

From the browser run at 390 × 844 against the server with the mock provider (wedge first):

1. [`01-welcome.png`](docs/screenshots/01-welcome.png): the promise, with the picked still playing
2. [`02-four-previews.png`](docs/screenshots/02-four-previews.png): four free previews
3. [`03-price-on-the-button.png`](docs/screenshots/03-price-on-the-button.png): "Make it move · 4 s · Free today"
4. [`04-cost-breakdown.png`](docs/screenshots/04-cost-breakdown.png): model, cost by bucket, exact prompt
5. [`05-result.png`](docs/screenshots/05-result.png): the clip with Save, Share and next steps
6. [`06-miss-refund.png`](docs/screenshots/06-miss-refund.png): "4 seconds are back"
7. [`07-ledger.png`](docs/screenshots/07-ledger.png): the charge and the refund as separate lines
8. [`08-failure-refunded-dark.png`](docs/screenshots/08-failure-refunded-dark.png): automatic refund and the free retry
9. [`09-preflight-declined-dark.png`](docs/screenshots/09-preflight-declined-dark.png): declined before charging, with suggestions
10. [`10-paywall-dark.png`](docs/screenshots/10-paywall-dark.png): plans priced in seconds

## Known limits

- **Mock media.** With `GEN_PROVIDER=mock`, previews always show the dog-chef or poster samples whatever the prompt; clips are the real sample clip for that still or a slow push-in on it.
- **Native-only pieces weren't run here**: RevenueCat purchases (sandbox path tested instead), Sign in with Apple and Google on a device (server verification is unit-tested with crafted tokens), push (needs `eas init` for a project id), saving to Photos and the share sheet (web downloads instead), the native brush-mask export (`react-native-svg` `toDataURL`).
- **DeviceCheck** tokens are stored as a hash but not verified with Apple (needs a DeviceCheck key).
- **Single instance.** SQLite on a volume, in-process render worker and rate limiter. The Postgres and S3 adapters are described in `server/README.md`, not written.
- **OpenRouter callbacks** need a public HTTPS `CALLBACK_BASE_URL`; without it the worker polls every 15 s.
- **Email codes** are logged to the server console; no mail provider is wired.
- Account deletion removes creations and revokes tokens at once; the final purge of the account row after 30 days is not scheduled yet.
- A Free clip's marked export is made at render time; upgrading later doesn't re-export older clips clean.
- The brush editor's Erase hides paint under it on screen regardless of stroke order (the exported mask on web applies erase in order).
- Not built: Extend (RES-05), editable poster text (EDT-02), upscale (EDT-03), and the P2 flows.

## Before release

- Create the RevenueCat products, offerings and webhook described above; add the SDK keys.
- Run `eas init` for push, then build with EAS. Add Google client ids for iOS, Android and web.
- Deploy the server (see `server/README.md`) with `NODE_ENV=production`, a fixed `AUTH_SECRET`, a volume, and `GEN_PROVIDER=openrouter` with a daily cap.
- Run a 20-prompt bake-off of the Standard candidates (Grok Imagine 1.5 Lite vs Veo 3.1 Lite) before launch, as the spec asks.
- Legal review of AI labels, real-face routing and photos of minors; host Terms and Privacy at the URLs in `src/config.ts`.
