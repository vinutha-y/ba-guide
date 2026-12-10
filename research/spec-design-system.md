# Design system inventory — for the restyle to Business Analysis / warm palette

Source files inventoried: `source/style.css` (491 lines), `source/track/tracker.css`, `source/track/timer.css`, `source/track/glass.js`, plus `source/app.js`, `source/track/sync.js`, `source/track/timer.js`, `source/build.py` for mounting/loading context.

**Read `research/brand.md` alongside this document for the target palette.** One conflict to resolve before restyling: `research/brand.md` names **Fraunces** (display) + **Inter** (body/UI) as the new type, while the task brief that commissioned this inventory named **Cormorant Garamond** (display) + **Jost** (small wide-tracked UI text). These are different pairings with different behaviour (Fraunces has an optical-size/weight range and no width axis either, similar constraints to Cormorant; Inter is a normal grotesk, Jost is geometric/wide). Section 4 below gives the Archivo→new-display and IBM-Plex→new-UI translation rules in a way that works for *either* pairing, but **the restyling agent must confirm which pair is authoritative before touching type** — this document does not decide it.

---

## 0. DO NOT RESTYLE — `source/track/timer.css`

The study timer overlay (`.tm-overlay` and everything under it) is being kept **pixel-identical**. Do not change any color, font, size, radius, or animation in this file. It is listed here only so the boundary is unambiguous.

**Every selector in `track/timer.css` belongs to the excluded surface.** They all live under the `.tm-overlay` root class, so the rule is simple: **anything matching `.tm-overlay` or nested under it is off-limits.** For completeness, the selector families are:

- Root/layout: `.tm-overlay`, `.tm-ui`, `.tm-top-bar`, `.tm-main`, `.tm-stage`, `.tm-controls`
- Local custom properties scoped to `.tm-overlay` itself: `--bg` (#030407), `--fg` (#f2f4f8), `--fg-a/-b/-c` (alpha variants), `--fill` (#D4FF24, acid lime) — **these are a self-contained token set, independent of the page's `:root` tokens**, and must not be remapped to the new brand tokens.
- Today/status: `.tm-today`, `.tm-ring` (+ `.bg`/`.fg` sub-paths), `.tm-status` (+ `.run`, keyframe `tm-pulse`)
- Glass pill controls: `.tm-overlay .lg` (note: this is a *different* rule from the page's `.lg`, scoped locally), `.tm-close`, `.tm-primary`, `.tm-sel` (+ `select`, `option`), `.tm-swatches`, `.tm-sw` (+ `span`, `[aria-pressed]`), `.tm-custom` (+ `input` and its pseudo-elements, `.on`), `.tm-confirm` (+ `.q`)
- Flip-clock: `.tm-clock`, `.tm-unit`, `.tm-lab`, `.tm-card` (+ `.flipping`), `.tm-half`, `.tm-top`, `.tm-bot`, `.tm-d`, `.tm-flt`, `.tm-flb` (+ `::after` and keyframes `tm-ft`, `tm-fb`, `tm-fts`, `tm-fbs`, `tm-cast`), `.tm-split`, `.tm-notch` (+ `.l`, `.r`)
- Progress: `.tm-prog`, `.tm-bar`, `.tm-fill`, `.tm-prog-row`, `.tm-plabel`, `.tm-seg` (+ `button`, `[aria-pressed]`)
- Toast: `.tm-toast` (+ `.show`)
- Breakpoints: the `@media (max-width:640px)` block and the `@media (prefers-reduced-motion:reduce)` block at the end of the file

The timer's own font stack is hardcoded inline (`'IBM Plex Sans'`, `'IBM Plex Mono'`, and for the flip digits `'Archivo','Oswald','Roboto','Impact','Haettenschweiler','Arial Narrow'`) rather than referencing the page's `--disp`/`--body`/`--mono` tokens — **this is intentional isolation**, not an oversight, and is exactly why the timer survives the restyle untouched even after the page tokens change. Do not swap these font-family lists either.

The timer's glass mount (in `track/timer.js`) passes `background:{type:'tint', color: Store.setting('timerBg') || '#030407'}` — this tint colour is **user-selected via on-screen swatches** (see `.tm-sw`, `.tm-custom`), not derived from the site palette, so it is unaffected by, and must not be coupled to, the brand restyle.

---

## 1. Design tokens (`:root` in `style.css`, lines 9–20)

| Token | Value | Used for |
|---|---|---|
| `--void` | `#030407` | Page/ground background; text-on-lime (buttons, skip link, checkmarks, done-badge svg) — i.e. doubles as both "the dark ground" and "ink that reads on top of the bright accent" |
| `--void2` | `#070a12` | **Declared, never referenced anywhere in `style.css`.** Dead token — carry over or drop at the restyler's discretion. |
| `--panel` | `#0a0f1c` | Raised card background; only consumer is `.vcard` (video-library card) and the `<option>` background in native `<select>` dropdowns (hardcoded `#0a0f1c`, not actually via the token, in `.sel select option` and `.tk-sel select option`) |
| `--panel2` | `#0d1426` | **Declared, never referenced.** Dead token. |
| `--cobalt` | `#1558C9` | "Structure" accent: pressed chip background, phase-bar gradients, segmented-button pressed state, bars |
| `--cobalt2` | `#2f74ea` | Lighter cobalt: gradient highlights, HUD phase icon, rail progress gradient top |
| `--cobaltT` | `rgba(21,88,201,.16)` | Cobalt tint background, e.g. `.tag.cob`, rail-link hover background |
| `--line` | `rgba(80,130,230,.18)` | Hairline dividers (phase header rule, tool output divider) |
| `--line2` | `rgba(80,130,230,.32)` | Stronger borders (empty-state dashed border, chip/select borders) |
| `--lime` | `#D4FF24` | The "live/done" accent — see §2 for the full audit |
| `--limeT` | `rgba(212,255,36,.12)` | Lime tint background for badges/glows |
| `--ink` | `#eef2fb` | Primary body/heading text color |
| `--ink2` | `#b8c2d9` | Secondary text (ledes, descriptions, metadata) |
| `--mute` | `#9aa6c2` | Tertiary/placeholder text, labels, counts |
| `--disp` | `'Archivo',ui-sans-serif,system-ui,sans-serif` | Display font (headings, big figures, phase numerals) |
| `--body` | `'IBM Plex Sans',ui-sans-serif,system-ui,sans-serif` | Body/UI font |
| `--mono` | `'IBM Plex Mono',ui-monospace,SFMono-Regular,Menlo,monospace` | Numbers, code, data labels |
| `--r1` | `6px` | Smallest radius (not directly referenced by name search below but reserved for tight UI chrome) |
| `--r2` | `14px` | Standard card/button radius |
| `--r3` | `22px` | Large card/panel radius (hero HUD, tool panels, pillars, modules) |
| `--wrap` | `1240px` | Max content width |

There are also two tokens declared and used only inside `track/tracker.css` conceptually reusing the same names (it says "Uses the site tokens from style.css") — tracker.css adds no new `:root` tokens of its own; it consumes `--ink`, `--ink2`, `--mute`, `--lime`, `--limeT`, `--cobalt`, `--cobalt2`, `--cobaltT`, `--line`, `--line2`, `--void`, `--wrap`, `--r2`, `--r3`, `--body`, `--mono` directly.

### Proposed token mapping (dark theme)

Roles are preserved; only hues change. Values below come straight from `research/brand.md`'s "Derived neutrals" table, matched to the nearest role.

| Token | Old value | New value | Reasoning |
|---|---|---|---|
| `--void` | `#030407` | `#1C1611` (brand "page") | Ground/page background; also the "ink that sits on the accent chip" role splits — see note below |
| `--void2` | `#070a12` | `#1C1611` or drop | Dead token; if kept, same as page so it stays inert |
| `--panel` | `#0a0f1c` | `#251E16` (brand "card") | Raised surface role maps directly to brand's "card" |
| `--panel2` | `#0d1426` | `#2B2218` (brand "raised") | Dead token; if kept, matches brand's "raised" (highlighted card) role it was clearly reserved for |
| `--cobalt` | `#1558C9` | `#5B4632` (mocha brown) | "Structure" role — borders, pressed/secondary chrome, not the hero accent. Brand doc assigns mocha to exactly this role ("borders, checkbox fills, muted/inactive states") |
| `--cobalt2` | `#2f74ea` | `#4A3B2A` (brand "edge") | Lighter structure tone used for gradients/highlights on top of mocha; "edge" is brand's "visible borders on interactive elements," the closest sibling tone |
| `--cobaltT` | `rgba(21,88,201,.16)` | `rgba(91,70,50,.16)` (mocha at same alpha) | Tint background keeps the same alpha recipe, new base hue |
| `--line` | `rgba(80,130,230,.18)` | `rgba(74,59,42,.5)` tuned from brand "rule" `#332920` — or simply `var(--rule)` | Hairline dividers; brand already defines a dedicated "rule" token (`#332920`) for exactly this purpose, so prefer adopting it directly rather than re-deriving an alpha mix |
| `--line2` | `rgba(80,130,230,.32)` | brand "edge" `#4A3B2A` (solid) or an alpha of it | Stronger border; brand "edge" is explicitly "visible borders on interactive elements" |
| `--lime` | `#D4FF24` | `#C8792C` (burnt amber) | Direct swap — the accent-for-live/done role, unchanged discipline, new hue per brand brief |
| `--limeT` | `rgba(212,255,36,.12)` | `rgba(200,121,44,.12)` (amber at same alpha) | Same tint recipe, new base hue |
| `--ink` | `#eef2fb` | `#EFE4D2` (brand "body") | Primary text |
| `--ink2` | `#b8c2d9` | `#9C8A70` (brand "muted") | Secondary text |
| `--mute` | `#9aa6c2` | `#8F7D63` (brand "faint") | Tertiary/label text |
| `--disp` | Archivo | Cormorant Garamond (or Fraunces — see conflict note above) | See §4 |
| `--body` | IBM Plex Sans | Jost (or Inter) | See §4 |
| `--mono` | IBM Plex Mono | **No warm monospace is specified in either doc.** Recommend keeping a neutral mono (IBM Plex Mono or a close warm-tinted alternative like JetBrains Mono / Space Mono) purely for tabular numerals/code — monospace is a functional choice, not a brand-color choice, so this is lower risk to leave as-is or swap for any geometric mono | Numbers/code legibility, not brand voice |
| `--r1/r2/r3` | 6/14/22px | unchanged | Radii are a layout decision, independent of palette |
| `--wrap` | 1240px | unchanged | Layout, independent of palette |

Two new roles brand.md defines that style.css's token set doesn't currently separate out — the restyler should decide whether to fold them into existing tokens or add new ones:
- **`dim` `#6F6049`** (placeholder/disabled text) — currently style.css has no distinct disabled-text token; disabled states fall back to `--mute`. Consider adding `--dim` for true disabled/placeholder contexts (e.g. `::placeholder`, `:disabled`).
- A light theme exists in brand.md ("offered, not yet chosen") but style.css hardcodes `color-scheme:dark` and has no light-mode branch at all — out of scope unless the restyler is asked to add one.

---

## 2. The accent discipline — is "lime only for live/done" honoured?

**Verdict: no, not consistently.** The rule is stated as a design brief in the file's header comment, but the CSS uses `--lime` far more broadly, as a general-purpose hover/emphasis/decoration color. Below is every selector that touches `--lime`/`--limeT`/the literal `#D4FF24`/`rgba(212,255,36,...)` in `style.css`, classified. (`tracker.css` and `timer.css` lime usage is noted separately at the end — timer.css is out of scope per §0.)

### Genuinely live/done (honours the brief) — keep amber here, unchanged in spirit

| Selector | What it marks |
|---|---|
| `.links a.on` | Currently-active nav section |
| `.navprog` (gradient to lime) | Scroll progress through the page — "how much is done" |
| `.kicker i` + `@keyframes pulse` | Hero "live" status dot |
| `#gpu[data-phase=prefill]~.hud .ph i` | Hero demo's current live phase |
| `.kvbar i` | Live stat-bar fill in the hero HUD |
| `.railline i` (gradient) | Scroll progress through the roadmap rail |
| `.rail a.on b` | Currently-active roadmap phase in the rail nav |
| `.phead .pmeta span:first-child` | Phase status label (e.g. progress count) |
| `.mod.open .mcode` | Module is open/expanded — arguably a UI state, not "done," borderline but tied to active interaction |
| `.mdone[aria-pressed=true]` (+ its `svg`) | **The** done-toggle in its checked state — exact match to the brief |
| `.mod.isdone .mcode` | Module marked done |
| `.mod.isdone .mt2 h4::after` | Done indicator dot on a module title |
| `.use i.on` | Marks a video/resource as already used/watched — a "done" signal |
| `.tp .tb i` (gradient, track-sheet teaser) | Progress-bar fill — live measure of completion |
| `.chip.fy[aria-pressed=true]` | An active filter toggle (arguably a UI "on" state rather than live/done, borderline) |
| `.tag.lime` | Generic "lime tag" variant — legitimate *only if* every place it's actually applied in the HTML is a live/done tag; the CSS alone can't confirm this, flag for the content author to verify |

### Violations — lime used as a generic accent/hover color, unrelated to live/done

| Selector | What it actually does |
|---|---|
| `::selection` | Generic text-selection highlight |
| `:focus-visible` (global) | Generic keyboard-focus ring, applies to *every* focusable element site-wide |
| `.skip` | Skip-to-content link background |
| `.brand b` | Logo wordmark accent letter |
| `.rule em` | Emphasis text inside a callout |
| `.pipe a:hover` | Generic link hover in the 5-step pipeline |
| `.search input:focus` | Generic input focus ring |
| `.mbtn:focus-visible` | Generic focus ring on module toggle |
| `.mside .fy` | "Recommended by Faradawn Yang" marker dot — a curation flag, not a live/done flag |
| `.res .fyb .ic`, `.res .rm2 .fyt` | Same FY-recommended marker, repeated |
| `.fld input[type=range]` (`accent-color`) | Native range-slider thumb color — pure decoration |
| `.big b` | Tool-panel computed output number — emphasis only |
| `.pill .pk` | Pillar card kicker label color |
| `.pill a:hover` | Generic link hover |
| `.vcard:hover` | Generic card hover border |
| `.vcard .vi` | Decorative icon chip background |
| `.papers a:hover b` | Generic link hover |
| `.projects .meas b` | Stat emphasis in project card |
| `.projects a:hover` | Generic link hover |
| `.blk.p` (week-rhythm "practice" block) | Category color, not a live/done state |
| `.vc h4 a:hover`, `.mtag:hover`, `.chaps a b`, `.fyv a.vt:hover`, `.qb:focus-visible`, `.qa .ans .qsrc a:hover`, `.cc a:hover` | All generic link hovers or focus rings, scattered across the library, FAQ and career sections |
| `.vc ul li::marker` | Decorative bullet color |
| `.mdone:hover` (unpressed state) | Hover affordance leading into the done toggle — borderline, but it fires before the item is actually done |

**Summary for the restyle:** roughly a dozen uses genuinely encode "this is live" or "this is done." The rest — more than 20 selectors — use lime as the site's default hover/focus/decoration color. If the new design keeps burnt amber *strictly* for live/done (as the brief for this inventory requests), **every selector in the "violations" table needs a different treatment** in the restyled CSS: likely champagne or a neutral `--ink`-family color for hover/focus states, and mocha/edge tones for decorative accents, so that amber is freed up to mean something again. This violations list **is** the restyling checklist the brief asked for.

`track/tracker.css` repeats the same pattern at smaller scale: legitimate uses are `.tk-live` (pulsing live dot), `.tk-done .tk-code`, `.tk-mini i`/`.tk-up` (progress fills), `.tk-goal` (goal line), `.tk-tabs button[aria-selected=true]`; violations include `.tk-btn` (primary button is *always* lime regardless of state), `.tk-chk input:checked+.tk-box` (any checked checkbox, not just "done" ones), `.tk-chip[aria-pressed=true]` is actually cobalt not lime so that one's fine, `.tk-rl a:hover`, `.tk-lt a:hover`, `.tk-switch[aria-checked=true]`. Treat tracker.css with the same scrutiny during the restyle even though it wasn't named explicitly in the brief.

---

## 3. Component inventory

For each component: selectors, appearance, states, responsive behaviour.

### Nav pill (`.nav`, `.navbar`, `.brand`, `.links`, `.navprog`, `.navbub`)
- `.nav` is a fixed full-width wrapper (`position:fixed;inset:0 0 auto 0`), pointer-events disabled on the wrapper so only the pill itself is interactive.
- `.navbar` is the visible pill: 60px tall, `border-radius:999px`, `background:rgba(5,8,16,.5)` with `backdrop-filter:blur(10px)` as a CSS fallback — but it also carries `.lg` behaviour (painted by the WebGL engine; see §"Liquid glass" below) with `.lg-lite` override when the engine can't draw it live.
- `.brand` is flex logo + wordmark, `b` (part of the name) in lime.
- `.links` is a horizontally scrollable nav-link row with edge-fade masks (`mask-image` gradient) and a hidden scrollbar; `.links a.on` marks the current section.
- `.navbub` is a sliding pill (`position:absolute`, animated `left`/`width`) that glides behind the hovered/active link — a glass "bubble" with spring easing `cubic-bezier(.3,1.35,.45,1)`.
- `.navprog` is a 2px progress line under the links, width driven by a `--p` custom property (0–1), gradient cobalt→lime.
- **States:** link hover (color brightens to `--ink`), active (`.on`, lime).
- **Responsive:** ≤640px hides the brand wordmark text, shrinks pill height to 56px; 641–1100px adjusts left padding only.

### Hero (`.hero`, `#gpu`, `.heroin`, `.kicker`, `.hero h1`, `.hero .lede`, `.ctas`, `.btn`, `.hud`)
- `.hero` is a near-fullscreen (`min(100svh,980px)`) section with a three.js GPU visualization (`#gpu`) absolutely positioned behind the text, masked to fade out at 64% height.
- `#gpu::before` adds a left-side dark gradient scrim so text stays legible over the 3D canvas; `#gpu.nogl` is the no-WebGL fallback (radial gradients standing in for the 3D scene).
- `.heroin` centers content vertically, with `pointer-events:none` on the wrapper and `auto` on children (so the canvas stays clickable/draggable beneath overlapping text).
- `.kicker` is a small live-status line with a pulsing lime dot (`@keyframes pulse`).
- `.hero h1` animates in line-by-line (`.ln>span`, staggered `translateY` rise), `clamp(44px,6.6vw,96px)`, Archivo at `font-stretch:125%`, weight 900.
- `.ctas` holds two `.btn` variants: `.pri` (lime gradient pill, dark text, soft inset highlight + glow shadow) and `.sec` (transparent/glass, lighter border, becomes `.lg-lite` tinted glass in the hero specifically).
- `.hud` is a glass stat card floating bottom-right, showing live phase name, a note, a stat grid (mono numbers), a `.kvbar` meter, and a `.legend`.
- **States:** CTA hover (`translateY(-1px)` + bigger glow on `.pri`; border brightens on `.sec`); `#gpu` cursor is `crosshair` (interactive).
- **Responsive:** ≤720px stacks hero into a column (`#gpu` on top at 56vh, then text, then `.hud`), turns `.hud` static instead of floating, shrinks h1 clamp range.
- **Reduced motion:** all entrance animations (`.ln>span`, `.lede`, `.ctas`, `.hud`, `.kicker i`) collapse to instantly-visible/no-animation.

### Buttons (`.btn`, `.tk-btn`, `.lnk`)
- `.btn` base: pill shape, 48px min-height, flex with icon slot.
- `.btn.pri`: lime vertical gradient background, dark (`--void`) text, white inset highlights simulating a glossy pressed-plastic look, outer glow shadow tinted lime.
- `.btn.sec`: transparent/glass border-only variant; gets `.lg-lite` treatment inside the hero.
- `.tk-btn` (track sheet's own button, same visual family but independently defined): lime fill by default — **this is a violation per §2**, since it's not only used for "live/done" actions. `.tk-ghost` and `.tk-danger` are its secondary variants (transparent-bordered, and a hardcoded red `#ff6b6b` for destructive actions — note this red is independent of the brand palette and probably should stay a status red, not be touched).
- `.lnk` is a plain underlined text-button (cobalt-light `#8fb6ff`, brightens to `--ink` on hover) used for inline "view more" actions.

### Phase rail (`.rm`, `.rail`, `.railline`, `.phase`, `.phead`)
- `.rm` is a two-column grid: a 220px sticky rail + the phase list.
- `.rail` sticks at `top:100px`, contains a vertical `.railline` (2px track) with an inner `i` fill that grows as a lime-topped gradient to show roadmap scroll progress, and an `ol` of phase links.
- `.phead` is a two-column grid: a huge outlined numeral (`.pn`, Archivo 900 at up to 76px, hollow stroke-only text via `-webkit-text-stroke`) beside the phase title and metadata row.
- **States:** `.rail a:hover` gets a cobalt-tint pill background; `.rail a.on` (current phase) turns ink-white with a lime-colored number prefix.
- **Responsive:** ≤1000px the whole rail is hidden (`display:none`) and the head grid collapses to one column.

### Module cards (`.mods`, `.mod`, `.mbtn`, `.mcode`, `.mside`, `.mbody`, `.minner`, `.concepts`, `.res`, `.side`)
- `.mod` is an accordion row; closed state shows a 3-column header button (`.mbtn`: code / title+excerpt / side-meta+chevron).
- Open state (`.mod.open`) tints the border cobalt and adds an inset glow; the body expands via a CSS grid trick (`grid-template-rows:0fr`→`1fr`, animated) rather than `max-height`, avoiding layout jank.
- `.mcode` (module number, mono) turns lime when open or when `.mod.isdone`.
- `.mside .fy` is a small lime dot flagging an FY-recommended module (curation marker, not a live/done marker — see §2).
cont.
- Expanded content (`.minner`) is a 2-column grid: concepts chip list (`.concepts span`, neutral chips) + resource list (`.res a`, numbered rows with an icon chip, title, meta row with a cobalt-light "level" tag and lime "FY-recommended" tag) alongside a `.side` column of boxed tips (`.side .box`, with `.box.do` variant tinted lime for "what to actually do").
- `.mdone` is the explicit done-toggle button (dashed border by default, fills solid lime with a check icon when `[aria-pressed=true]`).
- **Responsive:** ≤860px collapses `.minner` to one column, reorders `.mbtn`'s grid, hides type icons/count on small screens.

### Chips / tags / filters (`.tag`, `.chips`, `.chip`, `.search`, `.filters`, `.fbar`)
- `.tag` is a small pill label; `.tag.cob` (cobalt-tinted) and `.tag.lime` (lime-tinted) variants exist for category/status labeling.
- `.chip` is a larger filter toggle pill; default transparent/bordered, hover brightens border toward lime, pressed (`[aria-pressed=true]`) fills solid cobalt — except `.chip.fy` which fills lime instead when pressed (the "Faradawn Yang only" filter).
- `.search input` is a pill search box with an inline SVG magnifier icon baked into the background (`data:image/svg+xml`), focus state adds a lime border + glow ring.
- `.fbar`/`.fcount` are a small flex row showing filtered-result counts.

### Tool panels (`.tools`, `.tool`, `.thead`, `.sel`, `.tgrid`, `.fld`, `.seg`, `.out`, `.big`, `.mbar`, `.formula`, `.fig`)
- `.tool` is a glass card holding an interactive calculator (e.g. a cost/latency estimator): header with a `.sel` native dropdown (styled with a custom chevron background-image), a 2-column `.tgrid` of `.fld` controls (range sliders with `accent-color:var(--lime)`, or `.seg` segmented button groups), and an `.out` results region.
- `.out` contains a `.big` headline number (lime, large, light-weight Archivo-ish numeral by way of body font at big size), a `.sub` explanation line, a `.mbar` stacked proportion bar with a `.mleg` color-key legend, and an optional `.formula` `<details>` disclosure showing a `<pre>` code block.
- `.fig` is a relatively-positioned SVG diagram slot.
- **Responsive:** ≤1000px tools stack to one column; ≤460px `.tgrid` collapses to one column and padding shrinks.

### Library / video cards (`.lib`, `.libhead`, `.vgrid`, `.vc`, `.vtop`, `.use`, `.vfoot`, `.mtag`, `.chaps`)
- `.vc` is a flexible card (grid auto-fill, min 300px) with a top meta row (`.vtop`: series name in cobalt-light, `.use` dot-row showing watched/unwatched episodes as tiny squares that light up lime when `.on`), a title (`h4 a`, hover→lime), description, a bullet list with lime-colored markers, and a footer of `.mtag` (mono module-reference tag) pills plus `.chaps` chapter-link pills (mono chapter number prefix in lime).
- `.vc.top` variant gets a lime-tinted border for featured/top picks.

### FAQ / Q&A accordion (`.qa`, `.q`, `.qb`, `.qbody`, `.qa .ans`)
- Two-column grid of accordion `.q` items, same open/close grid-rows animation technique as `.mod`.
- `.qb` header: mono question-number, bold question text, chevron icon that rotates 180° when open.
- `.qa .ans` body: answer text + a `.qsrc` source-link row.
- **Responsive:** ≤860px collapses to single column.

### Career cards (`.career`, `.cgrid`, `.cc`)
- Simple 3-column (→2→1 responsive) card grid, title + description + a link that turns lime on hover.

### Track sheet dashboard (`track/tracker.css`, prefix `tk-`)
This is the largest single component system, layered on top of the shared tokens:
- **Banner** (`.tk-banner`): sticky top alert strip, lime-tinted, used for "you're mid-session" type notices.
- **Header/actions** (`.tk-head`, `.tk-headact`, `.tk-btn` family, `.tk-sel`, `.tk-pill`, `.tk-live` pulsing dot): primary actions row.
- **Stat tiles** (`.tk-tiles`, `.tk-tile`, `.tk-tv`, `.tk-ts`, `.tk-mini`): a 6-column (→3→2 responsive) grid of KPI tiles with a big mono number, trend text (`.tk-up`/`.tk-dn`), and a tiny inline progress bar.
- **Charts** (`.tk-charts`, 12-col span grid `.tk-c4…c12`, `.tk-card`, `.tk-svg`, `.tk-grid`, `.tk-goal` dashed goal line, `.tk-halo` text-with-stroke-outline for readability over chart fills, `.tk-leg` legend list, `.tk-heatwrap`/`.tk-heatleg` for a heatmap).
- **Phase bars** (`.tk-pbs`, `.tk-pb`, `.tk-pbl`, `.tk-bar`): horizontal comparison bars per phase.
- **Empty state** (`.tk-empty`): dashed-border placeholder.
- **Tooltip** (`.tk-tip`): fixed-position hover tooltip, dark glass background.
- **Module log panel** (`.tk-panel`, `.tk-tabs`, `.tk-grp`, `.tk-mod`, `.tk-mrow`, `.tk-mname`, `.tk-mprog`, `.tk-mtime`, `.tk-mexp`, `.tk-rl`, `.tk-ta` textarea): a tabbed, groupable list of modules with inline progress bars, expandable detail rows, a notes textarea.
- **Checkboxes** (`.tk-chk`, `.tk-box`): custom 22px rounded checkbox, lime fill + check glyph when checked.
- **Generic lists/tables** (`.tk-list`, `.tk-li`, `.tk-table`, `.tk-stack` — the last is a responsive pattern that turns table rows into labeled stacked cards below 720px using `data-label` attributes and `::before` content).
- **Data switch** (`.tk-switch`, `.tk-knob`): an iOS-style toggle, track turns lime-tinted and knob slides+recolors lime when checked.
- **Responsive breakpoints:** 1180px (tiles→3 cols), 1000px (phase-bar columns narrow, chart spans collapse, module row columns narrow), 720px (charts→1 col, tiles→2 cols, phase bars stack, header stacks, table→stacked cards), 420px (tile padding/min-height shrink).

### Rhythm/week planner (`.rhythm`, `.week`, `.day`, `.blk`, `.wkey`)
- 7-column week grid (→4 columns ≤600px) of `.day` cards, each holding colored `.blk` entries (`.s` study = light-blue, `.p` practice = lime, `.r` rest = dashed outline) plus a `.wkey` legend row.

### Papers / projects grids (`.papers`, `.projects`)
- `.papers`: 2-column list with large decorative counter numbers (`::before`, `counter(pp,decimal-leading-zero)`); `.projects`: 3-column cards with a giant translucent stroke-only ordinal numeral in the corner (`::before`, `-webkit-text-stroke`), a `.meas` measurement/result line with lime emphasis.

### Footer (`.foot`, `.footin`)
- Simple glass bar, flex row, text + nothing else notable.

### Liquid glass (`track/glass.js`) — mounting, options, and warm-palette implications
- **Mount sites:** `app.js` mounts on `document.body` (root host) with `background:{type:'aurora'}`, excluding `.tm-overlay`, and an `occluders` callback that treats the hero's `#gpu` canvas as opaque so glass elements over it fall back to `.lg-lite`. `track/sync.js` and `track/timer.js` each mount their own instance scoped to a dialog/overlay element, using `background:{type:'tint', color:...}` — the timer's tint is user-chosen (swatches), the sync dialog's tint is hardcoded `'#030407'`.
- **API:** `LiquidGlass.mount(host, {selector, background, zIndex, exclude, occluders})` → `{setBackground, refresh, pause, resume, destroy}`. `selector` defaults to `.lg` — every element bearing that class gets painted.
- **`background:{type:'aurora'}`** renders a drifting multi-blob gradient scene with two named colors baked into the shader itself: `cob`/`cobL` (cobalt, `vec3(0.0824,0.3451,0.7882)` / `vec3(0.184,0.455,0.918)`) and `lime` (`vec3(0.831,1.0,0.141)`) — **these are hardcoded inside `BG_FRAG`'s GLSL source in `aurora()`, lines ~57–71 of glass.js, not read from CSS custom properties.** To make the aurora read warm/gold instead of blue/lime, these three `vec3` literals must be edited directly in the JS (converting the brand hexes to 0–1 float RGB triples), and the grid-line tint (`vec3 gc = vec3(0.42,0.64,1.0)`, line ~75) likely wants a matching warm neutral too.
- **`background:{type:'tint', color}`** takes any CSS color string (hex/rgb) via `parseColor()`, and procedurally derives a lighter and darker variant of it for the same blob/light effect — this path needs **no JS edit**, only a different color argument at the call site (e.g. change `'#030407'` in `sync.js` to a brand dark-brown, though note the timer's own tint call is explicitly out of scope per §0).
- **`.lg-lite` CSS fallback** (defined inside `glass.js`'s injected `<style id="lg-css">`, not in `style.css`): a cheap CSS-only "frosted" look (`background:rgba(255,255,255,.05)` + linear-gradient sheen + `border:1px solid rgba(255,255,255,.14)` + inset highlight) applied automatically to glass elements the WebGL pass can't currently draw (nested/occluded/off-screen/pinned-position elements). `.lg-fallback` (on `body` or the host) is the full no-WebGL/context-lost fallback — a CSS radial-gradient scene standing in for the aurora, plus `backdrop-filter: blur` glass panels. Both of these fallback color recipes are neutral white-based overlays, so they don't need hue changes themselves, but the surrounding `--lg-bg` custom property (set via `setFallbackBg`, defaulting to `#030407`) should be updated to the new page/void token.
- **Where `.lg` is applied in markup:** the navbar, hero secondary button and HUD, tool panels, module/FAQ cards wherever marked up with the class, the track-sheet cards, and the sync/timer dialogs — i.e. almost every "card-like" surface in the design is a glass surface, not a flat CSS background. **This is the single biggest lever for making the new design feel warm**: the GLSL edits above are necessary, not optional, or every glass panel will keep rendering a cold blue/lime scene underneath a warm-colored page.

---

## 4. Typography

| Context | Selector | Size | Weight | `font-stretch` | Letter-spacing | Line-height | New-palette note |
|---|---|---|---|---|---|---|---|
| Generic heading reset | `h1,h2,h3,h4` | — | 800 | 118% | -.012em | 1.05 | base reset before per-level overrides |
| Section heading | `h2` | `clamp(32px,4.6vw,56px)` | 900 | 125% | -.025em | 1 | largest, widest expansion |
| Sub-heading | `h3` | `clamp(21px,2vw,26px)` | 700 | 112% | — | 1.15 | |
| Minor heading | `h4` | `17px` | 700 | 105% | — | 1.25 | barely expanded |
| Body text | `body` | `16.5px` | 400 | — | — | 1.6 | IBM Plex Sans |
| Lede paragraph | `.lede` | `clamp(17px,1.5vw,19px)` | — | — | — | — | max-width 62ch |
| Mono/numeric | `.mono` | inherits | — | — | — | — | `font-feature-settings:"zero" 1` (slashed zero) |
| Hero H1 | `.hero h1` | `clamp(44px,6.6vw,96px)` | 900 | 125% | -.025em | .98 | biggest expansion in the system |
| HUD phase label | `.hud .ph` | `20px` | 800 | 118% | — | — | |
| Phase numeral | `.phead .pn` | `clamp(48px,6vw,76px)` | 900 | 125% | — | .85 | stroke-only outlined numeral |
| Phase title | `.phead h3` | `clamp(24px,2.6vw,32px)` | 800 | 118% | — | — | |
| Nav brand | `.brand` | `17px` | 800 | 120% | -.01em | — | |
| Nav links | `.links a` | `14.5px` | — | — | — | — | |
| Module title | `.mt2 h4` | `18.5px` | (inherits h4: 700) | (inherits 105%) | — | — | |
| Tool big number | `.big b` | `clamp(40px,5vw,60px)` | 500 | — | -.03em | 1 | body font at light weight, not display |
| Chart big label | `.tk-svg .tk-big` | `30px` (mono) | 500 | — | — | — | |
| Track-sheet H2 | `.tk-h2` | `clamp(38px,5.4vw,68px)` | 900 | 125% | -.025em | 1 | |
| Uppercase labels | `.mlabel`, `.tk-eyebrow`, `.tk-table th` | `12.5px` | 500 | — | `.12em`/`.08em` | — | tracked-out small caps-style labels — **this is exactly the "small wide-tracked UI text" role the brief assigns to Jost** |

**Archivo's variable width axis has no equivalent in Cormorant Garamond (no width axis at all) and none in Fraunces either** (Fraunces varies optical size + weight + a "soft"/"wonk" axis, not width). The practical translation for every `font-stretch:112–125%` rule above:
- **For headings set in Cormorant Garamond:** drop `font-stretch` entirely (it's a no-op on a non-variable or non-width-axis family — browsers will silently ignore it, which is safe, but cleaner to remove). Recover the "expanded, confident" feeling Archivo's width gave through generous positive `letter-spacing` is wrong for Cormorant (it's a serif made to be set *tight*, not expanded) — instead lean on Cormorant's large optical size and italic/weight variants (it has a true italic, which Archivo-expanded doesn't) for emphasis, and keep the existing large `clamp()` sizes.
- **For the small UI labels in Jost:** Jost is geometric and already reads "wide" at normal tracking because of its circular letterforms; keep the existing `letter-spacing:.08–.12em` + `text-transform:uppercase` + small size recipe as-is, it's a good match for what the brief calls "small wide-tracked UI text."
- **If Fraunces/Inter is the authoritative pair instead:** Fraunces headings should drop `font-stretch` the same way, but *can* use its `font-variation-settings: "opsz"` axis to get a bolder display feel at large sizes instead; Inter is a normal-width grotesk so small uppercase labels lose none of their current tracking recipe.
- The mono tokens (`.mono`, `--mono`) are unaffected by this change either way — keep a monospace family regardless of which display/body pair wins.

---

## 5. Layout and spacing

- **Max width:** `--wrap: 1240px`, applied via `.wrap{max-width:var(--wrap);margin:0 auto;padding:0 max(4.5vw,18px,...)}` — side padding is the larger of 4.5% viewport width or 18px, plus safe-area insets for notched devices.
- **Section rhythm:** `.band{padding:clamp(56px,8vw,112px) 0}` — every major section gets this vertical breathing room, scaling from 56px on small screens to 112px on wide ones.
- **Radii scale:** `--r1:6px` (tightest), `--r2:14px` (standard cards/buttons), `--r3:22px` (large panels/heroes).
- **Common `clamp()` scales** (size → viewport-responsive):
  - Headings: `clamp(32px,4.6vw,56px)` (h2), `clamp(44px,6.6vw,96px)` (hero h1), `clamp(48px,6vw,76px)` (phase numeral), `clamp(38px,5.4vw,68px)` (track-sheet h2)
  - Body/lede: `clamp(17px,1.5vw,19px)`
  - Gaps: `clamp(28px,5vw,72px)` (split/rhythm grids), `clamp(24px,4vw,56px)` (roadmap grid), `clamp(12px,1.4vw,18px)` (chart grid)
  - Padding: `clamp(18px,2vw,26px)`/`clamp(18px,2.2vw,28px)` (tool/track panels), `clamp(24px,4vw,48px)` (track teaser)
- **Grid systems:** most components are CSS grid with explicit column counts that collapse at breakpoints (5-col pipeline → 2 → 1; 5-col pillars → 2 → 1; 3-col projects/career → 2 → 1; 12-col chart span system → stacked spans → single column; 7-col week → 4-col).
- **Breakpoints used throughout (consistent set):**
  - `1180px` — track-sheet tiles 6→3 columns
  - `1100px` / `1000px` — nav padding tweak; most "2-column → 1-column" layout collapses (roadmap head+rail, pillars, projects, cgrid, chart spans, tool grid, module row columns)
  - `900px` / `860px` — split layout, faradawn head, papers grid, QA grid, module inner grid — second collapse tier for slightly-narrower two-column layouts
  - `720px` — hero reflow to stacked column; track-sheet charts/tiles/phase-bars/table "stack pattern"; `#gpu::before` scrim removed
  - `640px` / `641px` — nav brand/pill sizing
  - `600px`/`520px`/`460px`/`420px` — final small-phone tightenings (roles grid, pillars/ideas single column, tgrid single column, tile padding)

---

## 6. Accessibility

- **Focus styles:** global `:focus-visible{outline:2px solid var(--lime);outline-offset:3px;border-radius:4px}`, with component-specific tighter variants (`.mbtn:focus-visible`, `.qb:focus-visible` use `outline-offset:-2px` to stay inside rounded buttons; `.tk-chk input:focus-visible+.tk-box` similarly). **All of these are lime** — per §2 this is actually one of the more defensible uses (focus is arguably "currently active"), but it's also the single highest-traffic selector, so confirm the amber-on-dark-brown contrast ratio explicitly once the new tokens are set (see risk below).
- **Skip link:** `.skip` is visually hidden off-canvas (`top:-60px`) until `:focus`, then slides to `top:12px`; lime background, void text — high-contrast by construction since it's two of the three brand colors (amber bg / near-black text) and should stay that way.
- **`prefers-reduced-motion:reduce` handling:** present in four separate places — the global `html{scroll-behavior:auto}`, the hero's entrance-animation kill-switch (`.hero h1 .ln>span, .hero .lede, .ctas, .hud{animation:none!important;...}` and `.kicker i{animation:none}`), the `.mbody`/`.qbody` accordion-grid transition removal, and the generic `.rv` scroll-reveal removal. `tracker.css` adds its own (`.tk-live{animation:none}.tk *{transition:none!important}`), and `timer.css` has its own scoped block too (excluded by §0, but good to know it's already handled independently). **None of this needs to change for the restyle** — it's animation-timing logic, not color.
- **Screen-reader-only text:** `.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}` — one utility class, standard clip-based hiding technique. `tracker.css`'s responsive table-to-card pattern (`.tk-stack thead`) reuses the identical technique inline rather than the shared class.
- **Contrast considerations for the new palette:**
  - Current scheme's worst-case pairing was lime-on-void (`#D4FF24` on `#030407`) — extremely high contrast (near-black on near-white-brightness yellow-green), which is why it could be used for tiny focus rings and thin lines and still read.
  - **Biggest risk flagged by the brief, confirmed here: champagne gold (`#F4D9A0`) on the new bronze/brown grounds is a much lower-contrast pairing than the old lime-on-void.** Champagne is a pale, warm-light color — closer in luminance to the page's own "raised"/"card" surfaces (`#251E16`/`#2B2218`) than lime ever was to void. Where champagne is used as **text** (per brand.md: "headings, key figures, primary text emphasis"), always set it against the darkest grounds (`page #1C1611` or `card #251E16`), never against `raised #2B2218` or anything lighter, and never at small body-text sizes — reserve it for headings/large figures as brand.md already specifies, not for things like `.ink2`-equivalent secondary text or small mono labels.
  - **Burnt amber (`#C8792C`) replacing lime for focus rings, selection, and small UI marks is the second risk:** amber is a mid-luminance orange, far less luminant than lime was. A 2px focus ring in amber on a dark-brown ground will have noticeably less contrast than the old lime ring did. Recommend checking the actual contrast ratio of `#C8792C` against `#1C1611`/`#251E16` once the restyle lands (rough estimate: amber-on-page is likely to land in the "passes AA for a 3:1 non-text/UI-component minimum but may not clear 4.5:1" range) and consider thickening the focus outline or adding a second high-contrast inner/outer ring (e.g. a thin champagne or near-white line alongside the amber) specifically for `:focus-visible`, since that's the one accent use case the whole app depends on for keyboard accessibility.
  - **Safe pairings to carry into the restyle:** `body #EFE4D2` or `muted #9C8A70` text on `page #1C1611` / `card #251E16` (both already derived to be legible per brand.md's own neutral ramp); `champagne #F4D9A0` reserved for large headings/figures on `page`/`card` only; `amber #C8792C` for buttons/fills where it sits inside a solid shape with its own padding (not thin lines) so there's more surface area working in its favor, and for anything load-bearing for accessibility (focus rings, skip link) do a manual contrast check before shipping rather than assuming parity with the old lime.

---

## Appendix: files not covered above

- `source/body.html` and `source/app.js` were read only for context (class usage, font `<link>`, glass mount calls) and are not CSS, so not inventoried component-by-component here.
- `source/track/sync.js`, `source/track/timer.js` were read only for their `LiquidGlass.mount(...)` call sites (documented in §3's glass section and §0's timer boundary note).
