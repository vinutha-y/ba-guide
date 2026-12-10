# Brand and design tokens

Palette given by Vinutha on 10 Dec 2026. These three are fixed; everything else is derived from them.

## The three colours

| Name | Hex | Where it is used |
|---|---|---|
| Mocha brown | `#5B4632` | Borders, checkbox fills, muted and inactive states |
| Champagne gold | `#F4D9A0` | Headings, key figures, primary text emphasis |
| Burnt amber | `#C8792C` | Buttons, progress bars, anything active or live |

## Derived neutrals (dark theme)

All warmed toward the mocha so nothing reads as grey.

| Token | Hex | Role |
|---|---|---|
| page | `#1C1611` | Page background |
| card | `#251E16` | Card and panel background |
| raised | `#2B2218` | Highlighted card, callout background |
| rule | `#332920` | Hairline dividers, chip backgrounds |
| edge | `#4A3B2A` | Visible borders on interactive elements |
| muted | `#9C8A70` | Secondary body text |
| faint | `#8F7D63` | Labels, captions |
| dim | `#6F6049` | Placeholder text, disabled |
| body | `#EFE4D2` | Primary body text |

## Light variant (offered, not yet chosen)

Champagne becomes the page, mocha becomes the text, amber stays the accent.
`page #FBF4E6` · `border #E3D2AE` · `track #EADCC0` · `text #5B4632` · `muted #7A6A52`

## Type — SETTLED

An earlier draft of this file said Fraunces + Inter. **That is superseded.** The approved direction, matching the reference image and the built hero, is:

- **Cormorant Garamond** (Google Fonts, weight 300) — display only: headlines, big figures, the brand mark. High-contrast old-style serif, set large with light tracking. Never below about 19px.
- **Jost** (Google Fonts, weights 300–500) — everything else: nav, labels, body, counters. Small sizes with wide tracking (`letter-spacing: .2em`, `text-transform: uppercase`) for labels; plain 13–16px for body.

Neither family has a width axis, so every `font-stretch` rule from the old Archivo-based CSS is dropped rather than translated. Where the old design got presence from expanded weight, the new one gets it from size and from the serif's contrast.

## Accent discipline — the rule that must be enforced

The original CSS claimed lime was "only for what is live or done" but did not honour it: roughly a dozen selectors used it correctly, and twenty-plus used it as a generic hover, focus or decoration colour.

**In this design that rule is enforced, not merely stated.** Burnt amber means *live or done* and nothing else: the active nav item, progress fills, the done toggle, the current concept, the bottleneck in the hero.

Everything that was a decorative lime hover becomes **champagne or a neutral lift** instead.

**One deliberate exception:** the global `:focus-visible` ring stays high-contrast rather than amber. Amber is far darker than the lime it replaces, and the focus ring is the one accent the whole site depends on for keyboard accessibility. Use champagne `#F4D9A0` at 2px with an offset — pale on a dark ground, so it reads strongly.

## Contrast rules

- **Champagne is a display colour.** Headings, large figures, the brand mark. Never small body text, never secondary labels — it is too pale to carry at 13px.
- **Body text is `#EFE4D2`**, muted text `#9C8A70`, faint labels `#8F7D63`.
- Check anything champagne under 18px before shipping it.

## Rules for the 3D hero

1. **The animation belongs to the landing screen only.** It occupies the first viewport. As soon as the visitor scrolls past it, it fades out and the render loop stops. It must never appear behind the roadmap, the track sheet, the timer or any other section.
2. **It must stop costing anything when hidden.** The loop returns early once it is off screen, so the GPU is released rather than animating behind content nobody is looking at.
3. **It is not scroll-driven.** It runs its own repeating cycle (As-Is → Analysis → To-Be), so it is alive the moment the page opens without the visitor having to scroll. Scroll position controls only the fade.
4. **The content below it is ordinary opaque page**, sitting above the canvas in z-order on the deep brown ground.

## What the animation shows

A swimlane process map — four lanes (Customer, Front office, Back office, Finance) with work flowing **right to left**. In As-Is the work zig-zags across all four lanes, queues at the Finance approval bottleneck, and a third of it falls back along a rework arc. The analysis phase names the problems; the To-Be phase morphs the layout to two lanes with three steps removed and no loop. Counters read Handoffs, Rework loops and Cycle time — the three numbers that go in a business case.

Lane labels sit at the **entry (right-hand) end** so they never collide with the headline on the left.

## Designs

Design canvas: https://claude.ai/artifact/7uRFwbDqKkjyxnj6jXQj4B

Seven artboards — Home, Roadmap, ECBA exam, Track sheet, Study timer, Phone, Palette.
