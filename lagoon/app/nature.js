/* Ground and plants: domain-warped terrain and instanced foliage. */
import * as THREE from './lib/three.module.min.js';
import { mergeGeometries } from './lib/BufferGeometryUtils.js';
import { dress } from './kit.js';
const V = THREE.Vector3, M4 = THREE.Matrix4, TAU = Math.PI * 2;

export function rng(seed) { let a = 0; for (const c of String(seed)) a = Math.imul(a ^ c.charCodeAt(0), 2654435761); return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const h2 = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const a = h2(i, j), b = h2(i + 1, j), c = h2(i, j + 1), d = h2(i + 1, j + 1); return a + (b - a) * f + (c - a) * g + (a - b - c + d) * f * g; };
const fbm = (x, y, o = 4) => { let a = .5, s = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y); [x, y] = [1.6 * x + 1.2 * y, -1.2 * x + 1.6 * y]; a *= .5; } return s; };
const warp = (x, y) => { const a = fbm(x, y, 3), b = fbm(x + 5.2, y + 1.3, 3); return fbm(x + 2.4 * a, y + 2.4 * b); };
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t;

/* how high the ground is at x, z */
export function heightOf(stage, R) {
  const wet = stage === 'deck' || stage === 'avatar' || stage === 'sea' || stage === 'island';
  const isles = [[-21, -17, 9, 3.4], [25, -24, 12, 5.2], [-38, -44, 17, 9], [36, 8, 8, 2.6], [-33, 12, 8, 2.8], [6, -52, 15, 7], [58, -48, 20, 12]];
  const k = Math.max(1, R / 11);
  return (x, z) => {
    const r = Math.hypot(x, z), a = Math.atan2(z, x), w = warp(x * .045 + 9, z * .045 + 4);
    // mountains on the horizon, with a gap where the sea runs out
    const gap = ss(.38, .62, .5 + .5 * Math.sin(a * 1 + 2.2)), rid = 1 - Math.abs(warp(x * .012 + 3, z * .012 + 7) * 2 - 1);
    const mount = ss(Math.max(105, R + 55), Math.max(215, R + 165), r) * Math.pow(rid, 2.2) * 62 * (wet ? gap : .45 + .55 * gap);
    if (!wet) {
      const out = ss(R, R + 26, r);
      if (stage === 'canyon') { const t = warp(x * .03 + 2, z * .03 + 8) * 9, st = Math.floor(t) + ss(.62, .98, t - Math.floor(t)); return ss(R + 1, R + 13, r) * Math.max(0, st - 2.6) * 3.6 + mount * .7 + (w - .5) * .5 * out; }
      return out * (warp(x * .024, z * .024) - .3) * (stage === 'snow' ? 17 : 11) + mount * (stage === 'snow' ? 1.25 : 1) + (w - .48) * .7 * ss(R * .86, R, r);
    }
    const deep = stage === 'sea' ? -11 : -3.7;
    let h = deep - ss(20 * k, 80 * k, r) * 5 + (w - .5) * 3.2;
    for (const [ix, iz, ir, ih] of isles) { const s = stage === 'sea' ? 2.2 : k, d = Math.hypot(x - ix * s, z - iz * s) + (warp(x * .09, z * .09) - .5) * 9; h = Math.max(h, mix(h, ih * (.35 + 1.1 * fbm(x * .13, z * .13)), ss(ir * 1.15, ir * .25, d))); }
    if (stage === 'island') { const d = r + (warp(x * .07 + 1, z * .07) - .5) * 7; h = mix(h, 0 + ss(R * .86, R, r) * (fbm(x * .3, z * .3) - .55) * .7, ss(R + 7, R - 1.5, d)); }
    return h + mount;
  };
}

const PAL = {
  island: ['#7fb84f', '#5b9a45', '#efdcb0', '#a9a69a'], deck: ['#7fb84f', '#5b9a45', '#efdfb8', '#a9a69a'], avatar: ['#7fb84f', '#5b9a45', '#efdfb8', '#a9a69a'], sea: ['#7fb84f', '#5b9a45', '#e8d9ae', '#9c9a90'],
  meadow: ['#86bb52', '#5f9c45', '#cdbf8c', '#a3a196'], canyon: ['#d9895a', '#c46f49', '#e7b283', '#b05f42'], snow: ['#f4f8fc', '#dfe9f3', '#ffffff', '#8d97a3'],
};
const lands = new Map(), leaves = new Map(); // looks are kept between scenes, so the graphics chip prepares each one once
export const forget = () => { lands.clear(); leaves.clear(); };
export function ground(stage, h, U, detail) {
  const rad = detail > .8 ? 190 : detail > .4 ? 130 : 96, ang = detail > .8 ? 288 : detail > .4 ? 192 : 144, pos = [], idx = [];
  for (let i = 0; i <= rad; i++) { const r = i === 0 ? 0 : .35 * i + Math.pow(i / rad, 3.4) * 330; for (let j = 0; j < ang; j++) { const a = j / ang * TAU + (i % 2) * .5 / ang * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r; pos.push(x, h(x, z), z); } }
  for (let i = 0; i < rad; i++) for (let j = 0; j < ang; j++) { const a = i * ang + j, b = i * ang + (j + 1) % ang, c = a + ang, d = b + ang; i % 2 ? idx.push(a, b, d, a, d, c) : idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const p = PAL[stage] || PAL.island, c = i => '#' + new THREE.Color(p[i]).getHexString(), v = i => { const q = new THREE.Color(p[i]); return `vec3(${q.r.toFixed(3)},${q.g.toFixed(3)},${q.b.toFixed(3)})`; };
  const strata = stage === 'canyon';
  const mat = lands.get(stage) || dress(new THREE.MeshStandardMaterial({ roughness: .95, color: '#fff' }), U, { color: `{
 vec3 gn=inverseTransformDirection(normalize(vNormal),viewMatrix); float up=abs(gn.y), a=warp(vW.xz*.08,0.), b=fbm(vW.xz*1.3), f=vnoise(vW.xz*7.), sh=vW.y-uWater;
 vec3 grass=mix(${v(0)},${v(1)},smoothstep(.3,.62,a))*(.72+.4*b+.12*f), sand=${v(2)}*(.86+.14*b+.08*vnoise(vW.xz*23.)), rock=${v(3)}*(.5+.6*fbm(vW.xz*.5+vW.y*.8)+.1*f);
 ${strata ? 'rock*=.78+.34*sin(vW.y*1.7+a*6.)*.5+.17; sand=grass;' : ''}
 float beach=${stage === 'snow' || strata || stage === 'meadow' ? '0.' : '1.-smoothstep(.55,1.25,sh+a*.7-.3)'};
 vec3 c=mix(grass,sand,beach); c=mix(c,rock,smoothstep(${stage === 'snow' ? '.86,.68' : '.8,.6'},up));
 float wet=1.-smoothstep(.0,.3,sh+f*.06); c*=mix(1.,.62,wet*step(0.,sh+.02)); roughnessFactor=mix(.96,.35,wet*step(0.,sh));
 float rip=sin((vW.x*.8+vW.z*.5+a*7.)*5.)*smoothstep(0.,-1.,sh);
 diffuseColor.rgb=c; bumpH=b*.05+f*.012+rip*.02; }` });
  lands.set(stage, mat); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.userData.ground = 1; return m;
}

/* ---------- leaf shapes ---------- */
function strip(len, wide, bend, seg, fold = .25, tip = 1) { // a folded, bent leaf along +z
  const p = [], ix = [];
  for (let i = 0; i <= seg; i++) { const t = i / seg, w = wide * Math.sin(Math.PI * Math.pow(t, .75 * tip) * .97 + .04) * .5, y = bend * (t - t * t * 1.35) * len, z = len * t; p.push(-w, y + w * fold, z, 0, y, z, w, y + w * fold, z); if (i) { const k = i * 3; ix.push(k - 3, k, k - 2, k - 2, k, k + 1, k - 2, k + 1, k - 1, k - 1, k + 1, k + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
function clump() { const L = [], R = rng('g'); for (let i = 0; i < 9; i++) { const g = strip(.5 + R() * .45, .05, .35, 3, .4, .62); g.rotateX(-1.0 - R() * .45); g.rotateY(R() * TAU); g.translate((R() - .5) * .42, -.03, (R() - .5) * .42); L.push(g); } return mergeGeometries(L); }
function frond() { const L = []; const n = 17, len = 2.6; for (let i = 0; i < n; i++) { const t = (i + 1) / n; for (const s of [-1, 1]) { const g = strip(.95 * Math.sin(Math.PI * Math.min(1, t * .82 + .14)), .13, -.12, 3, .3); g.rotateY(s * (1.15 - t * .55)); g.rotateZ(-s * .28); g.translate(0, .85 * t - 1.75 * t * t, t * len); L.push(g); } } return mergeGeometries(L); }
function fernLeaf() { const L = []; const n = 12, len = 1; for (let i = 0; i < n; i++) { const t = (i + 1) / n; for (const s of [-1, 1]) { const g = strip(.36 * Math.sin(Math.PI * Math.min(1, t * .84 + .1)), .085, -.1, 2, .25); g.rotateY(s * 1.2); g.translate(0, .75 * t - .85 * t * t, t * len); L.push(g); } } return mergeGeometries(L); }
function bloomShape() { const L = []; for (let i = 0; i < 6; i++) { const g = strip(.17, .13, .5, 3, .3); g.rotateX(-.35); g.rotateY(i / 6 * TAU); L.push(g); } return mergeGeometries(L); }
function rockShape(k) { const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = new V().fromBufferAttribute(p, i), n = noise(v.x * 1.3 + k * 7 + 9, v.y * 1.3 + v.z * 1.7 + 9), q = Math.round((v.x + v.z * .5) * 2.2) / 2.2; v.multiplyScalar(.62 + n * .55 + (noise(q * 3 + k, v.y * 2 + 5) - .5) * .25); p.setXYZ(i, v.x, v.y * .72, v.z); } g.deleteAttribute('uv'); g.computeVertexNormals(); return g; }

/* Every plant in a scene lands in a handful of instanced meshes: thousands of leaves, a few draw calls. */
export class Garden {
  constructor(U, detail) {
    this.U = U; this.k = detail; this.bins = {}; this.root = new THREE.Group();
    const back = 'vec3 vv=normalize(vViewPosition); vec3 sl=(viewMatrix*vec4(uSun,0.)).xyz; float thru=pow(max(dot(-vv,sl),0.),4.)*.9+.14; reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.15,1.05,.45)*uSunCol*thru*LEAFSH*.16;'.replace('LEAFSH', '1.');
    const leafMat = (wind, extra = '') => dress(new THREE.MeshStandardMaterial({ color: '#fff', roughness: .52, side: 2 }), U, { wind, light: back, color: 'diffuseColor.rgb*=.86+.22*vnoise(vO.xz*9.);' + extra });
    this.kinds = {
      grass: [clump, () => leafMat('max(position.y,0.)*.34', 'diffuseColor.rgb*=.5+.75*smoothstep(0.,.6,vO.y);'), 0], leaf: [() => strip(.34, .2, .22, 3), () => leafMat('.09'), 1],
      big: [() => strip(1, .62, .55, 9, .2), () => leafMat('position.z*position.z*.09', 'float vn=abs(vO.x); diffuseColor.rgb*=1.+.35*(1.-smoothstep(.0,.025,vn))-.12*smoothstep(.75,1.,abs(sin((vO.z-vn*.8)*26.)));'), 1],
      frond: [frond, () => leafMat('position.z*position.z*.045'), 1], fern: [fernLeaf, () => leafMat('position.z*.09'), 1],
      bloom: [bloomShape, () => leafMat('.06', 'diffuseColor.rgb=mix(vec3(1.,.72,.18),diffuseColor.rgb,smoothstep(.015,.06,length(vO.xz)));'), 0],
      rock: [() => rockShape(1), () => dress(new THREE.MeshStandardMaterial({ color: '#fff', roughness: .9 }), U, { color: '{ float a=tri(vO,2.2),b=tri(vO,9.); diffuseColor.rgb*=.62+.4*a+.2*b; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.27,.4,.15),smoothstep(.45,.7,a)*smoothstep(.1,.6,vO.y)*.7); bumpH=a*.05+b*.03; }' }), 1],
      rock2: [() => rockShape(4), null, 1],
      stem: [() => { const g = new THREE.CylinderGeometry(.4, .5, 1, 9, 1, true); g.translate(0, .5, 0); g.deleteAttribute('uv'); return g; }, () => dress(new THREE.MeshStandardMaterial({ color: '#fff', roughness: .85 }), U, { color: 'float bk=vnoise(vW.xy*vec2(9.,3.)+vW.z*9.); diffuseColor.rgb*=.7+.5*bk; bumpH=bk*.02;' }), 1],
    };
    this.kinds.rock2[1] = this.kinds.rock[1];
  }
  put(kind, pos, quat, scale, color) { (this.bins[kind] ||= []).push([new M4().compose(pos, quat, scale instanceof V ? scale : new V(scale, scale, scale)), color]); }
  q(x, y, z) { return new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ')); }
  tint(hex, R, amt = .1) { const c = new THREE.Color(hex), h = {}; c.getHSL(h); return c.setHSL(h.h + (R() - .5) * amt * .35, Math.min(1, h.s * (1 + (R() - .5) * amt)), h.l * (1 + (R() - .5) * amt * 3)); }
  limb(a, b, r, color) { const d = b.clone().sub(a), L = d.length(); this.put('stem', a, new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), d.normalize()), new V(r * 2, L * 1.03, r * 2), color); }
  canopy(c, r, n, color, R) { const up = new V(0, 0, 1); for (let i = 0; i < n; i++) { const u = R() * 2 - 1, a = R() * TAU, s = Math.sqrt(1 - u * u), dir = new V(s * Math.cos(a), u, s * Math.sin(a)), k = r * (.72 + .3 * R()); const pos = c.clone().add(new V(dir.x * k, dir.y * k * .74, dir.z * k)); const f = dir.clone().add(new V(R() - .5, R() * .5 - .1, R() - .5).multiplyScalar(1.3)).normalize(); const col = this.tint(color, R, .16); col.multiplyScalar(.62 + .5 * (u * .5 + .5) + .1 * R()); this.put('leaf', pos, new THREE.Quaternion().setFromUnitVectors(up, f), (.75 + R() * .6) * Math.max(.6, Math.min(1.4, r * .75)), col); } }
  add(p, x, y, z, s = 1, color, R = Math.random, spin = 0) {
    const at = (dx, dy, dz) => new V(x + dx * s, y + dy * s, z + dz * s), k = this.k;
    switch (p) {
      case 'tree': { const bark = new THREE.Color('#7b6250'), lean = (R() - .5) * .5, top = at(lean, 2.5, lean * .4), mid = at(lean * .2, 1.2, 0); this.limb(at(0, -.2, 0), mid, .17 * s, bark); this.limb(mid, top, .125 * s, bark);
        const n = 5; for (let i = 0; i < n; i++) { const a = i / n * TAU + R(), e = at(lean + Math.cos(a) * (.85 + R() * .4), 3 + R() * .7, Math.sin(a) * (.85 + R() * .4)); this.limb(top, e, .06 * s, bark); this.canopy(e, (.85 + R() * .3) * s, Math.round(270 * k), color || '#6fb04e', R); }
        this.canopy(at(lean, 3.95, 0), 1.1 * s, Math.round(380 * k), color || '#6fb04e', R); break; }
      case 'palm': { const bark = new THREE.Color('#a48a68'), a = spin || R() * TAU, bend = .5 + R() * .9; let q = at(0, -.2, 0); for (let i = 1; i <= 7; i++) { const t = i / 7, e = at(Math.cos(a) * bend * t * t, 4.3 * t, Math.sin(a) * bend * t * t); this.limb(q, e, (.17 - .06 * t) * s, bark); q = e; }
        for (let i = 0; i < 15; i++) this.put('frond', q, this.q(-.5 + (i % 3) * .42 + R() * .2, i / 15 * TAU + R() * .3, (R() - .5) * .4), (.8 + R() * .25) * s, this.tint(color || '#5fa348', R)); break; }
      case 'bush': for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + R(); this.canopy(at(Math.cos(a) * .38, .38 + R() * .22, Math.sin(a) * .38), (.42 + R() * .16) * s, Math.round(110 * k), color || '#68ab50', R); } break;
      case 'plant': { const n = 11; for (let i = 0; i < n; i++) { const t = i / n, a = i * 2.4 + R() * .3, up = .25 + t * .85, L = .75 + R() * .5, b = at(0, 0, 0), e = at(Math.cos(a) * .28 * (1.3 - t), up * .75, Math.sin(a) * .28 * (1.3 - t)); this.limb(b, e, .018 * s, new THREE.Color('#5c9447')); this.put('big', e, this.q(-.75 * t - .12, Math.PI / 2 - a, (R() - .5) * .4), L * s * .95, this.tint(color || '#3f9152', R, .14)); } break; }
      case 'fern': for (let i = 0; i < 14; i++) this.put('fern', at(0, .02, 0), this.q(-.25 - R() * .75, i * 2.4 + R() * .4, (R() - .5) * .3), (.85 + R() * .5) * s, this.tint(color || '#57a648', R)); break;
      case 'flower': for (let i = 0; i < 6; i++) { const dx = (R() - .5) * .8, dz = (R() - .5) * .8, hh = .35 + R() * .4, b = at(dx, 0, dz), e = at(dx * 1.15, hh, dz * 1.15); this.limb(b, e, .012 * s, new THREE.Color('#5d9a48')); this.put('bloom', e, this.q((R() - .5) * .7, R() * 6, (R() - .5) * .7), (.9 + R() * .5) * s, this.tint(color || '#ff8f7a', R)); this.put('leaf', at(dx, .06, dz), this.q(-.6, R() * 6, 0), .6 * s, this.tint('#5d9f48', R)); } break;
      case 'grass': for (let i = 0; i < 34 * k; i++) { const a = R() * TAU, d = Math.sqrt(R()) * 1.1; this.put('grass', at(Math.cos(a) * d, 0, Math.sin(a) * d), this.q(0, R() * 6, 0), (.6 + R() * .6) * s, this.tint(color || '#7dba4d', R)); } break;
      case 'rock': this.put(R() > .5 ? 'rock' : 'rock2', at(0, .22, 0), this.q((R() - .5) * .4, R() * 6, (R() - .5) * .4), new V(s * (.75 + R() * .3), s * (.6 + R() * .3), s * .8), this.tint(color || '#a8aaa0', R, .06)); break;
    }
  }
  /* wild plants, kept off whatever has been built */
  scatter({ stage, h, R, plants, water, feet, seed }) {
    const G = rng(seed), k = this.k, free = (x, z, m = .25) => !feet.some(b => b.min.y < 1.2 && x > b.min.x - m && x < b.max.x + m && z > b.min.z - m && z < b.max.z + m);
    const flat = (x, z) => Math.abs(h(x + .4, z) - h(x - .4, z)) + Math.abs(h(x, z + .4) - h(x, z - .4)) < .62;
    const col = { snow: '#6f9a78', canyon: '#a8a552' }[stage], dry = stage === 'canyon' || stage === 'snow';
    const tryPut = (n, r0, r1, f, m, low = .55) => { for (let i = 0; i < n; i++) { const a = G() * TAU, r = Math.sqrt(mix(r0 * r0, r1 * r1, G())), x = Math.cos(a) * r, z = Math.sin(a) * r, y = h(x, z); if (y > water + low && y < 14 && flat(x, z) && free(x, z, m)) f(x, y, z, r); } };
    const green = '#7fb950';
    if (stage !== 'snow') { const dens = dry ? .12 : 1; tryPut(Math.round(5200 * k * plants * dens), 0, Math.min(R + 9, 30), (x, y, z) => { if (warp(x * .16, z * .16) > .33) this.put('grass', new V(x, y, z), this.q(0, G() * 6, 0), .55 + G() * .6, this.tint(col || green, G)); }, .06, .75);
      tryPut(Math.round(4200 * k * plants * dens), 14, 62, (x, y, z) => this.put('grass', new V(x, y, z), this.q(0, G() * 6, 0), 0.8 + G() * .5, this.tint(col || green, G)), .2, .8); }
    if (!dry) tryPut(Math.round(70 * plants), R * .35, R + 8, (x, y, z) => this.add('flower', x, y, z, .75, ['#ff9a86', '#fff3d6', '#ffd36b', '#f7b7d2'][G() * 4 | 0], G), .3, .8);
    const edge = stage === 'island' ? [R * .72, R + 4] : [R + 1.5, R + 16];
    tryPut(Math.round((dry ? 6 : 15) * plants), ...edge, (x, y, z) => this.add(stage === 'island' && y < .9 ? 'palm' : 'tree', x, y, z, .75 + G() * .55, stage === 'snow' ? '#5c8f6d' : stage === 'canyon' ? '#9aa24d' : ['#6fb04e', '#5fa552', '#86ba4f'][G() * 3 | 0], G), 1.3, .5);
    tryPut(Math.round(46 * plants), edge[0], edge[1] + 8, (x, y, z) => this.add(dry ? 'rock' : ['bush', 'fern', 'plant', 'bush'][G() * 4 | 0], x, y, z, .7 + G() * .7, dry ? (stage === 'canyon' ? '#c9825c' : '#9aa5b0') : null, G), .8, .6);
    const save = this.k; this.k *= .45; // distant woods, with fewer leaves each
    tryPut(Math.round(60 * plants * (dry ? .3 : 1)), 17, 66, (x, y, z) => this.add(y < water + 1.4 && !dry ? 'palm' : 'tree', x, y, z, 1 + G() * .8, stage === 'snow' ? '#5c8f6d' : stage === 'canyon' ? '#8f9a4a' : ['#64a34c', '#4f9450', '#78ad4c'][G() * 3 | 0], G), 1, .7); this.k = save;
    tryPut(38, R * .9, 50, (x, y, z) => this.add('rock', x, y - .1, z, .5 + G() * 1.3, stage === 'canyon' ? '#c07a55' : stage === 'snow' ? '#a3adb8' : null, G), .8, -1.6);
  }
  finish() {
    for (const [k, list] of Object.entries(this.bins)) { const [geo, mat, shadow] = this.kinds[k]; const m = new THREE.InstancedMesh(geo(), leaves.get(k) || (leaves.set(k, mat()), leaves.get(k)), list.length); list.forEach(([mx, c], i) => { m.setMatrixAt(i, mx); m.setColorAt(i, c || new THREE.Color('#fff')); }); m.castShadow = !!shadow; m.receiveShadow = true; m.frustumCulled = false; if (k === 'grass' || k === 'bloom') m.layers.set(1); this.root.add(m); }
    this.bins = {}; return this.root;
  }
}
