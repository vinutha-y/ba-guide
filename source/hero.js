/* Hero: a swimlane process map rendered in three.js.
   Four lanes — Customer, Front office, Back office, Finance — with work flowing right to left.
   In As-Is it zig-zags across all four lanes, queues at the Finance approval bottleneck, and a
   third of it falls back along a rework arc. Analysis names the problems, then To-Be morphs the
   layout down to two lanes with three steps removed and no loop. This is the landing-screen-only
   animation: it lives inside the hero, scrolls away with it, and stops rendering while off screen. */
{
const host = document.getElementById('gpu');
const laneHost = document.getElementById('laneLabels');
const hud = {
  phase: document.getElementById('hud-phase'),
  note: document.getElementById('hud-note'),
  hand: document.getElementById('hud-out'),
  rew: document.getElementById('hud-kv'),
  cyc: document.getElementById('hud-cyc'),
  bar: document.getElementById('hud-kvbar')
};
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
let ok = false;
try { ok = !!window.THREE && !!document.createElement('canvas').getContext('webgl'); } catch (e) { ok = false; }
if (!ok) { host.classList.add('nogl'); }
else {
const T = THREE;
/* the three brand colours: mocha, champagne, amber */
const C = { deep: 0x1C1611, mocha: 0x5B4632, champ: 0xF4D9A0, amber: 0xC8792C };

/* positioning lives in style.css: #gpu is absolute inside the hero */

const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
const DPR = Math.min(devicePixelRatio || 1, innerWidth < 760 ? 1.5 : 2);
renderer.setPixelRatio(DPR);
host.appendChild(renderer.domElement);

/* ---- the gold background field behind the machine ---- */
const bgScene = new T.Scene(), bgCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const bgUni = {
  uRes: { value: new T.Vector2(host.clientWidth || innerWidth, host.clientHeight || innerHeight) }, uTime: { value: 0 }, uProg: { value: 0 },
  uLight: { value: new T.Vector2(0.68, 0.36) }, uDeep: { value: new T.Color(C.deep) },
  uMocha: { value: new T.Color(C.mocha) }, uAmber: { value: new T.Color(C.amber) }, uChamp: { value: new T.Color(C.champ) }
};
bgScene.add(new T.Mesh(new T.PlaneBufferGeometry(2, 2), new T.ShaderMaterial({
  uniforms: bgUni, depthWrite: false, depthTest: false,
  vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `
    precision highp float; varying vec2 vUv;
    uniform vec2 uRes,uLight; uniform float uTime,uProg;
    uniform vec3 uDeep,uMocha,uAmber,uChamp;
    float hash(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
    void main(){
      vec2 uv=vUv; float asp=uRes.x/uRes.y;
      vec2 p=vec2((uv.x-uLight.x)*asp,uv.y-uLight.y); float d=length(p);
      vec3 col=mix(uDeep,uMocha,smoothstep(1.25,0.08,d));
      col=mix(col,uAmber,exp(-d*3.1)*0.74);
      col=mix(col,uChamp,exp(-d*7.4)*0.62);
      float ang=atan(p.y,p.x);
      float rays=noise(vec2(ang*3.3,uTime*0.035+uProg*0.6))*0.62+noise(vec2(ang*8.1+11.,uTime*0.05))*0.38;
      rays=pow(rays,2.3);
      float reach=smoothstep(1.5,0.08,d)*smoothstep(0.015,0.36,d);
      col+=uChamp*rays*reach*0.30; col+=uAmber*rays*reach*0.18;
      col=mix(col,uDeep,smoothstep(0.42,-0.05,uv.y)*0.5);
      col+=(hash(uv*uRes)-0.5)*0.016;
      gl_FragColor=vec4(col,1.);
    }`
})));

/* ---- the process map ---- */
const scene = new T.Scene();
scene.fog = new T.Fog(C.deep, 22, 52);
const cam = new T.PerspectiveCamera(34, 1, 0.1, 140);
const rig = new T.Group(); scene.add(rig);

scene.add(new T.AmbientLight(0x6a4f33, 1.1));
const key = new T.DirectionalLight(0xF4D9A0, 1.2); key.position.set(-6, 12, 8); scene.add(key);
const rim = new T.PointLight(C.amber, 0, 11, 2); rim.position.set(0, 2.4, 0); rig.add(rim);

const edgesOf = (g, col, op) => new T.LineSegments(new T.EdgesGeometry(g), new T.LineBasicMaterial({ color: col, transparent: true, opacity: op }));

const LANE_Z = [-3.45, -1.15, 1.15, 3.45];
const LANE_NAME = ['Customer', 'Front office', 'Back office', 'Finance'];
const laneGeo = new T.BoxGeometry(15.4, 0.06, 1.95);
const laneMeshes = LANE_Z.map((z, i) => {
  const m = new T.Mesh(laneGeo, new T.MeshStandardMaterial({ color: 0x2E2015, roughness: 0.85, metalness: 0.2, transparent: true, opacity: 0.62 }));
  m.position.set(0, -0.22, z); rig.add(m);
  const e = edgesOf(laneGeo, C.mocha, 0.42); e.position.copy(m.position); rig.add(e);
  return m;
});

/* each step has an As-Is place and a To-Be place; lane index + x along the lane */
const STEPS = [
  { ax: 6.4, al: 0, tx: 6.4, tl: 1, keep: 1 },
  { ax: 5, al: 2, tx: 4.6, tl: 1, keep: 1 },
  { ax: 3.7, al: 1, tx: 2.8, tl: 1, keep: 1 },
  { ax: 2.5, al: 3, tx: 2.8, tl: 1, keep: 0 },
  { ax: 1.1, al: 2, tx: 1, tl: 2, keep: 1 },   /* approval — the bottleneck */
  { ax: -0.2, al: 0, tx: -0.2, tl: 2, keep: 0 },
  { ax: -1.5, al: 3, tx: -0.9, tl: 2, keep: 1 },
  { ax: -2.8, al: 1, tx: -2.8, tl: 2, keep: 0 },
  { ax: -4, al: 2, tx: -3.1, tl: 1, keep: 1 },
  { ax: -5.2, al: 0, tx: -4.9, tl: 1, keep: 1 },
  { ax: -6.5, al: 3, tx: -6.5, tl: 1, keep: 1 }
];
const BOTTLENECK = 4;
let morph = 0; /* 0 = As-Is, 1 = To-Be */

const stepGeo = new T.BoxGeometry(0.78, 0.3, 0.78);
const nodes = STEPS.map(() => {
  const mat = new T.MeshStandardMaterial({ color: 0x3A2A1A, roughness: 0.5, metalness: 0.35, emissive: new T.Color(C.amber), emissiveIntensity: 0 });
  const m = new T.Mesh(stepGeo, mat); rig.add(m);
  const e = edgesOf(stepGeo, C.mocha, 0.75); rig.add(e);
  return { m, e, mat, glow: 0 };
});
function stepPos(i, out) {
  const s = STEPS[i];
  const x = s.ax + (s.tx - s.ax) * morph;
  const z = LANE_Z[s.al] + (LANE_Z[s.tl] - LANE_Z[s.al]) * morph;
  return out.set(x, 0.1, z);
}

const SEG = 16;
const linkCount = STEPS.length - 1;
const lpos = new Float32Array(linkCount * SEG * 2 * 3);
const lcol = new Float32Array(linkCount * SEG * 2 * 3);
const linkGeo = new T.BufferGeometry();
linkGeo.setAttribute('position', new T.BufferAttribute(lpos, 3));
linkGeo.setAttribute('color', new T.BufferAttribute(lcol, 3));
rig.add(new T.LineSegments(linkGeo, new T.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.8, blending: T.AdditiveBlending, depthWrite: false })));

/* the rework loop: a long arc back from step 7 to step 2, As-Is only */
const RW_SEG = 30;
const rpos = new Float32Array(RW_SEG * 2 * 3);
const reworkGeo = new T.BufferGeometry();
reworkGeo.setAttribute('position', new T.BufferAttribute(rpos, 3));
const reworkMat = new T.LineBasicMaterial({ color: C.amber, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false });
rig.add(new T.LineSegments(reworkGeo, reworkMat));

const vA = new T.Vector3(), vB = new T.Vector3(), vM = new T.Vector3(), vT = new T.Vector3(), vp = new T.Vector3();
const cLink = new T.Color(C.mocha), cLive = new T.Color(C.champ), cHotC = new T.Color(C.amber), cT = new T.Color();

function bez(a, m, b, t, out) { const u = 1 - t; return out.set(0, 0, 0).addScaledVector(a, u * u).addScaledVector(m, 2 * u * t).addScaledVector(b, t * t); }
let reworkFlash = 0;
function rebuildLinks(dt) {
  let o = 0;
  for (let i = 0; i < linkCount; i++) {
    stepPos(i, vA); stepPos(i + 1, vB);
    vM.copy(vA).lerp(vB, 0.5); vM.y += 0.75 + Math.abs(vB.z - vA.z) * 0.22;
    const live = nodes[i].glow > 0.08 || nodes[i + 1].glow > 0.08;
    const dead = (1 - STEPS[i + 1].keep) * morph;
    cT.copy(cLink).lerp(live ? cHotC : cLive, live ? 0.85 : 0.2);
    const op = 1 - dead;
    for (let s = 0; s < SEG; s++) {
      bez(vA, vM, vB, s / SEG, vT);
      lpos[o] = vT.x; lpos[o + 1] = vT.y; lpos[o + 2] = vT.z;
      lcol[o] = cT.r * op; lcol[o + 1] = cT.g * op; lcol[o + 2] = cT.b * op; o += 3;
      bez(vA, vM, vB, (s + 1) / SEG, vT);
      lpos[o] = vT.x; lpos[o + 1] = vT.y; lpos[o + 2] = vT.z;
      lcol[o] = cT.r * op; lcol[o + 1] = cT.g * op; lcol[o + 2] = cT.b * op; o += 3;
    }
  }
  linkGeo.attributes.position.needsUpdate = true;
  linkGeo.attributes.color.needsUpdate = true;

  stepPos(7, vA); stepPos(2, vB);
  vM.copy(vA).lerp(vB, 0.5); vM.y += 3.4;
  let p = 0;
  for (let s = 0; s < RW_SEG; s++) {
    bez(vA, vM, vB, s / RW_SEG, vT); rpos[p] = vT.x; rpos[p + 1] = vT.y; rpos[p + 2] = vT.z; p += 3;
    bez(vA, vM, vB, (s + 1) / RW_SEG, vT); rpos[p] = vT.x; rpos[p + 1] = vT.y; rpos[p + 2] = vT.z; p += 3;
  }
  reworkGeo.attributes.position.needsUpdate = true;
  reworkMat.opacity = Math.max(0, (1 - morph) * (0.18 + reworkFlash));
  reworkFlash = Math.max(0, reworkFlash - dt * 1.6);
}

/* work items */
const N = reduce ? 120 : 520;
const ppos = new Float32Array(N * 3), pcol = new Float32Array(N * 3), psz = new Float32Array(N);
const P = []; for (let i = 0; i < N; i++) { P.push({ on: false }); ppos[i * 3 + 1] = -99; }
const pgeo = new T.BufferGeometry();
pgeo.setAttribute('position', new T.BufferAttribute(ppos, 3));
pgeo.setAttribute('color', new T.BufferAttribute(pcol, 3));
pgeo.setAttribute('size', new T.BufferAttribute(psz, 1));
const pts = new T.Points(pgeo, new T.ShaderMaterial({
  transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexColors: true,
  uniforms: { px: { value: DPR } },
  vertexShader: 'attribute float size;varying vec3 vC;uniform float px;void main(){vC=color;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=size*px*(165./-mv.z);gl_Position=projectionMatrix*mv;}',
  fragmentShader: 'varying vec3 vC;void main(){vec2 d=gl_PointCoord-.5;float r=length(d);float a=smoothstep(.5,0.,r);a*=a;gl_FragColor=vec4(vC*a*1.8,a);}'
}));
pts.frustumCulled = false; rig.add(pts);

const cItem = new T.Color(C.champ), cBad = new T.Color(C.amber);
function nextKept(i) { let j = i + 1; while (j < STEPS.length && morph > 0.5 && !STEPS[j].keep) j++; return j; }
function spawnItem() {
  for (let i = 0; i < N; i++) if (!P[i].on) {
    P[i].on = true; P[i].node = 0; P[i].t = 0; P[i].wait = 0; P[i].bad = false;
    P[i].size = 1.5 + Math.random() * 0.7; P[i].off = (Math.random() - 0.5) * 0.42;
    return P[i];
  }
}
let handoffs = 0, rework = 0, cycle = 0, shownCycle = 0;
function tickItems(dt) {
  const speed = morph > 0.5 ? 2.5 : 1.35;
  for (let i = 0; i < N; i++) {
    const p = P[i];
    if (!p.on) { ppos[i * 3 + 1] = -99; psz[i] = 0; continue; }
    if (p.wait > 0) {
      p.wait -= dt;
      stepPos(p.node, vA);
      ppos[i * 3] = vA.x + p.off; ppos[i * 3 + 1] = vA.y + 0.35 + Math.sin(clock * 5 + i) * 0.06; ppos[i * 3 + 2] = vA.z + p.off;
      pcol[i * 3] = cBad.r; pcol[i * 3 + 1] = cBad.g; pcol[i * 3 + 2] = cBad.b;
      psz[i] = p.size * 1.2;
      continue;
    }
    const to = nextKept(p.node);
    if (to >= STEPS.length) { p.on = false; ppos[i * 3 + 1] = -99; psz[i] = 0; continue; }
    p.t += dt * speed / Math.max(0.4, Math.abs(STEPS[to].ax - STEPS[p.node].ax) * 0.55);
    if (p.t >= 1) {
      p.node = to; p.t = 0;
      handoffs++; if (hud.hand) hud.hand.textContent = String(handoffs);
      nodes[to].glow = 1;
      if (morph < 0.5 && to === BOTTLENECK) { p.wait = 0.5 + Math.random() * 0.9; }
      if (morph < 0.5 && to === 7 && Math.random() < 0.34) {
        rework++; if (hud.rew) hud.rew.textContent = String(rework);
        reworkFlash = 1; p.node = 2; p.bad = true;
      }
      continue;
    }
    stepPos(p.node, vA); stepPos(to, vB);
    vM.copy(vA).lerp(vB, 0.5); vM.y += 0.75 + Math.abs(vB.z - vA.z) * 0.22;
    bez(vA, vM, vB, p.t, vT);
    ppos[i * 3] = vT.x + p.off * 0.3; ppos[i * 3 + 1] = vT.y; ppos[i * 3 + 2] = vT.z + p.off * 0.3;
    const c = p.bad ? cBad : cItem;
    pcol[i * 3] = c.r; pcol[i * 3 + 1] = c.g; pcol[i * 3 + 2] = c.b;
    psz[i] = p.size * (0.75 + 0.25 * Math.sin(p.t * Math.PI));
  }
  pgeo.attributes.position.needsUpdate = true;
  pgeo.attributes.color.needsUpdate = true;
  pgeo.attributes.size.needsUpdate = true;
}

/* swimlane labels, drawn in HTML and tracked from 3D to screen */
const laneEls = LANE_NAME.map(n => {
  const d = document.createElement('div'); d.textContent = n;
  d.style.cssText = 'position:absolute;pointer-events:none;font:300 10px Jost,sans-serif;letter-spacing:.2em;text-transform:uppercase;color:#9C8A70;opacity:0;transform:translate(0,-50%);white-space:nowrap;padding-left:14px;transition:opacity .6s';
  laneHost.appendChild(d); return d;
});
const vProj = new T.Vector3();

/* the cycle: As-Is -> Analysis -> To-Be, repeating, not scroll-driven */
let clock = 0, cycleT = 0, phase = '', spawnT = 0;
const AS = 4.4, STUDY = 1.8, TO = 4.4, HOLD = 1.1;
function setPhase(p, note) { if (phase === p) return; phase = p; if (hud.phase) hud.phase.textContent = p; if (hud.note) hud.note.textContent = note; host.dataset.phase = p.toLowerCase(); }
function startCycle() {
  cycleT = 0; handoffs = 0; rework = 0; morph = 0; cycle = 0;
  if (hud.hand) hud.hand.textContent = '0'; if (hud.rew) hud.rew.textContent = '0';
  setPhase('As-Is', 'Work crosses all four lanes, queues at approval, and a third of it comes back for rework.');
}

let px = 0, py = 0, tx = 0, ty = 0;
addEventListener('pointermove', e => { tx = e.clientX / innerWidth - .5; ty = e.clientY / innerHeight - .5; }, { passive: true });

let composer = null;
if (T.EffectComposer && T.UnrealBloomPass) {
  composer = new T.EffectComposer(renderer);
  composer.addPass(new T.RenderPass(bgScene, bgCam));
  const mp = new T.RenderPass(scene, cam); mp.clear = false; composer.addPass(mp);
  composer.addPass(new T.UnrealBloomPass(new T.Vector2(512, 512), 0.78, 0.6, 0.55));
}

function size() {
  const w = host.clientWidth, h = host.clientHeight;
  if (!w || !h) return; /* hero hidden (Track sheet) */
  renderer.setSize(w, h); if (composer) composer.setSize(w, h);
  bgUni.uRes.value.set(w, h);
  cam.aspect = w / h;
  const narrow = w < 980;
  cam.fov = narrow ? 52 : 34;
  cam.updateProjectionMatrix();
  rig.position.set(narrow ? 0 : 2.6, narrow ? 0.4 : 0, 0);
}
addEventListener('resize', size, { passive: true }); size();

let last = performance.now(), running = true, onScreen = true;
document.addEventListener('visibilitychange', () => { running = !document.hidden; last = performance.now(); });
/* skip every frame while the hero is off screen or hidden */
new IntersectionObserver(es => { onScreen = es[es.length - 1].isIntersecting; last = performance.now(); }).observe(host);

function frame(now) {
  requestAnimationFrame(frame);
  if (!running || !onScreen) { last = now; return; }
  const dt = Math.min(.05, (now - last) / 1000); last = now;

  clock += dt;

  /* the light drifts gently and leans toward the pointer */
  bgUni.uTime.value = clock; bgUni.uProg.value = 0;
  bgUni.uLight.value.set(0.68 + px * 0.02, 0.36);
  px += (tx - px) * .045; py += (ty - py) * .045;

  cycleT += dt;
  if (!phase) startCycle();
  if (phase === 'As-Is' && cycleT > AS) setPhase('Analysis', 'Three steps add nothing. The approval queue is the constraint. The loop is avoidable.');
  if (phase === 'Analysis' && cycleT > AS + STUDY) setPhase('To-Be', 'Two lanes instead of four, three steps gone, no loop back. The same work, finished sooner.');
  if (phase === 'To-Be' && cycleT > AS + STUDY + TO + HOLD) { phase = ''; }

  const want = (phase === 'To-Be') ? 1 : (phase === 'Analysis' ? Math.min(1, (cycleT - AS) / STUDY) : 0);
  morph += (want - morph) * Math.min(1, dt * 2.6);

  spawnT -= dt;
  if (spawnT <= 0 && phase && phase !== 'Analysis') { spawnItem(); spawnT = (morph > 0.5 ? 0.1 : 0.17); }

  nodes.forEach((n, i) => {
    stepPos(i, vp);
    const gone = (1 - STEPS[i].keep) * morph;
    n.m.position.copy(vp); n.e.position.copy(vp);
    const sc = (1 - gone) * (1 + n.glow * 0.4);
    n.m.scale.setScalar(Math.max(0.001, sc)); n.e.scale.setScalar(Math.max(0.001, sc));
    n.m.rotation.y = n.e.rotation.y = clock * 0.25 + i;
    n.glow = Math.max(0, n.glow - dt * 2.1);
    const queue = (morph < 0.5 && i === BOTTLENECK) ? 0.45 + Math.sin(clock * 4) * 0.2 : 0;
    n.mat.emissiveIntensity = n.glow * 0.9 + queue;
    n.mat.color.setHex(queue > 0 ? 0x6A4320 : 0x3A2A1A);
  });
  laneMeshes.forEach((m, i) => { const used = morph < 0.5 ? 1 : (i === 1 || i === 2 ? 1 : 0.25); m.material.opacity = 0.22 + used * 0.42; });

  rebuildLinks(dt);
  tickItems(dt);

  const target = morph > 0.5 ? 4 : 19;
  cycle += (target - cycle) * Math.min(1, dt * 1.5);
  if (Math.abs(cycle - shownCycle) > 0.3) {
    shownCycle = cycle;
    if (hud.cyc) hud.cyc.textContent = Math.round(cycle) + 'd';
    if (hud.bar) hud.bar.style.width = Math.min(100, cycle / 20 * 100) + '%';
  }
  rim.intensity = phase === 'As-Is' ? 1.3 : 0.5;

  const a = clock * 0.07 + px * 0.7, R = 19;
  cam.position.set(Math.sin(a) * R * 0.5 - 2, 9.4 - py * 3.2, Math.cos(a) * R);
  cam.lookAt(rig.position.x * 0.55, 0, 0);
  cam.updateMatrixWorld();

  for (let i = 0; i < laneEls.length; i++) {
    /* lifted off the lane plane so the far lanes clear the HUD card in the bottom-right */
    vProj.set(8.1 + rig.position.x, 1.9, LANE_Z[i]);
    vProj.project(cam);
    const hw = host.clientWidth, hh = host.clientHeight;
    const sx = host.offsetLeft + (vProj.x * 0.5 + 0.5) * hw, sy = host.offsetTop + (-vProj.y * 0.5 + 0.5) * hh;
    const el = laneEls[i];
    el.style.left = Math.min(sx, host.offsetLeft + hw - 168) + 'px'; el.style.top = sy + 'px';
    const lit = morph < 0.5 ? true : (i === 1 || i === 2);
    el.style.opacity = (vProj.z < 1 && lit) ? 0.62 : 0;
  }

  if (composer) composer.render(); else { renderer.render(bgScene, bgCam); renderer.render(scene, cam); }
}

if (reduce) {
  startCycle(); cycleT = AS + 0.5; morph = 0;
  rebuildLinks(0); tickItems(0);
  cam.position.set(-2, 9.4, 19); cam.lookAt(rig.position.x * .55, 0, 0);
  if (composer) composer.render(); else { renderer.render(bgScene, bgCam); renderer.render(scene, cam); }
  new ResizeObserver(() => { size(); if (composer) composer.render(); else { renderer.render(bgScene, bgCam); renderer.render(scene, cam); } }).observe(host);
} else { requestAnimationFrame(frame); new ResizeObserver(size).observe(host); }
}
}
