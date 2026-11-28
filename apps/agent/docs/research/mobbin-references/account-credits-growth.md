# Mobbin references: Account, credits, privacy and growth

Research notes from the Mobbin MCP pass (iOS unless marked web), 2026-11-28. The synthesised recommendations live in [../flow-spec.md](../flow-spec.md) (ACC-01 to ACC-07, GRO-01, GRO-02).

## 1. Me tab

**References**
- [Manus: Mail Manus (flow)](https://mobbin.com/flows/cb7e118d-f8c2-408b-bb91-915450577ef3?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `cb7e118d-f8c2-408b-bb91-915450577ef3`. The first screen is the profile sheet: avatar and email, a plan card (Free · Upgrade · Credits 300), then rows Share with a friend, Scheduled tasks, Knowledge, Mail Manus, Data controls, Cloud Browser, Connectors, Account, Language, Appearance.

**Recommendation for Offload**
- Plan and credits card on top, then Usage, Invite, Language, Notifications, Data & privacy, Help (ACC-01).

## 2. Credits and usage

**References**
- [Manus: usage](https://mobbin.com/screens/b3d70466-76e7-4b79-8826-062591d623d6?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `b3d70466-76e7-4b79-8826-062591d623d6`. Plan with renewal date and Upgrade; Credits 5000 split into Free, Monthly (4000/4000) and Add-on (1000); Daily refresh credits 279; "Usage details" ledger with task titles and costs (−21, −162, −154), "This task has been deleted +0", "Manus Pro +500".
- [Perplexity: usage and credits](https://mobbin.com/screens/701331f1-0613-4b0a-9630-afbe8883e1fd?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `701331f1-0613-4b0a-9630-afbe8883e1fd`. A tooltip about when plan credits arrive; Plan, Purchased and Bonus credits; a total bar 3,823 / 4,000; "Turn on Auto-refill"; Text, Image, Video and Audio usage tiles; a Session, Date, Credits table.
- [Manus: credits pill](https://mobbin.com/screens/076c5495-0a54-467a-82ea-defe2c64c016?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `076c5495-0a54-467a-82ea-defe2c64c016`. Balance in the new-task header.
- [Mimo: credits pill](https://mobbin.com/screens/bbdd642e-f639-4c04-bfe8-a8b22cfd0bc2?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `bbdd642e-f639-4c04-bfe8-a8b22cfd0bc2`. "10 Credits" above the composer during a build.
- [Wonder: credit history](https://mobbin.com/screens/39a50a78-4361-4c00-bbe3-3db7a085a800?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `39a50a78-4361-4c00-bbe3-3db7a085a800`. Balance with "Credit History | Expired credits" tabs and expiry dates in green.

**Pattern.** Manus and Perplexity both show a balance split by source and a ledger per task or session. Neither shows a refund row.

**Recommendation for Offload**
- Pill everywhere, cost on every task, ledger with green refund rows, low-balance banner at 15% (ACC-02).

## 3. Out of credits and packs

See [onboarding-and-paywall.md §7](onboarding-and-paywall.md#7-out-of-credits): Manus upgrade sheet `5323e916-eb68-4aeb-88d4-9b991721bc0b`, X inline limit card `ec331ba6-f66b-4870-8299-079aba04b269`, CapCut packs `041081ca-4562-487a-b6d4-e718965c0281`.

## 4. Subscription management

**References**
- [Claude: get more Claude](https://mobbin.com/screens/f9f3aa7f-0066-4a51-bb84-0eeb438b9fd0?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `f9f3aa7f-0066-4a51-bb84-0eeb438b9fd0`. Plan card with billing choice, inclusions and "Limits apply".

**Gaps**
- No search targeted a "manage subscription" screen; RevenueCat Customer Center covers it.

## 5. Data controls and deletion

**References**
- [Muse: data controls](https://mobbin.com/screens/73dfc6d4-98a2-4af9-9f51-f3daa1a699be?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `73dfc6d4-98a2-4af9-9f51-f3daa1a699be`. A privacy card with Learn more; "Help improve our AI models" toggle; Import memory; Download your agent data; a "Reset Kit" sheet that lists what will be permanently deleted (chat history, files, artifacts and active tasks), says it can't be undone, and asks you to type the agent's name before the red button enables.
- [Grok: data controls](https://mobbin.com/screens/cab4bc1e-f350-4b45-9830-4c94ba990ff4?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `cab4bc1e-f350-4b45-9830-4c94ba990ff4`. Toggles with long explanations (Improve the Model, Personalize Grok using X, Allow Chat Link Sharing), then red rows Delete All Conversations, Delete All Imagine Media, Delete Account.
- [WHOOP: AI settings](https://mobbin.com/screens/afff1faf-cce0-4ec1-8a62-791110f34176?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `afff1faf-cce0-4ec1-8a62-791110f34176`. A Memory toggle with a plain explanation and a Data privacy card.

**Recommendation for Offload**
- A plain-language card about where files go and which models see them, Download my data, auto-delete files, delete all, delete account with a type-to-confirm sheet (ACC-05).

## 6. Memory

**References**
- [Claude: capabilities](https://mobbin.com/screens/4f79178a-756d-4a75-89aa-f8d88cd46c49?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `4f79178a-756d-4a75-89aa-f8d88cd46c49`. "Generate memory from chat history" toggle, "View your memory" ("Updated 12 hr ago from your chats"), and Tool access options with tradeoff lines (Auto, On demand, Always available).
- [Booking.com: personalization](https://mobbin.com/screens/ef14c154-5fb0-4170-bf62-87cff106ec55?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `ef14c154-5fb0-4170-bf62-87cff106ec55`. "Allow us to save and use AI memories" toggle and "Manage AI memories" (view and delete).

**Recommendation for Offload**
- P2: a toggle plus an editable list of saved preferences; the plan sheet says when it used them (ACC-06).

## 7. Connectors

**References**
- [Superlist: integrations](https://mobbin.com/screens/8aa2edd9-f7be-4ac7-8822-dbf79e328736?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `8aa2edd9-f7be-4ac7-8822-dbf79e328736`. Logo, name and a one-line benefit per integration (Gmail "Convert emails into Superlist tasks"); "Email forwarding · 1 account connected" in green.
- [Fabric: Google Drive connector](https://mobbin.com/screens/7c750b3e-5c52-45f0-8784-66943a06ba06?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `7c750b3e-5c52-45f0-8784-66943a06ba06`. Name with a PRO tag, "Connect your Google Drive" button in a loading state, a description and a Capabilities list.
- [Shop: connect an account](https://mobbin.com/screens/99fefab6-8461-4fe6-8376-b041aeb13a7e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `99fefab6-8461-4fe6-8376-b041aeb13a7e`. Sheet rows for Gmail, Outlook and Amazon with + buttons.
- [Beside: connect calendar in onboarding](https://mobbin.com/screens/cd1e20cb-94d8-4266-a28e-cca65ab8f347?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `cd1e20cb-94d8-4266-a28e-cca65ab8f347`. A benefit line, three checks, "Connect Google Calendar" and an Outlook secondary, Skip.
- [Otter: sync calendar events](https://mobbin.com/screens/333bd8e5-cfcb-4c6a-a3dc-1cbdb3499971?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `333bd8e5-cfcb-4c6a-a3dc-1cbdb3499971`. Provider rows with blue Connect buttons.
- [Grok Bot: tools grid](https://mobbin.com/screens/ded9ba6d-ad34-4252-9d91-590222e6308e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `ded9ba6d-ad34-4252-9d91-590222e6308e`. Tool logos in onboarding.

**Recommendation for Offload**
- P2, Google Drive first with the per-file `drive.file` scope (ACC-07).

## 8. Referrals and sharing templates

**References**
- [Manus: invite to get credits](https://mobbin.com/screens/679a5e09-2b3a-4efd-82a9-3f8e0ae3ce13?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `679a5e09-2b3a-4efd-82a9-3f8e0ae3ce13`. "Share your invitation link with friends, get 500 credits each"; link field and Share; Email your invitation and Send; Invitation history (0 Credits, 0 Referrals); Redeem.
- [Fable: give $5, get $5](https://mobbin.com/screens/fc4ee19b-f6e7-4943-a456-96e0d5ef806a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `fc4ee19b-f6e7-4943-a456-96e0d5ef806a`. Link, Copy and Share, a "Invite link copied to clipboard" toast, Available Credits.
- [Instacart: invite friends](https://mobbin.com/screens/803d323a-b046-4681-be4a-d058bcfaf9af?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `803d323a-b046-4681-be4a-d058bcfaf9af`. "$10 for you, $10 for a friend", "$0 earned.", Send a text and Share, "Code … copied!".
- [Whatnot: referrals](https://mobbin.com/screens/2c0f1c3d-beca-4a80-af6c-3eb64b2f085c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `2c0f1c3d-beca-4a80-af6c-3eb64b2f085c`. Three how-it-works rows, a link with Copied, Share Invite, Invite History | See Terms.
- [Manus (web): share with a friend](https://mobbin.com/screens/fe0f286d-f6f1-4f7e-a0f5-f77151fa0264?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `fe0f286d-f6f1-4f7e-a0f5-f77151fa0264`. Sidebar card "Share Manus with a friend" and "Get 500 credits each"; home cards for the app download, custom skills and "Let Manus know more about you".
- [ChatGPT: share prompt template](https://mobbin.com/screens/f8fc92b3-6c92-4905-96a8-fe350eca547d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `f8fc92b3-6c92-4905-96a8-fe350eca547d`. "Anyone with link can view"; a template card with image, title, prompt text and edit; Copy link, Messages, Email, More.

**Recommendation for Offload**
- Give 200, get 200 credits after the friend's first finished task (GRO-01); P2 share a finished task as a template link (GRO-02).
