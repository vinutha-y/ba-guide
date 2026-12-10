/* Study timer overlay. window.Timer = { open(moduleCode?), close() }.
   Only measures real time via Store.timer*; there is deliberately no manual entry. */
(() => {
  const MODS = [['M01', 'What a Business Analyst actually does'], ['M02', 'The BACCM six core concepts'], ['M03', 'The Business Analysis Standard — Domains 1 to 3'], ['M04', 'SDLC, Waterfall and Agile'], ['M05', 'Elicitation techniques'], ['M06', 'Requirement types and the Need domain'], ['M07', 'Prioritisation — MoSCoW, Kano, SMART'], ['M08', 'Requirements validation and change'], ['M09', 'BRD, FRD and SRS'], ['M10', 'User stories and acceptance criteria'], ['M11', 'Use cases and the traceability matrix'], ['M12', 'Solution and Value domains'], ['M13', 'As-Is and To-Be mapping'], ['M14', 'Swimlanes, flows and BPMN basics'], ['M15', 'Stakeholder and Context domains'], ['M16', 'Excel for business analysts'], ['M17', 'SQL that answers business questions'], ['M18', 'Power BI, Power Query and basic DAX'], ['M19', 'Dashboards and data storytelling'], ['M20', 'Agile in practice — Scrum, Jira, Confluence'], ['M21', 'Testing and UAT for BAs'], ['M22', 'The 20 examinable BABOK techniques'], ['M23', 'The 29 underlying competencies'], ['M24', 'The end-to-end portfolio project'], ['M25', 'Interviews, resume and applications']];
  const SWATCHES = [['Midnight', '#030407'], ['Cobalt', '#1558C9'], ['Acid lime', '#D4FF24'], ['White', '#f4f4f0'], ['Warm sand', '#e8d9c0'], ['Forest', '#12372a'], ['Coral', '#ff6b57'], ['Plum', '#3b1d4a']];
  const COBALT = '#1558C9', LIME = '#D4FF24', DARK = '#0b0d12', LIGHT = '#f2f4f8';
  const GOALS = [25, 50, 90];

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = n => String(n).padStart(2, '0');
  const reduced = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* colour helpers */
  function rgb(hex) { let h = String(hex || '').replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); if (!/^[0-9a-f]{6}$/i.test(h)) h = '030407'; return [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16)); }
  function lum(hex) { const [r, g, b] = rgb(hex).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * r + .7152 * g + .0722 * b; }
  function contrast(a, b) { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); }
  const rgba = (hex, a) => { const c = rgb(hex); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; };
  function palette(bg) {
    const fg = contrast(bg, DARK) >= contrast(bg, LIGHT) ? DARK : LIGHT;
    const light = fg === DARK;
    const pick = light ? COBALT : LIME;
    const fill = contrast(bg, pick) >= 3 ? pick : fg;
    return { fg, fill, light, veryDark: lum(bg) < .05 };
  }

  let ov = null, glass = null, runner = null, raf = 0, unsub = null, prevFocus = null, fsEntered = false, toastT = 0, confT = 0, selMod = '', cards = [], lastSec = -1, lastKey = '', els = {};

  /* ---- flip card ---- */
  function mkCard(label) {
    const u = document.createElement('div'); u.className = 'tm-unit';
    u.innerHTML = '<div class="tm-card" role="img"><div class="tm-half tm-top tm-st"><span class="tm-d"></span></div><div class="tm-half tm-bot tm-sb"><span class="tm-d"></span></div><div class="tm-half tm-top tm-flt"><span class="tm-d"></span></div><div class="tm-half tm-bot tm-flb"><span class="tm-d"></span></div><i class="tm-split"></i><i class="tm-notch l"></i><i class="tm-notch r"></i></div><span class="tm-lab">' + label + '</span>';
    const card = u.firstChild;
    const d = sel => card.querySelector(sel + ' .tm-d');
    const st = d('.tm-st'), sb = d('.tm-sb'), ft = d('.tm-flt'), fb = d('.tm-flb');
    let cur = null, t = 0;
    const all = v => { st.textContent = sb.textContent = ft.textContent = fb.textContent = v; };
    const finish = () => { clearTimeout(t); t = 0; card.classList.remove('flipping'); sb.textContent = cur; };
    return {
      el: u,
      set(v) {
        if (v === cur) return;
        const old = cur;
        if (card.classList.contains('flipping')) finish();
        cur = v; card.setAttribute('aria-label', label + ' ' + v);
        if (old === null || reduced()) { all(v); return; }
        st.textContent = v; ft.textContent = old; fb.textContent = v; sb.textContent = old;
        card.classList.remove('flipping'); void card.offsetWidth; card.classList.add('flipping');
        t = setTimeout(finish, 620);
      }
    };
  }

  /* ---- data helpers ---- */
  const S = () => window.Store.get();
  function todaySec() {
    const d0 = new Date(); d0.setHours(0, 0, 0, 0);
    const t0 = d0.getTime();
    let s = 0; (S().sessions || []).forEach(x => { if (x.end >= t0) s += x.sec || 0; });
    return s + (S().running ? Store.timerElapsed() : 0);
  }
  function fmtDur(sec) { const m = Math.floor(sec / 60); return m >= 60 ? Math.floor(m / 60) + 'h ' + pad(m % 60) + 'm' : m + ' min'; }

  /* ---- build ---- */
  function build() {
    const o = document.createElement('div');
    o.className = 'tm-overlay'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', 'Study timer');
    const R = 11, C = 2 * Math.PI * R;
    o.innerHTML = `<div class="tm-ui">
      <div class="tm-top-bar">
        <div class="tm-today"><svg class="tm-ring" viewBox="0 0 28 28" aria-hidden="true"><circle class="bg" cx="14" cy="14" r="${R}"/><circle class="fg" cx="14" cy="14" r="${R}" stroke-dasharray="${C.toFixed(2)}" stroke-dashoffset="${C.toFixed(2)}"/></svg><span>Today <b class="tm-tod">0 min</b> <span class="tm-dg"></span></span><span class="tm-status"><i></i><span class="tm-st-t">Ready</span></span></div>
        <button class="lg tm-close" type="button" aria-label="Close timer" title="Close (Esc)"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 2l12 12M14 2L2 14"/></svg></button>
      </div>
      <div class="tm-main"><div class="tm-stage">
        <div class="tm-clock" role="timer" aria-live="off"></div>
        <div class="tm-prog">
          <div class="tm-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-label="Progress toward session goal"><div class="tm-fill"></div></div>
          <div class="tm-prog-row"><span class="tm-plabel" aria-live="off">0 of 50 min</span>
            <div class="lg tm-seg" role="group" aria-label="Session goal">${GOALS.map(g => `<button type="button" data-goal="${g}" aria-pressed="false">${g} min</button>`).join('')}</div></div>
        </div>
      </div></div>
      <div class="tm-controls">
        <button class="lg tm-primary" type="button" data-act="toggle">Start</button>
        <button class="lg" type="button" data-act="end" title="End session (E)">End session</button>
        <button class="lg" type="button" data-act="discard">Discard</button>
        <span class="tm-confirm" hidden><span class="q">Discard this session?</span><button class="lg" type="button" data-act="discard-yes">Discard</button><button class="lg" type="button" data-act="discard-no">Keep</button></span>
        <label class="lg tm-sel"><span class="sr" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">Module</span><select aria-label="Module being studied"><option value="">No module</option>${MODS.map(([c, t]) => `<option value="${c}">${c} ${esc(t)}</option>`).join('')}</select></label>
        <div class="lg tm-swatches" role="group" aria-label="Background colour">${SWATCHES.map(([n, h]) => `<button class="tm-sw" type="button" style="--c:${h}" data-bg="${h}" aria-label="${n}" title="${n}" aria-pressed="false"><span></span></button>`).join('')}<label class="tm-custom" title="Custom colour"><input type="color" aria-label="Custom background colour" value="#030407"></label></div>
      </div>
      <div class="tm-toast" role="status" aria-live="polite"></div>
    </div>`;
    const clock = o.querySelector('.tm-clock');
    cards = [mkCard('hours'), mkCard('minutes'), mkCard('seconds')];
    cards.forEach(c => clock.appendChild(c.el));
    els = {
      tod: o.querySelector('.tm-tod'), dg: o.querySelector('.tm-dg'), ring: o.querySelector('.tm-ring .fg'), C,
      status: o.querySelector('.tm-status'), stT: o.querySelector('.tm-st-t'),
      fill: o.querySelector('.tm-fill'), bar: o.querySelector('.tm-bar'), plabel: o.querySelector('.tm-plabel'),
      toggle: o.querySelector('[data-act=toggle]'), end: o.querySelector('[data-act=end]'), discard: o.querySelector('[data-act=discard]'),
      confirm: o.querySelector('.tm-confirm'), sel: o.querySelector('select'), toast: o.querySelector('.tm-toast'), color: o.querySelector('input[type=color]'), custom: o.querySelector('.tm-custom')
    };
    return o;
  }

  /* ---- state -> view ---- */
  function applyBg() {
    if (!ov) return;
    let bg = Store.setting('timerBg') || '#030407'; if (!/^#[0-9a-f]{6}$/i.test(bg)) bg = '#030407';
    const p = palette(bg);
    const st = ov.style;
    st.setProperty('--bg', bg); st.setProperty('--fg', p.fg); st.setProperty('--fill', p.fill);
    st.setProperty('--fg-a', rgba(p.fg, .16)); st.setProperty('--fg-b', rgba(p.fg, p.light ? .66 : .62)); st.setProperty('--fg-c', rgba(p.fg, .1));
    ov.classList.toggle('tm-dark', p.veryDark);
    let preset = false;
    ov.querySelectorAll('[data-bg]').forEach(b => { const on = b.dataset.bg.toLowerCase() === bg.toLowerCase(); if (on) preset = true; b.setAttribute('aria-pressed', on); });
    els.custom.classList.toggle('on', !preset);
    if (document.activeElement !== els.color) els.color.value = bg.toLowerCase();
    if (runner) try { runner.color(p.fg); } catch (e) {}
    if (glass) try { glass.setBackground({ type: 'tint', color: bg }); } catch (e) {}
    if (applyBg.last !== bg) { applyBg.last = bg; }
  }

  function renderState() {
    if (!ov) return;
    const r = S().running;
    els.toggle.textContent = !r ? 'Start' : r.paused ? 'Resume' : 'Pause';
    els.end.disabled = !r; els.discard.disabled = !r;
    if (!r) hideConfirm();
    els.status.classList.toggle('run', !!r && !r.paused);
    els.stT.textContent = !r ? 'Ready' : r.paused ? 'Paused' : 'Studying';
    if (r) selMod = r.module || '';
    els.sel.value = selMod;
    const goal = +Store.setting('sessionGoalMin') || 50;
    ov.querySelectorAll('[data-goal]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.goal === goal));
    lastKey = ''; paint(true);
  }

  /* paint the numbers: called every frame, cheap when nothing changed */
  function paint(force) {
    const el = Store.timerElapsed(), sec = Math.floor(el);
    cards[0].set(pad(Math.min(99, Math.floor(sec / 3600)))); cards[1].set(pad(Math.floor(sec / 60) % 60)); cards[2].set(pad(sec % 60));
    if (sec === lastSec && !force) return;
    lastSec = sec;
    const goal = +Store.setting('sessionGoalMin') || 50, running = !!S().running && !S().running.paused;
    const prog = Math.max(0, Math.min(1, el / 60 / goal));
    els.fill.style.width = (prog * 100) + '%';
    els.fill.style.transitionDuration = force ? '0s' : '';
    els.bar.setAttribute('aria-valuenow', Math.round(prog * 100));
    els.plabel.textContent = Math.floor(el / 60) + ' of ' + goal + ' min';
    if (runner) try { runner.set(prog, running); } catch (e) {}
    const t = todaySec(), dgm = +Store.setting('dailyGoalMin') || 60;
    els.tod.textContent = fmtDur(t);
    els.dg.textContent = '· goal ' + dgm + ' min';
    els.ring.style.strokeDashoffset = (els.C * (1 - Math.min(1, t / 60 / dgm))).toFixed(2);
  }
  const loop = () => { raf = requestAnimationFrame(loop); paint(false); };

  function toast(msg) {
    els.toast.textContent = msg; els.toast.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => els.toast && els.toast.classList.remove('show'), 4200);
  }
  function hideConfirm() { clearTimeout(confT); if (!els.confirm) return; els.confirm.hidden = true; els.discard.hidden = false; }

  /* ---- actions ---- */
  function toggle() { const r = S().running; if (!r) Store.timerStart(selMod || null); else if (r.paused) Store.timerResume(); else Store.timerPause(); }
  function endSession() {
    if (!S().running) return;
    const m = S().running.module;
    const rec = Store.timerEnd();
    toast(rec ? 'Logged ' + Math.max(1, Math.round(rec.sec / 60)) + ' min' + (m ? ' to ' + m : '') : 'Under 1 minute, not logged');
  }
  function askDiscard() {
    if (!S().running) return;
    els.discard.hidden = true; els.confirm.hidden = false;
    els.confirm.querySelector('[data-act=discard-no]').focus();
    confT = setTimeout(hideConfirm, 6000);
  }
  function doDiscard() { hideConfirm(); Store.timerDiscard(); toast('Session discarded'); els.toggle.focus(); }

  function onClick(e) {
    const b = e.target.closest('button'); if (!b || !ov.contains(b)) return;
    if (b.classList.contains('tm-close')) return close();
    if (b.dataset.goal) return Store.setting('sessionGoalMin', +b.dataset.goal);
    if (b.dataset.bg) return Store.setting('timerBg', b.dataset.bg);
    switch (b.dataset.act) {
      case 'toggle': toggle(); break;
      case 'end': endSession(); break;
      case 'discard': askDiscard(); break;
      case 'discard-yes': doDiscard(); break;
      case 'discard-no': hideConfirm(); els.discard.focus(); break;
    }
  }
  function onKey(e) {
    if (!ov) return;
    if (e.key === 'Escape') { e.preventDefault(); if (!els.confirm.hidden) { hideConfirm(); els.discard.focus(); return; } return close(); }
    if (e.key === 'Tab') { /* keep focus inside the overlay */
      const f = [...ov.querySelectorAll('button:not(:disabled):not([hidden]), select, input')].filter(x => x.offsetParent !== null);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (!ov.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    const tag = (e.target.tagName || '').toLowerCase();
    if (e.key === ' ' || e.code === 'Space') { if (tag === 'button' || tag === 'select' || tag === 'input') return; e.preventDefault(); toggle(); }
    else if ((e.key === 'e' || e.key === 'E') && tag !== 'select' && tag !== 'input') { e.preventDefault(); endSession(); }
  }
  function onFsChange() { if (fsEntered && !document.fullscreenElement && ov) { fsEntered = false; close(); } }

  /* ---- open / close ---- */
  function open(code, opts) {
    if (!window.Store) return;
    if (ov) { if (code && !S().running) { selMod = code; renderState(); } return; }
    opts = opts || {};
    prevFocus = document.activeElement;
    ov = build();
    selMod = code || ''; lastSec = -1;
    document.body.appendChild(ov);
    if (!opts.noFullscreen) {
      try { const p = ov.requestFullscreen && ov.requestFullscreen(); if (p && p.then) p.then(() => { fsEntered = true; }, () => {}); } catch (e) {}
    }
    /* Runner on the bar, glass on the overlay: both optional */
    try { if (window.Runner) runner = Runner.mount(els.bar); } catch (e) { runner = null; }
    try { if (window.LiquidGlass) glass = LiquidGlass.mount(ov, { selector: '.lg', background: { type: 'tint', color: Store.setting('timerBg') || '#030407' }, zIndex: 0 }); } catch (e) { glass = null; }
    applyBg();
    renderState();
    ov.addEventListener('click', onClick);
    els.sel.addEventListener('change', () => { selMod = els.sel.value; if (S().running) Store.timerSetModule(selMod || null); });
    els.color.addEventListener('input', () => Store.setting('timerBg', els.color.value));
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('fullscreenchange', onFsChange);
    unsub = Store.on(w => { if (w === 'settings') { applyBg(); renderState(); } else renderState(); });
    raf = requestAnimationFrame(loop);
    els.toggle.focus({ preventScroll: true });
  }
  function close() {
    if (!ov) return;
    cancelAnimationFrame(raf); clearTimeout(toastT); clearTimeout(confT);
    document.removeEventListener('keydown', onKey, true);
    document.removeEventListener('fullscreenchange', onFsChange);
    if (unsub) unsub(); unsub = null;
    if (runner) { try { runner.destroy(); } catch (e) {} runner = null; }
    if (glass) { try { glass.destroy(); } catch (e) {} glass = null; }
    const o = ov; ov = null; fsEntered = false;
    try { if (document.fullscreenElement) { const p = document.exitFullscreen(); if (p && p.catch) p.catch(() => {}); } } catch (e) {}
    o.remove();
    try { if (prevFocus && prevFocus.focus) prevFocus.focus({ preventScroll: true }); } catch (e) {}
  }

  window.Timer = { open, close };

  /* a session already running at page load: show it again (no fullscreen: needs a click) */
  function resume() { try { if (window.Store && S().running && !ov) open(null, { noFullscreen: true }); } catch (e) {} }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', resume); else setTimeout(resume, 0);
})();
