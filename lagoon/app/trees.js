/* Trees that grow: a trunk with flared roots, boughs that bend towards the light and split again, and a list of the twig ends where leaves belong.
   Every kind has a few individuals; a forest turns, scales and mixes them, so thousands of branches cost a handful of draw calls. */
import * as THREE from './lib/three.module.min.js';
const V = THREE.Vector3, TAU = Math.PI * 2, mix = (a, b, k) => a + (b - a) * k;
const dice = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
function tube(out, pts, rad, sides, shape) { // sweeps a ring along the points; the ring is carried along without twisting
  const base = out.p.length / 3, up = new V(), side = new V(), q = new V(), T = new V(); let N = null, len = 0;
  for (let i = 0; i < pts.length; i++) { T.subVectors(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)]).normalize(); if (!N) N = Math.abs(T.y) > .9 ? new V(1, 0, 0) : new V(0, 1, 0); N.addScaledVector(T, -N.dot(T)).normalize(); side.crossVectors(T, N); if (i) len += pts[i].distanceTo(pts[i - 1]);
    for (let j = 0; j <= sides; j++) { const a = j / sides * TAU, r = rad[i] * (shape ? shape(a, i / (pts.length - 1), pts[i].y) : 1); up.copy(N).multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a)); q.copy(pts[i]).addScaledVector(up, r); out.p.push(q.x, q.y, q.z); out.n.push(up.x, up.y, up.z); } }
  for (let i = 0; i + 1 < pts.length; i++) for (let j = 0; j < sides; j++) { const a = base + i * (sides + 1) + j, b = a + sides + 1; out.i.push(a, a + 1, b, b, a + 1, b + 1); }
}
const KIND = { // height, trunk radius, where boughs begin, how many, their length, how steep, how much they split, flare of the roots
  giant: { h: 16.5, w: .82, from: .66, n: 7, len: 5.4, pitch: .62, split: 4, flare: 1.9, fins: 5, lean: 1.2, seg: 15 }, broad: { h: 4.3, w: .2, from: .36, n: 7, len: 1.75, pitch: .75, split: 3, flare: .7, fins: 4, lean: .55, seg: 9 } };
const made = new Map();
export const VARIANTS = 4;
export function grow(kind, v, fine = 1) { // fine: 1 close, 0 far away
  const key = kind + v + fine; if (made.has(key)) return made.get(key); const K = KIND[kind], R = dice(v * 977 + kind.length * 31), out = { p: [], n: [], i: [] }, tips = [], H = K.h * (.88 + R() * .26), la = R() * TAU, wob = [R() * 6, R() * 6], trunk = [], rad = [], S = fine ? K.seg : 5;
  const at = t => new V(Math.cos(la) * K.lean * t * t + Math.sin(t * 5 + wob[0]) * K.w * .55 * t, H * t, Math.sin(la) * K.lean * t * t + Math.cos(t * 4.3 + wob[1]) * K.w * .55 * t), thick = t => K.w * (1 - .7 * t ** 1.15) * (t > .93 ? mix(1, .3, (t - .93) / .07) : 1);
  for (let i = 0; i <= S; i++) { const t = fine ? (i / S) ** 1.5 : i / S; const p = at(t); if (!i) p.y = -.5 * K.w - .15; trunk.push(p); rad.push(thick(t)); }
  const fins = Array.from({ length: K.fins }, (_, i) => [i / K.fins * TAU + R() * .7, .6 + R() * .7]), lump = [R() * 6, R() * 6];
  const wood = (a, t, y) => { let f = 0; for (const [b, k] of fins) f += k * Math.max(0, Math.cos(a - b)) ** (kind === 'giant' ? 9 : 4); return 1 + f * K.flare * Math.exp(-Math.max(0, y) / (K.w * 2.1)) + .35 * Math.exp(-Math.max(0, y) / (K.w * .9)) + .06 * Math.sin(a * 3 + y * .9 / K.w * .4 + lump[0]) + .045 * Math.sin(a * 5 - y * .6 + lump[1]); };
  tube(out, trunk, rad, fine ? (kind === 'giant' ? 26 : 12) : 7, wood);
  const bough = (p, az, pitch, len, r, level, n) => { const pts = [p.clone()], rs = [r], d = new V(Math.cos(az) * Math.cos(pitch), Math.sin(pitch), Math.sin(az) * Math.cos(pitch)), bend = (R() - .5) * .5, flat = level ? .1 : .32; let q = p.clone(); for (let i = 1; i <= n; i++) { const t = i / n; d.applyAxisAngle(new V(0, 1, 0), bend / n + (R() - .5) * .34); d.y = mix(d.y, flat + .25 * Math.sin(t * 5 + az), .28) + (R() - .5) * .13; d.normalize(); q = q.clone().addScaledVector(d, len / n); pts.push(q); rs.push(r * (1 - .74 * t)); } tube(out, pts, rs, level ? (fine ? 5 : 3) : fine ? 8 : 4); return { pts, rs, d: d.clone() }; };
  for (let i = 0; i < K.n; i++) { const t = mix(K.from, .97, (i + R() * .5) / K.n), az = i * 2.39996 + R() * .6, L = K.len * (1.12 - .55 * (t - K.from) / (1 - K.from)) * (.8 + R() * .4), b = bough(at(t), az, K.pitch * (.55 + R() * .8) + (t - K.from) * .9, L, thick(t) * .52, 0, fine ? 6 : 3), last = b.pts.length - 1;
    for (let j = 0; j < K.split; j++) { const u = .42 + .55 * (j + R() * .5) / K.split, k = Math.min(last - 1, u * last | 0), p = b.pts[k].clone().lerp(b.pts[k + 1], u * last - k), turn = (j % 2 ? 1 : -1) * (.55 + R() * .6), l = L * (.5 - .2 * u) * (.8 + R() * .5); if (fine) { const c = bough(p, az + turn, .25 + R() * .5, l, b.rs[k] * .55, 1, 3); tips.push([c.pts.at(-1), .8 + R() * .4, t]); } else tips.push([p.add(new V(Math.cos(az + turn) * l * .8, l * .35, Math.sin(az + turn) * l * .8)), .8 + R() * .4, t]); }
    tips.push([b.pts.at(-1), 1 + R() * .35, t]); }
  tips.push([at(1).add(new V(0, K.w * .6, 0)), 1.25, 1]); const r = { ...out, tips, H, at, thick, flare: wood, w: K.w }; made.set(key, r); return r;
}
export function woodGeo(kind, v, fine) { const o = grow(kind, v, fine), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3)); g.setIndex(o.i); g.computeVertexNormals(); // the seam of each ring gets one shared normal
  return weld(g); }
function weld(g) { const p = g.attributes.position, n = g.attributes.normal, at = new Map(); for (let i = 0; i < p.count; i++) { const k = `${Math.round(p.getX(i) * 2e3)},${Math.round(p.getY(i) * 2e3)},${Math.round(p.getZ(i) * 2e3)}`; (at.get(k) || at.set(k, []).get(k)).push(i); } for (const l of at.values()) if (l.length > 1) { const s = new V(); for (const i of l) s.add(new V().fromBufferAttribute(n, i)); s.normalize(); for (const i of l) n.setXYZ(i, s.x, s.y, s.z); } return g; }
/* What is hard about a plant: trunks, logs, stumps and stones as thick lines, so that nothing alive flies or sits inside the wood */
export class Woods {
  constructor() { this.all = []; this.grid = new Map(); }
  add(a, b, ra, rb = ra) { const i = this.all.length, r = Math.max(ra, rb) + 1; this.all.push([a.x, a.y, a.z, b.x, b.y, b.z, ra, rb]); for (let x = Math.floor((Math.min(a.x, b.x) - r) / 4); x <= Math.floor((Math.max(a.x, b.x) + r) / 4); x++) for (let z = Math.floor((Math.min(a.z, b.z) - r) / 4); z <= Math.floor((Math.max(a.z, b.z) + r) / 4); z++) { const k = x * 4096 + z; (this.grid.get(k) || this.grid.set(k, []).get(k)).push(i); } }
  cut(n) { this.all.length = Math.min(this.all.length, n); for (const [k, l] of this.grid) this.grid.set(k, l.filter(i => i < n)); }
  near(x, z) { return this.grid.get(Math.floor(x / 4) * 4096 + Math.floor(z / 4)) || []; }
  push(p, r, hit) { let any = false; for (const i of this.near(p.x, p.z)) { const [ax, ay, az, bx, by, bz, ra, rb] = this.all[i], dx = bx - ax, dy = by - ay, dz = bz - az, t = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.y - ay) * dy + (p.z - az) * dz) / (dx * dx + dy * dy + dz * dz + 1e-9))), R = ra + (rb - ra) * t + r; let n = new V(p.x - ax - dx * t, p.y - ay - dy * t, p.z - az - dz * t), d = n.length(); if (d >= R) continue; any = true; if (!hit && hit !== undefined) return true; if (d < 1e-3) { n.set(dz, 0, -dx); if (n.length() < 1e-3) n.set(1, 0, 0); n.normalize(); d = 0; } else n.divideScalar(d); p.addScaledVector(n, R - d + 1e-3); hit?.(n); } return any; }
  blocked(p, r) { return this.push(p, r, null); }
  top(x, z, max = 1e9) { let best = -1e9; for (const i of this.near(x, z)) { const [ax, ay, az, bx, by, bz, ra, rb] = this.all[i], dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz, t = l < .04 ? (by > ay ? 1 : 0) : Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l)), r = ra + (rb - ra) * t, q = r * r - (x - ax - dx * t) ** 2 - (z - az - dz * t) ** 2; if (q > 0) { const y = ay + (by - ay) * t + Math.sqrt(q); if (y > best && y <= max) best = y; } } return best; } // how high the wood is here
}
