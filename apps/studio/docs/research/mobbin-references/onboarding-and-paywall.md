# Mobbin references: onboarding, first creation and paywall

Research notes from a Mobbin MCP search pass (iOS), 2026-11-28. Dreamina is not on Mobbin; CapCut (its sibling) and Sora are. Links open on Mobbin; image links expire after 30 days. Every item below is saved in the Mobbin collection "Proofreel flows (Dreamina rival)" with its flow IDs as a comment. The synthesised recommendations live in [../flow-spec.md](../flow-spec.md).

## 1. Welcome and the first question

**References**
- [Photoroom: onboarding (flow)](https://mobbin.com/flows/80139c78-5c46-460c-96e2-8f0d9f576f57?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `80139c78-5c46-460c-96e2-8f0d9f576f57`. A splash, then one question per screen with a progress bar ("Do you sell physical products online?" with three full-width answers), then "Start from a photo" with **Select a photo** and **Use a sample image**, then "Just like magic. Background removed!" with **Start creating**, then the home screen.
- [CapCut: onboarding (flow)](https://mobbin.com/flows/9d3bcbd5-5d50-4575-ada6-bca52e7b4833?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `9d3bcbd5-5d50-4575-ada6-bca52e7b4833`. "2/2 What will you use CapCut for?" with four emoji rows (Create videos with templates, Use video editing tools, Edit or retouch photos, Create with AI), Skip in the corner, a disabled **Start creating** until one is picked, then a home grid of tools and an empty "Your projects will appear here. Start creating now."

**Pattern.** Two questions at most, each one screen, each with Skip. The answer decides which tool opens first. Photoroom offers a sample input so nobody is stuck without a photo.

**Recommendation for Proofreel**
- One question: "What do you want to make first?" with four rows (A clip from an idea, Animate a photo, A poster, Just exploring). It sets the first composer mode and the example prompt.
- No account, no paywall and no permission prompt before the first preview.

**Gaps**
- No AI video app on Mobbin showed a first-run preview before payment. Photoroom's sample image is the nearest.

## 2. The first creation before any paywall

**References**
- [ElevenLabs: creating an image (flow)](https://mobbin.com/flows/0da3c00f-4284-4f7f-9be2-8715b551fc77?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `0da3c00f-4284-4f7f-9be2-8715b551fc77`. A "New" sheet (Text To Speech, Image, Video, Music, Edits), then an empty canvas "Nothing here yet / Start creating now / Create your first image, video, or lip sync project in seconds." over a composer with an "@Image 1" reference chip, "+ Image", settings icons, count "1" and aspect "auto". The result shows the prompt above the image with copy and retry icons.
- [Canva: generating an image (flow)](https://mobbin.com/flows/233e777f-3e07-4872-bf9d-9155a2519182?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `233e777f-3e07-4872-bf9d-9155a2519182`. "Describe what you'd like to create" with "Inspire me", style tiles and a line under the button: "Use 1 of 500 credits. Refreshes 12/1/24". The wait screen says "It's hard work transforming those images from your head!" with Cancel. The result has **Generate again**, **Go back** and "Use 1 of 499 credits".

**Pattern.** The first creation is free or clearly cheap, and the cost line sits under the button in plain words. Canva tells you the refresh date.

**Recommendation for Proofreel**
- The first idea gets four free previews and one free 4-second clip. The line under each button names what it uses and what is left ("Previews are free. 4 of 8 left today").
- The paywall appears after the first kept clip or when free seconds run out.

**Gaps**
- None of these shows the paid step as a separate, later decision. That is our addition.

## 3. A paywall priced in things people buy

**References**
- [Replika: video packs](https://mobbin.com/screens/7f976de3-1ae2-49b4-83b9-aa546553fe07?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `7f976de3-1ae2-49b4-83b9-aa546553fe07`. "Video Generation: Bring Sammie closer to real life", two cards "5 videos · Buy for $9.98" and "Best deal 15 videos · Buy for $19.98", "or" a Platinum annual plan with "10 free videos included".
- [Discord: Nitro plans](https://mobbin.com/screens/ea458d1d-9527-428e-ba09-ea4d1e09b641?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `ea458d1d-9527-428e-ba09-ea4d1e09b641`. Two stacked plan cards, each with price, a short benefit list with icons and its own button (Get Nitro, Get Basic).
- [Grok: SuperGrok paywall](https://mobbin.com/screens/85704820-d600-4d30-9a78-f1ad48aba7f6?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `85704820-d600-4d30-9a78-f1ad48aba7f6`. Benefit rows including "Make more images & videos: With Imagine 1.0 - longer, 720p videos", Monthly vs Yearly cards, **Upgrade to SuperGrok**, Skip, and Terms, Privacy, Restore Purchases links.
- [Google Photos: storage offer with a "No subscription" option](https://mobbin.com/screens/d4420f81-23e6-4284-9ec4-6871d71ba5fa?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `d4420f81-23e6-4284-9ec4-6871d71ba5fa`. Two radio cards, "100 GB of storage for SGD 2.98/month" and "No subscription: Limited to 15 GB", with a check and a cross line explaining what each means, and **Continue without subscription**.

**Pattern.** Video apps that sell generation describe it in videos (Replika) or in resolution and length (Grok), not only in credits. Google Photos keeps the free choice visible and says what you lose.

**Recommendation for Proofreel**
- Plan cards state seconds of video and previews a month ("150 seconds of video · 400 previews"), plus "Clean exports" and "Misses refunded".
- A visible "Keep using Free" option with its limits written out, like Google Photos.
- Restore Purchases, Terms and Privacy on the paywall (App Review).

**Gaps**
- No paywall showed a price per second or per clip. We add one line: "About $0.10 a second" under Plus.

## 4. Sign in and sync

**References**
- [Riveo: sign in to sync](https://mobbin.com/screens/01bf273f-b84b-4656-9851-c5eaa35d7c72?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `01bf273f-b84b-4656-9851-c5eaa35d7c72`. A sheet over settings: "Sign in to keep Riveo in sync across devices." with a checklist (Sync templates & favorites, Post and Share Your Templates, Free) and **Sign up with Apple**. The user's coin balance (487) shows above.
- [Sora: log in or sign up](https://mobbin.com/screens/f024af3b-61de-4721-9333-90a9e795b76a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `f024af3b-61de-4721-9333-90a9e795b76a`. Email field and **Continue**, then Google, Microsoft, Apple and phone options, Terms and Privacy links.

**Pattern.** Sign-in is offered after use, framed as keeping your work and balance safe across devices.

**Recommendation for Proofreel**
- Anonymous account at first launch; ask to sign in after the first kept clip or purchase: "Keep your clips and seconds on every device." Apple first, then Google and email.

## 5. Notification priming at the first render

**References**
- [Character AI: close while it generates](https://mobbin.com/screens/8fd8ac57-8ba7-4a18-b659-81f4d8dc0bc1?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `8fd8ac57-8ba7-4a18-b659-81f4d8dc0bc1`. Over the blurred render ("Creating Superstar 5% complete"), a sheet: "You can close this while it's generating. Once completed, you'll receive a notification to view your video creation" and **Got it**.
- [Chick-fil-A: notification priming](https://mobbin.com/screens/6bff2339-b553-4737-aa73-bf717675a956?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `6bff2339-b553-4737-aa73-bf717675a956`. "Keep up with your rewards" with one sentence on what you will be told, **No, thanks** and **Allow**.

**Pattern.** Ask for notifications at the moment they help: when a render starts and the user is about to wait.

**Recommendation for Proofreel**
- On the first render: "You can leave. We'll send you the clip when it's ready." with **Notify me** (then the system prompt) and **I'll wait here**.
