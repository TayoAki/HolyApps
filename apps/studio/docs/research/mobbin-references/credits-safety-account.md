# Mobbin references: seconds, plans, safety and account

Research notes from a Mobbin MCP search pass (iOS), 2026-11-28. Every item is saved in the Mobbin collection "Proofreel flows (Dreamina rival)" with its flow IDs as a comment. Recommendations are summarised in [../flow-spec.md](../flow-spec.md).

## 1. Balance and ledger

**References**
- [Manus: usage](https://mobbin.com/screens/b3d70466-76e7-4b79-8826-062591d623d6?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `b3d70466-76e7-4b79-8826-062591d623d6`. A plan card "Manus Pro · Renewal date Feb 06, 2026 · Upgrade", Credits 5000 broken into Free credits 0, Monthly credits 4000/4000, Add-on credits 1000, Daily refresh credits 279; then "Usage details", one row per task with its cost (-21, -162, -154), "+0" for deleted tasks and "+500" for the plan grant.
- [Perplexity: usage and credits](https://mobbin.com/screens/701331f1-0613-4b0a-9630-afbe8883e1fd?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `701331f1-0613-4b0a-9630-afbe8883e1fd`. "You'll receive 0 credits from your Pro plan on Jul 29, 2026", Plan / Purchased / Bonus credits, a bar 3,823 / 4,000, "Turn on Auto-refill", four tiles Text, Image, Video, Audio usage "credits this month", and a Session / Date / Credits table.
- [Ahead: daily included usage](https://mobbin.com/screens/dbee17fb-d099-432f-b798-8b920cc8a92c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `dbee17fb-d099-432f-b798-8b920cc8a92c`. "Daily included usage 94% remaining · Refreshes in 2 hours", then "Credits 0 credits: Credits never expire and only get used after your daily included usage is done." and **Purchase more credits**.

**Pattern.** The best usage screens split the balance by source, show when it refreshes, and list every charge with what it was for. Ahead states the order in which allowances are spent.

**Recommendation for Proofreel**
- "Seconds" screen: big number (seconds left), a bar for the monthly allowance with its reset date, today's free allowance with "Refreshes in 5 h", purchased seconds "never expire", and the order they are used in. Below, a ledger: every render (-6 s, "Dog chef, Standard"), every refund (+6 s, "Not what I asked" or "Failed: provider timeout"), grants and purchases.

## 2. Top-up packs

**References**
- [Riveo: AI coins sheet](https://mobbin.com/screens/cb027d86-017a-4aec-9edd-786396673bc0?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `cb027d86-017a-4aec-9edd-786396673bc0`. "You need 1.0 to run it", "Your Balance 499", "Automatic Refill in 29 Days", **Invite Friends**, three refill rows (100 / 1000 / 5000 with prices) and "Learn more".
- [Coffee Meets Bagel: you need more beans](https://mobbin.com/screens/e6891359-8605-48b8-b7bb-e5ba45b0e9f6?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `e6891359-8605-48b8-b7bb-e5ba45b0e9f6` (structure only). A modal with two packs, "400 · Save 40% · $6.98" and "3,000 · Save 60% · Best offer · $34.98".
- [BitePal: you need +95 coins](https://mobbin.com/screens/966b9ef8-f4f9-4469-8711-daf12ad8ad96?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `966b9ef8-f4f9-4469-8711-daf12ad8ad96` (structure only). The item with its price (250), the balance (155), "You need +95 coins to unlock it!" and **Buy more Bitecoins**.
- [Replika: video packs](https://mobbin.com/screens/7f976de3-1ae2-49b4-83b9-aa546553fe07?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `7f976de3-1ae2-49b4-83b9-aa546553fe07`. Packs named in videos, not coins.

**Recommendation for Proofreel**
- When a render needs more than the balance: a sheet "You need 4 more seconds" with three packs (40 s, 120 s, 300 s), "Seconds you buy never expire", and an upgrade card if the user is on Free.

## 3. Free daily allowance

**References**
- Ahead (`dbee17fb`, above): the refresh countdown and the spend order.
- [CapCut: AI lab (flow)](https://mobbin.com/flows/c4c31281-375e-4cb1-8094-264d7273ae8d?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `c4c31281-375e-4cb1-8094-264d7273ae8d`. "You've got 150 free credits for AI Lab. Use them before they expire."

**Recommendation for Proofreel**
- A small pill on the Create tab: "Free today: 4 s · 8 previews". It refreshes at local midnight. No claim button; Dreamina's reviewer said daily credits "never" went up after claiming (App Store 2026-09-12).

## 4. Manage and cancel the plan

**References**
- [Babbel: cancelling a subscription (flow)](https://mobbin.com/flows/64873d99-94eb-4d08-b5f7-51665d171b43?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `64873d99-94eb-4d08-b5f7-51665d171b43`. Settings, Subscriptions, **Manage subscription**, then the system "Edit Subscription" sheet: "You are in a 7-day free trial. Starting on 28 May, your plan will renew for the regular price of $59.98 every 3 months until cancelled.", **Cancel Free Trial**, "If you cancel now, you can still access your subscription until 28 May."
- [Happier Meditation: subscription details (flow)](https://mobbin.com/flows/4d8fac02-1faa-473a-99e2-a0908265e7d8?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `4d8fac02-1faa-473a-99e2-a0908265e7d8`. A card Period Yearly, Type Apple, Trial Ends, Subscription Starts, the renewal sentence, and **Manage Subscriptions**.
- [Finimize: manage subscription (flow)](https://mobbin.com/flows/6fd7d261-1880-441f-a0ae-598b7d0483a8?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `6fd7d261-1880-441f-a0ae-598b7d0483a8`. An Account list with Manage subscription, then "You'll be losing access to:" and step-by-step Apple cancellation instructions.

**Recommendation for Proofreel**
- "Plan" card on the Seconds screen: plan name, price, renewal date, what renews, and **Manage or cancel** that opens Apple's sheet directly (RevenueCat `showManageSubscriptions`). Reachable in two taps from anywhere (Me, Plan). Dreamina reviewers could not find cancel (Trustpilot 2026-11-27).
- A reminder push 2 days before an annual renewal.

## 5. Photo consent and rules

**References**
- [CapCut: allow upload to our server](https://mobbin.com/screens/757b8736-ddfd-44bc-ab58-793cc0045d7f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `757b8736-ddfd-44bc-ab58-793cc0045d7f`. A dialog "Allow CapCut to upload your photos to our server?" with a list: "You are solely responsible for content generated based on your uploaded materials; You confirm that you have all necessary rights and permissions to use your uploaded content ...; You may not use CapCut tools to misrepresent or violate the IP or publicity rights of others; ...", **Allow** and **Not now**.
- [YouTube: creating content with AI features](https://mobbin.com/screens/f7b37979-69f4-4d89-823c-4d067621ef6c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `f7b37979-69f4-4d89-823c-4d067621ef6c`. "You're responsible for the content that you create and publish with YouTube's AI Features. YouTube's AI Features Privacy Notice applies." **Back** and **Continue**.
- [MacroFactor: AI photo tips](https://mobbin.com/screens/ba123d07-7dc0-469f-ad8a-e02a4e660623?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `ba123d07-7dc0-469f-ad8a-e02a4e660623` (structure only). Bullets including "Avoid including photos of other people" and "Only upload content you have permission to use", **OK**.

**Recommendation for Proofreel**
- The first photo upload shows four short rules (your own photos or ones you have permission for; no one under 18; no nudity; real people only with consent) and **I agree**. Shown once, stored with a timestamp.

## 6. Declined, with a reason

**References**
- [Google Arts & Culture: images of people](https://mobbin.com/screens/d4260145-ba1f-458d-9d72-dcaab86d4834?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `d4260145-ba1f-458d-9d72-dcaab86d4834`. Says what the feature cannot do and offers two next steps.
- [TikTok: account check](https://mobbin.com/screens/e9c9ec82-ed60-4f3a-8428-9f9602fcd705?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `e9c9ec82-ed60-4f3a-8428-9f9602fcd705`. "Account check / Posts restricted / You have 1 recent posts that don't follow our guidelines." A row "Posts restricted 1 >" and "Is this tool helpful? Yes / No".
- ElevenLabs' abuse error with an upsell (`029f68d6`, pattern to avoid; see generate-and-results.md).

**Recommendation for Proofreel**
- A declined request names the rule in plain words, shows "No seconds used", and offers an edit ("Remove the brand name", "Use a cartoon version") or a different input. An account-level hold has a status screen like TikTok's with the reason, the date it ends and a "Contact us" form that promises a reply in 48 hours.

## 7. Account, data and deletion

**References**
- [Grok: data controls](https://mobbin.com/screens/1dad1418-043f-48a6-a017-6561e930cdf3?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `1dad1418-043f-48a6-a017-6561e930cdf3`. "Improve the Model" toggle with an explanation, "Allow Chat Link Sharing", then Delete All Conversations, Delete All Imagine Media, Delete Account, and a "Deletion Scheduled: ... completed within 30 days." alert.
- [Perplexity: account](https://mobbin.com/screens/c023e009-ad50-4c91-b735-9eef21544192?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `c023e009-ad50-4c91-b735-9eef21544192`. Avatar, Username, Email, Manage subscription, "AI Data Retention" toggle, Clear history, and **Delete account** at the bottom.
- [Sora: delete account](https://mobbin.com/screens/00aa6949-110a-415f-b678-478fb221f779?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `00aa6949-110a-415f-b678-478fb221f779`. Two cards: delete the Sora profile only, or delete ChatGPT and Sora together, each with what is removed.

**Recommendation for Proofreel**
- Me, Data: "Use my creations to improve the app" off by default, Download my data, Delete all creations, Delete account (with what happens to unused seconds and the active subscription).

## 8. Invites (P2)

**References**
- [Manus: invite to get credits](https://mobbin.com/screens/679a5e09-2b3a-4efd-82a9-3f8e0ae3ce13?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `679a5e09-2b3a-4efd-82a9-3f8e0ae3ce13`. "Share your invitation link with friends, get 500 credits each", the link with **Share**, an email field with **Send**, and "Invitation history: 0 Credits, 0 Referrals".
- [Fable: give $5, get $5](https://mobbin.com/screens/fc4ee19b-f6e7-4943-a456-96e0d5ef806a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `fc4ee19b-f6e7-4943-a456-96e0d5ef806a`. The terms in one paragraph including "Limit 10 credits per month", the link, **Copy** and **Share**, "Available Credits $0.00", and a toast "Invite link copied to clipboard".

**Recommendation for Proofreel**
- "Give 20 seconds, get 20 seconds" when the friend makes their first clip. A monthly cap in the terms line.
