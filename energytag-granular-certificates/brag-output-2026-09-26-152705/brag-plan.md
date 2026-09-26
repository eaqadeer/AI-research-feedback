# Brag Plan: GranuleWorks

## What is this app?
GranuleWorks is an isometric town, running live in the browser, that IS one EnergyTag settlement interval — a solar array and a wind farm meter real generation, a certificate gets minted and matched against a buyer's consumption in that same interval, and the gap between "matched" and "just generated somewhere that day" plays out as an actual van driving to an actual bank silo or an actual residual depot.

## The angle
The joke/premise: nobody explains a settlement-matching standard by building a town for it — except this did, and it's not decoration. The town's numbers are the real model (drag a slider, every unsettled interval recomputes from scratch). The video's angle is "we didn't animate a metaphor, we simulated the thing and gave it streets."

## Hook (first 2-3 seconds)
Paper-cream screen, serif type, centered: "One settlement interval." A beat. Then: "Laid out as a town." Cut hard to the isometric town, already alive, van mid-route.

## Key moments (the middle)
- The van rolling past labeled stations in sequence — Meter Row → Issuance Office → Ledger Vault — HUD interval counter ticking (1/8 → 2/8) and "Granular match" percentage updating live, not decorative.
- A slider drag (Solar capacity) shown as a real UI interaction — cursor grabs the handle, drags — and the coverage bars in the inspector panel instantly recompute and re-fill. No cut, no fake continuity: the same interval visibly re-settles.
- The two scores placed side by side and pulling apart: "Naive annual score" climbing smoothly toward 100% while "Granular score" stalls lower — the exact gap the project exists to expose.

## Outro / punchline
Redemption Hall's stamp comes down on a matched certificate. Hard cut to wordmark: "GranuleWorks." Subline: "Every megawatt-hour, on the record, for the interval it actually covered." Small final tag: built from the isometric-explainer skill.

## User flow worth showing
Entry → key action → result, pulled straight from the model, not the landing page:
1. **Entry:** Meter Row reads this interval's real solar/wind output; Issuance Office mints one certificate per device.
2. **Key action:** Matching Yard compares available supply (fresh + banked) against the buyer's metered consumption for that same interval — and the whole comparison redraws live when a capacity slider moves.
3. **Result:** Redemption Hall retires whatever matched (stamp down); whatever's left either banks at the Silo (surplus) or falls to the grid mix at the Residual Depot (shortfall).

## Tone
- Preset: polished
- Creative direction: a small, exact machine, explained as a diorama — played straight, like a serious engineering demo that happens to be delightful
- Interpretation: fewer, longer-held scenes; confident pacing over rapid cuts; let the real numbers and the real interaction be the impressive part, not editing tricks. Restrained camera moves, no gimmicks.

## Format: landscape — 1920x1080
## Duration: 19s

## Visual identity (from the project)
- Background: #f6f4ee (paper)
- Accent: #8a5a3c (warm brown), with #b8503f (hot/redeem) and #5f8a52 (good/match) as supporting signal colors
- Text: #33302b (ink), #5c574f (ink-soft) for secondary copy
- Display font: "Iowan Old Style" / Palatino / Palatino Linotype / Georgia (serif)
- Body font: system-ui / -apple-system / "Segoe UI" / Roboto (sans)
- Strongest visual element: the isometric canvas town itself — the van's route past named stations, with the live HUD (interval count, granular match %, bank lots) and the inspector's real-time coverage bars

## Share copy (draft)
We built a tiny isometric town where every megawatt-hour has to prove it showed up in the same half-hour it was used. GranuleWorks turns the EnergyTag Granular Certificate standard into something you can actually watch settle, interval by interval.

## Audio direction
- Role: warm bed with sparse, professional accents
- Music: light, mallet/acoustic-forward instrumental bed — unhurried, a little wonder in it, nothing electronic or corporate-stock
- Music treatment: enters under the hook at low volume, settles under the town reveal, a small swell exactly as the naive/granular scores pull apart, gentle fade under the wordmark
- Music cue guidance: no bundled track selected yet — detect cues at composition time via `npx hyperframes beats`; target one strong cue at the hard cut into the town (Scene 2 start) and one at the score-divergence beat (Scene 3); no cue needed under the outro fade
- Audio-reactive treatment: subtle — HUD numeral updates and bar fills may take a faint presence/brightness cue from the music's energy; no waveform or beat-bars
- SFX posture: sparse, motion-matched, professional restraint
- Audio-coupled moments: soft mechanical tick on each HUD interval increment; a light "thunk" on the slider drag as bars re-fill; the Redemption Hall stamp gets its own dry, satisfying hit — the one SFX moment allowed to stand out
- Restraint rule: never let SFX turn this into a game; no whooshes, no risers, no cartoon stingers — this is a precise instrument, not an arcade

## Storyboard

### Scene 1 — Hook — 3s
Paper-cream full-bleed background. Serif display type, centered, two-line reveal: "One settlement interval." (hold ~1s) → "Laid out as a town." (hold ~1s). No town visible yet.
Sequential/interaction: yes — the two lines arrive one after the other, each held to full readability before the next
Audio intent: quiet anticipation, not a punchline yet
Audio-coupled idea: none beyond music entering under the second line
Music: bed enters low
Transition mood: hard cut → Scene 2

### Scene 2 — Reveal / entry — 5s
Hard cut into the isometric town, already mid-shot on the van. Camera follows it past Meter Row (solar/wind meters flash a reading), then Issuance Office (a certificate icon appears above the van), then Ledger Vault. HUD visible top-left: interval "1 / 8" ticking to "2 / 8", labels rendered as in the real UI.
Sequential/interaction: yes — three stations pass in order, each with its own one-beat visual confirmation (meter flash → certificate icon → vault check)
Audio intent: the mechanism starting up, calm momentum
Audio-coupled idea: soft mechanical tick on each HUD interval increment
Music: bed under, steady
Transition mood: clean → Scene 3

### Scene 3 — Key action / the recompute — 7s
The inspector panel's coverage bars, mid-fill, with the "Granular match" HUD number live. A cursor grabs the Solar capacity slider and drags it — bars instantly redraw (no cut). Then the two running scores appear side by side: "Naive annual score" climbing toward a high number, "Granular score" holding noticeably lower, the gap between them visually called out (a bracket or shaded band between the two bars).
Sequential/interaction: yes — slider drag is a simulated interaction (cursor visibly grabs and moves the handle); the two scores land one after the other, each held long enough to read, then the gap is emphasized
Audio intent: this is the "aha" — a small, earned swell, not a drop
Audio-coupled idea: light thunk on the slider drag as bars re-fill; a subtle swell under the gap reveal
Music: swells slightly at the gap reveal, then settles
Transition mood: soft → Scene 4

### Scene 4 — Result / outro — 4s
Van arrives at Redemption Hall; the stamp comes down on a matched certificate (this scene's one standout SFX hit). Hard cut to wordmark on paper background: "GranuleWorks", subline "Every megawatt-hour, on the record, for the interval it actually covered.", small closing tag "Built from the isometric-explainer skill."
Sequential/interaction: yes — stamp-down happens, then hard cut to type; wordmark and subline arrive together, tag settles half a beat after
Audio intent: satisfying close, no big cinematic swell — quiet confidence
Audio-coupled idea: the stamp thunk; music fades under the wordmark
Music: fades out
Transition mood: hard cut, then hold to end

**Music mood for this video:** polished / quietly impressive — warm, unhurried instrumental, not cinematic-epic and not corporate-stock
**Audio summary:** A restrained instrumental bed carries the whole video at low presence, rising once for the granular-vs-naive score reveal and marking exactly two moments with SFX — the interval ticks during the town walk-through and the Redemption Hall stamp — so the mechanism, not the soundtrack, stays the star.
