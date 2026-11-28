# Mobbin references: create, price and preview

Research notes from a Mobbin MCP search pass (iOS), 2026-11-28. Every item is saved in the Mobbin collection "Proofreel flows (Dreamina rival)" with its flow IDs as a comment. Recommendations are summarised in [../flow-spec.md](../flow-spec.md).

## 1. The create home

**References**
- [CapCut: AI Lab home](https://mobbin.com/screens/e15cac12-14d5-436d-be50-e3b6dd928f71?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `e15cac12-14d5-436d-be50-e3b6dd928f71`. "What are we creating today?", a strip of "Remix viral content" clips with durations, rows Quick photo edit, AutoCut, Create AI video, Try Seedance 2.5, and a composer pinned at the bottom: "Reference up to 9 images & 3 videos. Use only media you have rights and consent for." with chips Video and Seedance 2.0 Fast and a mic button.
- [Grok: Imagine home](https://mobbin.com/screens/933b4b64-7399-4913-ad89-6bb0bfee938b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `933b4b64-7399-4913-ad89-6bb0bfee938b`. A hero card "Animate your photos · Continue", a carousel "Create from template" (Funky Dance, Fire Horse, Simulation-ship), a feed below, and a composer "Type to imagine" with a tooltip "Tap here to try 10s and 720p videos".
- [CapCut: AI lab (flow)](https://mobbin.com/flows/c4c31281-375e-4cb1-8094-264d7273ae8d?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `c4c31281-375e-4cb1-8094-264d7273ae8d`. The same home with a toast "You've got 150 free credits for AI Lab. Use them before they expire."
- [ElevenLabs: creating an image (flow)](https://mobbin.com/flows/0da3c00f-4284-4f7f-9be2-8715b551fc77?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `0da3c00f-4284-4f7f-9be2-8715b551fc77`. "New" menu with five rows that each show a strip of example thumbnails.

**Pattern.** The composer sits at the bottom of the home, always ready. Above it: a few starting points (animate a photo, templates, trending remixes). Model and mode are chips on the composer.

**Recommendation for Proofreel**
- Create tab = composer at the bottom with a mode switch (Video · Image · Poster) and an "Animate a photo" hero above, then "Start from an idea" cards from the inspiration set.

## 2. The composer

**References**
- [CapCut: composer with model, duration and aspect](https://mobbin.com/screens/ec28fdc3-9ab5-4616-b15e-3a657ea9ae8f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `ec28fdc3-9ab5-4616-b15e-3a657ea9ae8f`. An attached clip thumbnail, the prompt "create a short a day in my life vlog based on these videos", chips "+", Video, Seedance 2.0 Fast, mic, send. Below: Model tiles with one-line descriptions ("Faster generation, director-level control and storytelling"), Duration 5s / 10s / 15s, Aspect ratio 9:16 / 3:4 / 1:1 / 4:3.
- [Grok: composer with Image and Video toggle](https://mobbin.com/screens/339af501-90ac-4230-bd22-b0a145e38190?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `339af501-90ac-4230-bd22-b0a145e38190`. "Type to make video", an add-photo button, a segmented Image / Video switch, a settings icon and send, over the keyboard.
- [CapCut: creating a video with the AI agent (flow)](https://mobbin.com/flows/6959bb66-1364-4c89-a32a-53d189057f6b?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `6959bb66-1364-4c89-a32a-53d189057f6b`. The agent states its plan in words before generating: "I'll use seedance1.5 to generate a 6-second, 720p video" and "Your free credits will be deducted".

**Pattern.** One text field, a mode switch, references as thumbnails above the text, settings one tap away.

**Recommendation for Proofreel**
- A text field that accepts 2,000 characters (Dreamina's limit is a complaint) with a counter after 1,500. Reference thumbnails above it. The send button is replaced by the priced primary button (see section 4).

## 3. Quality, length and shape

**References**
- [Grok: video settings](https://mobbin.com/screens/1883752b-95d5-4ed3-92dc-927e1574aee8?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `1883752b-95d5-4ed3-92dc-927e1574aee8`. A sheet "Video Settings": Duration 6s / 10s, Resolution 480p / 720p (segmented), Aspect Ratio as a row of shape icons (2:3, 3:2, 1:1, 9:16, 16:9).
- [TikTok: Fast vs High quality](https://mobbin.com/screens/693e4bef-1de6-4a1a-b30c-55044d85c549?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `693e4bef-1de6-4a1a-b30c-55044d85c549`. Two rows: "Fast · ⚡14 tries · Faster generation, supports multi-shots · 5-10s" and "High quality · ⚡14 tries · Cinematic and detailed, supports multi-shots and audio · Audio · 5-15s". The composer reads "Only use photos of others with their permission".
- [TikTok: create video settings](https://mobbin.com/screens/18a7e4da-3502-464c-aa9c-da20179b7ced?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `18a7e4da-3502-464c-aa9c-da20179b7ced`. Photo on top, prompt, **Generate ⚡14**, then rows Model "Video · Fast", Refine prompt "Precise", Aspect ratio "Keep as original", Duration 5s / 10s.
- [GitHub: models grouped by cost](https://mobbin.com/screens/dd3b0165-b93d-41c1-b8e6-2a40f9988134?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `dd3b0165-b93d-41c1-b8e6-2a40f9988134` (structure only). Groups "Fast and efficient" with the caption "Use fewer credits", "Proficient and versatile" with "Use more credits", and "Highly powerful".
- [Fabric: AI usage dots per model](https://mobbin.com/screens/14efd075-e797-44ea-9698-610847dcca3a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `14efd075-e797-44ea-9698-610847dcca3a` (structure only). A searchable model list with an "AI usage" column of one to five dots, red for the most expensive.

**Pattern.** People choose a tier, not a model. Tiers carry a plain description and a cost signal. Shape is chosen by icon.

**Recommendation for Proofreel**
- Three tiers in one segmented control: **Draft** (480p, fastest), **Standard** (720p) and **Best** (720p or 1080p, slower). Each shows "x seconds per second" when it is not 1. Length 4 / 6 / 8 / 10 s. Shape icons 9:16, 1:1, 4:5, 16:9. Sound on or off.

## 4. The price on the button

**References**
- [CapCut: estimated credits under the settings](https://mobbin.com/screens/255c9aa0-5141-4ffe-9a83-21b7c371638d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `255c9aa0-5141-4ffe-9a83-21b7c371638d`. Tabs Image to video / Omni reference / Text to video; Model "Dreamina Seedance 1.0 Fast"; Video settings "10s, 480p, 1:1, x1"; then "Estimated credits needed ✦20" on the left and "Credits left 0" on the right, above **Generate**.
- [CapCut: credits will be consumed (flow)](https://mobbin.com/flows/0ea5e1f5-22d2-4fe2-baa3-f37e05e77420?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `0ea5e1f5-22d2-4fe2-baa3-f37e05e77420`. A dialog "Credits will be consumed: Applying this feature will consume 20 credits. You have 0 credits left." with a "Don't remind again" checkbox, Confirm and Cancel.
- [CapCut: "Use needed 1 · Free uses left 2"](https://mobbin.com/screens/22ba503b-abe5-4e74-bf1c-7976f8e1eeb0?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `22ba503b-abe5-4e74-bf1c-7976f8e1eeb0`. The same two numbers sit on either side above Generate.
- TikTok's **Generate ⚡14** above (`18a7e4da`) and Canva's "Use 1 of 500 credits. Refreshes 12/1/24" ([flow 233e777f](https://mobbin.com/flows/233e777f-3e07-4872-bf9d-9155a2519182?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)).

**Pattern.** ByteDance's own apps show the cost next to Generate and what is left. Canva writes it as a sentence. CapCut adds a confirm dialog, which people learn to dismiss ("Don't remind again").

**Recommendation for Proofreel**
- The button label carries the cost in seconds: **Make it move · 6 s**. The line under it: "Uses 6 of your 142 seconds. Refunded if it fails." Tapping the line opens the breakdown (tier, length, sound).
- No confirm dialog for normal renders; a confirm only when one render uses more than 25% of the balance.

**Gaps**
- None of these says what happens if the render fails or misses. We add "Refunded if it fails" to the line.

## 5. Four previews to choose from

**References**
- [CapCut: 2x2 image results](https://mobbin.com/screens/22ba503b-abe5-4e74-bf1c-7976f8e1eeb0?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `22ba503b-abe5-4e74-bf1c-7976f8e1eeb0`. Date and prompt, chips "General1.1 · 1:1", a 2x2 grid, **Modify** and **Regenerate** under it.
- [Character AI: pick one of four](https://mobbin.com/screens/2855405c-7adc-42be-8b55-77af1287c326?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `2855405c-7adc-42be-8b55-77af1287c326`. "Edit Photo": a 2x2 grid with a blue ring on the chosen image, the prompt in a field, **Generate**, "Or you can upload your own" **Upload**, and **Save**.
- [Grok: stills with a play button to animate](https://mobbin.com/screens/12a25220-4cf0-4f37-ba32-1c526c5149bf?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `12a25220-4cf0-4f37-ba32-1c526c5149bf`. Two stills for "Healthy meal", each with a play icon in the corner that turns it into a video; a row of download, share, thumbs and regenerate; suggestion rows "in watercolor style", "surrounded by herbs".

**Pattern.** Four options in a 2x2 grid, a clear selected state, and a way to change the prompt. Grok is the only one that links a still to its video with one tap.

**Recommendation for Proofreel**
- A 2x2 grid of 9:16 previews that fill in one by one, a ring on the chosen one, a re-roll icon on each tile, and the priced **Make it move** button that animates the chosen still.

**Gaps**
- No app shows previews as free and the video as the paid step. No app re-rolls a single tile.

## 6. Prompt help

**References**
- [Grab: rewrite this for me](https://mobbin.com/screens/a5456765-a7ec-4ec5-be32-895793924700?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `a5456765-a7ec-4ec5-be32-895793924700` (structure only). The original text in quotes, three rewritten options as radio cards, chips Proofread / Puns / Emojis / Shorten, **Cancel** and **Apply** (disabled until one is picked).
- [Suno: style chips above the prompt](https://mobbin.com/screens/f9a9d522-038c-4973-87eb-32326e1c05e9?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `f9a9d522-038c-4973-87eb-32326e1c05e9`. Chips Advanced, anthemic, pop rock, slow above "Describe genre and lyric changes...".

**Recommendation for Proofreel**
- A "Help me write it" icon in the composer returns three rewrites as radio cards with Apply. Style chips (Cinematic, Cartoon, Anime, Handheld phone, Claymation) add one phrase each.
- Always show the exact prompt we will send (Google Flow's agent rewrote prompts "without showing me what it sent", review 2026-11-26).

## 7. Checking before charging

**References**
- [Google Arts & Culture: "Images of People"](https://mobbin.com/screens/d4260145-ba1f-458d-9d72-dcaab86d4834?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `d4260145-ba1f-458d-9d72-dcaab86d4834`. Before processing: "Unfortunately this feature is not designed for use with images of people. Please try a different photo, or if you would like to remix your selfies with AI then you can check out Art Selfie 2." with **Try Art Selfie 2** and **New Photo**.

**Pattern.** The app says no before doing work, says why in one sentence, and offers the next step.

**Recommendation for Proofreel**
- A preflight runs when the user taps the priced button. If the request will be declined or must change model, a sheet says so before any seconds move: what we found, what we can do instead, and "No seconds used."

**Gaps**
- No AI video app on Mobbin showed a preflight. Every block we saw happens after generation (ElevenLabs, TikTok).
