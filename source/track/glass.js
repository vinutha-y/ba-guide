/* LiquidGlass: raw WebGL liquid glass.
   Pass 1 renders an animated procedural background into a framebuffer texture at canvas resolution.
   Pass 2 draws it to screen and, inside every glass shape (rounded-rect SDF), samples it with refraction,
   chromatic dispersion, a moving light (specular, Fresnel rim, caustic sweep, inner shadow) and a hairline.
   API: LiquidGlass.mount(host, {selector, background:{type:'aurora'}|{type:'tint',color}, zIndex}) ->
        {setBackground, refresh, destroy, pause, resume}
   On the root host (body/html) the canvas lives in page coordinates, so the compositor scrolls it together with the
   content even when it runs ahead of rAF; it overscans the viewport to hide the edges. Glass inside fixed/sticky
   elements can't follow a page-space canvas and gets the CSS lite look instead.
   On other hosts the canvas is fixed to the viewport and clipped to the host's box.
   zIndex 0 (default) puts it behind the host's content (host gets isolation:isolate); a positive value is used as-is. */
(() => {
  'use strict';
  const MAX = 32;
  function dprCap() {
    const w = Math.min(window.innerWidth || 1024, window.screen ? (window.screen.width || 9999) : 9999);
    if (w < 700) return 1.25; /* phones: battery */
    if (window.matchMedia && matchMedia('(pointer:coarse)').matches) return 1.5; /* tablets */
    return 1.75;
  }

  const CSS = `
.lg-canvas{position:fixed;inset:0;pointer-events:none;display:block}
.lg-canvas.lg-doc{position:absolute;inset:auto;top:0;left:0}
.lg-fallback{background-color:var(--lg-bg,#050403)}
html .lg.lg-lite{background:rgba(244,230,208,.06) linear-gradient(180deg,rgba(244,230,208,.09),rgba(244,230,208,0) 46%);border:1px solid rgba(244,230,208,.14);box-shadow:inset 0 1px 0 rgba(244,230,208,.22),inset 0 -1px 0 rgba(244,230,208,.03),0 6px 18px rgba(0,0,0,.18)}
.lg-fallback .lg{background:rgba(244,230,208,.08);-webkit-backdrop-filter:blur(18px) saturate(1.5);backdrop-filter:blur(18px) saturate(1.5);border:1px solid rgba(244,230,208,.2);box-shadow:inset 0 1px 0 rgba(244,230,208,.28),0 8px 24px rgba(0,0,0,.25)}
`;
  function injectCSS() {
    if (document.getElementById('lg-css')) return;
    const st = document.createElement('style'); st.id = 'lg-css'; st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  const VERT = `attribute vec2 aPos; void main(){ gl_Position = vec4(aPos,0.,1.); }`;

  const BG_FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 uRes; uniform float uT, uDpr, uTint, uGridY; uniform vec3 uCol;
uniform vec3 uView; /* viewport inside the canvas, device px: bottom offset, width, height */
float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float RS = 1.0;
float blob(vec2 q, vec2 c, float r){ r *= RS; vec2 d=q-c; return exp(-dot(d,d)/(r*r)); }
float gridLine(vec2 g, float cell, float w){
  vec2 f = abs(fract(g/cell-0.5)-0.5)*cell;
  float m = min(f.x,f.y);
  return 1.0 - smoothstep(w*0.45, w*1.15, m);
}
vec3 aurora(vec2 q, vec2 frag){
  float t = uT;
  RS = mix(0.62, 1.0, smoothstep(0.45, 1.0, uView.y/uView.z));
  /* warm palette, luminance structure matched to the original (base ~0.0145, grid ~0.57 = ~39x base, brightest ~0.81 = ~56x base):
     base ~ near-black espresso, cob ~ mocha brown #5B4632, cobL ~ a lightened mocha/champagne blend,
     lime ~ bright burnt-amber glint (same role the acid-lime glint had), gc ~ champagne #F4D9A0 dimmed for the grid. */
  vec3 base = vec3(0.0180,0.0139,0.0099);
  vec3 cob = vec3(0.357,0.275,0.196), cobL = vec3(0.597,0.505,0.368), lime = vec3(1.0,0.80,0.34);
  float A = uView.y/uView.z;
  float I = 0.0;
  I += 0.95*blob(q, vec2(0.30*A+0.18*sin(t*0.11), 0.62+0.16*cos(t*0.09)), 0.52);
  I += 0.80*blob(q, vec2(0.72*A+0.20*cos(t*0.08+1.3), 0.35+0.18*sin(t*0.10+0.7)), 0.62);
  I += 0.60*blob(q, vec2(0.50*A+0.25*sin(t*0.07+2.4), 0.88+0.10*cos(t*0.12)), 0.45);
  I += 0.55*blob(q, vec2(0.10*A+0.10*cos(t*0.13+0.4), 0.20+0.15*sin(t*0.06+3.1)), 0.40);
  I *= 0.82 + 0.18*sin(q.x*2.6 + q.y*1.7 + t*0.12);
  vec3 col = mix(base, cob, clamp(I*0.5,0.0,0.62));
  col = mix(col, cobL, clamp(I-0.95,0.0,1.0)*0.3);
  float J = 0.0;
  J += blob(q, vec2(0.58*A+0.22*sin(t*0.09+0.2), 0.52+0.22*cos(t*0.07+1.1)), 0.15);
  J += 0.8*blob(q, vec2(0.18*A+0.14*cos(t*0.10+2.0), 0.78+0.12*sin(t*0.08)), 0.11);
  J += 0.6*blob(q, vec2(0.86*A+0.08*sin(t*0.12), 0.18+0.14*cos(t*0.09+0.5)), 0.10);
  col = mix(col, lime, clamp(J,0.0,1.0)*0.32);
  float w = 0.8*uDpr;
  float gm = gridLine(frag, 48.0*uDpr, w);
  float gM = gridLine(frag, 192.0*uDpr, w*1.3);
  vec3 gc = vec3(0.636,0.566,0.417);
  col = mix(col, gc, gm*0.14 + gM*0.10);
  return col;
}
vec3 tint(vec2 q, vec2 frag){
  float t = uT; float A = uView.y/uView.z;
  vec3 base = uCol;
  vec3 lt = mix(base, vec3(1.0), 0.38);
  vec3 dk = base*0.42;
  float L = 0.0, D = 0.0;
  L += blob(q, vec2(0.28*A+0.16*sin(t*0.10), 0.66+0.14*cos(t*0.08)), 0.50);
  L += 0.8*blob(q, vec2(0.80*A+0.12*cos(t*0.09+1.0), 0.30+0.16*sin(t*0.11+0.4)), 0.42);
  D += blob(q, vec2(0.62*A+0.20*cos(t*0.07+2.0), 0.72+0.12*sin(t*0.09+1.5)), 0.55);
  D += 0.8*blob(q, vec2(0.12*A+0.10*sin(t*0.12+0.9), 0.22+0.12*cos(t*0.07)), 0.45);
  vec3 col = mix(base, dk, clamp(D*0.85,0.0,0.9));
  col = mix(col, lt, clamp(L*0.75,0.0,0.85));
  float lum = dot(base, vec3(0.299,0.587,0.114));
  float dark = smoothstep(0.33, 0.55, lum);
  vec3 gc = mix(vec3(1.0), base*0.18, dark);
  float w = 0.8*uDpr;
  float gm = gridLine(frag, 48.0*uDpr, w);
  float gM = gridLine(frag, 192.0*uDpr, w*1.3);
  col = mix(col, gc, gm*0.15 + gM*0.10);
  return col;
}
void main(){
  vec2 frag = gl_FragCoord.xy;
  vec2 q = vec2(frag.x, frag.y - uView.x) / uView.z;
  vec2 gf = vec2(frag.x, uGridY - frag.y);
  vec3 col;
  if (uTint < 0.002) col = aurora(q, gf);
  else if (uTint > 0.998) col = tint(q, gf);
  else col = mix(aurora(q, gf), tint(q, gf), uTint);
  col += (hash(frag + uT) - 0.5) / 255.0;
  gl_FragColor = vec4(col, 1.0);
}`;

  const GLASS_FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
#define MAXS ${MAX}
uniform sampler2D uBg; uniform vec2 uRes; uniform float uDpr, uCount, uT, uBand;
uniform vec4 uRect[MAXS]; uniform float uRad[MAXS]; uniform float uAlpha[MAXS];
uniform vec2 uLight;
float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float sdRR(vec2 p, vec2 hs, float r){ vec2 q = abs(p)-(hs-r); return length(max(q,0.0)) + min(max(q.x,q.y),0.0) - r; }
vec2 sdGrad(vec2 p, vec2 hs, float r){
  vec2 q = abs(p)-(hs-r);
  vec2 s = vec2(p.x<0.0?-1.0:1.0, p.y<0.0?-1.0:1.0);
  if (q.x>0.0 || q.y>0.0){ vec2 m = max(q,0.0); return s*m/max(length(m),1e-4); }
  return q.x>q.y ? vec2(s.x,0.0) : vec2(0.0,s.y);
}
vec3 bgAt(vec2 px){ return texture2D(uBg, clamp(px/uRes, vec2(0.0015), vec2(0.9985))).rgb; }
void main(){
  vec2 frag = gl_FragCoord.xy;
  vec3 col = bgAt(frag);
  /* drop shadows */
  float shade = 1.0;
  for (int i=0;i<MAXS;i++){
    if (float(i) >= uCount) break;
    vec4 R = uRect[i]; vec2 hs = R.zw*0.5; vec2 c = R.xy+hs;
    float r = min(uRad[i], min(hs.x,hs.y));
    float sd = sdRR(frag - c + vec2(0.0, 11.0*uDpr), hs, r);
    if (sd < 30.0*uDpr) shade *= 1.0 - 0.30*uAlpha[i]*(1.0 - smoothstep(-8.0*uDpr, 28.0*uDpr, sd));
  }
  col *= shade;
  /* glass */
  for (int i=0;i<MAXS;i++){
    if (float(i) >= uCount) break;
    vec4 R = uRect[i]; vec2 hs = R.zw*0.5; vec2 c = R.xy+hs;
    float r = min(uRad[i], min(hs.x,hs.y));
    vec2 p = frag - c;
    float d = sdRR(p, hs, r);
    if (d > 1.0) continue;
    float cover = clamp(0.5 - d, 0.0, 1.0);
    float t = max(-d, 0.0);
    float mh = min(hs.x,hs.y);
    float bk = mix(0.2, 0.3, smoothstep(18.0*uDpr, 66.0*uDpr, mh));
    float bw = max(min(uBand, bk*mh), 2.0);
    float s = clamp(t/bw, 0.0, 1.0);
    vec2 g = sdGrad(p, hs, r);
    /* circular bevel height profile -> normal */
    float u = 1.0 - s;
    float hh = sqrt(max(1.0 - u*u, 0.0));
    float slope = min(u/max(hh, 0.22), 4.0);
    vec3 N = normalize(vec3(g*slope, 1.0));
    /* refraction + magnification + dispersion */
    float mag = 1.045;
    vec2 base = c + p/mag;
    vec2 off = N.xy * bw * 1.9;
    vec3 rgb = vec3(bgAt(base + off*0.90).r, bgAt(base + off).g, bgAt(base + off*1.10).b);
    /* light */
    vec2 lv = uLight - c; float ll = length(lv);
    vec2 Ld = lv / max(ll, 1.0);
    float str = ll / sqrt(ll*ll + 260.0*260.0*uDpr*uDpr);
    float lightStr = mix(0.5, 1.0, str);
    float facing = dot(g, Ld);
    float lit = max(facing, 0.0), away = max(-facing, 0.0);
    vec3 L3 = normalize(vec3(Ld*0.85, 0.55));
    vec3 H = normalize(L3 + vec3(0.0,0.0,1.0));
    vec3 L3b = normalize(vec3(-Ld*0.85, 0.55));
    vec3 H2 = normalize(L3b + vec3(0.0,0.0,1.0));
    float band = u*u;
    float spec = pow(max(dot(N,H),0.0), 36.0) * 0.8 * lightStr;
    float specSoft = pow(max(dot(N,H),0.0), 7.0) * 0.14 * band * lightStr;
    float spec2 = pow(max(dot(N,H2),0.0), 22.0) * 0.24 * lightStr;
    float fres = pow(1.0 - N.z, 2.6);
    float rim = fres * (0.30 + 0.45*lit) ;
    /* sweep: bright band across the flatF interior, orientation follows the light */
    float q = dot(p, Ld) / length(hs);
    float flatF = smoothstep(0.0, 0.7, s);
    float sheen = exp(-pow((q - 0.28)/0.20, 2.0)) * 0.085 * flatF * lightStr;
    sheen += exp(-pow((q + 0.55)/0.30, 2.0)) * 0.035 * flatF * lightStr;
    sheen += smoothstep(-1.0, 1.0, q) * 0.035 * flatF;
    float caus = away*away * exp(-pow((t - bw*0.85)/(bw*0.42), 2.0)) * 0.20 * lightStr;
    float inner = away * (1.0 - smoothstep(0.0, bw*0.6, t)) * 0.20;
    vec3 gcol = rgb;
    gcol = mix(gcol, vec3(1.0), 0.05);
    gcol *= 1.0 - inner;
    vec3 add = vec3(0.92,0.96,1.0)*(spec + specSoft + spec2*0.9 + rim + sheen) + vec3(1.0,0.97,0.9)*caus;
    gcol = 1.0 - (1.0 - gcol)*(1.0 - clamp(add, 0.0, 0.97));
    float hair = (1.0 - smoothstep(0.7*uDpr, 1.7*uDpr, t));
    gcol = mix(gcol, vec3(1.0), hair*(0.22 + 0.55*lit*lightStr + 0.12*away));
    col = mix(col, gcol, cover*uAlpha[i]);
  }
  col += (hash(frag + uT) - 0.5) / 255.0;
  gl_FragColor = vec4(col, 1.0);
}`;

  function parseColor(c) {
    if (Array.isArray(c)) return c;
    let m;
    if (typeof c === 'string') {
      c = c.trim();
      if ((m = /^#([0-9a-f]{3})$/i.exec(c))) { const h = m[1]; return [0, 1, 2].map(i => parseInt(h[i] + h[i], 16) / 255); }
      if ((m = /^#([0-9a-f]{6})/i.exec(c))) { const h = m[1]; return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255); }
      if ((m = /^rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)/i.exec(c))) return [m[1] / 255, m[2] / 255, m[3] / 255];
    }
    return [1, 0.48, 0.35];
  }

  function mount(host, opts) {
    opts = opts || {};
    injectCSS();
    const selector = opts.selector || '.lg';
    const isRoot = host === document.body || host === document.documentElement;
    const z = opts.zIndex ? opts.zIndex : -1;
    const noop = () => {};
    let canvas = document.createElement('canvas');
    canvas.className = isRoot ? 'lg-canvas lg-doc' : 'lg-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.zIndex = String(z);
    let gl = null;
    try { gl = canvas.getContext('webgl', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' }) || canvas.getContext('experimental-webgl'); } catch (e) { gl = null; }
    function setFallbackBg(bg) {
      if (bg && bg.type === 'tint') host.style.setProperty('--lg-bg', bg.color || '#ff7a59');
      else host.style.setProperty('--lg-bg', '#050403');
    }
    let bg = Object.assign({ type: 'aurora' }, opts.background || {});
    if (!gl) {
      host.classList.add('lg-fallback'); setFallbackBg(bg);
      return {
        setBackground(b) { bg = b || bg; setFallbackBg(bg); },
        refresh: noop, pause: noop, resume: noop,
        destroy() { host.classList.remove('lg-fallback'); host.style.removeProperty('--lg-bg'); }
      };
    }

    /* ---------- state ---------- */
    const reduceMQ = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
    let reduced = !!(reduceMQ && reduceMQ.matches);
    const onReduce = e => { reduced = e.matches; };
    if (reduceMQ) { reduceMQ.addEventListener ? reduceMQ.addEventListener('change', onReduce) : reduceMQ.addListener(onReduce); }

    const tgt = { tint: bg.type === 'tint' ? 1 : 0, rgb: parseColor(bg.color) };
    const cur = { tint: tgt.tint, rgb: tgt.rgb.slice() };
    let paused = false, destroyed = false, lost = false, intersecting = true, docVisible = !document.hidden;
    let raf = 0, tmo = 0, last = 0, tBg = 12, W = 0, H = 0, dpr = 1;
    let ptr = { x: 0, y: 0, t: -1e9 }; /* css px, viewport */
    let light = null, idleMix = 1, lightT = 0;
    const radCache = new WeakMap();
    let radGen = 0;
    const rectArr = new Float32Array(MAX * 4), radArr = new Float32Array(MAX), alphaArr = new Float32Array(MAX);

    const prevIso = host.style.isolation;
    if (!isRoot && z < 0) host.style.isolation = 'isolate';
    if (isRoot && z < 0) document.documentElement.style.isolation = 'isolate';
    host.insertBefore(canvas, host.firstChild);

    /* ---------- GL resources ---------- */
    let progBg, progGlass, buf, tex, fbo, locBg = {}, locG = {};
    function compile(type, src) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { const m = gl.getShaderInfoLog(s); gl.deleteShader(s); throw new Error('LiquidGlass shader: ' + m); }
      return s;
    }
    function program(fs) {
      const p = gl.createProgram();
      gl.attachShader(p, compile(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
      gl.bindAttribLocation(p, 0, 'aPos'); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('LiquidGlass link: ' + gl.getProgramInfoLog(p));
      return p;
    }
    function loc(p, names) { const o = {}; names.forEach(n => { o[n] = gl.getUniformLocation(p, n); }); return o; }
    function initGL() {
      progBg = program(BG_FRAG); progGlass = program(GLASS_FRAG);
      locBg = loc(progBg, ['uRes', 'uT', 'uDpr', 'uTint', 'uCol', 'uView', 'uGridY']);
      locG = loc(progGlass, ['uBg', 'uRes', 'uDpr', 'uCount', 'uT', 'uRect[0]', 'uRad[0]', 'uAlpha[0]', 'uLight', 'uBand']);
      buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      tex = gl.createTexture(); fbo = gl.createFramebuffer();
      W = H = 0; /* force realloc */
    }
    function allocTarget() {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    try { initGL(); } catch (e) {
      console.warn(e.message);
      canvas.remove(); host.style.isolation = prevIso;
      host.classList.add('lg-fallback'); setFallbackBg(bg);
      return { setBackground(b) { bg = b || bg; setFallbackBg(bg); }, refresh: noop, pause: noop, resume: noop, destroy() { host.classList.remove('lg-fallback'); host.style.removeProperty('--lg-bg'); } };
    }

    /* ---------- helpers ---------- */
    function resize(vh) {
      const nd = Math.min(window.devicePixelRatio || 1, dprCap());
      const vw = Math.max(1, window.innerWidth);
      const nw = Math.max(1, Math.round(vw * nd)), nh = Math.max(1, Math.round(vh * nd));
      if (nw !== W || nh !== H || nd !== dpr) {
        dpr = nd; W = nw; H = nh; canvas.width = W; canvas.height = H;
        canvas.style.width = vw + 'px'; canvas.style.height = vh + 'px';
        allocTarget(); radGen++;
      }
    }
    function hostVisible() {
      if (!host.isConnected) return false;
      if (isRoot) return true;
      if (!host.getClientRects().length) return false;
      const cs = getComputedStyle(host);
      return cs.visibility !== 'hidden' && cs.display !== 'none';
    }
    function radiusFor(el, w, h) {
      let e = radCache.get(el);
      if (!e || e.gen !== radGen) {
        const v = getComputedStyle(el).borderTopLeftRadius.split(' ')[0] || '0';
        e = { gen: radGen, pct: v.indexOf('%') > -1, v: parseFloat(v) || 0 };
        radCache.set(el, e);
      }
      return e.pct ? e.v / 100 * Math.min(w, h) : e.v;
    }
    function effOpacity(el) {
      let o = 1, n = el;
      while (n && n !== host && n.nodeType === 1) {
        const op = getComputedStyle(n).opacity; if (op !== '1') o *= parseFloat(op);
        if (o <= 0.001) return 0;
        n = n.parentElement;
      }
      return o;
    }
    /* element registry: re-queried only when the DOM changes */
    let all = [], allDirty = true;
    const info = new WeakMap();
    const excludeSel = opts.exclude || '';
    const occluders = typeof opts.occluders === 'function' ? opts.occluders : null;
    const mo = new MutationObserver(() => { allDirty = true; });
    mo.observe(host, { childList: true, subtree: true });
    function registry() {
      if (!allDirty) return all;
      allDirty = false;
      all = Array.prototype.slice.call(host.querySelectorAll(selector));
      for (let i = 0; i < all.length; i++) {
        const el = all[i];
        const nested = !!(el.parentElement && el.parentElement.closest(selector));
        const excl = excludeSel ? !!el.closest(excludeSel) : false;
        let pinned = false;
        if (isRoot) for (let n = el; n && n !== host; n = n.parentElement) { const ps = getComputedStyle(n).position; if (ps === 'fixed' || ps === 'sticky') { pinned = true; break; } }
        const prev = info.get(el);
        info.set(el, { idx: i, nested: nested && !el.classList.contains('lg-pop'), excl, pinned, lite: prev ? prev.lite : null, drawn: prev ? prev.drawn : false, front: el.classList.contains('lg-front') });
      }
      return all;
    }
    const cand = [];
    function collect(cr, sx, sy) {
      const els = registry();
      const vw = window.innerWidth, vh = window.innerHeight;
      const hr = isRoot ? null : host.getBoundingClientRect();
      const occ = occluders ? occluders() : null;
      const pnow = performance.now() - ptr.t < 4000;
      cand.length = 0;
      for (let i = 0; i < els.length; i++) {
        const el = els[i], inf = info.get(el);
        inf.want = false;
        if (inf.excl) continue;
        if (inf.pinned) continue;
        if (inf.nested) continue; /* children of a glass element are drawn as lg-lite */
        const r = el.getBoundingClientRect();
        if (r.width < 2 || r.height < 2) continue;
        if (r.bottom < cr.top || r.top > cr.bottom || r.right < 0 || r.left > vw) continue;
        if (hr && (r.bottom < hr.top || r.top > hr.bottom || r.right < hr.left || r.left > hr.right)) continue;
        const area = r.width * r.height;
        if (occ) {
          let hidden = false;
          for (let k = 0; k < occ.length; k++) {
            const o = occ[k];
            const iw = Math.min(r.right, o.right) - Math.max(r.left, o.left), ih = Math.min(r.bottom, o.bottom) - Math.max(r.top, o.top);
            if (iw > 0 && ih > 0 && iw * ih > area * 0.4) { hidden = true; break; }
          }
          if (hidden) continue;
        }
        /* +1: overscan-only elements have no on-screen area but must still be candidates with a positive score */
        const vis = Math.max(0, Math.min(r.right, vw) - Math.max(r.left, 0)) * Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0)) + 1;
        let score = vis * (inf.drawn ? 1.3 : 1);
        if (pnow && ptr.x >= r.left && ptr.x <= r.right && ptr.y >= r.top && ptr.y <= r.bottom) score += 1e9;
        if (inf.front) score += 1e10;
        if (el.classList.contains('lg-pop')) score += 2e10;
        cand.push({ el, inf, r, score });
      }
      cand.sort((a, b) => b.score - a.score);
      const sel = [];
      for (let i = 0; i < cand.length && sel.length < MAX; i++) {
        const c = cand[i];
        const a = effOpacity(c.el);
        if (a <= 0.005) continue;
        if (getComputedStyle(c.el).visibility === 'hidden') continue;
        c.a = a; sel.push(c);
      }
      sel.sort((a, b) => (a.inf.front - b.inf.front) || (a.inf.idx - b.inf.idx));
      let n = 0;
      for (let i = 0; i < sel.length; i++) {
        const c = sel[i], r = c.r;
        const rad = radiusFor(c.el, r.width, r.height);
        rectArr[n * 4] = (r.left - cr.left) * sx;
        rectArr[n * 4 + 1] = H - (r.bottom - cr.top) * sy;
        rectArr[n * 4 + 2] = r.width * sx;
        rectArr[n * 4 + 3] = r.height * sy;
        radArr[n] = rad * sx; alphaArr[n] = c.a; c.inf.want = true; n++;
      }
      /* class toggling: only when the set actually changed */
      for (let i = 0; i < els.length; i++) {
        const inf = info.get(els[i]);
        if (inf.excl) continue;
        inf.drawn = inf.want;
        const lite = !inf.want;
        if (inf.lite !== lite) { inf.lite = lite; els[i].classList.toggle('lg-lite', lite); }
      }
      return n;
    }
    let lastClip = '', lastTop = -1;
    function clip(cr) {
      let v = '';
      if (!isRoot) {
        const hr = host.getBoundingClientRect();
        const t = Math.max(0, hr.top - cr.top), l = Math.max(0, hr.left - cr.left);
        const b = Math.max(0, cr.bottom - hr.bottom), r = Math.max(0, cr.right - hr.right);
        v = 'inset(' + t.toFixed(1) + 'px ' + r.toFixed(1) + 'px ' + b.toFixed(1) + 'px ' + l.toFixed(1) + 'px)';
      }
      if (v !== lastClip) { lastClip = v; canvas.style.clipPath = v; canvas.style.webkitClipPath = v; }
    }

    /* ---------- pointer ---------- */
    const onMove = e => { ptr.x = e.clientX; ptr.y = e.clientY; ptr.t = performance.now(); };
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onMove, { passive: true });
    const onTouch = e => { const t = e.touches && e.touches[0]; if (t) { ptr.x = t.clientX; ptr.y = t.clientY; ptr.t = performance.now(); } };
    window.addEventListener('touchstart', onTouch, { passive: true });
    window.addEventListener('touchmove', onTouch, { passive: true });
    const onResize = () => { radGen++; };
    window.addEventListener('resize', onResize);

    /* ---------- frame ---------- */
    function active() { return !destroyed && !lost && docVisible && intersecting; }
    function schedule(poll) {
      if (destroyed) return;
      if (poll) { tmo = setTimeout(tick, 250); } else raf = requestAnimationFrame(tick);
    }
    function tick() {
      raf = 0; tmo = 0;
      if (destroyed) return;
      if (paused) { return; } /* resume() restarts */
      const vis = active() && hostVisible();
      if (!vis) { canvas.style.visibility = 'hidden'; last = 0; schedule(true); return; }
      canvas.style.visibility = 'visible';
      render();
      schedule(false);
    }
    function render() {
      const now = performance.now();
      const dt = last ? Math.min((now - last) / 1000, 0.1) : 0.016; last = now;
      const vh0 = Math.max(1, window.innerHeight);
      let ch = vh0, top = 0;
      if (isRoot) {
        /* body's rect, not scrollHeight: scrollHeight includes this canvas, so the page would keep growing */
        const docH = Math.max(vh0, document.body.getBoundingClientRect().bottom + window.scrollY);
        const ov = Math.round(Math.min(160, Math.max(80, vh0 * 0.15)));
        ch = Math.min(vh0 + 2 * ov, docH);
        top = Math.round(Math.max(0, Math.min(window.scrollY - ov, docH - ch)));
        if (top !== lastTop) { lastTop = top; canvas.style.transform = 'translate3d(0,' + top + 'px,0)'; }
      }
      resize(ch);
      const cr = canvas.getBoundingClientRect();
      const sx = W / Math.max(cr.width, 1), sy = H / Math.max(cr.height, 1);
      clip(cr);
      if (!reduced) { tBg += dt; lightT += dt; }
      /* background transition */
      const k = 1 - Math.exp(-dt * 5);
      cur.tint += (tgt.tint - cur.tint) * k; if (Math.abs(tgt.tint - cur.tint) < 0.002) cur.tint = tgt.tint;
      for (let i = 0; i < 3; i++) cur.rgb[i] += (tgt.rgb[i] - cur.rgb[i]) * k;
      /* light: follows pointer (eased), drifts when idle */
      const idle = reduced ? false : (now - ptr.t > 2500);
      idleMix += ((idle ? 1 : 0) - idleMix) * (1 - Math.exp(-dt * 1.5));
      const tt = lightT;
      const vw = window.innerWidth, vh = window.innerHeight;
      const driftX = vw * (0.5 + 0.42 * Math.cos(tt * 0.23)), driftY = vh * (0.45 + 0.40 * Math.sin(tt * 0.17 + 1.0));
      const px = ptr.t < 0 ? driftX : ptr.x, py = ptr.t < 0 ? driftY : ptr.y;
      const tx = px + (driftX - px) * idleMix, ty = py + (driftY - py) * idleMix;
      if (!light) light = { x: tx, y: ty };
      const kl = 1 - Math.exp(-dt * 4.5);
      light.x += (tx - light.x) * kl; light.y += (ty - light.y) * kl;
      const n = collect(cr, sx, sy);

      gl.disable(gl.BLEND);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      /* pass 1: background -> texture */
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, W, H);
      gl.useProgram(progBg);
      gl.uniform2f(locBg.uRes, W, H); gl.uniform1f(locBg.uT, tBg); gl.uniform1f(locBg.uDpr, dpr);
      gl.uniform1f(locBg.uTint, cur.tint); gl.uniform3f(locBg.uCol, cur.rgb[0], cur.rgb[1], cur.rgb[2]);
      gl.uniform3f(locBg.uView, H - (vh - cr.top) * sy, vw * sx, vh * sy);
      /* the grid is page-anchored on the root host (wrapped to the major cell for float precision), canvas-anchored elsewhere */
      gl.uniform1f(locBg.uGridY, isRoot ? H + (top * sy) % (192 * dpr) : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      /* pass 2: glass to screen */
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H);
      gl.useProgram(progGlass);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(locG.uBg, 0); gl.uniform2f(locG.uRes, W, H); gl.uniform1f(locG.uDpr, dpr);
      gl.uniform1f(locG.uCount, n); gl.uniform1f(locG.uBand, 24 * dpr * (window.innerWidth < 600 ? 0.72 : 1)); gl.uniform1f(locG.uT, tBg);
      gl.uniform4fv(locG['uRect[0]'], rectArr); gl.uniform1fv(locG['uRad[0]'], radArr); gl.uniform1fv(locG['uAlpha[0]'], alphaArr);
      gl.uniform2f(locG.uLight, (light.x - cr.left) * sx, H - (light.y - cr.top) * sy);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    function kick() {
      if (destroyed || paused) return;
      cancelAnimationFrame(raf); clearTimeout(tmo); raf = tmo = 0;
      raf = requestAnimationFrame(tick);
    }

    /* ---------- observers / events ---------- */
    const onVis = () => { docVisible = !document.hidden; if (docVisible) { last = 0; kick(); } };
    document.addEventListener('visibilitychange', onVis);
    let io = null;
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver(es => { const e = es[es.length - 1]; const was = intersecting; intersecting = e.isIntersecting; if (intersecting && !was) { last = 0; kick(); } });
      io.observe(host);
    }
    canvas.addEventListener('webglcontextlost', e => {
      e.preventDefault(); lost = true; cancelAnimationFrame(raf); clearTimeout(tmo);
      host.classList.add('lg-fallback'); setFallbackBg(bg); canvas.style.visibility = 'hidden';
    });
    canvas.addEventListener('webglcontextrestored', () => {
      try { initGL(); lost = false; host.classList.remove('lg-fallback'); host.style.removeProperty('--lg-bg'); last = 0; kick(); }
      catch (err) { console.warn(err.message); }
    });

    kick();

    return {
      setBackground(b) {
        if (!b) return; bg = Object.assign({}, b);
        tgt.tint = b.type === 'tint' ? 1 : 0;
        if (b.type === 'tint') { tgt.rgb = parseColor(b.color); if (cur.tint < 0.002) cur.rgb = tgt.rgb.slice(); }
        if (host.classList.contains('lg-fallback')) setFallbackBg(bg);
      },
      refresh() { radGen++; last = 0; kick(); },
      pause() { paused = true; cancelAnimationFrame(raf); clearTimeout(tmo); raf = tmo = 0; },
      resume() { if (!paused) return; paused = false; last = 0; kick(); },
      destroy() {
        destroyed = true; cancelAnimationFrame(raf); clearTimeout(tmo);
        window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerdown', onMove); window.removeEventListener('touchstart', onTouch); window.removeEventListener('touchmove', onTouch); mo.disconnect(); all.forEach(el => el.classList.remove('lg-lite')); window.removeEventListener('resize', onResize);
        document.removeEventListener('visibilitychange', onVis);
        if (reduceMQ) { reduceMQ.removeEventListener ? reduceMQ.removeEventListener('change', onReduce) : reduceMQ.removeListener(onReduce); }
        if (io) io.disconnect();
        try { const ext = gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext(); } catch (e) {}
        canvas.remove(); host.style.isolation = prevIso; host.classList.remove('lg-fallback'); host.style.removeProperty('--lg-bg');
      }
    };
  }

  window.LiquidGlass = { mount };
})();
