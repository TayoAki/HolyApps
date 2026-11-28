# Mobbin references: rendering, results and misses

Research notes from a Mobbin MCP search pass (iOS), 2026-11-28. Every item is saved in the Mobbin collection "Proofreel flows (Dreamina rival)" with its flow IDs as a comment. Recommendations are summarised in [../flow-spec.md](../flow-spec.md).

## 1. While a video renders

**References**
- [Character AI: close while it generates](https://mobbin.com/screens/8fd8ac57-8ba7-4a18-b659-81f4d8dc0bc1?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `8fd8ac57-8ba7-4a18-b659-81f4d8dc0bc1`. A blurred preview with a card "Creating Superstar 5% complete" and a sheet "You can close this while it's generating. Once completed, you'll receive a notification to view your video creation" with **Got it**.
- [Google Photos: photo to video](https://mobbin.com/screens/c99ceb78-91cc-43d3-a055-352407f25919?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `c99ceb78-91cc-43d3-a055-352407f25919`. Title "Photo to video", subtitle "Results may contain audio or be unexpected", a pixel blob animation, "Polishing pixels... This may take about a minute. 16%".
- [TikTok: generating over the frame](https://mobbin.com/screens/eab224f1-efe4-4b74-a834-1ac257729aba?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `eab224f1-efe4-4b74-a834-1ac257729aba`. The source frame dimmed, a hexagon "7%" and "Generating...", "1 Processing edits..." and the timeline segment labelled "AI generating...".
- [WHOOP: rendering your video](https://mobbin.com/screens/e7c9bc50-3282-43b5-b047-46a1f083eea5?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `e7c9bc50-3282-43b5-b047-46a1f083eea5` (pattern to avoid). A red progress bar and "This might take several minutes. Please don't leave this screen until the rendering process is complete."

**Pattern.** Good apps give a time estimate ("about a minute"), a percentage, and permission to leave with a notification. The weak pattern traps the user on the screen.

**Recommendation for Proofreel**
- The chosen still stays on screen, slowly zooming, with a percentage when the provider reports one (OpenRouter's `progress`) and a stage line ("Queued", "Making frames", "Finishing"). "About 40 seconds" from our own median per model.
- "You can leave. We'll send you the clip." Renders keep going with the app closed.
- A small pill on the Create tab shows how many renders are running.

## 2. When a render fails

**References**
- [TikTok: "Couldn't generate"](https://mobbin.com/screens/053fc817-caad-4a11-bab2-e91d6137f4f4?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `053fc817-caad-4a11-bab2-e91d6137f4f4`. The frame with "(!) Couldn't generate" and the timeline segment "AI couldn't generate". No reason, no retry, no word on cost.
- [ElevenLabs: abuse detection error](https://mobbin.com/screens/029f68d6-8908-4448-8504-f6b879fd18fa?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `029f68d6-8908-4448-8504-f6b879fd18fa` (pattern to avoid). A banner "Error: Unable to process your request due to abuse detection. You will be able to continue generating audio if you purchase a paid subscription." over a disabled **Generate video**.

**Pattern.** Failures say what happened but not what it cost or what to do. ElevenLabs turns a block into an upsell, the same move Dreamina reviewers complain about ("unusual activity").

**Recommendation for Proofreel**
- A failed tile says what happened, "6 seconds returned", and offers **Try again** (same settings, free retry once) or **Try Standard instead**. The ledger shows the refund line.

**Gaps**
- No app showed credits being returned. That line is ours.

## 3. The result

**References**
- [Google Photos: photo to video result](https://mobbin.com/screens/f3c3f6f8-66e2-44f2-837d-461657b1fe24?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `f3c3f6f8-66e2-44f2-837d-461657b1fe24`. The clip with "00:03 / 00:04" and a Veo mark, "Send feedback", thumbs up and down, **Refine**, **Share** and **Save**.
- [Grok: video result](https://mobbin.com/screens/c6d4d8f6-9b0d-4d06-85a4-21122bb5048c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `c6d4d8f6-9b0d-4d06-85a4-21122bb5048c`. Full-screen clip with an image or video toggle at the top, pause and sound, a pill of heart, regenerate, download and share, a "..." menu, and the prompt "Animate this subject dancing energetically and confidently" with a "480p · 6s" chip.
- [CapCut: video result in the AI agent](https://mobbin.com/screens/1cf44b6f-81df-438a-b12c-bb0fe4e93593?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `1cf44b6f-81df-438a-b12c-bb0fe4e93593`. "Video result (1)", the clip with "00:07", an @ and a download icon, thumbs and regenerate, "A 6s soft aesthetic cityscape video has been generated." and follow-up rows "Add a gentle travel caption", "Apply a soft glow filter", "Trim it to the best moment".

**Pattern.** The result has two primary actions (Save, Share), a feedback pair, and one or more "next step" actions. Grok keeps the prompt and settings on the result.

**Recommendation for Proofreel**
- The result screen: the clip looping, **Save** and **Share** as the two big buttons, the prompt and a chip "Standard · 6 s · 9:16", thumbs, and a text link "Not what you asked for? Get your 6 seconds back."

## 4. Save and share

**References**
- [Locket: share row](https://mobbin.com/screens/143778c7-747e-434e-9994-bf16edaf60c7?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `143778c7-747e-434e-9994-bf16edaf60c7`. The clip, a row of round targets (Instagram, TikTok, Messages, Snapchat, Other), then **Edit** and **Save**.
- [YouTube: download quality](https://mobbin.com/screens/517082c8-d4c5-445e-a6b6-f66749318344?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `517082c8-d4c5-445e-a6b6-f66749318344`. Radio rows Full HD (1080p) 99 MB, High (720p) 26 MB, Medium (360p) 15 MB, Low (144p) 13 MB, "Remember my settings", **Download**.

**Recommendation for Proofreel**
- Share opens a row of TikTok, Instagram, Messages, Save to Photos and More. Paid exports have no visible mark. Free exports carry a small corner mark, and the sheet says so with "Remove the mark with Plus".

## 5. "Not what I asked" and feedback

**References**
- [Acorns: why did you dislike this message?](https://mobbin.com/screens/1b491c6f-c796-4ac8-b9c2-f5fa742c3e6b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `1b491c6f-c796-4ac8-b9c2-f5fa742c3e6b` (structure only). A sheet "Send feedback / Why did you dislike this message?" with four radio rows (Inaccurate information, Not helpful or useful, Offensive/unsafe, Other) and **Submit**, disabled until one is picked.

**Pattern.** A short sheet with four reasons and one button.

**Recommendation for Proofreel**
- "Not what I asked" opens a sheet: "What went wrong?" with Ignored my prompt, Weird motion or bodies, Looks different from the preview, Bad quality, Other (optional note). **Get 6 seconds back**. The seconds return at once; the clip is marked "Refunded" and kept as a low-res reference.

## 6. What to do next with a result

**References**
- [Meta AI: video toolbar](https://mobbin.com/screens/4a967f5f-1bef-4d51-b5ed-c8bb5652177c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `4a967f5f-1bef-4d51-b5ed-c8bb5652177c`. A clip with a music chip "Skinny Love · Tap to apply" and a bottom toolbar Lip sync, Music, Voice, Edit, Extend, Restyle; Post and send at the top.
- [Sora: creating a post (flow)](https://mobbin.com/flows/f974de45-cc8b-49eb-8947-4464f2069ede?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `f974de45-cc8b-49eb-8947-4464f2069ede`. Includes "Animate image · Sora 2 · Landscape" with the photo above a motion prompt "waves moving, ongoing beach activity".
- Grok's play-to-animate stills (`12a25220`, see create-and-preview.md).

**Recommendation for Proofreel**
- Under the result: **Make another take** (same still, new seed), **Extend 4 s** (P1), **Animate this image** on still results, **Use as a reference**.
