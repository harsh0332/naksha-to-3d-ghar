// naksha-to-3d-ghar viewer: plan JSON (feet) -> 3D house you can look at, walk in and tour.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const PLAN = window.__PLAN__;
const S = PLAN.units === 'm' ? 1 : 0.3048; // plan units -> metres
const PW = PLAN.plot.w, PD = PLAN.plot.d, H = PLAN.wallHeight || 10;
const Q = new URLSearchParams(location.search);
const fixed = (k) => (Q.has(k) ? parseFloat(Q.get(k)) : null);
const P = {
  view: Q.get('view') || 'doll', still: Q.get('still'), t: fixed('t'), b: fixed('b'), c: fixed('c'),
  ui: Q.get('ui') !== '0', clay: Q.get('clay') === '1', labels: Q.get('labels') !== '0',
};
if (P.still) P.view = 'still';

// ---------- renderer, scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(P.clay ? '#eceae4' : '#e9eef3');

const root = new THREE.Group(); // inside root: x = plan x, z = plan y, y = height, all in plan units
root.scale.setScalar(S);
root.position.set((-PW / 2) * S, 0, (-PD / 2) * S);
scene.add(root);
const W = (x, h, y) => new THREE.Vector3((x - PW / 2) * S, h * S, (y - PD / 2) * S);

const hemi = new THREE.HemisphereLight('#ffffff', '#b9b2a4', 0.95);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff4e2', 1.9);
sun.position.set(-PW * S * 0.9, PD * S * 1.6, PD * S * 0.9);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
const sc = Math.max(PW, PD) * S * 0.95;
Object.assign(sun.shadow.camera, { left: -sc, right: sc, top: sc, bottom: -sc, near: 0.1, far: 120 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
scene.add(sun);
const roomLights = new THREE.Group(); scene.add(roomLights);

// ---------- materials ----------
const GEO = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, 24);
const SPH = new THREE.SphereGeometry(0.5, 20, 14);
const mats = new Map();
function M(color, o = {}) {
  const key = color + JSON.stringify(o);
  if (mats.has(key)) return mats.get(key);
  const c = P.clay && !o.keep ? '#f3f1ec' : color;
  const m = new THREE.MeshStandardMaterial({
    color: c, roughness: o.rough ?? 0.88, metalness: o.metal ?? 0,
    transparent: !!o.alpha, opacity: o.alpha ?? 1, emissive: o.glow ? new THREE.Color(o.glow) : undefined,
    emissiveIntensity: o.glow ? 1.2 : 0,
  });
  mats.set(key, m); return m;
}
function B(g, w, h, d, x, y, z, color, o = {}) { // box: (x,z) centre, y = bottom
  const m = new THREE.Mesh(o.cyl ? CYL : o.sph ? SPH : GEO, M(color, o));
  m.scale.set(w, h, d); m.position.set(x, y + h / 2, z);
  m.castShadow = o.cast !== false && !o.alpha; m.receiveShadow = true;
  g.add(m); return m;
}

// ---------- floors, plinth, ground ----------
const FLOOR = { marble: '#ece7dc', tile: '#ddd6c8', wood: '#c39a6b', kitchen: '#d6cfc0', bath: '#bfd3d8', stone: '#bdb6a8', pooja: '#f1dca6' };
const shell = new THREE.Group(); root.add(shell);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), M(P.clay ? '#e6e3dc' : '#dfe5dc', { keep: true }));
ground.rotation.x = -Math.PI / 2; ground.position.y = -0.62 * S; ground.receiveShadow = true; scene.add(ground);
B(shell, PW + 1, 0.5, PD + 1, PW / 2, -0.6, PD / 2, '#cfc9bd');
B(shell, 5, 0.3, 2.2, 4.25, -0.6, PD + 1.4, '#c4beb2'); // entry step
const floors = [];
for (const r of PLAN.rooms) floors.push(B(shell, r.w, 0.1, r.d, r.x + r.w / 2, -0.1, r.y + r.d / 2, FLOOR[r.floor] || FLOOR.tile, { cast: false }));

// ---------- walls ----------
const wallMeshes = []; const wallRects = []; const caps = new THREE.Group(); shell.add(caps);
function seg(axis, c, a, b, y0, y1, t, order) {
  if (b - a < 0.01 || y1 - y0 < 0.01) return;
  const alongX = axis === 'y';
  const w = alongX ? b - a : t, d = alongX ? t : b - a, x = alongX ? (a + b) / 2 : c, z = alongX ? c : (a + b) / 2;
  const m = B(shell, w, y1 - y0, d, x, y0, z, '#f4f1ea');
  m.userData = { y0, h: y1 - y0, order };
  wallMeshes.push(m);
  if (y1 >= H - 0.01) { const cp = B(caps, w, 0.12, d, x, y1, z, '#3b3a38', { keep: true, cast: false }); cp.userData = { wall: m }; }
  if (y0 < 5) wallRects.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 });
}
const fit = new THREE.Group(); root.add(fit); const fitItems = [];
function fitOpening(o, axis, c, sill, head, t) {
  const g = new THREE.Group(); const alongX = axis === 'y'; const len = o.to - o.from;
  g.position.set(alongX ? o.from : c, 0, alongX ? c : o.from);
  if (!alongX) g.rotation.y = -Math.PI / 2; // local +x runs along the wall
  fit.add(g); g.userData.order = (alongX ? c : o.from) ; fitItems.push(g);
  const wood = o.main ? '#6b4a2f' : '#9a7350';
  if (o.type === 'door') {
    B(g, 0.18, head, t + 0.1, 0.09, 0, 0, wood); B(g, 0.18, head, t + 0.1, len - 0.09, 0, 0, wood); B(g, len, 0.18, t + 0.1, len / 2, head - 0.18, 0, wood);
    const hinge = new THREE.Group(); hinge.position.set(0.18, 0, 0); hinge.rotation.y = (o.swing || 1) * -1.25; g.add(hinge);
    B(hinge, len - 0.36, head - 0.22, 0.14, (len - 0.36) / 2, 0.02, 0, o.main ? '#7b5636' : '#b08a63');
    B(hinge, 0.12, 0.5, 0.26, len - 0.75, 3.2, 0, '#c9a24b', { metal: 0.6, rough: 0.4 });
  } else if (o.type === 'window' || o.type === 'vent') {
    const fr = '#8a6a4c';
    B(g, len, 0.14, t + 0.06, len / 2, sill, 0, fr); B(g, len, 0.14, t + 0.06, len / 2, head - 0.14, 0, fr);
    B(g, 0.14, head - sill, t + 0.06, 0.07, sill, 0, fr); B(g, 0.14, head - sill, t + 0.06, len - 0.07, sill, 0, fr);
    if (o.type === 'window') B(g, 0.1, head - sill, 0.1, len / 2, sill, 0, fr);
    B(g, len - 0.2, head - sill - 0.2, 0.05, len / 2, sill + 0.1, 0, '#a9d3e6', { alpha: 0.32, rough: 0.1, keep: true });
  }
}
(function buildWalls() {
  const lines = new Map();
  const add = (axis, c, a, b) => { const k = axis + ':' + c; if (!lines.has(k)) lines.set(k, []); lines.get(k).push([a, b]); };
  for (const r of PLAN.rooms) {
    if (r.open) continue;
    add('y', r.y, r.x, r.x + r.w); add('y', r.y + r.d, r.x, r.x + r.w);
    add('x', r.x, r.y, r.y + r.d); add('x', r.x + r.w, r.y, r.y + r.d);
  }
  for (const [k, iv] of lines) {
    const [axis, cs] = k.split(':'); const c = +cs;
    iv.sort((p, q) => p[0] - q[0]); const merged = [];
    for (const i of iv) { const l = merged[merged.length - 1]; if (l && i[0] <= l[1] + 1e-6) l[1] = Math.max(l[1], i[1]); else merged.push([...i]); }
    const outer = axis === 'x' ? c === 0 || c === PW : c === 0 || c === PD;
    const t = outer ? 0.75 : 0.45;
    const ops = (PLAN.openings || []).filter((o) => o.axis === axis && o.at === c);
    for (const [a, b] of merged) {
      const cuts = ops.filter((o) => o.from >= a - 1e-6 && o.to <= b + 1e-6).sort((p, q) => p.from - q.from);
      let cur = a - t / 2;
      for (const o of cuts) {
        const order = axis === 'y' ? c : (cur + o.from) / 2;
        seg(axis, c, cur, o.from, 0, H, t, order);
        const sill = o.sill ?? (o.type === 'window' ? 3 : o.type === 'vent' ? 6.6 : 0);
        const head = o.head ?? (o.type === 'vent' ? 8.2 : 7);
        seg(axis, c, o.from, o.to, 0, sill, t, order); seg(axis, c, o.from, o.to, head, H, t, order);
        fitOpening(o, axis, c, sill, head, t); cur = o.to;
      }
      seg(axis, c, cur, b + t / 2, 0, H, t, axis === 'y' ? c : (cur + b) / 2);
    }
  }
  for (const r of PLAN.railings || []) seg(r.axis, r.at, r.from, r.to, 0, 3, 0.3, r.axis === 'y' ? r.at : r.from);
  for (const [x, y] of PLAN.columns || []) { const m = B(shell, 0.9, H, 0.9, x, 0, y, '#f4f1ea'); m.userData = { y0: 0, h: H, order: y }; wallMeshes.push(m); }
})();
const ceiling = new THREE.Group(); root.add(ceiling);
B(ceiling, PW + 1.6, 0.5, PD + 1.6, PW / 2, H, PD / 2, '#fbfaf7', { cast: false, keep: true });
B(ceiling, PW + 0.8, 1.6, 0.4, PW / 2, H + 0.5, PD + 0.2, '#efece5', { cast: false });

// ---------- furniture ----------
const C = { wood: '#a67c52', dark: '#6f4f33', fabric: '#6f8f8a', cream: '#e6dfd0', white: '#f6f4ef', terra: '#c97b63', blue: '#6fa3d8', leaf: '#5e8f5a', stone: '#3f3f41', steel: '#c9ccd1', brass: '#c9a24b', black: '#1d1d1f', pot: '#b9694a' };
const legs = (g, w, d, h, col, inset = 0.25, th = 0.18) => { for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(g, th, h, th, sx * (w / 2 - inset), 0, sz * (d / 2 - inset), col); };
const F = {
  sofa(g, i) { const w = i.w || 7, d = 3; B(g, w, 1.35, d, 0, 0.25, 0, C.fabric); B(g, w, 1.5, 0.7, 0, 1.6, -d / 2 + 0.35, C.fabric); for (const s of [-1, 1]) B(g, 0.6, 2.1, d, s * (w / 2 - 0.3), 0.25, 0, C.fabric); const n = Math.round((w - 1.2) / 2); for (let k = 0; k < n; k++) B(g, (w - 1.4) / n - 0.12, 0.35, d - 1, -w / 2 + 0.7 + ((w - 1.4) / n) * (k + 0.5), 1.6, 0.25, '#86a39e'); B(g, 1.1, 1, 0.4, -w / 2 + 1.3, 1.95, -0.4, C.terra); },
  armchair(g) { B(g, 2.6, 1.3, 2.6, 0, 0.25, 0, C.terra); B(g, 2.6, 1.6, 0.6, 0, 1.55, -1, C.terra); for (const s of [-1, 1]) B(g, 0.5, 2, 2.6, s * 1.05, 0.25, 0, C.terra); },
  centerTable(g) { B(g, 3.6, 0.16, 2, 0, 1.25, 0, C.wood); legs(g, 3.6, 2, 1.25, C.dark); B(g, 0.9, 0.5, 0.9, 0.6, 1.41, 0, C.leaf, { sph: true }); },
  rug(g, i) { B(g, i.w || 7, 0.05, i.d || 5, 0, 0, 0, '#c9b28f', { cast: false }); B(g, (i.w || 7) - 0.8, 0.06, (i.d || 5) - 0.8, 0, 0, 0, '#d9c7a8', { cast: false }); },
  tvUnit(g, i) { const w = i.w || 6; B(g, w, 1.5, 1.4, 0, 0, 0, C.wood); B(g, w * 0.78, 2.7, 0.14, 0, 3.1, -0.55, C.black, { rough: 0.3, keep: true }); B(g, w + 1.2, 5.6, 0.12, 0, 1.7, -0.66, '#d9cdb8'); },
  console(g) { B(g, 3.4, 0.16, 1.1, 0, 2.6, 0, C.wood); legs(g, 3.4, 1.1, 2.6, C.dark, 0.15, 0.14); B(g, 0.5, 0.9, 0.5, -0.9, 2.76, 0, C.brass, { cyl: true, metal: 0.5 }); },
  diningTable(g) { B(g, 6, 0.2, 3.3, 0, 2.35, 0, C.wood); legs(g, 6, 3.3, 2.35, C.dark, 0.35, 0.25); const ch = (x, z, r) => { const c = new THREE.Group(); c.position.set(x, 0, z); c.rotation.y = r; g.add(c); B(c, 1.45, 0.16, 1.45, 0, 1.45, 0, C.cream); legs(c, 1.45, 1.45, 1.45, C.dark, 0.12, 0.12); B(c, 1.45, 1.6, 0.14, 0, 1.6, -0.65, C.dark); }; for (const x of [-1.9, 0, 1.9]) { ch(x, 2.25, Math.PI); ch(x, -2.25, 0); } B(g, 1.2, 0.3, 1.2, 0, 2.55, 0, C.brass, { cyl: true, metal: 0.5 }); },
  bed(g, i) { const w = i.w || 6, d = 6.6, col = i.kids ? C.blue : C.terra; B(g, w + 0.3, 1.1, d + 0.2, 0, 0, 0, C.dark); B(g, w, 0.7, d, 0, 1.1, 0, C.white); B(g, w + 0.3, 3.6, 0.35, 0, 0, -d / 2 - 0.1, C.wood); B(g, w + 0.05, 0.74, d * 0.58 + 0.06, 0, 1.12, d * 0.21 + 0.03, col); for (const s of i.w && i.w < 5.5 ? [0] : [-1, 1]) B(g, w / 2 - 0.7, 0.4, 1.3, s * (w / 4), 1.8, -d / 2 + 1.1, C.cream); },
  sideTable(g) { B(g, 1.6, 1.8, 1.5, 0, 0, 0, C.wood); B(g, 0.5, 1.1, 0.5, 0, 1.8, 0, C.cream, { cyl: true }); B(g, 0.9, 0.7, 0.9, 0, 2.7, 0, '#f6e7bf', { cyl: true, glow: '#ffe2a0' }); },
  wardrobe(g, i) { const w = i.w || 6; B(g, w, 7.4, 2, 0, 0, 0, C.cream); const n = Math.max(2, Math.round(w / 1.6)); for (let k = 1; k < n; k++) B(g, 0.05, 7.2, 0.04, -w / 2 + (w / n) * k, 0.1, 1.01, '#b9ae9b'); for (let k = 0; k < n; k++) B(g, 0.08, 1, 0.1, -w / 2 + (w / n) * (k + 0.5) + (k % 2 ? -0.3 : 0.3), 3.2, 1.04, C.brass, { metal: 0.5 }); },
  pantry(g, i) { const w = i.w || 4; B(g, w, 7, 1.8, 0, 0, 0, C.cream); B(g, 0.05, 6.8, 0.04, 0, 0.1, 0.91, '#b9ae9b'); },
  dresser(g) { B(g, 3.4, 2.6, 1.5, 0, 0, 0, C.wood); B(g, 2.4, 3.2, 0.1, 0, 2.9, -0.6, '#cfe3ea', { rough: 0.1, keep: true }); B(g, 1.3, 1.4, 1.3, 0, 0, 1.7, C.terra, { cyl: true }); },
  study(g) { B(g, 4.6, 0.16, 2.1, 0, 2.45, 0, C.wood); legs(g, 4.6, 2.1, 2.45, C.dark, 0.15, 0.15); B(g, 1.9, 1.2, 0.1, 0, 2.75, -0.5, C.black, { keep: true }); const c = new THREE.Group(); c.position.set(0, 0, 1.8); c.rotation.y = Math.PI; g.add(c); B(c, 1.5, 0.16, 1.5, 0, 1.5, 0, C.blue); legs(c, 1.5, 1.5, 1.5, C.dark, 0.12, 0.12); B(c, 1.5, 1.6, 0.14, 0, 1.6, -0.68, C.blue); B(g, 4.6, 0.14, 0.8, 0, 5, -0.65, C.wood); },
  counter(g, i) { const w = i.w || 8; B(g, w, 2.75, 1.9, 0, 0, 0, C.cream); B(g, w + 0.05, 0.14, 2.05, 0, 2.75, 0, C.stone, { rough: 0.35 }); const n = Math.round(w / 2); for (let k = 1; k < n; k++) B(g, 0.04, 2.5, 0.04, -w / 2 + (w / n) * k, 0.12, 0.96, '#b9ae9b'); if (i.hob) { B(g, 2.2, 0.08, 1.3, w * 0.18, 2.89, 0, C.black, { keep: true }); for (const s of [-0.5, 0.5]) B(g, 0.6, 0.06, 0.6, w * 0.18 + s, 2.97, 0, C.steel, { cyl: true, metal: 0.6 }); B(g, 2.4, 0.5, 1.5, w * 0.18, 6.3, -0.2, C.steel, { metal: 0.5, rough: 0.4 }); } if (i.sink) { B(g, 2.2, 0.06, 1.3, 0, 2.89, 0, C.steel, { metal: 0.7, rough: 0.3 }); B(g, 0.12, 0.9, 0.12, 0, 2.9, -0.6, C.steel, { cyl: true, metal: 0.7 }); } },
  fridge(g) { B(g, 2.5, 6, 2.4, 0, 0, 0, C.steel, { metal: 0.4, rough: 0.45 }); B(g, 2.5, 0.04, 0.03, 0, 3.9, 1.21, '#8f9399'); B(g, 0.08, 1.2, 0.1, -0.9, 4.3, 1.25, '#7c8086'); B(g, 0.08, 1.6, 0.1, -0.9, 1.9, 1.25, '#7c8086'); },
  washer(g) { B(g, 2, 2.9, 2, 0, 0, 0, C.white); B(g, 1.2, 1.2, 0.08, 0, 0.9, 1, '#7f8a93', { cyl: false, keep: true }); },
  shelf(g) { B(g, 3, 6, 1, 0, 0, 0, C.wood); for (const y of [1.4, 2.9, 4.4]) B(g, 2.8, 0.9, 0.06, 0, y, 0.5, C.cream); },
  mandir(g) { B(g, 2.8, 1.6, 2, 0, 0, 0, C.wood); B(g, 2.8, 0.14, 2, 0, 1.6, 0, C.dark); for (const s of [-1, 1]) B(g, 0.22, 3.2, 0.22, s * 1.2, 1.74, 0.8, C.wood); B(g, 2.8, 3.2, 0.14, 0, 1.74, -0.9, '#e9d7a8'); B(g, 3.1, 0.22, 2.2, 0, 4.94, 0, C.dark); B(g, 2.3, 0.5, 1.7, 0, 5.16, 0, C.wood); B(g, 1.5, 0.5, 1.2, 0, 5.66, 0, C.wood); B(g, 0.5, 0.7, 0.5, 0, 6.16, 0, C.brass, { cyl: true, metal: 0.6 }); B(g, 1.1, 1.5, 0.5, 0, 1.76, -0.5, C.brass, { metal: 0.6, rough: 0.4 }); for (const s of [-0.75, 0.75]) B(g, 0.3, 0.3, 0.3, s, 1.76, 0.6, '#ffcf70', { sph: true, glow: '#ffb347' }); },
  wc(g) { B(g, 1.5, 1.4, 1.9, 0, 0, 0.35, C.white, { cyl: true }); B(g, 1.6, 2.6, 0.6, 0, 0, -0.6, C.white); },
  basin(g) { B(g, 2, 0.5, 1.4, 0, 2.6, 0, C.white); B(g, 0.5, 2.6, 0.5, 0, 0, -0.2, C.white, { cyl: true }); B(g, 1.6, 2.2, 0.08, 0, 4, -0.62, '#cfe3ea', { rough: 0.1, keep: true }); },
  shower(g) { B(g, 2.8, 0.12, 2.6, 0, 0, 0, '#a9bcc2', { cast: false }); B(g, 0.06, 6.6, 2.6, -1.4, 0, 0, '#a9d3e6', { alpha: 0.28, keep: true }); B(g, 0.1, 6.6, 0.1, 1.2, 0, -1.1, C.steel, { cyl: true, metal: 0.7 }); B(g, 0.7, 0.1, 0.7, 0.9, 6.5, -0.8, C.steel, { cyl: true, metal: 0.7 }); },
  plant(g) { B(g, 1.1, 1.2, 1.1, 0, 0, 0, C.pot, { cyl: true }); B(g, 0.12, 1.6, 0.12, 0, 1.2, 0, C.dark, { cyl: true }); B(g, 1.9, 1.9, 1.9, 0, 2.2, 0, C.leaf, { sph: true }); B(g, 1.3, 1.3, 1.3, 0.3, 3.5, 0.1, '#6fa06a', { sph: true }); },
  jhoola(g) { for (const s of [-1, 1]) { B(g, 0.18, 6.6, 0.18, s * 2.4, 0, 0, C.dark); B(g, 0.05, 4.4, 0.05, s * 1.9, 2.2, 0, C.brass, { metal: 0.6 }); } B(g, 5.2, 0.2, 0.2, 0, 6.6, 0, C.dark); B(g, 4.2, 0.22, 1.7, 0, 2, 0, C.wood); B(g, 4.2, 1.4, 0.16, 0, 2.2, -0.78, C.wood); B(g, 3.8, 0.3, 1.4, 0, 2.22, 0.05, C.terra); },
};
const furn = new THREE.Group(); root.add(furn); const items = [];
for (const i of PLAN.furniture || []) {
  if (!F[i.type]) continue;
  const g = new THREE.Group(); g.position.set(i.x, 0, i.y); g.rotation.y = ((i.rot || 0) * Math.PI) / 180;
  F[i.type](g, i); g.userData = { item: i, order: i.y }; furn.add(g); items.push(g);
}
// ceiling fans + room lights (interior views)
const fans = new THREE.Group(); root.add(fans);
for (const r of PLAN.rooms) {
  if (r.open || r.w * r.d < 60) { if (!r.open) addLight(r, 0.5); continue; }
  const g = new THREE.Group(); g.position.set(r.x + r.w / 2, H - 1.1, r.y + r.d / 2); fans.add(g);
  B(g, 0.12, 1.1, 0.12, 0, 0, 0, C.dark, { cyl: true }); B(g, 0.7, 0.3, 0.7, 0, -0.25, 0, C.dark, { cyl: true });
  for (let k = 0; k < 3; k++) { const bl = new THREE.Group(); bl.rotation.y = (k * Math.PI * 2) / 3; g.add(bl); B(bl, 2.4, 0.05, 0.5, 1.4, -0.12, 0, C.wood); }
  addLight(r, 1);
}
function addLight(r, k) {
  const l = new THREE.PointLight('#fff1dc', 2.1 * k * Math.sqrt(r.w * r.d) * S, 14, 1.6);
  l.position.copy(W(r.x + r.w / 2, H - 1.4, r.y + r.d / 2)); roomLights.add(l);
}

// ---------- labels (plan view) ----------
const labels = new THREE.Group(); root.add(labels);
for (const r of PLAN.rooms) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const x = cv.getContext('2d');
  x.textAlign = 'center'; x.fillStyle = '#ffffffd9'; x.beginPath(); x.roundRect(16, 40, 480, 180, 36); x.fill(); x.fillStyle = '#1d2433';
  let fs = 74; x.font = `700 ${fs}px system-ui, -apple-system, Segoe UI, sans-serif`;
  while (x.measureText(r.name).width > 440 && fs > 30) { fs -= 4; x.font = `700 ${fs}px system-ui, -apple-system, Segoe UI, sans-serif`; }
  x.fillText(r.name, 256, 118);
  x.font = '500 56px system-ui, -apple-system, Segoe UI, sans-serif'; x.fillStyle = '#4a5468';
  const u = PLAN.units === 'm' ? ' m' : "'";
  x.fillText(`${r.w}${u} x ${r.d}${u}`, 256, 196);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  const k = Math.min(r.w * 0.86, r.d * 1.5, 9); sp.scale.set(k, k / 2, 1);
  sp.position.set(r.x + r.w / 2, H + 0.6, r.y + r.d / 2); sp.renderOrder = 10; labels.add(sp);
}

// ---------- cameras ----------
const persp = new THREE.PerspectiveCamera(40, 1, 0.05, 400);
const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 400);
let cam = persp;
const controls = new OrbitControls(persp, renderer.domElement);
controls.enableDamping = true; controls.maxPolarAngle = Math.PI * 0.49; controls.target.set(0, 1, 0);
const span = Math.max(PW, PD) * S;
const DOLL = new THREE.Vector3(span * 0.62, span * 1.45, span * 1.0);
const TOPV = new THREE.Vector3(0, span * 3.1, 0.001);
const EYE = 5.2;
const walk = { x: PW * 0.14, y: PD + 6, yaw: 0, pitch: 0 };
const keys = {}; let fwd = 0;
let view = P.view, build = P.b ?? 1, tourT = P.t ?? 0, playing = { build: false, tour: false };
const still = P.still && (PLAN.stills || []).find((s) => s.name === P.still);
const pts = (PLAN.tour || []).map(([x, y]) => W(x, EYE, y));
const curve = pts.length > 1 ? new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5) : null;

function setView(v) {
  view = v;
  const inside = v === 'walk' || v === 'tour' || v === 'still';
  ceiling.visible = inside; fans.visible = inside; caps.visible = !inside; roomLights.visible = inside;
  labels.visible = P.labels && v === 'top';
  const out = v === 'still' && still && still.outside;
  hemi.intensity = out ? 1.0 : inside ? 0.62 : v === 'top' ? 1.25 : 1.0; sun.intensity = out ? 1.8 : inside ? 0.0 : v === 'top' ? 1.1 : 1.8; sun.castShadow = v !== 'top';
  if (out) { roomLights.visible = false; sun.position.set(-PW * S * 0.6, PD * S * 1.2, PD * S * 1.6); }
  scene.background.set(inside ? '#cfe3f2' : P.clay ? '#eceae4' : '#e9eef3');
  controls.enabled = v === 'doll';
  cam = v === 'top' ? ortho : persp;
  if (v === 'doll') { persp.fov = innerWidth < innerHeight ? 52 : 36; persp.position.copy(DOLL); controls.target.set(0, 1, 0); }
  if (v === 'walk') { persp.fov = 78; }
  if (v === 'tour') { persp.fov = 78; }
  if (v === 'still' && still) { persp.fov = fixed('fov') ?? (still.fov || 80); persp.position.copy(W(still.p[0], still.h || EYE, still.p[1])); persp.lookAt(W(still.l[0], (still.h || EYE) - 0.6, still.l[1])); }
  document.querySelectorAll('#bar button[data-v]').forEach((b) => b.classList.toggle('on', b.dataset.v === v));
  const hint = document.getElementById('hint');
  if (hint) hint.textContent = v === 'walk' ? 'Drag to look · W A S D or hold the arrow button to walk' : v === 'top' ? 'Drag furniture to move it' : v === 'doll' ? 'Drag to rotate · scroll to zoom' : '';
  const go = document.getElementById('go'); if (go) go.style.display = v === 'walk' ? 'flex' : 'none';
  resize();
}
function resize() {
  const w = window.innerWidth, h = window.innerHeight; renderer.setSize(w, h);
  persp.aspect = w / h; persp.updateProjectionMatrix();
  const m = 1.14, pw = PW * S * m, pd = PD * S * m, a = w / h; let hw = pw / 2, hh = pd / 2;
  if (hw / hh < a) hw = hh * a; else hh = hw / a;
  ortho.left = -hw; ortho.right = hw; ortho.top = hh; ortho.bottom = -hh; ortho.position.set(0, 60, 0); ortho.up.set(0, 0, -1); ortho.lookAt(0, 0, 0); ortho.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

// ---------- build animation ----------
const ease = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
function applyBuild(b) {
  for (const m of wallMeshes) {
    const k = ease((b - 0.08 - (1 - m.userData.order / PD) * 0.42) / 0.26);
    const hh = Math.max(0.04, m.userData.h * k); m.scale.y = hh; m.position.y = m.userData.y0 * k + hh / 2; m.visible = m.userData.y0 === 0 || k > 0.02;
  }
  caps.children.forEach((c) => { const w = c.userData.wall; c.position.y = w.position.y + w.scale.y / 2 + 0.06; c.visible = w.visible; });
  for (const g of fitItems) { const k = ease((b - 0.4 - (1 - g.userData.order / PD) * 0.3) / 0.2); g.scale.set(1, Math.max(0.001, k), 1); g.visible = k > 0.01; }
  for (const g of items) { const k = ease((b - 0.6 - (1 - g.userData.order / PD) * 0.26) / 0.14); g.scale.setScalar(Math.max(0.001, k)); g.visible = k > 0.01; }
}

// ---------- walking ----------
function blocked(x, y) { const r = 0.7; if (x < -12 || x > PW + 12 || y < -12 || y > PD + 16) return true; for (const w of wallRects) if (x > w.x0 - r && x < w.x1 + r && y > w.z0 - r && y < w.z1 + r) return true; return false; }
function stepWalk(dt) {
  const f = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0) + fwd, sd = (keys.d ? 1 : 0) - (keys.a ? 1 : 0);
  walk.yaw += ((keys.arrowleft ? 1 : 0) - (keys.arrowright ? 1 : 0)) * dt * 1.8;
  const sp = 7 * dt, dx = (-Math.sin(walk.yaw) * f + Math.cos(walk.yaw) * sd) * sp, dy = (-Math.cos(walk.yaw) * f - Math.sin(walk.yaw) * sd) * sp;
  if (!blocked(walk.x + dx, walk.y)) walk.x += dx; if (!blocked(walk.x, walk.y + dy)) walk.y += dy;
  persp.position.copy(W(walk.x, EYE, walk.y)); persp.rotation.set(walk.pitch, walk.yaw, 0, 'YXZ');
}
addEventListener('keydown', (e) => (keys[e.key.toLowerCase()] = true)); addEventListener('keyup', (e) => (keys[e.key.toLowerCase()] = false));
let drag = null; const ray = new THREE.Raycaster(); const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const el = renderer.domElement;
el.addEventListener('pointerdown', (e) => {
  if (view === 'walk') drag = { look: true, x: e.clientX, y: e.clientY };
  else if (view === 'top') {
    ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1), ortho);
    const hit = ray.intersectObjects(items, true)[0]; if (!hit) return;
    let g = hit.object; while (g.parent !== furn) g = g.parent; drag = { g }; el.setPointerCapture(e.pointerId);
  }
});
addEventListener('pointermove', (e) => {
  if (!drag) return;
  if (drag.look) { walk.yaw -= (e.clientX - drag.x) * 0.005; walk.pitch = Math.max(-1, Math.min(1, walk.pitch - (e.clientY - drag.y) * 0.004)); drag.x = e.clientX; drag.y = e.clientY; }
  else { ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1), ortho); const p = new THREE.Vector3(); if (ray.ray.intersectPlane(floorPlane, p)) drag.g.position.set(p.x / S + PW / 2, 0, p.z / S + PD / 2); }
});
addEventListener('pointerup', () => (drag = null));

// ---------- UI ----------
if (P.ui) {
  const css = document.createElement('style');
  css.textContent = `#bar{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);display:flex;gap:6px;padding:6px;background:#ffffffe6;border-radius:14px;box-shadow:0 6px 24px #0002;font:600 14px system-ui,sans-serif;z-index:5}
#bar button{border:0;background:transparent;padding:10px 14px;border-radius:10px;color:#1d2433;font:inherit;cursor:pointer}#bar button.on{background:#1f4bff;color:#fff}
#ttl{position:fixed;left:16px;top:14px;font:700 17px system-ui,sans-serif;color:#1d2433;background:#ffffffd9;padding:8px 12px;border-radius:10px;z-index:5}
#hint{position:fixed;left:50%;bottom:76px;transform:translateX(-50%);font:500 13px system-ui,sans-serif;color:#4a5468;background:#ffffffcc;padding:5px 10px;border-radius:8px;z-index:5;white-space:nowrap}#hint:empty{display:none}
#go{position:fixed;right:22px;bottom:92px;width:68px;height:68px;border-radius:50%;background:#1f4bff;color:#fff;font:700 26px system-ui;align-items:center;justify-content:center;z-index:6;user-select:none;touch-action:none;display:none}`;
  document.head.appendChild(css);
  document.body.insertAdjacentHTML('beforeend', `<div id="ttl">${PLAN.name || 'Ghar'}</div><div id="hint"></div><div id="go">▲</div>
<div id="bar"><button data-v="top">2D plan</button><button data-v="doll">3D</button><button data-v="walk">Walk</button><button data-v="tour">Tour</button><button id="bld">Build ▶</button></div>`);
  document.querySelectorAll('#bar button[data-v]').forEach((b) => (b.onclick = () => { playing.tour = b.dataset.v === 'tour'; if (playing.tour) tourT = 0; setView(b.dataset.v); }));
  document.getElementById('bld').onclick = () => { build = 0; playing.build = true; setView('doll'); };
  const go = document.getElementById('go'); go.onpointerdown = () => (fwd = 1); go.onpointerup = go.onpointerleave = () => (fwd = 0);
}

// ---------- loop ----------
setView(view); if (view === 'tour' && P.t == null) playing.tour = true;
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (playing.build) { build += dt / 5; if (build >= 1) { build = 1; playing.build = false; } }
  applyBuild(build);
  if (view === 'doll') controls.update();
  if (view === 'walk') stepWalk(dt);
  if (view === 'reveal') { const c = ease(P.c ?? 1); persp.fov = 20 + 16 * c; persp.position.lerpVectors(TOPV, DOLL, c); persp.up.set(0, 1 * c + 0.0001, -(1 - c)).normalize(); persp.lookAt(0, 1 * c, 0); persp.updateProjectionMatrix(); labels.visible = P.labels && c < 0.25; }
  if (view === 'tour' && curve) {
    if (playing.tour) { tourT += dt / (PLAN.tourSeconds || 26); if (tourT >= 1) { tourT = 1; playing.tour = false; } }
    const t = Math.min(0.999, tourT); persp.position.copy(curve.getPointAt(t)); const a = curve.getPointAt(Math.min(1, t + 0.035)); a.y -= 0.12; persp.lookAt(a); persp.updateProjectionMatrix();
  }
  renderer.render(scene, cam);
  window.__frames = (window.__frames || 0) + 1; if (window.__frames > 3) window.__ready = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
