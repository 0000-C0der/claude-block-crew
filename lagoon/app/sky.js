/* The sky over a living world: day and night, sun and moon, wind, clouds, rain, thunder, fog. All of it is worked out from the clock alone,
   so two phones that look at the same world see the same cloud and the same lightning. skyAt() is plain sums; the class Sky paints it. */
import * as THREE from './lib/three.module.min.js';
export const DAY = 1440, TURN = 1020; // seconds in a whole day and in one round of weather: they never line up twice in a row
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k, ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const dice = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
//        when  clouds rain wind fog storm wet
const ROUND = [[0, .22, 0, .7, 0, 0, .12], [.24, .3, 0, .8, 0, 0, 0], [.33, .62, 0, 1.9, 0, 0, 0], [.39, .8, .12, 1.7, .04, 0, .15], [.45, .9, .6, 1.3, .1, 0, .75], [.53, .97, .85, 2, .12, .5, 1], [.58, 1, 1, 3, .1, 1, 1], [.66, 1, 1, 2.8, .1, .9, 1], [.71, .9, .5, 1.3, .18, .1, 1], [.77, .72, .1, .6, .55, 0, .95], [.82, .6, 0, .3, 1, 0, .8], [.89, .5, 0, .3, .85, 0, .55], [.95, .3, 0, .5, .15, 0, .3], [1, .22, 0, .7, 0, 0, .12]];
export function skyAt(ms = Date.now()) {
  const s = ms / 1000, p = s / DAY % 1, hour = p < .67 ? 5.4 + p / .67 * 14.4 : (19.8 + (p - .67) / .33 * 9.6) % 24, turn = Math.floor(s / TURN); let q = s / TURN % 1; q = clamp(q + Math.sin(q * 6.2832) * (dice(turn) - .5) * .07); let i = 0; while (i < ROUND.length - 2 && ROUND[i + 1][0] <= q) i++;
  const a = ROUND[i], b = ROUND[i + 1], k = ss(a[0], b[0], q), v = j => mix(a[j], b[j], k), power = .75 + dice(turn + 9) * .25;
  const o = { hour, cloud: v(1), rain: v(2) * power, wind: v(3), fog: v(4), storm: v(5), wet: v(6), turn };
  if (hour > 5 && hour < 7.5) o.fog = Math.max(o.fog, .5 * ss(5, 5.8, hour) * ss(7.5, 6.4, hour)); // mornings start in mist
  o.el = hour >= 6 && hour <= 19.3 ? Math.sin((hour - 6) / 13.3 * Math.PI) * 62 : -Math.sin(((hour + 24 - 19.3) % 24) / 10.7 * Math.PI) * 34; o.night = ss(-2, -11, o.el);
  o.part = o.hour < 4.6 || o.hour >= 20.6 ? 'night' : o.hour < 7.2 ? 'dawn' : o.hour < 11 ? 'morning' : o.hour < 13.6 ? 'noon' : o.hour < 17.4 ? 'afternoon' : 'evening';
  o.sky = o.storm > .35 ? 'storm' : o.rain > .2 ? 'rain' : o.fog > .42 ? 'fog' : o.wind > 1.45 ? 'wind' : o.cloud > .62 ? 'clouds' : 'sun'; return o;
}
export const words = o => `${{ storm: 'thunderstorm', rain: 'rain', fog: 'fog', wind: 'strong wind', clouds: 'cloudy', sun: o.night > .5 ? 'clear sky, stars' : o.el < 3 ? 'clear sky' : 'sunny' }[o.sky]}, ${o.part}`;
/* lightning: looked up, not rolled, so it strikes for everybody at once */
export function boltAt(ms) { const s = ms / 1000, n = Math.floor(s / 5), o = skyAt(n * 5000); if (dice(n + .37) > o.storm * .8) return null; const t = s - n * 5 - dice(n + .71) * 2.5; return t < 0 ? null : { n, t, far: dice(n + .13), az: dice(n + .59) * 6.2832 }; }
//  sun height, sun colour, strength, top of the sky, horizon, room light, exposure, scatter in water, caustics
const KEYS = [[-14, '#a9c6ff', 1.9, '#071330', '#27507a', 2.1, 1.6, '#06333f', .8], [-5, '#a9c6ff', .7, '#16264f', '#6f6a8c', 1.25, 1.25, '#0d4351', .5], [1, '#ff9a5c', 0, '#34508f', '#ef9f80', 1, 1.06, '#185a68', .3], [5, '#ffa263', 2.6, '#3a5896', '#f5ae86', .96, 1, '#1a6070', .45], [11, '#ffb679', 4.3, '#3c64a6', '#f0bd98', .92, .94, '#1a6a78', .6], [36, '#ffe0ba', 5.3, '#2a68b4', '#b9d3e0', .72, .8, '#0a8c9e', 1], [62, '#fff6e6', 4.8, '#1263c4', '#a3d6f0', .8, .76, '#0797ae', 1.2]].map(k => k.map((v, i) => typeof v === 'string' ? new THREE.Color(v) : v));
const C = h => new THREE.Color(h), GREY = C('#8f9ba3'), LEAF = C('#a9bd9c'), D = Math.PI / 180;
export class Sky {
  constructor(world, stage) {
    this.w = world; this.stage = stage; this.calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion:reduce)').matches; this.now = skyAt(); this.env = []; this.c = { sun: C('#fff'), zen: C('#fff'), hor: C('#fff'), sca: C('#fff') }; this.tick = 0; this.step = 0; this.bake();
  }
  at() { return Date.now() + (this.shift || 0); } // shift: only for looking ahead while testing
  light(o, clear) { // fill the shared numbers for one moment
    const U = this.w.U, c = this.c, jungle = this.stage === 'jungle'; let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1][0] <= o.el) i++; const a = KEYS[i], b = KEYS[i + 1], k = clamp((o.el - a[0]) / (b[0] - a[0])), v = j => mix(a[j], b[j], k);
    c.sun.lerpColors(a[1], b[1], k); c.zen.lerpColors(a[3], b[3], k); c.hor.lerpColors(a[4], b[4], k); c.sca.lerpColors(a[7], b[7], k); const g = clear ? 0 : clamp(Math.max(ss(.45, .95, o.cloud) * .8, o.rain, o.fog * .92)), lum = mix(1, .05, o.night) * mix(.42, 1, ss(-6, 22, o.el)); let pow = o.el > 1 ? v(2) : o.el < -5 ? 1.9 * ss(-5, -12, o.el) : 0; pow *= mix(1, o.storm > .3 ? .12 : mix(.14, .3, o.night), g) * (1 - .25 * ss(.3, .6, o.cloud) * (1 - g));
    if (jungle) c.hor.lerp(LEAF.clone().multiplyScalar(mix(.16, 1, ss(-8, 25, o.el))), .5); const grey = GREY.clone().multiplyScalar(lum * (1 - .42 * o.storm)); c.zen.lerp(grey.clone().multiplyScalar(.72), g * .88); c.hor.lerp(grey, g * .85); c.sun.lerp(C('#dfe6ea'), g * .6);
    // one light does both jobs: it changes over from sun to moon while it is out
    const moon = o.el < -1.5, h = moon ? (o.hour + 24 - 19.3) % 24 / 10.7 : (o.hour - 6) / 13.3, el = moon ? 14 + 34 * Math.sin(clamp(h) * Math.PI) : Math.max(1.5, o.el), az = moon ? mix(-150, -40, h) : mix(-62, 138, clamp(h)); U.uSun.value.set(Math.sin(az * D) * Math.cos(el * D), Math.sin(el * D), Math.cos(az * D) * Math.cos(el * D));
    U.uSunCol.value.copy(c.sun).multiplyScalar(pow * .3); U.uZenith.value.copy(c.zen); U.uHorizon.value.copy(c.hor); U.uScatter.value.copy(c.sca).multiplyScalar(mix(1, .6, g)); U.uNight.value = o.night * (1 - g * .9); U.uCloud.value = mix(.38, .96, clear ? .3 : o.cloud);
    const dry = { jungle: '#3a4a2a', meadow: '#6f8a45', canyon: '#b56a44', snow: '#dfe8f0' }[this.stage], up = Math.max(.12, U.uSun.value.y) * (moon ? .25 : 1); if (dry) U.uFloor.value.copy(C(dry)).multiply(U.uSunCol.value).multiplyScalar(up * .9).add(C(dry).multiply(U.uHorizon.value).multiplyScalar(.3)); else U.uFloor.value.copy(U.uScatter.value).multiplyScalar(.6).add(U.uHorizon.value.clone().multiplyScalar(.2));
    return { pow, env: v(5) * (jungle ? 2 : 1), exp: v(6) * (jungle ? 1.22 : 1) * mix(1, 1.12, g), g, caust: v(8) * (1 - g * .8), lum };
  }
  /* the light that comes from everywhere: five skies worked out once, then mixed while the day passes */
  bake() {
    const w = this.w, pm = w.pm, tmp = new THREE.Scene(), dome = w.sky.clone(); dome.material.uniforms.uDisc.value = 0; tmp.add(dome); const base = { cloud: .3, rain: 0, fog: 0, storm: 0 }; this.list = [[-14, 1], [0, 0], [11, 0], [50, 0], [50, 0, 1]].map(([el, night, grey]) => { this.light({ ...base, el, night, hour: el < 0 ? 0 : el === 0 ? 19 : el < 20 ? 17.5 : 12, ...(grey ? { cloud: 1, rain: 1 } : {}) }, !grey); return pm.fromScene(tmp, .02, .1, 1000); }); dome.material.uniforms.uDisc.value = 1;
    w.envRT?.dispose(); const out = w.envRT = pm.fromScene(tmp, .02, .1, 1000); w.scene.environment = out.texture; w.scene.environmentIntensity = 1; const u = { s: { value: this.list.map(r => r.texture) }, k: { value: [0, 0, 0, 1, 0] }, lod: { value: 0 } };
    this.mixer = new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, blending: THREE.NoBlending, depthTest: false, depthWrite: false, vertexShader: pm._ggxMaterial.vertexShader, fragmentShader: 'varying vec3 vWorldDirection; uniform samplerCube s[5]; uniform float k[5],lod; void main(){ vec3 d=normalize(vWorldDirection); gl_FragColor=vec4(textureLod(s[0],d,lod).rgb*k[0]+textureLod(s[1],d,lod).rgb*k[1]+textureLod(s[2],d,lod).rgb*k[2]+textureLod(s[3],d,lod).rgb*k[3]+textureLod(s[4],d,lod).rgb*k[4],1.); }' });
    this.levels = out.texture.mipmaps.length; this.frame(0); for (let i = 0; i < this.levels; i++) this.blend(i);
  }
  blend(i) { const w = this.w, r = w.r, was = r.getRenderTarget(), auto = r.autoClear; this.mixer.uniforms.lod.value = i; r.autoClear = false; w.pm._cubeMapGenerator.render(w.envRT, i, this.mixer); r.autoClear = auto; r.setRenderTarget(was); }
  weights(o, L) { const el = o.el, k = [0, 0, 0, 0, 0], at = [-14, 0, 11, 50]; let i = 0; while (i < 2 && at[i + 1] <= el) i++; const t = clamp((el - at[i]) / (at[i + 1] - at[i])); k[i] = 1 - t; k[i + 1] = t; for (let j = 0; j < 4; j++) k[j] *= (1 - L.g) * L.env; k[4] = L.g * L.env * L.lum * (1 - .42 * o.storm) * mix(1, 4.4, o.night); return k; }
  frame(dt) {
    const w = this.w, U = w.U, ms = this.at(), o = this.now = skyAt(ms), L = this.light(o), t = ms / 1000, snow = this.stage === 'snow'; w.L = { ...L, el: o.el, night: o.night, fog: 0 };
    const gust = .78 + .3 * Math.sin(t * .37) + .2 * Math.sin(t * .83 + 1.7) * Math.sin(t * .21); U.uWind.value = Math.max(.25, o.wind * gust); U.uWet.value = snow ? 0 : o.wet; U.uRain.value = snow ? 0 : o.rain; U.uLean.value.set(.9, .5).multiplyScalar(Math.max(0, U.uWind.value - .6) * .2);
    if (w.mood2) { const B = w.mood2; U.uFog.value = .0026 * (this.stage === 'jungle' ? 1.5 : 1) * (1 + o.fog * 4.5 + o.rain * 1.6 + o.night * .8) * (1 + B.base * .8) * Math.min(1, 34 / w.R); B.fog = clamp(B.base + o.fog * .85 + o.rain * .12, 0, 1.3); U.uCaust.value = U.uWater.value > -900 ? L.caust : 0; U.uWave.value = .12 + (w.sceneInfo?.waves ?? .3) * 1.25 * mix(.7, 1.5, clamp(o.wind / 3)); }
    let flash = 0; const b = boltAt(ms); if (b) { if (this.seen !== b.n) { this.seen = b.n; if (b.t < .5) this.strike(b); } const near = 1.15 - b.far * .6; flash = near * (Math.exp(-b.t * 9) + .55 * Math.exp(-Math.abs(b.t - .22) * 16)) * (this.calm ? .15 : 1); } if (this.bolt) { this.bolt.visible = true; this.bolt.material.color.setScalar(flash > .03 ? 14 * flash : 0); this.bolt.scale.setScalar(flash > .03 && !this.calm ? 1 : 1e-4); }
    if (flash > .004) { const f = flash * mix(.5, 1, o.night) * .75, q = C('#b9cdf2'); U.uHorizon.value.add(q.clone().multiplyScalar(f * .55)); U.uZenith.value.add(q.multiplyScalar(f * .35)); }
    w.scene.environmentIntensity = 1 + flash * mix(1.2, 2.4, o.night); w.sun.color.copy(this.c.sun); w.sun.intensity = L.pow; if (w.sun.position.lengthSq()) w.sun.position.copy(U.uSun.value).multiplyScalar(80); this.mixer.uniforms.k.value = this.weights(o, L); if (this.tick++ % (w.phone ? 5 : 3) === 0 && dt) this.blend(this.step = (this.step + 1) % this.levels);
    for (const m of this.flocks || []) { const q = m.userData, k = q.when(o); m.count = Math.round(q.full * clamp(k)); m.visible = m.count > 0 || !!q.keep; }
  }
  /* birds by day, glow-worms by night, drops when it rains */
  flock(m, kind) { const q = m.userData; q.full = m.count; q.when = { rain: o => o.rain * (this.stage === 'snow' ? 0 : 1), snow: o => this.stage === 'snow' ? Math.max(.25, o.rain) : 1, birds: o => (1 - o.night) * (1 - o.rain * 1.4), butterflies: o => (1 - o.night * 2) * (1 - o.rain * 2.5) * (1 - o.storm), bees: o => (1 - o.night * 2) * (1 - o.rain * 2), fireflies: o => ss(.15, .7, o.night) * (1 - o.rain * .9), bats: o => o.night, leaves: o => .25 + o.wind * .3, dust: o => (1 - o.rain) * (1 - o.night) }[kind] || (() => 1); (this.flocks ||= []).push(m); }
  /* a bolt is a crooked ribbon far away, turned towards the eye */
  make() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(120 * 18), 3)); const m = this.bolt = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#000', side: 2, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); m.frustumCulled = false; m.layers.set(1); m.scale.setScalar(1e-4); return m; }
  strike(b) {
    this.onBolt?.(b); if (!this.bolt) return; const c = this.w.cam.position, d = 90 + b.far * 130, view = this.w.cam.getWorldDirection(new THREE.Vector3()), az = b.far < .55 ? Math.atan2(view.x, view.z) + (b.az / 6.2832 - .5) * .9 : b.az, x = c.x + Math.sin(az) * d, z = c.z + Math.cos(az) * d, rx = Math.cos(az), rz = -Math.sin(az), P = this.bolt.geometry.attributes.position, A = P.array.fill(0); let n = 0, r = b.n; const R = () => dice(r += 1.37);
    const line = (px, py, w, end, lean) => { let side = 0; while (py > end && n < 120) { const ny = py - 3 - R() * 6, nx = px + (R() - .5) * 9 + lean * 4, a = [px - w, py, px + w, py, nx + w * .9, ny, px - w, py, nx + w * .9, ny, nx - w * .9, ny]; for (let i = 0; i < 6; i++) A.set([x + rx * a[i * 2], a[i * 2 + 1], z + rz * a[i * 2]], n * 18 + i * 3); n++; if (w > .3 && side++ > 1 && R() > .72) line(nx, ny, w * .4, ny - 18 - R() * 22, R() > .5 ? 1.1 : -1.1); px = nx; py = ny; } };
    line(0, 105, .34 + .25 * (1 - b.far), -5, 0); P.needsUpdate = true;
  }
  stop() { this.w.scene.environmentIntensity = 1; for (const r of this.list) r.dispose(); this.mixer.dispose(); this.list = []; this.flocks = null; }
}
