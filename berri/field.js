/* The savings field in real 3D: ripe strawberries on the plants add up to the savings account. */
import * as T from './three.module.min.js';

const still = matchMedia('(prefers-reduced-motion:reduce)');
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; // same field every time
const between = (a, b) => a + (b - a) * rnd();
const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), V = new T.Vector3(), S = new T.Vector3();
const place = (x, y, z, rx, ry, rz, s) => M.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), typeof s === 'number' ? S.set(s, s, s) : S.set(...s));

function merge(list) { // join simple geometries that share position, normal, uv
  const pos = [], nor = [], uv = [], idx = []; let n = 0;
  for (const g of list) { pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); uv.push(...g.attributes.uv.array); for (const i of g.index.array) idx.push(i + n); n += g.attributes.position.count; }
  const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); o.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); o.setIndex(idx); return o;
}
function leafGeo(len, wid, droop, fold = .35) { // a leaf that grows along +z, folded at the midrib
  const g = new T.PlaneGeometry(1, 1, 4, 7), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2, t = p.getY(i) + .5, w = Math.pow(Math.sin(Math.PI * Math.min(1, t * .93 + .05)), .75) * wid * (1 + .06 * Math.sin(t * 40));
    p.setXYZ(i, u * w, Math.sin(t * 1.9) * len * .32 - droop * t * t * len + Math.abs(u) * w * fold, t * len);
  }
  g.computeVertexNormals(); return g;
}
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }

const ROWS = 5, DEEP = 6, SLOTS = ROWS * DEEP * 2; // 60, the same limit as the basket
let W = null; // the one world, kept between visits to the tab

function build() {
  const r = new T.WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
  r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.shadowMap.autoUpdate = false;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(40, 1, .1, 90);
  const hemi = new T.HemisphereLight('#e6f4ff', '#f5cfd8', 1.7), sun = new T.DirectionalLight('#fff1dc', 2.5);
  sun.position.set(-6, 9, 6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.0008; sun.shadow.normalBias = .03; sun.shadow.radius = 4;
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -8, near: 1, far: 28 }); scene.add(hemi, sun);
  const mat = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: .85, ...o });
  const add = (g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); scene.add(o); return o; };

  // meadow, hills, soil beds
  const grass = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#b5dc93'; c.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { c.strokeStyle = ['#a3cf80', '#c5e7a4', '#96c574'][i % 3]; const x = rnd() * w, y = rnd() * h; c.beginPath(); c.moveTo(x, y); c.lineTo(x + between(-2, 2), y - between(3, 8)); c.stroke(); } });
  grass.wrapS = grass.wrapT = T.RepeatWrapping; grass.repeat.set(14, 14);
  const ground = add(new T.PlaneGeometry(70, 70), new T.MeshStandardMaterial({ map: grass, roughness: 1 }), 0, 0, -12); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
  for (const [x, z, sx, sy, c] of [[-13, -27, 15, 5, '#b9dfa6'], [11, -29, 17, 6.2, '#a9d6a0'], [0, -35, 24, 7.6, '#c4e4c4']]) { const h = add(new T.SphereGeometry(1, 40, 20), mat(c, { roughness: 1 }), x, -.6, z); h.scale.set(sx, sy, 7); }
  const soil = canvasTex(128, 512, (c, w, h) => { c.fillStyle = '#a9745f'; c.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { c.fillStyle = ['#925f4c', '#bd8a72', '#8a5746', '#cfa088'][i % 4]; c.globalAlpha = .6; c.beginPath(); c.arc(rnd() * w, rnd() * h, between(.6, 3), 0, 7); c.fill(); } });
  soil.wrapS = soil.wrapT = T.RepeatWrapping; soil.repeat.set(2, 5);
  const bedG = new T.CylinderGeometry(.62, .62, 22, 18, 1, false, 0, Math.PI), bedM = new T.MeshStandardMaterial({ map: soil, roughness: 1 });
  const GAP = 1.42;
  for (let i = -1; i <= ROWS; i++) { const b = add(bedG, bedM, (i - 2) * GAP, -.02, -6.2); b.rotation.set(-Math.PI / 2, 0, 0); b.scale.set(1, 1, .34); b.receiveShadow = true; }

  // plants
  const spots = [];
  for (let k = 0; k < 14; k++) for (let i = -1; i <= ROWS; i++) { const near = k < DEEP && i >= 0 && i < ROWS; spots.push({ x: (i - 2) * GAP + between(-.06, .06), z: 3.0 - k * 1.3 + between(-.08, .08), near }); }
  const leafM = new T.MeshStandardMaterial({ color: '#fff', roughness: .62, side: T.DoubleSide });
  const per = 15, leaves = new T.InstancedMesh(leafGeo(.62, .2, .42), leafM, spots.length * per), tint = new T.Color(); let n = 0;
  for (const s of spots) for (let j = 0; j < per; j++) { const a = j * 2.4 + between(-.25, .25), up = j / per; place(s.x + Math.sin(a) * .06, .2, s.z + Math.cos(a) * .06, -.1 - up * .95, a, between(-.2, .2), between(.82, 1.1)); leaves.setMatrixAt(n, M); leaves.setColorAt(n++, tint.setHSL(between(.26, .33), between(.42, .55), between(.4, .53))); }
  leaves.castShadow = leaves.receiveShadow = true; scene.add(leaves);
  const petal = []; for (let j = 0; j < 5; j++) { const g = new T.CircleGeometry(.055, 10); g.translate(0, .06, 0); g.rotateZ(j * Math.PI * .4); petal.push(g); }
  const flN = 70, fl = new T.InstancedMesh(merge(petal), mat('#ffffff', { side: T.DoubleSide, emissive: '#fff', emissiveIntensity: .12 }), flN), eye = new T.InstancedMesh(new T.SphereGeometry(.035, 8, 6), mat('#ffd76b'), flN);
  for (let j = 0; j < flN; j++) { const s = spots[Math.floor(rnd() * spots.length)], a = between(0, 6.28), x = s.x + Math.sin(a) * .3, z = s.z + Math.cos(a) * .3, y = between(.6, .74); place(x, y, z, -.5, between(-.5, .5), 0, between(.8, 1.2)); fl.setMatrixAt(j, M); place(x, y + .008, z + .015, 0, 0, 0, 1); eye.setMatrixAt(j, M); }
  scene.add(fl, eye);

  // strawberries
  const prof = [[0, -.5], [.09, -.48], [.19, -.4], [.28, -.27], [.36, -.09], [.41, .09], [.415, .22], [.36, .34], [.24, .41], [.1, .42], [0, .4]].map(([x, y]) => new T.Vector2(x, y));
  const skin = canvasTex(256, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ff9fb4'); g.addColorStop(.16, '#f8587b'); g.addColorStop(1, '#e52f5b'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    for (let y = 0; y < 9; y++) for (let x = 0; x < 11; x++) { const px = (x + (y % 2) / 2) * w / 11, py = 30 + y * 25; c.fillStyle = '#b81c46'; c.beginPath(); c.ellipse(px, py - 1.5, 4.2, 6, 0, 0, 7); c.fill(); c.fillStyle = '#ffe3a1'; c.beginPath(); c.ellipse(px, py, 2.700, 4.600, 0, 0, 7); c.fill(); }
  });
  const berryG = new T.LatheGeometry(prof, 20), berries = new T.InstancedMesh(berryG, new T.MeshStandardMaterial({ map: skin, roughness: .3 }), SLOTS);
  const cal = []; for (let j = 0; j < 7; j++) { const g = leafGeo(.42, .1, .75, .2); g.rotateY(j * Math.PI * 2 / 7); g.translate(0, .38, 0); cal.push(g); } const stem = new T.CylinderGeometry(.025, .03, .3, 6); stem.translate(0, .55, 0); cal.push(stem);
  const caps = new T.InstancedMesh(merge(cal), mat('#6fb554', { side: T.DoubleSide }), SLOTS);
  berries.castShadow = caps.castShadow = berries.receiveShadow = true; berries.frustumCulled = caps.frustumCulled = false; scene.add(berries, caps);
  const slots = spots.filter(s => s.near).flatMap(s => [-1, 1].map(d => ({ x: s.x + d * between(.27, .35), y: between(.38, .45), z: s.z + between(.43, .5), rx: between(.05, .3), ry: between(-3, 3), rz: d * between(.12, .32), now: 0, goal: 0, wait: 0 })))
    .sort((a, b) => (b.z - Math.abs(b.x) * .5) - (a.z - Math.abs(a.x) * .5));

  // white fence and blossom trees
  const pick = new T.InstancedMesh(new T.BoxGeometry(.2, 1.05, .07), mat('#ffffff'), 60); for (let j = 0; j < 60; j++) { place(-14.7 + j * .5, .55, -15.2, 0, 0, 0, 1); pick.setMatrixAt(j, M); } scene.add(pick);
  for (const y of [.38, .8]) add(new T.BoxGeometry(30, .1, .05), mat('#f4f8fc'), 0, y, -15.27);
  const puff = new T.IcosahedronGeometry(1, 3);
  for (const [x, z, s, c] of [[-5.6, -18, 1.25, '#ffc9dc'], [6.2, -18.5, 1.45, '#ffd6e4'], [-9.5, -20, 1.5, '#ffbdd4'], [10, -21, 1.3, '#ffc9dc']]) { const t = add(new T.CylinderGeometry(.16 * s, .24 * s, 2.2 * s, 8), mat('#a97d6b'), x, 1.1 * s, z); t.castShadow = false; for (const [a, b, d, q] of [[0, 2.7, 0, 1.15], [-.85, 2.25, .2, .8], [.85, 2.3, .1, .85], [.2, 3.4, -.1, .75], [-.3, 2.2, .7, .75]]) { const p = add(puff, mat(c, { roughness: 1 }), x + a * s, b * s, z + d * s); p.scale.setScalar(q * s); } }

  // clouds
  const cloudM = mat('#ffffff', { roughness: 1, emissive: '#ffffff', emissiveIntensity: .3, fog: false }), clouds = [];
  for (const [x, y, z, s] of [[-7, 8.6, -26, 1.1], [3, 10.4, -29, 1.4], [11, 8.2, -27, 1], [-15, 11, -30, 1.3]]) { const g = new T.Group(); for (const [a, b, q] of [[0, 0, 1], [1.05, -.12, .78], [-1.05, -.15, .74], [.45, .5, .74], [-.45, .38, .66], [1.8, -.3, .45], [-1.8, -.3, .42]]) { const m = new T.Mesh(puff, cloudM); m.position.set(a, b, 0); m.scale.set(q, q * .78, q * .7); g.add(m); } g.position.set(x, y, z); g.scale.setScalar(s); scene.add(g); clouds.push(g); }

  // birds
  const wing = new T.BufferGeometry(); wing.setAttribute('position', new T.Float32BufferAttribute([0, 0, -.2, 0, 0, .22, .62, .06, .06, .62, .06, .06, 0, 0, .22, 0, 0, -.2, .62, .06, .06, .62, .06, -.16, 1.15, 0, -.2, 0, 0, -.2, .62, .06, .06, .62, .06, -.16], 3)); wing.computeVertexNormals();
  const birds = [];
  for (let j = 0; j < 7; j++) {
    const g = new T.Group(), c = mat(j % 3 === 1 ? '#ffffff' : j % 3 ? '#8fc4ea' : '#6fb0e2', { side: T.DoubleSide, roughness: .7 }), body = new T.Mesh(new T.SphereGeometry(.17, 12, 10), c); body.scale.set(.8, .8, 2); g.add(body);
    const head = new T.Mesh(new T.SphereGeometry(.13, 10, 8), c); head.position.set(0, .07, .36); const beak = new T.Mesh(new T.ConeGeometry(.045, .16, 6), mat('#ffb45e')); beak.position.set(0, .05, .53); beak.rotation.x = Math.PI / 2;
    const tail = new T.Mesh(new T.ConeGeometry(.13, .4, 4), c); tail.position.set(0, .02, -.46); tail.rotation.x = Math.PI / 2; tail.scale.z = .3;
    const L = new T.Mesh(wing, c), Rr = new T.Mesh(wing, c); Rr.scale.x = -1; g.add(head, beak, tail, L, Rr); g.scale.setScalar(.7); scene.add(g); birds.push({ g, L, R: Rr, a: j * .32 + (j > 3 ? 2.6 : 0), r: 4.2 + (j % 3) * .9, y: 3.7 + (j % 4) * .5, s: .16 + (j > 3 ? .03 : 0), f: 7 + j % 3 });
  }
  // bees
  const stripes = canvasTex(8, 64, (c, w, h) => { for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#5b3a3a' : '#ffd257'; c.fillRect(0, i * h / 6, w, h / 6 + 1); } });
  const beeM = new T.MeshStandardMaterial({ map: stripes, roughness: .7 }), darkM = mat('#4a3030'), airM = new T.MeshStandardMaterial({ color: '#eaf6ff', transparent: true, opacity: .72, side: T.DoubleSide, depthWrite: false }), bees = [];
  const bG = new T.SphereGeometry(.1, 14, 12); bG.rotateX(Math.PI / 2); const wG = new T.CircleGeometry(.085, 12); wG.translate(.085, 0, 0); wG.scale(1.25, .8, 1); wG.rotateX(-Math.PI / 2);
  for (let j = 0; j < 6; j++) { const g = new T.Group(), b = new T.Mesh(bG, beeM); b.scale.set(.9, .9, 1.4); const h = new T.Mesh(new T.SphereGeometry(.07, 10, 8), darkM); h.position.z = .15; const L = new T.Mesh(wG, airM), Rr = new T.Mesh(wG, airM); L.position.y = Rr.position.y = .08; g.add(b, h, L, Rr); scene.add(g); bees.push({ g, L, R: Rr, x: (j % 3 - 1) * 1.45 + between(-.3, .3), y: 1.15 + (j % 2) * .38, z: 2.7 - (j >> 1) * 1.5, p: j * 1.7 }); }

  const w = { r, scene, cam, sun, hemi, slots, berries, caps, clouds, birds, bees, leaves, yaw: 0, drag: 0, t: 0, last: 0, on: false, raf: 0, seen: true, dark: null };
  const el = r.domElement; let from = null;
  el.addEventListener('pointerdown', e => { from = { x: e.clientX, y: w.drag }; el.setPointerCapture?.(e.pointerId); });
  el.addEventListener('pointermove', e => { if (from) { w.drag = Math.max(-.6, Math.min(.6, from.y + (e.clientX - from.x) / 260)); if (still.matches) frame(w, 0); } });
  for (const x of ['pointerup', 'pointercancel']) el.addEventListener(x, () => { from = null; });
  w.held = () => !!from;
  new IntersectionObserver(l => { w.seen = l[l.length - 1].isIntersecting; wake(); }).observe(el);
  new ResizeObserver(() => size(w)).observe(el);
  document.addEventListener('visibilitychange', () => wake());
  el.addEventListener('webglcontextlost', e => { e.preventDefault(); el.remove(); W = null; }); // the drawing underneath stays
  return w;
}
function sky(w, dark) {
  if (w.dark === dark) return; w.dark = dark; w.scene.background?.dispose?.();
  w.scene.background = canvasTex(4, 256, (c, a, h) => { const g = c.createLinearGradient(0, 0, 0, h); (dark ? ['#2c3a66', '#7f83b8', '#f0b4cc'] : ['#9fd3f7', '#cfe9fb', '#ffe1ec']).forEach((x, i) => g.addColorStop([0, .38, .66][i], x)); c.fillStyle = g; c.fillRect(0, 0, a, h); });
  w.scene.fog = new T.Fog(dark ? '#c39ac0' : '#e6eef8', 14, 48); w.hemi.intensity = dark ? 1.05 : 1.7; w.sun.intensity = dark ? 1.6 : 2.5; w.sun.color.set(dark ? '#ffc4b0' : '#fff1dc');
}
function size(w) { const e = w.r.domElement, p = e.parentElement; if (!p || !p.clientWidth) return; w.r.setSize(p.clientWidth, p.clientHeight, false); w.cam.aspect = p.clientWidth / p.clientHeight; w.cam.updateProjectionMatrix(); if (!w.raf) frame(w, 0); }
function grow(w, dt) {
  let moved = false;
  w.slots.forEach((s, i) => {
    if (s.wait > 0) { s.wait -= dt; return; }
    if (Math.abs(s.goal - s.now) > .002) { s.now = still.matches || dt > .4 ? s.goal : s.now + (s.goal - s.now) * Math.min(1, dt * 5); moved = true; } else if (s.now !== s.goal) { s.now = s.goal; moved = true; }
    if (moved || w.fresh) { place(s.x, s.y - s.now * .1, s.z, s.rx, s.ry, s.rz, Math.max(.0001, s.now * .52)); w.berries.setMatrixAt(i, M); w.caps.setMatrixAt(i, M); }
  });
  if (moved || w.fresh) { w.berries.instanceMatrix.needsUpdate = w.caps.instanceMatrix.needsUpdate = true; w.r.shadowMap.needsUpdate = true; w.fresh = false; }
}
function frame(w, dt) {
  w.t += dt; const t = w.t + 2; grow(w, dt);
  if (!w.held()) w.drag *= Math.pow(.5, dt * .6);
  const yaw = w.drag + Math.sin(t * .22) * .1; w.cam.position.set(Math.sin(yaw) * 9.2, 3.75 + Math.sin(t * .31) * .08, Math.cos(yaw) * 9.2 - .4); w.cam.lookAt(0, 1.75, -1.2);
  w.clouds.forEach((c, i) => { c.position.x += dt * (.12 + i * .03); if (c.position.x > 19) c.position.x = -19; });
  for (const b of w.birds) { const a = b.a + t * b.s, flap = Math.sin(t * b.f + b.a * 9) * (.35 + .3 * Math.max(0, Math.sin(t * .7 + b.a))); b.g.position.set(Math.sin(a) * b.r, b.y + Math.sin(t * .8 + b.a * 3) * .25, -8 + Math.cos(a) * 3); b.g.rotation.set(0, Math.atan2(Math.cos(a) * b.r, -Math.sin(a) * 3), -.25); b.L.rotation.z = flap; b.R.rotation.z = -flap; }
  for (const b of w.bees) { const p = b.p, x = b.x + Math.sin(t * .7 + p) * .75 + Math.sin(t * 2.3 + p) * .1, z = b.z + Math.cos(t * .53 + p * 2) * .7, y = b.y + Math.sin(t * 1.6 + p) * .16; const dx = Math.cos(t * .7 + p) * .52, dz = -Math.sin(t * .53 + p * 2) * .37; b.g.position.set(x, y, z); b.g.rotation.set(.12, Math.atan2(dx, dz), 0); const f = .35 + Math.sin(t * 60 + p) * .55; b.L.rotation.set(0, .25, f); b.R.rotation.set(0, Math.PI - .25, -f); }
  w.r.render(w.scene, w.cam);
}
function wake() {
  const w = W; if (!w) return;
  const ok = w.r.domElement.isConnected && w.seen && !document.hidden && !still.matches;
  if (!ok) { cancelAnimationFrame(w.raf); w.raf = 0; return; }
  if (w.raf) return; w.last = 0;
  const loop = now => { if (!w.r.domElement.isConnected) { w.raf = 0; return; } w.raf = requestAnimationFrame(loop); if (w.last && now - w.last < 30) return; const dt = w.last ? Math.min(.1, (now - w.last) / 1000) : .016; w.last = now; frame(w, dt); }; // about 30 pictures a second, easy on the battery
  w.raf = requestAnimationFrame(loop);
}
export function mount(host, count, rest, dark) {
  const first = !W; W ||= build(); const w = W; if (first) w.fresh = true;
  sky(w, dark); let k = 0;
  w.slots.forEach((s, i) => { const goal = i < count ? 1 : i === count && rest ? .62 : 0; if (goal > s.goal) s.wait = .25 + Math.min(1.6, k++ * .07); s.goal = goal; });
  host.append(w.r.domElement); w.seen = true; size(w);
  if (still.matches) { w.slots.forEach(s => { s.wait = 0; }); frame(w, .016); } wake();
  host.classList.add('ready');
  return w.slots.filter(s => s.goal).length;
}
