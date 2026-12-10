# Track sheet + study timer — implementation spec

Source files read in full: `source/track/store.js`, `source/track/sync.js`, `source/track/runner.js`,
`source/track/tracker.js`, `source/track/tracker.css`, `source/track/timer.js`, `source/track/timer.css`,
`source/track/glass.js` (skim), `api/progress.js`, `dev-server.js`. Line numbers below refer to these
source files, not the bundled `public/index.html` (which inlines all of them, in the same order, inside
one page — see §6).

No build step was found (no `build*.js`). `public/index.html` is a **pre-bundled** artifact: it contains
`window.DATA = {...}` (a huge inline JSON blob, line ~1151) followed by the six scripts above as inline
`<script>` blocks, in this order: Store → Sync → LiquidGlass → Runner → Timer → Tracker → page glue script
(module dots, quick-timer button, nav tab wiring) → a second small script near the end. A later rebuild can
keep this "concatenate source files into one HTML page, with DATA injected first" approach, or split into
real `<script src>` files — **as long as the load order below is preserved** (§6).

---

## 1. The data model

Everything lives in one object, called the **progress state**, manipulated only through `window.Store`
(`source/track/store.js`). It is version 2 ("v2"); version 1 only had plain `{id: timestamp}` maps with no
tombstones/timestamps, and `migrate()` upgrades anything older (or malformed) into v2, so the store never
throws on bad input.

### 1.1 Shape (`blank()`, store.js line 11)

```js
const blank = () => ({
  version: 2,
  done: {}, res: {}, vids: {}, qa: {}, papers: {}, projects: {},  // KINDS, see below
  notes: {}, nts: {},     // note text by module code, note timestamp by module code
  sessions: [],           // array of session records (see 1.4)
  running: null, rts: 0,  // the one in-progress timer session, and when it last changed
  settings: Object.assign({}, DEFAULT_SETTINGS), sts: {},  // settings values + per-key timestamp
  tomb: {}                // tombstones: "<kind>|<id>" -> ts, see 1.3
});
```

| Key | Type | Default | Written by |
|---|---|---|---|
| `version` | number | `2` | never changes after migrate |
| `done[code]` | `code -> timestamp` | `{}` | `Store.toggle('done', code, on)` — module ticked done |
| `res[code+'|'+url]` | `id -> timestamp` | `{}` | `Store.toggle('res', id, on)` — one resource ticked |
| `vids[videoId]` | `id -> timestamp` | `{}` | `Store.toggle('vids', id, on)` — video watched |
| `qa['q'+index]` | `id -> timestamp` | `{}` | `Store.toggle('qa', id, on)` — interview Q understood |
| `papers[url]` | `id -> timestamp` | `{}` | `Store.toggle('papers', id, on)` — paper read |
| `projects[key]` | `id -> timestamp` | `{}` | `Store.toggle('projects', id, on)` — project finished |
| `notes[code]` | string | `''` | `Store.setNote(code, text)` |
| `nts[code]` | timestamp | — | bumped by `setNote` (`max(now, prev+1)`) |
| `sessions[]` | array of `{id,start,end,sec,module}` | `[]` | `Store.timerEnd()` only |
| `running` | `{start,resumedAt,accum,paused,module}` or `null` | `null` | `timerStart/Pause/Resume/SetModule/End/Discard` |
| `rts` | timestamp | `0` | bumped on every `running` mutation |
| `settings.timerBg` | hex color string | `'#030407'` | `Store.setting('timerBg', hex)` |
| `settings.dailyGoalMin` | number (minutes) | `60` | `Store.setting('dailyGoalMin', n)` |
| `settings.sessionGoalMin` | number (minutes) | `50` | `Store.setting('sessionGoalMin', n)` |
| `sts[key]` | timestamp per settings key | — | bumped on `setting()` write |
| `tomb[kind+'|'+id]` | timestamp | `{}` | written when a tick is un-ticked, or a session is deleted (key `'sessions|'+id`) |

`KINDS = ['done','res','vids','qa','papers','projects']` (store.js line 9) — the six checklist domains.
`id` for `res` is always `moduleCode + '|' + resourceUrl`; for `qa` it's `'q' + arrayIndex`; for `papers`
it's the paper's `url`; for `projects` it's a short key (`tiny`, `kv`, `bench`, `quant`, `triton`,
`dynamo`, `oss` — defined in tracker.js `PROJ`).

### 1.2 Persistence

- **Where:** `localStorage['rok-track-v1']`, JSON-serialized whole state (store.js lines 7, 80).
- **In-memory demo overlay:** `Store.setDemo(data)` swaps in a sample dataset (plain v1-ish shape) that is
  never saved and is read by every other `get()`/`has()` call via `cur() = demo || s`. `Store.isDemo()`
  reports this. Real writes against demo data still run their reducers but `save()` is a no-op while
  `demo` is set (line 80: `if (demo) return;`).
- **Cross-tab:** a `storage` event listener (line 115) re-migrates and emits `'sync'` whenever another tab
  writes the same `localStorage` key — this is how two tabs on one device stay in step without network.

### 1.3 Versioning / migration / tombstones

`migrate(x)` (store.js lines 15–31) takes anything (old v1 shape, partial object, garbage) and produces a
valid v2 `blank()`-based object; it **never throws**. Key subtlety: a `done`/`res`/etc. tick is only kept
alive if its timestamp is a positive number; unticking **does not delete** the key outright in the merge
sense — it moves the id into `tomb['<kind>|<id>']` with a timestamp. This is what lets `merge()` (§1.5)
decide, when reconciling two devices, whether a "done" that device A has but device B doesn't is a tick A
made after B's last sync, or a deletion B made after A's last sync. The same tombstone trick is used for
deleted sessions (`tomb['sessions|'+id]`).

### 1.4 Sessions (the only thing the timer creates)

```js
{ id: 's'+now().toString(36)+Math.random().toString(36).slice(2,5),
  start: r.start, end: now(), sec: Math.round(elapsedSeconds), module: r.module }
```
Sessions **under 60 seconds are discarded** (store.js line 102: `if (sec >= 60)`), i.e. nothing is pushed to
`sessions[]` and no record is returned from `timerEnd()`. There is no manual-entry path anywhere — the
timer.js header comment says so explicitly ("there is deliberately no manual entry").

### 1.5 Merge algorithm (shared verbatim between store.js and api/progress.js)

`merge(a, b)` — pure function, used both client-side (`Store.merge(remote)`) and server-side (every `PUT`
merges against what's already in Redis). Rules:
- **Ticks** (`done/res/vids/qa/papers/projects`): for each id, `tickTs = max(a[k][id], b[k][id])`,
  `tombTs = max(a.tomb[k+'|'+id], b.tomb[k+'|'+id])`. Alive (kept in output) iff `tickTs > tombTs`;
  otherwise it is dropped and the tombstone is carried forward.
- **Sessions**: union by `id`; an id present in either side's `tomb['sessions|'+id]` is excluded. Result
  sorted by `start`.
- **Notes**: per module code, the note with the newer `nts` wins; exact tie breaks toward whichever text
  string is lexically `>=` (deterministic, not "prefer a").
- **Settings**: per settings key, newer `sts` wins; tie breaks toward `JSON.stringify(value) >= `.
- **Running**: whole `running` object replaced wholesale by whichever side has the larger `rts`; tie
  breaks toward `JSON.stringify(running) >= `.

This is a **last-writer-wins per field**, not a CRDT merge of the `running` object's internals — if two
devices start/pause a timer concurrently, only one side's `running` object survives entirely.

---

## 2. Sync (`source/track/sync.js`)

### 2.1 Activation gate

Sync only runs when `window.__DEPLOY__` is truthy **and** the page is served over `http:`/`https:` (line 5):
```js
if (!window.__DEPLOY__ || !window.Store || !/^https?:$/.test(location.protocol)) return;
```
So on `file://` or when `__DEPLOY__` is unset, the whole IIFE is a no-op (no button is even injected).

### 2.2 Passphrase -> identity

The "passphrase" is literally the Bearer token sent to `/api/progress`; there is no key derivation,
hashing, or separate identity — whatever string the user types in the `#sy-key` input becomes the
`Authorization: Bearer <key>` header for every request (line 16). It is persisted in
`localStorage['rok-sync-key']` (`KEYK`). `localStorage['rok-sync-last']` (`LASTK`) stores the last successful
sync's `Date.now()` for the "Last synced: …" UI. The server's own passphrase is the env var `SYNC_KEY`
(see §2.5) — whoever knows that string can read/write the one shared state blob. There is exactly one
state document server-side (not per-user, not per-passphrase-hash): everyone who connects with the right
`SYNC_KEY` shares the same Redis record.

### 2.3 When it syncs

- **On any local change** that isn't itself a sync/demo event: `Store.on` subscriber (line 52) sets
  `dirty = true` and calls `schedulePush()`, which debounces a `PUT+GET` cycle **2000 ms** after the last
  change (`schedulePush(ms)`, default `ms=2000`).
- **On tab becoming visible** (`visibilitychange` -> `visible`): immediate `cycle()`.
- **On `online` event**: resets failure count and cycles immediately.
- **Every 60 seconds** while the tab is visible (`setInterval(..., 60000)`, line 60) — a visible-tab
  heartbeat independent of local edits.
- **Manually**: the "Sync now" button forces `dirty=true; cycle(true)`.
- **On connect**: immediately `cycle(true)`.
- **On page load**, if a key is already stored: `cycle(true)` (line 191).

### 2.4 One sync cycle (`cycle(forcePush)`, lines 25–47)

1. If no key, no-op. If already `busy`, remember to re-run after (`again = true`) and bail (coalesces
   bursts of changes into one network round-trip).
2. If `Store.isDemo()` is true, sync is skipped entirely — demo data is never uploaded or allowed to
   overwrite real data.
3. If offline / `authFail`, don't call the network; just reflect `pending`/leave `error`.
4. `GET /api/progress` → if the server returned a `state`, `Store.merge(remote)` folds it into local state
   (this may itself emit `'sync'`, which the Tracker's `onStore` handler treats specially, see §4).
5. If local was `dirty`, or this was a forced push, or the server had **no** state at all yet
   (`!remote`) → `PUT /api/progress` with `{state: Store.raw()}` (the full real state, never demo). If the
   PUT's response carries a merged state, merge that back in too (the server may have combined with
   something written concurrently by another device).
6. On success: `fails = 0`, `last = Date.now()` persisted, status becomes `synced` (or `pending` if new
   local changes arrived mid-cycle).
7. On failure: if `e.auth` (401), permanently flag `authFail` until reconnect/disconnect — no more retries
   until the user re-enters a passphrase. Otherwise increment `fails` and `scheduleRetry()` with **capped
   exponential backoff**: `delay = min(300000, 2000 * 2^(fails-1))` ms (2s, 4s, 8s, …, capped at 5 min).

### 2.5 Request/response contract with `api/progress.js`

- Transport: `fetch('/api/progress', {method, headers:{Authorization:'Bearer <key>', 'Content-Type':'application/json' (PUT only)}, body, cache:'no-store'})`.
- **GET** → `200 {state: <v2 state> | null}` if nothing has ever been stored. Server reads Redis key
  `'rok-progress'`, runs it through the same `migrate()` before returning (so clients never see a raw/old
  shape).
- **PUT** body `{state: <client's raw v2 state>}` → server reads current Redis value, `merge(prev, body.state)`,
  writes the merged JSON back to Redis, and returns `200 {state: <merged>}`. The client then merges that
  response into its own local store too (step 5 above) — this is what lets the client pick up anything a
  concurrent writer added that it didn't have a tombstone-free view of yet.
- **Auth**: `Authorization: Bearer <SYNC_KEY>` constant-time-compared via SHA-256 + `crypto.timingSafeEqual`
  (api/progress.js lines 74–81). Missing/wrong → `401 {error:'unauthorized'}`. If `SYNC_KEY` isn't set on
  the server at all → `503 {error:'SYNC_KEY not configured'}` regardless of what's sent.
- **Size cap**: request body over `MAX_BYTES = 2 MiB` → `413`. The *merged* result exceeding 2 MiB also
  produces a `413 {error:'state too large'}` (and in that case nothing is written to Redis).
- **Storage**: Upstash Redis REST API. `UPSTASH_REDIS_REST_URL`/`UPSTASH_REDIS_REST_TOKEN` (or Vercel KV's
  `KV_REST_API_URL`/`KV_REST_API_TOKEN` as a fallback name) must be set, else `503 {error:'storage not
  configured'}`. Redis is driven with two raw commands only: `['GET','rok-progress']` and
  `['SET','rok-progress', json]`, POSTed as the whole command array to the REST URL with
  `Authorization: Bearer <token>`.
- Any other HTTP method → `405`, `Allow: GET, PUT`.
- `dev-server.js` reproduces this exactly for local testing: it `require()`s the real `api/progress.js`,
  fakes Upstash with an in-memory `Map` behind `POST /__redis`, and hardcodes `SYNC_KEY=test` unless
  overridden by env. Run with `node dev-server.js [port]` (default 3005).

### 2.6 Sync UI (self-injected, prefix `sy-`)

Sync injects a circular icon button (`.sy-btn`, 44×44, SVG two-arrows-in-a-circle icon) into
`document.querySelector('.links')` (falls back to `document.body`), with a small 9px status dot
(`.sy-dot`) colored by `status`: grey `off`, green `synced`, amber `pending`, red `error`. Clicking it
opens a modal dialog (`.sy-ov` overlay > `.sy-panel`) with: passphrase input, Connect/Sync now/Disconnect
buttons, a status line, a "Last synced: …" meta line, and a note explaining offline-first behavior. The
dialog traps Tab focus, closes on Escape or backdrop click, and tries to mount `LiquidGlass` on itself
(falls back to a blurred CSS panel, `.lg-fallback`, if WebGL is unavailable). `window.Sync = {now, status,
open, close}` is the public API.

---

## 3. The timer — exhaustive reverse-engineering

**This is the part that must be pixel-identical.** Source: `source/track/timer.js` (257 lines) +
`source/track/timer.css` (131 lines). Public API: `window.Timer = { open(moduleCode?), close() }`.

### 3.1 Every constant

| Constant | Value | Meaning |
|---|---|---|
| `GOALS` | `[25, 50, 90]` | preset "session goal" buttons, minutes |
| default `sessionGoalMin` | `50` | from `Store` settings default |
| default `dailyGoalMin` | `60` | from `Store` settings default |
| default `timerBg` | `'#030407'` | from `Store` settings default |
| `SWATCHES` | 8 named hex colors (see below) | background swatch picker |
| `COBALT` | `#1558C9` | accent used when background is light |
| `LIME` | `#D4FF24` | accent used when background is dark |
| `DARK` | `#0b0d12` | candidate foreground text color |
| `LIGHT` | `#f2f4f8` | candidate foreground text color |
| flip duration | `620 ms` setTimeout in JS (`t = setTimeout(finish, 620)`) matching the CSS flip's total time |
| flip-top animation | `.3s cubic-bezier(.55,.05,.9,.6)` (rotateX 0→-90°) |
| flip-bottom animation | `.3s cubic-bezier(.2,.5,.4,1)`, delayed `.3s` (rotateX 90°→0°) — i.e. two 300ms halves running back-to-back = 600ms, plus the 20ms slack before `finish()` clears the class |
| shadow-cast animation | `.3s ease-in` opacity 0→1, concurrent with the top-flip |
| discard confirm auto-hide | `6000 ms` (`confT = setTimeout(hideConfirm, 6000)`) |
| toast auto-hide | `4200 ms` |
| animation frame loop | `requestAnimationFrame` (not a fixed-interval tick) — repaints every frame, `paint()` is cheap-exits when the integer second hasn't changed |
| progress bar fill transition | `width .9s linear` (CSS) |
| daily ring transition | `stroke-dashoffset .6s ease` |
| ring radius | `R = 11` (SVG units, viewBox `0 0 28 28`), circumference `C = 2*Math.PI*11 ≈ 69.12` |
| background-color transition (whole overlay) | `.4s ease` |

`SWATCHES` exact list (timer.js line 5):
```js
[['Midnight','#030407'],['Cobalt','#1558C9'],['Acid lime','#D4FF24'],['White','#f4f4f0'],
 ['Warm sand','#e8d9c0'],['Forest','#12372a'],['Coral','#ff6b57'],['Plum','#3b1d4a']]
```

`MODS` is a hardcoded duplicate (in timer.js) of the 25 module codes + titles, M01..M25, used only to
populate the `<select>` — identical list to tracker.js's `PHASES`-derived `ALLMODS` but kept as its own
literal array so timer.js has no dependency on tracker.js or `window.DATA`.

### 3.2 DOM structure the timer builds (`build()`, lines 64–102)

Root: `<div class="tm-overlay" role="dialog" aria-modal="true" aria-label="Study timer">` containing one
`.tm-ui` wrapper:

```html
<div class="tm-ui">
  <div class="tm-top-bar">
    <div class="tm-today">
      <svg class="tm-ring" viewBox="0 0 28 28">
        <circle class="bg" cx="14" cy="14" r="11"/>
        <circle class="fg" cx="14" cy="14" r="11" stroke-dasharray="69.12" stroke-dashoffset="69.12"/>
      </svg>
      <span>Today <b class="tm-tod">0 min</b> <span class="tm-dg"></span></span>
      <span class="tm-status"><i></i><span class="tm-st-t">Ready</span></span>
    </div>
    <button class="lg tm-close" type="button" aria-label="Close timer" title="Close (Esc)">
      <svg viewBox="0 0 16 16"><path d="M2 2l12 12M14 2L2 14"/></svg>
    </button>
  </div>
  <div class="tm-main"><div class="tm-stage">
    <div class="tm-clock" role="timer" aria-live="off"> <!-- 3 tm-unit cards appended here by JS --> </div>
    <div class="tm-prog">
      <div class="tm-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100"
           aria-label="Progress toward session goal"><div class="tm-fill"></div></div>
      <div class="tm-prog-row">
        <span class="tm-plabel" aria-live="off">0 of 50 min</span>
        <div class="lg tm-seg" role="group" aria-label="Session goal">
          <button type="button" data-goal="25" aria-pressed="false">25 min</button>
          <button type="button" data-goal="50" aria-pressed="false">50 min</button>
          <button type="button" data-goal="90" aria-pressed="false">90 min</button>
        </div>
      </div>
    </div>
  </div></div>
  <div class="tm-controls">
    <button class="lg tm-primary" type="button" data-act="toggle">Start</button>
    <button class="lg" type="button" data-act="end" title="End session (E)">End session</button>
    <button class="lg" type="button" data-act="discard">Discard</button>
    <span class="tm-confirm" hidden>
      <span class="q">Discard this session?</span>
      <button class="lg" type="button" data-act="discard-yes">Discard</button>
      <button class="lg" type="button" data-act="discard-no">Keep</button>
    </span>
    <label class="lg tm-sel"><span class="sr">Module being studied</span>
      <select aria-label="Module being studied">
        <option value="">No module</option>
        <!-- one <option value="M01">M01 Python and PyTorch fluency</option> per module -->
      </select>
    </label>
    <div class="lg tm-swatches" role="group" aria-label="Background colour">
      <!-- one per SWATCHES entry -->
      <button class="tm-sw" type="button" style="--c:#030407" data-bg="#030407" aria-label="Midnight"
              title="Midnight" aria-pressed="false"><span></span></button>
      <!-- ... -->
      <label class="tm-custom" title="Custom colour">
        <input type="color" aria-label="Custom background colour" value="#030407">
      </label>
    </div>
  </div>
  <div class="tm-toast" role="status" aria-live="polite"></div>
</div>
```

**The flip-clock card** (`mkCard(label)`, lines 29–51) — three of these are built (`hours`, `minutes`,
`seconds`) and appended into `.tm-clock`:

```html
<div class="tm-unit">
  <div class="tm-card" role="img">
    <div class="tm-half tm-top tm-st"><span class="tm-d"></span></div>  <!-- static top -->
    <div class="tm-half tm-bot tm-sb"><span class="tm-d"></span></div>  <!-- static bottom -->
    <div class="tm-half tm-top tm-flt"><span class="tm-d"></span></div> <!-- flipping leaf, top half -->
    <div class="tm-half tm-bot tm-flb"><span class="tm-d"></span></div> <!-- flipping leaf, bottom half -->
    <i class="tm-split"></i>
    <i class="tm-notch l"></i>
    <i class="tm-notch r"></i>
  </div>
  <span class="tm-lab">hours</span>  <!-- or minutes / seconds -->
</div>
```

### 3.3 The flip mechanism — exact behaviour

Each card holds the **current** digit pair in `.tm-st` (static top) and `.tm-sb` (static bottom) at all
times. When the value changes (`card.set(v)` in `mkCard`, lines 40–49):

```js
set(v) {
  if (v === cur) return;
  const old = cur;
  if (card.classList.contains('flipping')) finish();   // cancel any mid-flight flip first
  cur = v; card.setAttribute('aria-label', label + ' ' + v);
  if (old === null || reduced()) { all(v); return; }    // first paint, or reduced-motion: no animation
  st.textContent = v;    // static top already shows the NEW value
  ft.textContent = old;  // flipping-top leaf shows the OLD value (about to rotate away, revealing st)
  fb.textContent = v;    // flipping-bottom leaf shows the NEW value (about to rotate in)
  sb.textContent = old;  // static bottom still shows the OLD value (about to be covered by flb)
  card.classList.remove('flipping'); void card.offsetWidth; card.classList.add('flipping'); // restart CSS anim
  t = setTimeout(finish, 620);  // 620ms: slightly after CSS's 600ms total, so cleanup never races the anim
}
```
`finish()` clears the timeout, removes `.flipping`, and snaps `.tm-sb` text to the (now current) value —
this is the state the card settles into after the leaf has "landed".

CSS side (timer.css lines 76–91): with `.flipping` applied,
- `.tm-flt` (top leaf) animates `rotateX(0deg) → rotateX(-90deg)` over `.3s cubic-bezier(.55,.05,.9,.6)` —
  this is the first half of the flip, the top leaf folding down and away, revealing the new top beneath it.
- `.tm-flt::after` (a pure-black overlay on that leaf) fades `opacity 0→.75` over the same .3s, to shade
  the leaf as it turns away from the viewer.
- `.tm-flb` (bottom leaf) starts folded flat (`rotateX(90deg)` by default, i.e. hidden behind the bottom
  half) and animates `rotateX(90deg) → rotateX(0deg)` over `.3s cubic-bezier(.2,.5,.4,1)`, but delayed
  `.3s` — i.e. it only starts moving once the top leaf's fold has finished, like a physical flip card.
- `.tm-flb::after` fades `opacity .75→0` over its own .3s (same delay), the inverse shading as it comes to
  rest.
- While `.flipping`, the **static bottom half that is not the leaf** (`.tm-bot:not(.tm-flb)`) also gets a
  synthetic cast-shadow gradient fading in (`tm-cast`, `.3s ease-in`, opacity 0→1) to simulate the shadow
  thrown by the leaf passing over it.
- `.tm-flt`/`.tm-flb` are `visibility:hidden` except while `.flipping` is present, so outside an active
  flip only the two static halves are visible/paintable.
- `perspective: calc(var(--h)*3.2)` is set on `.tm-card` itself (not a shared ancestor), and each leaf has
  its own `transform-origin` (`.tm-flt` → `50% 100%` i.e. hinge at its own bottom edge; `.tm-flb` → `50%
  0%` i.e. hinge at its own top edge) — together these make the two leaves hinge at the shared center line
  of the card, like a real split-flap display.
- A 1px-ish horizontal bar (`.tm-split`, `height: max(2px, var(--h)*.012)`) sits at the card's vertical
  midline, above everything (`z-index:6`), to visually sell the two-piece card even when not flipping.
- `.tm-notch` (two small pill shapes, left/right) sit at the midline outside the card edges, colored to
  match `var(--bg)` — these are the little side tabs real flip-clocks have, and they must recolor whenever
  the background changes (`transition: background-color .4s ease`).
- **Reduced motion**: `card.set()` checks `reduced()` (a live `matchMedia('(prefers-reduced-motion:
  reduce)')` query) and skips straight to `all(v)` (sets all four spans to the same value, no flip at all).
  The CSS also has a `@media (prefers-reduced-motion: reduce)` block (timer.css line 127) that kills the
  flip/shadow/status-pulse animations outright as a second line of defense.

Sizing is driven by three CSS custom properties computed from one base (`timer.css` line 4-6):
```css
--h: min(42vh, 26vw);
--w: calc(var(--h) * .98);
--r: calc(var(--h) * .08);   /* corner radius */
```
Digit font-size is `calc(var(--h) * .7)`, font stack `'Archivo','Oswald','Roboto','Impact',
'Haettenschweiler','Arial Narrow',system-ui,sans-serif`, weight `800`, `font-stretch: 78%` (condensed),
`font-variant-numeric: tabular-nums`. Gap between the three cards is `calc(var(--h)*.07)`; gap between a
card and its label is `calc(var(--h)*.09)`.

### 3.4 Elapsed-time accrual model (`Store` reducers, store.js lines 95–105)

The running session object:
```js
{ start: <ts started>, resumedAt: <ts of last resume/start>, accum: <seconds accrued before this run>, paused: bool, module: code|null }
```
- `timerStart(module)`: no-op if already running; else creates the object with `accum=0, paused=false`.
- `timerPause()`: `accum += (now() - resumedAt)/1000`, sets `paused=true`. No-op if already paused/absent.
- `timerResume()`: `resumedAt = now()`, `paused=false`. No-op if not paused/absent.
- `timerElapsed()`: `accum + (paused ? 0 : (now()-resumedAt)/1000)` — i.e. elapsed time is **wall-clock
  based**, computed on demand, not accumulated by a ticking interval. This is why backgrounding the tab or
  the OS throttling `requestAnimationFrame` never loses time: the next paint just computes a bigger delta.
  There is **no tab-hide/blur handler at all** in timer.js — the clock keeps "running" in data terms
  regardless of visibility; only the *visual* repaint pauses while the rAF loop is throttled by the
  browser, and catches up instantly on next frame.
- `timerSetModule(m)`: live-reassigns the module of a running session (used when the `<select>` changes
  mid-session).
- `timerEnd()`: rounds `timerElapsed()` to whole seconds; if `>= 60`, pushes a session record (§1.4) and
  returns it; always clears `running`. Caller (timer.js `endSession()`) shows a toast either way.
- `timerDiscard()`: clears `running` with **no** session record, regardless of duration.

### 3.5 Behaviour: open/close, keyboard, persistence across reload

- `Timer.open(code?, opts?)`: if already open, and a `code` was passed and nothing is running, just retarget
  `selMod` and re-render (does not rebuild DOM). Otherwise builds fresh DOM, appends to `<body>`, requests
  **Fullscreen** on the overlay element itself (`ov.requestFullscreen()`) unless `opts.noFullscreen`. Mounts
  `Runner` (the little creature) onto the `.tm-bar` progress-bar element, and `LiquidGlass` onto the overlay
  (both best-effort, wrapped in try/catch, degrading silently if unavailable). Subscribes to `Store.on` —
  on a `'settings'` event it re-applies background colors AND re-renders state; on any other event it just
  re-renders state. Starts a `requestAnimationFrame` loop (`loop()`) that calls `paint(false)` every frame
  forever until `close()`. Focuses the "Start/Pause/Resume" button.
- `Timer.close()`: cancels the rAF loop and pending timeouts, removes the global keydown listener and the
  `Store` subscription, destroys `Runner`/`LiquidGlass` instances, exits fullscreen if active, removes the
  overlay element, restores focus to whatever had focus before `open()`.
- **Persistence across reload**: on script load, `resume()` (lines 254–255) checks if a session is already
  `running` in the store (survived the reload via localStorage) and if so calls `open(null, {noFullscreen:
  true})` automatically — the timer reappears already counting, but **without** auto-requesting fullscreen
  (browsers require a user gesture for fullscreen, so it waits for the user to interact, e.g. hit a
  control, before fullscreen could be (re-)entered manually via future opens).
- **Fullscreen exit = close**: a `fullscreenchange` listener (`onFsChange`) closes the timer if fullscreen
  is exited by any means (Esc outside the handler's own Escape case, F11, browser chrome) while the overlay
  thinks it's still the fullscreen element (`fsEntered` flag guards against firing on the initial
  non-fullscreen resume path).
- **Keyboard** (`onKey`, lines 192–208), listener attached with `capture: true` on `document`:
  - `Escape`: if the discard-confirm row is showing, hide it and refocus Discard; else close the timer.
  - `Tab`/`Shift+Tab`: manual focus trap cycling within the overlay's focusable, visible, non-disabled
    controls (`button:not(:disabled):not([hidden]), select, input`, filtered to `offsetParent !== null`).
  - Any key with `metaKey`/`ctrlKey`/`altKey` held, or a repeat (held-down) keystroke, is ignored.
  - `Space` (`e.key===' '` or `e.code==='Space'`) toggles start/pause/resume — **unless** focus is currently
    on a `button`, `select`, or `input` (so Space still works normally inside the swatch grid, select, etc).
  - `e`/`E` ends the session — unless focus is on a `select` or `input`.
  - No sound/notification of any kind is implemented anywhere in timer.js.
- **Module select**: changing it sets `selMod`; if a session is currently running, immediately calls
  `Store.timerSetModule`. While a session *is* running, the `<select>` is forced to track the running
  session's module (`renderState()`: `if (r) selMod = r.module || ''`), i.e. you cannot silently desync the
  dropdown from what's actually being recorded.
- **Session-goal buttons** (25/50/90 min): clicking sets `Store.setting('sessionGoalMin', n)` — a global
  setting, not scoped to this one timer instance, so it persists and syncs like any other setting.
- **Background color**: 8 swatch buttons + one native `<input type="color">` custom swatch, writing
  `Store.setting('timerBg', hex)` on click/input. `applyBg()` recomputes a readable foreground (`DARK` vs
  `LIGHT`) by WCAG-style contrast ratio against both candidates and picks whichever contrasts better
  (`palette(bg)`, lines 18–24); then picks an accent fill color (`COBALT` if `fg` is light-mode/dark text,
  else `LIME`) but falls back to using `fg` itself as the fill if that accent doesn't hit at least 3:1
  contrast against the background. CSS variables `--bg --fg --fill --fg-a --fg-b --fg-c` are set inline on
  the overlay element; `--fg-a`=16% alpha fg, `--fg-b`=66%/62% alpha fg (light/dark), `--fg-c`=10% alpha fg.
  `.tm-dark` class is toggled when background luminance `< .05` (adds a slightly stronger card drop-shadow,
  timer.css line 67).
- **Discard flow**: "Discard" button swaps to an inline confirm row (`.tm-confirm`) with Keep/Discard-yes;
  auto-reverts after 6s if untouched; confirming calls `Store.timerDiscard()` and shows a "Session
  discarded" toast.
- **End-session toast text**: `'Logged ' + max(1, round(sec/60)) + ' min' + (module ? ' to '+module : '')`,
  or `'Under 1 minute, not logged'` if the session was discarded by the 60-second floor.
- **"Today" ring + label**: `todaySec()` sums every session's `sec` whose `end >= midnight today` (local
  time) plus the live elapsed time of any currently-running session; `dayGoalMin` default 60. The ring's
  `stroke-dashoffset` is tweened by the browser via CSS transition (`.6s ease`) whenever the JS sets a new
  offset value, not by JS-side easing.

### 3.6 Full CSS (quoted verbatim for exactness — this must be reproduced byte-for-byte, only recoloring is parametrized via custom properties)

See `source/track/timer.css` in full (131 lines) — already reproduced inline across §3.3 and the table in
§3.1 for every number that matters. The whole file should simply be copied unchanged into the rebuilt site;
nothing in it references anything outside the `.tm-overlay` scope except font-family fallbacks
(`'IBM Plex Sans'`, `'IBM Plex Mono'`, `'Archivo'`/`'Oswald'`/etc. for the digits) and the shared `.lg`
glass-button look, which is self-contained in this file too (lines 32–53) — it does **not** depend on
`tracker.css`'s `.lg` rules, so the timer's buttons will render correctly even if tracker.css is dropped.

---

## 4. The track sheet (`source/track/tracker.js` + `tracker.css`)

`window.Tracker = { mount(el), show(), hide() }`. Pure read/write through `Store`; no external libraries;
reads module/resource/video/QA/paper data from `window.DATA` (set once, globally, before this script runs).

### 4.1 Static content tables (hardcoded in tracker.js, not from DATA)
- `PHASES`: 7 phases, each `{n, title, mods:[[code,title], ...]}` — the full 25-module roadmap (M01..M25).
- `PROJ`: 7 hands-on projects, each `{k, t}` (key + title).
- Derived: `ALLMODS` (flattened phase/module list), `MOD_PHASE`/`MOD_TITLE` lookup maps.
- `TYPE_GROUP`: maps raw resource `type` strings (`video, playlist, blog, docs, book, interactive, tool,
  course, repo, paper`) down to 5 display buckets (`video, reading, course, code, paper`).
- Color constants: `LIME #D4FF24, COB #1558C9, COB2 #2f74ea, TEAL #14c8b8, ICE #8fb4ff, SLATE #5d6a88`;
  `RAMP` = 7-step cobalt→lime gradient for phases 1-7; `HEAT` = 5-step heat-map scale.

### 4.2 Derived metrics (`derive(st)`, lines 58–92) — recomputed from the store on every render
From raw `sessions`/`done`/`res`/etc., it computes (all consumed by the tiles/charts below):
`sessions` (sorted desc, sec>0 only), `totalSec`, `avgSec`, `byDay{dayNum:sec}`, `phaseSec[0..7]` (sec per
phase, index 0 = unassigned), `hourMin[0..23]` (minutes per hour-of-day, apportioned across session spans),
`days[]`/`first` (sorted active day numbers), `streak`/`longest` (consecutive-day run from today backward),
`week`/`lastWeek` (Mon-start week sums), `wdAvg[0..6]`/`wdN[0..6]` (per-weekday averages), `cum[]`
(cumulative hours day by day since `first`), `modsDone`, `resDone`/`resTotal`, `vidDone`/`vidTotal`, `ph[]`
(per-phase module/resource counts+percents), `type{}` (completed-resource count per display bucket),
`curPhase`/`allDone`, `modPct`. Day numbers use `Date.UTC(y,m,d)/864e5` (local calendar date, UTC-anchored)
specifically so DST transitions never shift a day boundary.

### 4.3 Charts (`CHARTS` array, 11 entries, lines 110–254)
Each entry: `{key, span (grid columns out of 12), h (heading), title(S) (one-line computed insight text),
empty(S)? (hide-and-show-placeholder predicate), emptyMsg?, draw(w,S)->html, after(body,S)? (post-render
wire-up, used only by the cumulative-hours chart for pointer/keyboard inspection)}`. All are hand-built SVG
strings (no chart library): `rings` (3 nested progress rings: modules/resources/videos), `phases` (stacked
module/resource progress bars per phase), `donut` (study time by phase), `pie` (resources by type),
`clock` (24-hour radial histogram of study time), `cols` (last-30-days bar chart with a dashed goal line),
`wd` (weekday-average bar chart), `heat` (26-week GitHub-style heatmap, 5 color levels relative to the
daily goal), `line` (cumulative hours area+line chart with keyboard/pointer inspector crosshair), `radar`
(7-axis phase coverage spider chart, modules vs resources). All interactive elements carry `data-tip`
attributes and a custom roving-tabindex + tooltip system (`window.__tkTip`, `rove()`), not native `<title>`
tooltips, so hover/focus parity must be reimplemented identically for accessibility.

### 4.4 Checklist tabs
Five tabs (`TABS`): Modules, Videos, Interview Qs, Papers, Projects — `role="tablist"`/`role="tab"` with
arrow-key navigation (`onKey`, wraps around). Modules tab: one `<div class="tk-mod">` per module, with a
"done" checkbox, an expandable resource list (chevron toggle), a per-module progress bar + `done/total`
count, a live "time studied" readout (from `modSec`), a debounced (`500ms`) autosaving notes `<textarea>`,
and a "Study <code> with the timer" button that opens `Timer` pre-targeted at that module. Videos tab has a
series filter chip row. QA tab uses native `<details>/<summary>` per question. Papers/Projects are flat
checklists.

### 4.5 Session log
Table of all sessions (date, time range, duration, module-or-"Unassigned", delete-with-confirm). Paginated
client-side 15 at a time (`logLimit`, "Show N more" button adds 30 at a time). Delete requires a two-step
confirm inline in the row (no browser `confirm()`), auto-un-confirms by simply re-rendering if cancelled.

### 4.6 Demo / sample data
A "Data" panel with a toggle switch calls `Store.setDemo(demoData())` — `demoData()` (lines 258–284)
deterministically generates ~90 days of synthetic sessions/ticks/notes using a seeded LCG PRNG (`seed =
20261203`), so the sample is identical every time it's generated, never touches real data, and is held only
in memory (never localStorage, never synced — see §2.4 step 2).

### 4.7 Orchestration / reactivity
`Store.on(onStore)` subscription: `'notes'` events are ignored (notes are already optimistically applied to
the textarea by the user typing — no need to re-render); `'running'` re-renders just the header (start/pause
pill + elapsed clock); `'demo'`/`'sync'` force a full rebuild (`renderAll('full')`) since ticks/sessions may
have changed wholesale; everything else does a cheap "sync" pass (`syncPanel()` updates checkbox states and
progress numbers in place without destroying DOM, preserving scroll/focus/open accordions). A
`ResizeObserver` on each chart's body re-renders that one chart if its measured width actually changed.

---

## 5. The DOM contract — checklist for a reskin

A new visual design **must** either keep these hooks verbatim, or the corresponding script must be
adapted. Classes/ids below are what the JS **queries or creates**; this list is exhaustive per file.

### Must exist for `timer.js` to find/build on (query targets inside its own built DOM — safe, since
timer.js builds its own markup from scratch every `open()`; nothing external needs to pre-exist except:)
- [ ] `window.Store` (global) — all six timer Store methods (`get/setting/timerStart/timerPause/timerResume/
      timerElapsed/timerSetModule/timerEnd/timerDiscard/on`)
- [ ] `window.Runner` (optional) — `Runner.mount(barEl) -> {set(progress,running), color(hex), destroy()}`
- [ ] `window.LiquidGlass` (optional) — `.mount(host, opts) -> {setBackground, destroy, ...}`; timer looks
      for elements with class `.lg` inside the overlay to glass-ify
- [ ] Nothing in the *existing page* needs a specific id/class for the timer to attach — it's fully
      self-built and self-destroyed under `document.body`.

### Classes/structure the timer *creates* (keep exactly, since this is the pixel-identical part)
`.tm-overlay`, `.tm-ui`, `.tm-top-bar`, `.tm-today`, `.tm-ring` (`.bg`,`.fg` circles), `.tm-status`
(`.tm-st-t`), `.tm-close`, `.tm-main`, `.tm-stage`, `.tm-clock`, `.tm-unit`, `.tm-card`, `.tm-half`
(`.tm-top`/`.tm-bot` × `.tm-st`/`.tm-sb`/`.tm-flt`/`.tm-flb`), `.tm-d`, `.tm-split`, `.tm-notch` (`.l`/`.r`),
`.tm-lab`, `.tm-prog`, `.tm-bar` (role=progressbar), `.tm-fill`, `.tm-prog-row`, `.tm-plabel`, `.tm-seg`
(`[data-goal]`), `.tm-controls`, `.tm-primary` (`[data-act=toggle]`), `[data-act=end]`,
`[data-act=discard]`, `.tm-confirm` (`[data-act=discard-yes/no]`), `.tm-sel select`, `.tm-swatches`,
`.tm-sw` (`[data-bg]`), `.tm-custom input[type=color]`, `.tm-toast`, class toggles `.flipping`, `.tm-dark`,
`.run` (on `.tm-status`).

### `tracker.js` queries against its own skeleton (must keep these if reskinning tracker.css only)
`[data-demo-banner]`, `[data-headact]`, `[data-status]`, `[data-tiles]`, `[data-charts]`, `[data-chart=<key>]`
+ `[data-body]` per chart key (`rings,phases,donut,pie,clock,cols,wd,heat,line,radar`), `[data-tabs]`,
`[data-panel]`, `[data-log]`, `[data-act=demo-toggle]`, `[data-sel]`, `[data-pilltxt]`, `.tk-tip`. Plus
generic data-attribute action hooks it binds via delegated listeners: `[data-act]` (start-timer, open-timer,
study, expand, demo-toggle, demo-off, del, del-no, del-yes, more), `[data-tab]`, `[data-series]`,
`[data-kind][data-id]` (checkboxes), `[data-note]` (textareas), `[data-goal]` is timer-only not tracker.
Also mounts onto a host element passed to `Tracker.mount(el)` — that element gets `.tk` added and must be
sized/visible for `ResizeObserver`-driven chart redraws to work; `Tracker.show()/hide()` toggle its
`hidden` attribute.

### `sync.js` DOM
Injects `.sy-btn` into `document.querySelector('.links')` (host page must have an element with class
`.links` for the button to land in the nav; otherwise it falls back to appending to `<body>`, which will
look wrong). Dialog: `.sy-ov`/`.sy-panel`/`#sy-key`/`[data-conn]`/`[data-now]`/`[data-disc]`/`[data-st]`/
`[data-stt]`/`[data-err]`/`[data-last]`/`[data-x]`.

### `glass.js` DOM
Looks for elements matching `selector` (default `.lg`) inside whatever `host` it's mounted on, to compute
their screen rects every frame and "cut" refractive glass shapes into its WebGL canvas at those rects. Adds
class `.lg-lite` to any matched `.lg` element that currently can't be drawn by the canvas (occluded,
off-screen, or nested) as a CSS-only fallback look, and `.lg-fallback` on the **host** if WebGL is
unavailable at all (then its own CSS gives `.lg` children a blurred/translucent fallback via
`backdrop-filter`). Also reads `border-top-left-radius` and inline/ancestor `opacity`/`visibility` of each
`.lg` element to match the glass shape to it — **any reskin must keep border-radius and opacity as normal
CSS on `.lg` elements**, not something computed only in a pseudo-element, or glass.js's radius/opacity
sampling will be wrong.

### `runner.js` DOM
Mounted onto a bar element (`Runner.mount(barEl)`); it appends `.rn-root` (containing the SVG creature)
as a child of that bar and expects the bar to be positioned (it force-sets `position:relative` on the host
if computed position is `static`). `data-s` attribute on `.rn-root` cycles through `idle|run|cel`.

### `api/progress.js` HTTP contract (for a server reskin/replacement)
`GET /api/progress` and `PUT /api/progress` only; `Authorization: Bearer <SYNC_KEY>` required on both;
env vars `SYNC_KEY` (required), `UPSTASH_REDIS_REST_URL`+`UPSTASH_REDIS_REST_TOKEN` (or `KV_REST_API_URL`+
`KV_REST_API_TOKEN`) required; Redis key name `rok-progress` (hardcoded).

---

## 6. Initialisation order

Order matters because later scripts read globals set by earlier ones, and because `Store` must exist before
anything can call it.

1. **`window.DATA = {...}`** — must be defined before `tracker.js` runs (`tracker.js` reads
   `window.DATA || {}` once, at IIFE-evaluation time, into module-scope constants `MODS/YT/EX`). In the
   current bundle this huge JSON literal is the very first inline script in `<head>`/early `<body>`, well
   before any of the track/* scripts.
2. **`store.js`** — defines `window.Store` synchronously (an IIFE that runs immediately, reading
   `localStorage` and installing the `storage` event listener). Every other script requires `window.Store`
   to already exist; several guard with `if (!window.Store) return`, but `timer.js`'s own `resume()` call
   and `tracker.js`'s top-level `Store.get()` calls would throw if Store weren't loaded first.
3. **`sync.js`** — guarded (`if (!window.__DEPLOY__ || !window.Store ...) return`), so it's safe to load
   any time after `store.js`, but logically belongs right after it since it's also a core-functionality
   script, not UI. It injects its button into `.links` as soon as it runs, so the page markup needs a
   `.links` container already present in the DOM at this point (i.e. this script tag must be placed after
   that nav markup, not in `<head>`).
4. **`glass.js`** — defines `window.LiquidGlass`; no dependency on Store. Must load before anything calls
   `LiquidGlass.mount(...)` (sync.js, timer.js, and the page's own body-level mount all do this lazily
   inside functions, so as long as the script itself has executed by the time a dialog/timer opens, order
   relative to sync/timer is not strict — but it must execute before the first `open()`/dialog interaction).
5. **`runner.js`** — defines `window.Runner`; no dependencies. Same laziness applies (only needed by the
   time `Timer.open()` first runs).
6. **`timer.js`** — defines `window.Timer`; requires `window.Store` to exist at both load time (its
   top-level `resume()` auto-opener, scheduled via `DOMContentLoaded` or `setTimeout(fn,0)`, so technically
   deferred a tick — but it reads `window.Store` inside that deferred call, which must exist by then) and
   at call time. Optionally uses `window.Runner`/`window.LiquidGlass` if present (soft dependency, feature-
   degrades gracefully if missing/not-yet-loaded — but since `open()` is only user/resume triggered, those
   two should already be loaded by then in practice).
7. **`tracker.js`** — defines `window.Tracker`; requires `window.DATA` (read once at load) and
   `window.Store` (read at load for `demoData()`'s `Object.assign({}, Store.get().settings)` default, and
   throughout). Calls `window.Timer && Timer.open(...)` lazily (soft dependency — fine if Timer loads after
   Tracker, as long as both exist by the time the user clicks "Start timer").
8. **Page glue script** (not one of the 6 files, but present in `public/index.html`) — wires up: the
   module "done" dot buttons (`.mdone`) via `Store.toggle('done', code)` + `Store.on(syncDone)`; a "quick
   timer" button (`#quickTimer`) calling `Timer.open()`; mounting `LiquidGlass` on `document.body`; and the
   nav-tab logic that calls `Tracker.mount(trackEl)` (once) then `Tracker.show()`/`Tracker.hide()` when the
   user switches to/from the track-sheet view. This script necessarily loads **last**, since it calls into
   every other module's public API.

**What would break under a different order:** `Tracker`/`Timer` calling `Store.*` before `store.js` has
run would throw (`Store is not defined`) and abort that script's IIFE — a likely cascading failure since
later scripts expect earlier globals to exist unconditionally in most places (only `sync.js`, `Runner`, and
`LiquidGlass` usage are defensively optional). `tracker.js` reading `window.DATA` after it has already
executed (i.e. DATA script placed after tracker.js) would leave `MODS/YT/EX` empty, silently rendering an
empty roadmap with no error. `sync.js` executing before `.links` exists in the DOM would fall back to
`document.body`, visibly misplacing the sync button (not a crash, but a visible regression) — the rebuild
should either preserve `.links` as a class name available at sync.js's execution time, or adapt sync.js's
selector.

---

## Open questions / things the code does not make fully explicit

- There is no explicit migration path shown for a *future* v3 — `migrate()` only upgrades "anything" into
  the current v2 shape; a reskin that wants to add fields should extend `blank()`/`migrate()`/`merge()` in
  lockstep across **both** `store.js` and `api/progress.js` (the comment "Duplicated verbatim" in both
  files flags this as a manual, easy-to-forget sync point — there is no shared module).
- `authFail` (wrong passphrase) is only cleared by `connect()` or `disconnect()`; there's no "retry with
  same key" affordance in the UI beyond opening the dialog and re-entering the same text, which is a minor
  dead-end for a dismissed dialog — acceptable behavior to preserve, just noting it's not obviously by-design
  friction vs. an oversight.
- `glass.js`'s exact visual output (shader math) is out of scope per your instructions (another agent
  covers it); I've only documented its public API and DOM touch points above, needed because the timer and
  sync dialog both soft-depend on it for background rendering.
