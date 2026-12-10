/* Cross-device sync client. Active only when window.__DEPLOY__ is set and the page is served over http(s).
   Talks to /api/progress (Bearer passphrase). All merging is done by Store.merge (timestamped, tombstoned).
   Self-contained: injects its own nav control, dialog and CSS (prefix 'sy-'). */
(() => {
  if (!window.__DEPLOY__ || !window.Store || !/^https?:$/.test(location.protocol)) return;
  const KEYK = 'ba-sync-key', LASTK = 'ba-sync-last', API = '/api/progress';
  const ls = { get: k => { try { return localStorage.getItem(k); } catch (_) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} }, del: k => { try { localStorage.removeItem(k); } catch (_) {} } };
  let key = ls.get(KEYK) || '';
  let last = +ls.get(LASTK) || 0;
  let status = key ? 'pending' : 'off'; /* off | synced | pending | error */
  let msg = '', busy = false, again = false, authFail = false, fails = 0, dirty = !!key;
  let pushT = 0, retryT = 0;

  /* ---------- network ---------- */
  async function call(method, body) {
    const r = await fetch(API, { method, cache: 'no-store', headers: Object.assign({ Authorization: 'Bearer ' + key }, body ? { 'Content-Type': 'application/json' } : {}), body: body ? JSON.stringify(body) : undefined });
    let j = null; try { j = await r.json(); } catch (_) {}
    if (r.status === 401) { const e = new Error('Wrong passphrase'); e.auth = true; throw e; }
    if (!r.ok) throw new Error((j && j.error) || ('Server error ' + r.status));
    return j && j.state;
  }
  const canSend = () => key && !authFail && !Store.isDemo() && navigator.onLine !== false;

  /* one full cycle: pull + merge, then push if local has anything the server may lack */
  async function cycle(forcePush) {
    if (!key) return;
    if (busy) { again = again || !!forcePush; return; }
    if (Store.isDemo()) return;
    if (!canSend()) { if (!authFail) set('pending'); return; }
    busy = true; clearTimeout(pushT); clearTimeout(retryT); render();
    try {
      const remote = await call('GET');
      if (remote) Store.merge(remote);
      if (dirty || forcePush || !remote) {
        const wasDirty = dirty; dirty = false;
        try { const merged = await call('PUT', { state: Store.raw() }); if (merged) Store.merge(merged); }
        catch (e) { dirty = wasDirty || true; throw e; }
      }
      fails = 0; last = Date.now(); ls.set(LASTK, last); msg = ''; set(dirty ? 'pending' : 'synced');
    } catch (e) {
      if (e.auth) { authFail = true; msg = 'Wrong passphrase'; set('error'); }
      else { fails++; msg = navigator.onLine === false ? 'Offline. Will retry when back online.' : (e.message === 'Failed to fetch' ? 'Cannot reach the server. Retrying.' : e.message); set(navigator.onLine === false ? 'pending' : 'error'); scheduleRetry(); }
    } finally {
      busy = false; render();
      if (again) { again = false; schedulePush(300); }
    }
  }
  function scheduleRetry() { clearTimeout(retryT); const d = Math.min(300000, 2000 * Math.pow(2, Math.max(0, fails - 1))); retryT = setTimeout(() => cycle(), d); }
  function schedulePush(ms) { if (!key || authFail) return; clearTimeout(pushT); pushT = setTimeout(() => cycle(), ms == null ? 2000 : ms); }
  function set(s) { status = s; render(); }

  Store.on(what => {
    if (what === 'sync' || what === 'demo' || !key) return;
    if (Store.isDemo()) return;
    dirty = true; if (status === 'synced') set('pending'); schedulePush();
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') cycle(); });
  addEventListener('online', () => { fails = 0; cycle(); });
  addEventListener('offline', () => { if (key) set('pending'); });
  setInterval(() => { if (document.visibilityState === 'visible') cycle(); }, 60000);

  /* ---------- UI ---------- */
  const CSS = `
.sy-btn{position:relative;flex:none;display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;margin-left:4px;border:0;border-radius:999px;background:transparent;color:var(--ink2,#9C8A70);cursor:pointer;transition:color .2s,background .2s;-webkit-appearance:none;appearance:none}
.sy-btn:hover{color:var(--ink,#EFE4D2);background:var(--cobaltT,rgba(91,70,50,.16))}
.sy-btn:focus-visible,.sy-ov button:focus-visible,.sy-ov input:focus-visible{outline:2px solid var(--lime,#C8792C);outline-offset:2px}
.sy-btn svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.sy-btn.sy-spin svg{animation:sy-rot 1s linear infinite}
.sy-dot{position:absolute;right:9px;top:9px;width:9px;height:9px;border-radius:50%;background:#8F7D63;box-shadow:0 0 0 2px var(--void,#241709)}
.sy-s-synced .sy-dot,.sy-dot.sy-s-synced{background:#C8792C}
.sy-s-pending .sy-dot,.sy-dot.sy-s-pending{background:#F4D9A0}
/* Red is a deliberate exception to the warm palette: an error state must stay distinguishable from the amber "done" accent. */
.sy-s-error .sy-dot,.sy-dot.sy-s-error{background:#C0462A}
.sy-s-off .sy-dot,.sy-dot.sy-s-off{background:#6F6049}
@keyframes sy-rot{to{transform:rotate(360deg)}}
.sy-ov{position:fixed;inset:0;z-index:9000;display:flex;align-items:center;justify-content:center;padding:max(16px,env(safe-area-inset-top)) 16px max(16px,env(safe-area-inset-bottom));background:#241709;color:var(--ink,#EFE4D2);font-family:var(--body,'IBM Plex Sans',system-ui,sans-serif)}
.sy-ov[hidden]{display:none}
.sy-panel{position:relative;z-index:1;width:min(440px,100%);max-height:100%;overflow:auto;padding:26px 24px 22px;border-radius:22px;background:transparent;box-shadow:inset 0 0 0 1px rgba(91,70,50,.32)}
.sy-ov.lg-fallback .sy-panel{background:rgba(28,22,17,.72);-webkit-backdrop-filter:blur(22px) saturate(1.3);backdrop-filter:blur(22px) saturate(1.3)}
.sy-h{margin:0 0 6px;font:900 24px/1.1 var(--disp,'Archivo',system-ui,sans-serif);font-stretch:118%;letter-spacing:-.01em}
.sy-p{margin:0 0 16px;font-size:14.5px;line-height:1.5;color:var(--ink2,#9C8A70)}
.sy-lab{display:block;margin:0 0 6px;font-size:13px;font-weight:600;color:var(--ink2,#9C8A70)}
.sy-in{width:100%;box-sizing:border-box;min-height:44px;padding:0 14px;border-radius:12px;border:0;background:rgba(28,22,17,.45);color:var(--ink,#EFE4D2);font:500 16px var(--body,system-ui,sans-serif);box-shadow:inset 0 0 0 1px rgba(91,70,50,.32)}
.sy-in::placeholder{color:#6F6049}
.sy-row{display:flex;flex-wrap:wrap;gap:10px;margin:14px 0 0}
.sy-b{flex:1 1 auto;min-height:44px;padding:0 18px;border-radius:999px;border:0;background:transparent;color:var(--ink,#EFE4D2);font:600 14.5px/1 var(--body,system-ui,sans-serif);cursor:pointer;box-shadow:inset 0 0 0 1px rgba(91,70,50,.45);transition:box-shadow .2s,transform .15s,opacity .2s}
.sy-b:hover:not(:disabled){box-shadow:inset 0 0 0 1px #A8794A}
.sy-b:active:not(:disabled){transform:scale(.97)}
.sy-b:disabled{opacity:.38;cursor:default}
.sy-b.sy-pri{background:var(--lime,#C8792C);color:#241709;box-shadow:none}
.sy-st{display:flex;align-items:center;gap:10px;margin:16px 0 0;font-size:14px;color:var(--ink,#EFE4D2)}
.sy-st i{flex:none;width:10px;height:10px;border-radius:50%;background:#8F7D63}
.sy-st.sy-s-synced i{background:#C8792C}.sy-st.sy-s-pending i{background:#F4D9A0}.sy-st.sy-s-error i{background:#C0462A}
.sy-err{margin:6px 0 0;font-size:13.5px;color:#E08E72;min-height:1px}
.sy-meta{margin:6px 0 0;font:400 12.5px var(--mono,ui-monospace,monospace);color:var(--mute,#8F7D63)}
.sy-note{margin:18px 0 0;padding-top:14px;border-top:1px solid rgba(91,70,50,.18);font-size:13px;line-height:1.5;color:var(--mute,#8F7D63)}
.sy-x{position:absolute;right:10px;top:10px;width:44px;height:44px;border:0;border-radius:50%;background:transparent;color:var(--ink2,#9C8A70);font-size:22px;line-height:1;cursor:pointer}
@media (prefers-reduced-motion:reduce){.sy-btn.sy-spin svg{animation:none}.sy-b{transition:none}}
`;
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);

  const links = document.querySelector('.links');
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'sy-btn'; btn.setAttribute('aria-haspopup', 'dialog');
  btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 0 1-13.7 5.6L4 15.5"/><path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.5"/><path d="M4 20v-4.5h4.5M20 4v4.5h-4.5"/></svg><span class="sy-dot" aria-hidden="true"></span>';
  (links || document.body).appendChild(btn);

  let ov = null, glass = null, prevFocus = null, els = {};
  const LABEL = { off: 'Not syncing', synced: 'Synced', pending: 'Changes waiting to sync', error: 'Sync problem' };
  const ago = t => { if (!t) return 'Never'; const s = Math.round((Date.now() - t) / 1000); if (s < 10) return 'Just now'; if (s < 60) return s + ' s ago'; if (s < 3600) return Math.round(s / 60) + ' min ago'; return new Date(t).toLocaleString(); };

  function render() {
    btn.className = 'sy-btn' + (busy ? ' sy-spin' : '');
    btn.querySelector('.sy-dot').className = 'sy-dot sy-s-' + status;
    btn.setAttribute('aria-label', 'Sync: ' + LABEL[status] + (msg ? '. ' + msg : ''));
    btn.title = 'Sync: ' + LABEL[status];
    if (!ov) return;
    els.st.className = 'sy-st sy-s-' + status;
    els.stt.textContent = busy ? 'Syncing…' : LABEL[status];
    els.err.textContent = msg;
    els.last.textContent = 'Last synced: ' + ago(last);
    const on = !!key;
    els.conn.textContent = on ? 'Update passphrase' : 'Connect';
    els.disc.hidden = !on; els.now.hidden = !on;
    els.now.disabled = busy || Store.isDemo();
  }

  function openDlg() {
    if (ov) return;
    prevFocus = document.activeElement;
    ov = document.createElement('div'); ov.className = 'sy-ov';
    ov.innerHTML = `<div class="sy-panel lg" role="dialog" aria-modal="true" aria-labelledby="sy-h">
      <button type="button" class="sy-x" data-x aria-label="Close">&times;</button>
      <h2 class="sy-h" id="sy-h">Sync progress</h2>
      <p class="sy-p">Enter the same passphrase on every device to keep your progress, notes and study time in step.</p>
      <label class="sy-lab" for="sy-key">Passphrase</label>
      <input class="sy-in" id="sy-key" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Your SYNC_KEY">
      <div class="sy-row"><button type="button" class="sy-b sy-pri" data-conn>Connect</button><button type="button" class="sy-b" data-now>Sync now</button><button type="button" class="sy-b" data-disc>Disconnect</button></div>
      <div class="sy-st" data-st><i></i><span data-stt></span></div>
      <p class="sy-err" role="alert" data-err></p>
      <p class="sy-meta" data-last></p>
      <p class="sy-note">Progress is also saved on this device, so the site works offline. Changes sync when you are back online.</p>
    </div>`;
    document.body.appendChild(ov);
    const q = s => ov.querySelector(s);
    els = { st: q('[data-st]'), stt: q('[data-stt]'), err: q('[data-err]'), last: q('[data-last]'), conn: q('[data-conn]'), disc: q('[data-disc]'), now: q('[data-now]'), key: q('#sy-key') };
    els.key.value = key;
    try { if (window.LiquidGlass) glass = LiquidGlass.mount(ov, { selector: '.lg', background: { type: 'tint', color: '#241709' }, zIndex: 0 }); } catch (_) { glass = null; }
    if (!glass) ov.classList.add('lg-fallback');
    ov.addEventListener('click', e => {
      const t = e.target;
      if (t === ov || t.closest('[data-x]')) return closeDlg();
      if (t.closest('[data-conn]')) return connect();
      if (t.closest('[data-now]')) { dirty = true; authFail = false; fails = 0; return cycle(true); }
      if (t.closest('[data-disc]')) return disconnect();
    });
    els.key.addEventListener('keydown', e => { if (e.key === 'Enter') connect(); });
    ov.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.stopPropagation(); return closeDlg(); }
      if (e.key !== 'Tab') return;
      const f = [...ov.querySelectorAll('button:not([hidden]):not(:disabled),input')]; if (!f.length) return;
      const a = f[0], z = f[f.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    });
    render(); els.key.focus();
    setInterval_ = setInterval(render, 15000);
  }
  let setInterval_ = 0;
  function closeDlg() {
    if (!ov) return;
    clearInterval(setInterval_);
    if (glass) { try { glass.destroy(); } catch (_) {} glass = null; }
    ov.remove(); ov = null; els = {};
    if (prevFocus && prevFocus.focus) prevFocus.focus();
  }
  function connect() {
    const v = els.key.value.trim();
    if (!v) { msg = 'Enter a passphrase'; set('error'); els.key.focus(); return; }
    key = v; ls.set(KEYK, key); authFail = false; fails = 0; msg = ''; dirty = true; set('pending');
    cycle(true);
  }
  function disconnect() {
    key = ''; ls.del(KEYK); ls.del(LASTK); last = 0; authFail = false; fails = 0; dirty = false; msg = '';
    clearTimeout(pushT); clearTimeout(retryT);
    if (els.key) els.key.value = '';
    set('off');
  }
  btn.addEventListener('click', openDlg);

  window.Sync = { now: () => cycle(true), status: () => status, open: openDlg, close: closeDlg };
  render();
  if (key) cycle(true);
})();
