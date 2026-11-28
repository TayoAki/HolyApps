# Is WorkBuddy on Mobbin?

Checked 2026-11-28 with the Mobbin MCP (`search_screens`, `search_flows`).

**No.** WorkBuddy is not indexed on Mobbin for iOS or web, and neither is its Tencent sibling Yuanbao. Its closest direct competitor, **Manus, is on Mobbin for both iOS and web**, and Meta's personal agent **Muse**, **Grok Bot** (always-on agents), **Cursor** (cloud agents on iOS), **ChatGPT** (Codex on the phone driving a Mac) and **Perplexity** (Computer) are there too. Those are the main references in this spec.

## What we searched

| # | Tool, platform, mode | Query | Result |
|---|---|---|---|
| 1 | screens, ios, standard | "WorkBuddy AI work agent" | No WorkBuddy. Returned Muse, DoorDash, Cursor, Expedia, Facebook, talabat |
| 2 | screens, web, standard | "WorkBuddy AI work agent" | No WorkBuddy. Returned Expensify, Jasper, Productboard, Braintrust, Searchable, Base44 |
| 3 | screens, ios, standard | "Tencent Yuanbao AI assistant chat" (sibling app) | No Yuanbao or other Tencent app. Returned Muse, AllTrails, DoorDash, Snapchat, Venmo, TikTok |
| 4 | screens, ios, standard | "Manus agent task in progress" | No Manus in this pull (Muse, Cursor, TikTok, Google, talabat, Mindtrip) |
| 5 | screens, web, standard | "Manus general AI agent workspace" | **Manus web, 6 screens** (home, project, task filter, result, slide result, home cards) |
| 6 | screens, ios, deep | "AI agent app home with a task input box and suggested task chips" | **Manus iOS** new-task screen came up first |
| 7 | flows, ios | "Manus creating a task and receiving the finished result" | **Manus iOS flows**: Searching Manus, Mail Manus, Manus's computer |

Alternate spellings: "WorkBuddy" and "Work Buddy" are the same token to Mobbin's semantic search; the first two queries cover both. CodeBuddy (the coding sibling) and ima (Tencent's knowledge app) were not searched separately, because no Tencent app surfaced in any of the 35 searches in this pass.

## What this means

- Every WorkBuddy screen in this research comes from its six App Store screenshots (described in [teardown.md](teardown.md)), not from Mobbin.
- Manus is the nearest product on Mobbin: same promise (plan, run, deliver files), same credit model, a phone app, and as of v26.20.1 (2026-11-26) the same "control your computer or cloud computer from your phone" feature. Its screens are cited as direct-competitor references, not just analogs.
- All Mobbin references are saved to the collection **Offload flows (WorkBuddy rival)**: https://mobbin.com/collections/d27e2fa2-14e9-4385-9fb6-a0d1af6066cc/mobile/screens (private to the account and its teammates).
