import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BASE = process.env.BASE_URL || 'http://localhost:3005/';
const CHROME = process.env.CHROME || 'google-chrome';
const PORT = 9300 + Math.floor(Math.random() * 500);
let chrome, profile;

before(async () => {
  profile = mkdtempSync(join(tmpdir(), 'glass-test-'));
  chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
    '--enable-unsafe-swiftshader', '--no-first-run', '--no-default-browser-check', 'about:blank'], { stdio: 'ignore' });
  for (let i = 0; i < 100; i++) {
    try { await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json(); return; } catch { await new Promise(r => setTimeout(r, 100)); }
  }
  throw new Error('chrome did not start');
});
after(() => { chrome?.kill(); try { rmSync(profile, { recursive: true, force: true }); } catch {} });

async function openPage(width, height, mobile) {
  const t = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0; const pending = new Map();
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } };
  const send = (method, params = {}) => new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
  const evaluate = async expr => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || 'eval failed');
    return r.result.result.value;
  };
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: mobile ? 2 : 1, mobile });
  await send('Page.enable');
  await send('Page.navigate', { url: BASE });
  await evaluate(`new Promise(r => { const t0 = Date.now(); (function w(){ if (window.__glass && document.querySelector('canvas.lg-canvas') || Date.now() - t0 > 15000) r(); else setTimeout(w, 100); })(); })`);
  await evaluate(`new Promise(r => setTimeout(r, 1500))`);
  return { evaluate, close: () => ws.close() };
}

/* Simulates a compositor-scrolled frame that the rAF render loop has not caught up with yet:
   pause the engine, scroll, and check where the already-painted glass canvas ended up relative to the .lg element. */
const PROBE = `(async () => {
  document.documentElement.style.scrollBehavior = 'auto';
  const raf = () => new Promise(r => requestAnimationFrame(() => r()));
  scrollTo(0, 2700); for (let i = 0; i < 6; i++) await raf();
  const cv = document.querySelector('canvas.lg-canvas');
  const el = [...document.querySelectorAll('main .lg')].find(e => { const r = e.getBoundingClientRect(); return r.width > 2 && r.top > 120 && r.top < innerHeight - 160; });
  const nav = document.querySelector('.navbar');
  const navLite = nav.classList.contains('lg-lite');
  __glass.pause();
  const a = el.getBoundingClientRect().top - cv.getBoundingClientRect().top;
  scrollBy(0, 80);
  const c = cv.getBoundingClientRect();
  const b = el.getBoundingClientRect().top - cv.getBoundingClientRect().top;
  const covered = c.top <= 0 && c.bottom >= innerHeight;
  __glass.resume();
  return { drift: b - a, covered, navLite };
})()`;

const CREEP = `(async () => {
  document.documentElement.style.scrollBehavior = 'auto';
  const raf = () => new Promise(r => requestAnimationFrame(() => r()));
  const heights = [];
  for (let k = 0; k < 4; k++) { scrollTo(0, 1e9); for (let i = 0; i < 4; i++) await raf(); heights.push(document.documentElement.scrollHeight); }
  return heights;
})()`;

for (const [name, w, h, mobile] of [['desktop', 1280, 800, false], ['mobile', 390, 844, true]]) {
  test(`${name}: painted glass stays glued to its element when the page scrolls ahead of the render loop`, async () => {
    const p = await openPage(w, h, mobile);
    try {
      const r = await p.evaluate(PROBE);
      assert.ok(Math.abs(r.drift) < 0.5, `glass drifted ${r.drift}px relative to its element`);
      assert.ok(r.covered, 'canvas no longer covers the viewport after an 80px un-rendered scroll');
      assert.ok(r.navLite, 'fixed nav glass must not be painted by the document-space canvas (expect lg-lite)');
    } finally { p.close(); }
  });
  test(`${name}: scrolling to the bottom never grows the document`, async () => {
    const p = await openPage(w, h, mobile);
    try {
      const hs = await p.evaluate(CREEP);
      assert.equal(new Set(hs).size, 1, `scrollHeight crept: ${hs.join(' -> ')}`);
    } finally { p.close(); }
  });
}
