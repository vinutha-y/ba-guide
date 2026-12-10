/* Shared progress store. Every module (tracker, timer, roadmap) reads and writes through this.
   Persists to localStorage under 'ba-track-v1' (state version 2: every change carries a timestamp so
   devices can merge without losing data or resurrecting deletions; see merge() below).
   Public API is unchanged; get() still returns plain shapes (notes are text). Extra fields:
   nts{code:ts} note timestamps, tomb{"kind|id":ts} unticks and deleted sessions, sts{key:ts} setting timestamps, rts running timestamp. */
window.Store = (() => {
  const KEY = 'ba-track-v1';
  /* Pure merge of two progress states (v2 shape). Duplicated verbatim in deploy/api/progress.js. */
  const KINDS = ['done', 'res', 'vids', 'qa', 'papers', 'projects'];
  const DEFAULT_SETTINGS = { timerBg: '#030407', dailyGoalMin: 60, sessionGoalMin: 50 };
  const blank = () => ({ version: 2, done: {}, res: {}, vids: {}, qa: {}, papers: {}, projects: {}, notes: {}, nts: {}, sessions: [], running: null, rts: 0, settings: Object.assign({}, DEFAULT_SETTINGS), sts: {}, tomb: {} });
  const isObj = x => x && typeof x === 'object' && !Array.isArray(x);
  const num = x => (typeof x === 'number' && isFinite(x) ? x : 0);
  /* v1 or partial -> v2. Never throws. */
  function migrate(x) {
    const o = blank();
    if (!isObj(x)) return o;
    KINDS.forEach(k => { if (isObj(x[k])) for (const id in x[k]) { const t = num(x[k][id]); if (t) o[k][id] = t; } });
    if (isObj(x.tomb)) for (const k in x.tomb) { const t = num(x.tomb[k]); if (t) o.tomb[k] = t; }
    if (isObj(x.notes)) for (const c in x.notes) {
      const v = x.notes[c];
      if (isObj(v)) { o.notes[c] = String(v.text || ''); o.nts[c] = num(v.ts); }
      else { o.notes[c] = String(v == null ? '' : v); o.nts[c] = 1; }
    }
    if (isObj(x.nts)) for (const c in x.nts) if (c in o.notes) o.nts[c] = num(x.nts[c]) || o.nts[c];
    if (Array.isArray(x.sessions)) { const seen = {}; x.sessions.forEach(s => { if (s && s.id && !seen[s.id]) { seen[s.id] = 1; o.sessions.push(s); } }); }
    if (isObj(x.running)) { o.running = x.running; o.rts = num(x.rts) || num(x.running.start); } else { o.running = null; o.rts = num(x.rts); }
    if (isObj(x.settings)) Object.assign(o.settings, x.settings);
    if (isObj(x.sts)) for (const k in x.sts) o.sts[k] = num(x.sts[k]);
    return o;
  }
  const jstr = v => JSON.stringify(v === undefined ? null : v);
  function merge(a, b) {
    a = migrate(a); b = migrate(b);
    const o = blank(); o.settings = {};
    const tomb = {};
    /* ticks: alive iff newest tick is strictly newer than newest tomb for that key */
    KINDS.forEach(k => {
      const ids = new Set([...Object.keys(a[k]), ...Object.keys(b[k])]);
      ids.forEach(id => {
        const t = Math.max(a[k][id] || 0, b[k][id] || 0), d = Math.max(a.tomb[k + '|' + id] || 0, b.tomb[k + '|' + id] || 0);
        if (t > d) o[k][id] = t; else if (d) tomb[k + '|' + id] = d;
      });
      for (const key of new Set([...Object.keys(a.tomb), ...Object.keys(b.tomb)])) {
        if (key.indexOf(k + '|') !== 0) continue;
        const id = key.slice(k.length + 1);
        if (!ids.has(id)) tomb[key] = Math.max(a.tomb[key] || 0, b.tomb[key] || 0);
      }
    });
    /* sessions: union by id; deleted ids live in tomb as 'sessions|id' */
    const sdel = {}; [a, b].forEach(x => { for (const k in x.tomb) if (k.indexOf('sessions|') === 0) sdel[k] = Math.max(sdel[k] || 0, x.tomb[k]); });
    const sm = {}; [a, b].forEach(x => x.sessions.forEach(s => { if (!sdel['sessions|' + s.id] && !sm[s.id]) sm[s.id] = s; }));
    o.sessions = Object.values(sm).sort((p, q) => (p.start || 0) - (q.start || 0));
    Object.assign(tomb, sdel); o.tomb = tomb;
    /* notes: newest wins; tie -> larger text for determinism */
    for (const c of new Set([...Object.keys(a.notes), ...Object.keys(b.notes)])) {
      const ta = c in a.notes ? a.nts[c] || 0 : -1, tb = c in b.notes ? b.nts[c] || 0 : -1;
      const src = ta > tb ? a : tb > ta ? b : (a.notes[c] || '') >= (b.notes[c] || '') ? a : b;
      o.notes[c] = src.notes[c] || ''; o.nts[c] = src.nts[c] || 0;
    }
    /* settings: per-key newest wins */
    for (const k of new Set([...Object.keys(a.settings), ...Object.keys(b.settings)])) {
      const ta = k in a.settings ? a.sts[k] || 0 : -1, tb = k in b.settings ? b.sts[k] || 0 : -1;
      const src = ta > tb ? a : tb > ta ? b : jstr(a.settings[k]) >= jstr(b.settings[k]) ? a : b;
      o.settings[k] = src.settings[k]; o.sts[k] = src.sts[k] || 0;
    }
    /* running: latest-wins by rts */
    const pick = a.rts > b.rts ? a : b.rts > a.rts ? b : jstr(a.running) >= jstr(b.running) ? a : b;
    o.running = pick.running; o.rts = pick.rts;
    return o;
  }

  let s = blank();
  try { const raw = localStorage.getItem(KEY); if (raw) s = migrate(JSON.parse(raw)); } catch (e) {}
  const subs = new Set();
  let demo = null; /* in-memory sample data, never saved */
  const cur = () => demo || s;
  /* demo data comes from tracker.js in the plain v1 shape: add the sync fields on demand */
  const ens = c => { c.tomb = c.tomb || {}; c.nts = c.nts || {}; c.sts = c.sts || {}; return c; };
  function save() { if (demo) return; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  function emit(what) { subs.forEach(f => { try { f(what, cur()); } catch (e) { console.error(e); } }); }
  const now = () => Date.now();
  const api = {
    get: () => cur(),
    on: fn => { subs.add(fn); return () => subs.delete(fn); },
    /* toggle a tick: kind in done|res|vids|qa|papers|projects */
    toggle(kind, id, on) { const c = ens(cur()), t = c[kind], k = kind + '|' + id; const v = on === undefined ? !t[id] : on;
      if (v) { t[id] = Math.max(now(), (c.tomb[k] || 0) + 1); delete c.tomb[k]; }
      else { c.tomb[k] = Math.max(now(), (t[id] || 0) + 1); delete t[id]; }
      save(); emit(kind); return v; },
    has: (kind, id) => !!cur()[kind][id],
    setNote(code, text) { const c = ens(cur()); c.notes[code] = text; c.nts[code] = Math.max(now(), (c.nts[code] || 0) + 1); save(); emit('notes'); },
    setting(k, v) { if (v === undefined) return cur().settings[k]; const c = ens(cur()); c.settings[k] = v; c.sts[k] = Math.max(now(), (c.sts[k] || 0) + 1); save(); emit('settings'); },
    /* timer: the ONLY way study time is created */
    timerStart(module) { const c = cur(); if (c.running) return c.running; c.running = { start: now(), resumedAt: now(), accum: 0, paused: false, module: module || null }; c.rts = c.running.start; save(); emit('running'); return c.running; },
    timerPause() { const c = cur(), r = c.running; if (!r || r.paused) return; r.accum += (now() - r.resumedAt) / 1000; r.paused = true; c.rts = now(); save(); emit('running'); },
    timerResume() { const c = cur(), r = c.running; if (!r || !r.paused) return; r.resumedAt = now(); r.paused = false; c.rts = now(); save(); emit('running'); },
    timerElapsed() { const r = cur().running; if (!r) return 0; return r.accum + (r.paused ? 0 : (now() - r.resumedAt) / 1000); },
    timerSetModule(m) { const c = cur(), r = c.running; if (r) { r.module = m || null; c.rts = now(); save(); emit('running'); } },
    /* ends the session and logs it; sessions under 60 s are discarded */
    timerEnd() { const c = cur(), r = c.running; if (!r) return null; const sec = Math.round(api.timerElapsed()); c.running = null; c.rts = now(); let rec = null;
      if (sec >= 60) { rec = { id: 's' + now().toString(36) + Math.random().toString(36).slice(2, 5), start: r.start, end: now(), sec, module: r.module }; c.sessions.push(rec); }
      save(); emit('sessions'); return rec; },
    timerDiscard() { const c = cur(); c.running = null; c.rts = now(); save(); emit('running'); },
    deleteSession(id) { const c = ens(cur()); c.sessions = c.sessions.filter(x => x.id !== id); c.tomb['sessions|' + id] = now(); save(); emit('sessions'); },
    setDemo(data) { demo = data; emit('demo'); },
    isDemo: () => !!demo,
    exportJSON: () => JSON.stringify(s),
    /* full real state (never the demo) for upload */
    raw: () => JSON.parse(JSON.stringify(s)),
    /* merge a remote state into the local one, save, and emit 'sync' (only if something changed) */
    merge(remote) { const m = merge(s, remote); if (jstr(m) === jstr(migrate(s))) return false; s = m; save(); emit('sync'); return true; },
    KEY
  };
  addEventListener('storage', e => { if (e.key === KEY && e.newValue) { try { s = migrate(JSON.parse(e.newValue)); emit('sync'); } catch (_) {} } });
  return api;
})();
