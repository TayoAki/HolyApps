# Mobbin references: Onboarding, piano setup and paywall

Research notes from a Mobbin MCP search pass (iOS), 2026-11-28. mymusic5 and the main piano apps are not on Mobbin, so these are analog apps that solve the same job; Duolingo's Music course is the one real piano-practice product indexed. Links open on Mobbin; image links expire after 30 days. Everything cited here is saved in the Mobbin collection "Keyleaf flows (mymusic5 rival)" with the flow IDs as comments. The synthesised recommendations live in [../flow-spec.md](../flow-spec.md).

## 1. Welcome and the first questions (ACT-01, ACT-02)

**References**
- [Brilliant: onboarding with account and trial (flow)](https://mobbin.com/flows/7ffbd4f0-78d1-49be-bf0d-9c90cac00e8c?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `7ffbd4f0-78d1-49be-bf0d-9c90cac00e8c`. A wordmark splash, "You'll fit right in" with an illustration, "How will learning fit into your day?" with four icon rows (Morning routine, Quick break, Nightly ritual, Another time), "Create a free account to discover your personalized learning path" with Apple, Google and Facebook buttons and "Continue with email", then "How your Premium free trial works".
- [Brilliant: onboarding with level cards (flow)](https://mobbin.com/flows/20ad012b-2683-4c0c-beb8-8ff62c6f509e?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `20ad012b-2683-4c0c-beb8-8ff62c6f509e`. A mascot bubble asks "What's your top goal?" over six icon rows. The level step is a 2x2 grid of cards (Beginner, Novice, Intermediate, Advanced), each with a one-line code sample at the top and a short description ("I want to start from the basics"). The mascot replies to each answer ("So we speak the same language(s). Cool.").
- [Nibble: onboarding (flow)](https://mobbin.com/flows/5df9112e-cba3-41a0-bad1-cf6ea08161e6?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `5df9112e-cba3-41a0-bad1-cf6ea08161e6`. "What do you want to dive into first? Choose up to 3 topics" with emoji rows and checkboxes; Continue stays grey until something is picked. A later screen primes push notifications with a fake notification card.
- [Duolingo: "Practice on your real piano"](https://mobbin.com/screens/1e355853-bc73-4fe0-8b5b-96c7824216b4?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `1e355853-bc73-4fe0-8b5b-96c7824216b4`. A purple header with an illustrated keyboard and a music stand, then star-filter chips (All, 1 star, 2 stars) and a song list with "NEW" and lock badges per unit.

**Pattern.** One idea per screen. Level is chosen from cards that each show a tiny sample of what that level looks like, not from abstract labels. Multi-select says how many you can pick and keeps Continue disabled until you do. Brilliant answers every pick with a short reply.

**Recommendation for Keyleaf**
- Level step as four cards, each with a one-bar notation sample drawn in the app (Level 1: single notes with letter names; Level 2: melody plus a whole-note bass; Level 3: melody plus a chord; Level 4: two full hands). The card the user picks becomes their default level.
- Keep it to three questions before the first song: level card, what you play on, favourite kinds of music (choose up to 3). More questions can come after the first song is playing.
- Reply to each answer in one line ("Level 1: we'll write the melody with note names.").

**Gaps**
- No music app's onboarding was indexed besides Duolingo's, which never asks about level.

## 2. Real piano setup and permissions (ACT-03, PRAC-03)

**References**
- [Duolingo: Music live piano mode (flow)](https://mobbin.com/flows/f801f2b5-a4e3-4529-82ea-615237d3de52?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `f801f2b5-a4e3-4529-82ea-615237d3de52`. A full-purple screen: keyboard illustration, a "LIVE PIANO MODE" pill, "You'll need a real piano to use this mode" and one "GET STARTED" button, followed by the real-piano song list.
- [Duolingo ABC: microphone priming](https://mobbin.com/screens/5ac02ec1-67f7-4297-ba40-53d95c97e9a0?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `5ac02ec1-67f7-4297-ba40-53d95c97e9a0`. "Allow speaking exercises", a mascot, and the promise "We won't store any voice data!" above one Continue.
- [Spotify: DJ microphone priming](https://mobbin.com/screens/0831a00e-8379-44a1-8992-f3e79dcd3cdb?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `0831a00e-8379-44a1-8992-f3e79dcd3cdb`. Two rows with icons: "DJ will need mic access. Your microphone will only be on while you're making a music request" and "You're in control" with a Settings link, then Continue and Not now.
- [Runna: Connect Watch](https://mobbin.com/screens/fe697088-42ce-4ed0-8765-c865f6536d00?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `fe697088-42ce-4ed0-8765-c865f6536d00`. One sentence on why ("so we can coach you through your workouts live"), then a list of brands (Apple Watch, Garmin, Coros, Fitbit, Suunto), each with an info icon and a chevron.
- [Roku: Let's connect your Roku](https://mobbin.com/screens/078311ac-cb2b-4d3c-9863-0a43aef1d089?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `078311ac-cb2b-4d3c-9863-0a43aef1d089`. "Available on this network" with one device card (name, serial, "Connect device") and "Need help?" below.
- [SmartThings: searching for devices](https://mobbin.com/screens/f4b1811e-3d31-4e1a-a953-d87e2eadec7d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `f4b1811e-3d31-4e1a-a953-d87e2eadec7d`. "AVAILABLE DEVICES" with a spinner, one found TV with "Add", and "Searching for devices" underneath.
- [State Farm: beacon pairing](https://mobbin.com/screens/fd0601e1-8db9-4d54-b7fd-2f783b70aa11?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `fd0601e1-8db9-4d54-b7fd-2f783b70aa11`. "It may take up to 30 seconds for a beacon to be found" and a red "My beacon isn't showing up" help link.

**Pattern.** Hardware setup starts by stating the requirement plainly (Duolingo). Permission priming explains when the mic is on and what is kept (Duolingo ABC, Spotify). Device pairing shows a live search state, the device found as a card with one action, a time expectation and a "not showing up" escape (Roku, SmartThings, State Farm).

**Recommendation for Keyleaf**
- One "What do you play on?" screen with three big cards: Digital piano or keyboard with USB/Bluetooth, Digital piano without a cable, Acoustic piano. The first opens MIDI connect; the other two go to mic priming.
- Mic priming copy: "Keyleaf listens only while you practise or record a song. Practice audio never leaves your phone." Continue and Not now.
- MIDI connect: "Plug in a USB cable, or turn on Bluetooth MIDI on your keyboard." Live list of found devices as cards with Connect, "Searching…", "Can take up to 20 seconds", and "My keyboard isn't showing up" (opens a help sheet with cable and Bluetooth tips, and "Use the microphone instead").

**Gaps**
- No MIDI or instrument-pairing screen was found; the pairing references are smart-home and fitness apps (structure only).

## 3. The first result (ACT-04)

**References**
- [Brainly: "It's ready!"](https://mobbin.com/screens/d8477686-4cbc-4ab3-9509-de8da59e2e0a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `d8477686-4cbc-4ab3-9509-de8da59e2e0a`. A mascot, "It's ready!", "I've built a short first round based on your recent materials. You can review and edit it to make sure it fits… or jump straight into practice", with "Review questions" (outline) and "Practice now!" (filled).
- [Duolingo: completing a music lesson (flow)](https://mobbin.com/flows/93f3e3ec-a6f7-44c4-9319-81930368110a?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `93f3e3ec-a6f7-44c4-9319-81930368110a`. Landscape exercises ("Play the note E" with a big keyboard, "Drag the notes to the keys") ending on a portrait result: "You made 0 mistakes. Confetti time!" with three stat tiles (TOTAL XP 20, AMAZING 100%, BLAZING 1:11) and CLAIM XP.

**Pattern.** AI output is handed over with a choice: check it first or use it now (Brainly). The first practice ends on a short, positive summary with two or three numbers (Duolingo).

**Recommendation for Keyleaf**
- When the first arrangement is ready: "Your song is ready at Level 1" with "Play the first line" (filled) and "Look it over" (outline), the Brainly split.
- After the first line, a small celebration with two numbers (notes played, time) and "Keep going" before any paywall.

## 4. Paywall with a subscription and a one-time purchase (ACT-05)

**References**
- [Halide: plans with a one-time purchase](https://mobbin.com/screens/abd90dc4-7eae-4d8c-92b8-121f9e14503b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `abd90dc4-7eae-4d8c-92b8-121f9e14503b`. Three stacked cards: yearly subscription (highlighted, with the monthly equivalent), "One Time Purchase S$ 99.98 once", and monthly. "Start Free Trial, 7-day free, then S$29.98/year" and "See what's included".
- [Calm: grouped plans and renewal reminder](https://mobbin.com/screens/4c9d15dc-9785-4a9b-8c1f-64a17d5c1e27?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `4c9d15dc-9785-4a9b-8c1f-64a17d5c1e27`. "7-Day Free Trial" group (Individual yearly, Family) and a separate "No Free Trial" group (Monthly), "Try Free & Subscribe", a "Remind me 2 days before renewal" toggle and the full price sentence underneath.
- [Liven: plan list with a trial toggle](https://mobbin.com/screens/a612cffd-939d-471f-9b89-bf734058ab1a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `a612cffd-939d-471f-9b89-bf734058ab1a`. A review quote at the top, "Full access plan" cards (3-day trial then weekly, Annually, Lifetime), an "Enable free trial" toggle, Restore in the header and "Billed weekly, subscription is auto-renewable. Cancel anytime."
- [Brilliant: "How your Premium free trial works"](https://mobbin.com/flows/7ffbd4f0-78d1-49be-bf0d-9c90cac00e8c?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) `7ffbd4f0-78d1-49be-bf0d-9c90cac00e8c` (last step of the flow). A vertical timeline: crossed-out "Set your learning goals", "Today: Get Premium access", "Day 5: Trial reminder", "Day 7: Trial ends", then the price and "Start your 7-day free trial".

**Pattern.** A one-time option can sit in the same card list as subscriptions (Halide), and plans with and without a trial can be grouped so the trial is clear (Calm). Trust devices: a renewal reminder toggle (Calm), a timeline of when you'll be charged (Brilliant), Restore in the header (Liven).

**Recommendation for Keyleaf**
- Paywall after the first song is playing, not before. Top: "Keep going with more songs." Cards: **Plus yearly $39.99** (7-day free trial, $3.33/month shown), **Plus monthly $7.99**, and under a divider "Just one song? **$2.99**, yours to keep, all levels."
- A three-step timeline under the yearly card (Today: Plus starts; Day 5: we remind you; Day 7: trial ends) and a "Remind me before the trial ends" toggle that schedules a local notification.
- Plain "Not now" in the top corner, Restore purchases, and the fair-use line ("Plus includes up to 30 new songs a month") on the paywall itself.

**Gaps**
- No paywall shows "buy this one item" next to a subscription the way Keyleaf needs; Halide's lifetime card is the closest structure.
