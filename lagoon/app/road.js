/* Roads and cars. Agents write one short line, {"p":"road",…} or {"p":"car",…}, and this turns it into smooth, drivable things. */
import { LAYER, glMean } from './tex.js';
import * as THREE from './lib/three.module.min.js';
const V = THREE.Vector3, D = Math.PI / 180, seen = new WeakMap(), rolled = new WeakMap();

/* the middle line of a road: even steps, with corners opened up until the road can really bend that way */
export function roadLine(o) {
  if (seen.has(o)) return seen.get(o); let P = o.path.map(q => new V(...q)); const shut = o.closed; if (shut && P.length > 3 && P[0].distanceTo(P.at(-1)) < 1) P.pop();
  const c = new THREE.CatmullRomCurve3(P, shut, 'centripetal', .5), len = c.getLength(), n = Math.max(6, Math.min(420, Math.round(len / 1.7))); P = c.getSpacedPoints(n); if (shut) P.pop(); const N = P.length, at = i => shut ? P[(i + N * 4) % N] : P[Math.max(0, Math.min(N - 1, i))];
  const need = o.wide * .5 + 1.5, a = new V(), b = new V(); for (let k = 0; k < 160; k++) { let bad = 0; for (let i = 0; i < N; i++) { if (!shut && (i < 3 || i > N - 4)) continue; const p = at(i), q = at(i - 3), r = at(i + 3); a.copy(p).sub(q); b.copy(r).sub(p); a.y = b.y = 0; const turn = Math.abs(Math.atan2(a.x * b.z - a.z * b.x, a.x * b.x + a.z * b.z)), R = (a.length() + b.length()) / 2 / Math.max(turn, 1e-4); if (R < need) { bad++; p.lerp(a.copy(q).add(r).multiplyScalar(.5), .35); } } if (!bad) break; }
  for (let k = 0; k < 3; k++) { const was = P.map(p => p.clone()), w = i => shut ? was[(i + N) % N] : was[Math.max(0, Math.min(N - 1, i))]; for (let i = 0; i < N; i++) if (shut || (i && i < N - 1)) P[i].copy(w(i)).multiplyScalar(2).add(w(i - 1)).add(w(i + 1)).multiplyScalar(.25); }
  let d = 0; const out = P.map((p, i) => { const t = at(i + 1).clone().sub(at(i - 1)); t.y = 0; t.normalize(); if (i) d += p.distanceTo(P[i - 1]); return { x: p.x, y: p.y, z: p.z, tx: t.x, tz: t.z, lx: t.z, lz: -t.x, d }; }); // t: along, l: to the left
  const L = { pts: out, shut, len: d + (shut ? P[0].distanceTo(P.at(-1)) : 0), wide: o.wide }; seen.set(o, L); return L;
}
export const nearRoad = (L, x, z, y) => { let best = null, bd = 1e9; for (const p of L.pts) { const d = Math.hypot(p.x - x, p.z - z) + (y == null ? 0 : Math.abs(p.y - y) * .5); if (d < bd) { bd = d; best = p; } } return [best, bd]; };
/* the road surface. "obj" holds across, half width and distance, so the paint is drawn by the shader: crisp at any range, and nothing lies on top that could flicker */
export function roadShape(o) {
  const { pts: P, shut, len } = roadLine(o), h = o.wide / 2, pos = [], obj = [], nor = [], ix = [], n = P.length + (shut ? 1 : 0), reps = shut ? Math.max(1, Math.round(len / 8)) * 8 / len : 1;
  for (let i = 0; i < n; i++) { const p = P[i % P.length], d = (i === P.length ? len : p.d) * reps; for (const [s, dy, ox, ny] of [[h + .5, -.75, h, .3], [h, .1, h, 1], [0, .1, 0, 1], [-h, .1, -h, 1], [-h - .5, -.75, -h, .3]]) { pos.push(p.x + p.lx * s, p.y + dy, p.z + p.lz * s); obj.push(ox, h, d); const k = ny === 1 ? 0 : Math.sign(s) * .95; nor.push(p.lx * k, ny, p.lz * k); } }
  for (let i = 0; i + 1 < n; i++) for (let k = 0; k < 4; k++) { const a = i * 5 + k, b = a + 5; ix.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('obj', new THREE.Float32BufferAttribute(obj, 3)); g.setIndex(ix); return g;
}
const glsl = c => { const q = new THREE.Color(c); return `vec3(${q.r.toFixed(3)},${q.g.toFixed(3)},${q.b.toFixed(3)})`; };
export const roadPaint = o => `{ float x=vO.x,hw=vO.y,s=vO.z,ax=abs(x),aa=fwidth(x)+.004,as=fwidth(s)+.004,fine=1.-smoothstep(.03,.3,max(aa,as)); vec2 q=vec2(x,s);
 float g1=vnoise(q*7.),g2=vnoise(q*27.),pat=vnoise(q*vec2(.5,.14)); vec4 tar=texture(uTex,vec3(q/5.,${LAYER.asphalt}.)); vec3 base=diffuseColor.rgb*1.6*(.93+.12*pat)*mix(vec3(1.),tar.rgb/${glMean('asphalt')},.75);
 base*=1.-.2*exp(-pow((ax-hw*.36)/1.25,2.))*(.6+.6*pat); roughnessFactor=.9-.16*pat+.08*g2*fine; bumpH=tar.a*.012*fine;
 float wear=.8+.2*vnoise(q*vec2(3.,1.3)), m=0.; vec3 pc=vec3(1.2);
 ${o.lines ? `m=(1.-smoothstep(.16,.16+aa,abs(ax-hw+${o.kerb ? '1.75' : '.7'})))*wear; m=max(m,(1.-smoothstep(.15,.15+aa,ax))*(1.-smoothstep(1.9,1.9+as,abs(fract(s/8.)*8.-4.)))*wear);` : ''}
 base=mix(base,pc,m*.92); roughnessFactor=mix(roughnessFactor,.55,m*.6);
 ${o.kerb ? `{ float k=smoothstep(hw-1.3-aa,hw-1.3+aa,ax),st=abs(fract(s/4.)-.5)*4.; vec3 kc=mix(${glsl(o.kerbColor || '#e2452f')},vec3(1.1),smoothstep(1.-as,1.+as,st)); base=mix(base,1.15*kc*(.84+.16*g1),k); roughnessFactor=mix(roughnessFactor,.5,k); }` : ''}
 ${o.start ? `{ float a=step(s,3.2)*step(ax,hw-1.3); vec2 c=floor(vec2(x+400.,s)/.8); base=mix(base,vec3(mix(.06,1.2,mod(c.x+c.y,2.))),a*.95); }` : ''}
 diffuseColor.rgb=base; }`;

/* ---------- cars ---------- */
export const CARS = ['coupe', 'hatch', 'pickup', 'muscle', 'kart'];
const P = (p, at, size, color, mat = 'paint', more = {}) => ({ p, at, size, color, mat, ...more }), slab = (outline, depth, color, mat, at = [0, 0, 0], more = {}) => ({ p: 'plate', at, outline, depth, size: [1, 1, 1], rot: [0, -90, 0], color, mat, ...more }); // a side view, x to the front
const two = (q, x) => [1, -1].map(s => ({ ...q, at: [x * s, q.at[1], q.at[2]], ...(q.rot ? { rot: [q.rot[0], q.rot[1] * s, q.rot[2] * s] } : {}) }));
const SHAPE = {
  coupe:  { front: 2.9, back: -2.85, r: 1.02, w: 4.5, body: [[-4.55, .8], [-4.75, 1.75], [-4.55, 2.45], [-2.7, 2.62], [1.9, 2.42], [4, 2.02], [4.75, 1.55], [4.7, .72]], top: [[-3.5, 2.5], [-2.1, 3.62], [.1, 3.72], [1.95, 2.35]], roof: [-1, 3.72, 2.1], wing: 3.55 },
  hatch:  { front: 2.5, back: -2.5, r: .98, w: 4.3, body: [[-3.9, .8], [-4, 2], [-3.8, 2.75], [1.7, 2.6], [3.6, 2.25], [4.1, 1.7], [4.05, .75]], top: [[-3.8, 2.65], [-3.1, 4], [.2, 4.1], [1.75, 2.5]], roof: [-1.45, 4.1, 3.1], wing: 0 },
  pickup: { front: 3.1, back: -3, r: 1.2, w: 4.7, body: [[-5, 1.05], [-5.05, 2.75], [-.6, 2.8], [2.1, 2.85], [4.5, 2.6], [5, 2.1], [4.95, 1]], top: [[-.55, 2.75], [-.35, 4.35], [1.35, 4.35], [2.35, 2.8]], roof: [.5, 4.36, 1.6], bed: 1, wing: 0 },
  muscle: { front: 3.1, back: -2.9, r: 1.08, w: 4.7, body: [[-4.8, .85], [-5, 2.2], [-4.7, 2.72], [-2.2, 2.78], [1.3, 2.62], [4.6, 2.5], [5.05, 2.05], [4.9, .8]], top: [[-3.2, 2.7], [-1.8, 3.72], [-.1, 3.8], [1.25, 2.6]], roof: [-.95, 3.8, 1.65], wing: 2.95, scoop: 1 },
  kart:   { front: 2.1, back: -2, r: .82, w: 3.5, kart: 1, wing: 0 },
};
/* a car at 0,0,0 with its wheels on y=0, looking to +z: body parts, one wheel, and where the wheels go */
export function carParts(style, color = '#e8503a', trim = '#16212a') {
  const s = SHAPE[style] || SHAPE.coupe, w = s.w, dark = '#14191c', body = [], hx = w / 2 - .42;
  if (s.kart) body.push(P('box', [0, .62, .1], [2, .32, 5.4], dark, 'metal', { bevel: .12 }), P('box', [0, .95, 2.35], [2.3, .6, 1.5], color, 'carpaint', { bevel: .25 }), P('wedge', [0, 1.5, 1.95], [1.5, .6, 1.3], color, 'carpaint', { bevel: .08, rot: [0, 180, 0] }), ...two(P('box', [0, .95, 0], [.6, .55, 2.4], color, 'carpaint', { bevel: .2 }), 1.35), P('box', [0, 1.25, -1.05], [1.7, .9, 1.3], dark, 'rubber', { bevel: .22 }), P('box', [0, 2, -1.65], [1.6, 1.7, .35], dark, 'rubber', { bevel: .15, rot: [-10, 0, 0] }), P('box', [0, 1.15, -2.3], [1.5, .8, .8], '#9aa5a8', 'metal', { bevel: .1 }), P('ring', [0, 2, .75], [.95, 1, .95], dark, 'rubber', { r: .08, rot: [62, 0, 0] }), P('box', [0, 2.25, -1.05], [1.45, 1.6, .85], trim, 'plastic', { bevel: .25 }), P('ball', [0, 3.6, -1], [1.45, 1.45, 1.45], color, 'carpaint'), P('box', [0, 3.62, -.45], [1.1, .5, .5], dark, 'glass2', { bevel: .15 }), ...two(P('box', [0, 2.15, -.05], [.38, .38, 1.9], trim, 'plastic', { bevel: .12, rot: [14, 0, 0] }), .75));
  else {
    const nose = Math.max(...s.body.map(q => q[0])), tail = Math.min(...s.body.map(q => q[0])), hood = s.body.at(-3)[1];
    body.push(slab(s.body, w, color, 'carpaint', [0, 0, 0], { bevel: .26 }), slab(s.top, w - .95, '#10181e', 'glass2', [0, 0, 0], { bevel: .2 }), P('box', [0, s.roof[1] + .02, s.roof[0]], [w - 1.15, .2, s.roof[2]], color, 'carpaint', { bevel: .09 }),
      P('box', [0, .78, 0], [w - .5, .42, nose - tail - .7], dark, 'rubber', { bevel: .1 }), P('box', [0, .68, nose - .25], [w - .25, .2, 1.1], trim, 'rubber', { bevel: .06 }), P('box', [0, 1.32, nose - .1], [w - 1.9, .52, .3], dark, 'rubber', { bevel: .08 }), P('box', [0, 1.05, tail + .1], [w - 1.3, .5, .35], dark, 'rubber', { bevel: .08 }),
      ...two(P('box', [0, hood - .12, nose - .28], [.95, .3, .42], '#fff1cf', 'neon', { bevel: .08, glow: 1.3 }), w / 2 - .78), ...two(P('box', [0, 1.95, tail + .05], [1.15, .32, .26], '#ff3b30', 'neon', { bevel: .07, glow: 1.1 }), w / 2 - .85), ...two(P('box', [0, .72, 0], [.24, .3, s.front - s.back - 2.4], trim, 'rubber', { bevel: .06 }), w / 2 - .02), ...two(P('box', [0, s.roof[1] - .95, 1.25], [.5, .34, .3], color, 'carpaint', { bevel: .1 }), w / 2 - .1), ...two(P('cyl', [0, .72, tail + .1], [.34, .5, .34], '#aeb9b8', 'metal', { rot: [90, 0, 0] }), .95));
    for (const z of [s.front, s.back]) for (const x of [1, -1]) body.push(P('cyl', [x * (w / 2 - .28), s.r + .04, z], [s.r * 2.5, .62, s.r * 2.5], dark, 'rubber', { rot: [0, 0, 90], bevel: .04 }));
    if (s.wing) body.push(P('box', [0, s.wing + .12, tail + .5], [w - .35, .14, .95], trim, 'carpaint', { bevel: .06, rot: [-7, 0, 0] }), ...two(P('box', [0, s.wing - .35, tail + .6], [.14, .9, .5], dark, 'metal', { bevel: .03 }), 1.15), ...two(P('box', [0, s.wing + .16, tail + .5], [.1, .5, 1.05], trim, 'carpaint', { bevel: .04 }), w / 2 - .18));
    if (s.scoop) body.push(P('box', [0, 2.72, 2.55], [1.4, .42, 1.7], trim, 'rubber', { bevel: .14 }), ...two(P('box', [0, 2.72, .2], [.55, .05, 8.6], trim, 'paint', { bevel: .01 }), .62).filter(() => false));
    if (s.bed) body.push(P('box', [0, 2.79, -2.85], [w - .9, .1, 3.9], dark, 'rubber', { bevel: .02 }), ...two(P('box', [0, 3, -2.8], [.3, .34, 4.3], color, 'carpaint', { bevel: .1 }), w / 2 - .25), P('box', [0, 3, -4.85], [w - .5, .34, .3], color, 'carpaint', { bevel: .1 }), P('tube', [0, 0, 0], [1, 1, 1], '#aeb9b8', 'metal', { path: [[-1.9, 2.8, -.95], [-1.75, 4.5, -.95], [1.75, 4.5, -.95], [1.9, 2.8, -.95]], r: .11 }));
  }
  const d = s.r * 2, wheel = [P('cyl', [0, 0, 0], [d, .84, d], '#15181a', 'rubber', { rot: [0, 0, 90], bevel: .14 }), P('cyl', [0, 0, 0], [d * .68, .87, d * .68], '#c9d2d3', 'metal', { rot: [0, 0, 90], bevel: .04 }), P('cyl', [0, 0, 0], [d * .56, .9, d * .56], '#20272a', 'metal', { rot: [0, 0, 90], bevel: .02 }), ...[0, 72, 144, 216, 288].map(a => P('box', [0, Math.cos(a * D) * d * .15, Math.sin(a * D) * d * .15], [.94, d * .31, .17], '#dfe5e5', 'metal', { rot: [a, 0, 0], bevel: .03 })), P('cyl', [0, 0, 0], [d * .16, .97, d * .16], trim, 'metal', { rot: [0, 0, 90] })];
  return { body, wheel, r: s.r, at: [[hx, s.r, s.front], [-hx, s.r, s.front], [hx, s.r, s.back], [-hx, s.r, s.back]], back: s.back };
}

/* ---------- one line into plain parts ---------- */
const main0 = new WeakMap(); /* what really stops a car: taller than the barrier you see, so nobody hops over */
export const roadWalls = (o, clean) => { unroll(o, clean); return (main0.get(o) || []).map(w => clean({ p: 'box', bevel: 0, ...w })); };
const KEEP = ['id', 'hidden', 'solid', 'hurt', 'move', 'bob', 'added', 'fall'];
export function unroll(o, clean) {
  if (o.p !== 'road' && o.p !== 'car') return [o]; if (o.done) return [o]; if (rolled.has(o)) return rolled.get(o); let out = []; const put = q => { const r = clean(q); if (r) { for (const k of KEEP) if (o[k] != null) r[k] = o[k]; out.push(r); } };
  if (o.p === 'car') {
    const c = carParts(o.style, o.color || '#e8503a', o.trim || '#16212a'), s = o.s || 1, q0 = new THREE.Quaternion().setFromEuler(new THREE.Euler(...o.rot.map(a => a * D))), e = new THREE.Euler(), one = list => list.forEach(q => { const k = q0.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...(q.rot || [0, 0, 0]).map(a => a * D)))), at = new V(...q.at).multiplyScalar(s).applyQuaternion(q0).add(new V(...o.at)); e.setFromQuaternion(k); put({ ...q, at: at.toArray(), rot: [e.x / D, e.y / D, e.z / D], size: q.size.map(x => x * s), ...(q.outline ? { outline: q.outline.map(a => a.map(x => x * s)), depth: q.depth * s } : {}), ...(q.path ? { path: q.path.map(a => a.map(x => x * s)) } : {}), ...(q.r ? { r: q.r * s } : {}), ...(q.bevel ? { bevel: q.bevel * s } : {}) }); });
    one(c.body); for (const w of c.at) one(c.wheel.slice(0, 4).map(q => ({ ...q, at: [q.at[0] + w[0], q.at[1] + w[1], q.at[2] + w[2]] })));
  } else {
    const wall = (x, y, z, l, tilt, yaw) => walls.push({ at: [x, y + 2.6, z], size: [1.15, 6, l + .5], rot: [tilt, yaw, 0] }), walls = []; main0.set(o, walls);
    const L = roadLine(o), main = { ...o, done: true }; seen.set(main, L); out.push(main); const clear = (x, z, y, m) => !L.pts.some(p => Math.abs(p.y - y) < 4 && Math.hypot(p.x - x, p.z - z) < m);
    if (o.wall !== 'none') for (const side of [1, -1]) { const off = L.wide / 2 + 1.15, run = []; for (let i = 0; i <= L.pts.length - (L.shut ? 0 : 1); i++) { const p = L.pts[i % L.pts.length]; run.push([p.x + p.lx * off * side, p.y, p.z + p.lz * off * side]); }
      const step = o.wall === 'tyres' ? 2.2 : 5.2; let last = run[0], odd = 0; for (let i = 1; i < run.length; i++) { const q = run[i], dx = q[0] - last[0], dz = q[2] - last[2], l = Math.hypot(dx, dz), end = i === run.length - 1; if (l < step && !(end && l > step * .12)) continue; const mx = (q[0] + last[0]) / 2, mz = (q[2] + last[2]) / 2, y = (q[1] + last[1]) / 2, yaw = Math.atan2(dx, dz) / D, tilt = -Math.atan2(q[1] - last[1], l) / D; if (clear(mx, mz, y, L.wide / 2 + .5)) { const c = odd % 2 ? o.wallColor || '#e2452f' : '#f4f5f2';
            if (o.wall === 'tyres' && wall(mx, y, mz, l, tilt, yaw)) put({ p: 'cyl', at: [mx, y + .95, mz], size: [2, 1.9, 2], mat: 'rubber', color: odd % 5 ? '#1b1f21' : '#f4f5f2', bevel: .3 }); else if (o.wall === 'rail') { wall(mx, y, mz, l, tilt, yaw); put({ p: 'box', at: [mx, y + 1.75, mz], size: [.28, .7, l + .1], rot: [tilt, yaw, 0], mat: 'metal', color: '#c3ccce', bevel: .1 }); put({ p: 'box', at: [last[0], y + .9, last[2]], size: [.35, 1.9, .35], rot: [0, yaw, 0], mat: 'metal', color: '#7d898c' }); } else if (wall(mx, y, mz, l, tilt, yaw)) put({ p: 'box', at: [mx, y + 1, mz], size: [1.15, 2, l + .04], rot: [tilt, yaw, 0], mat: 'concrete', color: c, bevel: .22 }); } odd++; last = q; } }
    let since = 9; for (const p of L.pts) { since += 1.7; if (p.y < 3.5 || since < 15) continue; since = 0; for (const s of [1, -1]) { const x = p.x + p.lx * s * L.wide * .3, z = p.z + p.lz * s * L.wide * .3; if (L.pts.some(q => q.y < p.y - 3.5 && Math.hypot(q.x - x, q.z - z) < L.wide / 2 + 1.5)) continue; put({ p: 'cyl', at: [x, (p.y - 3.4) / 2, z], size: [1.5, p.y + 2, 1.5], mat: 'concrete', color: '#d5d8d3' }); } } // bridges get legs
  }
  rolled.set(o, out); return out;
}
/* Roblox has no ribbons, so a road becomes flat blocks with painted strips */
export function roadBlocks(o) {
  const L = roadLine(o), out = [], n = L.pts.length, k = 3; for (let i = 0; i < n - (L.shut ? 0 : 1); i += k) { const a = L.pts[i], b = L.pts[L.shut ? (i + k) % n : Math.min(n - 1, i + k)], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz); if (l < .1) continue; const at = [(a.x + b.x) / 2, (a.y + b.y) / 2 - .3, (a.z + b.z) / 2], yaw = Math.atan2(dx, dz) / D, tilt = -Math.atan2(b.y - a.y, l) / D, rot = [tilt, yaw, 0], odd = i / k % 2, hw = L.wide / 2, side = s => [at[0] + a.lx * s, at[1], at[2] + a.lz * s];
    out.push({ p: 'box', at: [at[0], at[1] + odd * .01, at[2]], rot, size: [L.wide, .8, l + hw * Math.min(.5, 2 / hw)], mat: 'asphalt', color: o.color || '#3b3f43' }); if (o.kerb) for (const s of [1, -1]) out.push({ p: 'box', at: side(s * (hw - .6)).map((x, j) => j === 1 ? x + .04 : x), rot, size: [1.2, .8, l + .3], mat: 'plastic', color: odd ? o.kerbColor || '#e2452f' : '#f0f0ec' }); if (o.lines && !odd) out.push({ p: 'box', at: [at[0], at[1] + .035, at[2]], rot, size: [.3, .8, l * .8], mat: 'plastic', color: '#eceee9' }); }
  return out;
}
