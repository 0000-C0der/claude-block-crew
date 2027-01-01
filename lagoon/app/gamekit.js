/* What a game is made of: Reef writes it one JSON line at a time, this reads it safely.
   A game = { game: rules, base: Fern's parts, parts: extra parts, things: coins, goals, enemies… } */
import { clean, cleanScene, places, MAT_NAMES, PROPS, PROP_BLOCKS } from './kit.js';
const num = (v, d, a, b) => { v = +v; return Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d; }, xyz = (v, d = [0, 0, 0], m = 300) => Array.isArray(v) ? [0, 1, 2].map(i => num(v[i], d[i], -m, m)) : d.slice();
const text = (v, n) => typeof v === 'string' ? v.slice(0, n) : '', name = v => typeof v === 'string' || typeof v === 'number' ? String(v).replace(/[^\w-]/g, '').slice(0, 24) : '', hex = c => /^#[0-9a-f]{6}$/i.test(c) ? c : null;
export const THINGS = ['coin', 'goal', 'checkpoint', 'key', 'button', 'shop', 'power', 'enemy', 'spawner', 'npc', 'sign'];

export function cleanGame(g = {}) {
  const s = cleanScene(g), w = g.win && typeof g.win === 'object' ? g.win : {}, win = {};
  if (w.reach) win.reach = true; for (const [k, m] of [['coins', 9999], ['seconds', 900], ['defeat', 200], ['cash', 1e6]]) if (+w[k] > 0) win[k] = Math.round(num(w[k], 1, 1, m));
  if (!Object.keys(win).length) win.reach = true;
  return { ...s, stage: s.stage === 'avatar' ? 'island' : s.stage, name: text(g.name, 50) || 'Untitled game', size: num(g.size, 24, 8, 60), goal: text(g.goal, 160), start: xyz(g.start, [0, 3, 0]), face: num(g.face, 0, -360, 360), win,
    lives: Math.round(num(g.lives, 3, 0, 20)), seconds: Math.round(num(g.seconds, 0, 0, 1800)), speed: num(g.speed, 16, 8, 40), jump: num(g.jump, 7.2, 3, 30) };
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
  if (t === 'npc') { o.name = text(j.name, 24) || 'Guide'; o.says = (Array.isArray(j.says) ? j.says : [j.says]).map(s => text(s, 160)).filter(Boolean).slice(0, 6); o.color = hex(j.color) || '#ffb15c'; }
  return o;
}
export function readGame(line) {
  line = line.trim().replace(/,$/, ''); if (line[0] !== '{') return null; let j; try { j = JSON.parse(line); } catch { return null; }
  if (j.game) return { scene: cleanGame(j.game) }; if (j.use) return { use: true }; if (j.t) { const thing = cleanThing(j); return thing && { thing }; } const part = cleanPart(j); return part && { part };
}
/* where each coin of a row or circle hangs */
export function spots(o) {
  const out = []; for (let i = 0; i < (o.n || 1); i++) { const [x, y, z] = o.at; if (o.radius) { const a = (o.sweep / (Math.abs(o.sweep) === 360 ? o.n : Math.max(1, o.n - 1)) * i + (o.start || 0)) * Math.PI / 180; out.push([x + Math.sin(a) * o.radius, y, z + Math.cos(a) * o.radius]); } else out.push(i ? [x + o.step[0] * i, y + o.step[1] * i, z + o.step[2] * i] : [x, y, z]); } return out;
}
export const special = o => o.id || o.hidden || o.hurt || o.fall || o.bounce || o.move || o.spin || o.bob;
/* plants and lamps that do something in the game become plain parts, so they can hide, move and open too */
const WHAT = ['id', 'hidden', 'solid', 'hurt', 'fall', 'bounce', 'move', 'spin', 'bob'];
export function expand(parts) {
  return parts.flatMap(o => { if (!PROPS.includes(o.p) || !special(o)) return [o]; const soft = !['tree', 'palm', 'rock', 'crystal', 'lamp'].includes(o.p), out = []; for (const m of places(o)) { const e = m.elements; for (const q of PROP_BLOCKS[o.p]?.(o.s || 1) || []) { const a = q.at || [0, 0, 0], r = clean({ ...q, at: [a[0] + e[12], a[1] + e[13], a[2] + e[14]], color: o.color && !['wood', 'metal'].includes(q.mat) ? o.color : q.color }); if (!r) continue; for (const k of WHAT) if (o[k] != null) r[k] = o[k]; if (soft) r.solid = false; out.push(r); } } return out; });
}
/* Fern's scene + what Reef wrote = one game that stands on its own */
export function assemble(raw, sketch) {
  const game = { ...raw.game }, use = raw.use && sketch; if (use) { const s = cleanScene(sketch.scene); if (s.stage !== 'avatar') { game.stage = s.stage; game.size = Math.max(game.size, s.size); } }
  return { game, base: use ? expand(sketch.parts.map(clean).filter(Boolean)) : raw.base ? raw.base.map(cleanPart).filter(Boolean) : [], parts: expand(raw.parts), things: raw.things.map(t => ({ ...t })) };
}
export function reopen(b) { // a saved game, checked again before it runs
  return { game: cleanGame({ ...b.game }), base: (b.base || []).map(cleanPart).filter(Boolean), parts: (b.parts || []).map(cleanPart).filter(Boolean), things: (b.things || []).map(cleanThing).filter(Boolean) };
}
/* how the things look: small lists of kit parts, standing at 0,0,0 */
const P = (p, at, size, color, mat = 'paint', more = {}) => ({ p, at, size, color, mat, ...more });
export const LOOKS = {
  coin: () => [P('cyl', [0, 0, 0], [1.5, .26, 1.5], '#ffc93f', 'gold', { rot: [90, 0, 0], bevel: .08 }), P('box', [0, 0, 0], [.3, .8, .32], '#ffe69a', 'neon', { bevel: .04 })],
  goal: () => [P('cyl', [0, .15, 0], [5, .3, 5], '#f4f5f2'), P('ring', [0, .34, 0], [4.4, 1, 4.4], '#7dffc8', 'neon', { r: .08 }), P('ring', [0, 3.4, 0], [5.4, 1, 5.4], '#f4f5f2', 'paint', { r: .34, rot: [90, 0, 0] }), P('ring', [0, 3.4, 0], [4.7, 1, 4.7], '#7dffc8', 'neon', { r: .09, rot: [90, 0, 0] })],
  checkpoint: () => [P('cyl', [0, .1, 0], [3, .2, 3], '#f4f5f2'), P('cyl', [0, 2.4, 0], [.16, 4.6, .16], '#aeb9b8', 'metal'), P('box', [.95, 4, 0], [1.8, 1.1, .1], '#ff8a5c', 'fabric', { bevel: .03 })],
  key: () => [P('ring', [0, .5, 0], [1, 1, 1], '#ffd35c', 'gold', { r: .13, rot: [90, 0, 0] }), P('cyl', [0, -.45, 0], [.2, 1.3, .2], '#ffd35c', 'gold'), P('box', [.25, -.9, 0], [.45, .18, .16], '#ffd35c', 'gold')],
  button: () => [P('cyl', [0, .15, 0], [2.6, .3, 2.6], '#dfe5e2', 'metal'), P('cyl', [0, .38, 0], [1.9, .3, 1.9], '#ff5f57', 'neon')],
  shop: o => [P('cyl', [0, .12, 0], [4, .24, 4], '#16323a'), P('ring', [0, .26, 0], [3.7, 1, 3.7], o.gives ? '#8fd0ff' : '#ffd35c', 'neon', { r: .07 })],
  power: o => [P('ball', [0, 0, 0], [1.3, 1.3, 1.3], { speed: '#ffd24a', jump: '#7dffc8', shield: '#7cc4ff', magnet: '#ff8ad0' }[o.kind], 'neon'), P('ring', [0, 0, 0], [2, 1, 2], '#f4f5f2', 'metal', { r: .07, rot: [20, 0, 15] })],
  sign: () => [P('cyl', [0, 1.1, 0], [.24, 2.2, .24], '#8d6a4a', 'wood'), P('box', [0, 2.6, 0], [3.4, 1.5, .22], '#b98a5e', 'wood', { bevel: .07 })],
  enemy: o => { const s = o.size / 2, e = [P('ball', [.3 * s, 1.15 * s, .78 * s], [.42 * s, .5 * s, .3 * s], '#ffffff', 'plastic', { mirror: 'x' }), P('ball', [.28 * s, 1.1 * s, .92 * s], [.2 * s, .26 * s, .14 * s], '#101418', 'rubber', { mirror: 'x' }), P('box', [.34 * s, 1.55 * s, .8 * s], [.56 * s, .12 * s, .16 * s], '#241433', 'rubber', { mirror: 'x', rot: [0, 0, 18] })];
    return [P('ball', [0, s, 0], [2 * s, 1.9 * s, 2 * s], o.color), ...e, ...(o.kind === 'fly' ? [P('plate', [.8 * s, 1.2 * s, -.2 * s], [1, 1, 1], '#f2eaff', 'glass', { mirror: 'x', depth: .06, outline: [[0, 0], [1.5 * s, .9 * s], [1.7 * s, .2 * s], [1.1 * s, -.3 * s]] })] : [P('ball', [.5 * s, .14 * s, .1 * s], [.7 * s, .36 * s, .9 * s], '#241433', 'rubber', { mirror: 'x' })]), ...(o.kind === 'chase' ? [P('cone', [.5 * s, 2 * s, 0], [.4 * s, .7 * s, .4 * s], '#ffd35c', 'gold', { mirror: 'x', rot: [0, 0, -20] })] : [])]; },
  spawner: () => [P('cyl', [0, .1, 0], [4, .2, 4], '#241433', 'stone'), P('ring', [0, .24, 0], [3.4, 1, 3.4], '#c27bff', 'neon', { r: .09 })],
};
/* a blocky little person: pieces that swing have their joint at 0,0,0 */
export const PERSON = color => { const skin = '#f3cfae', dark = '#25333a'; return {
  torso: [P('box', [0, 3, 0], [2, 2, 1], color, 'plastic', { bevel: .12 }), P('box', [0, 2.12, 0], [2.04, .22, 1.04], dark, 'rubber', { bevel: .04 })], head: [P('cyl', [0, .62, 0], [1.28, 1.22, 1.28], skin, 'plastic', { bevel: .24 }), P('ball', [.22, .7, .6], [.15, .24, .1], '#151b1e', 'rubber', { mirror: 'x' }), P('ring', [0, .5, .57], [.5, 1, .5], '#151b1e', 'rubber', { r: .035, arc: 180, rot: [-90, 0, 0] }), P('cyl', [0, 1.16, 0], [1.36, .3, 1.36], dark, 'fabric', { bevel: .1 })],
  arm: [P('box', [0, -.85, 0], [.96, 1.9, .98], color, 'plastic', { bevel: .12 }), P('box', [0, -1.72, 0], [.9, .5, .92], skin, 'plastic', { bevel: .14 })], leg: [P('box', [0, -.8, 0], [.96, 1.7, .98], '#3c5866', 'plastic', { bevel: .1 }), P('box', [0, -1.78, .08], [.98, .44, 1.16], '#f4f5f2', 'plastic', { bevel: .1 })] }; };

/* ---------- what Reef is told about the format ---------- */
export const GAME_GUIDE = `The block opens with \`\`\`game and closes with \`\`\`. Every line is one complete JSON object. No comments, no arrays around it.
Line 1, the rules: {"game":{"name":"Short name","goal":"One sentence the player reads first","stage":"island","time":"morning","waves":0.35,"plants":0.5,"size":28,"start":[0,3,20],"face":180,"win":{"coins":20,"reach":true},"lives":3,"seconds":0,"speed":16,"jump":7.2}}
stage: island (grass at y=0, sea below) | deck (sea at y=-0.9, no ground) | sea (sea at y=0, no ground) | meadow | canyon | snow (dry land at y=0). Falling in the sea costs a life. size 8 to 60 = radius of the flat ground.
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
mat: ${MAT_NAMES.join(', ')}. color is "#rrggbb".`;
