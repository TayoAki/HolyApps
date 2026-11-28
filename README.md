# HolyApps

Apps we build to compete with apps trending on the App Store. Each one starts from a teardown of the target, the last 30 days of what users say about it, one wedge (the thing we win on), and a flow spec where every flow is designed from Mobbin references. Then comes an Expo app and a Node API.

## Kept (HolyNote rival)

Record Sunday's sermon, get notes, every verse, flashcards and a six-day plan, then keep the message going all week.

| Folder | What's in it |
|---|---|
| [`docs/research`](docs/research) | HolyNote teardown, competitor review, and the flow spec: 65 flows with priority, how to build each and why, backed by Mobbin references |
| [`mobile`](mobile) | **Kept**, the Expo / React Native app for iOS and Android. Setup and flow coverage in [`mobile/README.md`](mobile/README.md) |
| [`server`](server) | The API: transcription, AI notes, passage study, Ask and the daily devotional. Setup and Railway deploy in [`server/README.md`](server/README.md) |

## The four apps in `apps/`

Each folder has the same layout: `docs/research/` (teardown, Mobbin check, last 30 days, competitors, wedge, flow spec, Mobbin references), `mobile/` (Expo SDK 58), `server/` (Node 22 + Hono), `docs/screenshots/`, and a README with setup, configuration and which flows are built.

| App | Rival to | The wedge | Folder |
|---|---|---|---|
| **Offload** | WorkBuddy (Tencent) | Hand off a work task from your phone and get the finished file back (DOCX, XLSX, PPTX, PDF), with no computer left on, for people outside mainland China | [`apps/agent`](apps/agent) |
| **Proofreel** | Dreamina (ByteDance) | No wasted video credits: free still previews first, the price on the button, a preflight check, and seconds refunded on a miss | [`apps/studio`](apps/studio) |
| **Keyleaf** | mymusic5 (MPAG) | Any song you bring becomes clean sheet music at four levels in about two minutes, sold per song, no coins | [`apps/piano`](apps/piano) |
| **Pausa** | Talko (Soly) | An English speaking partner that waits while Spanish- and Portuguese-speaking beginners find the word, and lets them say it in their own language to get the English back | [`apps/speak`](apps/speak) |

"Offload" is a working name: an app called Offload AI already exists, so rename it before submission.

All AI calls go through OpenRouter (model ids are env vars, so OpenAI direct can be switched on later). Every app has a debug-only sandbox purchase mode; release builds and production servers need the RevenueCat keys listed in each server README.

## Shared rule

Each app and its server share one API contract: `mobile/src/api/contract.ts`, copied exactly to `server/src/contract.ts`. Change both together.
