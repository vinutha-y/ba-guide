/* Tracker: the track sheet. Dashboard + checklists + session log.
   window.Tracker = { mount(el), show(), hide() }. Reads/writes only through Store. No libraries. */
(() => {
  const D = window.DATA || {};
  const MODS = D.mods || {};
  const YT = D.yt || { videos: [], interview_qa: [] };
  const EX = D.extra || { papers: [] };
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safeUrl = u => /^https?:\/\//i.test(u || '') ? esc(u) : '#';
  const ytu = id => 'https://www.youtube.com/watch?v=' + encodeURIComponent(id);

  const PHASES = [
    { n: 1, title: 'Foundations', mods: [['M01', 'What a Business Analyst actually does'], ['M02', 'The BACCM six core concepts'], ['M03', 'The Business Analysis Standard — Domains 1 to 3'], ['M04', 'SDLC, Waterfall and Agile']] },
    { n: 2, title: 'Requirements', mods: [['M05', 'Elicitation techniques'], ['M06', 'Requirement types and the Need domain'], ['M07', 'Prioritisation — MoSCoW, Kano, SMART'], ['M08', 'Requirements validation and change']] },
    { n: 3, title: 'Documentation', mods: [['M09', 'BRD, FRD and SRS'], ['M10', 'User stories and acceptance criteria'], ['M11', 'Use cases and the traceability matrix'], ['M12', 'Solution and Value domains']] },
    { n: 4, title: 'Process modelling', mods: [['M13', 'As-Is and To-Be mapping'], ['M14', 'Swimlanes, flows and BPMN basics'], ['M15', 'Stakeholder and Context domains']] },
    { n: 5, title: 'The data tools', mods: [['M16', 'Excel for business analysts'], ['M17', 'SQL that answers business questions'], ['M18', 'Power BI, Power Query and basic DAX'], ['M19', 'Dashboards and data storytelling']] },
    { n: 6, title: 'Delivery', mods: [['M20', 'Agile in practice — Scrum, Jira, Confluence'], ['M21', 'Testing and UAT for BAs'], ['M22', 'The 20 examinable BABOK techniques'], ['M23', 'The 29 underlying competencies']] },
    { n: 7, title: 'Proof', mods: [['M24', 'The end-to-end portfolio project'], ['M25', 'Interviews, resume and applications']] }
  ];
  const PROJ = [
    { k: 'map', t: 'Map a real process end to end' },
    { k: 'brd', t: 'Write a full BRD' },
    { k: 'backlog', t: 'Turn it into a backlog' },
    { k: 'dashboard', t: 'Build a Power BI dashboard' },
    { k: 'sql', t: 'Answer ten business questions in SQL' },
    { k: 'uat', t: 'Write a UAT test plan and run it' },
    { k: 'portfolio', t: 'Publish the portfolio write-up' }
  ];
  const ALLMODS = PHASES.flatMap(p => p.mods.map(([c, t]) => ({ c, t, p: p.n })));
  const MOD_PHASE = Object.fromEntries(ALLMODS.map(m => [m.c, m.p]));
  const MOD_TITLE = Object.fromEntries(ALLMODS.map(m => [m.c, m.t]));
  const TYPE_GROUP = { video: 'video', playlist: 'video', blog: 'reading', docs: 'reading', book: 'reading', interactive: 'reading', tool: 'reading', course: 'course', repo: 'code', paper: 'paper' };
  const TYPES = [['video', 'Video'], ['reading', 'Reading'], ['course', 'Course'], ['code', 'Code'], ['paper', 'Paper']];

  /* colours: fixed palette. Phase ramp runs cobalt to lime; it is ordinal, so identity is always
     backed by a P1..P7 label, legend and tooltip (never colour alone). Contrast >= 3:1 on #241709. */
  const LIME = '#C8792C', COB = '#5B4632', COB2 = '#A8794A', TEAL = '#D79A4E', ICE = '#F4D9A0', SLATE = '#8F7D63';
  const RAMP = ['#6B5238', '#8A6640', '#A87B44', '#C8792C', '#D79A4E', '#E7BE78', '#F4D9A0'];
  const TYPE_COL = { video: RAMP[3], reading: RAMP[2], course: RAMP[5], code: RAMP[6], paper: '#9C8A70' };
  const HEAT = ['rgba(155,137,112,.14)', '#3A2A1A', '#6B4320', '#A8702F', '#F4D9A0'];

  /* time helpers: day numbers computed from LOCAL calendar dates so DST never skews a day */
  const dayNum = ts => { const d = new Date(ts); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5; };
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const wdIdx = dn => ((dn + 3) % 7 + 7) % 7;
  const dShort = dn => { const d = new Date(dn * 864e5); return MON[d.getUTCMonth()] + ' ' + d.getUTCDate(); };
  const dLong = dn => { const d = new Date(dn * 864e5); return WD[wdIdx(dn)] + ' ' + d.getUTCDate() + ' ' + MON[d.getUTCMonth()] + (d.getUTCFullYear() !== new Date().getFullYear() ? ' ' + d.getUTCFullYear() : ''); };
  const pad = n => String(n).padStart(2, '0');
  const fmtDur = sec => { sec = Math.round(sec); const h = Math.floor(sec / 3600), m = Math.round((sec % 3600) / 60); if (h && m === 60) return (h + 1) + 'h 00m'; return h ? h + 'h ' + pad(m) + 'm' : Math.max(0, m) + 'm'; };
  const fmtMin = m => { m = Math.round(m); return m >= 60 ? Math.floor(m / 60) + 'h ' + pad(m % 60) + 'm' : m + ' min'; };
  const fmtClock = sec => { sec = Math.floor(sec); return pad(Math.floor(sec / 3600)) + ':' + pad(Math.floor(sec % 3600 / 60)) + ':' + pad(sec % 60); };
  const hhmm = ts => { const d = new Date(ts); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  const pct = (a, b) => b ? Math.round(a / b * 100) : 0;

  /* ---------- data derivation ---------- */
  const resList = []; /* every resource: {id, code, type, phase} */
  Object.keys(MODS).forEach(code => (MODS[code].resources || []).forEach(r => resList.push({ id: code + '|' + r.url, code, type: TYPE_GROUP[r.type] || 'reading', phase: MOD_PHASE[code] })));
  const resByMod = {}; resList.forEach(r => (resByMod[r.code] = resByMod[r.code] || []).push(r));

  function derive(st) {
    const S = { st }; const today = dayNum(Date.now()); S.today = today;
    const ss = (st.sessions || []).filter(x => x && x.sec > 0).sort((a, b) => b.start - a.start);
    S.sessions = ss; S.count = ss.length;
    S.totalSec = ss.reduce((a, s) => a + s.sec, 0); S.avgSec = S.count ? S.totalSec / S.count : 0;
    const byDay = {}; const phaseSec = Array(8).fill(0); const hourMin = Array(24).fill(0); S.modSec = {};
    ss.forEach(s => {
      const dn = dayNum(s.start); byDay[dn] = (byDay[dn] || 0) + s.sec;
      const ph = MOD_PHASE[s.module] || 0; phaseSec[ph] += s.sec;
      if (s.module) S.modSec[s.module] = (S.modSec[s.module] || 0) + s.sec;
      const span = Math.max(1, s.end - s.start), k = Math.min(1, s.sec * 1000 / span); let t = s.start;
      while (t < s.end) { const d = new Date(t); const nxt = Math.min(s.end, new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours() + 1).getTime()); hourMin[d.getHours()] += (nxt - t) * k / 60000; t = nxt; }
    });
    S.byDay = byDay; S.phaseSec = phaseSec; S.hourMin = hourMin;
    const days = Object.keys(byDay).map(Number).sort((a, b) => a - b); S.days = days; S.first = days[0];
    let cur = 0, c = byDay[today] ? today : today - 1; while (byDay[c]) { cur++; c--; }
    let longest = 0, run = 0, prev = null; days.forEach(d => { run = prev !== null && d === prev + 1 ? run + 1 : 1; prev = d; longest = Math.max(longest, run); });
    S.streak = cur; S.longest = longest;
    const ws = today - wdIdx(today); const sumR = (a, b) => { let t = 0; for (let d = a; d <= b; d++) t += byDay[d] || 0; return t; };
    S.week = sumR(ws, today); S.lastWeek = sumR(ws - 7, ws - 1);
    /* weekday averages */
    S.wdAvg = Array(7).fill(0); S.wdN = Array(7).fill(0);
    if (S.first !== undefined) { for (let d = S.first; d <= today; d++) { const w = wdIdx(d); S.wdN[w]++; S.wdAvg[w] += (byDay[d] || 0) / 60; } S.wdAvg = S.wdAvg.map((v, i) => S.wdN[i] ? v / S.wdN[i] : 0); }
    /* cumulative hours */
    S.cum = []; if (S.first !== undefined) { let a = 0; for (let d = S.first; d <= today; d++) { a += (byDay[d] || 0) / 3600; S.cum.push({ dn: d, h: a, day: (byDay[d] || 0) / 60 }); } }
    /* progress */
    S.modsDone = ALLMODS.filter(m => st.done[m.c]).length;
    S.resDone = resList.filter(r => st.res[r.id]).length; S.resTotal = resList.length;
    S.vidTotal = (YT.videos || []).length; S.vidDone = (YT.videos || []).filter(v => st.vids[v.id]).length;
    S.ph = PHASES.map(p => { const codes = p.mods.map(m => m[0]); const md = codes.filter(c => st.done[c]).length; const rs = resList.filter(r => r.phase === p.n); const rd = rs.filter(r => st.res[r.id]).length; return { n: p.n, title: p.title, md, mt: codes.length, rd, rt: rs.length, mp: pct(md, codes.length), rp: pct(rd, rs.length) }; });
    S.type = {}; TYPES.forEach(([k]) => S.type[k] = 0); resList.forEach(r => { if (st.res[r.id]) S.type[r.type]++; });
    const cp = S.ph.find(p => p.md < p.mt); S.curPhase = cp ? cp.n : 7; S.allDone = !cp;
    S.modPct = pct(S.modsDone, ALLMODS.length);
    return S;
  }

  /* ---------- tiny svg helpers ---------- */
  const tp = (...lines) => 'data-tip="' + esc(lines.join('\n')) + '"';
  function niceMax(v, n = 4) { if (v <= 0) return n; const raw = v / n, mag = Math.pow(10, Math.floor(Math.log10(raw))); const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw); return step * n; }
  const polar = (cx, cy, r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  function wedge(cx, cy, r0, r1, a0, a1) { const [x0, y0] = polar(cx, cy, r1, a0), [x1, y1] = polar(cx, cy, r1, a1), [x2, y2] = polar(cx, cy, r0, a1), [x3, y3] = polar(cx, cy, r0, a0); const big = a1 - a0 > Math.PI ? 1 : 0; return `M${x0} ${y0}A${r1} ${r1} 0 ${big} 1 ${x1} ${y1}L${x2} ${y2}${r0 > 0 ? `A${r0} ${r0} 0 ${big} 0 ${x3} ${y3}` : `L${cx} ${cy}`}Z`; }
  const topRound = (x, y, w, h, r) => { r = Math.min(r, w / 2, h); return `M${x} ${y + h}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h}Z`; };
  const legendItem = (col, label, val) => `<li><i style="background:${col}"></i><span>${esc(label)}</span><b class="mono">${esc(val)}</b></li>`;

  /* ---------- chart definitions ---------- */
  const emptyMsg = 'Start the timer to log your first session';
  const goalMin = S => Number(S.st.settings && S.st.settings.dailyGoalMin) || 60;
  const noSessions = S => !S.count;

  function goalLine(y, x0, x1) { return `<line class="tk-goal" x1="${x0}" x2="${x1}" y1="${y}" y2="${y}"/>`; }
  const goalLeg = g => `<p class="tk-gleg"><svg width="26" height="8" aria-hidden="true"><line class="tk-goal" x1="0" x2="26" y1="4" y2="4"/></svg>Daily goal, ${g} min</p>`;

  const CHARTS = [
    { key: 'rings', span: 4, h: 'Progress rings',
      title: S => S.modsDone ? `${S.modsDone} of 25 modules done, ${pct(S.resDone, S.resTotal)}% of resources` : 'The roadmap starts at zero, tick your first module',
      draw(w, S) {
        const size = Math.min(w, 220), cx = size / 2, sw = 15, gap = 5;
        const rows = [['Modules', S.modsDone, 25, LIME, `${S.modsDone}/25`], ['Resources', S.resDone, S.resTotal, COB2, `${S.resDone}/${S.resTotal}`], ['Videos', S.vidDone, S.vidTotal, TEAL, `${S.vidDone}/${S.vidTotal}`]];
        let svg = `<svg class="tk-svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="group" aria-label="Progress rings">`;
        rows.forEach(([n, a, b, col, txt], i) => {
          const r = size / 2 - sw / 2 - 2 - i * (sw + gap), C = 2 * Math.PI * r, f = b ? a / b : 0;
          svg += `<circle cx="${cx}" cy="${cx}" r="${r}" fill="none" stroke="rgba(155,137,112,.2)" stroke-width="${sw}"/>`;
          if (f > 0) svg += `<circle cx="${cx}" cy="${cx}" r="${r}" fill="none" stroke="${col}" stroke-width="${sw}" stroke-linecap="round" stroke-dasharray="${Math.max(.1, f * C - 0.01)} ${C}" transform="rotate(-90 ${cx} ${cx})"/>`;
          svg += `<circle cx="${cx}" cy="${cx}" r="${r}" fill="none" stroke="transparent" stroke-width="${sw + 4}" tabindex="0" ${tp(n, `${txt} done (${pct(a, b)}%)`)}/>`;
        });
        svg += `<text class="tk-big" x="${cx}" y="${cx + 2}" text-anchor="middle">${S.modPct}%</text><text class="tk-sm" x="${cx}" y="${cx + 20}" text-anchor="middle">of roadmap</text></svg>`;
        return `<div class="tk-split">${svg}<ul class="tk-leg">${rows.map(([n, a, b, col, txt]) => legendItem(col, n, `${txt} · ${pct(a, b)}%`)).join('')}</ul></div>`;
      } },
    { key: 'phases', span: 8, h: 'Phase progress',
      title: S => { const best = S.ph.slice().sort((a, b) => b.rp - a.rp || b.mp - a.mp)[0]; return best.rp || best.mp ? `Phase ${best.n} is furthest along: ${best.rp}% of its resources` : 'No phase started yet, pick Phase 1'; },
      draw(w, S) {
        const rows = S.ph.map(p => `<div class="tk-pb"><div class="tk-pbl"><i style="background:${RAMP[p.n - 1]}"></i><span><b class="mono">P${p.n}</b> ${esc(p.title)}</span></div>
          <div class="tk-pbb"><div class="tk-bar" tabindex="0" ${tp(`Phase ${p.n}: ${p.title}`, `Modules ${p.md}/${p.mt} (${p.mp}%)`)}><i style="width:${p.mp}%;background:${LIME}"></i></div><span class="mono">${p.md}/${p.mt}</span></div>
          <div class="tk-pbb"><div class="tk-bar" tabindex="0" ${tp(`Phase ${p.n}: ${p.title}`, `Resources ${p.rd}/${p.rt} (${p.rp}%)`)}><i style="width:${p.rp}%;background:${COB2}"></i></div><span class="mono">${p.rd}/${p.rt}</span></div></div>`).join('');
        return `<ul class="tk-leg tk-leg-row"><li><i style="background:${LIME}"></i><span>Modules done</span></li><li><i style="background:${COB2}"></i><span>Resources done</span></li></ul><div class="tk-pbs">${rows}</div>`;
      } },
    { key: 'donut', span: 4, h: 'Study time by phase', empty: noSessions,
      title: S => { let bi = 0; S.phaseSec.forEach((v, i) => { if (v > S.phaseSec[bi]) bi = i; }); return bi ? `Most study time went to Phase ${bi}: ${fmtDur(S.phaseSec[bi])}` : `${fmtDur(S.phaseSec[0])} logged, not yet tied to a module`; },
      draw(w, S) {
        const size = Math.min(w, 190), cx = size / 2, sw = 26, r = size / 2 - sw / 2 - 2, C = 2 * Math.PI * r, tot = S.totalSec;
        const parts = []; for (let i = 1; i <= 7; i++) if (S.phaseSec[i] > 0) parts.push({ n: 'Phase ' + i + ': ' + PHASES[i - 1].title, short: 'P' + i, col: RAMP[i - 1], v: S.phaseSec[i] });
        if (S.phaseSec[0] > 0) parts.push({ n: 'Unassigned', short: '', col: SLATE, v: S.phaseSec[0] });
        let acc = 0, svg = `<svg class="tk-svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="group" aria-label="Study time by phase">`;
        parts.forEach(p => { const f = p.v / tot, gp = parts.length > 1 ? 2 : 0; svg += `<circle cx="${cx}" cy="${cx}" r="${r}" fill="none" stroke="${p.col}" stroke-width="${sw}" stroke-dasharray="${Math.max(.1, f * C - gp)} ${C}" stroke-dashoffset="${-acc * C}" transform="rotate(-90 ${cx} ${cx})" tabindex="0" ${tp(p.n, `${fmtDur(p.v)} · ${pct(p.v, tot)}% of study time`)}/>`; acc += f; });
        svg += `<text class="tk-big" x="${cx}" y="${cx + 2}" text-anchor="middle">${(tot / 3600).toFixed(1)}</text><text class="tk-sm" x="${cx}" y="${cx + 19}" text-anchor="middle">hours</text></svg>`;
        return `<div class="tk-split">${svg}<ul class="tk-leg">${parts.map(p => legendItem(p.col, p.short ? p.short + ' ' + PHASES[+p.short.slice(1) - 1].title : 'Unassigned', pct(p.v, tot) + '%')).join('')}</ul></div>`;
      } },
    { key: 'pie', span: 4, h: 'Resources by type', empty: S => !S.resDone, emptyMsg: 'Tick a resource in the checklist and it shows up here',
      title: S => { const top = TYPES.slice().sort((a, b) => S.type[b[0]] - S.type[a[0]])[0]; return `${top[1]} leads: ${S.type[top[0]]} of ${S.resDone} finished resources`; },
      draw(w, S) {
        const size = Math.min(w, 190), cx = size / 2, r = size / 2 - 2, tot = S.resDone;
        const parts = TYPES.filter(([k]) => S.type[k] > 0);
        let svg = `<svg class="tk-svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="group" aria-label="Completed resources by type">`;
        if (parts.length === 1) svg += `<circle cx="${cx}" cy="${cx}" r="${r}" fill="${TYPE_COL[parts[0][0]]}" tabindex="0" ${tp(parts[0][1], `${S.type[parts[0][0]]} done · 100%`)}/>`;
        else { let a = -Math.PI / 2; parts.forEach(([k, n]) => { const f = S.type[k] / tot, a1 = a + f * 2 * Math.PI; svg += `<path d="${wedge(cx, cx, 0, r, a, a1)}" fill="${TYPE_COL[k]}" stroke="rgba(28,18,9,.45)" stroke-width="1.5" tabindex="0" ${tp(n, `${S.type[k]} done · ${pct(S.type[k], tot)}%`)}/>`; a = a1; }); }
        svg += '</svg>';
        return `<div class="tk-split">${svg}<ul class="tk-leg">${TYPES.map(([k, n]) => legendItem(TYPE_COL[k], n, `${S.type[k]} · ${pct(S.type[k], tot)}%`)).join('')}</ul></div>`;
      } },
    { key: 'clock', span: 4, h: 'When you study', empty: noSessions,
      title: S => { let b = 0; S.hourMin.forEach((v, i) => { if (v > S.hourMin[b]) b = i; }); return `You study most around ${pad(b)}:00`; },
      draw(w, S) {
        const size = Math.min(w, 260), cx = size / 2, rmax = size / 2 - 20, r0 = size * .24, mx = Math.max(...S.hourMin, 1); let pk = 0; S.hourMin.forEach((v, i) => { if (v > S.hourMin[pk]) pk = i; });
        let svg = `<svg class="tk-svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="group" aria-label="Minutes studied by hour of day">`;
        [.5, 1].forEach(f => svg += `<circle cx="${cx}" cy="${cx}" r="${r0 + (rmax - r0) * f}" fill="none" stroke="rgba(155,137,112,.2)" ${f < 1 ? 'stroke-dasharray="2 4"' : ''}/>`);
        S.hourMin.forEach((m, h) => { const a0 = -Math.PI / 2 + h * Math.PI / 12 + .03, a1 = a0 + Math.PI / 12 - .06, len = m > 0 ? Math.max(3, (rmax - r0) * m / mx) : 2;
          svg += `<path d="${wedge(cx, cx, r0, r0 + len, a0, a1)}" fill="${m > 0 ? (h === pk ? ICE : COB2) : 'rgba(155,137,112,.25)'}" tabindex="0" ${tp(`${pad(h)}:00 to ${pad((h + 1) % 24)}:00`, m > 0 ? fmtMin(m) + ' studied in total' : 'No study')}/>`; });
        [[0, '00'], [6, '06'], [12, '12'], [18, '18']].forEach(([h, t]) => { const [x, y] = polar(cx, cx, rmax + 11, -Math.PI / 2 + h * Math.PI / 12); svg += `<text class="tk-sm" x="${x}" y="${y + 4}" text-anchor="middle">${t}</text>`; });
        svg += `<text class="tk-sm" x="${cx}" y="${cx - 4}" text-anchor="middle">Peak</text><text class="tk-big tk-bs" x="${cx}" y="${cx + 15}" text-anchor="middle">${pad(pk)}:00</text></svg>`;
        return `<div class="tk-center">${svg}</div>`;
      } },
    { key: 'cols', span: 8, h: 'Last 30 days', empty: noSessions,
      title: S => { let hit = 0; const g = goalMin(S) * 60; for (let i = 0; i < 30; i++) if ((S.byDay[S.today - i] || 0) >= g) hit++; return `You hit your ${goalMin(S)}-minute goal on ${hit} of the last 30 days`; },
      draw(w, S) {
        const H = 230, L = 36, B = 24, T = 12, R = 6, pw = w - L - R, ph = H - B - T, goal = goalMin(S);
        const vals = []; for (let i = 29; i >= 0; i--) vals.push({ dn: S.today - i, m: (S.byDay[S.today - i] || 0) / 60 });
        const mx = niceMax(Math.max(goal * 1.1, ...vals.map(v => v.m))), y = v => T + ph - v / mx * ph, band = pw / 30, bw = Math.min(16, band * .66);
        let svg = `<svg class="tk-svg" width="${w}" height="${H}" viewBox="0 0 ${w} ${H}" role="group" aria-label="Minutes studied per day, last 30 days">`;
        for (let k = 0; k <= 4; k++) { const v = mx / 4 * k; svg += `<line class="tk-grid" x1="${L}" x2="${w - R}" y1="${y(v)}" y2="${y(v)}"/><text class="tk-sm" x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${Math.round(v)}</text>`; }
        vals.forEach((v, i) => { const x = L + i * band, bx = x + (band - bw) / 2, isT = v.dn === S.today, bh = v.m / mx * ph;
          if (v.m > 0) svg += `<path d="${topRound(bx, y(v.m), bw, bh, 4)}" fill="${isT ? LIME : COB2}"/>`;
          svg += `<rect x="${x}" y="${T}" width="${band}" height="${ph}" fill="transparent" tabindex="0" ${tp(dLong(v.dn) + (isT ? ' (today)' : ''), v.m > 0 ? fmtMin(v.m) + (v.m >= goal ? ' · goal met' : '') : 'No study')}/>`;
          if ((29 - i) % (w < 520 ? 7 : 5) === 0) svg += `<text class="tk-sm" x="${i === 29 ? w - R : x + band / 2}" y="${H - 6}" text-anchor="${i === 29 ? 'end' : 'middle'}">${i === 29 ? 'Today' : dShort(v.dn)}</text>`; });
        svg += goalLine(y(goal), L, w - R) + '</svg>';
        return svg + goalLeg(goal);
      } },
    { key: 'wd', span: 4, h: 'Weekday rhythm', empty: noSessions,
      title: S => { let b = 0; S.wdAvg.forEach((v, i) => { if (v > S.wdAvg[b]) b = i; }); return `${WD[b]} is your strongest day, averaging ${fmtMin(S.wdAvg[b])}`; },
      draw(w, S) {
        const H = 230, L = 6, B = 24, T = 24, pw = w - L - 6, ph = H - B - T, goal = goalMin(S), mx = niceMax(Math.max(goal * 1.1, ...S.wdAvg), 4), y = v => T + ph - v / mx * ph, band = pw / 7, bw = Math.min(26, band * .6);
        let svg = `<svg class="tk-svg" width="${w}" height="${H}" viewBox="0 0 ${w} ${H}" role="group" aria-label="Average minutes by weekday">`;
        svg += `<line class="tk-grid" x1="${L}" x2="${w - 6}" y1="${y(0)}" y2="${y(0)}"/>`;
        S.wdAvg.forEach((v, i) => { const x = L + i * band, bx = x + (band - bw) / 2, bh = v / mx * ph;
          if (v > .5) svg += `<path d="${topRound(bx, y(v), bw, bh, 4)}" fill="${COB2}"/><text class="tk-sm tk-val" x="${x + band / 2}" y="${y(v) - 5}" text-anchor="middle">${Math.round(v)}</text>`;
          svg += `<rect x="${x}" y="${T - 14}" width="${band}" height="${ph + 14}" fill="transparent" tabindex="0" ${tp(WD[i] + ' average', fmtMin(v) + ' per ' + WD[i], `over ${S.wdN[i]} ${WD[i]}s`)}/><text class="tk-sm" x="${x + band / 2}" y="${H - 6}" text-anchor="middle">${WD[i]}</text>`; });
        svg += goalLine(y(goal), L, w - 6) + '</svg>';
        return svg + goalLeg(goal);
      } },
    { key: 'heat', span: 12, h: 'Last 26 weeks', empty: noSessions,
      title: S => { let n = 0; for (let i = 0; i < 182; i++) if (S.byDay[S.today - i]) n++; return `You studied on ${n} of the last 182 days`; },
      draw(w, S) {
        const L = 32, T = 22, avail = w - L - 4, step = Math.min(36, avail / 26), cell = Math.max(7, step - 3), goal = goalMin(S) * 60;
        const ws = S.today - wdIdx(S.today) - 25 * 7, H = T + 7 * step + 2;
        const lvl = s => !s ? 0 : s < goal * .5 ? 1 : s < goal ? 2 : s < goal * 1.5 ? 3 : 4;
        let svg = `<svg class="tk-svg" width="${L + 26 * step}" height="${H}" viewBox="0 0 ${L + 26 * step} ${H}" role="group" aria-label="Study minutes per day, last 26 weeks" data-hstep="7">`;
        [[0, 'Mon'], [2, 'Wed'], [4, 'Fri']].forEach(([r, t]) => svg += `<text class="tk-sm" x="0" y="${T + r * step + cell / 2 + 4}">${t}</text>`);
        let lastM = -1, lastX = -99;
        for (let c = 0; c < 26; c++) {
          const d0 = ws + c * 7, mo = new Date(d0 * 864e5).getUTCMonth(), x = L + c * step;
          if (mo !== lastM) { if (x - lastX >= 30) { svg += `<text class="tk-sm" x="${x}" y="12">${MON[mo]}</text>`; lastX = x; } lastM = mo; }
          for (let r = 0; r < 7; r++) { const dn = d0 + r; if (dn > S.today) break; const s = S.byDay[dn] || 0, isT = dn === S.today;
            svg += `<rect x="${x}" y="${T + r * step}" width="${cell}" height="${cell}" rx="${Math.min(4, cell / 4)}" fill="${HEAT[lvl(s)]}" ${isT ? `stroke="${LIME}" stroke-width="2"` : ''} tabindex="0" ${tp(dLong(dn) + (isT ? ' (today)' : ''), s ? fmtMin(s / 60) + ' studied' : 'No study')}/>`; }
        }
        svg += '</svg>';
        const leg = `<div class="tk-heatleg"><span>Less</span>${HEAT.map(c => `<i style="background:${c}"></i>`).join('')}<span>More</span><em>Steps are relative to your ${goalMin(S)}-minute goal. Lime outline marks today.</em></div>`;
        return `<div class="tk-heatwrap">${svg}</div>${leg}`;
      } },
    { key: 'line', span: 7, h: 'Cumulative hours', empty: noSessions,
      title: S => `${(S.totalSec / 3600).toFixed(1)} hours logged since ${S.first !== undefined ? dShort(S.first) : 'day one'}`,
      draw(w, S) {
        const H = 300, L = 38, B = 26, T = 14, R = 12, pw = w - L - R, ph = H - B - T; S._lw = { L, R, T, ph, pw, w, H };
        const x0 = Math.min(S.first, S.today - 6), span = S.today - x0, mx = niceMax(S.totalSec / 3600 * 1.02, 4);
        const X = dn => L + (dn - x0) / span * pw, Y = h => T + ph - h / mx * ph; S._lx = { x0, span, X, Y };
        const pts = S.cum.map(p => `${X(p.dn).toFixed(1)} ${Y(p.h).toFixed(1)}`);
        let svg = `<svg class="tk-svg" width="${w}" height="${H}" viewBox="0 0 ${w} ${H}" role="group" aria-label="Cumulative hours over time"><defs><linearGradient id="tkag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${COB2}" stop-opacity=".55"/><stop offset="1" stop-color="${COB}" stop-opacity="0"/></linearGradient></defs>`;
        for (let k = 0; k <= 4; k++) { const v = mx / 4 * k; svg += `<line class="tk-grid" x1="${L}" x2="${w - R}" y1="${Y(v)}" y2="${Y(v)}"/><text class="tk-sm" x="${L - 6}" y="${Y(v) + 4}" text-anchor="end">${+v.toFixed(1)}h</text>`; }
        const nt = w < 520 ? 3 : 5; for (let k = 0; k < nt; k++) { const dn = Math.round(x0 + span * k / (nt - 1)); svg += `<text class="tk-sm" x="${X(dn)}" y="${H - 6}" text-anchor="${k === 0 ? 'start' : k === nt - 1 ? 'end' : 'middle'}">${k === nt - 1 ? 'Today' : dShort(dn)}</text>`; }
        svg += `<path d="M${X(S.cum[0].dn)} ${Y(0)}L${pts.join('L')}L${X(S.today)} ${Y(0)}Z" fill="url(#tkag)"/><polyline points="${pts.join(' ')}" fill="none" stroke="${LIME}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
        const lp = S.cum[S.cum.length - 1]; svg += `<circle cx="${X(lp.dn)}" cy="${Y(lp.h)}" r="5" fill="${LIME}" stroke="rgba(28,18,9,.45)" stroke-width="1.5"/>`;
        svg += `<g class="tk-xh" style="display:none"><line class="tk-grid" y1="${T}" y2="${T + ph}"/><circle r="5" fill="${LIME}" stroke="rgba(28,18,9,.45)" stroke-width="1.5"/></g><rect class="tk-ov" x="${L}" y="${T}" width="${pw}" height="${ph}" fill="transparent" tabindex="0" aria-label="Cumulative hours, use arrow keys to inspect days"/></svg>`;
        return svg;
      },
      after(body, S) {
        const svg = body.querySelector('svg'), ov = svg.querySelector('.tk-ov'), g = svg.querySelector('.tk-xh'); if (!ov) return;
        const { X, Y, x0, span } = S._lx, { L, pw } = S._lw; let idx = S.cum.length - 1;
        const at = i => { idx = Math.max(0, Math.min(S.cum.length - 1, i)); const p = S.cum[idx], x = X(p.dn), y = Y(p.h); g.style.display = ""; g.querySelector('line').setAttribute('x1', x); g.querySelector('line').setAttribute('x2', x); const c = g.querySelector('circle'); c.setAttribute('cx', x); c.setAttribute('cy', y);
          const r = svg.getBoundingClientRect(); window.__tkTip(`<b>${esc(dLong(p.dn))}</b><br>${p.h.toFixed(1)} h total<br>${p.day ? fmtMin(p.day) + ' that day' : 'No study that day'}`, r.left + x, r.top + y - 8); };
        ov.addEventListener('pointermove', e => { const r = svg.getBoundingClientRect(); const dn = Math.round(x0 + (e.clientX - r.left - L) / pw * span); at(dn - S.cum[0].dn); });
        ov.addEventListener('pointerleave', () => { g.style.display = "none"; window.__tkTip(null); });
        ov.addEventListener('focus', () => at(idx)); ov.addEventListener('blur', () => { g.style.display = "none"; window.__tkTip(null); });
        ov.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') { at(idx - 1); e.preventDefault(); } else if (e.key === 'ArrowRight') { at(idx + 1); e.preventDefault(); } });
      } },
    { key: 'radar', span: 5, h: 'Phase coverage', empty: S => !S.modsDone && !S.resDone, emptyMsg: 'Tick modules or resources to draw your coverage',
      title: S => { const best = S.ph.slice().sort((a, b) => b.rp - a.rp)[0]; const un = S.ph.filter(p => !p.rp && !p.mp).length; return `Phase ${best.n} leads at ${best.rp}%${un ? `, ${un} phase${un > 1 ? 's' : ''} not started` : ''}`; },
      draw(w, S) {
        const size = Math.min(w, 320), cx = size / 2, R = size / 2 - 30, n = 7, ang = i => -Math.PI / 2 + i * 2 * Math.PI / n;
        const poly = (arr, f) => arr.map((v, i) => polar(cx, cx, R * v / 100, ang(i)).join(',')).join(' ');
        let svg = `<svg class="tk-svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="group" aria-label="Percent done per phase">`;
        [25, 50, 75, 100].forEach(f => svg += `<polygon points="${poly(Array(7).fill(f))}" fill="none" stroke="rgba(155,137,112,.22)"/>`);
        for (let i = 0; i < n; i++) { const [x, y] = polar(cx, cx, R, ang(i)); svg += `<line class="tk-grid" x1="${cx}" y1="${cx}" x2="${x}" y2="${y}"/>`; const [lx, ly] = polar(cx, cx, R + 16, ang(i)); svg += `<text class="tk-sm" x="${lx}" y="${ly + 4}" text-anchor="middle">P${i + 1}</text>`; }
        svg += `<text class="tk-sm" x="${cx + 4}" y="${cx - R * .5 + 3}">50%</text>`;
        const mp = S.ph.map(p => p.mp), rp = S.ph.map(p => p.rp);
        svg += `<polygon points="${poly(rp)}" fill="rgba(200,121,44,.22)" stroke="${COB2}" stroke-width="2" stroke-linejoin="round"/><polygon points="${poly(mp)}" fill="rgba(200,121,44,.12)" stroke="${LIME}" stroke-width="2" stroke-linejoin="round"/>`;
        S.ph.forEach((p, i) => { const [x1, y1] = polar(cx, cx, R * p.mp / 100, ang(i)), [x2, y2] = polar(cx, cx, R * p.rp / 100, ang(i));
          svg += `<circle cx="${x2}" cy="${y2}" r="4.5" fill="${COB2}" stroke="rgba(28,18,9,.45)" stroke-width="1.5" tabindex="0" ${tp(`Phase ${p.n}: ${p.title}`, `Resources ${p.rd}/${p.rt} (${p.rp}%)`)}/><circle cx="${x1}" cy="${y1}" r="4.5" fill="${LIME}" stroke="rgba(28,18,9,.45)" stroke-width="1.5" tabindex="0" ${tp(`Phase ${p.n}: ${p.title}`, `Modules ${p.md}/${p.mt} (${p.mp}%)`)}/>`; });
        svg += '</svg>';
        return `<div class="tk-center">${svg}</div><ul class="tk-leg tk-leg-row"><li><i style="background:${LIME}"></i><span>Modules done</span></li><li><i style="background:${COB2}"></i><span>Resources done</span></li></ul>`;
      } }
  ];

  /* ---------- demo data ---------- */
  function demoData() {
    let seed = 20261203; const rnd = () => (seed = seed * 16807 % 2147483647, (seed - 1) / 2147483646);
    const now = Date.now(), DAY = 864e5;
    const st = { version: 1, done: {}, res: {}, vids: {}, qa: {}, papers: {}, projects: {}, notes: {}, sessions: [], running: null, settings: Object.assign({}, Store.get().settings) };
    let gap = 0;
    for (let d = 89; d >= 0; d--) {
      if (d >= 6) { if (gap > 0) { gap--; continue; } if (rnd() < .1) { gap = 1 + Math.floor(rnd() * 3); continue; } if (rnd() < .14) continue; }
      const m = new Date(); m.setHours(0, 0, 0, 0); m.setDate(m.getDate() - d);
      const wk = m.getDay() === 0 || m.getDay() === 6, n = rnd() < .3 ? 2 : (rnd() < .06 ? 3 : 1);
      for (let k = 0; k < n; k++) {
        const dur = 25 + Math.floor(rnd() * 66), h = wk ? 9 + Math.floor(rnd() * 8) : (rnd() < .66 ? 19 + Math.floor(rnd() * 4) : 6 + Math.floor(rnd() * 3));
        const s0 = new Date(m); s0.setHours(h + k * 0, Math.floor(rnd() * 50)); let start = s0.getTime() + k * 3 * 36e5;
        if (start + dur * 6e4 > now) start = now - dur * 6e4 - 5 * 6e4 - k * 2 * 36e5;
        const mi = Math.min(25, 1 + Math.floor((89 - d) / 90 * 10));
        st.sessions.push({ id: 'd' + d + '_' + k, start, end: start + dur * 6e4, sec: dur * 60, module: rnd() < .12 ? null : 'M' + pad(mi) });
      }
    }
    ALLMODS.forEach((m, i) => { const idx = i + 1; if (idx <= 8) st.done[m.c] = now - (9 - idx) * 7 * DAY;
      const list = resByMod[m.c] || []; const take = idx <= 8 ? list.length : idx === 9 ? Math.ceil(list.length / 2) : idx === 10 ? Math.ceil(list.length / 3) : 0; list.slice(0, take).forEach((r, j) => st.res[r.id] = now - (10 - idx) * 5 * DAY - j * 36e5); });
    (YT.videos || []).slice(0, 12).forEach((v, i) => st.vids[v.id] = now - i * DAY);
    for (let i = 0; i < 6; i++) st.qa['q' + i] = now - i * DAY;
    (EX.papers || []).slice(0, 5).forEach((p, i) => st.papers[p.url] = now - i * 2 * DAY);
    st.projects.tiny = now - 40 * DAY; st.projects.kv = now - 12 * DAY;
    st.notes.M06 = 'A stated want is not a need. Ask why three times before writing it down.';
    st.notes.M10 = 'Read the block manager first, then the scheduler loop.';
    return st;
  }

  /* ---------- the view ---------- */
  let root = null, glass = null, shown = false, built = false, selMod = null, tab = 'modules', vidSeries = 'All', logLimit = 15, confirmId = null, tickTimer = null, noteTimer = null, pendingNote = null, ro = null;
  const unsub = [];
  let tipEl = null;

  window.__tkTip = (html, x, y) => { if (!tipEl) return; if (html == null) { tipEl.hidden = true; return; } tipEl.innerHTML = html; tipEl.hidden = false; placeTip(x, y); };
  function placeTip(x, y) { const r = tipEl.getBoundingClientRect(); let L = x - r.width / 2, T = y - r.height - 12; if (T < 6) T = y + 22; L = Math.max(6, Math.min(innerWidth - r.width - 6, L)); tipEl.style.left = L + 'px'; tipEl.style.top = T + 'px'; }
  const tipHtml = s => { const p = s.split('\n'); return `<b>${esc(p[0])}</b>` + p.slice(1).map(l => '<br>' + esc(l)).join(''); };

  const firstUndone = () => { const st = Store.get(); const m = ALLMODS.find(m => !st.done[m.c]); return (m || ALLMODS[0]).c; };
  function openTimer(code) { if (window.Timer && Timer.open) Timer.open(code || selMod || undefined); }

  function skeleton() {
    const chartCards = CHARTS.map(c => `<section class="tk-card lg tk-c${c.span}" data-chart="${c.key}" aria-labelledby="tkt-${c.key}"><p class="tk-eyebrow">${esc(c.h)}</p><h3 id="tkt-${c.key}" class="tk-ct"></h3><div class="tk-body" data-body></div></section>`).join('');
    root.innerHTML = `<div class="tk-wrap">
      <div class="tk-banner" data-demo-banner hidden role="status"><span><b>Showing sample data</b> <em>Generated in memory, your own data is untouched.</em></span><button type="button" class="tk-btn tk-btn-sm" data-act="demo-off">Back to my data</button></div>
      <header class="tk-head"><div class="tk-headtxt"><p class="tk-eyebrow">Progress</p><h2 class="tk-h2">Track sheet</h2><p class="tk-status" data-status></p></div>
        <div class="tk-headact" data-headact></div></header>
      <div class="tk-tiles" data-tiles></div>
      <div class="tk-charts" data-charts>${chartCards}</div>
      <section class="tk-card lg tk-panel" aria-labelledby="tk-chk-h"><div class="tk-phead"><div><p class="tk-eyebrow">Checklists</p><h3 id="tk-chk-h" class="tk-h3">Tick things off as you go</h3></div></div>
        <div class="tk-tabs" role="tablist" aria-label="Checklists" data-tabs></div><div class="tk-tabpanel" role="tabpanel" data-panel tabindex="-1"></div></section>
      <section class="tk-card lg tk-panel" aria-labelledby="tk-log-h"><div class="tk-phead"><div><p class="tk-eyebrow">Session log</p><h3 id="tk-log-h" class="tk-h3">Every session the timer has recorded</h3></div></div><div data-log></div></section>
      <section class="tk-card lg tk-panel tk-data" aria-labelledby="tk-data-h"><div class="tk-phead"><div><p class="tk-eyebrow">Data</p><h3 id="tk-data-h" class="tk-h3">Preview with sample data</h3><p class="tk-note">See what the sheet looks like after three months of study. Sample data lives in memory only and never touches your real sessions or ticks.</p></div>
        <button type="button" class="tk-switch" role="switch" aria-checked="false" data-act="demo-toggle"><span class="tk-knob"></span><span class="sr">Preview with sample data</span></button></div></section>
    </div><div class="tk-tip" hidden role="tooltip"></div>`;
    tipEl = root.querySelector('.tk-tip');
  }

  /* header */
  function renderHead(S) {
    const st = S.st;
    root.querySelector('[data-status]').textContent = `${S.allDone ? 'Roadmap complete' : 'Phase ' + S.curPhase} · ${S.modPct}% of the roadmap · ${S.streak ? S.streak + '-day streak' : 'no streak yet'}`;
    const box = root.querySelector('[data-headact]'), r = st.running;
    if (r) {
      box.innerHTML = `<button type="button" class="tk-pill" data-act="open-timer" data-mod="${esc(r.module || '')}"><i class="tk-live"></i><span data-pilltxt></span><b>Open timer</b></button>`;
      pillTick();
    } else {
      box.innerHTML = `<label class="tk-sel"><span class="sr">Module to study</span><select data-sel>${PHASES.map(p => `<optgroup label="Phase ${p.n}: ${esc(p.title)}">${p.mods.map(([c, t]) => `<option value="${c}" ${c === selMod ? 'selected' : ''}>${c} · ${esc(t)}</option>`).join('')}</optgroup>`).join('')}</select></label><button type="button" class="tk-btn tk-btn-big" data-act="start-timer"><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12-7.5z" fill="currentColor"/></svg>Start timer</button>`;
    }
    root.querySelector('[data-demo-banner]').hidden = !Store.isDemo();
    const sw = root.querySelector('[data-act=demo-toggle]'); sw.setAttribute('aria-checked', Store.isDemo() ? 'true' : 'false');
  }
  function pillTick() {
    const t = root && root.querySelector('[data-pilltxt]'); if (!t) return; const r = Store.get().running; if (!r) return;
    t.textContent = `${r.paused ? 'Paused' : 'Studying'}${r.module ? ' ' + r.module : ''} · ${fmtClock(Store.timerElapsed())}`;
  }

  /* tiles */
  function renderTiles(S) {
    const dlt = S.week - S.lastWeek, up = dlt >= 0;
    const delta = S.lastWeek ? `${up ? '+' : '-'}${fmtDur(Math.abs(dlt))} (${up ? '+' : '-'}${Math.round(Math.abs(dlt) / S.lastWeek * 100)}%) vs last week` : S.week ? 'Nothing logged last week' : 'No sessions yet this week';
    const tiles = [
      ['Total studied', (S.totalSec / 3600).toFixed(1), 'hours', `across ${S.days.length} day${S.days.length === 1 ? '' : 's'}`],
      ['Current streak', S.streak, S.streak === 1 ? 'day' : 'days', `Longest ${S.longest} day${S.longest === 1 ? '' : 's'}`],
      ['This week', fmtDur(S.week), '', `<span class="${S.lastWeek && dlt !== 0 ? (up ? 'tk-up' : 'tk-dn') : ''}">${S.lastWeek && dlt !== 0 ? (up ? '&#9650; ' : '&#9660; ') : ''}${esc(delta)}</span>`],
      ['Sessions', S.count, '', S.count ? `${fmtDur(S.avgSec)} on average` : 'Average appears after one'],
      ['Modules done', S.modsDone, '/ 25', `<span class="tk-mini"><i style="width:${S.modPct}%"></i></span>`],
      ['Resources done', S.resDone, '/ ' + S.resTotal, `<span class="tk-mini"><i style="width:${pct(S.resDone, S.resTotal)}%"></i></span>`]
    ];
    root.querySelector('[data-tiles]').innerHTML = tiles.map(([l, v, u, s]) => `<div class="tk-tile lg"><p class="tk-tl">${esc(l)}</p><p class="tk-tv"><b class="mono">${esc(v)}</b>${u ? `<span>${esc(u)}</span>` : ''}</p><p class="tk-ts">${s}</p></div>`).join('');
  }

  /* charts */
  const cstate = {}; /* key -> {body, w} */
  let lastS = null;
  function renderChart(c, S) {
    const card = root.querySelector(`[data-chart="${c.key}"]`); if (!card) return; const body = card.querySelector('[data-body]');
    card.querySelector('.tk-ct').textContent = c.title(S);
    const w = Math.floor(body.clientWidth); if (w < 40) return; cstate[c.key] = w;
    if (c.empty && c.empty(S)) { body.innerHTML = `<div class="tk-empty"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg><p>${esc(c.emptyMsg || emptyMsg)}</p></div>`; card.classList.add('tk-isempty'); return; }
    card.classList.remove('tk-isempty');
    body.innerHTML = c.draw(w, S); if (c.after) c.after(body, S); rove(body);
  }
  function renderCharts(S) { CHARTS.forEach(c => renderChart(c, S)); }
  function rove(body) {
    const items = [...body.querySelectorAll('[tabindex="0"][data-tip]')]; items.forEach((e, i) => e.setAttribute('tabindex', i ? '-1' : '0'));
    body.onkeydown = e => { const t = e.target; const i = items.indexOf(t); if (i < 0) return; const hs = +((t.closest('[data-hstep]') || {}).dataset ? t.closest('[data-hstep]').dataset.hstep : 1) || 1; let n = -1;
      if (e.key === 'ArrowRight') n = i + hs; else if (e.key === 'ArrowLeft') n = i - hs; else if (e.key === 'ArrowDown') n = i + 1; else if (e.key === 'ArrowUp') n = i - 1; if (n < 0 || n >= items.length) return; e.preventDefault(); items[i].setAttribute('tabindex', '-1'); items[n].setAttribute('tabindex', '0'); items[n].focus(); };
  }

  /* checklists */
  const chk = (kind, id, label) => `<label class="tk-chk"><input type="checkbox" data-kind="${kind}" data-id="${esc(id)}" ${Store.has(kind, id) ? 'checked' : ''}><span class="tk-box" aria-hidden="true"></span><span class="sr">${esc(label)}</span></label>`;
  function counts() {
    const st = Store.get();
    return { modules: [ALLMODS.filter(m => st.done[m.c]).length, 25], videos: [(YT.videos || []).filter(v => st.vids[v.id]).length, (YT.videos || []).length], qa: [(YT.interview_qa || []).filter((_, i) => st.qa['q' + i]).length, (YT.interview_qa || []).length], papers: [(EX.papers || []).filter(p => st.papers[p.url]).length, (EX.papers || []).length], projects: [PROJ.filter(p => st.projects[p.k]).length, PROJ.length] };
  }
  const TABS = [['modules', 'Modules'], ['videos', 'Videos'], ['qa', 'Interview Qs'], ['papers', 'Papers'], ['projects', 'Projects']];
  function renderTabs() {
    const c = counts();
    root.querySelector('[data-tabs]').innerHTML = TABS.map(([k, l]) => `<button type="button" role="tab" id="tk-tab-${k}" aria-selected="${k === tab}" tabindex="${k === tab ? 0 : -1}" data-tab="${k}">${l} <span class="mono">${c[k][0]}/${c[k][1]}</span></button>`).join('');
  }
  function renderPanel() {
    flushNote(); const p = root.querySelector('[data-panel]'); p.setAttribute('aria-labelledby', 'tk-tab-' + tab); const st = Store.get();
    if (tab === 'modules') {
      p.innerHTML = PHASES.map(ph => `<div class="tk-grp"><h4><b class="mono">P${ph.n}</b> ${esc(ph.title)}</h4>${ph.mods.map(([c, t]) => {
        const rs = MODS[c] ? (MODS[c].resources || []) : [], rd = rs.filter(r => st.res[c + '|' + r.url]).length;
        return `<div class="tk-mod" data-code="${c}"><div class="tk-mrow">${chk('done', c, 'Mark ' + c + ' done')}
          <button type="button" class="tk-mname" data-act="expand" aria-expanded="false" aria-controls="tk-x-${c}"><span class="tk-code mono">${c}</span><span class="tk-mt">${esc(t)}</span><svg class="tk-chev" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
          <div class="tk-mprog"><div class="tk-bar"><i data-pbar style="width:${pct(rd, rs.length)}%"></i></div><span class="mono" data-pcount>${rd}/${rs.length}</span></div>
          <div class="tk-mtime"><span class="tk-lbl">Studied</span> <b class="mono" data-mtime></b></div></div>
          <div class="tk-mexp" id="tk-x-${c}" hidden><ul class="tk-rl">${rs.map(r => `<li>${chk('res', c + '|' + r.url, 'Done: ' + r.title)}<a href="${safeUrl(r.url)}" target="_blank" rel="noopener">${esc(r.title)}</a><span class="tk-tag">${esc(r.type)}${r.length ? ' · ' + esc(r.length) : ''}</span></li>`).join('') || '<li class="tk-note">No resources listed for this module.</li>'}</ul>
          <label class="tk-nl" for="tk-n-${c}">Notes</label><textarea id="tk-n-${c}" class="tk-ta" data-note="${c}" rows="3" placeholder="What clicked, what did not, what to revisit">${esc(st.notes[c] || '')}</textarea>
          <button type="button" class="tk-btn tk-btn-sm" data-act="study" data-mod="${c}">Study ${c} with the timer</button></div></div>`; }).join('')}</div>`).join('');
      syncPanel();
    } else if (tab === 'videos') {
      const series = ['All', ...new Set((YT.videos || []).map(v => v.series))];
      const list = (YT.videos || []).filter(v => vidSeries === 'All' || v.series === vidSeries);
      p.innerHTML = `<div class="tk-chips" role="group" aria-label="Filter by series">${series.map(s => `<button type="button" class="tk-chip" aria-pressed="${s === vidSeries}" data-series="${esc(s)}">${esc(s)}</button>`).join('')}</div><ul class="tk-list">${list.map(v => `<li class="tk-li">${chk('vids', v.id, 'Watched: ' + v.title)}<div class="tk-lt"><a href="${ytu(v.id)}" target="_blank" rel="noopener">${esc(v.title)}</a><span class="tk-tag">${esc(v.series)} · ${esc(v.length)}${(v.modules || []).length ? ' · ' + esc(v.modules.join(', ')) : ''}</span></div></li>`).join('')}</ul>`;
    } else if (tab === 'qa') {
      p.innerHTML = `<ul class="tk-list">${(YT.interview_qa || []).map((q, i) => `<li class="tk-li">${chk('qa', 'q' + i, 'Understood: ' + q.q)}<div class="tk-lt"><details><summary>${esc(q.q)}</summary><p>${esc(q.a)}</p></details><span class="tk-tag">${esc(q.module || '')}</span></div></li>`).join('')}</ul>`;
    } else if (tab === 'papers') {
      p.innerHTML = `<ul class="tk-list">${(EX.papers || []).map(x => `<li class="tk-li">${chk('papers', x.url, 'Read: ' + x.title)}<div class="tk-lt"><a href="${safeUrl(x.url)}" target="_blank" rel="noopener">${esc(x.title)}</a><span class="tk-tag">${esc(x.authors_short || '')}${x.year ? ' · ' + esc(x.year) : ''}</span></div></li>`).join('')}</ul>`;
    } else {
      p.innerHTML = `<ul class="tk-list">${PROJ.map((x, i) => `<li class="tk-li">${chk('projects', x.k, 'Finished: ' + x.t)}<div class="tk-lt"><span class="tk-pt">${esc(x.t)}</span><span class="tk-tag">Project ${i + 1}</span></div></li>`).join('')}</ul>`;
    }
  }
  /* update ticks, progress bars and times in place (keeps focus and open rows) */
  function syncPanel() {
    const st = Store.get(), S = lastS;
    root.querySelectorAll('[data-panel] input[data-kind]').forEach(i => { i.checked = Store.has(i.dataset.kind, i.dataset.id); });
    root.querySelectorAll('.tk-mod').forEach(m => { const c = m.dataset.code, rs = MODS[c] ? (MODS[c].resources || []) : [], rd = rs.filter(r => st.res[c + '|' + r.url]).length;
      m.querySelector('[data-pbar]').style.width = pct(rd, rs.length) + '%'; m.querySelector('[data-pcount]').textContent = rd + '/' + rs.length; m.classList.toggle('tk-done', !!st.done[c]);
      const sec = S ? (S.modSec[c] || 0) : 0; m.querySelector('[data-mtime]').textContent = sec ? fmtDur(sec) : '0m'; });
  }

  /* session log */
  function renderLog(S) {
    const box = root.querySelector('[data-log]');
    if (!S.count) { box.innerHTML = `<div class="tk-empty"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="3"/><path d="M8 3v4M16 3v4M4 10h16"/></svg><p>${emptyMsg}. Sessions under one minute are not kept.</p></div>`; return; }
    const rows = S.sessions.slice(0, logLimit).map(s => { const dn = dayNum(s.start), isC = confirmId === s.id;
      return `<tr><td data-label="Date">${esc(dLong(dn))}</td><td data-label="Time" class="mono">${hhmm(s.start)} – ${hhmm(s.end)}</td><td data-label="Duration" class="mono">${fmtDur(s.sec)}</td><td data-label="Module">${s.module ? `<span class="mono">${esc(s.module)}</span> ${esc(MOD_TITLE[s.module] || '')}` : '<span class="tk-mute">Unassigned</span>'}</td>
      <td data-label="" class="tk-act">${isC ? `<span class="tk-conf" role="group" aria-label="Confirm delete">Delete this session? <button type="button" class="tk-btn tk-btn-sm tk-danger" data-act="del-yes" data-id="${esc(s.id)}">Delete</button><button type="button" class="tk-btn tk-btn-sm tk-ghost" data-act="del-no" data-cancel>Cancel</button></span>` : `<button type="button" class="tk-btn tk-btn-sm tk-ghost" data-act="del" data-id="${esc(s.id)}" aria-label="Delete session on ${esc(dLong(dn))} at ${hhmm(s.start)}">Delete</button>`}</td></tr>`; }).join('');
    box.innerHTML = `<table class="tk-table tk-stack"><thead><tr><th>Date</th><th>Time</th><th>Duration</th><th>Module</th><th><span class="sr">Actions</span></th></tr></thead><tbody>${rows}</tbody></table>${S.count > logLimit ? `<button type="button" class="tk-btn tk-btn-sm tk-more" data-act="more">Show ${Math.min(30, S.count - logLimit)} more of ${S.count - logLimit}</button>` : ''}`;
    const c = box.querySelector('[data-cancel]'); if (c) c.focus();
  }

  /* orchestration */
  function renderAll(what) {
    const S = lastS = derive(Store.get());
    renderHead(S); renderTiles(S); renderCharts(S); renderLog(S); renderTabs();
    if (what === 'full') renderPanel(); else syncPanel();
  }
  function onStore(what) {
    if (!built) return;
    if (what === 'notes') return;
    if (what === 'running') { renderHead(lastS = derive(Store.get())); return; }
    if (what === 'demo' || what === 'sync') { pendingNote = null; if (noteTimer) clearTimeout(noteTimer); selMod = firstUndone(); renderAll('full'); return; }
    renderAll(what === 'sessions' || what === 'settings' ? 'sync' : 'sync');
  }
  function flushNote() { if (noteTimer) { clearTimeout(noteTimer); noteTimer = null; } if (pendingNote) { const p = pendingNote; pendingNote = null; Store.setNote(p.c, p.v); } }

  function onClick(e) {
    const t = e.target.closest('[data-act],[data-tab],[data-series]'); if (!t) return;
    if (t.dataset.tab) { tab = t.dataset.tab; renderTabs(); renderPanel(); root.querySelector('#tk-tab-' + tab).focus(); return; }
    if (t.dataset.series !== undefined) { vidSeries = t.dataset.series; renderPanel(); const b = [...root.querySelectorAll('[data-series]')].find(x => x.dataset.series === vidSeries); if (b) b.focus(); return; }
    const a = t.dataset.act;
    if (a === 'start-timer') openTimer(selMod);
    else if (a === 'open-timer') openTimer(t.dataset.mod || undefined);
    else if (a === 'study') { selMod = t.dataset.mod; renderHead(lastS); openTimer(selMod); }
    else if (a === 'expand') { const open = t.getAttribute('aria-expanded') !== 'true'; t.setAttribute('aria-expanded', open); const x = root.querySelector('#' + t.getAttribute('aria-controls')); x.hidden = !open; t.closest('.tk-mod').classList.toggle('tk-open', open); if (open) { selMod = t.closest('.tk-mod').dataset.code; const s = root.querySelector('[data-sel]'); if (s) s.value = selMod; } }
    else if (a === 'demo-toggle') { Store.isDemo() ? Store.setDemo(null) : Store.setDemo(demoData()); }
    else if (a === 'demo-off') Store.setDemo(null);
    else if (a === 'del') { confirmId = t.dataset.id; renderLog(lastS); }
    else if (a === 'del-no') { const id = confirmId; confirmId = null; renderLog(lastS); const b = root.querySelector(`[data-act=del][data-id="${id}"]`); if (b) b.focus(); }
    else if (a === 'del-yes') { confirmId = null; Store.deleteSession(t.dataset.id); }
    else if (a === 'more') { logLimit += 30; renderLog(lastS); }
  }
  function onChange(e) {
    const t = e.target;
    if (t.matches('input[data-kind]')) { Store.toggle(t.dataset.kind, t.dataset.id, t.checked); }
    else if (t.matches('[data-sel]')) { selMod = t.value; }
  }
  function onInput(e) { const t = e.target; if (t.matches('[data-note]')) { pendingNote = { c: t.dataset.note, v: t.value }; clearTimeout(noteTimer); noteTimer = setTimeout(flushNote, 500); } }
  function onKey(e) {
    const t = e.target; if (t.matches('[role=tab]') && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { const ks = TABS.map(x => x[0]); const i = ks.indexOf(tab) + (e.key === 'ArrowRight' ? 1 : -1); tab = ks[(i + ks.length) % ks.length]; renderTabs(); renderPanel(); root.querySelector('#tk-tab-' + tab).focus(); e.preventDefault(); }
  }
  /* tooltips */
  function tipFor(el) { const t = el.closest('[data-tip]'); return t; }
  function onOver(e) { const t = tipFor(e.target); if (!t || e.pointerType === undefined && false) return; window.__tkTip(tipHtml(t.getAttribute('data-tip')), e.clientX, e.clientY); }
  function onMove(e) { if (!tipEl.hidden && tipFor(e.target)) placeTip(e.clientX, e.clientY); }
  function onOut(e) { const t = tipFor(e.target); if (t && !(e.relatedTarget && t.contains(e.relatedTarget))) { if (!(e.relatedTarget && tipFor(e.relatedTarget))) window.__tkTip(null); } }
  function onFocusIn(e) { const t = tipFor(e.target); if (!t) return; const r = t.getBoundingClientRect(); window.__tkTip(tipHtml(t.getAttribute('data-tip')), r.left + r.width / 2, r.top); }
  function onFocusOut(e) { if (tipFor(e.target)) window.__tkTip(null); }

  function build() {
    if (built) return; built = true; selMod = firstUndone();
    skeleton();
    root.addEventListener('click', onClick); root.addEventListener('change', onChange); root.addEventListener('input', onInput); root.addEventListener('keydown', onKey);
    root.addEventListener('pointerover', onOver); root.addEventListener('pointermove', onMove); root.addEventListener('pointerout', onOut); root.addEventListener('focusin', onFocusIn); root.addEventListener('focusout', onFocusOut);
    root.addEventListener('focusout', e => { if (e.target.matches && e.target.matches('[data-note]')) flushNote(); });
    addEventListener('scroll', () => window.__tkTip(null), { passive: true });
    unsub.push(Store.on(onStore));
    ro = new ResizeObserver(entries => { entries.forEach(en => { const card = en.target.closest('[data-chart]'); if (!card) return; const k = card.dataset.chart, w = Math.floor(en.contentRect.width); if (w !== cstate[k] && w > 40 && lastS) { const c = CHARTS.find(x => x.key === k); renderChart(c, lastS); } }); });
    root.querySelectorAll('[data-chart] [data-body]').forEach(b => ro.observe(b));
    renderAll('full');
  }

  window.Tracker = {
    mount(el) { root = el; el.classList.add('tk'); build(); return this; },
    show() {
      if (!root) return; build(); root.hidden = false; shown = true;
      glass = window.__glass || null; if (glass && glass.refresh) glass.refresh();
      renderAll('sync'); clearInterval(tickTimer); tickTimer = setInterval(pillTick, 1000);
    },
    hide() { if (!root) return; root.hidden = true; shown = false; clearInterval(tickTimer); flushNote(); window.__tkTip(null); }
  };
})();
