/* What a game is made of: Reef writes it one JSON line at a time, this reads it safely.
   A game = { game: rules, base: Fern's parts, parts: extra parts, things: coins, goals, enemies… } */
import { clean, cleanScene, places, MAT_NAMES, MOOD, PROPS, PROP_BLOCKS, roomFor } from './kit.js';
import { CARS } from './road.js';
import { cleanAnimal, kindOf, FAUNA_NAMES, flies } from './fauna.js';
const num = (v, d, a, b) => { v = +v; return Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d; }, xyz = (v, d = [0, 0, 0], m = 300) => Array.isArray(v) ? [0, 1, 2].map(i => num(v[i], d[i], -m, m)) : d.slice();
const text = (v, n) => typeof v === 'string' ? v.slice(0, n) : '', name = v => typeof v === 'string' || typeof v === 'number' ? String(v).replace(/[^\w-]/g, '').slice(0, 24) : '', hex = c => /^#[0-9a-f]{6}$/i.test(c) ? c : null;
export const THINGS = ['coin', 'goal', 'checkpoint', 'key', 'button', 'shop', 'power', 'enemy', 'spawner', 'npc', 'sign', 'gate', 'zone', 'spot'];

const hero = h => { if (typeof h === 'string') h = { kind: h }; if (!h || !kindOf(h.kind)) return null; const o = cleanAnimal(h, { s: num(h.s, 1, .3, 5), color: hex(h.color), mat: 'paint' }); delete o.mat; delete o.pose; delete o.roam; if (flies(o.kind)) o.fly = true; if (h.fresh === true) o.fresh = true; o.about = text(h.about, 300); o.name = text(h.name, 24); return o; };
export function cleanGame(g = {}) {
  if (g.ride === 'watch') { const s = cleanScene(g); return { ...s, ride: 'watch', hero: hero(g.hero) || hero({ kind: 'hummingbird' }), stage: s.stage === 'avatar' ? 'jungle' : s.stage, name: text(g.name, 50) || 'A small life', size: num(g.size, 34, 14, 90), goal: text(g.goal, 160), start: xyz(g.start, [0, 4, 0]), face: num(g.face, 0, -360, 360), win: {}, lives: 0, seconds: 0, speed: 16, jump: 7.2 }; }
  const s = cleanScene(g), w = g.win && typeof g.win === 'object' ? g.win : {}, win = {};
  if (w.reach) win.reach = true; for (const [k, m] of [['coins', 9999], ['seconds', 900], ['defeat', 200], ['cash', 1e6], ['laps', 20], ['drift', 1e6]]) if (+w[k] > 0) win[k] = Math.round(num(w[k], 1, 1, m));
  if (!Object.keys(win).length) win.reach = true;
  const car = g.ride === 'car' || !!win.laps || !!win.drift, c = g.car && typeof g.car === 'object' ? g.car : {};
  return { ...s, ...(car ? { ride: 'car', view: ['top', 'tilt', 'first'].includes(g.view) ? g.view : 'chase', ...(['low', 'high'].includes(g.traffic) ? { traffic: g.traffic } : {}), car: { style: CARS.includes(c.style) ? c.style : 'coupe', trim: hex(c.trim) || '#16212a', grip: num(c.grip, .35, 0, 1) } } : { ...(hero(g.hero) ? { hero: hero(g.hero) } : {}), ...(g.view === 'first' ? { view: 'first' } : {}) }), stage: s.stage === 'avatar' ? 'island' : s.stage, name: text(g.name, 50) || 'Untitled game', size: num(g.size, car ? 60 : 24, 8, 125), goal: text(g.goal, 160), start: xyz(g.start, [0, 3, 0]), face: num(g.face, 0, -360, 360), win,
    lives: Math.round(num(g.lives, car ? 0 : 3, 0, 20)), seconds: Math.round(num(g.seconds, 0, 0, 1800)), speed: car ? num(g.speed, 70, 30, 120) : num(g.speed, 16, 8, 40), jump: num(g.jump, 7.2, 3, 30) };
}
export function cleanPart(j) { // one of Fern's parts, with what it does in the game
  const o = clean(j); if (!o) return null; if (name(j.id)) o.id = name(j.id); if (j.hidden) o.hidden = true; if (j.solid === false) o.solid = false; if (j.hurt) o.hurt = true; if (j.fall) o.fall = true; if (j.bounce) o.bounce = num(j.bounce === true ? 18 : j.bounce, 18, 4, 90);
  if (j.move && typeof j.move === 'object') { o.move = { to: xyz(j.move.to, [0, 0, 0], 120), time: num(j.move.time, 5, 1, 60) }; if (o.mirror) delete o.mirror; } return o;
}
export function cleanThing(j) {
  if (!THINGS.includes(j.t)) return null; const o = { t: j.t, at: xyz(j.at) }, t = j.t;
  if (t === 'coin') { o.worth = Math.round(num(j.worth, 1, 1, 1000)); if (j.n > 1) { o.n = Math.round(num(j.n, 1, 1, 60)); if (j.radius) { o.radius = num(j.radius, 3, .5, 120); o.sweep = num(j.sweep, 360, -360, 360); o.start = num(j.start, 0, -360, 360); } else o.step = xyz(j.step, [2, 0, 0], 60); } }
  if (t === 'key' || t === 'button' || t === 'shop') o.opens = name(j.opens); if (t === 'button' || t === 'shop' || t === 'sign' || t === 'key') o.text = text(j.text, 90);
  if (t === 'shop') { o.cost = Math.round(num(j.cost, 10, 0, 1e6)); if (['speed', 'jump', 'income'].includes(j.gives)) { o.gives = j.gives; o.amount = num(j.amount, j.gives === 'income' ? 1 : 1.25, .1, 1000); } }
  if (t === 'power') { o.kind = ['speed', 'jump', 'shield', 'magnet'].includes(j.kind) ? j.kind : 'speed'; o.seconds = num(j.seconds, 8, 2, 60); }
  if (t === 'enemy' || t === 'spawner') { o.kind = ['walk', 'chase', 'fly'].includes(j.kind) ? j.kind : 'walk'; o.speed = num(j.speed, 6, 1, 24); o.size = num(j.size, 2, 1, 7); o.to = xyz(j.to, [8, 0, 0], 120); o.color = hex(j.color) || '#8a4fd0'; }
  if (t === 'spawner') { o.every = num(j.every, 6, 1.5, 60); o.max = Math.round(num(j.max, 4, 1, 10)); }
  if (t === 'gate') { o.face = num(j.face, 0, -360, 360); o.wide = num(j.wide, 18, 6, 60); }
  if (t === 'zone') { o.size = [num(j.size?.[0], 16, 4, 80), num(j.size?.[1], 24, 4, 80)]; o.face = num(j.face, 0, -360, 360); o.times = num(j.times, 2, 1, 5); o.color = hex(j.color) || '#ffc93f'; }
  if (t === 'spot') { o.kind = ['food', 'water', 'nest', 'art', 'perch', 'play', 'curio'].includes(j.kind) ? j.kind : 'curio'; o.name = text(j.name, 40); if (j.topic) o.topic = text(j.topic, 40).toLowerCase(); }
  if (t === 'npc') { o.name = text(j.name, 24) || 'Guide'; o.says = (Array.isArray(j.says) ? j.says : [j.says]).map(s => text(s, 160)).filter(Boolean).slice(0, 6); o.color = hex(j.color) || '#ffb15c'; }
  return o;
}
export function readGame(line) {
  line = line.trim().replace(/,$/, ''); if (line[0] !== '{') return null; let j; try { j = JSON.parse(line); } catch { return null; }
  if (j.game) return { scene: cleanGame(j.game) }; if (j.use) return { use: true }; if (j.t) { const thing = cleanThing(j); return thing && { thing }; } const part = cleanPart(j); return part && { part };
}
/* the repairs after a look at the pictures: {"del":[3,4]}, {"set":7,"with":{part}}, {"scene":{...}}, {"note":"..."} or a new part */
export function readFix(text, n, game) { const f = { del: [], set: [], add: [], scene: null, note: '', n: 0 }; for (let l of String(text).split('\n')) { l = l.trim().replace(/,$/, ''); if (l[0] !== '{') continue; let j; try { j = JSON.parse(l); } catch { continue; } const ok = i => Number.isInteger(i) && i >= 0 && i < n; if (typeof j.note === 'string') f.note = j.note.slice(0, 240); else if (Array.isArray(j.del)) f.del.push(...j.del.filter(ok).slice(0, 80)); else if (ok(j.set) && j.with) { const o = game ? cleanPart(j.with) : clean(j.with); if (o) f.set.push([j.set, o]); } else if (j.scene && typeof j.scene === 'object') f.scene = cleanScene(j.scene) && Object.fromEntries(Object.entries(cleanScene(j.scene)).filter(([k]) => j.scene[k] != null)); else if (j.p && f.add.length < 60) { const o = game ? cleanPart(j) : clean(j); if (o) f.add.push(o); } } f.n = f.del.length + f.set.length + f.add.length + (f.scene ? 1 : 0); return f; }
/* where each coin of a row or circle hangs */
export function spots(o) {
  const out = []; for (let i = 0; i < (o.n || 1); i++) { const [x, y, z] = o.at; if (o.radius) { const a = (o.sweep / (Math.abs(o.sweep) === 360 ? o.n : Math.max(1, o.n - 1)) * i + (o.start || 0)) * Math.PI / 180; out.push([x + Math.sin(a) * o.radius, y, z + Math.cos(a) * o.radius]); } else out.push(i ? [x + o.step[0] * i, y + o.step[1] * i, z + o.step[2] * i] : [x, y, z]); } return out;
}
export const special = o => o.id || o.hidden || o.hurt || o.fall || o.bounce || o.move || o.spin || o.bob;
/* plants and lamps that do something in the game become plain parts, so they can hide, move and open too */
const WHAT = ['id', 'hidden', 'solid', 'hurt', 'fall', 'bounce', 'move', 'spin', 'bob'];
export function expand(parts) {
  return parts.flatMap(o => { if (!PROPS.includes(o.p) || o.p === 'sound' || o.p === 'car' || o.p === 'swarm' || o.p === 'animal' || !special(o)) return [o]; const soft = !['tree', 'palm', 'rock', 'crystal', 'lamp'].includes(o.p), out = []; for (const m of places(o)) { const e = m.elements; for (const q of PROP_BLOCKS[o.p]?.(o.s || 1) || []) { const a = q.at || [0, 0, 0], r = clean({ ...q, at: [a[0] + e[12], a[1] + e[13], a[2] + e[14]], color: o.color && !['wood', 'metal'].includes(q.mat) ? o.color : q.color }); if (!r) continue; for (const k of WHAT) if (o[k] != null) r[k] = o[k]; if (soft) r.solid = false; out.push(r); } } return out; });
}
/* Fern's scene + what Reef wrote = one game that stands on its own */
/* what was plainly asked for wins over what was written: nobody turns "only watch" into a coin hunt */
export const ONLY_WATCH = /WATCH ONLY|\b(?:only|just|simply)\s+(?:want\s+to\s+|wanna\s+)?watch|(?:don'?t|dont|do not|not)\s+(?:want\s+to\s+)?(?:be\s+able\s+[ty]o\s+)?(?:play|control|steer|walk\s+around)\b[^.]{0,40}\b(?:him|her|it|them|animal|as|being)|\bis\s+(?:to\s+)?watch\b|nur\s+(?:zu)?(?:schauen|sehen|gucken)/i;
export function honour(raw, words) { const g = raw.game, w = String(words || ''); if (!g || !w) return raw; if (g.ride !== 'watch' && ONLY_WATCH.test(w)) { const kind = g.hero?.kind || (w.toLowerCase().match(/[a-zäöü]+/g) || []).map(x => kindOf(x) || kindOf(x.replace(/s$/, ''))).find(Boolean); raw.game = cleanGame({ ...g, ride: 'watch', goal: '', hero: { name: g.name, ...(g.hero || {}), kind } }); raw.things = raw.things.filter(t => t.t === 'spot'); raw.parts = raw.parts.filter(o => !o.hurt); }
  else if (g.ride === 'car') { const no = /\b(?:no|without)\s+(?:other\s+)?(?:AI\s+)?(?:traffic|cars)\b/i.test(w); if (!g.traffic && !no && /\btraffic\b|other cars on the road/i.test(w)) g.traffic = /\b(?:high|heavy|dense|busy)\b[^.]{0,24}traffic/i.test(w) ? 'high' : 'low'; } if (g.ride !== 'watch' && g.view !== 'first' && /first[- ]?person|ego[- ]?perspektive/i.test(w)) g.view = 'first'; return raw; }
export function assemble(raw, sketch) {
  if (raw.game.ride === 'watch') raw.things = raw.things.filter(t => t.t === 'spot');
  const game = { ...raw.game }, use = raw.use && sketch; if (use) { const s = cleanScene(sketch.scene); if (s.stage !== 'avatar') { game.stage = s.stage; game.size = Math.max(game.size, s.size); } for (const k in MOOD) if (game[k] == null && s[k] != null) game[k] = s[k]; }
  const near = [...(use ? sketch.parts : raw.base || []), ...raw.parts].map(o => o.p === 'road' ? clean(o) : null).filter(Boolean); if (near.length) game.size = roomFor(game.size, near);
  return { game, base: use ? expand(sketch.parts.map(clean).filter(Boolean)) : raw.base ? raw.base.map(cleanPart).filter(Boolean) : [], parts: expand(raw.parts), things: raw.things.map(t => ({ ...t })) };
}
export function reopen(b) { // a saved game, checked again before it runs
  return { game: cleanGame({ ...b.game }), base: (b.base || []).map(cleanPart).filter(Boolean), parts: (b.parts || []).map(cleanPart).filter(Boolean), things: (b.things || []).map(cleanThing).filter(Boolean) };
}
/* how the things look: small lists of kit parts, standing at 0,0,0 */
const P = (p, at, size, color, mat = 'paint', more = {}) => ({ p, at, size, color, mat, ...more });
export const LOOKS = {
  spot: () => [],
  coin: () => [P('cyl', [0, 0, 0], [1.5, .26, 1.5], '#ffc93f', 'gold', { rot: [90, 0, 0], bevel: .08 }), P('box', [0, 0, 0], [.3, .8, .32], '#fff0b8', 'gold', { bevel: .04 })],
  goal: () => [P('cyl', [0, .15, 0], [5, .3, 5], '#f4f5f2'), P('ring', [0, .34, 0], [4.4, 1, 4.4], '#3f9b78', 'plastic', { r: .1 }), P('ring', [0, 3.4, 0], [5.4, 1, 5.4], '#f4f5f2', 'paint', { r: .34, rot: [90, 0, 0] }), P('ring', [0, 3.4, 0], [4.7, 1, 4.7], '#3f9b78', 'plastic', { r: .12, rot: [90, 0, 0] })],
  checkpoint: () => [P('cyl', [0, .1, 0], [3, .2, 3], '#f4f5f2'), P('cyl', [0, 2.4, 0], [.16, 4.6, .16], '#aeb9b8', 'metal'), P('box', [.95, 4, 0], [1.8, 1.1, .1], '#ff8a5c', 'fabric', { bevel: .03 })],
  key: () => [P('ring', [0, .5, 0], [1, 1, 1], '#ffd35c', 'gold', { r: .13, rot: [90, 0, 0] }), P('cyl', [0, -.45, 0], [.2, 1.3, .2], '#ffd35c', 'gold'), P('box', [.25, -.9, 0], [.45, .18, .16], '#ffd35c', 'gold')],
  button: () => [P('cyl', [0, .15, 0], [2.6, .3, 2.6], '#dfe5e2', 'metal'), P('cyl', [0, .38, 0], [1.9, .3, 1.9], '#d8433b', 'plastic')],
  shop: o => [P('cyl', [0, .12, 0], [4, .24, 4], '#16323a'), P('ring', [0, .26, 0], [3.7, 1, 3.7], o.gives ? '#4f93c9' : '#d9a63a', 'metal', { r: .1 })],
  power: o => [P('ball', [0, 0, 0], [1.3, 1.3, 1.3], { speed: '#ffd24a', jump: '#7dffc8', shield: '#7cc4ff', magnet: '#ff8ad0' }[o.kind], 'glass2'), P('ring', [0, 0, 0], [2, 1, 2], '#f4f5f2', 'metal', { r: .07, rot: [20, 0, 15] })],
  sign: () => [P('cyl', [0, 1.1, 0], [.24, 2.2, .24], '#8d6a4a', 'wood'), P('box', [0, 2.6, 0], [3.4, 1.5, .22], '#b98a5e', 'wood', { bevel: .07 })],
  enemy: o => { const s = o.size / 2, e = [P('ball', [.3 * s, 1.15 * s, .78 * s], [.42 * s, .5 * s, .3 * s], '#ffffff', 'plastic', { mirror: 'x' }), P('ball', [.28 * s, 1.1 * s, .92 * s], [.2 * s, .26 * s, .14 * s], '#101418', 'rubber', { mirror: 'x' }), P('box', [.34 * s, 1.55 * s, .8 * s], [.56 * s, .12 * s, .16 * s], '#241433', 'rubber', { mirror: 'x', rot: [0, 0, 18] })];
    return [P('ball', [0, s, 0], [2 * s, 1.9 * s, 2 * s], o.color), ...e, ...(o.kind === 'fly' ? [P('plate', [.8 * s, 1.2 * s, -.2 * s], [1, 1, 1], '#f2eaff', 'glass', { mirror: 'x', depth: .06, outline: [[0, 0], [1.5 * s, .9 * s], [1.7 * s, .2 * s], [1.1 * s, -.3 * s]] })] : [P('ball', [.5 * s, .14 * s, .1 * s], [.7 * s, .36 * s, .9 * s], '#241433', 'rubber', { mirror: 'x' })]), ...(o.kind === 'chase' ? [P('cone', [.5 * s, 2 * s, 0], [.4 * s, .7 * s, .4 * s], '#ffd35c', 'gold', { mirror: 'x', rot: [0, 0, -20] })] : [])]; },
  gate: o => { const h = o.wide / 2 + 1.3, c = o.first ? '#f4f5f2' : '#3f9be8', posts = [1, -1].map(s => P('cyl', [h * s, 4.2, 0], [.55, 8.4, .55], '#dfe5e2', 'metal')); return [...posts, P('box', [0, 8.2, 0], [o.wide + 3.4, 1.5, .5], c, 'plastic', { bevel: .14 }), ...(o.first ? Array.from({ length: Math.min(40, Math.round(o.wide / 1.1)) }, (_, i) => P('box', [(i - (Math.round(o.wide / 1.1) - 1) / 2) * 1.1, i % 2 ? 8.5 : 7.9, 0], [.55, .55, .56], '#16212a', 'plastic', { bevel: .02 })) : [P('box', [0, 8.2, 0], [o.wide * .5, .28, .58], '#f4f5f2', 'plastic', { bevel: .03 })]), ...[1, -1].map(s => P('cyl', [h * s, .3, 0], [1.5, .6, 1.5], '#16212a', 'rubber'))]; },
  zone: o => { const [w, d] = o.size, y = .11, s = (x, z, a, b) => P('box', [x, y, z], [a, .05, b], o.color, 'asphalt', { bevel: 0 }); return [s(0, d / 2, w, .5), s(0, -d / 2, w, .5), s(w / 2, 0, .5, d - .5), s(-w / 2, 0, .5, d - .5), ...[-1, 0, 1].flatMap(i => [1, -1].map(k => P('box', [k * 1.05, y, i * d / 4], [3, .05, .6], o.color, 'asphalt', { bevel: 0, rot: [0, 45 * k, 0] })))]; },
  spawner: () => [P('cyl', [0, .1, 0], [4, .2, 4], '#241433', 'stone'), P('ring', [0, .24, 0], [3.4, 1, 3.4], '#7d4bb0', 'metal', { r: .12 })],
};
/* a blocky little person: pieces that swing have their joint at 0,0,0 */
export const PERSON = color => { const skin = '#f3cfae', dark = '#25333a'; return {
  torso: [P('box', [0, 3, 0], [2, 2, 1], color, 'plastic', { bevel: .12 }), P('box', [0, 2.12, 0], [2.04, .22, 1.04], dark, 'rubber', { bevel: .04 })], head: [P('cyl', [0, .62, 0], [1.28, 1.22, 1.28], skin, 'plastic', { bevel: .24 }), P('ball', [.22, .7, .6], [.15, .24, .1], '#151b1e', 'rubber', { mirror: 'x' }), P('ring', [0, .5, .57], [.5, 1, .5], '#151b1e', 'rubber', { r: .035, arc: 180, rot: [-90, 0, 0] }), P('cyl', [0, 1.16, 0], [1.36, .3, 1.36], dark, 'fabric', { bevel: .1 })],
  arm: [P('box', [0, -.85, 0], [.96, 1.9, .98], color, 'plastic', { bevel: .12 }), P('box', [0, -1.72, 0], [.9, .5, .92], skin, 'plastic', { bevel: .14 })], leg: [P('box', [0, -.8, 0], [.96, 1.7, .98], '#3c5866', 'plastic', { bevel: .1 }), P('box', [0, -1.78, .08], [.98, .44, 1.16], '#f4f5f2', 'plastic', { bevel: .1 })] }; };

/* ---------- what Reef is told about the format ---------- */
export const GAME_GUIDE = `The block opens with \`\`\`game and closes with \`\`\`. Every line is one complete JSON object. No comments, no arrays around it.
Line 1, the rules: {"game":{"name":"Short name","goal":"One sentence the player reads first","stage":"island","time":"morning","waves":0.35,"plants":0.5,"size":28,"start":[0,3,20],"face":180,"win":{"coins":20,"reach":true},"lives":3,"seconds":0,"speed":16,"jump":7.2}}
stage: jungle (dense rainforest, land at y=0) | island (grass at y=0, sea below) | deck (sea at y=-0.9, no ground) | sea (sea at y=0, no ground) | meadow | canyon | snow (dry land at y=0). Falling in the sea costs a life. size 8 to 60 = radius of the flat ground.
start = where the player's feet begin; face = degrees they look (0 looks to +z, 180 to -z). lives 0 = endless. seconds = time limit, 0 = none.
win: every condition listed must be met. "reach":true (touch the goal), "coins":n (collected), "seconds":n (survive that long), "defeat":n (jump on enemies), "cash":n (own that much at once).
Line 2: {"use":"fern"} puts Fern's scene in, exactly where she built it. It is solid. Never repeat her parts.
Then extra parts, written like Fern's ("p", "at" = centre, "size", "rot", "color", "mat", "n"+"step" or "n"+"radius", "bevel", "panels"), and any part may also have:
"move":{"to":[0,6,0],"time":5} glides there and back (players ride along) | "hurt":true (spikes, lava, lasers) | "bounce":20 throws the player that many studs up | "fall":true drops shortly after being stepped on and comes back | "spin":[0,40,0] | "id":"gate1" gives it a name | "hidden":true is not there until opened | "solid":false for decoration.
Opening a name makes its hidden parts appear and its visible parts vanish, so one id works for doors, bridges and whole shop upgrades.
Things, "at" = where they stand or hang (coins hang 2 studs above the floor):
{"t":"coin","at":[0,2,0],"n":5,"step":[3,0,0],"worth":1} (or "n" with "radius") | {"t":"goal","at":[..]} | {"t":"checkpoint","at":[..]} | {"t":"key","at":[..],"opens":"gate1"} | {"t":"button","at":[..],"opens":"bridge","text":"Lower the bridge"}
{"t":"shop","at":[..],"cost":25,"opens":"roof","text":"Buy the roof"} or "gives":"income" with "amount":2 (coins per second), "gives":"speed" or "jump" with "amount":1.3
{"t":"power","at":[..],"kind":"speed","seconds":8} (speed, jump, shield, magnet) | {"t":"enemy","at":[..],"kind":"walk","to":[8,0,0],"speed":6,"size":2,"color":"#8a4fd0"} (walk and fly patrol to that offset, chase hunts nearby players; jump on top to beat it) | {"t":"spawner","at":[..],"kind":"chase","every":6,"max":4}
{"t":"npc","at":[..],"name":"Mira","says":["Hi!","The key is in the cave."],"color":"#ffb15c"} | {"t":"sign","at":[..],"text":"This way up"}
mat: ${MAT_NAMES.join(', ')}. color is "#rrggbb".

CAR GAMES. Whenever they ask for cars, driving, racing, karts or drifting, the player IS a real drivable car. Never make that a game on foot. In line 1 write:
{"game":{"name":"Night Shift Drift","goal":"Drift for 6000 points before the time runs out","ride":"car","view":"chase","car":{"style":"coupe","trim":"#16212a","grip":0.3},"stage":"meadow","time":"sunset","size":80,"start":[0,0,40],"face":90,"win":{"drift":6000},"seconds":120,"speed":70,"lives":0}}
"ride":"car" turns the player into a car with an engine, steering, a handbrake, sliding, tyre smoke and skid marks. style: ${CARS.join(', ')}. grip 0 (ice, endless slides) to 1 (sticks to the road), 0.3 is good for drifting, 0.8 for clean racing. speed 30 to 120 studs per second, 70 is normal.
"view":"chase" (behind the car), "tilt" (bird's-eye, leaning: high above and looking down at an angle; use it whenever they say birdseye or from above) or "top" (flat, straight down: only when they say straight down or top-down). Players can switch with a button.
win for cars: "laps":3 | "drift":6000 (points: about 1000 for one long good slide) | also "coins", "reach", "seconds", "defeat" (drive over enemies).
The road: {"p":"road","path":[[x,z],[x,z],...],"wide":18,"closed":true,"wall":"barrier"} is one smooth strip of asphalt with painted lines, kerbs and barriers on both sides, curved through your points. 6 to 14 points, wide 16 to 26, corners at least 20 apart, parts of the track at least 40 apart from each other. Use [x,y,z] points for hills and bridges (y at least 9 over another road). "wall": barrier | tyres | rail | none. "wallColor", "kerbColor", "kerb":false, "lines":false, "start":true paints the chequered line at the first point. If Fern already built a road, use hers and never lay another on top. NEVER build a road from boxes, rings or neon strips, and never put glowing slabs, lava or "hot" patches on it.
Things for cars: {"t":"gate","at":[x,0,z],"face":90,"wide":18} laps run through all gates in the order you write them, the first one is start and finish (4 to 8 of them, on the road; leave them out and the app places them on the road by itself) | {"t":"zone","at":[x,0,z],"size":[18,30],"face":90,"times":2} a painted drift zone that multiplies points | coins on the road in rows | {"t":"power","kind":"speed"} is nitro | {"p":"wedge"} ramps at least 10 wide and at most 3 high | "bounce" pads | {"p":"car","at":[x,0,z],"rot":[0,90,0],"style":"hatch","color":"#3f9be8"} parked cars beside the road | cones: {"p":"cone","solid":false}.
In car games leave out checkpoints, keys, shops and jumping puzzles unless they ask. An open lot is fine too: keep it at least 50 across, flat and nearly empty, with things to slide around. Keep everything that is not road, coin, gate or ramp off the driving line.

WATCHING A LIFE. When they want to watch a creature that lives by itself (it has its own mind, will, nest, hobbies; "I only want to watch", "not control it", a pet world, an ant farm, a terrarium), nobody plays it. Write line 1 like this and nothing about winning:
{"game":{"name":"Kolibri","ride":"watch","hero":{"kind":"hummingbird","name":"Kolibri","s":1,"about":"one sentence about where it comes from"},"stage":"jungle","time":"morning","size":36,"plants":0.9,"start":[0,5,4]}}
The app then gives it needs, moods, tastes that start from nothing, memories, a nest it builds, paintings, and things it adds itself. People follow it, fly a drone, look through its eyes, talk to it and give it presents. You only furnish the world: {"use":"fern"}, more plants and animals, and places it may find: {"t":"spot","at":[x,y,z],"kind":"food","name":"the red orchids","topic":"orchids"} kinds: food, water, nest (one, on a branch, trunk or rock 3 to 6 high for birds, on the ground for others), art (one open place for its easel, 4 studs clear), perch, play, curio (anything odd worth wondering about). 6 to 14 spots, all within size. NO coins, goals, enemies, lives, timers, shops or checkpoints, ever. Never decide its tastes or hobbies for it.
ANIMALS AS THE PLAYER. When the player should BE an animal in a normal game, add "hero":{"kind":"fox","s":1.3,"color":"#c8622a"} to line 1. Birds and insects can fly by holding jump. Without "hero" the player is a blocky person: use that only when they want a person. kinds: ${FAUNA_NAMES.join(', ')}.
"view":"first" shows a game on foot or in a car through the player's own eyes. "traffic":"low" or "high" puts other cars on the road, driving by themselves.

LOOKS you may use on any part: "rough" 0-1 and "metal" 0-1 (roughness), "bump" 0-3 (fine relief, like a normal map), "noise" 0-1 (weathered, uneven colour from procedural noise), "sss" 0-1 (light shining through: wax, leaves, jelly, skin), "rim" 0-1 (faint edge light, rarely needed), "glow" 0-3, "reflect" 0-1 (flat floors at one height become real mirrors: wet streets, polished halls). On line 1: "fog" 0-1 (volumetric mist with light beams), "bloom" 0-2.5, "rays" 0-2, "soft" 0-1 (softer sun shadows), "exposure" 0.5-1.7. Leave them out for the normal look.
Living swarms: {"p":"swarm","kind":"birds","at":[0,18,0],"radius":25,"count":60,"speed":1} kinds: birds, bats, butterflies, bees, fish (under water), fireflies, petals, leaves, rain, snow, embers, dust. "at" is the middle of the swarm.`;
