/* ---- one global liquid-glass instance for the whole page ---- */
(function () {
  const vp = document.querySelector('meta[name=viewport]');
  if (vp && !/viewport-fit/.test(vp.content)) vp.content += ',viewport-fit=cover';
  if (!window.LiquidGlass) { document.body.classList.add('lg-fallback'); return; }
  let g = null;
  try {
    g = LiquidGlass.mount(document.body, {
      selector: '.lg', background: { type: 'aurora' }, exclude: '.tm-overlay',
      /* the three.js hero is opaque and sits above the glass canvas: glass over it falls back to lg-lite */
      occluders: () => { const e = document.getElementById('gpu'); if (!e) return []; const r = e.getBoundingClientRect(); return r.height > 0 ? [{ left: r.left, right: r.right, top: r.top, bottom: r.top + r.height * 0.66 }] : []; }
    });
  } catch (e) { document.body.classList.add('lg-fallback'); }
  window.__glass = g;
  /* the timer overlay owns its own glass: pause ours while it is open */
  if (g && g.pause) {
    let paused = false;
    new MutationObserver(() => {
      const o = document.querySelector('.tm-overlay:not(.tm-hide)');
      if (o && !paused) { paused = true; g.pause(); } else if (!o && paused) { paused = false; g.resume(); }
    }).observe(document.body, { childList: true, subtree: false });
  }
})();

{
const D = window.DATA || { mods: {}, extra: {} };
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const blank = v => v === undefined || v === null ? '' : v; /* guard against a missing field rendering the literal word "undefined" */
const safeUrl = u => /^https?:\/\//i.test(u || '') ? esc(u) : '#';
const icon = t => `<svg aria-hidden="true"><use href="#i-${esc(t)}"/></svg>`;
const ICON = { video: 'video', playlist: 'playlist', course: 'course', blog: 'blog', docs: 'docs', repo: 'repo', paper: 'paper', book: 'book', tool: 'tool', interactive: 'interactive' };
const TYPE_LABEL = { video: 'Video', playlist: 'Playlist', course: 'Course', blog: 'Article', docs: 'Docs', repo: 'Code', paper: 'Paper', book: 'Book', tool: 'Tool', interactive: 'Interactive' };
const YT = D.yt || { videos: [], insights: [], interview_qa: [], career: [] };
const VBY = Object.fromEntries((YT.videos || []).map(v => [v.id, v]));
const secs2 = t => { if (!t) return 0; return String(t).split(':').map(Number).reduce((a, b) => a * 60 + (b || 0), 0); };
const ytu = (id, t) => 'https://www.youtube.com/watch?v=' + encodeURIComponent(id) + (secs2(t) ? '&t=' + secs2(t) + 's' : '');
const LEVEL = { start: 'Start here', core: 'Core', deep: 'Go deeper' };

/* phases and module titles — the Business Analysis roadmap: 7 phases, 25 modules (M01-M25) */
const PHASES = [
  { n: 1, title: 'Foundations', when: 'Weeks 1 to 2', goal: 'Know what a BA does and the vocabulary everything else is built on.', mods: [['M01', 'What a Business Analyst actually does'], ['M02', 'The BACCM six core concepts'], ['M03', 'The Business Analysis Standard — Domains 1 to 3'], ['M04', 'SDLC, Waterfall and Agile']] },
  { n: 2, title: 'Requirements', when: 'Weeks 3 to 4', goal: 'Learn to pull the real need out of a stated want, then prioritise and protect it.', mods: [['M05', 'Elicitation techniques'], ['M06', 'Requirement types and the Need domain'], ['M07', 'Prioritisation — MoSCoW, Kano, SMART'], ['M08', 'Requirements validation and change']] },
  { n: 3, title: 'Documentation', when: 'Weeks 4 to 5', goal: 'Turn elicited requirements into documents a developer and an auditor can both trust.', mods: [['M09', 'BRD, FRD and SRS'], ['M10', 'User stories and acceptance criteria'], ['M11', 'Use cases and the traceability matrix'], ['M12', 'Solution and Value domains']] },
  { n: 4, title: 'Process modelling', when: 'Week 5', goal: 'Draw the process as it is, find what is broken, then redraw it.', mods: [['M13', 'As-Is and To-Be mapping'], ['M14', 'Swimlanes, flows and BPMN basics'], ['M15', 'Stakeholder and Context domains']] },
  { n: 5, title: 'The data tools', when: 'Weeks 3 to 9, alongside the rest', goal: 'Get fluent in the tools every BA job posting actually asks for.', mods: [['M16', 'Excel for business analysts'], ['M17', 'SQL that answers business questions'], ['M18', 'Power BI, Power Query and basic DAX'], ['M19', 'Dashboards and data storytelling']] },
  { n: 6, title: 'Delivery', when: 'Weeks 6 to 8', goal: 'Work inside an Agile team and know the techniques and competencies the exam names directly.', mods: [['M20', 'Agile in practice — Scrum, Jira, Confluence'], ['M21', 'Testing and UAT for BAs'], ['M22', 'The 20 examinable BABOK techniques'], ['M23', 'The 29 underlying competencies']] },
  { n: 7, title: 'Proof', when: 'Weeks 8 to 11, then beyond', goal: 'Build something real and get it in front of people who hire.', mods: [['M24', 'The end-to-end portfolio project'], ['M25', 'Interviews, resume and applications']] }
];

/* stat line */
const allRes = Object.values(D.mods).flatMap(m => m.resources || []);
const pickCount = allRes.filter(r => r.pick).length;
if (allRes.length) $('#statline').textContent = `25 modules in 7 phases and ${allRes.length} free resources`;

/* the five */
const FIVE = [
  { t: 'The six BACCM concepts', p: 'Change, Need, Solution, Stakeholder, Value, Context. Every domain on the exam and every requirement you will ever write is one of these.', m: 'M02', svg: [0, 1, 2].map(r => [0, 1].map(c => `<circle cx="${40 + c * 40}" cy="${28 + r * 34}" r="13" ${r === 0 && c === 0 ? 'class="l"' : ''}/>`).join('')).join('') },
  { t: 'Requirements vs designs', p: 'A requirement says what is needed and why; a design says how it will be built. Mixing the two is the single most common beginner mistake.', m: 'M06', svg: '<rect x="18" y="30" width="38" height="60" rx="6"/><rect x="64" y="30" width="38" height="60" rx="6" class="l"/><path d="M58 60h4" stroke-width="4"/>' },
  { t: 'Elicitation techniques', p: 'Interviews, workshops, document analysis, observation. Five ways to find out what people actually need, because no one technique catches everything.', m: 'M05', svg: '<rect x="14" y="20" width="56" height="34" rx="10"/><rect x="48" y="62" width="56" height="34" rx="10" class="l"/>' },
  { t: 'As-Is and To-Be mapping', p: 'Map the process as it really runs before you redesign it. Skipping the As-Is is how you "fix" a step nobody was actually struggling with.', m: 'M13', hot: 1, svg: [0, 1, 2].map(i => `<rect x="16" y="${22 + i * 24}" width="${60 - i * 8}" height="14" rx="3" ${i === 1 ? 'class="l"' : ''}/>`).join('') + '<path d="M80 50h18" stroke-width="3"/>' },
  { t: 'SQL for business questions', p: 'Write a query that answers "how many" and "which ones" directly from the data, instead of waiting for someone else to pull the report.', m: 'M17', hot: 1, svg: [0, 1, 2, 3].map(r => [0, 1, 2].map(c => `<rect x="${20 + c * 24}" y="${20 + r * 18}" width="20" height="14" rx="2" ${r === 1 && c === 1 ? 'class="l"' : ''}/>`).join('')).join('') }
];
$('#pipe').innerHTML = FIVE.map((f, i) => `<li class="lg ${f.hot ? 'hot' : ''}"><div class="node"><svg viewBox="0 0 120 120" aria-hidden="true"><g fill="rgba(200,121,44,.55)" stroke="none">${f.svg}</g></svg></div><span class="n">${i + 1} of 5</span><h3>${esc(f.t)}</h3><p>${esc(f.p)}</p><a href="#${f.m}" data-open="${f.m}">Open ${f.m}</a></li>`).join('');
const st = document.createElement('style'); st.textContent = '.pipe .node .l{fill:#F4D9A0}'; document.head.appendChild(st);

/* roadmap */
const TYPES = [['all', 'All'], ['video', 'Video'], ['read', 'Reading'], ['course', 'Courses'], ['repo', 'Tools'], ['paper', 'Standard & BABOK']];
const typeGroup = t => ({ video: 'video', playlist: 'video', blog: 'read', docs: 'read', book: 'read', course: 'course', repo: 'repo', tool: 'repo', interactive: 'repo', paper: 'paper' }[t] || 'read');
let fType = 'all', fPick = false, q = '';
$('#chips').innerHTML = TYPES.map(([k, l]) => `<button class="chip lg" type="button" data-t="${k}" aria-pressed="${k === 'all'}">${l}</button>`).join('') + `<button class="chip fy lg" type="button" id="fy" aria-pressed="false">Practitioner picks${pickCount ? ` (${pickCount})` : ''}</button>`;

const pickBox = code => {
  const vs = (YT.videos || []).filter(v => (v.modules || []).includes(code))
    .sort((x, y) => ((x.modules[0] === code ? 0 : 1) - (y.modules[0] === code ? 0 : 1)) || ((y.usefulness || 0) - (x.usefulness || 0))).slice(0, 3);
  if (!vs.length) return '';
  return `<div class="box fyx"><p class="mlabel">A practitioner explains it</p><div class="fyv">${vs.map(v => { const c = (v.chapters || []).find(ch => ch.module === code) || (v.chapters || [])[0]; return `<div><a class="vt" href="${safeUrl(ytu(v.id, c && c.t))}" target="_blank" rel="noopener">${esc(blank(v.title))}</a><span>${esc(blank(v.length))}${c ? ` · start at ${esc(blank(c.t))}, ${esc(blank(c.label))}` : ''}</span><em>${esc((v.takeaways || [])[0] || v.summary || '')}</em></div>`; }).join('')}</div></div>`;
};
const modHTML = (code, title) => {
  const m = D.mods[code] || { why: '', concepts: [], resources: [], check: [] };
  const rs = m.resources || [];
  const types = [...new Set(rs.map(r => ICON[r.type] || 'blog'))].slice(0, 4);
  const hasPick = rs.some(r => r.pick);
  return `<article class="mod lg" id="${code}" data-code="${code}">
  <button class="mbtn" type="button" aria-expanded="false" aria-controls="${code}-b">
    <span class="mcode">${code}</span>
    <span class="mt2"><h4>${esc(title)}</h4><p>${esc(blank(m.why))}</p></span>
    <span class="mside">${hasPick ? '<i class="fy" title="Includes a practitioner pick"></i>' : ''}<span class="types">${types.map(icon).join('')}</span><span class="cnt">${rs.length} resources</span><svg class="chev" aria-hidden="true"><use href="#i-chev"/></svg></span>
  </button>
  <div class="mbody" id="${code}-b"><div><div class="minner">
    <div>
      <p class="mlabel">Be able to explain</p>
      <div class="concepts">${(m.concepts || []).map(c => `<span>${esc(c)}</span>`).join('')}</div>
      <p class="mlabel">Free learning path, in order</p>
      <ol class="res">${rs.map(r => `<li data-g="${typeGroup(r.type)}" data-fy="${r.pick ? 1 : 0}"><a href="${safeUrl(r.url)}" target="_blank" rel="noopener" class="${r.pick ? 'fyb' : ''}"><span class="ic">${icon(ICON[r.type] || 'blog')}</span><span><span class="rt">${esc(blank(r.title))}</span><span class="rm2"><span>${esc(TYPE_LABEL[r.type] || 'Article')}</span><span>${esc(blank(r.source))}</span>${r.length ? `<span>${esc(r.length)}</span>` : ''}<span class="lv">${esc(LEVEL[r.level] || '')}</span>${r.pick ? '<span class="fyt">Pick</span>' : ''}</span><span class="rn">${esc(blank(r.note))}</span></span></a></li>`).join('')}</ol>
    </div>
    <div class="side">
      ${pickBox(code)}
      <button class="mdone" type="button" data-done="${code}" aria-pressed="false"><svg aria-hidden="true"><use href="#i-check"/></svg><span>Mark module done</span></button>
      <div class="box do"><p class="mlabel">Build or measure</p><p>${esc(blank(m.do))}</p></div>
      ${(m.check || []).length ? `<div class="box"><p class="mlabel">You're done when you can answer</p><ol>${m.check.map(c => `<li>${esc(c)}</li>`).join('')}</ol></div>` : ''}
    </div>
  </div></div></div>
</article>`;
};
$('#phases').innerHTML = PHASES.map(p => `<section class="phase" id="phase-${p.n}" data-p="${p.n}"><header class="phead"><span class="pn" aria-hidden="true">${p.n}</span><h3>Phase ${p.n}: ${esc(p.title)}</h3><div class="pmeta"><span>${esc(p.when)}</span><span>${esc(p.goal)}</span></div></header><div class="mods">${p.mods.map(([c, t]) => modHTML(c, t)).join('')}</div></section>`).join('') + '<p class="empty" id="empty">Nothing matches that search. Try a broader word, or clear the filters.</p>';
$('#rail').innerHTML = PHASES.map(p => `<li><a href="#phase-${p.n}" data-p="${p.n}"><b>Phase ${p.n}</b>${esc(p.title)}</a></li>`).join('');

function setOpen(mod, open) {
  mod.classList.toggle('open', open);
  mod.querySelector('.mbtn').setAttribute('aria-expanded', open);
}
$('#phases').addEventListener('click', e => {
  const b = e.target.closest('.mbtn'); if (!b) return;
  const mod = b.closest('.mod'); setOpen(mod, !mod.classList.contains('open'));
});
document.addEventListener('click', e => {
  const a = e.target.closest('[data-open]'); if (!a) return;
  const mod = document.getElementById(a.dataset.open); if (mod) setOpen(mod, true);
});
let allOpen = false;
$('#expand').addEventListener('click', () => {
  allOpen = !allOpen; $$('.mod:not(.hide)').forEach(m => setOpen(m, allOpen));
  $('#expand').textContent = allOpen ? 'Close all modules' : 'Open all modules';
});
function openFromHash() {
  const h = location.hash.slice(1); const mod = /^M\d\d$/.test(h) && document.getElementById(h);
  if (mod) { setOpen(mod, true); }
}
addEventListener('hashchange', openFromHash); openFromHash();

function hl(el, words) {
  el.querySelectorAll('mark').forEach(m => m.replaceWith(m.textContent));
  el.normalize();
  if (!words) return;
  const re = new RegExp('(' + words.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi');
  el.querySelectorAll('h4,.rt,.concepts span').forEach(n => { if (re.test(n.textContent)) n.innerHTML = esc(n.textContent).replace(re, '<mark>$1</mark>'); re.lastIndex = 0; });
}
function applyFilters() {
  let shownMods = 0, shownRes = 0;
  const qq = q.trim().toLowerCase();
  $$('.mod').forEach(mod => {
    const text = mod.textContent.toLowerCase();
    const modMatch = !qq || text.includes(qq);
    let any = 0;
    mod.querySelectorAll('.res li').forEach(li => {
      const ok = (fType === 'all' || li.dataset.g === fType) && (!fPick || li.dataset.fy === '1') && (!qq || modMatch);
      li.classList.toggle('hide', !ok); if (ok) any++;
    });
    const filtering = fType !== 'all' || fPick;
    const show = modMatch && (!filtering || any > 0);
    mod.classList.toggle('hide', !show);
    if (show) { shownMods++; shownRes += any; }
    if (show && (qq || filtering) && qq.length > 2) setOpen(mod, true);
    hl(mod, qq.length > 1 ? q.trim() : '');
  });
  $$('.phase').forEach(p => p.style.display = p.querySelector('.mod:not(.hide)') ? '' : 'none');
  $('#empty').classList.toggle('show', shownMods === 0);
  $('#fcount').textContent = `${shownMods} of 25 modules, ${shownRes} resources`;
}
$('#chips').addEventListener('click', e => {
  const c = e.target.closest('.chip'); if (!c) return;
  if (c.id === 'fy') { fPick = !fPick; c.setAttribute('aria-pressed', fPick); }
  else { fType = c.dataset.t; $$('.chip[data-t]').forEach(x => x.setAttribute('aria-pressed', x === c)); }
  applyFilters();
});
let qt; $('#q').addEventListener('input', e => { clearTimeout(qt); qt = setTimeout(() => { q = e.target.value; applyFilters(); }, 120); });
applyFilters();

/* ---- Process cost calculator (reuses the #kvtool markup/calc pattern) ---- */
const PROCS = [
  { n: 'Invoice approval', steps: 9, h: 3, rw: 0.30, wait: 4, vol: 400, cost: 500 },
  { n: 'Vendor onboarding', steps: 7, h: 2, rw: 0.20, wait: 6, vol: 60, cost: 800 },
  { n: 'Expense reimbursement', steps: 6, h: 2, rw: 0.25, wait: 3, vol: 800, cost: 500 },
  { n: 'Customer refund', steps: 8, h: 3, rw: 0.35, wait: 5, vol: 250, cost: 500 },
  { n: 'Custom process', steps: 6, h: 1, rw: 0.15, wait: 2, vol: 200, cost: 500 }
];
const COSTS = [
  { n: '₹300/hr — junior analyst', v: 300 },
  { n: '₹500/hr — analyst', v: 500 },
  { n: '₹800/hr — senior analyst', v: 800 },
  { n: '₹1200/hr — team lead', v: 1200 }
];
const RW_STEPS = [0.1, 0.2, 0.3, 0.4];
const volSteps = [20, 50, 100, 250, 500, 1000, 2500, 5000];
const kv = { m: 0, steps: 9, h: 3, rw: 0.30, wait: 4, vol: 400, gpu: 0 };
$('#kv-preset').innerHTML = PROCS.map((m, i) => `<option value="${i}">${esc(m.n)}</option>`).join('');
const fld = (id, label, min, max, step, val, fmt) => `<label class="fld"><span class="fl">${label}<b id="${id}-v">${fmt(val)}</b></span><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}"></label>`;
const fmtK = n => n >= 1000 ? (n / 1000) + 'K' : String(n);
const nearestIdx = (arr, v) => arr.reduce((b, x, i) => Math.abs(x - v) < Math.abs(arr[b] - v) ? i : b, 0);
$('#kv-inputs').innerHTML =
  fld('kv-ctx', 'Steps in the process', 3, 14, 1, kv.steps, v => v) +
  fld('kv-req', 'Handoffs removed', 0, 10, 1, kv.h, v => v) +
  `<div class="fld"><span class="fl">Rework rate</span><div class="seg" id="kv-bytes">${RW_STEPS.map((r, i) => `<button type="button" data-b="${r}" aria-pressed="${r === kv.rw}">${Math.round(r * 100)}%</button>`).join('')}</div></div>` +
  fld('kv-wait', 'Queue wait (days)', 0, 20, 1, kv.wait, v => v) +
  fld('kv-vol', 'Items per month', 0, volSteps.length - 1, 1, nearestIdx(volSteps, kv.vol), i => fmtK(volSteps[i])) +
  `<label class="fld"><span class="fl">Loaded hourly cost</span><span class="sel"><select id="kv-gpu">${COSTS.map((g, i) => `<option value="${i}">${esc(g.n)}</option>`).join('')}</select></span></label>`;
function kvCalc() {
  const g = COSTS[kv.gpu];
  const handoffsAsIs = Math.max(1, kv.steps - 1);
  const handoffsToBe = Math.max(1, handoffsAsIs - kv.h);
  const stepHrs = 0.75;
  const cycleAsIs = handoffsAsIs * 0.4 + kv.wait + kv.rw * kv.steps * 0.4;
  const cycleToBe = handoffsToBe * 0.4 + kv.wait * 0.5;
  const hoursAsIs = kv.steps * stepHrs + kv.rw * kv.steps * stepHrs;
  const hoursToBe = Math.max(1, kv.steps - kv.h) * stepHrs;
  const annualAsIs = hoursAsIs * kv.vol * 12 * g.v;
  const annualToBe = hoursToBe * kv.vol * 12 * g.v;
  const saving = Math.max(0, annualAsIs - annualToBe);
  const lakh = saving / 1e5;
  $('#kv-total').textContent = lakh < 10 ? lakh.toFixed(2) : lakh.toFixed(1);
  $('#kv-sub').innerHTML = `Today this process takes about <b>${cycleAsIs.toFixed(1)} days</b> end to end. Removing ${kv.h} handoff${kv.h === 1 ? '' : 's'} and the rework loop brings that to <b>${Math.max(0.5, cycleToBe).toFixed(1)} days</b>, ` +
    (saving > 0 ? `saving roughly <b>₹${Math.round(saving).toLocaleString('en-IN')}</b> a year at this volume and cost.` : `with no meaningful saving at this volume and cost — try raising the volume or the rework rate.`);
  const procDays = kv.steps * 0.4, waitDays = kv.wait, rwDays = kv.rw * kv.steps * 0.4;
  const totalDays = Math.max(0.1, procDays + waitDays + rwDays);
  const pw = procDays / totalDays * 100, pk = waitDays / totalDays * 100, pr = rwDays / totalDays * 100;
  $('#kv-mbar').innerHTML = `<i style="width:${pw}%;background:#6F6049"></i><i style="width:${pk}%;background:#5B4632"></i><i style="width:${pr}%;background:#C8792C"></i>`;
  $('#kv-mleg').innerHTML = `<span><i style="background:#6F6049"></i>Processing ${procDays.toFixed(1)}d</span><span><i style="background:#5B4632"></i>Queue wait ${waitDays.toFixed(1)}d</span><span><i style="background:#C8792C"></i>Rework ${rwDays.toFixed(1)}d</span>`;
}
function syncKvInputs() {
  $('#kv-ctx').value = kv.steps; $('#kv-ctx-v').textContent = kv.steps;
  $('#kv-req').value = kv.h; $('#kv-req-v').textContent = kv.h;
  $$('#kv-bytes button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.b === kv.rw));
  $('#kv-wait').value = kv.wait; $('#kv-wait-v').textContent = kv.wait;
  const vi = nearestIdx(volSteps, kv.vol); $('#kv-vol').value = vi; $('#kv-vol-v').textContent = fmtK(volSteps[vi]);
}
$('#kv-preset').addEventListener('change', e => {
  kv.m = +e.target.value; const p = PROCS[kv.m];
  kv.steps = p.steps; kv.h = p.h; kv.rw = p.rw; kv.wait = p.wait; kv.vol = p.vol;
  syncKvInputs(); kvCalc();
});
$('#kv-gpu').addEventListener('change', e => { kv.gpu = +e.target.value; kvCalc(); });
$('#kv-ctx').addEventListener('input', e => { kv.steps = +e.target.value; $('#kv-ctx-v').textContent = kv.steps; kvCalc(); });
$('#kv-req').addEventListener('input', e => { kv.h = +e.target.value; $('#kv-req-v').textContent = kv.h; kvCalc(); });
$('#kv-wait').addEventListener('input', e => { kv.wait = +e.target.value; $('#kv-wait-v').textContent = kv.wait; kvCalc(); });
$('#kv-vol').addEventListener('input', e => { kv.vol = volSteps[+e.target.value]; $('#kv-vol-v').textContent = fmtK(kv.vol); kvCalc(); });
$('#kv-bytes').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; kv.rw = +b.dataset.b; $$('#kv-bytes button').forEach(x => x.setAttribute('aria-pressed', x === b)); kvCalc(); });
kvCalc();

/* ---- Exam readiness estimator (reuses the #rftool markup/chart pattern) ---- */
const DOMAINS = [
  { k: 'UB', n: 'Understanding Business Analysis', w: 20 },
  { k: 'MS', n: 'Mindset for Effective BA', w: 14 },
  { k: 'IB', n: 'Implementing Business Analysis', w: 6 },
  { k: 'CH', n: 'Change', w: 10 },
  { k: 'NE', n: 'Need', w: 10 },
  { k: 'SO', n: 'Solution', w: 10 },
  { k: 'ST', n: 'Stakeholder', w: 10 },
  { k: 'VA', n: 'Value', w: 10 },
  { k: 'CX', n: 'Context', w: 10 }
];
const BUDGET = 80; /* total study-hour budget the targets are scaled against */
const PACE = [{ n: '20 h/week', h: 20 }, { n: '45 h/week — her plan', h: 45 }, { n: '60 h/week', h: 60 }];
const rf = { gpu: 1, hours: DOMAINS.map(d => Math.round(d.w / 100 * BUDGET * 0.35)) };
$('#rf-gpu').innerHTML = PACE.map((g, i) => `<option value="${i}" ${i === rf.gpu ? 'selected' : ''}>${esc(g.n)}</option>`).join('');
$('#rf-inputs').innerHTML = DOMAINS.map((d, i) => fld('rf-d' + i, `${d.k} · ${d.n} (${d.w}%)`, 0, 40, 1, rf.hours[i], v => v + 'h')).join('');
const EXAM_DATE = new Date('2027-03-01T00:00:00');
function rfModel() {
  const targets = DOMAINS.map(d => d.w / 100 * BUDGET);
  const coverage = DOMAINS.map((d, i) => Math.min(1, rf.hours[i] / targets[i]));
  const weighted = DOMAINS.reduce((s, d, i) => s + coverage[i] * d.w, 0);
  let weakI = 0; for (let i = 1; i < DOMAINS.length; i++) if (coverage[i] < coverage[weakI]) weakI = i;
  const remaining = targets.reduce((s, t, i) => s + Math.max(0, t - rf.hours[i]), 0);
  const pace = PACE[rf.gpu];
  const ecbaHoursPerWeek = pace.h * (8 / 45);
  const weeksNeeded = ecbaHoursPerWeek > 0 ? remaining / ecbaHoursPerWeek : Infinity;
  const projected = new Date(Date.now() + weeksNeeded * 7 * 86400000);
  const daysToExam = Math.max(0, Math.round((EXAM_DATE - Date.now()) / 86400000));
  return { targets, coverage, weighted, weakI, remaining, projected, daysToExam, onTrack: projected <= EXAM_DATE };
}
const roof = $('#roof');
function drawBars() {
  const r = rfModel(), Wd = roof.clientWidth, H = roof.clientHeight;
  if (!Wd || !H) return;
  const pad = { l: Wd < 420 ? 24 : 30, r: 10, t: 14, b: 26 };
  const n = DOMAINS.length, gap = 8;
  const bw = (Wd - pad.l - pad.r - gap * (n - 1)) / n;
  const Y = v => H - pad.b - (v / 100) * (H - pad.t - pad.b);
  roof.innerHTML =
    `<line x1="${pad.l}" x2="${Wd - pad.r}" y1="${Y(100)}" y2="${Y(100)}" stroke="rgba(244,217,160,.22)" stroke-dasharray="3 4"/>` +
    DOMAINS.map((d, i) => {
      const x = pad.l + i * (bw + gap), pct = r.coverage[i] * 100;
      const col = pct >= 100 ? '#F4D9A0' : pct >= 50 ? '#C8792C' : '#6F6049';
      return `<rect x="${x}" y="${Y(pct)}" width="${bw}" height="${Math.max(1, H - pad.b - Y(pct))}" rx="2" fill="${col}"/>` +
        `<text x="${x + bw / 2}" y="${H - pad.b + 14}" text-anchor="middle" fill="#8F7D63" font-size="10">${d.k}</text>`;
    }).join('');
}
function rfCalc() {
  const r = rfModel();
  $('#rf-tps').textContent = Math.round(r.weighted);
  const weak = DOMAINS[r.weakI];
  const dateStr = r.projected.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  $('#rf-sub').innerHTML = `Weakest domain right now: <b>${esc(weak.n)}</b>. At this pace you reach full coverage around <b>${esc(dateStr)}</b>, ` +
    (r.onTrack ? `which is ahead of the 1 March 2027 exam.` : `which slips past the 1 March 2027 exam — add hours to the weak domains or raise your weekly pace.`) +
    ` ${r.daysToExam} days remain.`;
  drawBars();
}
$('#rf-gpu').addEventListener('change', e => { rf.gpu = +e.target.value; rfCalc(); });
DOMAINS.forEach((d, i) => $('#rf-d' + i).addEventListener('input', e => { rf.hours[i] = +e.target.value; $('#rf-d' + i + '-v').textContent = rf.hours[i] + 'h'; rfCalc(); }));
const roofRO = new ResizeObserver(drawBars); roofRO.observe(roof);
rfCalc();

/* ---- Field notes from BA practitioners ---- */
const PILLARS = [
  { k: 'Move 1', t: 'Ask why before how', p: 'A stated want is not the need. Keep asking why until you reach the business problem, then write the requirement against that.', m: 'M06', b: [9, 7, 6, 5, 4, 3] },
  { k: 'Move 2', t: 'Map before you redesign', p: 'Draw the As-Is honestly, with its queues and rework, before proposing a To-Be. A redesign without a map is a guess.', m: 'M13', b: [3, 5, 7, 9, 7, 5] },
  { k: 'Move 3', t: 'Trace every requirement', p: 'Every line in a BRD should trace back to a stakeholder need and forward to a test case. If it cannot, it probably should not be there.', m: 'M11', b: [5, 5, 5, 5, 5, 5] },
  { k: 'Move 4', t: 'Write the acceptance criteria first', p: 'A user story without acceptance criteria is a guess dressed as a requirement. Write "done" before you write "build."', m: 'M10', b: [4, 6, 8, 9, 7, 5] },
  { k: 'Move 5', t: 'Prove the value afterwards', p: 'A change is not finished when it ships. Measure the KPI you promised, and say so out loud in the retro.', m: 'M12', b: [2, 4, 6, 8, 9, 9] }
];
$('#pillars').innerHTML = PILLARS.map(p => `<div class="pill lg"><div class="bars" aria-hidden="true">${p.b.map(v => `<i style="height:${v * 10}%"></i>`).join('')}</div><span class="pk">${p.k}</span><h3>${esc(p.t)}</h3><p>${esc(p.p)}</p><a href="#${p.m}" data-open="${p.m}">Study it in ${p.m}</a></div>`).join('');
const processSVG = `<svg viewBox="0 0 320 170" role="img" aria-label="Diagram of As-Is, Analysis and To-Be: a messy four-lane process is studied for its bottleneck, then redrawn with fewer steps and no rework loop.">
<defs><marker id="ah" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 8 4 0 8z" fill="#C8792C"/></marker></defs>
<g font-family="Jost,sans-serif" font-size="11.5" fill="#EFE4D2">
<rect x="4" y="24" width="86" height="118" rx="8" fill="#251E16" stroke="#C8792C"/><text x="47" y="18" text-anchor="middle" fill="#9C8A70">As-Is</text>
<rect x="14" y="34" width="66" height="16" rx="4" fill="#2B2218"/><rect x="14" y="58" width="66" height="16" rx="4" fill="#2B2218"/><rect x="14" y="82" width="66" height="16" rx="4" fill="#2B2218" stroke="#C8792C"/><rect x="14" y="106" width="66" height="16" rx="4" fill="#2B2218"/>
<path d="M44 50v8M44 74v8M44 98v8" stroke="#5B4632" stroke-width="1.6"/>
<rect x="118" y="24" width="86" height="118" rx="8" fill="#251E16" stroke="#5B4632"/><text x="161" y="18" text-anchor="middle" fill="#9C8A70">Analysis</text>
<text x="128" y="55" font-size="10.5">3 steps add</text><text x="128" y="68" font-size="10.5">nothing.</text><text x="128" y="88" font-size="10.5">One approval</text><text x="128" y="101" font-size="10.5">queues it all.</text>
<rect x="232" y="24" width="84" height="118" rx="8" fill="#251E16" stroke="#F4D9A0"/><text x="274" y="18" text-anchor="middle" fill="#9C8A70">To-Be</text>
<rect x="242" y="48" width="64" height="16" rx="4" fill="#2B2218" stroke="#F4D9A0"/><rect x="242" y="96" width="64" height="16" rx="4" fill="#2B2218" stroke="#F4D9A0"/>
<path d="M274 64v32" stroke="#5B4632" stroke-width="1.6"/>
</g>
<g stroke="#C8792C" stroke-width="1.6" fill="none" marker-end="url(#ah)"><path d="M90 85h22"/><path d="M204 85h22"/></g></svg>`;
const IDEAS = [
  { big: 1, t: 'A process map earns its keep before a single requirement is written', p: 'Before you ask anyone what they need, draw how the work moves today. Bridging the Gap’s seven-step method is the clearest free walk-through of how to do that without a modelling tool.', src: `<a href="https://www.bridging-the-gap.com/process-map/" target="_blank" rel="noopener">How to Draw a Process Map — Bridging the Gap</a>`, svg: 'process' },
  { t: 'As-Is before To-Be, every time', p: 'Analysing the current process honestly — including the parts nobody is proud of — is what stops a redesign from "fixing" a step that was never actually broken.', src: `<a href="https://www.bridging-the-gap.com/as-is-business-process/" target="_blank" rel="noopener">How to Analyze an ‘As Is’ Business Process — Bridging the Gap</a>` },
  { t: 'A To-Be is a redesign, not a wish list', p: 'The future-state process has to name exactly which steps disappear and why, or it is just a list of hopes with a diagram around it.', src: `<a href="https://www.bridging-the-gap.com/to-be-business-process/" target="_blank" rel="noopener">How to Analyze a ‘To Be’ Business Process — Bridging the Gap</a>` },
  { t: 'Five techniques beat one favourite', p: 'Interviews, workshops, document analysis, observation, surveys: each catches something the others miss, which is why the Need domain rewards using more than one.', src: `<a href="https://www.youtube.com/watch?v=6wJEtVMA3Io" target="_blank" rel="noopener">5 Powerful Requirement Gathering Techniques — Bridging the Gap</a>` },
  { t: 'A user story is a promise to talk, not a spec', p: 'The card is deliberately incomplete. The acceptance criteria and the conversation around it are where the actual requirement lives.', src: `<a href="https://www.youtube.com/watch?v=IuzV5w9idT8" target="_blank" rel="noopener">What makes a good user story? — Karaleise</a>` },
  { t: 'The real workflow is messier than the diagram', p: 'Watching how a BA actually spends a week — half-finished stories, a stakeholder who changes their mind, a ticket reopened twice — is worth more than any clean textbook description.', src: `<a href="https://www.youtube.com/watch?v=QuibZVR3cks" target="_blank" rel="noopener">How Business Analysts Work in Real Projects — Techcanvass</a>` },
  { t: 'Excel is still the first tool, not the last', p: 'Before Power BI, before SQL, most BAs answer the first version of every business question in a spreadsheet. Get fast at that before reaching for anything heavier.', src: `<a href="https://www.youtube.com/watch?v=zXnQNytHCPM" target="_blank" rel="noopener">Learn Excel in Under 3 Hours — Alex The Analyst</a>` }
];
const ideaList = (YT.insights || []).length ? [IDEAS[0], ...YT.insights.map(i => ({ t: blank(i.title), p: blank(i.body), src: `<a href="${safeUrl(ytu(i.id, i.t))}" target="_blank" rel="noopener">${esc((VBY[i.id] || {}).title || 'Watch')}${i.t ? ' at ' + esc(i.t) : ''}</a>` }))] : IDEAS;
$('#ideas').innerHTML = ideaList.map(i => i.big
  ? `<article class="idea big2 lg"><div><h3>${esc(i.t)}</h3><p>${esc(i.p)}</p><p class="src">Where it's explained: ${i.src}</p></div><div>${processSVG}</div></article>`
  : `<article class="idea lg"><h3>${esc(i.t)}</h3><p>${esc(i.p)}</p><p class="src">${i.src}</p></article>`).join('');
/* channel library */
const SERIES = ['All', ...[...new Set((YT.videos || []).map(v => v.series).filter(Boolean))]];
let vSer = 'All', vQ = '', vAll = false;
$('#vchips').innerHTML = SERIES.map(s => `<button class="chip lg" type="button" data-s="${esc(s)}" aria-pressed="${s === 'All'}">${esc(s)}${s === 'All' ? '' : ` (${YT.videos.filter(v => v.series === s).length})`}</button>`).join('');
const useDots = n => `<span class="use" title="Usefulness ${n} of 5">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`;
function drawLib() {
  const q = vQ.trim().toLowerCase();
  let vs = (YT.videos || []).filter(v => (vSer === 'All' || v.series === vSer) && (!q || JSON.stringify(v).toLowerCase().includes(q)));
  if (vSer === 'All' && !q) vs = vs.slice().sort((x, y) => (y.usefulness || 0) - (x.usefulness || 0) || String(y.date).localeCompare(String(x.date)));
  const total = vs.length; const lim = vAll || q || vSer !== 'All' ? vs.length : 12;
  $('#vgrid').innerHTML = vs.slice(0, lim).map(v => `<article class="vc lg ${v.usefulness >= 5 ? 'top' : ''}">
    <div class="vtop"><span class="ser">${esc(v.series || '')}</span><span>${esc(v.length || '')}${v.date ? ' · ' + esc(String(v.date).slice(0, 7)) : ''}</span>${useDots(v.usefulness || 0)}</div>
    <h4><a href="${safeUrl(ytu(v.id))}" target="_blank" rel="noopener">${esc(blank(v.title))}</a></h4>
    <p>${esc(v.summary || '')}</p>
    ${(v.takeaways || []).length ? `<ul>${v.takeaways.slice(0, 3).map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
    ${(v.chapters || []).length ? `<div class="chaps">${v.chapters.slice(0, 4).map(c => `<a href="${safeUrl(ytu(v.id, c.t))}" target="_blank" rel="noopener"><b>${esc(c.t)}</b>${esc(c.label)}</a>`).join('')}</div>` : ''}
    <div class="vfoot">${(v.modules || []).slice(0, 4).map(m => `<a class="mtag" href="#${esc(m)}" data-open="${esc(m)}">${esc(m)}</a>`).join('')}</div>
  </article>`).join('') || '<p class="empty show">No videos match. Try another word.</p>';
  const more = $('#vmore'); more.hidden = lim >= total; more.textContent = `Show all ${total} videos`;
}
$('#vchips').addEventListener('click', e => { const c = e.target.closest('.chip'); if (!c) return; vSer = c.dataset.s; $$('#vchips .chip').forEach(x => x.setAttribute('aria-pressed', x === c)); drawLib(); });
let vqt; $('#vq').addEventListener('input', e => { clearTimeout(vqt); vqt = setTimeout(() => { vQ = e.target.value; drawLib(); }, 120); });
$('#vmore').addEventListener('click', () => { vAll = true; drawLib(); });
if ((YT.videos || []).length) { const n = YT.videos.length, ns = YT.videos.filter(v => v.series === 'Shorts').length; $('#libsub').textContent = `${n - ns} videos and ${ns} shorts, tied to the modules above. Best first.`; drawLib(); } else { $('#library').hidden = true; }

/* interview questions */
let QA = (YT.interview_qa || []).slice();
function drawQA() {
  $('#qalist').innerHTML = QA.map((x, i) => `<div class="q lg"><button class="qb" type="button" aria-expanded="false"><span class="qn">${String(i + 1).padStart(2, '0')}</span><span class="qt">${esc(blank(x.q))}</span><svg aria-hidden="true"><use href="#i-chev"/></svg></button><div class="qbody"><div><div class="ans"><p>${esc(blank(x.a))}</p><div class="qsrc">${x.id ? `<a href="${safeUrl(ytu(x.id, x.t))}" target="_blank" rel="noopener">Watch it explained${x.t ? ' at ' + esc(x.t) : ''}</a>` : ''}${x.module ? `<a class="mtag" href="#${esc(x.module)}" data-open="${esc(x.module)}">${esc(x.module)}</a>` : ''}</div></div></div></div></div>`).join('');
  $('#qacount').textContent = QA.length ? `${QA.length} questions` : '';
}
$('#qalist').addEventListener('click', e => { const b = e.target.closest('.qb'); if (!b) return; const q = b.parentElement; const o = !q.classList.contains('open'); q.classList.toggle('open', o); b.setAttribute('aria-expanded', o); });
$('#qashuffle').addEventListener('click', () => { for (let i = QA.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [QA[i], QA[j]] = [QA[j], QA[i]]; } drawQA(); });
if (QA.length) drawQA(); else $('#qa').hidden = true;
$('#career').innerHTML = (YT.career || []).map(c => `<article class="cc lg"><h4>${esc(blank(c.title))}</h4><p>${esc(blank(c.body))}</p>${(c.ids || []).slice(0, 2).map(id => `<a href="${safeUrl(ytu(id))}" target="_blank" rel="noopener">${esc((VBY[id] || {}).title || 'Watch')}</a>`).join('')}</article>`).join('');

/* reading list, communities */
const X = D.extra || {};
const PH = ['', 'Foundations', 'Requirements', 'Documentation', 'Process modelling', 'The data tools', 'Delivery', 'Proof'];
$('#paperlist').innerHTML = (X.papers || []).map(p => `<li class="lg"><a href="${safeUrl(p.url)}" target="_blank" rel="noopener"><span><b>${esc(blank(p.title))}</b><span class="pa">${esc(blank(p.authors_short))}${p.year ? ', ' + esc(p.year) : ''}</span><span class="pw">${esc(blank(p.why))}</span></span><span class="ph">${esc(PH[p.phase] || '')}</span></a></li>`).join('');
const plist = (arr, sub) => (arr || []).map(x => `<li><a class="lg" href="${safeUrl(x.url)}" target="_blank" rel="noopener"><b>${esc(blank(x.title))}</b>${sub && x[sub] ? `<span>${esc(x[sub])}</span>` : ''}<em>${esc(blank(x.why))}</em></a></li>`).join('');
$('#podlist').innerHTML = plist(X.podcasts, 'show');
$('#intlist').innerHTML = plist(X.interview);
$('#commlist').innerHTML = plist([...(X.roadmaps || []), ...(X.communities || [])]);

/* portfolio projects */
const PROJ = [
  { t: 'Map a real process end to end', p: 'Pick a process you actually go through — admissions, a reimbursement, a club booking — and draw the As-Is swimlane map, with every handoff and queue included.', meas: 'A finished As-Is diagram plus a one-paragraph list of the three worst bottlenecks', k: 'map' },
  { t: 'Write a full BRD', p: 'Take that same process and write a Business Requirements Document for fixing it, from business need through to scope and assumptions.', meas: 'A BRD a stranger could read and understand the problem from, with no verbal explanation', k: 'brd' },
  { t: 'Turn it into a backlog', p: 'Break the BRD into epics and user stories with acceptance criteria, then prioritise them with MoSCoW.', meas: 'A backlog in Jira or a spreadsheet, ranked, with acceptance criteria on every story', k: 'backlog' },
  { t: 'Build a Power BI dashboard', p: 'Take a real or public dataset and build a dashboard that answers three business questions at a glance.', meas: 'One dashboard, three questions, no question requiring more than one click to answer', k: 'dashboard' },
  { t: 'Answer ten business questions in SQL', p: 'Write ten SQL queries against a sample database that each answer a plausible stakeholder question, not a syntax exercise.', meas: 'Ten queries and their answers, each with one sentence on why a stakeholder would ask it', k: 'sql' },
  { t: 'Write a UAT test plan and run it', p: 'Write acceptance test cases for your backlog from the Documentation project, then actually run them against the real (or prototype) system.', meas: 'A test plan, a pass/fail log, and at least one defect written up properly', k: 'uat' },
  { t: 'Publish the portfolio write-up', p: 'Put the As-Is map, the BRD, the backlog, the dashboard and the test plan together into one write-up: what you found, what you changed, what you measured.', meas: 'One public write-up, linked from your resume', k: 'portfolio' }
];
const refFor = k => (X.projects_refs || []).find(r => (r.project || '').toLowerCase().includes({ map: 'map', brd: 'brd', backlog: 'backlog', dashboard: 'dashboard', sql: 'sql', uat: 'uat', portfolio: 'portfolio' }[k]));
$('#projlist').innerHTML = PROJ.map(p => { const r = refFor(p.k); return `<li class="lg"><h3>${esc(p.t)}</h3><p>${esc(p.p)}</p><div class="meas"><b>Measure:</b> ${esc(p.meas)}</div>${r ? `<a href="${safeUrl(r.url)}" target="_blank" rel="noopener">${esc(blank(r.why).length > 60 ? 'Helpful reference' : blank(r.why))} <svg aria-hidden="true"><use href="#i-ext"/></svg></a>` : ''}</li>`; }).join('');

/* week */
const WEEK = [['Mon', [['s', '1.5h ECBA + 1.5h BA craft']]], ['Tue', [['p', '2h Excel / SQL practice']]], ['Wed', [['s', '1.5h ECBA techniques + 1.5h craft']]], ['Thu', [['p', '2h Power BI']]], ['Fri', [['p', '2h portfolio project']]], ['Sat', [['p', '4h portfolio project']]], ['Sun', [['r', 'Rest, or ECBA practice questions']]]];
$('#week').innerHTML = WEEK.map(([d, bs]) => `<div class="day lg"><b>${d}</b>${bs.map(([c, t]) => `<span class="blk ${c}">${esc(t)}</span>`).join('')}</div>`).join('') + '<div class="wkey"><span><i style="background:#8F7D63"></i>ECBA + craft</span><span><i style="background:#C8792C"></i>Tools + project</span><span>Publish one write-up a month</span></div>';

/* track teaser */
$('#trackprev').innerHTML = PHASES.map((p, i) => `<div class="tp"><span>Phase ${p.n}</span><span class="tb"><i style="width:${[82, 55, 30, 12, 0, 0, 0][i]}%"></i></span><b>${[82, 55, 30, 12, 0, 0, 0][i]}%</b></div>`).join('');

/* nav: solid on scroll, progress, active section, rail fill */
const nav = $('#nav'), prog = $('#navprog'), fill = $('#railfill');
const secs = ['job', 'five', 'roadmap', 'tools', 'mentors', 'qa', 'papers', 'projects', 'listen', 'rhythm', 'track'].map(id => document.getElementById(id));
const links = $$('.links a');
let lastCur = '';
function onScroll() {
  const y = scrollY, h = document.documentElement.scrollHeight - innerHeight;
  prog.style.setProperty('--p', h > 0 ? Math.min(1, y / h).toFixed(4) : 0);
  let cur = '';
  if (location.hash === '#tracker') { links.forEach(a => a.classList.toggle('on', a.classList.contains('tkl'))); return; }
  secs.forEach(s => { if (s && s.getBoundingClientRect().top < innerHeight * 0.35) cur = s.id; });
  links.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + cur));
  if (cur !== lastCur) { lastCur = cur; const on = links.find(a => a.classList.contains('on')), box = on && on.parentElement; if (box && box.scrollWidth > box.clientWidth) box.scrollTo({ left: on.offsetLeft - (box.clientWidth - on.offsetWidth) / 2, behavior: 'smooth' }); }
  const ph = $('#phases'); const r = ph.getBoundingClientRect();
  const pct = Math.min(1, Math.max(0, (innerHeight * 0.4 - r.top) / r.height));
  fill.style.height = pct * 100 + '%';
  let cp = 0; $$('.phase').forEach(p => { if (p.getBoundingClientRect().top < innerHeight * 0.4) cp = +p.dataset.p; });
  $$('.rail a').forEach(a => a.classList.toggle('on', +a.dataset.p === cp));
}
addEventListener('scroll', onScroll, { passive: true }); onScroll();

/* reveal headings once */
const rvIO = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); rvIO.unobserve(e.target); } }), { rootMargin: '0px 0px -10% 0px' });
$$('.band h2, .band .lede').forEach(el => { el.classList.add('rv'); rvIO.observe(el); });

/* track sheet view + store sync */
function syncDone() {
  if (!window.Store) return;
  $$('.mdone').forEach(b => { const on = Store.has('done', b.dataset.done); b.setAttribute('aria-pressed', on); b.querySelector('span').textContent = on ? 'Module done' : 'Mark module done'; b.closest('.mod').classList.toggle('isdone', on); });
  const st = Store.get();
  const tp = PHASES.map(p => { const n = p.mods.filter(([c]) => st.done[c]).length; return Math.round(n / p.mods.length * 100); });
  $('#trackprev').innerHTML = PHASES.map((p, i) => `<div class="tp"><span>Phase ${p.n}</span><span class="tb"><i style="width:${tp[i]}%"></i></span><b>${tp[i]}%</b></div>`).join('');
}
document.addEventListener('click', e => { const b = e.target.closest('.mdone'); if (b && window.Store) { Store.toggle('done', b.dataset.done); } });
if (window.Store) { Store.on(syncDone); syncDone(); }
const qt2 = $('#quickTimer'); if (qt2) qt2.addEventListener('click', () => window.Timer && Timer.open());
let trackerMounted = false;
function route() {
  const t = location.hash === '#tracker';
  const tk = $('#tracker');
  $('main').hidden = t; $('.foot').hidden = t; tk.hidden = !t;
  $$('.links a').forEach(a => { if (a.classList.contains('tkl')) a.classList.toggle('on', t); });
  if (t && window.Tracker) { if (!trackerMounted) { Tracker.mount(tk); trackerMounted = true; } Tracker.show(); scrollTo(0, 0); }
  else if (window.Tracker && trackerMounted) Tracker.hide();
}
addEventListener('hashchange', route); route();

/* nav glass bubble: glides to the hovered link, rests on the active one */
{
  const bar = $('.links'), bub = $('.navbub');
  if (bar && bub) {
    let hovering = null;
    const place = el => {
      if (!el) { if (bub.classList.contains('show')) bub.classList.remove('show'); return; }
      bub.style.left = el.offsetLeft + 'px'; bub.style.width = el.offsetWidth + 'px'; if (!bub.classList.contains('show')) bub.classList.add('show');
    };
    const rest = () => place(hovering || bar.querySelector('a.on'));
    bar.addEventListener('pointerover', e => { const a = e.target.closest('a'); if (a && bar.contains(a)) { hovering = a; place(a); } });
    bar.addEventListener('pointerleave', () => { hovering = null; rest(); });
    bar.addEventListener('focusin', e => { const a = e.target.closest('a'); if (a) { hovering = a; place(a); } });
    bar.addEventListener('focusout', () => { hovering = null; rest(); });
    new MutationObserver(ms => { if (!hovering && ms.some(m => m.target !== bub)) rest(); }).observe(bar, { subtree: true, attributes: true, attributeFilter: ['class'] });
    addEventListener('resize', rest); rest();
  }
}
}
