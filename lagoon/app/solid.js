/* What you can stand on and bump into, and the robot playtester that makes sure a game can be won. */
import * as THREE from './lib/three.module.min.js';
import { geometry, places, clean, SHAPES } from './kit.js';
import { special, spots } from './gamekit.js';
const V = THREE.Vector3, M4 = THREE.Matrix4, CELL = 6;
export const G = 196.2, RADIUS = .9, LEVELS = [.9, 2.5, 4.1]; // Roblox gravity, a player 5 studs tall

function rough(o) { // the same shape with few triangles
  const [w, h, d] = o.size; let g;
  switch (o.p) { case 'box': g = new THREE.BoxGeometry(w, h, d); break; case 'cyl': g = new THREE.CylinderGeometry(w / 2, w / 2, h, w > 8 ? 28 : 12); g.scale(1, 1, d / w); break; case 'cone': g = new THREE.CylinderGeometry(Math.min(o.r || .01, w / 2), w / 2, h, 12); g.scale(1, 1, d / w); break; case 'ball': g = new THREE.SphereGeometry(.5, 12, 8); g.scale(w, h, d); break;
    case 'ring': { const t = o.r || .15; g = new THREE.TorusGeometry(Math.max(.05, w / 2 - t), t, 6, w > 8 ? 36 : 18, (o.arc || 360) * Math.PI / 180); g.rotateX(-Math.PI / 2); g.scale(1, h > 1.01 || h < .99 ? Math.min(h / (2 * t), 40) : 1, d / w); break; }
    case 'lathe': g = new THREE.LatheGeometry(o.profile.map(q => new THREE.Vector2(...q)), 16); break; default: g = geometry(o); } return g;
}
function triangles(o, m, out) { const g = rough(o); if (!g) return; const n = g.index ? g.toNonIndexed() : g, a = n.attributes.position, v = new V(); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(m); out.push(v.x, v.y, v.z); } if (m.determinant() < 0) for (let i = out.length - a.count * 3; i < out.length; i += 9) for (let k = 0; k < 3; k++) { const t = out[i + 3 + k]; out[i + 3 + k] = out[i + 6 + k]; out[i + 6 + k] = t; } g.dispose(); n.dispose(); }
const trunk = { tree: [.5, 3.4], palm: [.5, 4.4], lamp: [.3, 2.8], rock: [1.5, .9], crystal: [.8, 1.7] };

const ab = new V(), ac = new V(), ap = new V(), bp = new V(), cp = new V(), out = new V();
function closest(T, i, p) { // nearest point on a triangle
  const ax = T[i], ay = T[i + 1], az = T[i + 2]; ab.set(T[i + 3] - ax, T[i + 4] - ay, T[i + 5] - az); ac.set(T[i + 6] - ax, T[i + 7] - ay, T[i + 8] - az); ap.set(p.x - ax, p.y - ay, p.z - az);
  const d1 = ab.dot(ap), d2 = ac.dot(ap); if (d1 <= 0 && d2 <= 0) return out.set(ax, ay, az);
  bp.set(p.x - T[i + 3], p.y - T[i + 4], p.z - T[i + 5]); const d3 = ab.dot(bp), d4 = ac.dot(bp); if (d3 >= 0 && d4 <= d3) return out.set(T[i + 3], T[i + 4], T[i + 5]);
  const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return out.set(ax + ab.x * v, ay + ab.y * v, az + ab.z * v); }
  cp.set(p.x - T[i + 6], p.y - T[i + 7], p.z - T[i + 8]); const d5 = ab.dot(cp), d6 = ac.dot(cp); if (d6 >= 0 && d5 <= d6) return out.set(T[i + 6], T[i + 7], T[i + 8]);
  const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); return out.set(ax + ac.x * w, ay + ac.y * w, az + ac.z * w); }
  const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + d5 - d6); return out.set(T[i + 3] + (T[i + 6] - T[i + 3]) * w, T[i + 4] + (T[i + 7] - T[i + 4]) * w, T[i + 5] + (T[i + 8] - T[i + 5]) * w); }
  const k = 1 / (va + vb + vc), v = vb * k, w = vc * k; return out.set(ax + ab.x * v + ac.x * w, ay + ab.y * v + ac.y * w, az + ab.z * v + ac.z * w);
}
/* where a moving part is at time t: the same on every phone, because it only depends on the clock */
export function pose(b, t, pos, rot) {
  const o = b.o, k = o.move ? .5 - .5 * Math.cos(t / o.move.time * Math.PI) : 0; pos.copy(b.home); if (o.move) { pos.x += o.move.to[0] * k; pos.y += o.move.to[1] * k; pos.z += o.move.to[2] * k; } if (o.bob) pos.y += Math.sin(t * 1.6 + b.i) * o.bob;
  const r = Math.PI / 180 * t; o.spin ? rot.set(o.spin[0] * r % 6.283185, o.spin[1] * r % 6.283185, o.spin[2] * r % 6.283185) : rot.set(0, 0, 0);
}
export class Solid {
  constructor(parts, h, water) {
    this.h = h; this.water = water; this.bodies = []; const T = []; let i = 0;
    for (const o of parts) { if (o.solid === false) continue; if (trunk[o.p]) { const [w, tall] = trunk[o.p], s = o.s || 1; for (const m of places(o)) triangles({ p: 'cyl', size: [w * s, tall * s, w * s] }, m.multiply(new M4().makeTranslation(0, tall * s / 2, 0)), T); continue; } if (!SHAPES.includes(o.p)) continue;
      const moves = special(o); places(o).forEach((m, k) => { if (!moves) return triangles(o, m, T); const home = o.pivot ? new V(...o.pivot) : new V().setFromMatrixPosition(m), L = []; triangles(o, new M4().makeTranslation(-home.x, -home.y, -home.z).multiply(m), L); let far = 0; for (let j = 0; j < L.length; j += 3) far = Math.max(far, Math.hypot(L[j], L[j + 1], L[j + 2])); this.bodies.push({ o, k, i: i++, home, T: new Float32Array(L), far, pos: home.clone(), was: new M4(), mat: new M4(), inv: new M4(), on: !o.hidden, drop: 0 }); }); }
    this.T = new Float32Array(T); this.grid = new Map(); const t = this.T;
    for (let a = 0; a < t.length; a += 9) { const lo = [0, 1, 2].map(k => Math.floor((Math.min(t[a + k], t[a + 3 + k], t[a + 6 + k]) - .1) / CELL)), hi = [0, 1, 2].map(k => Math.floor((Math.max(t[a + k], t[a + 3 + k], t[a + 6 + k]) + .1) / CELL)); if ((hi[0] - lo[0] + 1) * (hi[1] - lo[1] + 1) * (hi[2] - lo[2] + 1) > 4000) continue; for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) { const k = key(x, y, z); let l = this.grid.get(k); if (!l) this.grid.set(k, l = []); l.push(a); } }
    this.pose(0); this.pose(0);
  }
  pose(t) { const r = new THREE.Euler(), q = new THREE.Quaternion(), one = new V(1, 1, 1); for (const b of this.bodies) { pose(b, t, b.pos, r); b.pos.y -= b.drop; b.was.copy(b.mat); b.mat.compose(b.pos, q.setFromEuler(r), one); b.inv.copy(b.mat).invert(); b.rot = r.clone(); } }
  /* push a ball out of everything it touches; hit(normal, body) hears about each touch */
  push(p, r, hit, still) {
    const x0 = Math.floor((p.x - r) / CELL), x1 = Math.floor((p.x + r) / CELL), y0 = Math.floor((p.y - r) / CELL), y1 = Math.floor((p.y + r) / CELL), z0 = Math.floor((p.z - r) / CELL), z1 = Math.floor((p.z + r) / CELL), n = new V(); let any = false;
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) { const l = this.grid.get(key(x, y, z)); if (l) for (const a of l) { n.copy(p).sub(closest(this.T, a, p)); const d = n.length(); if (d < r && d > 1e-5) { n.divideScalar(d); p.addScaledVector(n, r - d); any = true; hit?.(n, null); } } }
    if (still && any) return true; const q = new V();
    for (const b of this.bodies) { if (!b.on || (still > 1 && b.o.move) || p.distanceTo(b.pos) > b.far + r) continue; q.copy(p).applyMatrix4(b.inv); for (let a = 0; a < b.T.length; a += 9) { n.copy(q).sub(closest(b.T, a, q)); const d = n.length(); if (d < r && d > 1e-5) { n.divideScalar(d); q.addScaledVector(n, r - d); any = true; n.transformDirection(b.mat); hit?.(n, b); } } p.copy(q).applyMatrix4(b.mat); }
    return any;
  }
  blocked(p, r, how = 1) { return this.push(p.clone(), r, null, how); } // how 2: as if moving parts were elsewhere
}
const key = (x, y, z) => (x + 512) * 1048576 + (y + 512) * 1024 + z + 512;

/* ---------- one player's legs: runs, jumps, climbs small steps, rides along on moving parts ---------- */
export class Walker {
  constructor(solid, h, water, g) { Object.assign(this, { solid, h, water, g }); this.p = new V(); this.v = new V(); this.x = this.z = 0; this.fast = this.high = 1; this.ground = false; this.on = null; this.air = 9; this.want = 0; this.ease = 0; this.far = 1e9; this.touch = []; }
  put(x, y, z) { this.p.set(x, y, z); this.v.set(0, 0, 0); this.on = null; this.ground = false; this.ease = 0; this.want = 0; }
  jump() { this.want = .13; }
  ride() { const b = this.on; if (b && b.on && !b.o.bounce) this.p.applyMatrix4(b.was.clone().invert().premultiply(b.mat)); } // once after every solid.pose
  hits(p, r) { return LEVELS.some(l => this.solid.blocked(cp2.set(p.x, p.y + l, p.z), r)); }
  step(dt) {
    const { p, v, g, solid, h } = this, was = this.ground, max = g.speed * this.fast, k = Math.min(1, dt * (was ? 15 : 8)), old = p.clone(); v.x += (this.x * max - v.x) * k; v.z += (this.z * max - v.z) * k;
    this.want -= dt; this.air = was ? 0 : this.air + dt; let sprung = false; if (this.want > 0 && this.air < .1) { v.y = Math.sqrt(2 * G * g.jump * this.high); this.want = 0; this.air = 9; sprung = this.jumped = true; }
    v.y = Math.max(-105, v.y - G * dt); p.addScaledVector(v, dt); this.ground = false; this.on = null; const c = new V(), a = new V();
    for (let n = 0; n < 2; n++) for (let i = 0; i < 3; i++) { c.set(p.x, p.y + LEVELS[i], p.z); a.copy(c); if (!solid.push(c, RADIUS, (q, b) => { if (b && !this.touch.includes(b)) this.touch.push(b); if (i === 0 && q.y > .55 && v.y <= 1) { this.ground = true; if (b) this.on = b; } if (i === 2 && q.y < -.5 && v.y > 0) v.y = 0; })) continue; p.add(c.sub(a)); }
    const wish = Math.hypot(v.x, v.z) * dt; if (was && !sprung && wish > .02 && (this.x || this.z)) { const dx = v.x * dt / wish, dz = v.z * dt / wish, got = (p.x - old.x) * dx + (p.z - old.z) * dz; if (got < wish * .5) { const q = new V(old.x + dx * .5, old.y + 1.3, old.z + dz * .5); if (!this.hits(q, .84)) { let d = 0; while (d < 1.25 && !solid.blocked(cp2.set(q.x, q.y - d + LEVELS[0], q.z), .86)) d += .08; q.y -= d - .06; if (q.y > old.y + .12 && d < 1.25) { this.ease += p.y - q.y; p.copy(q); this.ground = true; } } } }
    let y = h(p.x, p.z); if (p.y < y) { const run = Math.hypot(p.x - old.x, p.z - old.z); if (y - p.y > .25 && y - h(old.x, old.z) > run * 2.2) { p.x = old.x; p.z = old.z; y = h(p.x, p.z); } if (p.y < y) p.y = y; if (v.y < 0) v.y = 0; this.ground = true; } else if (was && !sprung && v.y <= 0 && !this.on && p.y - y < .45) { p.y = y; this.ground = true; }
    if (this.ground && v.y < 0) v.y = 0; const r = Math.hypot(p.x, p.z); if (r > this.far) { p.x *= this.far / r; p.z *= this.far / r; } this.ease *= Math.exp(-dt * 16);
  }
}
const cp2 = new V();

/* ---------- the playtester: floods every place a player can walk or jump to ---------- */
export function survey(spec, h, water, open) { // open: the names opened so far; left out = everything is open
  const g = spec.game, all = [...spec.base, ...spec.parts], has = id => open ? open.has(id) : spec.things.some(t => t.opens === id), solid = new Solid(all.filter(o => o.hidden ? o.id && has(o.id) : !(o.id && has(o.id))).map(o => o.hidden ? { ...o, hidden: false } : o), h, water), S = 1, cols = new Map(), up = new Map();
  const mark = (T, mat, o) => { const v = [new V(), new V(), new V()], n = new V(); for (let a = 0; a < T.length; a += 9) { for (let i = 0; i < 3; i++) { v[i].set(T[a + i * 3], T[a + i * 3 + 1], T[a + i * 3 + 2]); if (mat) v[i].applyMatrix4(mat); }
    n.copy(v[1]).sub(v[0]).cross(bp.copy(v[2]).sub(v[0])); const len = n.length(); if (len < 1e-6) continue; n.divideScalar(len); if (Math.abs(n.y) < .05) continue; const x0 = Math.ceil(Math.min(v[0].x, v[1].x, v[2].x) / S), x1 = Math.floor(Math.max(v[0].x, v[1].x, v[2].x) / S), z0 = Math.ceil(Math.min(v[0].z, v[1].z, v[2].z) / S), z1 = Math.floor(Math.max(v[0].z, v[1].z, v[2].z) / S); if (x1 - x0 > 400 || z1 - z0 > 400) continue;
    const [A, B, C] = v, den = (B.z - C.z) * (A.x - C.x) + (C.x - B.x) * (A.z - C.z); if (Math.abs(den) < 1e-9) continue; for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const px = x * S, pz = z * S, u = ((B.z - C.z) * (px - C.x) + (C.x - B.x) * (pz - C.z)) / den, w = ((C.z - A.z) * (px - C.x) + (A.x - C.x) * (pz - C.z)) / den; if (u < -.001 || w < -.001 || u + w > 1.001) continue; const k = (x + 2048) * 4096 + z + 2048; let l = cols.get(k); if (!l) cols.set(k, l = []); l.push({ y: u * A.y + w * B.y + (1 - u - w) * C.y, up: Math.abs(n.y) > .6, top: n.y > 0, o }); } } };
  mark(solid.T); for (const b of solid.bodies) for (const f of b.o.move ? [0, .25, .5, .75, 1] : [0]) { const p = b.home.clone(); if (b.o.move) p.add(new V(...b.o.move.to).multiplyScalar(f)); mark(b.T, new M4().makeTranslation(p.x, p.y, p.z), b.o); }
  const R = Math.min(70, Math.ceil(g.size) + 6), nodes = [], add = (x, z) => { const k = (x + 2048) * 4096 + z + 2048, l = (cols.get(k) || []).slice(), y = h(x * S, z * S); if (y > water + .25) l.push({ y, up: true, ground: 1 }); l.sort((a, b) => a.y - b.y); const here = []; l.forEach((a, i) => { if (!a.up || a.o?.hurt || a.y < water) return; const over = l.find((b, j) => j > i && b.y > a.y + .35); if (over && (over.top || over.y < a.y + 4.9)) return; const near = l[i + 1]; if (near && near.up && near.y <= a.y + .35) return; const n = { x: x * S, z: z * S, y: a.y, o: a.o, seen: false }; here.push(n); nodes.push(n); }); if (here.length) up.set(k, here); };
  for (let x = -R; x <= R; x++) for (let z = -R; z <= R; z++) add(x, z); for (const k of cols.keys()) if (!up.has(k)) { const x = Math.floor(k / 4096) - 2048, z = k % 4096 - 2048; if (Math.abs(x) > R || Math.abs(z) > R) add(x, z); }
  const at = (x, z) => up.get((Math.round(x / S) + 2048) * 4096 + Math.round(z / S) + 2048) || [];
  const spread = from => { const q = [from]; from.seen = true; for (let i = 0; i < q.length; i++) { const n = q[i]; let edge = false; for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) { if (!dx && !dz) continue; let got = false; for (const m of at(n.x + dx, n.z + dz)) { if (m.seen) { got ||= Math.abs(m.y - n.y) < 1; continue; } if (m.y - n.y < .9 && m.y - n.y > -1.2) { m.seen = got = true; m.from = n; q.push(m); } } edge ||= !got; }
    if (!edge) continue; const top = n.o?.bounce || g.jump, high = top * .82, v = Math.sqrt(2 * G * top), far = Math.min(40, Math.ceil(g.speed * .76 * (v + Math.sqrt(v * v + 2 * G * 12)) / G)); for (let dx = -far; dx <= far; dx++) for (let dz = -far; dz <= far; dz++) for (const m of at(n.x + dx, n.z + dz)) { if (m.seen) continue; const dy = m.y - n.y; if (dy > high || dy < -40) continue; const t = (v + Math.sqrt(v * v - 2 * G * dy)) / G, len = Math.hypot(dx, dz); if (len > g.speed * t * .76) continue;
      let clear = true; for (let f = .2; f < .95 && clear; f += .2) { const e = f * Math.max(t * .7, len / g.speed), y = n.y + v * e - G * e * e / 2; if (solid.blocked(new V(n.x + dx * f, Math.max(y, n.y + dy * f) + 2.6, n.z + dz * f), .7, 2)) clear = false; } if (clear) { m.seen = true; m.from = n; m.leap = true; q.push(m); } } } };
  const inside = (x, y, z) => { const l = cols.get((Math.round(x / S) + 2048) * 4096 + Math.round(z / S) + 2048); if (!l) return false; let up = null; for (const a of l) if (a.y > y && (!up || a.y < up.y)) up = a; return !!up?.top; };
  return { nodes, at, spread, solid, inside };
}
const need = new Set(['goal', 'key', 'checkpoint', 'button', 'shop', 'power']);
const near = (seen, t, p, g) => seen.some(n => Math.abs(n.x - p[0]) < 3 && Math.abs(n.z - p[2]) < 3 && p[1] - n.y > -1.6 && p[1] - n.y < (t.t === 'coin' || t.t === 'key' || t.t === 'power' ? g.jump + 3 : 2.2));
export function playtest(spec, h, water) { // mends what it can and tells what it did
  const g = spec.game, T = spec.things, log = []; if (g.win.reach && !T.some(t => t.t === 'goal')) { T.push({ t: 'goal', at: [0, 0, 0], lost: 1 }); log.push('added the missing finish'); }
  const pad = (x, y, z, s = 4) => spec.parts.push({ ...clean({ p: 'box', at: [x, y - .4, z], size: [s, .8, s], bevel: .2, color: '#f4f5f2', mat: 'paint' }), added: 1 }); let added = 0, map, tries = 0; const used = new Set();
  for (; ; tries++) {
    map = survey(spec, h, water); let best = null, bd = 1e9; for (const n of map.nodes) { const d = Math.hypot(n.x - g.start[0], n.z - g.start[2]) + Math.abs(n.y - g.start[1]) * .6; if (d < bd && !n.o) { bd = d; best = n; } }
    if (!best || bd > 9) { if (tries > 5) break; pad(g.start[0], g.start[1], g.start[2], 7); log.push('put a floor under the start'); continue; } g.start = [best.x, best.y + .1, best.z]; map.spread(best); const seen = map.nodes.filter(n => n.seen); if (T.find(t => t.lost)) { const f = seen.reduce((a, n) => Math.hypot(n.x - best.x, n.z - best.z) + n.y * 2 > Math.hypot(a.x - best.x, a.z - best.z) + a.y * 2 ? n : a, best), t = T.find(t => t.lost); t.at = [f.x, f.y, f.z]; delete t.lost; }
    const miss = []; for (const t of T) { if (!need.has(t.t) && t.t !== 'coin') continue; for (const p of spots(t)) { if (!near(seen, t, p, g)) miss.push([t, p]); } }
    if (!miss.length) break; if (tries >= 10 || added > 60) { // could not be reached at all: take it out, or bring it close
      for (const t of new Set(miss.map(m => m[0]))) { const p = miss.find(m => m[0] === t)[1], n = seen.reduce((a, n) => Math.hypot(n.x - p[0], n.y - p[1], n.z - p[2]) < Math.hypot(a.x - p[0], a.y - p[1], a.z - p[2]) ? n : a, best), lift = ['coin', 'key', 'power'].includes(t.t) ? 2 : 0; if (t.t === 'coin' && t.n) T.splice(T.indexOf(t), 1); else t.at = [n.x, n.y + lift, n.z]; log.push(`moved a ${t.t} to where players can get it`); } break; }
    const [t, p] = miss.sort((a, b) => (b[0].t === 'goal') - (a[0].t === 'goal') || a[1][1] - b[1][1])[0], foot = { x: p[0], y: p[1] - (['coin', 'key', 'power'].includes(t.t) ? 2 : 0), z: p[2] };
    // build up to the rim of the floor the thing stands on, and up the last bit from outside, so nobody bumps their head
    const free = (x, y, z) => !map.inside(x, y + 1, z) && LEVELS.every(l => !map.solid.blocked(new V(x, y + l + .1, z), 1, 2)); let rim = map.nodes.filter(n => !n.seen && Math.abs(n.y - foot.y) < 1.6 && Math.hypot(n.x - foot.x, n.z - foot.z) < 14); const floor = rim.length > 0; if (!floor) { if ((!free(foot.x, foot.y, foot.z) || spec.parts.some(o => o.added && Math.hypot(o.at[0] - foot.x, o.at[1] - foot.y, o.at[2] - foot.z) < 1)) && map.nodes.length) { const d = n => Math.hypot(n.x - foot.x, (n.y - foot.y) * 1.5, n.z - foot.z), n = map.nodes.reduce((a, n) => d(n) < d(a) ? n : a, best); t.at = [t.at[0] + n.x - foot.x, t.at[1] + n.y - foot.y, t.at[2] + n.z - foot.z]; log.push(`pulled a ${t.t} out of a wall`); continue; } rim = [foot]; } const mx = rim.reduce((s, n) => s + n.x, 0) / rim.length, mz = rim.reduce((s, n) => s + n.z, 0) / rim.length, cost = (n, m) => Math.hypot(n.x - m.x, n.z - m.z) + Math.max(0, m.y - n.y) * 2 + Math.max(0, n.y - m.y) * .3, pairs = [];
    for (const m of rim) { if (used.has(m.x + ',' + m.z)) continue; let n = best, c = 1e9; for (const q of seen) { const d = cost(q, m); if (d < c) { c = d; n = q; } } pairs.push([c, n, m]); } pairs.sort((a, b) => a[0] - b[0]); let pick = null;
    for (const [, n, m] of pairs.slice(0, 60)) { const l = Math.hypot(m.x - mx, m.z - mz) || 1, out = floor && m.y > n.y + 1.5 ? 4 : 0, end = [m.x + (m.x - mx) / l * out, out ? Math.max(n.y, m.y - 3) : m.y, m.z + (m.z - mz) / l * out]; pick ||= [n, m, end, out]; if (!out || free(...end)) { pick = [n, m, end, out]; break; } }
    if (!pick) { used.clear(); continue; } const [n, m, end, out] = pick; used.add(m.x + ',' + m.z); const dx = end[0] - n.x, dy = end[1] - n.y, dz = end[2] - n.z, flat = Math.hypot(dx, dz), steps = Math.max(1, Math.min(24, Math.ceil(Math.max(flat / 7, dy / (g.jump * .55))))), side = flat < steps * 3.2 ? 3.6 : 0, last = floor && !out ? steps - 1 : steps; let any = false;
    for (let i = 1; i <= last; i++) { const f = i / steps, w = i === steps ? 0 : side * (i % 2 ? 1 : -1), q = [n.x + dx * f + w * (flat ? -dz / flat : 1), n.y + dy * f, n.z + dz * f + w * (flat ? dx / flat : .4)]; if (q[1] <= n.y + .6 && out && i === steps && flat < 7) continue; pad(...q); added++; any = true; } if (!any) { pad((n.x + m.x) / 2, Math.min(m.y, n.y + 3), (n.z + m.z) / 2); added++; }
  }
  const openers = new Set(T.filter(t => t.opens && ['key', 'button', 'shop'].includes(t.t))), open = new Set(); // no key behind its own door
  for (let k = 0; openers.size && k < 12; k++) {
    const m = survey(spec, h, water, open), from = m.nodes.reduce((a, n) => { const d = q => Math.hypot(q.x - g.start[0], q.y - g.start[1], q.z - g.start[2]); return !a || d(n) < d(a) ? n : a; }, null); if (!from) break; m.spread(from); const seen = m.nodes.filter(n => n.seen), now = [...openers].filter(t => near(seen, t, t.at, g));
    if (now.length) { for (const t of now) { open.add(t.opens); openers.delete(t); } continue; } const t = [...openers][0], n = seen.reduce((a, n) => { const d = q => Math.hypot(q.x - t.at[0], q.y - t.at[1], q.z - t.at[2]); return d(n) < d(a) ? n : a; }, from); t.at = [n.x, n.y + (t.t === 'key' ? 2 : 0), n.z]; log.push(`moved a ${t.t} out from behind its own door`);
  }
  if (added) log.push(`added ${added} stepping stones`); const coins = T.filter(t => t.t === 'coin').reduce((s, t) => s + (t.n || 1) * t.worth, 0), w = g.win; if (w.coins > coins) { if (coins) w.coins = coins; else { delete w.coins; } log.push('matched the coin goal to the coins there are'); } if (w.cash && !T.some(t => t.gives === 'income') && w.cash > coins) { if (coins) w.cash = coins; else delete w.cash; log.push('lowered the cash goal'); }
  const foes = T.filter(t => t.t === 'enemy').length; if (w.defeat > foes && !T.some(t => t.t === 'spawner')) { if (foes) w.defeat = foes; else delete w.defeat; log.push('matched the enemy goal'); } if (!Object.keys(w).length) { w.reach = true; return playtest(spec, h, water); }
  for (const t of T) if (t.opens && ![...spec.base, ...spec.parts].some(o => o.id === t.opens)) t.opens = ''; return { log: [...new Set(log)], added, reached: map.nodes.filter(n => n.seen).length };
}
