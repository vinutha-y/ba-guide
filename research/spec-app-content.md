# Implementation spec: page shell, rendering logic, content schema

Source files read in full: `source/app.js` (442 lines), `source/body.html` (272 lines), `source/build.py` (66 lines), `source/data/res_A.json` .. `res_F.json`, `source/data/yt_long.json`, `source/data/yt_shorts.json`, `public/manifest.webmanifest`, `public/sw.js`. Also inspected: `source/track/*.js` (Store/Tracker/Timer public APIs only, not their internals — those are a separate subsystem with its own save-state logic, out of scope for content authoring) and `source/hero.js` (the three.js GPU animation — purely decorative/data-free, driven by hard-coded token counts, not by `DATA`; flagged as out of scope for content work).

This document is written so a new agent can author brand-new BA content JSON and rebuild `app.js`/`body.html` **without opening the original files**.

---

## 1. The content schema, exhaustively

### 1.1 How the data gets to the browser

`build.py` does NOT read all six `res_*.json` files into the module map. It reads only **`res_A` through `res_E`** into `mods`, and treats **`res_F.json` as a completely different, differently-shaped object** called `extra`:

```python
mods={}
for f in 'ABCDE':
    d=json.load(open(R+f'res_{f}.json'))
    mods.update(d)
extra=json.load(open(R+'res_F.json'))
```

So:
- `res_A.json` .. `res_E.json` are each `{ "M01": {...}, "M02": {...}, ... }` — a flat dict keyed by module code, merged (`.update`) into one `mods` dict. If two files reused the same key, the later file (E beats D beats C...) would silently overwrite the earlier module — **module codes must be unique across all five files**.
- `res_F.json` is a single object with named arrays: `papers`, `podcasts`, `roadmaps`, `communities`, `interview`, `projects_refs`. This is NOT part of `mods` and is NOT keyed by module code.

Observed module-code → file mapping in the original (for reference only; the new content can split files however it wants as long as codes don't collide and all 5 files load):
- `res_A.json`: M01–M05
- `res_B.json`: M06–M09
- `res_C.json`: M10–M14
- `res_D.json`: M15–M19
- `res_E.json`: M20–M25

Separately, `yt_long.json` and `yt_shorts.json` are each `{ videos: [...], insights: [...]?, interview_qa: [...]?, career: [...]? }`. Build merges them by **concatenating arrays of the same key** across both files:

```python
yt={'videos':[],'insights':[],'interview_qa':[],'career':[]}
for fn in ['yt_long.json','yt_shorts.json']:
    d=json.load(open(R+fn))
    for k in yt: yt[k]+=d.get(k,[])
seen=set(); yt['videos']=[v for v in yt['videos'] if not (v['id'] in seen or seen.add(v['id']))]
```
- `.get(k,[])` means a file is allowed to omit any of the 4 keys (observed: `yt_long.json` has `videos`, `insights`, `interview_qa` but no `career`; `yt_shorts.json` has `videos`, `interview_qa`, `career` but no `insights`).
- Videos are deduplicated by `id` — **first occurrence wins** (yt_long is processed before yt_shorts, so if the same video id appears in both, the yt_long copy's fields are kept and the yt_shorts duplicate is dropped entirely, even if it has different fields).

Final payload assembled by `build.py`:
```python
data = json.dumps({'mods': mods, 'extra': extra, 'yt': yt}, ensure_ascii=False).replace('</','<\\/')
```
This is inlined verbatim as `window.DATA = {...};` in a `<script>` tag right after `body.html`'s markup and before the library/app scripts. **There is no fetch, no async loading, no lazy JSON — everything is one inline blob baked into the HTML at build time.** `app.js` reads it synchronously as `const D = window.DATA || { mods: {}, extra: {} };` (note: no fallback for `yt`, but `app.js` separately guards with `D.yt || {videos:[],insights:[],interview_qa:[],career:[]}`).

The `.replace('</','<\\/')` is a safety escape so that content containing the literal substring `</` (e.g. a note like `"...</script> tag..."`) doesn't prematurely close the inline `<script>` block. **Authors don't need to do anything about this — build.py handles it automatically** — but it means arbitrary HTML-like strings in content are safe to write naturally; just know raw `<` isn't escaped to `&lt;` in the JSON, only the specific `</` closing-tag sequence is broken up.

### 1.2 Build-time validation (what silently breaks vs. what is checked)

`build.py` prints three diagnostics on every build — **these are print statements only, not hard failures**; the build completes and writes `index.html`/`local.html` regardless:

```python
missing=[f'M{i:02d}' for i in range(1,26) if f'M{i:02d}' not in mods]
print('modules', len(mods), 'missing', missing)

bad=[]
for k,m in mods.items():
    for r in m.get('resources', []):
        if not str(r.get('url','')).startswith('http'): bad.append((k, r.get('title')))
print('resources', sum(len(m.get('resources',[])) for m in mods.values()), 'bad urls', bad)

print('fy', sum(1 for m in mods.values() for r in m['resources'] if r.get('faradawn')))
```

Implications for new content:
- It hard-codes `range(1,26)` i.e. expects exactly **M01..M25**. If the BA guide uses a different count of modules, **this check line must be edited** (the new agent rebuilding app.js should adjust `range(1, N+1)` to the new module count) or it will always print spurious "missing" modules.
- A resource whose `url` doesn't start with `http` is flagged in the printed `bad` list but **still ships** — it will render as `href="#"` at runtime (see `safeUrl` below), silently producing a dead link with no visible error.
- `m['resources']` (not `.get`) is used in the `fy` count line — **a module object with no `resources` key at all will crash the build** with a `KeyError` at this line. Every module object MUST have a `resources` key, even if it's `[]`.

### 1.3 Module object schema (the `mods` dict, one entry per `M##` key)

Each module is a JSON object. Example with **every field annotated** — this is the authoring template:

```jsonc
"M06": {                                   // REQUIRED key: must match /^M\d\d$/ and must be
                                            // referenced in PHASES in app.js (section 2) or it
                                            // never renders (orphan modules are simply never
                                            // looked up — modHTML() keys off the PHASES list,
                                            // not off D.mods, so extra modules in the JSON that
                                            // aren't in PHASES are harmless but invisible).

  "why": "Prose string, 1-3 sentences.",   // REQUIRED. Rendered as the subtitle directly under
                                            // the module title in the collapsed header
                                            // (`<p>${esc(m.why)}</p>`). Falls back to '' if
                                            // missing (module object has a `{ why: '' }`
                                            // default in app.js), so OMITTING it degrades
                                            // gracefully to an empty subtitle, it does not crash.

  "concepts": [                            // REQUIRED (defaults to [] if absent — degrades
    "Short noun-phrase",                   // gracefully). Rendered as a row of pill/chip spans
    "Another short noun-phrase"            // under "Be able to explain". Each string becomes
  ],                                       // one <span>; keep these short (they wrap to a
                                            // horizontal pill list). These spans are also a
                                            // search-highlight target (see section 3.4).

  "do": "One paragraph describing a build/measure task.",
                                            // REQUIRED. Rendered verbatim (escaped) inside the
                                            // "Build or measure" box in the module's side panel.
                                            // If the key is absent, m.do is undefined and
                                            // esc(undefined) renders the literal text
                                            // "undefined" in that box — THIS IS A SILENT BREAK;
                                            // always include at least an empty string.

  "check": [                               // OPTIONAL. If absent or empty, the whole "You're
    "Question the learner should be able to answer?",
    "Another self-check question?"
  ],                                       // done when you can answer" box is omitted entirely
                                            // (`(m.check || []).length ? ... : ''`). Each string
                                            // becomes one <li> in an <ol>.

  "resources": [                           // REQUIRED KEY (can be empty array, but the KEY must
                                            // exist — see 1.2, a missing key crashes the build's
                                            // diagnostic line). This is the free learning path,
                                            // rendered in array order as a numbered <ol> of
                                            // clickable resource cards. ORDER MATTERS: the array
                                            // order IS the suggested reading/viewing order.

    {
      "title": "Human-readable resource title.",
                                            // REQUIRED. Rendered as the link text (bold-ish
                                            // `.rt` span). esc()'d, safe to use any characters.

      "url": "https://example.com/path",
                                            // REQUIRED. Passed through safeUrl(): if the string
                                            // does NOT match /^https?:\/\//i, the href silently
                                            // becomes "#" (a dead link to the top of the page)
                                            // with NO visible error, and the build-time 'bad
                                            // urls' diagnostic (1.2) will have flagged it in the
                                            // console output only. Must be a full absolute URL
                                            // with http(s) scheme; relative paths and
                                            // protocol-relative URLs silently become dead links.

      "type": "docs",                      // REQUIRED. One of exactly these 10 string values —
                                            // anything else degrades to a default icon/label but
                                            // does not crash:
                                            //   video | playlist | course | blog | docs | repo |
                                            //   paper | book | tool | interactive
                                            // Drives TWO lookup tables in app.js:
                                            //   ICON[type]       -> which <symbol> icon renders
                                            //                       (falls back to 'blog' icon
                                            //                       if type isn't a known key)
                                            //   TYPE_LABEL[type]  -> the human label shown next
                                            //                       to source/length (falls back
                                            //                       to the string 'Article')
                                            // ALSO drives filter-chip grouping via typeGroup():
                                            //   video,playlist     -> chip group 'video'
                                            //   blog,docs,book      -> chip group 'read'
                                            //   course              -> chip group 'course'
                                            //   repo,tool,interactive -> chip group 'repo'
                                            //   paper               -> chip group 'paper'
                                            //   (anything else)     -> chip group 'read' (default)
                                            // If you introduce new `type` values for BA content,
                                            // you MUST also extend ICON, TYPE_LABEL and
                                            // typeGroup() in app.js or those resources render
                                            // with a generic blog icon/"Article" label and get
                                            // swept into the "Reading" filter chip regardless of
                                            // what they actually are.

      "source": "Publisher or author name.",
                                            // REQUIRED (string). Shown as metadata next to type
                                            // label, e.g. "PyTorch", "Andrej Karpathy".

      "length": "~2h 25m",                 // OPTIONAL. Free-form string (not parsed/validated
                                            // for format in most places — EXCEPT inside the
                                            // Faradawn-picks box, see note on fyBox below, where
                                            // chapter timestamps ARE parsed as mm:ss or h:mm:ss).
                                            // If omitted, that metadata span is simply not
                                            // rendered (conditional: `r.length ? ... : ''`).

      "level": "core",                     // OPTIONAL but meaningful. One of: start | core |
                                            // deep. Looked up in LEVEL = {start:'Start here',
                                            // core:'Core', deep:'Go deeper'}. Any other string
                                            // (or missing) renders as an EMPTY level badge
                                            // (`esc(LEVEL[r.level] || '')`) — not an error, just
                                            // a blank tag next to the resource.

      "note": "One sentence of guidance on how/why to use this resource.",
                                            // REQUIRED (degrades to "undefined" text if the key
                                            // is literally absent — same esc(undefined) issue as
                                            // `do` above). Rendered as the final descriptive line
                                            // under the resource title.

      "faradawn": false                    // REQUIRED boolean (treated as falsy-default if
                                            // absent, so technically optional, but ALWAYS present
                                            // in the source data as true/false, never omitted).
                                            // When true: (a) resource link gets an extra CSS
                                            // class `fyb` and a "Faradawn" badge span `.fyt`;
                                            // (b) resource is included in the fyBox() "Faradawn
                                            // explains it" video recommendation side-panel for
                                            // that module (see section 3 — this cross-references
                                            // YT.videos by matching `v.modules` to the module
                                            // code, NOT by matching resources to videos directly
                                            // — the `faradawn` flag on a resource and the
                                            // fyBox's video list are only loosely related: fyBox
                                            // only checks `hasFy = rs.some(r => r.faradawn)` to
                                            // decide whether to show a small badge icon in the
                                            // module header, then independently pulls whichever
                                            // YT videos list this module code in their own
                                            // `modules` array); (c) counted into the global
                                            // "Faradawn's picks (N)" filter chip count and is the
                                            // only thing the `fy` filter chip filters on
                                            // (`li.dataset.fy === '1'`).
                                            // THIS FIELD IS SPECIFIC TO THE ORIGINAL SITE'S
                                            // "named expert" framing (Faradawn Yang, an NVIDIA
                                            // engineer whose YouTube channel is cross-referenced
                                            // throughout). For a BA guide this concept — and the
                                            // whole "Faradawn's notes" section — needs a
                                            // conceptual replacement (e.g. a named BA practitioner
                                            // or source channel) or needs to be stripped, since
                                            // it's wired into many places: the chip, the module
                                            // badge, fyBox(), the whole #faradawn section,
                                            // PILLARS, IDEAS, and the channel library grid.
    }
    // ...more resources, in intended reading order
  ]
},
```

**Fields that silently break rendering if missing/malformed:**
| Field | What happens if missing | What happens if malformed |
|---|---|---|
| module key format (`M##`) | Module never matches `openFromHash()`'s regex `/^M\d\d$/`, so deep-linking via `#M06` in a URL silently fails to open it | same |
| `resources` (the key itself) | **Build crashes** (`KeyError` in the `fy` count line in build.py) | n/a |
| `resources[].url` | n/a (required) | Falls back to `href="#"`, dead link, no error shown anywhere at runtime |
| `resources[].type` | n/a (required) | Falls back to blog icon + "Article" label + "read" filter group — wrong but not broken |
| `resources[].note` / module `do` | Renders literal text `undefined` in the UI | n/a |
| `why` / `concepts` / `check` | Degrades gracefully (empty subtitle / no pills / box omitted) | n/a |
| `faradawn` | Treated as false (no badge, excluded from Faradawn-picks filter) | n/a |

### 1.4 Phase/module registry — NOT in the JSON data, hard-coded in app.js

This is the single most important structural fact for whoever rewrites `app.js`: **the list of phases, their titles, their week/month ranges, their one-line goals, and which module codes+titles belong to each phase are a hard-coded JS array literal (`PHASES`) inside `app.js`, not data loaded from any JSON file.** The `res_*.json` files only supply the *body* (why/concepts/do/check/resources) for a module code that `PHASES` already named.

```js
const PHASES = [
  { n: 1, title: 'Foundations', when: 'Weeks 1 to 4', goal: '...',
    mods: [['M01', 'Python and PyTorch fluency'], ['M02', '...'], ['M03', '...']] },
  // ... 7 phases total, 25 modules total
];
```

Each phase entry:
- `n` (int) — phase number, used for the id `phase-{n}`, the rail `data-p`, and matched against scroll position.
- `title` (string) — phase name, shown in the phase header `Phase {n}: {title}` and in the rail nav.
- `when` (string) — free-form timeframe string shown in the phase header metadata.
- `goal` (string) — one-sentence phase summary shown next to `when`.
- `mods` — array of `[code, title]` 2-tuples, in display order. `code` must be an `M##` that exists as a key in `D.mods` (if not, `modHTML` falls back to an empty-shell module object `{ why:'', concepts:[], resources:[], check:[] }` — the module still renders, just with "0 resources" and empty everything, no error).

**For the BA rebuild, this array must be rewritten by hand** to reflect the new phase/module names — it is pure site structure/config, and it is the ONE place that determines "how many modules exist" and "what order they appear in." `D.mods[code]` is looked up by code against this list; JSON content that defines modules not referenced here is simply never rendered.

### 1.5 `res_F.json` schema (the `extra` object — papers/podcasts/etc., NOT a module)

```jsonc
{
  "papers": [
    {
      "title": "...", "authors_short": "Vaswani et al.", "year": 2017,
      "url": "https://arxiv.org/abs/...", "why": "one sentence",
      "phase": 2                      // REQUIRED int 1-7, indexes into a hard-coded
                                       // `PH = ['', 'Foundations', 'How LLMs work', 'GPUs',
                                       // 'Engines', 'Optimisation', 'At scale', 'Kernels']`
                                       // array in app.js to show a phase-name badge. PH[0] is
                                       // the empty string placeholder so phase numbers 1-7 map
                                       // directly as array indices. A phase number outside 1-7,
                                       // or a BA phase count different from 7, needs PH
                                       // rewritten to match the new PHASES length.
    }
  ],
  "podcasts": [ { "title","show","url","why" } ],   // `show` is optional-ish (rendered via
                                                      // generic plist() helper with 'show' as
                                                      // the "sub" field name)
  "interview": [ { "title","url","why" } ],          // same plist() helper, no sub-field
  "roadmaps": [ { "title","url","why" } ],           // concatenated with communities at render
  "communities": [ { "title","url","why" } ],        // time into one combined list
  "projects_refs": [
    { "project": "Tiny GPT from scratch", "url": "...", "why": "..." }
    // `project` is matched via .toLowerCase().includes(keyword) against a hard-coded
    // keyword map in app.js (refFor()) tied to the hard-coded PROJ array (see section 2,
    // Projects section) — i.e. projects_refs entries are matched to project cards by a
    // fuzzy substring match on a hand-picked keyword per project card, NOT by an id/key.
    // This is fragile: renaming a project_refs' "project" string can silently break the
    // match and that project card simply shows no reference link.
  ]
}
```
`papers`, `podcasts`, `interview`, `roadmaps`+`communities`, and `projects_refs` all degrade gracefully to empty lists if absent (`X.papers || []` pattern throughout).

### 1.6 YouTube data schema (`yt_long.json` / `yt_shorts.json`)

#### `videos[]` (each file's `videos` array; merged + de-duped by `id` across both files)

```jsonc
{
  "id": "gjX5i4xxS00",                // REQUIRED. YouTube video id (11 chars). Used to build
                                       // watch URLs via ytu(id, timestamp) and as the dedup key
                                       // during merge, and as the lookup key in VBY (id->video
                                       // map) used elsewhere (insights/career citations).
  "title": "...",                     // REQUIRED. Shown as the card's clickable heading.
  "date": "2026-11-23",               // OPTIONAL string, ideally "YYYY-MM-DD". Used for (a)
                                       // sort-by-recency tiebreak when no search/filter is
                                       // active (`String(y.date).localeCompare(String(x.date))`
                                       // — plain string compare, so non-ISO date formats will
                                       // sort incorrectly but not crash), and (b) displayed
                                       // truncated to the first 7 chars (`YYYY-MM`) in the card.
  "length": "29:15",                  // OPTIONAL string "m:ss" or "h:mm:ss". Parsed by secs2()
                                       // (splits on ':', reduces left-to-right as base-60) ONLY
                                       // when building a timestamped watch URL from a chapter's
                                       // `t` field (see chapters below) — the top-level video
                                       // `length` itself is just displayed as text, not parsed.
  "series": "AI Infra Cohort",        // OPTIONAL string. Drives: the video-library filter chips
                                       // (SERIES = ['All', ...unique series values]), the chip
                                       // count suffix "(N)", and the visible "series" tag on each
                                       // video card. The literal value "Shorts" is specifically
                                       // checked to compute the library subtitle's
                                       // "X videos and Y shorts" split — so if shorts content
                                       // uses a different series label than exactly "Shorts",
                                       // that count breaks (silently shows 0 shorts).
  "modules": ["M18","M19","M22"],     // REQUIRED array of module codes (can be empty []).
                                       // This is the cross-reference that: (a) makes this video
                                       // eligible for a module's fyBox() "Faradawn explains it"
                                       // panel if `faradawn:true` resources exist in that module
                                       // AND this video lists that module code; (b) renders as
                                       // clickable "M18" style tags at the bottom of the video
                                       // card in the channel library, each of which deep-links
                                       // and auto-opens that module via data-open.
  "usefulness": 5,                    // OPTIONAL int, intended 1-5. Drives: (a) the 5-dot
                                       // "usefulness" rating UI (useDots()), (b) default sort
                                       // order of the channel library (descending, with date as
                                       // tiebreak) when no filter/search is active, (c) which
                                       // videos get picked for a module's fyBox (sorted
                                       // descending, after prioritizing videos whose FIRST
                                       // listed module matches the current one), (d) a `.top`
                                       // CSS class added when usefulness >= 5 (visual
                                       // highlight). Treated as 0 if absent (`v.usefulness||0`).
  "summary": "...",                   // OPTIONAL. Shown as the card's body paragraph.
  "takeaways": ["...","...","..."],   // OPTIONAL array of strings. Up to 3 shown as bullet
                                       // points per card (`.slice(0,3)`); also takeaways[0] is
                                       // used as fallback text in fyBox() if the video has no
                                       // matching chapter.
  "chapters": [                       // OPTIONAL array, up to 4 shown per card (`.slice(0,4)`).
    {
      "t": "2:30",                    // Timestamp string "m:ss"/"h:mm:ss", fed through secs2()
                                       // to build a `&t=Ns` deep link into the YouTube URL.
      "label": "Training memory formula",  // Shown as the chapter's link text.
      "module": "M18"                 // Which module this chapter is most relevant to; used by
                                       // fyBox() to pick the best-matching chapter when multiple
                                       // chapters exist for a video shown in a module's panel.
    }
  ]
}
```

#### `insights[]` (only in `yt_long.json` in the original; `interview_qa` can appear in either file)

```jsonc
{
  "title": "...",            // REQUIRED. Card heading in the "Faradawn's notes" ideas grid.
  "body": "...",             // REQUIRED. Paragraph text.
  "id": "gjX5i4xxS00",       // REQUIRED. Video id this insight is sourced from — looked up in
                             // VBY to build the "Where he explains it: <link>" citation. If the
                             // id doesn't match any video in YT.videos, the citation link text
                             // falls back to "Watch" with no video title (`(VBY[id]||{}).title
                             // || 'Watch'` pattern used elsewhere; for insights specifically it's
                             // `(VBY[i.id]||{}).title || 'Watch'`).
  "t": "24:11",              // OPTIONAL timestamp string, appended to the citation link as
                             // " at {t}" and used to build the deep-linked timestamp URL. Can be
                             // null (seen in the data) — secs2(null) returns 0, meaning no
                             // &t= param is appended, which is handled gracefully.
  "modules": ["M18"]         // Present in the data but NOT actually read anywhere in app.js's
                             // insight-rendering code (`ideaList` map only destructures
                             // title/body/id/t) — effectively decorative/unused at render time
                             // in this version. Worth noting so the new agent doesn't assume
                             // it drives per-module insight placement; it currently doesn't.
}
```
Rendering: `ideaList = [IDEAS[0], ...YT.insights.map(...)]` — i.e. the FIRST slot of the "ideas" grid is always a hard-coded big feature card (`IDEAS[0]`, a JS literal in app.js describing "An engine is not a forward pass" with a hand-drawn SVG diagram) and every subsequent card comes from `YT.insights`. If `YT.insights` is empty, the whole grid falls back to the fully hard-coded `IDEAS` array (7 entries) instead. **This hard-coded fallback array and the hand-drawn engine-diagram SVG are themselves content that needs rewriting for BA**, not just data wiring.

#### `interview_qa[]`

```jsonc
{
  "q": "...",            // REQUIRED. Question text, shown as the collapsed row's clickable title.
  "a": "...",            // REQUIRED. Answer text, shown when the row is expanded.
  "id": "gjX5i4xxS00",   // OPTIONAL. If present, renders a "Watch him explain it" link via ytu().
                         // If absent, no watch link.
  "t": "2:30",           // OPTIONAL timestamp, appended to the watch link text/URL. Can be null.
  "module": "M18"        // OPTIONAL. If present, renders a clickable module-code tag that
                         // deep-links + opens that module.
}
```
Rendering also wires a **Shuffle** button that does an in-place Fisher-Yates shuffle of the `QA` array (a JS copy of `YT.interview_qa`) and redraws.

#### `career[]` (only in `yt_shorts.json` in the original)

```jsonc
{
  "title": "...",        // REQUIRED. Card heading.
  "body": "...",         // REQUIRED. Card paragraph.
  "ids": ["89ASWCKGjCY", "YO-Stvhm8rA"]
                         // OPTIONAL array of video ids. Up to 2 rendered (`.slice(0,2)`) as
                         // links, each labelled with that video's title looked up via VBY
                         // (falls back to "Watch" if the id isn't found in YT.videos).
}
```

---

## 2. The page sections — section-by-section inventory of `body.html`

All sections are `<section class="band" id="...">` inside `<main id="top">`, except the hero (no `.band` class) and the tracker (separate hidden `<section>` outside `<main>`). Order as they appear:

| # | `id` | What it contains (markup) | Populated by (app.js) | Data needed |
|---|---|---|---|---|
| — | `hero` (no id; `<section class="hero">`) | `#gpu` (three.js mount point), hero heading/kicker/CTAs, `#statline`, `#hud-*` HUD aside | `hero.js` (3D scene, entirely self-contained token-flow animation — no DATA dependency); `app.js` only sets `#statline` text from resource count | None from JSON except the resource COUNT (`allRes.length`) used for the stat line text |
| 1 | `job` | Two static "role" cards (Serving/platform vs Performance/kernels) + a "golden rule" callout | **Nothing** — fully static HTML in body.html, no JS population | None. For BA: rewrite the markup/prose directly in body.html |
| 2 | `five` | `<ol class="pipe" id="pipe">` — empty shell | `app.js` `$('#pipe').innerHTML = FIVE.map(...)` from hard-coded `FIVE` array (5 concept cards, each with hand-drawn inline SVG icon, title, description, and a module-code deep-link) | Hard-coded in app.js, not JSON. The SVGs are hand-authored per concept — this is bespoke per-topic art, must be redesigned for BA concepts |
| 3 | `roadmap` | Search input `#q`, filter chips container `#chips`, result counter `#fcount`, "Open all" button `#expand`, sticky rail `#rail`/`#railfill`, module list container `#phases` | `app.js`: builds `TYPES` chips + Faradawn chip into `#chips`; builds all phase/module HTML into `#phases` via `PHASES.map(...)+modHTML(...)`; builds rail links into `#rail` | `PHASES` (hard-coded) + `D.mods` (JSON) for each module referenced |
| 4 | `tools` | Two `<article class="tool">` cards: `#kvtool` (KV cache calculator) and `#rftool` (decode-speed/roofline calculator), each with a preset `<select>`, a `#…-inputs` container, numeric output, and (for rftool) an SVG chart `#roof` | `app.js` builds `MODELS`/`GPUS` presets (hard-coded), range-slider inputs, and wires `kvCalc()`/`rfCalc()`/`drawRoof()` | Fully hard-coded JS constants (`MODELS`, `GPUS`), no JSON. See section 4 |
| 5 | `faradawn` | Header + external links (YouTube/Substack/GitHub), `#pillars` (5 pillar cards), `#ideas` (insight cards grid), `#library` (channel video grid `#vgrid` with search `#vq`, chips `#vchips`, "show all" `#vmore`) | `app.js`: `PILLARS` (hard-coded 5 items) -> `#pillars`; `ideaList` (see 1.6) -> `#ideas`; `drawLib()` -> `#vgrid`, `SERIES` chips -> `#vchips` | `YT.insights`, `YT.videos` (JSON); `PILLARS` hard-coded. **This entire section is the single most "named-expert"-specific part of the site** and needs the heaviest conceptual rework for BA (who is the analogous practitioner/channel, if any — or should it become a general "field notes" section instead) |
| 6 | `qa` | Header, shuffle button `#qashuffle`, counter `#qacount`, `#qalist` (collapsible Q&A rows), `#career` (career-advice card grid) | `app.js`: `drawQA()` from `YT.interview_qa` -> `#qalist`; career cards from `YT.career` -> `#career` | `YT.interview_qa`, `YT.career` |
| 7 | `papers` | `<ol class="papers" id="paperlist">` | `app.js`: `X.papers` -> `#paperlist`, phase badge via `PH` lookup | `extra.papers` (res_F.json) |
| 8 | `projects` | `<ol class="projects" id="projlist">` | `app.js`: hard-coded `PROJ` array (7 project cards) + `refFor()` fuzzy-matches each to `extra.projects_refs` | `PROJ` hard-coded in JS; `extra.projects_refs` (JSON) supplies the "helpful reference" link per project via substring match |
| 9 | `listen` | Two columns: podcasts `#podlist`, interview prep `#intlist` + roadmaps/communities `#commlist` | `app.js`: generic `plist()` helper renders each from `extra.podcasts` / `extra.interview` / `[...extra.roadmaps, ...extra.communities]` | `extra.podcasts`, `extra.interview`, `extra.roadmaps`, `extra.communities` |
| 10 | `rhythm` | `#week` (7-day weekly rhythm grid) + static "Use the internship well" / "The long game" copy | `app.js`: hard-coded `WEEK` array -> `#week`. The internship-advice prose is static HTML in body.html | `WEEK` hard-coded in JS; surrounding prose is static markup (rewrite directly for BA) |
| 11 | `track` (teaser, inside `<main>`) | Teaser header + `#trackprev` mini bar-chart + CTA into `#tracker` and timer button `#quickTimer` | `app.js`: `PHASES.map(...)` -> `#trackprev` initially with hard-coded completion percentages `[82,55,30,12,0,0,0]`, later overwritten by `syncDone()` with real per-phase `Store` completion once the Store module loads | `PHASES` + `Store` runtime state (not JSON content) |
| — | `tracker` (separate `<section id="tracker" class="tkview" hidden>`, outside `<main>`) | Empty shell; entirely populated by `Tracker.mount(el)` | `track/tracker.js` (its own 53KB subsystem — reads/writes only through `Store`; out of scope for "content JSON" but its own DOM/behavior contract is real and large; treat as a separate subsystem to port, not part of this content spec) | `Store` runtime state, not JSON |
| — | footer `.foot` | Static credit line + "Back to top" | None | Static text — rewrite directly |

Nav (`header#nav`) is static markup with one `<a href="#sectionid">` per in-page section (`job, five, roadmap, tools, faradawn, qa, papers, projects, tracker`) — **note `listen` and `rhythm` have NO nav links** in the original (they're reachable only by scrolling), and the nav's "active section" highlighting logic (`secs` array in app.js, see section 3) only watches `['job','five','roadmap','tools','faradawn','qa','papers','projects','listen','rhythm','track']` — i.e. it watches more sections for scroll-spy purposes than the nav actually links to, which is intentional (scroll-spy covers the whole page even though the compact nav menu doesn't list every section).

---

## 3. The rendering logic

### 3.1 Module render + expand/collapse

`modHTML(code, title)` builds one `<article class="mod lg" id="{code}">` containing a `<button class="mbtn">` (the always-visible header: code, title, "why" subtitle, resource-type icon row, resource count, Faradawn badge if applicable, chevron) and a `<div class="mbody">` (concepts pills, ordered resource list, side panel with fyBox/done-button/do-box/check-box). The body is collapsed by default via CSS driven off the `.open` class (not inline styles) — `setOpen(mod, open)` just toggles `mod.classList.toggle('open', open)` and the button's `aria-expanded`.

Three triggers can open/close a module:
1. Clicking `.mbtn` inside `#phases` (event delegation on the container, `e.target.closest('.mbtn')`) toggles that module.
2. Any element anywhere with `data-open="M06"` (used by module tags in video cards, Q&A rows, the "Five first" pipeline cards, pillar cards) force-opens (never closes) that module by id.
3. `location.hash` matching `/^M\d\d$/` on load or `hashchange` force-opens that module (`openFromHash()`), enabling deep-linking to `#M06`.

"Open all modules" (`#expand`) is a single global toggle (`allOpen` boolean) that opens/closes every **currently visible** module (`.mod:not(.hide)` — respects active filters) and flips its own label text between "Open all modules" / "Close all modules".

### 3.2 Sticky phase rail and its fill algorithm

`#rail` is a static list of phase links built once (`PHASES.map(...)`). Two things update on every scroll (`onScroll()`, bound with `{passive:true}`, plus called once on load):

- **Rail fill height** — a percentage, NOT based on which phase is active, but on how far scrolled through the `#phases` container as a whole:
  ```js
  const r = ph.getBoundingClientRect();
  const pct = Math.min(1, Math.max(0, (innerHeight * 0.4 - r.top) / r.height));
  fill.style.height = pct * 100 + '%';
  ```
  i.e. treat 40% down the viewport as the "reading line"; `pct` is how far that reading line has progressed through the `#phases` element's total height (from its top edge to its bottom edge), clamped to [0,1]. This is a single continuous element whose CSS height animates as a fill bar.

- **Active phase highlight** — separately, each `.phase` section's top position relative to the same "40% down viewport" reading line determines the "current phase": it iterates ALL phases in order and keeps overwriting `cp` with any phase whose top has crossed the reading line (`p.getBoundingClientRect().top < innerHeight*0.4`), so the LAST (lowest, i.e. most progressed) phase satisfying that condition wins. That phase's rail link gets `.on`.

Also inside `onScroll()`: a top progress bar `#navprog` fill percent = `scrollY / (scrollHeight - innerHeight)`; and nav-link active-state highlighting using a *different* 35%-of-viewport threshold over a *different* set of section elements (`secs`), with a special case: if `location.hash === '#tracker'`, skip all of that and just mark the tracker nav link active.

### 3.3 Chips / tag filters and how they combine with search

State: `fType` (one of `all|video|read|course|repo|paper`), `fFy` (boolean, Faradawn-only), `q` (search string). Clicking a type chip sets `fType` and toggles `aria-pressed` on all type chips (mutually exclusive); clicking the Faradawn chip (`#fy`, a visually distinct chip appended after the type chips) toggles `fFy` independently (can combine with any type chip — AND logic, not OR).

`applyFilters()` runs on every chip click and (debounced 120ms) on every keystroke in `#q`. For each `.mod`:
- `modMatch` = true if search is empty OR the module's full text content (lowercased) includes the search string (this is a **plain substring match**, not fuzzy, not tokenized, not word-boundary-aware — searching "cach" matches "cache").
- Each resource `<li>` inside the module gets shown/hidden based on `(fType matches or 'all') AND (not fFy-filtering or faradawn===true)` — **note search does NOT filter individual resources**, only `modMatch` (whole-module text match) factors into resource visibility, via the combined `ok` expression `(type/fy conditions) && (!qq || modMatch)` — i.e. if there's a search term, a resource is only hidden by the search if its PARENT module doesn't match at all; resources aren't individually filtered by the search string.
- A module is shown if `modMatch && (no type/fy filtering active OR at least one resource survived the type/fy filter)`.
- If a module is shown AND (search or chip filtering is active) AND the search string is longer than 2 characters, that module auto-opens (so matches are visible without an extra click).
- Phases (`.phase` sections) are hidden entirely if none of their child modules are visible.
- `#empty` ("Nothing matches...") is shown if zero modules are visible.
- `#fcount` text = `"{shownMods} of 25 modules, {shownRes} resources"` — **the "25" is hard-coded as a literal string**, not computed from `PHASES.length`; must be edited for a different module count.

### 3.4 Search-term highlighting

`hl(el, words)` strips any previous `<mark>` wrapping (`el.querySelectorAll('mark').forEach(m=>m.replaceWith(m.textContent)); el.normalize();`) then, only if the search string is longer than 1 character, builds a regex-escaped case-insensitive global regex and wraps matches in `<mark>` — but **only inside three selectors**: `h4` (module title), `.rt` (resource title), `.concepts span` (concept pills). Body/description text is never highlighted, by design.

### 3.5 Result counter

Computed inside `applyFilters()` as described above; always of the fixed format `"{N} of 25 modules, {M} resources"`.

### 3.6 Done-toggle and track-sheet sync

Each module's side panel has a `<button class="mdone" data-done="{code}">`. A document-level click delegate calls `Store.toggle('done', code)` if `window.Store` exists. `syncDone()` (called once on load if `Store` exists, and re-subscribed via `Store.on(syncDone)` so it reruns on every Store mutation from anywhere, including the separate Tracker view) walks every `.mdone` button, reads `Store.has('done', code)`, and sets its `aria-pressed`/label text/parent `.mod.isdone` class accordingly; it also recomputes the `#trackprev` mini-bars from `Store.get().done` per phase. This is the only two-way link between the roadmap section and the persistent Store/Tracker subsystem — the done-state model is entirely inside `Store` (not covered here; treat `track/store.js`, `track/tracker.js`, `track/timer.js` as a separate subsystem with a stable public API: `Store.has(bucket,key)`, `Store.get()`, `Store.toggle(bucket,key)`, `Store.on(cb)`; `Tracker.mount(el)`/`.show()`/`.hide()`; `Timer.open(moduleCode?)`/`.close()`).

---

## 4. The interactive tools (calculator pattern to replicate for BA)

Both tools follow the same shape: (1) a hard-coded JS array of presets, (2) a `fld(...)` helper that stamps out a labelled range-slider `<label>` with a live value readout, (3) a pure calculation function that reads current state and writes text/HTML into output elements, (4) event listeners on each input that mutate a small state object and re-run the calc function, (5) an initial calc call on load.

### 4.1 KV-cache calculator (`#kvtool`)

- Presets: `MODELS` (name, params in B, layer count `L`, kv-head count `kv`, head-dim `hd`) and `GPUS` (name, memory GB, bandwidth GB/s, peak TFLOPs) — both hard-coded arrays of objects, rendered into `<select>`s.
- State object `kv = { m, ctx, req, bytes, gpu }` (model index, context tokens, concurrent requests, bytes-per-value [2=BF16, 1=FP8], gpu index).
- Inputs built via `fld(id, label, min, max, step, defaultValue, formatFn)`: a context-length slider that is NOT linear — it indexes into a fixed step array `ctxSteps=[512,1024,...,131072]` (slider value 0-8 maps to a step array index, displayed via `fmtK()` which shows `n/1024 + 'K'` for n≥1024) — and a linear "requests at once" slider (1-256). Precision is a 2-button segmented control (not a slider).
- `kvCalc()` formula: `perTok = 2 * layers * kv_heads * head_dim * bytesPerValue`; `total(GB) = perTok * ctx * requests / 1e9`; `weights(GB) = params * 2` (always assumes BF16 weights, i.e. 2 bytes/param, regardless of KV precision toggle); `free = gpuMem - weights - total`. Renders: the headline GB number, a sentence explaining the per-token byte cost and whether it fits on the selected GPU, and a 3-segment stacked bar (weights / KV cache / overflow-if-any) with a legend.

### 4.2 Decode-speed / roofline calculator (`#rftool`)

- Reuses the `GPUS` array. Model size is a 7-step preset array `pSteps=[1,3,8,14,32,70,120]` (billions of params) rather than a named-model list. Batch size slider is `2**sliderValue` (powers of two, 1-512). Weight precision is a 3-button segmented control (BF16/FP8/INT4, each mapped to a bytes-per-param multiplier 2/1/0.5). Context length reuses a similar step-array pattern to the KV tool.
- `rfModel()` computes: weight bytes `W`, a KV-cache estimate (**hard-codes a fixed model shape of 32 layers, 8 kv-heads, head-dim 128** regardless of the preset's actual param count, scaled only by `rf.p/8` — this is a simplification baked into the roofline tool specifically, distinct from the KV tool's per-model-accurate shape), total bytes moved, total FLOPs for one decode step across the batch, time-if-memory-bound vs time-if-compute-bound (`Math.max` of the two = the real bound), arithmetic intensity, the GPU's "ridge point" (peak FLOPs / bandwidth), and whether weights+KV fit in GPU memory at all.
- `drawRoof()` renders a **hand-built log-log SVG chart** (no charting library): computes axis scales via `Math.log10`, draws the memory-bound diagonal line and the compute-bound horizontal ceiling line meeting at the ridge point, a dashed vertical line at the ridge, and a glowing dot at the current operating point (arithmetic intensity, achieved performance). Redraws on a `ResizeObserver` watching the SVG's container, so it's responsive without a resize-event listener.
- `rfCalc()` sets the headline tokens/s number, a sentence stating whether the step is memory- or compute-bound and the batch-wide throughput, and calls `drawRoof()`.

**Pattern to follow for new BA tools:** pick 2 numeric mental models worth building intuition for, hard-code a small preset table + a few slider inputs via the `fld()` pattern, write one pure calc function, and (optionally) one hand-drawn SVG visualization keyed off the same calc function's output — no chart library, no JSON-driven presets (these specific tools intentionally keep presets as code constants, not content data, since they're reference hardware/model specs rather than curriculum content).

---

## 5. The build pipeline

Run from `source/`: `python build.py [artifact|local|deploy]` (mode arg optional, defaults to `artifact`).

Steps, in order:
1. Load and merge `res_A.json`..`res_E.json` into `mods` (dict merge — see 1.1).
2. Load `res_F.json` as `extra` (separate shape — see 1.5).
3. Load and merge `yt_long.json` + `yt_shorts.json` into `yt` by concatenating same-named arrays, then de-dup `yt.videos` by `id` (see 1.1, 1.6).
4. Print diagnostics: module count + list of missing `M01..M25` codes; total resource count + list of resources with non-`http` urls; count of resources flagged `faradawn: true`. **None of these are fatal** except the `KeyError` risk noted in 1.2 if any module object lacks a `resources` key.
5. Serialize `{mods, extra, yt}` to one JSON string with `ensure_ascii=False` (keeps non-ASCII characters literal rather than `\uXXXX`-escaping them) and apply the `</`→`<\/` escape (1.1).
6. Pick `base` (the three.js CDN/local path) and `libs` (three.min.js + 6 named post-processing/bloom shader scripts) based on mode: `local` mode points `base` at `../vendor/node_modules/three/` (expects three.js installed as a local npm dependency one level up); `artifact`/`deploy` both point at `https://cdn.jsdelivr.net/npm/three@0.128.0/`. Note **the hero's bloom post-processing stack (6 specific three.js example-script paths) is itself part of the visual/hero concern, not the content concern** — flagged here only because it's load-bearing for build correctness, not because content authors need to touch it.
7. Build the `<head>`: a literal HTML template string with placeholders `__VIEWPORT__` (adds `viewport-fit=cover` to the viewport meta always) and `__PWA__` (only filled with the manifest link/theme-color/apple-touch-icon meta tags **in `deploy` mode** — `artifact` and `local` modes ship with NO manifest link, no PWA meta tags at all). `style.css` is inlined into a `<style>` tag. Then the track subsystem's CSS (`timer.css`, `tracker.css`, concatenated, only if those files exist) is appended into the same `<style>` block via a string-replace on `</style>`.
8. Track subsystem JS (`store.js`, then **`sync.js` only in `deploy` mode**, then `glass.js`, `runner.js`, `timer.js`, `tracker.js`) is concatenated, each wrapped in its own `<script>` tag, in that fixed order — order matters because later files reference globals set by earlier ones (e.g. `Store` must exist before `tracker.js` runs).
9. Final HTML = head + `body.html` (verbatim) + `<script>window.DATA = {...};</script>` (with `window.__DEPLOY__=true;` prefixed only in deploy mode) + three.js library `<script src>` tags + track-subsystem scripts + `hero.js` inlined + `app.js` inlined + closing tags.
10. Output filename depends on mode: `local.html` (local), `../public/index.html` (deploy — also auto-creates the `public/` dir), or `index.html` (artifact, the default — written directly in `source/`).
11. In `deploy` mode only, a service-worker registration snippet is injected just before `</body>`, gated on `window.__DEPLOY__` and HTTPS/localhost.
12. Prints the output filename and its size in KB.

**Exact rebuild command** (from inside `source/`): 
```
python build.py            # -> source/index.html, no PWA, CDN three.js
python build.py local      # -> source/local.html, no PWA, LOCAL three.js (needs ../vendor/node_modules/three)
python build.py deploy     # -> public/index.html, full PWA (manifest+sw registration+sync.js), CDN three.js
```
`public/manifest.webmanifest` and `public/sw.js` are **not generated by build.py** — they're static files already in `public/` that `deploy` mode's output links to/registers. For the BA site, `manifest.webmanifest`'s `name`/`short_name`/`description` strings should be updated to match the new site's branding (currently "Rok's Inference Guide" / "Inference"); `sw.js`'s cache-name constant `rok-shell-v1` should likewise be renamed so a cache-busting deploy doesn't collide with the old guide if both are ever served from related origins. `sw.js` logic itself (network-first for the page, cache-first for the shell assets, `/api/*` always bypassed) needs no content-related changes.

---

## 6. The DOM contract — every id/class `app.js` queries or creates

This is the checklist a new design/markup pass MUST preserve (exact id/class strings) or `app.js` breaks silently (most lookups are `querySelector`, which returns `null` and then throws on the next method call, e.g. `.innerHTML = ...` on `null` — this typically breaks that one feature loudly in the console but does not stop the rest of the script, because each feature's wiring is written as independent top-to-bottom statements rather than wrapped in try/catch).

### Queried on page load (must exist in the new markup)
| Selector | Purpose |
|---|---|
| `#statline` | resource-count stat text |
| `#pipe` | "Five first" list container |
| `#chips` | type+Faradawn filter chips container |
| `#fy` (child of `#chips`) | Faradawn-only chip, matched by `id` |
| `#phases` | module/phase list container |
| `#rail`, `#railfill` | sticky phase nav list + its fill bar |
| `#expand` | open/close-all button |
| `#q` | search input |
| `#fcount` | result counter text |
| `#empty` | "nothing matches" message (toggled via `.show` class) |
| `#kv-preset`, `#kv-inputs`, `#kv-ctx`(+`-v`), `#kv-req`(+`-v`), `#kv-bytes` (+its `button[data-b]`s), `#kv-gpu`, `#kv-total`, `#kv-sub`, `#kv-mbar`, `#kv-mleg` | KV calculator wiring |
| `#rf-gpu`, `#rf-inputs`, `#rf-p`(+`-v`), `#rf-b`(+`-v`), `#rf-bpp`(+buttons), `#rf-c`(+`-v`), `#rf-tps`, `#rf-sub`, `#roof` | Roofline calculator wiring |
| `#pillars` | Faradawn pillars grid |
| `#ideas` | insight cards grid |
| `#vchips`, `#vgrid`, `#vq`, `#vmore`, `#libsub`, `#library` | channel video library |
| `#qalist`, `#qacount`, `#qashuffle`, `#career` | interview Q&A + career advice |
| `#paperlist` | papers list |
| `#podlist`, `#intlist`, `#commlist` | listen/interview-prep lists |
| `#projlist` | projects list |
| `#week`, `#trackprev` | weekly rhythm grid + track-sheet teaser bars |
| `#nav`, `#navprog`, `#railfill` (again) | nav bar scroll progress |
| `.links a` (inside `header.nav`) | nav links for scroll-spy active state |
| `#phases` (again, for rail fill geometry) | |
| `.band h2, .band .lede` | elements that get `.rv` class added and are observed for a one-time `.in` reveal-on-scroll animation |
| `#quickTimer` | teaser "Start the timer" button |
| `main`, `.foot`, `#tracker` | shown/hidden by hash-based router between normal page and track-sheet view |
| `.links a.tkl` | the nav's "Track sheet" link, specially flagged |
| `.links`, `.navbub` | the gliding nav hover-bubble effect |

### Created/written into at runtime (classes/attributes app.js adds, that CSS/other code may depend on)
| What | Where |
|---|---|
| `.mod`, `.mod.open`, `.mod.hide`, `.mod.isdone`, id=`{code}` | per module `<article>` |
| `.mbtn[aria-expanded]`, `#{code}-b` (mbody id) | module header button + body |
| `.mside .fy` (Faradawn badge icon) | module header, conditional |
| `.types` icons, `.cnt` text | module header |
| `.concepts span` | concept pills (search-highlight target) |
| `.res li[data-g][data-fy]`, `.rt` (search-highlight target), `.fyb`/`.fyt` (faradawn resource) | resource list items |
| `.mdone[aria-pressed][data-done]` | done-toggle button |
| `.box.fyx .fyv` | fyBox panel |
| `mark` (inside `h4`, `.rt`, `.concepts span`) | search-highlight wrapper, added/removed by `hl()` |
| `.chip[data-t][aria-pressed]`, `.chip.fy#fy` | filter chips |
| `.phase[data-p]`, `.phase[style.display]` | phase sections, hidden via inline style when empty |
| `.vc.top` (usefulness≥5 highlight) | video cards |
| `.mtag[data-open]` | deep-link tags (video cards, Q&A rows) |
| `.q.open`, `.qb[aria-expanded]` | Q&A accordion rows |
| `.rail a.on`, `.links a.on` | active-state classes toggled every scroll |
| `--p` CSS custom property on `#navprog` | scroll progress bar |
| `.rv`, `.in` | reveal-on-scroll classes |
| `window.DATA`, `window.__glass`, `window.Store`, `window.Tracker`, `window.Timer` | global objects other code reads |

Also depends on an SVG `<symbol>` icon sprite defined inline at the top of `body.html` with specific ids referenced by `icon()`: `#i-video, #i-playlist, #i-course, #i-blog, #i-docs, #i-repo, #i-paper, #i-book, #i-tool, #i-interactive, #i-arrow, #i-ext, #i-chev, #i-check`. **Any new design must either keep these exact symbol ids or `app.js`'s `icon(t)` helper (`<svg><use href="#i-${t}"/></svg>`) must be changed to match new ids** — a missing symbol id renders an empty/broken `<use>` reference, not a crash.

---

## Ambiguities / things to flag rather than guess

1. **`insights[].modules` is present in the data but unused by current rendering code.** Don't assume it drives placement — if the BA rebuild wants per-module insight placement, that logic needs to be written new.
2. **The "25 modules" and "M01..M25" counts are hard-coded as literal strings/ranges in 3 separate places** (app.js `#fcount` template string, app.js `#statline` initial text "25 modules in 7 phases...", build.py's `range(1,26)` missing-module check) — not derived from `PHASES.length`. A BA guide with a different module count must update all three by hand, or better, the new app.js should compute these from `PHASES` instead of hard-coding, to avoid this trap recurring.
3. **The Faradawn-specific framing is woven through 5+ places** (resource `faradawn` field, the `fy` filter chip + its count, `fyBox()`, the entire `#faradawn` section with `PILLARS`/`IDEAS`/channel library, and the footer credit line) and is a "named expert / his YouTube channel" concept specific to the original site's subject-matter expert. For BA, this needs an explicit decision: keep an analogous "notes from a named practitioner/channel" section (and find real BA content to source it from — real video ids, timestamps etc. are required since the whole mechanism keys off real YouTube video ids and real timestamps), or drop the mechanism and simplify `app.js` accordingly. I did not guess which; flagging for the calling agent to decide.
4. **`projects_refs` matching by substring on a hand-picked keyword** (`refFor()`'s inline keyword map `{tiny:'gpt', kv:'kv', ...}`) is fragile and undocumented in the data itself — the keywords live only in app.js, not in res_F.json. Any new `PROJ`/`projects_refs` pairing for BA should keep this pattern in mind (or replace it with an explicit id field, which would be a one-line improvement: add a `project_id` to both sides and match exactly instead of fuzzily).
5. **`res_F.json`'s `phase` field on papers is a bare integer 1-7 with no validation** against the actual `PHASES` array length; if BA's phase count differs from 7, both this and the `PH` lookup array in app.js need matching updates.
6. I did not fully trace `track/store.js`, `track/tracker.js`, `track/timer.js`, `track/sync.js`, `track/glass.js`, `track/runner.js` line-by-line (confirmed only their public API surface: `Store.{has,get,toggle,on}`, `Tracker.{mount,show,hide}`, `Timer.{open,close}`) — per the task's framing this is "the page shell, rendering logic, and content schema," and the track/tracker subsystem reads/writes its own persisted state independent of the `res_*.json`/`yt_*.json` content files. If the next agent needs the tracker's own data model (e.g. what shape `Store.get()` returns), that needs a separate pass over `track/store.js` specifically.
