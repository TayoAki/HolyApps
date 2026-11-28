# Is Dreamina on Mobbin?

Checked 2026-11-28 with the Mobbin MCP tools.

**Answer: no.** Dreamina is not on Mobbin for iOS or web. Its sibling **CapCut is on Mobbin for iOS** (not web), and CapCut's AI Lab runs the same Dreamina Seedance models, so CapCut's screens are the closest view of how ByteDance builds this flow. Sora (OpenAI's video app, closed in April 2026) is also still on Mobbin for iOS.

## What we searched

| # | Tool | Platform | Query | Result |
|---|---|---|---|---|
| 1 | search_screens (standard) | ios | "Dreamina AI image and video generator" | No Dreamina. Returned YouTube, Messenger, IKEA, Snapchat, TikTok, Suno |
| 2 | search_screens (standard) | web | "Dreamina AI image and video generator" | No Dreamina. Returned VEED, Webflow, Canva, Luma, Wix, Recraft |
| 3 | search_screens (standard) | ios | "CapCut AI image and video generation" | **CapCut found**: 6 AI screens (AI Lab home, model picker with Seedance 2.5 / MiniMax H3 / Seedance 2.0 Mini / Seedance 2.0 Fast, AI chat agent, Templates with AI effects) |
| 4 | search_screens (standard) | web | "CapCut AI video generator" | No CapCut on web. Returned Intercom, VEED, Webflow, Midjourney, Canva, Luma |
| 5 | search_flows | ios | "Dreamina by CapCut creating an AI video" | No Dreamina. Three **CapCut** flows: "Creating a video (AI)", "Creating an AI video" and "AI lab" |
| 6 | search_flows | ios | "Sora creating a cameo of yourself to use in videos" | **Sora found**: "Creating a cameo", "Removing a cameo", "Creating a post" |

Alternate spellings tried: "Dreamina", "Dreamina AI", "Dreamina by CapCut". The Chinese sister product (Jimeng) was not searched, because the task is the US app.

## The CapCut references that stand in for Dreamina

- [CapCut: AI Lab home](https://mobbin.com/screens/e15cac12-14d5-436d-be50-e3b6dd928f71?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `e15cac12-14d5-436d-be50-e3b6dd928f71`. "What are we creating today?" over a strip of "Remix viral content" clips, then rows Quick photo edit, AutoCut, Create AI video, Try Seedance 2.5. The composer says "Reference up to 9 images & 3 videos. Use only media you have rights and consent for." with chips Video and Seedance 2.0 Fast. Tabs: Edit, Templates, AI Lab, Projects, Me.
- [CapCut: model, duration and aspect sheet](https://mobbin.com/screens/ec28fdc3-9ab5-4616-b15e-3a657ea9ae8f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `ec28fdc3-9ab5-4616-b15e-3a657ea9ae8f`. Model tiles Auto, Seedance 2.5, MiniMax H3, Seedance 2.0 Mini (badge "1 use"), Seedance 2.0 Fast; Duration 5s / 10s / 15s; Aspect ratio 9:16, 3:4, 1:1, 4:3.
- [CapCut: "Creating a video (AI)" flow](https://mobbin.com/flows/6959bb66-1364-4c89-a32a-53d189057f6b?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `6959bb66-1364-4c89-a32a-53d189057f6b`. AI Lab home, composer, then a chat agent: "I'll use seedance1.5 to generate a 6-second, 720p video", "Your free credits will be deducted", "Generating video · 0%", and a result with thumbs up, thumbs down, regenerate, download and follow-up suggestions.
- [CapCut: "Creating an AI video" flow](https://mobbin.com/flows/0ea5e1f5-22d2-4fe2-baa3-f37e05e77420?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `0ea5e1f5-22d2-4fe2-baa3-f37e05e77420`. Inside the editor: Image to video / Omni reference / Text to video tabs, Model "Dreamina Seedance 1.0 Fast", Video settings "10s, 480p, 3:4, x1", "Estimated credits needed 20 · Credits left 0", then a dialog "Credits will be consumed: Applying this feature will consume 20 credits. You have 0 credits left." with Confirm.
- [CapCut: "AI lab" flow](https://mobbin.com/flows/c4c31281-375e-4cb1-8094-264d7273ae8d?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `c4c31281-375e-4cb1-8094-264d7273ae8d`. A toast on first visit: "You've got 150 free credits for AI Lab. Use them before they expire."
- [CapCut: older AI image results](https://mobbin.com/screens/22ba503b-abe5-4e74-bf1c-7976f8e1eeb0?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `22ba503b-abe5-4e74-bf1c-7976f8e1eeb0`. A 2x2 grid, chips "General1.1 · 1:1", Modify and Regenerate, and above Generate: "Use needed 1 · Free uses left 2". A sibling screen ([ad8e2146](https://mobbin.com/screens/ad8e2146-70da-4bb5-a6af-d0848a76d28b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)) says "Only images generated within the last 30 days can be viewed here" and has a toolbar Retouch, Upscale, Save, Refine, Feedback.

**What this tells us.** ByteDance shows the cost in credits next to Generate and confirms with a dialog, picks models by name and version, and keeps AI results only 30 days in CapCut. Nothing in these screens shows a cheap preview before the paid render, a refund when a result misses, or a reason when a request is blocked. Those are the openings the wedge uses.
