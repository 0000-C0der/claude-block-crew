/* The 3D world: light, water, camera, the two robots and the picture finishing. */
import * as THREE from './lib/three.module.min.js';
import { COMMON, GERSTNER, tier, defs } from './glsl.js';
import { makeMats, buildParts, move, clean, cleanScene, dress, places, flatten, roomFor, geometry } from './kit.js';
import { heightOf, ground, Garden, rng, forget, DRY } from './nature.js';
import { HOME, robotParts, avatarParts } from './home.js';
import { Game } from './game.js';
import { Life } from './life.js';
import { swarm } from './swarm.js';
import { Sky } from './sky.js';
import { Woods } from './trees.js';
import { lawn, lawnUniforms } from './grass.js';
import { surfaces } from './tex.js';
import { Herd } from './fauna.js';
import { reopen, special, LOOKS, PERSON, spots } from './gamekit.js';
const V = THREE.Vector3, C = h => new THREE.Color(h), D = Math.PI / 180;

const LIGHT = { // sun direction (azimuth, height), colours, strength
  morning: { az: 36, el: 37, sun: '#ffdfb8', pow: 5.4, zen: '#2a68b4', hor: '#b9d3e0', env: .7, fog: .0026, cloud: .57, exp: .8, abs: [.52, .105, .075], sca: '#0a8c9e', caust: 1, night: 0 },
  noon:    { az: 20, el: 62, sun: '#fff6e6', pow: 4.6, zen: '#1263c4', hor: '#a3d6f0', env: .8, fog: .0024, cloud: .52, exp: .76, abs: [.5, .09, .07], sca: '#0797ae', caust: 1.2, night: 0 },
  sunset:  { az: -152, el: 10, sun: '#ffb071', pow: 4.2, zen: '#3c5c9d', hor: '#f3b891', env: .95, fog: .005, cloud: .6, exp: .95, abs: [.45, .13, .1], sca: '#1c6470', caust: .55, night: .06 },
  night:   { az: -140, el: 30, sun: '#a9c6ff', pow: 1.5, zen: '#071330', hor: '#27507a', env: 1.7, fog: .005, cloud: .5, exp: 1.45, abs: [.5, .13, .09], sca: '#06333f', caust: .8, night: 1 },
};
const taps = THREE.ShaderChunk.shadowmap_pars_fragment, softSun = n => THREE.ShaderChunk.shadowmap_pars_fragment = taps.replace(/shadow = \(\s*texture\( shadowMap, vec3\( shadowCoord\.xy \+ vogelDiskSample\( 0, 5[\s\S]*?\) \* 0\.2;/, `shadow = 0.0; for(int i=0;i<${n};i++) shadow+=texture(shadowMap,vec3(shadowCoord.xy+vogelDiskSample(i,${n},phi)*radius,shadowCoord.z)); shadow/=${n}.0;`); // the sun's soft shadow edge, with more samples than the library takes
/* how much of everything: the levels in the settings */
export const LEVELS = {
  ultra:  { sharp: 1.35, aa: 4, shadow: 3, mirror: 2, ao: 1, glow: 1, rays: 1, fog: 1, fps: 0 },
  high:   { sharp: 1, aa: 4, shadow: 2, mirror: 1, ao: 1, glow: 1, rays: 1, fog: 1, fps: 0 },
  medium: { sharp: .8, aa: 2, shadow: 1, mirror: 1, ao: 1, glow: 1, rays: 1, fog: 1, fps: 0 },
  low:    { sharp: .55, aa: 2, shadow: 1, mirror: 0, ao: 0, glow: 1, rays: 0, fog: 0, fps: 30 },
};
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), flatCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false;
const pass = (frag, uniforms) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms, vertexShader: 'varying vec2 uv0; void main(){ uv0=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 uv0;\n' + frag });

export class World {
  constructor(canvas, { phone = false, still = false, lite = false } = {}) { // lite: for phones that choked on the phone version
    tier.phone = phone ||= lite; softSun(lite ? 4 : phone ? 6 : 12); forget(); this.lite = lite; this.saver = 0; this.held = false; this.ready = new WeakSet();
    this.canvas = canvas; this.phone = phone; this.still = still; this.detail = lite ? .3 : phone ? .5 : 1; this.t = 8; this.scale = 1;
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    r.shadowMap.enabled = true; r.shadowMap.autoUpdate = false; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NoToneMapping; r.info.autoReset = true;
    this.U = { uTime: { value: 0 }, uFog: { value: .004 }, uWater: { value: -.9 }, uCaust: { value: 1 }, uNight: { value: 0 }, uCloud: { value: .5 }, uWave: { value: .35 }, uWind: { value: 1 }, uWet: { value: 0 }, uRain: { value: 0 }, uLean: { value: new THREE.Vector2() }, uRoof: { value: new THREE.Vector4() }, uSee: { value: new THREE.Vector4() }, ...lawnUniforms(), uSun: { value: new V(0, 1, 0) }, uSunCol: { value: C('#fff') }, uZenith: { value: C('#38f') }, uHorizon: { value: C('#cef') }, uAbsorb: { value: new V() }, uScatter: { value: C('#088') }, uFloor: { value: C('#088') }, uMir2: { value: null }, uMir2M: { value: new THREE.Matrix4() }, uMirY: { value: 0 }, uMirOn: { value: 0 } }; const sf = surfaces(); this.U.uTex = { value: sf.tex }; this.U.uLeaf = { value: sf.leaf }; this.U.uPlant = { value: sf.plants }; this.U.uBias = { value: 0 }; this.surf = sf.ready.then(v => { this.dirty = 1; return v; });
    this.mats = makeMats(this.U); this.mats.quick = this.detail < .6; geometry.fine = this.mats.quick ? .8 : 1; this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(38, 1, .35, 900); this.cam.layers.enable(1);
    this.sun = new THREE.DirectionalLight('#fff', 4); this.sun.castShadow = true; const s = this.sun.shadow; this.q = { sharp: 1, aa: phone ? 2 : 4, shadow: 2, mirror: 1, ao: 1, glow: 1, rays: 1, fog: 1, fps: 0 }; s.mapSize.setScalar(lite ? 1024 : phone ? 1536 : 3072); s.radius = 3.5; s.bias = -.0004; s.normalBias = .035; this.scene.add(this.sun, this.sun.target);
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 20), new THREE.ShaderMaterial({ defines: defs(), side: THREE.BackSide, depthWrite: false, uniforms: { ...this.U, uDisc: { value: 1 } }, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: COMMON + 'varying vec3 d; uniform float uDisc; void main(){ vec3 n=normalize(d); vec3 c=skyColor(n); float s=dot(n,uSun); c+=uSunCol*uDisc*(smoothstep(.9994,.9997,s)*mix(9.,3.,uNight)+pow(max(s,0.),900.)*1.2); if(n.y<0.) c=mix(c,uFloor,smoothstep(0.,-.12,n.y)); gl_FragColor=vec4(c,1.); }' }));
    this.sky.renderOrder = -1; this.scene.add(this.sky);
    this.lamp = new THREE.PointLight('#ffd9a0', 0, 16, 1.8); this.lamp.position.set(0, 4.6, 0); this.scene.add(this.lamp); // always there, so home and sketches share the same shaders
    this.pm = new THREE.PMREMGenerator(r); this.stage = new THREE.Group(); this.scene.add(this.stage);
    this.view = { yaw: .5, pitch: .2, dist: 15, at: new V(0, 1.6, 0) }; this.goal = { yaw: .5, pitch: .2, dist: 15, at: new V(0, 1.6, 0) }; this.inset = { r: 0, b: 0 }; this.insetNow = { r: 0, b: 0 };
    this.moving = []; this.herds = []; this.bots = {}; this.pops = []; this.lastTouch = 0; this.setupPost(); this.input();
    canvas.addEventListener('webglcontextlost', () => { this.lost = true; this.onLost?.(); });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.ready = new WeakSet(); this.pm = new THREE.PMREMGenerator(r); this.envRT = null; this.onBack?.(); });
  }
  quality(q, hold) { // hold: the player chose this, so leave it alone
    const was = this.q, ph = this.phone; this.q = { ...q }; this.fixed = !!hold; this.saver = 0; this.scale = this.top = Math.min(1, q.sharp); this.dirty = 1;
    const s = this.sun.shadow, n = ph ? [1024, 1024, 1536, 2048][q.shadow] : [1024, 1536, 3072, 4096][q.shadow], m = Math.min(n, this.r.capabilities.maxTextureSize); if (s.mapSize.x !== m) { s.mapSize.setScalar(m); s.map?.depthTexture?.dispose(); s.map?.dispose(); s.map = null; } s.intensity = q.shadow ? 1 : 0; this.n = 0;
    this.taa = !this.lite && q.taa !== 0; const aa = Math.min(this.taa ? this.phone ? 0 : Math.min(2, q.aa) : q.aa, this.r.capabilities.maxSamples || 4); if (this.main.samples !== aa) { this.main.dispose(); this.main.samples = aa; } this.dpr = 0; if (was.ao !== q.ao) this.aoOff = null;
  }
  /* ---------- getting ready without freezing the page ---------- */
  async open(time, step) { // the home scene, a slice at a time
    const rest = () => new Promise(r => setTimeout(r, 0)); await rest(); for (const _ of this.homeSteps(time)) await rest();
    await this.warm(p => step?.(p * .6)); await this.prime(p => step?.(.6 + p * .4)); this.resize(); await this.done(); this.render(0); await this.done(); this.held = false;
  }
  async done() { // wait for the graphics chip to finish what it has, without blocking the page
    const gl = this.r.getContext(), f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); const end = performance.now() + 5000;
    do await new Promise(q => setTimeout(q, 4)); while (f && !this.lost && performance.now() < end && gl.clientWaitSync(f, 0, 0) === gl.TIMEOUT_EXPIRED); if (f) gl.deleteSync(f);
  }
  async prime(step) { // chips finish their homework at the first real draw, so draw each look once, alone, into a 4 pixel picture
    const r = this.r, all = [], looks = new Map(); this.scene.traverse(o => { if (o.isMesh && o.visible) { all.push(o); const k = o.material.uuid + !!o.isInstancedMesh; looks.has(k) || looks.set(k, o); } });
    const auto = r.shadowMap.needsUpdate; r.shadowMap.needsUpdate = false; let i = 0; for (const o of all) o.visible = false;
    try { for (const o of looks.values()) { if (this.lost) break; o.visible = true; const cull = o.frustumCulled; o.frustumCulled = false; r.setRenderTarget(this.main); r.render(this.scene, this.cam); o.frustumCulled = cull; o.visible = false; step?.(++i / looks.size); await this.done(); } }
    finally { for (const o of all) o.visible = true; r.shadowMap.needsUpdate = auto; r.setRenderTarget(null); }
  }
  async warm(step) { // hand every shader to the graphics chip, then wait for each instead of blocking on it
    const r = this.r; if (this.lost) return; r.setRenderTarget(this.main); r.compile(this.scene, this.cam);
    if (!this.postReady) { this.postReady = 1; for (const m of [this.pAO, this.pFog, this.pDown, this.pUp, this.pShaft, this.pEnd, ...(this.taa ? [this.pTime, this.pShow] : [])]) { quad.material = m; r.setRenderTarget(m === this.pShow || m === this.pEnd && !this.taa ? null : m === this.pEnd ? this.ldr : m === this.pTime ? this.past[1] : m === this.pAO ? this.ao : this.shaft); r.compile(quad, flatCam); } }
    r.setRenderTarget(null); let left = r.info.programs.filter(p => !this.ready.has(p)), all = left.length;
    while (left.length && !this.lost) { let hit = 0; for (const p of left.slice()) if (p.isReady()) { p.getUniforms(); this.ready.add(p); left.splice(left.indexOf(p), 1); step?.(1 - left.length / all); hit = 1; break; } await new Promise(q => setTimeout(q, hit ? 0 : 30)); }
  }
  hold() { const id = this.holdId = (this.holdId || 0) + 1; this.held = true; this.warm().catch(e => console.warn('warm', e)).finally(() => { if (id === this.holdId) { this.held = false; this.dirty = 1; } }); } // keep the last picture up until the new scene can be drawn
  /* ---------- scenes ---------- */
  light(name, stage = 'deck', cycle = false) {
    this.air?.stop(); this.air = null; this.U.uWet.value = this.U.uRain.value = 0; this.U.uWind.value = 1; this.U.uLean.value.set(0, 0); if (cycle) { this.L = {}; this.causticPower = 1; this.air = new Sky(this, stage); return; }
    const L = LIGHT[name] || LIGHT.morning, U = this.U, a = L.az * D, e = L.el * D; this.L = L;
    U.uSun.value.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)); U.uSunCol.value.copy(C(L.sun)).multiplyScalar(L.pow * .3); U.uZenith.value.copy(C(L.zen)); U.uHorizon.value.copy(C(L.hor));
    U.uFog.value = L.fog; U.uAbsorb.value.set(...L.abs); U.uScatter.value.copy(C(L.sca)); U.uNight.value = L.night; U.uCloud.value = L.cloud; this.causticPower = L.caust;
    if (stage === 'jungle') { U.uHorizon.value.lerp(C('#a9bd9c'), .7); this.L = { ...L, env: L.env * 2.1, exp: L.exp * 1.25, fog: L.fog * 1.5 }; } const dry = { jungle: '#3a4a2a', meadow: '#6f8a45', canyon: '#b56a44', snow: '#dfe8f0' }[stage], sunUp = Math.max(.12, U.uSun.value.y) * (L.night > .5 ? .25 : 1); if (dry) U.uFloor.value.copy(C(dry)).multiply(U.uSunCol.value).multiplyScalar(sunUp * .9).add(C(dry).multiply(U.uHorizon.value).multiplyScalar(.3)); else U.uFloor.value.copy(U.uScatter.value).multiplyScalar(.6).add(U.uHorizon.value.clone().multiplyScalar(.2));
    this.sun.color.set(L.sun); this.sun.intensity = L.pow; this.scene.environmentIntensity = this.L.env;
    const tmp = new THREE.Scene(), dome = this.sky.clone(); dome.material.uniforms.uDisc.value = 0; tmp.add(dome); this.envRT?.dispose(); this.envRT = this.pm.fromScene(tmp, .02, .1, 1000); this.scene.environment = this.envRT.texture; dome.material.uniforms.uDisc.value = 1;
  }
  clear() { this.game = null; this.U.uRoof.value.set(0, 0, 0, 0); this.U.uSee.value.w = 0; this.herds = []; this.free = false; this.floorY = null; this.cam.fov = 38; this.n = 0; this.near = null; this.lamp.intensity = 0; this.stage.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry) o.geometry.dispose(); }); this.stage.clear(); this.moving = []; this.pops = []; this.bots = {}; this.mini = null; }
  base(scene, feet) {
    const mood = this.mood2 = { fog: scene.fog || 0, base: scene.fog || 0, bloom: scene.bloom ?? 1, rays: scene.rays ?? 1, exposure: scene.exposure ?? 1 }; this.sun.shadow.radius = 3 + (scene.soft || 0) * 9; this.U.uFog.value = this.L.fog * (1 + mood.fog * .8) * Math.min(1, 34 / scene.size); if (this.air) { this.R = scene.size; this.sceneInfo = scene; this.stage.add(this.air.make()); }
    const { stage, size: R } = scene, wet = !DRY.includes(stage), h = heightOf(stage, R); this.h = h; this.R = R; this.sceneInfo = scene;
    const lvl = !wet ? -999 : stage === 'sea' ? 0 : -.9; this.U.uWater.value = lvl; this.U.uCaust.value = wet ? this.causticPower : 0; this.U.uWave.value = .12 + scene.waves * 1.25;
    this.stage.add(ground(stage, h, this.U, this.detail)); if (wet) this.makeWater(lvl, h); this.water && (this.water.visible = wet);
    this.woods = new Woods(); if (feet) { this.feet = feet; this.garden = new Garden(this.U, this.detail); this.garden.wood = this.woods; this.garden.scatter({ stage, h, R, plants: scene.plants, water: wet ? lvl : -99, feet, seed: scene.name }); }
    const s = this.sun.shadow.camera, ext = Math.max(13, R + 5) * (this.air ? 1.35 : this.L.el < 15 ? 1.7 : wet ? 1 : 1.35); s.left = s.bottom = -ext; s.right = s.top = ext; s.near = 1; s.far = Math.max(160, 80 + ext * 1.6); s.updateProjectionMatrix(); this.sun.shadow.normalBias = Math.max(.035, ext * 2 / this.sun.shadow.mapSize.x * .9); this.sun.target.position.set(0, 0, 0); this.sun.position.copy(this.U.uSun.value).multiplyScalar(80);
  }
  animals(parts, root = this.stage) { const list = parts.filter(o => o.p === 'animal' && o.mat === 'alive').flatMap(o => places(o).slice(0, 12).map(m => { const p = new V().setFromMatrixPosition(m); return { ...o, at: [p.x, p.y, p.z] }; })).slice(0, 40); if (list.length) { const h = new Herd(list, this.mats, clean, this.h, root, this.U.uWater.value); this.herds.push(h); h.frame(0, this.t); } }
  props(parts) { const G = rng('props'); for (const o of flatten(parts)) { if (o.p === 'swarm') { if (this.air && ['rain', 'snow'].includes(o.kind) && !o.sky) continue; const m = swarm(o, this.U, this.detail); this.garden.root.add(m); if (this.air) this.air.flock(m, o.kind); else if (o.kind === 'rain') { this.U.uWet.value = .8; this.U.uRain.value = .8; } if (o.kind === 'rain') (this.garden.wet ||= []).push(m); continue; } if (!['tree', 'palm', 'bush', 'plant', 'fern', 'flower', 'grass', 'rock', 'pine', 'jungletree', 'vine', 'log', 'mushroom', 'orchid', 'reeds', 'lilypads', 'nest', 'treefern', 'banana', 'bamboo', 'heliconia', 'bromeliad'].includes(o.p)) continue; for (const m of places(o)) { const p = new V().setFromMatrixPosition(m); this.garden.add(o.p, p.x, p.y, p.z, o.s || 1, o.color, G, o.rot[1] * D); } } }
  extras(parts) { const out = []; for (const o of parts) { const s = o.s || 1; if (o.p === 'crystal') { for (const [x, z, h, t] of [[0, 0, 1.9, 4], [.35, .2, 1.2, 16], [-.32, .15, 1.35, -14], [.05, -.35, 1, 9]]) out.push({ p: 'cone', size: [.42 * s, h * s, .42 * s], r: .03, at: [x * s, h * s * .42, z * s], rot: [t, 40, -t * 1.2], mat: 'ice', color: o.color || '#8fe8dc' }); }
      else if (o.p === 'lamp') out.push({ p: 'cyl', size: [.5 * s, .12 * s, .5 * s], at: [0, .06 * s, 0], mat: 'metal', color: '#e6ebe8' }, { p: 'cyl', size: [.1 * s, 2.5 * s, .1 * s], at: [0, 1.3 * s, 0], mat: 'metal', color: '#e6ebe8' }, { p: 'ball', size: [.56 * s, .56 * s, .56 * s], at: [0, 2.75 * s, 0], mat: 'neon', color: o.color || '#ffdfa6' });
      else continue; const n = o.p === 'crystal' ? 4 : 3, own = out.splice(out.length - n); for (const m of places(o)) { const at = new V().setFromMatrixPosition(m); for (const q of own) out.push(clean({ ...q, at: [q.at[0] + at.x, q.at[1] + at.y, q.at[2] + at.z] })); } } return out.filter(Boolean); }
  full(sc, parts) { for (const b of this.fullSteps(sc, parts)) if (b) return b; }
  *fullSteps(sc, parts) { // one finished scene from a sketch
    if (!this.L.night) parts = parts.map(o => o.mat === 'neon' && ((o.n || 1) > 3 || o.path || o.p === 'ring' || o.p === 'box') ? { ...o, mat: 'plastic', color: o.color && o.color !== '#ffffff' ? o.color : '#cfcabf' } : o); // rows of lights and glowing edges are off by day
    const all = [...parts, ...this.extras(parts)]; if (sc.stage === 'avatar') all.push(...avatarParts().map(clean));
    const b = buildParts(all, this.mats); yield; this.base(sc, b.feet); yield; this.props(parts); if (sc.stage === 'jungle') this.props([['butterflies', 3, 22], ['dust', 6, 90], ['leaves', 9, 26], ['birds', 26, 16], ...(this.air || this.L.night || sc.time === 'sunset' ? [['fireflies', 3, 90]] : [])].map(([kind, y, count]) => clean({ p: 'swarm', kind, at: [0, y, 0], s: { butterflies: .4, dust: .55, birds: .7 }[kind] || 1, radius: kind === 'birds' ? 40 : sc.size * .8, count, speed: kind === 'birds' ? .8 : .6 }))); if (this.air) this.props([sc.stage === 'snow' ? { ...clean({ p: 'swarm', kind: 'snow', at: [0, 9, 0], radius: 26, count: 600, speed: 1 }), sky: 1 } : { ...clean({ p: 'swarm', kind: 'rain', at: [0, 14, 0], radius: 90, count: 1200, speed: 1 }), sky: 1 }]); this.stage.add(this.garden.finish(), b.root); { const g = lawn({ stage: sc.stage, h: this.h, R: this.R, water: this.U.uWater.value > -900 ? this.U.uWater.value : -99, feet: this.feet, woods: this.woods, plants: sc.plants, U: this.U, detail: this.detail }); if (g) { this.garden.root.add(g); (this.garden.small ||= []).push(g); } for (const f of this.feet) f.tris = null; } this.moving = b.moving; this.animals(parts); this.findFloor(all); yield b;
  }
  findFloor(parts) { // one flat mirror per scene: the biggest floor that asks for it
    let best = 0, y = 0; for (const o of flatten(parts)) { const k = o.reflect ?? (o.mat === 'mirror' ? 1 : 0); if (!k) continue; if (o.p === 'road') { best = 1e9; y = o.path[0][1] + .1; continue; } if (!['box', 'cyl'].includes(o.p) || o.rot[0] || o.rot[2]) continue; const a = o.size[0] * o.size[2] * (o.n || 1); if (a > best && a > 3) { best = a; y = o.at[1] + o.size[1] / 2; } } this.floorY = best ? y : null; this.U.uMirY.value = y;
  }
  showHome(time = 'morning') { for (const _ of this.homeSteps(time)); this.hold(); }
  *homeSteps(time) {
    this.mode = 'home'; this.clear(); this.light(time); yield; const sc = cleanScene({ ...HOME.scene, time }), parts = HOME.parts.map(clean).filter(Boolean); yield* this.fullSteps(sc, parts);
    for (const id of ['sol', 'fern', 'reef']) { const bot = this.robot(id); this.bots[id] = bot; this.stage.add(bot.g); }
    this.lamp.intensity = this.L.night || time === 'sunset' ? 26 : 0;
    if (this.miniParts) this.setMini(this.miniParts); this.frame([0, 1.75, 0], HOME.view.dist, HOME.view.yaw, HOME.view.pitch, true);
  }
  showSketch(sk) {
    this.mode = 'sketch'; this.clear(); const sc = cleanScene(sk.scene), parts = (sk.parts || []).map(clean).filter(Boolean); sc.size = roomFor(sc.size, parts); this.light(sc.time, sc.stage); const b = this.full(sc, parts); this.fit(b.box, sc, true); this.hold();
  }
  showGame(saved) { // a game, standing still until somebody presses Play
    this.mode = 'game'; this.clear(); const sp = reopen(saved), g = sp.game, watch = g.ride === 'watch', still = [...sp.base, ...sp.parts].filter(o => watch || !special(o)); this.light(g.time, g.stage, g.sky === 'cycle' || watch && g.sky !== 'still'); const b = this.full(g, still); this.game = watch ? new Life(this, sp) : new Game(this, sp); const box = b.box.clone(); for (const u of this.game.units) box.expandByPoint(u.home); if (box.isEmpty()) box.set(new V(-8, 0, -8), new V(8, 4, 8)); this.fit(box, g, true); if (g.ride === 'car') { const c = this.game.me.p, a = this.game.yaw; this.frame([c.x, c.y + 2.2, c.z], 30 * Math.max(1, .9 / this.cam.aspect), a + 2.5, .2, true); } if (watch) { const c = this.game.p; this.frame([c.x, c.y - .3, c.z], Math.max(9, this.game.size * 7), this.game.yaw + 2.4, .12, true); this.onLife?.(this.game); } this.hold(); return this.game;
  }
  begin(scene) { this.mode = 'live'; this.clear(); const sc = cleanScene(scene); this.light(sc.time, sc.stage); this.base(sc); if (sc.stage === 'avatar') this.stage.add(buildParts(avatarParts().map(clean), this.mats).root); this.liveBox = new THREE.Box3(); this.liveScene = sc; this.frame([0, 1.5, 0], sc.stage === 'avatar' ? 13 : sc.size * 1.9, .6, .3, true); this.hold(); }
  addThing(t) { const l = t.t === 'npc' ? [...PERSON(t.color).torso, ...PERSON(t.color).head.map(q => ({ ...q, at: [q.at[0], q.at[1] + 4, q.at[2]] }))] : LOOKS[t.t](t); this.addMany(spots(t).flatMap(p => l.map(q => clean({ ...q, at: [q.at[0] + p[0], q.at[1] + p[1], q.at[2] + p[2]] })))); }
  addPart(o) { this.addMany([o]); }
  extra(parts) { const all = [...parts, ...this.extras(parts)], b = buildParts(all, this.mats), keep = this.garden, n = this.herds.length; this.garden = new Garden(this.U, this.detail * .8); this.garden.wood = this.woods; this.props(parts); b.root.add(this.garden.finish()); this.garden = keep; this.animals(parts, b.root); if (this.herds.length > n) b.root.userData.herd = this.herds.at(-1); this.moving.push(...b.moving); this.dirty = 1; return b.root; } // something new in a finished world
  addMany(some) { // parts drop in while Fern or Reef is still talking
    if (this.mode !== 'live' || !some.length) return; const list = [...some, ...this.extras(some)], b = buildParts(list, this.mats, { merge: some.length > 1 });
    if (!b.root.children.length || some.length > 1) { const g = new Garden(this.U, this.detail * .6), keep = this.garden; this.garden = g; this.props(some); b.root.add(g.finish()); this.garden = keep; this.animals(some, b.root); }
    this.stage.add(b.root); this.moving.push(...b.moving); b.root.visible = false; this.warm().then(() => { b.root.visible = true; if (b.root.parent === this.stage && this.mode === 'live') this.pops.push({ g: b.root, t: 0 }); }); if (!b.box.isEmpty()) { this.liveBox.union(b.box); this.fit(this.liveBox, this.liveScene); }
  }
  fit(box, sc, snap) { let c = new V(0, 1.5, 0), rad = 5; if (box && !box.isEmpty()) { box.getCenter(c); rad = Math.max(2, box.getSize(new V()).length() / 2); } if (sc.stage === 'avatar') { c.set(0, 2.9, 0); rad = Math.max(3.1, Math.min(rad * .72, 9)); } this.frame([c.x, c.y, c.z], Math.min(210, (rad > 30 ? 30 + (rad - 30) * .62 : rad) / Math.sin(this.cam.fov / 2 * D) * .95 * Math.max(1, .8 / Math.min(1.3, this.cam.aspect))), snap ? .62 : this.goal.yaw, rad > 45 ? .52 : snap ? .24 : this.goal.pitch, snap); }
  setMini(parts) { // the newest sketch stands on the home table as a model
    this.miniParts = parts; if (this.mode !== 'home') return; if (this.mini) { this.mini.traverse(o => o.geometry?.dispose()); this.stage.remove(this.mini); }
    const list = parts.map(clean).filter(Boolean), b = buildParts([...list, ...this.extras(list)], this.mats); if (b.box.isEmpty()) return; const s = b.box.getSize(new V()), k = Math.min(1.75 / Math.max(s.x, s.z), 1.5 / s.y), c = b.box.getCenter(new V());
    b.root.position.set(-c.x * k, 1.36 - b.box.min.y * k, -c.z * k); b.root.scale.setScalar(k); const g = new THREE.Group(); g.add(b.root); this.mini = g; this.stage.add(g); if (!this.held) { g.visible = false; this.warm().then(() => { g.visible = true; }); }
  }
  robot(id) {
    const { still, head, eyes, at, face } = robotParts(id), g = new THREE.Group(), body = new THREE.Group(), hd = new THREE.Group(); const mk = l => buildParts(l.map(clean).filter(Boolean), this.mats).root;
    body.add(mk(still)); hd.add(mk(head)); const ey = mk(eyes); hd.add(ey); hd.position.y = 1.5; body.add(hd); g.add(body); g.position.set(...at); g.rotation.y = face; g.userData.bot = id;
    if (id === 'fern') { const gd = new Garden(this.U, 1), R = rng('sprout'); for (const [a, l, u] of [[.5, .55, .7], [2.7, .5, .75], [4.4, .36, 1.05]]) gd.put('big', new V(0, .62, 0), gd.q(-u, a, 0), l, gd.tint('#63bb52', R)); gd.limb(new V(0, .45, 0), new V(0, .64, 0), .025, C('#5c9447')); hd.add(gd.finish()); }
    return { g, body, hd, ey, face, ph: { sol: 0, fern: 2.1, reef: 4 }[id], mood: 'idle', yaw: 0 };
  }
  mood(id, m) { if (this.bots[id]) this.bots[id].mood = m; }
  /* ---------- water ---------- */
  makeWater(level, h) {
    const n = 192, R = Math.max(this.sceneInfo.stage === 'sea' ? 150 : 96, this.R + 40), data = new Uint16Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) data[j * n + i] = THREE.DataUtils.toHalfFloat(h((i + .5) / n * 2 * R - R, (j + .5) / n * 2 * R - R));
    this.bed?.dispose(); const bed = this.bed = new THREE.DataTexture(data, n, n, THREE.RedFormat, THREE.HalfFloatType); bed.minFilter = bed.magFilter = THREE.LinearFilter; bed.needsUpdate = true;
    if (!this.water) {
      const rad = this.lite ? 80 : this.phone ? 110 : 170, ang = this.lite ? 120 : this.phone ? 160 : 256, pos = [], ix = []; for (let i = 0; i <= rad; i++) { const r = .3 * i + Math.pow(i / rad, 4) * 620; for (let j = 0; j < ang; j++) { const a = j / ang * Math.PI * 2; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); } } for (let i = 0; i < rad; i++) for (let j = 0; j < ang; j++) { const a = i * ang + j, b = i * ang + (j + 1) % ang; ix.push(a, b, a + ang, b, b + ang, a + ang); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix);
      this.mirror = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: this.phone ? 0 : 2 }); this.mirrorCam ||= new THREE.PerspectiveCamera(); this.mirrorM = new THREE.Matrix4();
      this.water = new THREE.Mesh(g, new THREE.ShaderMaterial({ defines: defs(), transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...this.U, uBed: { value: null }, uBedR: { value: 1 }, uMir: { value: this.mirror.texture }, uMirM: { value: this.mirrorM } },
        vertexShader: `uniform float uTime,uWave,uWater,uBedR; uniform sampler2D uBed; uniform mat4 uMirM; varying vec3 vW; varying vec2 vP; varying float vC; varying vec4 vM;\n${GERSTNER}
void main(){ vec3 p=(modelMatrix*vec4(position,1.)).xyz; vP=p.xz; vec2 b=p.xz/uBedR*.5+.5; float d=uWater-texture2D(uBed,b).r; float r=length(p.xz);
 float amp=uWave*smoothstep(-.1,3.2,d)*exp(-r*.006); vec3 N; vec3 o=sea(p.xz,amp,N); vC=o.y; p+=o; vW=p; vM=uMirM*vec4(p.x,uWater+o.y*.25,p.z,1.); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
        fragmentShader: `${COMMON}${GERSTNER} uniform sampler2D uBed,uMir; uniform float uBedR; varying vec3 vW; varying vec2 vP; varying float vC; varying vec4 vM;
float rip(vec2 p){ float t=uTime; p+=.6*vec2(vnoise(p*.5+t*.13),vnoise(p*.5-t*.11)); return vnoise(p*1.5+vec2(t*.55,t*.2))*.5+vnoise(p*3.4-vec2(t*.5,-t*.6))*.26+vnoise(p*7.6+vec2(-t*.7,t*.9))*.12; }
void main(){ vec3 view=cameraPosition-vW; float dist=length(view); view/=dist; vec2 b=vP/uBedR*.5+.5; float d=uWater-texture2D(uBed,clamp(b,.002,.998)).r;
 vec3 N; float amp=uWave*smoothstep(-.1,3.2,d)*exp(-length(vP)*.006); sea(vP,amp,N);
 float e=.05+dist*.0025, r0=rip(vP), k=(.075+uWave*.12)/(1.+dist*.018)/e; N=normalize(N+vec3(-(rip(vP+vec2(e,0.))-r0)*k,0.,-(rip(vP+vec2(0.,e))-r0)*k)); if(uRain>.02&&dist<34.){ float q=rings(vP*1.5)*(1.-dist/34.); N=normalize(N+vec3(q*.16,0.,q*.11)); }
 float nv=max(dot(N,view),.02), F=.02+.98*pow(1.-nv,5.); /* Fresnel: see in from above, mirror at a glance */
 vec3 R=reflect(-view,N); R.y=abs(R.y)+.01; R=normalize(R); vec3 refl=skyBase(R); 
#ifdef PHONE
 if(dist<90.)
#else
 if(dist<240.)
#endif
 refl=skyColor(R);

 vec2 m=vM.xy/vM.w+N.xz*vec2(.55,.35)/(1.+dist*.02); vec4 mi=texture2D(uMir,clamp(m,.002,.998)); refl=mix(refl,mi.rgb/max(mi.a,.01),smoothstep(.1,.9,mi.a));
 float s=max(dot(R,uSun),0.); vec3 spec=uSunCol*(pow(s,900.)*34.+pow(s,140.)*1.3);
 float shore=smoothstep(.5,.0,d+sin(uTime*.9+rip(vP*.6)*7.)*.09), lace=vnoise(vP*5.+uTime*.25)*.6+vnoise(vP*11.-uTime*.3)*.4;
 float foam=smoothstep(.42,.72,lace+shore*.55-.12)*shore*.85+smoothstep(.5,1.,vC/(.32+uWave*.4))*smoothstep(.45,.7,lace)*uWave*.7;
 foam*=smoothstep(-.35,.02,d);
 vec3 fo=(uSunCol*.62+uHorizon*.42)*mix(1.,.5,uNight), lit=uScatter*(.35+uSunCol)*max(vC,0.)*.7*pow(1.-nv,2.);
 float a=clamp(F+foam,0.,1.), far=smoothstep(30.,170.,dist); a=mix(a,max(a,.93),far);
 vec3 c=refl*F+spec+lit; c=c*(1.-foam)+fo*foam; c+=mix(uScatter,uHorizon,.12)*(a-clamp(F+foam,0.,1.))*.9;
 float edge=smoothstep(-.25,.03,d); vec3 c2=atmos(c/max(a,.001),vec3(vW.x,max(vW.y,uWater+.01),vW.z)); gl_FragColor=vec4(c2*a,a)*edge; }` }));
      this.water.frustumCulled = false; this.water.renderOrder = 2; this.scene.add(this.water);
    }
    const u = this.water.material.uniforms; u.uBed.value = bed; u.uBedR.value = R; this.water.position.y = level;
  }
  drawMirror(y = this.U.uWater.value, target = this.mirror, M = this.mirrorM) {
    const c = this.cam, m = this.mirrorCam ||= new THREE.PerspectiveCamera(); if (c.position.y < y + .05) return;
    m.fov = c.fov; m.aspect = c.aspect; m.near = c.near; m.far = c.far; m.projectionMatrix.copy(c.projectionMatrix);
    const f = c.getWorldDirection(new V()), up = new V(0, 1, 0).applyQuaternion(c.quaternion); m.position.set(c.position.x, 2 * y - c.position.y, c.position.z); m.up.set(up.x, -up.y, up.z); if (this.insetNow.r > this.insetNow.b) m.up.negate(); // keeps the shifted picture lined up
    m.lookAt(m.position.x + f.x, m.position.y - f.y, m.position.z + f.z); m.updateMatrixWorld(); m.matrixWorldInverse.copy(m.matrixWorld).invert();
    M.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(m.projectionMatrix).multiply(m.matrixWorldInverse);
    // slanted near plane: nothing under the surface shows in the reflection
    const pl = new THREE.Plane(new V(0, 1, 0), -y - .02).applyMatrix4(m.matrixWorldInverse), cp = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), P = m.projectionMatrix.elements, q = new THREE.Vector4((Math.sign(cp.x) + P[8]) / P[0], (Math.sign(cp.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]); cp.multiplyScalar(2 / cp.dot(q)); P[2] = cp.x; P[6] = cp.y; P[10] = cp.z + 1; P[14] = cp.w;
    const wet = this.water?.visible, U = this.U, on = U.uMirOn.value, tex = U.uMir2.value; if (wet) this.water.visible = false; this.sky.visible = false; U.uMirOn.value = 0; U.uMir2.value = null; this.r.setRenderTarget(target); this.r.setClearColor(0, 0); this.r.clear(); this.r.render(this.scene, m); if (wet) this.water.visible = true; this.sky.visible = true; U.uMirOn.value = on; U.uMir2.value = tex;
  }
  /* ---------- finishing: contact shade, glow, sun shafts, film tone ---------- */
  setupPost() {
    const HF = { type: THREE.HalfFloatType, depthBuffer: false }, t = v => ({ value: v ?? null }); const rt = o => new THREE.WebGLRenderTarget(4, 4, o);
    this.main = rt({ type: THREE.HalfFloatType, samples: this.phone ? this.lite ? 2 : 0 : 2 }); this.taa = !this.lite; this.ldr = rt({ depthBuffer: false }); this.past = [0, 1].map(() => rt({ type: THREE.HalfFloatType, depthBuffer: false })); this.main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); this.ao = rt({ depthBuffer: false }); this.shaft = rt(HF); this.mips = [0, 1, 2, 3, 4].map(() => rt(HF)); this.ups = [0, 1, 2, 3].map(() => rt(HF));
    const lin = 'uniform float uN,uF; float lin(float z){ return uN*uF/(uF-z*(uF-uN)); }';
    this.pAO = pass(`uniform sampler2D tD; uniform vec2 px; uniform mat4 iP; uniform float uR,uFr; ${lin}
vec3 at(vec2 u){ vec2 ts=vec2(textureSize(tD,0)); u=(floor(u*ts)+.5)/ts; float z=textureLod(tD,u,0.).r; vec4 p=iP*vec4(vec3(u,z)*2.-1.,1.); return p.xyz/p.w; }
void main(){ float z=texture2D(tD,uv0).r; if(z>.99999){ gl_FragColor=vec4(1.); return; } vec3 P=at(uv0); vec3 dx1=at(uv0+vec2(px.x,0.))-P,dx2=P-at(uv0-vec2(px.x,0.)),dy1=at(uv0+vec2(0.,px.y))-P,dy2=P-at(uv0-vec2(0.,px.y));
 vec3 N=normalize(cross(abs(dx1.z)<abs(dx2.z)?dx1:dx2,abs(dy1.z)<abs(dy2.z)?dy1:dy2)); float rad=clamp(uR/-P.z,4.*px.y,.16), o=0., ph=6.2831*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))+uFr);
 const int S=12; for(int i=0;i<S;i++){ float f=(float(i)+.5)/float(S),a=ph+f*15.08; vec2 u=uv0+vec2(cos(a)*px.x/px.y,sin(a))*rad*f; vec3 v=at(u)-P; float d=length(v); o+=max(dot(N,v/d)-.09,0.)*smoothstep(1.7,.25,d/max(-P.z*.055,.55)); }
 gl_FragColor=vec4(mix(clamp(1.-o/float(S)*2.1,0.,1.),1.,smoothstep(22.,55.,-P.z))); }`, { tD: t(this.main.depthTexture), px: t(new THREE.Vector2()), iP: t(this.cam.projectionMatrixInverse), uR: t(.9), uFr: this.fr = t(0), uN: t(.35), uF: t(900) });
    this.pFog = pass(`precision highp sampler2DShadow; uniform sampler2D tD; uniform sampler2DShadow tS; uniform mat4 iP,cM,sM; uniform vec3 uCam; uniform float uK,uGround,uFr; ${COMMON}
void main(){ float z=texture2D(tD,uv0).r; vec4 p=iP*vec4(vec3(uv0,z)*2.-1.,1.); vec3 w=(cM*vec4(p.xyz/p.w,1.)).xyz, rd=w-uCam; float L=length(rd); rd/=L; L=min(L,170.); 
#ifdef PHONE
 const int S=12;
#else
 const int S=24;
#endif
 float j=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))+uFr),T=1.,a=0.,g=max(dot(rd,uSun),0.),ph=.3+.5*pow(g,4.)+1.6*pow(g,24.); vec3 s=vec3(0.),amb=mix(uHorizon,vec3(dot(uHorizon,vec3(.33))),.55)*.3;
 for(int i=0;i<S;i++){ float b=L*pow((float(i)+1.)/float(S),1.7), t=mix(a,b,j), d=b-a; a=b; vec3 q=uCam+rd*t; float h=max(q.y-uGround,0.); vec2 n2=q.xz*.055+vec2(uTime*.05,uTime*.03)+q.y*.04; float n=vnoise(n2)*.65+vnoise(n2*2.7-uTime*.05)*.35;
  float den=uK*.017*exp(-h*.1)*(.25+1.5*n*n*1.6), e=exp(-den*d); vec4 c=sM*vec4(q,1.); c.xyz/=c.w; float lit=(c.x>0.&&c.x<1.&&c.y>0.&&c.y<1.&&c.z<1.)?texture(tS,vec3(c.xy,c.z-.003)):1.; s+=T*(1.-e)*(uSunCol*lit*ph+amb); T*=e; }
 gl_FragColor=vec4(s,T); }`, { ...this.U, tD: t(this.main.depthTexture), tS: t(), iP: t(this.cam.projectionMatrixInverse), cM: t(this.cam.matrixWorld), sM: t(this.sun.shadow.matrix), uCam: t(this.cam.position), uK: t(0), uGround: t(0), uFr: this.fr }); this.pFog.defines = defs(); this.mist = rt(HF);
    this.pDown = pass('uniform sampler2D tC; uniform vec2 px; uniform float cut; vec3 s(vec2 o){ vec3 v=texture2D(tC,uv0+o*px).rgb; return dot(v,v)<1e6?min(v,vec3(9.)):vec3(0.); } void main(){ vec3 c=s(vec2(0.))*.25+(s(vec2(1.,1.))+s(vec2(-1.,1.))+s(vec2(1.,-1.))+s(vec2(-1.,-1.)))*.125+(s(vec2(2.,0.))+s(vec2(-2.,0.))+s(vec2(0.,2.))+s(vec2(0.,-2.)))*.0625; float l=max(c.r,max(c.g,c.b)); c*=mix(1.,smoothstep(1.15,3.,l),cut); gl_FragColor=vec4(c,1.); }', { tC: t(), px: t(new THREE.Vector2()), cut: t(0) });
    this.pUp = pass('uniform sampler2D tC,tB; uniform vec2 px; void main(){ vec3 c=vec3(0.); for(int i=-1;i<2;i++) for(int j=-1;j<2;j++){ float w=(2.-abs(float(i)))*(2.-abs(float(j)))/16.; c+=texture2D(tC,uv0+vec2(i,j)*px).rgb*w; } gl_FragColor=vec4(texture2D(tB,uv0).rgb+c*.92,1.); }', { tC: t(), tB: t(), px: t(new THREE.Vector2()) });
    this.pShaft = pass('uniform sampler2D tC,tD; uniform vec2 sun; uniform float on; void main(){ vec2 st=(sun-uv0)/30.,u=uv0; float j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.067,.0058)))); u+=st*j; vec3 s=vec3(0.); float w=1.; for(int i=0;i<30;i++){ float sky=step(.99999,textureLod(tD,u,0.).r); float g=exp(-dot(u-sun,u-sun)*9.); s+=min(textureLod(tC,u,0.).rgb,vec3(4.))*sky*g*w; w*=.955; u+=st; } gl_FragColor=vec4(s/30.*on,1.); }', { tC: t(this.main.texture), tD: t(this.main.depthTexture), sun: t(new THREE.Vector2()), on: t(0) });
    this.pEnd = pass(`uniform sampler2D tC,tA,tB,tS,tF; uniform vec2 px; uniform float uExp,uT,uNi,uBl,uRa,uFg,uGr; vec3 aces(vec3 v){ mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); v=a*v; v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.432951)+.238081); return clamp(b*v,0.,1.); }
void main(){ vec3 c=texture2D(tC,uv0).rgb; float ao=0.; for(int i=0;i<2;i++) for(int j=0;j<2;j++) ao+=texture2D(tA,uv0+(vec2(i,j)*2.-1.)*px*1.5).r; ao*=.25; float l=dot(c,vec3(.3,.6,.1)); c*=mix(vec3(ao)*mix(vec3(.92,.96,1.06),vec3(1.),ao),vec3(1.),smoothstep(.9,3.,l));
 if(uFg>0.){ vec4 f=vec4(0.); for(int i=-1;i<2;i++) for(int j=-1;j<2;j++) f+=texture2D(tF,uv0+vec2(i,j)*px*3.5)*(2.-abs(float(i)))*(2.-abs(float(j)))/16.; c=c*f.a+f.rgb; }
 c+=texture2D(tB,uv0).rgb*mix(.075,.11,uNi)*uBl+texture2D(tS,uv0).rgb*.55*uRa; c*=uExp*1.7; c=aces(c); float g=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(g),c,1.1); c=mix(c,c*c*(3.-2.*c),.16);
 vec2 q=uv0-.5; c*=1.-dot(q,q)*.34; c=mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c)); c+=(fract(sin(dot(gl_FragCoord.xy+uT,vec2(12.9898,78.233)))*43758.5453)-.5)/160.*uGr; gl_FragColor=vec4(c,1.); }`, { tC: t(this.main.texture), tA: t(this.ao.texture), tB: t(), tS: t(this.shaft.texture), px: t(new THREE.Vector2()), uExp: t(1), uT: t(0), uNi: t(0), tF: t(this.mist.texture), uBl: t(1), uRa: t(1), uFg: t(0), uGr: t(1) });
    /* One sharp picture out of many: every frame looks through slightly different pixels, this pass follows each point back to where it was before and piles the looks up at the screen's full size. */
    this.pTime = pass(`uniform sampler2D tC,tD,tP; uniform vec2 uJ,uIn; uniform mat4 iVP,VP,pVP; uniform vec4 uHero; uniform vec3 uHeroD; uniform float uNew;
vec3 yc(vec3 c){ return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25))); } vec3 rg(vec3 c){ return vec3(c.x+c.y-c.z,c.x+c.z,c.x-c.y-c.z); }
vec3 past(vec2 u){ vec2 ts=vec2(textureSize(tP,0)),p=u*ts,c=floor(p-.5)+.5,f=p-c,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2,a=(c-1.)/ts,b=(c+2.)/ts,m=(c+w2/w)/ts; /* keeps what was sharp sharp */
 vec4 s=vec4(texture2D(tP,vec2(m.x,a.y)).rgb,1.)*w.x*w0.y+vec4(texture2D(tP,vec2(a.x,m.y)).rgb,1.)*w0.x*w.y+vec4(texture2D(tP,m).rgb,1.)*w.x*w.y+vec4(texture2D(tP,vec2(b.x,m.y)).rgb,1.)*w3.x*w.y+vec4(texture2D(tP,vec2(m.x,b.y)).rgb,1.)*w.x*w3.y; return max(s.rgb/s.a,0.); }
void main(){ vec2 p=uv0*uIn+uJ,c=floor(p)+.5,d=p-c; vec3 sum=vec3(0.),m1=vec3(0.),m2=vec3(0.); float W=0.,V=0.,near=1.; vec2 nu=c/uIn;
 for(int i=-1;i<2;i++) for(int j=-1;j<2;j++){ vec2 o=vec2(i,j),q=clamp((c+o)/uIn,vec2(.5)/uIn,1.-.5/uIn); vec3 s=yc(textureLod(tC,q,0.).rgb); vec2 e=d-o; float w=exp(-dot(e,e)*2.4); sum+=s*w; W+=w; float v=exp(-dot(e,e)*.9); V+=v; m1+=s*v; m2+=s*s*v; /* weights that change smoothly from pixel to pixel: no comb along the edges */ if(i*j==0){ float z=textureLod(tD,q,0.).r; if(z<near){ near=z; nu=q; } } }
 vec3 now=sum/W; if(uNew>.5){ gl_FragColor=vec4(rg(now),1.); return; }
 vec4 wp=iVP*vec4(vec3(nu,near)*2.-1.,1.); wp/=wp.w; vec4 a=VP*wp; vec3 was=wp.xyz; if(distance(was,uHero.xyz)<uHero.w) was-=uHeroD; vec4 b=pVP*vec4(was,1.); vec2 mv=(b.xy/b.w-a.xy/a.w)*.5,hu=uv0+mv;
 if(hu.x<0.||hu.y<0.||hu.x>1.||hu.y>1.||b.w<=0.){ gl_FragColor=vec4(rg(now),1.); return; }
 vec3 mu=m1/V,sd=sqrt(max(m2/V-mu*mu,0.)),h=yc(past(hu)); float fast=clamp(length(mv*uIn)*.25,0.,1.); vec3 ex=sd*mix(1.7,1.15,fast)+.004; vec3 hc=clamp(h,mu-ex,mu+ex);
 float k=exp(-dot(d,d)*2.4); float al=mix(.035,.13,k); al=mix(al,.22,fast*.5); al=max(al,min(.35,length(h-hc)*.9)); gl_FragColor=vec4(rg(mix(hc,now,al)),1.); }`, { tC: t(this.ldr.texture), tD: t(this.main.depthTexture), tP: t(), uJ: t(new THREE.Vector2()), uIn: t(new THREE.Vector2()), iVP: t(new THREE.Matrix4()), VP: t(new THREE.Matrix4()), pVP: t(new THREE.Matrix4()), uHero: t(new THREE.Vector4(0, -999, 0, 0)), uHeroD: t(new V()), uNew: t(1) });
    this.pShow = pass(`uniform sampler2D tC; uniform vec2 px; uniform float uT,uS; void main(){ vec3 c=texture2D(tC,uv0).rgb,n=texture2D(tC,uv0+vec2(0.,px.y)).rgb,s=texture2D(tC,uv0-vec2(0.,px.y)).rgb,e=texture2D(tC,uv0+vec2(px.x,0.)).rgb,w=texture2D(tC,uv0-vec2(px.x,0.)).rgb;
 float gc=c.g,lo=min(gc,min(min(n.g,s.g),min(e.g,w.g))),hi=max(gc,max(max(n.g,s.g),max(e.g,w.g))),a=sqrt(clamp(min(lo,1.-hi)/max(hi,1e-3),0.,1.))*uS; c=clamp((c-(n+s+e+w)*a)/(1.-4.*a),0.,1.); c+=(fract(sin(dot(gl_FragCoord.xy+uT,vec2(12.9898,78.233)))*43758.5453)-.5)/190.; gl_FragColor=vec4(c,1.); }`, { tC: t(), px: t(new THREE.Vector2()), uT: t(0), uS: t(.15) });
  }
  run(mat, target) { quad.material = mat; this.r.setRenderTarget(target); this.r.render(quad, flatCam); }
  resize() {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight, full = Math.min(devicePixelRatio || 1, 2), dpr = Math.min(devicePixelRatio || 1, (this.phone ? this.taa ? 1.5 : 1.75 : 2) * Math.max(1, this.q.sharp)) * this.scale * (this.phone && this.q.sharp > 1 ? Math.min(1, 2200 / h / 1.6) : 1); if (w === this.w && h === this.h0 && dpr === this.dpr) return; const grown = w !== this.w || h !== this.h0 || this.outDpr !== (this.taa ? full : dpr); this.w = w; this.h0 = h; this.dpr = dpr; if (grown) { this.outDpr = this.taa ? full : dpr; this.r.setPixelRatio(this.outDpr); this.r.setSize(w, h, false); const O = [this.canvas.width, this.canvas.height]; for (const q of this.past) this.taa ? q.setSize(...O) : q.setSize(4, 4); this.fresh = 1; } this.U.uBias.value = this.taa ? Math.max(-1.1, Math.log2(dpr / this.outDpr) - .35) : 0; { const W = Math.round(w * dpr), H = Math.round(h * dpr); this.ldr.setSize(this.taa ? W : 4, this.taa ? H : 4); }
    const W = Math.round(w * dpr), H = Math.round(h * dpr); this.main.setSize(W, H); this.ao.setSize(W >> 1, H >> 1); this.shaft.setSize(W >> 2, H >> 2); this.mist.setSize(Math.ceil(W / 3), Math.ceil(H / 3)); this.mips.forEach((m, i) => m.setSize(Math.max(2, W >> i + 1), Math.max(2, H >> i + 1))); this.ups.forEach((m, i) => m.setSize(Math.max(2, W >> i + 1), Math.max(2, H >> i + 1))); const mk = [.25, this.phone ? .4 : .5, .8][this.q.mirror]; this.mirror?.setSize(W * mk | 0, H * mk | 0); this.mirror2?.setSize(W * mk | 0, H * mk | 0); this.size = [W, H];
  }
  /* ---------- camera ---------- */
  frame(at, dist, yaw, pitch, snap) { Object.assign(this.goal, { dist, yaw, pitch }); this.goal.at.set(...at); if (snap) { Object.assign(this.view, { dist: dist * 1.12, yaw: yaw + .14, pitch }); this.view.at.copy(this.goal.at); } this.lastTouch = 0; this.rush = performance.now() + 1500; this.dirty = 1; }
  look(yaw, pitch, dist) { Object.assign(this.goal, { yaw, pitch: Math.min(1.5, Math.max(-.02, pitch)), dist: Math.min(220, Math.max(3, dist)) }); this.lastTouch = this.rush = performance.now(); this.rush += 1500; this.dirty = 1; } // somebody else is steering
  focus(id) { if (this.mode !== 'home') return; const b = this.bots[id]; if (this.near === (b ? id : null)) return; this.near = b ? id : null; if (b) { const p = b.g.position; this.frame([p.x, 1.5, p.z], 6.4, { sol: .8, fern: -.12, reef: .1 }[id], .1); } else this.frame([0, 1.75, 0], HOME.view.dist, HOME.view.yaw, HOME.view.pitch); } // glide over to whoever you talk to
  input() {
    const c = this.canvas, on = new Map(); let gap = 0, moved = 0, start = 0; c.style.touchAction = 'none';
    c.addEventListener('pointerdown', e => { on.set(e.pointerId, [e.clientX, e.clientY]); try { c.setPointerCapture(e.pointerId); } catch {} moved = 0; start = performance.now(); gap = 0; });
    c.addEventListener('pointermove', e => { if (!on.has(e.pointerId)) return; const [x, y] = on.get(e.pointerId), dx = e.clientX - x, dy = e.clientY - y; on.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy); this.lastTouch = performance.now();
      if (on.size === 1) { this.goal.yaw -= dx * .006; this.goal.pitch = Math.min(1.5, Math.max(this.free ? -1.3 : -.02, this.goal.pitch + dy * .005)); } else { const [a, b] = [...on.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) this.zoom(gap / g); gap = g; } });
    const up = e => { on.delete(e.pointerId); gap = 0; if (moved < 8 && performance.now() - start < 500 && e.type === 'pointerup') this.tap(e); }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', e => { e.preventDefault(); this.zoom(Math.exp(e.deltaY * .0011)); this.lastTouch = performance.now(); }, { passive: false });
  }
  zoom(k) { this.goal.dist = Math.min(220, Math.max(3, this.goal.dist * k)); }
  tap(e) { const b = this.canvas.getBoundingClientRect(), ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), this.cam); if (this.onTap) return this.onTap(ray.ray); for (const [id, bot] of Object.entries(this.bots)) { const box = new THREE.Box3().setFromObject(bot.g).expandByScalar(.15); if (ray.ray.intersectsBox(box)) return this.onBot?.(id); } if (this.mini && ray.ray.intersectsBox(new THREE.Box3().setFromObject(this.mini))) this.onMini?.(); }
  spot(id) { const b = this.bots[id]; if (!b) return null; const p = new V(0, 2.75, 0).applyMatrix4(b.g.matrixWorld).project(this.cam); return p.z < 1 ? [(p.x + 1) / 2 * this.w, (1 - p.y) / 2 * this.h0] : null; }
  /* ---------- one picture ---------- */
  render(dt) {
    this.resize(); this.air?.frame(dt); this.game?.frame(dt); if (!this.still) this.t += dt; const t = this.t, U = this.U, v = this.view, g = this.goal, k = this.still ? 1 : 1 - Math.exp(-dt * 5); U.uTime.value = t;
    if (!this.still && !this.game?.playing && performance.now() - this.lastTouch > 4000) { if (this.mode === 'home') g.yaw += Math.sin(t * .12) * dt * .012; else g.yaw += dt * .05; }
    v.yaw += (g.yaw - v.yaw) * k; v.pitch += (g.pitch - v.pitch) * k; v.dist += (g.dist - v.dist) * k; v.at.lerp(g.at, k); for (const q of ['r', 'b']) this.insetNow[q] += (this.inset[q] - this.insetNow[q]) * k;
    const c = this.cam, asp = this.w / this.h0, fw = this.w - this.insetNow.r, fh = this.h0 - this.insetNow.b, tall = Math.max(1, .92 / (fw / fh)); let d = v.dist * (this.mode === 'home' ? Math.min(1.95, tall) : tall ** .5) * Math.min(1.7, Math.sqrt(this.h0 / Math.max(fh, 1))); if (this.game?.playing) d = this.game.clip(v.at, new V(Math.sin(v.yaw) * Math.cos(v.pitch), Math.sin(v.pitch), Math.cos(v.yaw) * Math.cos(v.pitch)), d);
    c.aspect = asp; c.position.set(v.at.x + Math.sin(v.yaw) * Math.cos(v.pitch) * d, v.at.y + Math.sin(v.pitch) * d, v.at.z + Math.cos(v.yaw) * Math.cos(v.pitch) * d); const floor = Math.max(this.h ? this.h(c.position.x, c.position.z) : -99, U.uWater.value) + .5; c.position.y = Math.max(c.position.y, floor); c.lookAt(v.at);
    c.setViewOffset(this.w, this.h0, this.insetNow.r / 2, this.insetNow.b / 2, this.w, this.h0); c.updateProjectionMatrix(); c.updateMatrixWorld(); this.sky.position.copy(c.position);
    for (const h of this.herds) h.frame(this.still ? 0 : dt, t, c.position); move(this.moving, t); if (this.mini) this.mini.rotation.y = t * .35; for (const p of this.pops) { p.t = Math.min(1, p.t + dt * 2.4); const e = 1 - Math.pow(1 - p.t, 3) * Math.cos(p.t * 7); p.g.position.y = (1 - Math.min(1, p.t * 1.6)) * 1.6; p.g.scale.setScalar(Math.max(.01, Math.min(1.06, e))); } this.pops = this.pops.filter(p => p.t < 1 || (p.g.position.y = 0, p.g.scale.setScalar(1), 0));
    for (const b of Object.values(this.bots)) { const s = t + b.ph, busy = b.mood === 'think', talk = b.mood === 'talk'; b.body.position.y = .32 + Math.sin(s * (busy ? 3.2 : 1.5)) * .07; b.hd.rotation.z = Math.sin(s * .7) * .05 + (busy ? Math.sin(s * 2.2) * .1 : 0); const want = Math.atan2(c.position.x - b.g.position.x, c.position.z - b.g.position.z) - b.face, y = Math.max(-.9, Math.min(.9, Math.atan2(Math.sin(want), Math.cos(want)))); b.yaw += (y - b.yaw) * Math.min(1, dt * 2.5); b.hd.rotation.y = b.yaw * .85; b.body.rotation.y = b.yaw * .35; b.hd.rotation.x = talk ? Math.sin(s * 9) * .04 : 0; const bl = s * .31 % 1; b.ey.scale.y = bl > .965 ? .12 : talk ? .85 + .15 * Math.sin(s * 14) : 1; }
    if (this.saver !== this.thinOff && this.garden) { this.thinOff = this.saver; for (const m of this.garden.small || []) m.count = Math.ceil(m.userData.full * (this.saver > 1 ? .4 : this.saver ? .65 : 1)); }
    const r = this.r; this.n = (this.n || 0) + 1; r.shadowMap.needsUpdate = false; const rare = this.n < 5 || this.still; const mk = rare || (this.q.mirror === 0 ? this.n % 6 === 0 : this.n % (this.saver > 1 ? 4 : this.phone ? 2 : 1) === 0); if (this.water?.visible && mk) this.drawMirror();
    if (this.floorY != null && this.q.mirror) { if (!this.mirror2) { const k = this.phone ? .4 : .5; this.mirror2 = new THREE.WebGLRenderTarget(this.size[0] * k | 0, this.size[1] * k | 0, { type: THREE.HalfFloatType, samples: this.phone ? 0 : 2 }); } U.uMirOn.value = 1; U.uMir2.value = this.mirror2.texture; if (rare || this.saver < 2 && (!this.phone || this.n % 2)) this.drawMirror(this.floorY, this.mirror2, U.uMir2M.value); } else U.uMirOn.value = 0; r.shadowMap.needsUpdate = rare || this.n % (this.saver > 1 ? (this.game ? 5 : 12) : this.phone && !this.game ? 4 : 2) === 0; // shadows and mirror may lag a frame, eyes don't notice
    const [W, H] = this.size, T = this.pTime.uniforms, flat = c.projectionMatrix.clone(); if (this.taa) { // shift the whole view by a part of a pixel, a different one each time
      const halton = (i, b) => { let f = 1, x = 0; while (i) { f /= b; x += f * (i % b); i = i / b | 0; } return x; }, j = this.n % 16 + 1; T.uJ.value.set(halton(j, 2) - .5, halton(j, 3) - .5); T.uIn.value.set(W, H); T.VP.value.multiplyMatrices(flat, c.matrixWorldInverse); c.projectionMatrix.elements[8] -= T.uJ.value.x * 2 / W; c.projectionMatrix.elements[9] -= T.uJ.value.y * 2 / H; c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); T.iVP.value.multiplyMatrices(c.matrixWorld, c.projectionMatrixInverse); this.fr.value = this.n % 16 * .618 % 1;
      const me = this.game && (this.game.life ? this.game.p : this.game.me?.p); if (me) { const s = this.game.life ? this.game.size * .9 + .3 : this.game.car ? 6 : 4; this.heroWas ||= me.clone(); T.uHeroD.value.subVectors(me, this.heroWas); if (T.uHeroD.value.length() > 4) T.uHeroD.value.setScalar(0); this.heroWas.copy(me); T.uHero.value.set(me.x, me.y + (this.game.life ? 0 : 2), me.z, s); } else { this.heroWas = null; T.uHero.value.w = 0; } } else this.fr.value = 0;
    r.setRenderTarget(this.main); r.setClearColor(0, 1); r.clear(); r.render(this.scene, c);
    const u = this.pAO.uniforms; u.px.value.set(2 / W, 2 / H); if (!this.saver && this.q.ao) this.run(this.pAO, this.ao); else if (this.aoOff !== this.saver + this.dpr) { this.aoOff = this.saver + this.dpr; r.setRenderTarget(this.ao); r.setClearColor('#fff', 1); r.clear(); }
    const B = this.mood2, sh = this.sun.shadow, fogOn = B.fog > 0 && this.q.fog && this.saver < 2 && sh.map; if (fogOn) { const f = this.pFog.uniforms; f.tS.value = sh.map.depthTexture; f.uK.value = B.fog * Math.min(1, 46 / Math.max(20, d)) * .6; f.uGround.value = Math.max(0, U.uWater.value); f.sM.value = sh.matrix; this.run(this.pFog, this.mist); }
    let src = this.main.texture, w = W, h = H; this.pDown.uniforms.cut.value = 1; if (this.q.glow) for (const m of this.mips) { this.pDown.uniforms.tC.value = src; this.pDown.uniforms.px.value.set(1 / w, 1 / h); this.run(this.pDown, m); this.pDown.uniforms.cut.value = 0; src = m.texture; w = m.width; h = m.height; }
    if (this.q.glow) for (let i = 3; i >= 0; i--) { const q = this.pUp.uniforms; q.tC.value = i === 3 ? this.mips[4].texture : this.ups[i + 1].texture; q.tB.value = this.mips[i].texture; q.px.value.set(1 / this.mips[i + 1].width, 1 / this.mips[i + 1].height); this.run(this.pUp, this.ups[i]); }
    const sp = U.uSun.value.clone().multiplyScalar(500).add(c.position).project(c), facing = U.uSun.value.dot(c.getWorldDirection(new V())); this.pShaft.uniforms.sun.value.set(sp.x * .5 + .5, sp.y * .5 + .5); const glow = this.pShaft.uniforms.on.value = facing > .2 && !this.saver && this.q.rays && B.rays && (!fogOn || this.air) ? Math.min(1, (facing - .2) * 3) * (this.air ? Math.max(0, 1 - B.fog * 3) * (1 - this.L.g) : 1) * (1 - U.uNight.value * .7) : 0; if (glow || this.glow || rare) this.run(this.pShaft, this.shaft); this.glow = glow;
    const e = this.pEnd.uniforms; e.tB.value = this.ups[0].texture; e.px.value.set(1 / W, 1 / H); e.uExp.value = this.L.exp * B.exposure; e.uBl.value = this.q.glow ? B.bloom : 0; e.uRa.value = B.rays; e.uFg.value = fogOn ? 1 : 0; e.uT.value = this.still ? 0 : t % 7; e.uNi.value = U.uNight.value; e.uGr.value = this.taa ? 0 : 1; this.run(this.pEnd, this.taa ? this.ldr : null);
    if (this.taa) { if (!this.past[0].width) this.fresh = 1; const [a, b] = this.past; T.tP.value = a.texture; T.tC.value = this.ldr.texture; T.uNew.value = this.fresh || this.n < 3 ? 1 : 0; this.fresh = 0; this.run(this.pTime, b); this.past.reverse(); const s = this.pShow.uniforms; s.tC.value = b.texture; s.px.value.set(1 / b.width, 1 / b.height); s.uT.value = e.uT.value; this.run(this.pShow, null); T.pVP.value.copy(T.VP.value); c.projectionMatrix.copy(flat); c.projectionMatrixInverse.copy(flat).invert(); }
    const wet = this.garden?.wet?.filter(m => m.parent) || []; if (wet.length) { for (const m of wet) m.material.uniforms.tZ.value = this.main.depthTexture; const keep = c.layers.mask; c.layers.set(2); r.setRenderTarget(null); r.autoClear = false; r.render(this.scene, c); r.autoClear = true; c.layers.mask = keep; } // rain falls last: it is too quick for the pass that gathers pictures
  }
  start() {
    let last = performance.now(), avg = 16, n = 0, good = 0, tried = null; const born = last, floor = this.lite ? .4 : .55; // watches the real frame rate and gives up detail before smoothness
    const tune = ms => {
      avg += (ms - avg) * .08; this.ms = avg; if (this.fixed || ++n < 40) return; if (this.capped) { if (avg < 42) return; this.capped = false; }
      if (avg > 23) {
        if (tried && avg > tried.avg * .93 && avg < 36 && ++tried.miss > 1) { this.scale = tried.scale; this.saver = tried.saver; this.capped = true; n = 0; return; } // battery saver holds the screen at 30: less detail would not help
        tried ||= { avg, scale: this.scale, saver: this.saver, miss: 0 }; if (this.scale > floor) this.scale = Math.max(floor, this.scale * (avg > 45 ? .7 : .85)); else if (this.saver < 2) this.saver++; n = 0; good = 0;
      } else { tried = null; if (avg < 17.6 && ++good > 900 && this.scale < this.top) { this.scale = Math.min(this.top, this.scale * 1.08); good = n = 0; } }
    };
    this.top = this.scale; const loop = now => {
      this.raf = requestAnimationFrame(loop); if (document.hidden || this.paused || this.held || this.lost) { last = now; n = 0; return; }
      const slow = !this.game?.playing && now > (this.rush || 0) && (this.lazy || (this.phone && this.mode !== 'live' && now - Math.max(this.lastTouch, born) > 20000)); if ((slow || this.q.fps === 30) && now - last < 30) return; // nobody is touching it: spare the battery
      if (this.still && !this.dirty && this.w === this.canvas.clientWidth && now - last < 400) return; const ms = now - last; last = now; this.render(Math.min(.1, ms / 1000)); this.dirty = 0; if (!slow && !this.still) tune(Math.min(ms, 200)); else n = 0;
    }; this.raf = requestAnimationFrame(loop);
  }
  async portraits() { // three honest looks at the work: all of it, at eye level, and close to the middle
    const keep = { ...this.view, at: this.view.at.clone() }, out = [], was = this.still, g = this.game, me = g?.p || g?.me?.p, c = keep.at, D = keep.dist, near = me || c, list = [[c, keep.yaw, .5, D], [me ? new V(me.x, me.y + 2, me.z) : new V(c.x, Math.max(2.5, c.y * .7), c.z), keep.yaw + .9, .07, Math.max(8, D * .42)], [near, keep.yaw - .7, .16, g?.life ? Math.max(4, g.size * 5) : me ? 14 : Math.max(5, D * .25)]]; this.still = false;
    for (const [at, yaw, pitch, dist] of list) { for (const v of [this.view, this.goal]) { v.at.copy(at); Object.assign(v, { yaw, pitch, dist }); } for (let i = 0; i < 4; i++) this.render(.016); const u = this.shot(880, 560, 'image/jpeg', .8); out.push(await (await dataBlob(u))); await new Promise(r => setTimeout(r, 20)); }
    this.still = was; for (const v of [this.view, this.goal]) { v.at.copy(keep.at); Object.assign(v, { yaw: keep.yaw, pitch: keep.pitch, dist: keep.dist }); } return out; }
  shot(w = 480, h = 300, type = 'image/jpeg', q = .72) { const keep = this.insetNow, goal = this.inset; this.insetNow = { r: 0, b: 0 }; this.inset = { r: 0, b: 0 }; for (let i = 0; i < (this.taa ? 5 : 1); i++) this.render(0); this.insetNow = keep; this.inset = goal; const c = document.createElement('canvas'); c.width = w; c.height = h; const W = this.canvas.width, H = this.canvas.height, k = Math.max(w / W, h / H), sw = w / k, sh = h / k; c.getContext('2d').drawImage(this.canvas, (W - sw) / 2, (H - sh) / 2, sw, sh, 0, 0, w, h); return c.toDataURL(type, q); }
}
const dataBlob = u => { const b = atob(u.split(',')[1]), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return new Blob([a], { type: 'image/jpeg' }); };
