/* Vercel serverless function: GET/PUT /api/progress. No dependencies (Node >= 18, global fetch).
   Storage: Upstash Redis REST. Auth: Authorization: Bearer <SYNC_KEY>. */
const crypto = require('crypto');
const REDIS_KEY = 'ba-progress';
const MAX_BYTES = 2 * 1024 * 1024;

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

function send(res, code, obj) { res.statusCode = code; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(obj)); }

function authorized(req) {
  const want = process.env.SYNC_KEY || '';
  const m = /^Bearer (.+)$/.exec(req.headers.authorization || '');
  if (!want || !m) return false;
  /* hash both so lengths match, then constant-time compare */
  const h = x => crypto.createHash('sha256').update(String(x)).digest();
  return crypto.timingSafeEqual(h(m[1]), h(want));
}

async function redis(cmd) {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) { const e = new Error('storage not configured'); e.status = 503; throw e; }
  const r = await fetch(url, { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) { const e = new Error('storage error: ' + (j.error || r.status)); e.status = 502; throw e; }
  return j.result;
}

async function readBody(req) {
  const chunks = []; let n = 0;
  for await (const c of req) { n += c.length; if (n > MAX_BYTES) { const e = new Error('body too large (max 2 MB)'); e.status = 413; throw e; } chunks.push(c); }
  const txt = Buffer.concat(chunks).toString('utf8');
  try { return JSON.parse(txt || '{}'); } catch (_) { const e = new Error('invalid JSON'); e.status = 400; throw e; }
}

module.exports = async (req, res) => {
  try {
    if (!process.env.SYNC_KEY) return send(res, 503, { error: 'SYNC_KEY not configured' });
    if (!authorized(req)) return send(res, 401, { error: 'unauthorized' });
    if (req.method === 'GET') {
      const raw = await redis(['GET', REDIS_KEY]);
      return send(res, 200, { state: raw ? migrate(JSON.parse(raw)) : null });
    }
    if (req.method === 'PUT') {
      const len = +req.headers['content-length'] || 0;
      if (len > MAX_BYTES) return send(res, 413, { error: 'body too large (max 2 MB)' });
      const body = await readBody(req);
      if (!isObj(body.state)) return send(res, 400, { error: 'body must be {"state": {...}}' });
      const prev = await redis(['GET', REDIS_KEY]);
      const merged = merge(prev ? JSON.parse(prev) : null, body.state);
      const out = JSON.stringify(merged);
      if (out.length > MAX_BYTES) return send(res, 413, { error: 'state too large' });
      await redis(['SET', REDIS_KEY, out]);
      return send(res, 200, { state: merged });
    }
    res.setHeader('Allow', 'GET, PUT');
    return send(res, 405, { error: 'method not allowed' });
  } catch (e) {
    return send(res, e.status || 500, { error: e.message || 'server error' });
  }
};
