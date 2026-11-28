# HolyApps

Our own take on HolyNote: record Sunday's sermon, get notes, every verse, flashcards and a six-day plan, then keep the message going all week.

| Folder | What's in it |
|---|---|
| [`docs/research`](docs/research) | HolyNote teardown, competitor review, and the flow spec: 65 flows with priority, how to build each and why, backed by Mobbin references |
| [`mobile`](mobile) | **Kept**, the Expo / React Native app for iOS and Android. Setup and flow coverage in [`mobile/README.md`](mobile/README.md) |
| [`server`](server) | The API: transcription, AI notes, passage study, Ask and the daily devotional. Setup and Railway deploy in [`server/README.md`](server/README.md) |

The app and server share one API contract: `mobile/src/api/contract.ts`, copied exactly to `server/src/contract.ts`. Change both together.
