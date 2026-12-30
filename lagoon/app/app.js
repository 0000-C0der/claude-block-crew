/* The app around the world: chats, notes, sketches, who is here. */
import { AGENTS, prompt } from './agents.js';
const $ = id => document.getElementById(id), el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k != null)); return e; };
const mem = { get(k, d) { try { return JSON.parse(localStorage.getItem('lagoon.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('lagoon.' + k, JSON.stringify(v)); } catch {} } };
const COLORS = ['#ffc9b3', '#c4ebc4', '#ffe39a', '#b8e3f2', '#f6c6dc', '#d9d3f5'], ICONS = {
  home: '<path d="M4 11.5L12 5l8 6.5"/><path d="M6.5 10v9h11v-9"/>', sol: '<circle cx="12" cy="12" r="4"/><path d="M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2M6 6l1.4 1.4M16.6 16.6L18 18M18 6l-1.4 1.4M7.4 16.6L6 18"/>',
  fern: '<path d="M12 20v-8"/><path d="M12 13c0-4 2.500-7 7.500-7 0 4.500-3 7-7.500 7z"/><path d="M12 15c0-3-2-5.500-6.500-5.500C5.500 13 8 15 12 15z"/>', notes: '<path d="M5 5h14v9l-5 5H5z"/><path d="M14 19v-5h5M8.500 9.500h7M8.500 13h3"/>', sketches: '<path d="M12 4l7.500 4v8L12 20l-7.500-4V8z"/><path d="M4.500 8L12 12l7.500-4M12 12v8"/>' };
const TABS = [['home', 'Lagoon'], ['sol', 'Sol'], ['fern', 'Fern'], ['notes', 'Notes'], ['sketches', 'Sketches']];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, narrow = () => innerWidth <= 820;

const S = { me: null, people: {}, chat: { sol: [], fern: [] }, limit: { sol: 60, fern: 60 }, full: {}, notes: [], sketches: [], builds: new Map(), live: {}, view: 'home', open: null, seen: mem.get('seen', {}), ready: {} };
let db = null, room = null, downloads = null, sample, world = null, kit = null; const kitReady = import('./kit.js').then(k => kit = k).catch(e => console.error(e));
const nameOf = id => AGENTS[id]?.name || S.people[id]?.name || (id === S.me ? 'You' : 'Someone'), colorOf = id => S.people[id]?.color || '#d9efe0';
let toastT; function toast(text, label, act) { const t = $('toast'); t.textContent = text; if (label) t.append(el('button', { textContent: label, onclick: () => { t.className = ''; act(); } })); t.className = 'on'; clearTimeout(toastT); toastT = setTimeout(() => t.className = '', label ? 7000 : 4200); }
const ago = t => { const m = (Date.now() - t) / 6e4; return m < 1 ? 'just now' : m < 60 ? `${m | 0} min ago` : m < 1440 ? `${m / 60 | 0} h ago` : new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }); };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/* ---------- saving: the shared database, or this visit only when there is none ---------- */
const local = {}, hear = {};
const fold = name => { const list = [...(local[name] || new Map())].map(([id, d]) => ({ id, ...d })); hear[name]?.(list); };
async function put(path, data, how = 'set') {
  const [c, id] = path.split('/');
  if (!db) { const m = local[c] ||= new Map(); if (how === 'delete') m.delete(id); else m.set(id, how === 'update' ? { ...m.get(id), ...data } : data); fold(c); return true; }
  try { await (how === 'delete' ? db.doc(path).delete() : db.doc(path)[how](data)); return true; }
  catch (e) { console.warn('save', path, e.code, e.message); toast(e.code === 'invalid_argument' ? 'This link is view-only for you. Ask the owner to make you an Editor under Share.' : e.code === 'quota_exceeded' ? 'The studio is full. Delete some old sketches first.' : 'That did not save. Check your connection and try again.'); return false; }
}
async function load(path) { const [c, id] = path.split('/'); if (!db) return local[c]?.get(id); const s = await db.doc(path).get(); return s.exists ? s.data() : null; }
const stops = {};
function listen(name, q, fn) { stops[name]?.(); if (!db) { hear[name] = fn; fold(name); return; } stops[name] = q(db.collection(name)).onSnapshot(s => fn(s.docs.map(d => ({ id: d.id, ...d.data() }))), e => { console.warn('listen', name, e.code); toast('Lost touch with the studio. Close and open the app to reconnect.'); }); }
const byTime = a => a.sort((x, y) => (x.t || 0) - (y.t || 0));
function listenChat(id) { listen('chat-' + id, c => c.orderBy('t', 'desc').limit(S.limit[id]), docs => { S.full[id] = docs.length >= S.limit[id]; S.chat[id] = byTime(docs); S.ready[id] = 1; if (S.view === id) drawChat(); moods(); dots(); }); }
function listenAll() {
  listen('people', c => c.limit(50), docs => { S.people = Object.fromEntries(docs.map(d => [d.id, d])); S.ready.people = 1; if (S.view === 'sol' || S.view === 'fern') drawChat(); if (S.view === 'notes') drawNotes(); drawMe(); drawHere(); });
  listenChat('sol'); listenChat('fern');
  listen('notes', c => c.orderBy('t', 'desc').limit(200), docs => { S.notes = byTime(docs).reverse(); if (S.view === 'notes') drawNotes(); dots(); });
  listen('sketches', c => c.orderBy('t', 'desc').limit(120), docs => { S.sketches = byTime(docs).reverse(); if (S.view === 'sketches') drawGallery(); dots(); showMini(); });
}

/* ---------- moving around ---------- */
const drafts = mem.get('drafts', {});
function go(v, push = true) {
  if (!TABS.some(t => t[0] === v) && v !== 'you') v = 'home';
  if (v === 'home' && S.view === 'home' && S.open) closeSketch();
  S.view = v; document.body.dataset.view = v; if (push && location.hash.slice(1) !== v) { try { history.replaceState(null, '', v === 'home' ? '#home' : '#' + v); } catch {} }
  for (const b of $('dock').children) b.dataset.go === v ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
  const a = AGENTS[v]; $('face').hidden = !a; if (a) $('face').style.setProperty('--c', a.color);
  $('title').textContent = a?.name || { notes: 'Notes', sketches: 'Sketches', you: 'You' }[v] || ''; $('sub').textContent = a?.job || { notes: 'You both see these', sketches: 'Everything Fern has built', you: 'Name, light and sharing' }[v] || '';
  if (a) { $('say').value = drafts[v] || ''; $('say').placeholder = `Message ${a.name}`; grow(); $('chips').replaceChildren(...a.chips.map(c => el('button', { type: 'button', textContent: c, onclick: () => send(v, c) }))); drawChat(true); }
  if (v === 'notes') { drawNotes(); for (const n of S.notes) if (n.by !== S.me && S.me && !n.seen?.[S.me]) put('notes/' + n.id, { seen: { [S.me]: 1 } }, 'update'); }
  if (v === 'sketches') drawGallery(); if (v === 'you') drawMe();
  mark(); insets(); room?.presence({ at: v }).catch(() => {});
}
function insets() { if (!world) return; const on = S.view !== 'home', p = $('panel'); world.inset = on ? narrow() ? { r: 0, b: p.offsetHeight } : { r: 440, b: 0 } : { r: 0, b: narrow() ? -40 : 0 }; world.lazy = on && !S.live.fern; world.dirty = 1; }
const newest = { sol: () => S.chat.sol, fern: () => S.chat.fern, notes: () => S.notes, sketches: () => S.sketches };
function mark() { const f = newest[S.view]; if (!f) return dots(); const t = Math.max(0, ...f().map(x => x.t || 0)); if (t > (S.seen[S.view] || 0)) { S.seen[S.view] = t; mem.set('seen', S.seen); } dots(); }
function dots() { for (const b of $('dock').children) { const k = b.dataset.go, f = newest[k]; b.classList.toggle('dot', !!f && k !== S.view && f().some(x => x.by !== S.me && x.t > (S.seen[k] || 0))); } if (newest[S.view] && !document.hidden) { const t = Math.max(0, ...newest[S.view]().map(x => x.t || 0)); if (t > (S.seen[S.view] || 0)) { S.seen[S.view] = t; mem.set('seen', S.seen); } } }

/* ---------- chat ---------- */
function rich(text) { // the little bit of formatting the agents use, built as elements, never as HTML
  const box = el('div', { className: 'txt' }), inline = (s, to) => { for (const p of s.split(/(\*\*[^*]+\*\*|`[^`]+`)/)) to.append(p.startsWith('**') && p.length > 4 ? el('b', { textContent: p.slice(2, -2) }) : p[0] === '`' && p.length > 2 ? el('code', { textContent: p.slice(1, -1) }) : p); return to; };
  text.split(/```/).forEach((part, i) => {
    if (i % 2) { const code = part.replace(/^\w*\n/, '').replace(/\n$/, ''); if (!code.trim()) return; box.append(el('div', { className: 'code' }, el('pre', { textContent: code, tabIndex: 0 }), el('button', { type: 'button', textContent: 'Copy script', onclick: e => copy(code, e.target, 'Copied') }))); return; }
    let ul = null, p = null; for (const raw of part.split('\n')) { const l = raw.trim(); if (!l) { ul = p = null; continue; } const li = l.match(/^(?:[-*•]|\d+[.)])\s+(.*)/); if (li) { p = null; if (!ul) box.append(ul = el(/^\d/.test(l) ? 'ol' : 'ul')); ul.append(inline(li[1], el('li'))); } else { ul = null; const h = l.replace(/^#+\s+/, ''); if (p) { p.append(el('br')); inline(h, p); } else box.append(p = inline(h !== l ? `**${h}**` : h, el('p'))); } }
  }); return box;
}
async function copy(text, btn, done) { const was = btn.textContent; try { await navigator.clipboard.writeText(text); } catch { const t = el('textarea', { value: text }); document.body.append(t); t.select(); const ok = document.execCommand('copy'); t.remove(); if (!ok) return toast('Copying is blocked here. Press and hold the text instead.'); } btn.textContent = done; setTimeout(() => btn.textContent = was, 1800); }
const rows = new Map(), stuck = m => m.s === 'think' && (m.by === S.me ? S.live[S.view]?.id !== m.id && Date.now() - m.t > 15000 : Date.now() - m.t > 4e5);
function drawRow(m, agent) {
  const live = S.live[agent]?.id === m.id ? S.live[agent] : null, sig = JSON.stringify([m.s, m.x, m.k, live?.text, live?.parts, stuck(m), nameOf(m.by), colorOf(m.by), S.sketches.find(s => s.id === m.k)?.name]); let row = rows.get(m.id); if (row?.sig === sig) return row.e;
  const e = row?.e || el('div'); e.replaceChildren(); e.className = 'msg ' + m.r;
  if (m.r === 'u') { e.style.setProperty('--c', colorOf(m.by)); if (m.by !== S.me) e.append(el('div', { className: 'who', textContent: nameOf(m.by) })); e.append(el('div', { className: 'txt', textContent: m.x })); }
  else {
    const text = live ? live.text : m.x; if (text) e.append(rich(text));
    if (m.k) { const s = S.sketches.find(s => s.id === m.k); e.append(s ? card(s) : el('p', { className: 'who', textContent: 'This sketch was deleted.' })); }
    if (stuck(m) || m.s === 'err' || m.s === 'stop') { e.append(el('p', { className: 'who', textContent: m.why || (m.s === 'stop' ? 'Stopped.' : 'This answer was cut off.') }), el('div', { className: 'acts' }, el('button', { type: 'button', textContent: 'Ask again', onclick: () => answer(agent, m.id) }))); }
    else if (m.s === 'think') { const t = el('div', { className: 'think' }, el('i'), el('span', { textContent: live?.parts ? `Building, ${live.parts} pieces so far` : live?.text ? 'Writing' : `${AGENTS[agent].name} is thinking` + (m.by !== S.me ? ` about what ${nameOf(m.by)} asked` : '') })); t.style.setProperty('--c', AGENTS[agent].color); e.append(t); if (live) e.append(el('div', { className: 'acts' }, el('button', { type: 'button', textContent: 'Stop', onclick: () => live.ctl.abort() }))); }
    else if (m.x) e.append(el('div', { className: 'acts' }, el('button', { type: 'button', textContent: 'Keep as note', onclick: ev => { ev.target.disabled = true; put('notes/' + uid(), { x: `${AGENTS[agent].name}: ${m.x}`.slice(0, 2000), by: S.me, t: Date.now() }).then(ok => ok && toast('Saved to your notes')); } })));
  }
  rows.set(m.id, { e, sig }); return e;
}
function drawChat(jump) {
  const id = S.view, a = AGENTS[id]; if (!a) return; const box = $('p-chat'), log = $('log'), end = jump || box.scrollHeight - box.scrollTop - box.clientHeight < 90, list = S.chat[id];
  $('older').hidden = !S.full[id]; $('chips').hidden = list.length > 6;
  const want = list.length ? list.map(m => drawRow(m, id)) : [el('p', { className: 'empty', textContent: S.ready[id] ? a.hello : 'Fetching your chat' })];
  want.forEach((e, i) => { if (log.children[i] !== e) log.insertBefore(e, log.children[i] || null); }); while (log.children.length > want.length) log.lastChild.remove();
  if (end) box.scrollTop = box.scrollHeight;
}
async function send(id, text) {
  text = text.trim(); if (!text) return; if (S.live[id]) return toast(`${AGENTS[id].name} is still answering. One moment.`);
  if (!await whoFirst()) return; const t = Date.now(); if (!await put('chat-' + id + '/' + uid(), { r: 'u', by: S.me, x: text, t, s: 'ok' })) return;
  if (S.view === id) { $('say').value = ''; grow(); } delete drafts[id]; mem.set('drafts', drafts); S.chat[id].some(m => m.t === t) || S.chat[id].push({ id: 'p', r: 'u', by: S.me, x: text, t, s: 'ok' }); answer(id);
}
const WHY = { not_granted: 'Claude is not allowed for this page yet. Reload it and choose Allow when asked.', sampling_disabled: 'Claude is not available on this account.', session_expired: 'Please sign in to Claude again.', refused: 'That one was turned down. Try asking in another way.', rate_limited: 'Too many questions for now, or your Claude limit is used up. Try again later.', empty_completion: 'No answer came back.' };
async function answer(id, again) {
  if (S.live[id]) return; const live = S.live[id] = { id: again || uid(), ctl: new AbortController(), text: '', parts: 0, sk: null }, path = `chat-${id}/${live.id}`; let old = S.chat[id].find(m => m.id === again);
  const log = again ? S.chat[id].filter(m => m.t < old.t) : S.chat[id].slice(), doc = { r: 'a', by: S.me, t: old?.t || Date.now() + 1, x: '', s: 'think' };
  world?.mood(id, 'think'); room?.presence({ think: id }).catch(() => {}); let sk = live.sk = { scene: null, parts: [] }, seen = 0, building = false;
  const eat = (full, done) => { // text first, then the sketch, one part per line as it is written
    const at = full.search(/```(?:sketch|json)?\s*\n?\s*\{/); live.text = (at < 0 ? full.replace(/```s?k?e?t?c?h?$/, '') : full.slice(0, at)).trim(); if (at < 0 || id !== 'fern') { if (id !== 'fern') live.text = full; return; }
    const lines = full.slice(full.indexOf('{', at)).split('\n'), n = done ? lines.length : lines.length - 1; for (; seen < n; seen++) { const r = kit?.readLine(lines[seen]); if (!r) continue; if (r.scene) { if (sk.scene) continue; sk.scene = r.scene; building = true; S.open = null; bar(); world?.begin(r.scene); document.body.classList.add('build'); insets(); } else if (sk.parts.length < 260) { if (!sk.scene) { sk.scene = kit.cleanScene({}); world?.begin(sk.scene); building = true; } sk.parts.push(r.part); world?.addPart(r.part); } live.parts = sk.parts.length; }
  };
  const draw = () => { if (S.view === id) drawChat(); };
  try {
    if (!await put(path, doc)) throw { code: 'nosave' }; draw();
    const ask = await sample; await kitReady; if (!ask) throw { code: 'none' };
    const turns = prompt(id, { log, other: S.chat[id === 'sol' ? 'fern' : 'sol'], notes: S.notes, sketches: S.sketches, open: await current(log), nameOf });
    const { text, truncated } = await ask(turns, { cache: false, modelTier: AGENTS[id].tier, signal: live.ctl.signal, onText: u => { world?.mood(id, 'talk'); eat(u.text); draw(); } });
    eat(text, true); const end = { x: live.text || (sk.parts.length ? 'Here it is.' : ''), s: 'ok' }; if (truncated) end.x += '\n\n(I ran out of room there. Ask me to go on.)';
    if (sk.parts.length) { const k = await keep(sk); if (k) end.k = k; }
    await put(path, { ...doc, ...end });
  } catch (e) {
    console.warn('answer', e?.code, e?.message || e); if (e?.code !== 'nosave') { const why = e?.code === 'cancelled' ? null : e?.code === 'none' ? 'The agents only answer inside Claude. Open the app from its claude.ai link while signed in.' : WHY[e?.code] || 'The answer broke off. Try again.'; const end = { x: e?.code === 'refused' ? '' : live.text, s: e?.code === 'cancelled' ? 'stop' : 'err' }; if (why) end.why = why; if (sk.parts.length > 7) { const k = await keep(sk); if (k) end.k = k; } await put(path, { ...doc, ...end }); }
    if (building && !S.open) home();
  } finally { delete S.live[id]; document.body.classList.remove('build'); world?.mood(id, 'idle'); room?.presence({ think: null }).catch(() => {}); rows.delete(live.id); draw(); insets(); moods(); }
}
function moods() { if (!world) return; for (const id of ['sol', 'fern']) { const m = S.chat[id].at(-1); if (!S.live[id]) world.mood(id, m?.s === 'think' && Date.now() - m.t < 4e5 ? 'think' : 'idle'); } }
async function current(log) { if (S.open) return S.open; const k = log.filter(m => m.k).at(-1)?.k, s = S.sketches.find(s => s.id === k); if (!s) return null; const b = await build(k).catch(() => null); return b && { ...b, name: s.name }; }

/* ---------- sketches ---------- */
async function build(id) { if (S.builds.has(id)) return S.builds.get(id); const b = await load('builds/' + id); if (b) S.builds.set(id, b); return b; }
async function keep(sk) { // finish, take its picture, save it for both
  const id = uid(), b = { scene: sk.scene, parts: sk.parts }, name = sk.scene.name; let pic = ''; S.builds.set(id, b); if (world) { world.showSketch(b); world.stay = world.goal.yaw; try { pic = world.shot(400, 250, 'image/jpeg', .68); } catch {} }
  S.open = { id, name, ...b }; bar(); if (!await put('builds/' + id, b)) return null; if (!await put('sketches/' + id, { name, by: S.me, t: Date.now(), n: sk.parts.length, stage: sk.scene.stage, pic })) return null; return id;
}
function card(s) { const pic = /^data:image\/(jpeg|png|webp);base64,/.test(s.pic || '') ? el('img', { src: s.pic, alt: '', loading: 'lazy' }) : el('div', { className: 'none' }); return el('button', { type: 'button', className: 'card', onclick: () => openSketch(s.id) }, pic, el('div', {}, s.name || 'Sketch', el('small', { textContent: `${nameOf(s.by)}, ${ago(s.t)}` }))); }
async function openSketch(id) { const s = S.sketches.find(x => x.id === id); try { const b = await build(id); if (!b) return toast('That sketch is gone.'); S.open = { id, name: s?.name || b.scene.name, ...b }; if (world) world.showSketch(b); else if (waking) toast('The 3D is still getting ready. Your sketch opens as soon as it is.'); else { wake(); } bar(); if (narrow()) go('home'); } catch { toast('Could not open that sketch. Try again.'); } }
function bar() { const o = S.open; $('sketchbar').hidden = !o; if (!o) return; $('sk-name').textContent = o.name; $('sk-info').textContent = `${o.parts.length} pieces. Drag to look around.`; }
function home() { S.open = null; bar(); world?.showHome(lightNow()); moods(); } const closeSketch = home;
let miniId; async function showMini() { const s = S.sketches[0]; if (!world || !s || s.id === miniId) return; miniId = s.id; try { const b = await build(s.id); if (b && miniId === s.id) world.setMini(b.parts); } catch { miniId = null; } }
function drawGallery() { $('gallery').replaceChildren(...S.sketches.length ? S.sketches.map(s => el('div', { className: 'item' }, card(s), el('div', { className: 'acts' }, el('button', { type: 'button', textContent: 'Delete', onclick: e => { if (e.target.dataset.sure) { put('sketches/' + s.id, null, 'delete').then(ok => ok && put('builds/' + s.id, null, 'delete')); if (S.open?.id === s.id) home(); } else { e.target.dataset.sure = 1; e.target.textContent = 'Tap again to delete'; setTimeout(() => { if (e.target.isConnected) { delete e.target.dataset.sure; e.target.textContent = 'Delete'; } }, 3500); } } })))) : [el('p', { className: 'empty', textContent: 'Nothing built yet. Ask Fern for a castle, a hat, a questionable submarine.' })]); }

/* ---------- notes ---------- */
let editing = null;
function drawNotes() {
  if (editing && $('board').querySelector('textarea')) return;
  $('board').replaceChildren(...S.notes.length ? S.notes.map(n => {
    const e = el('article', { className: 'note' + (n.done ? ' done' : '') }); e.style.setProperty('--c', colorOf(n.by)); const others = Object.keys(n.seen || {}).filter(i => i !== n.by).map(nameOf);
    if (editing === n.id) { const t = el('textarea', { value: n.x, rows: 4, maxLength: 2000, ariaLabel: 'Edit note' }); e.append(t, el('div', { className: 'acts' }, el('button', { type: 'button', textContent: 'Save', onclick: async () => { const x = t.value.trim(); if (!x) return; if (await put('notes/' + n.id, { x }, 'update')) { editing = null; n.x = x; $('board').replaceChildren(); drawNotes(); } } }), el('button', { type: 'button', textContent: 'Cancel', onclick: () => { editing = null; $('board').replaceChildren(); drawNotes(); } }))); return e; }
    e.append(el('p', { textContent: n.x }), el('small', { textContent: `${nameOf(n.by)}, ${ago(n.t)}${others.length ? `. Seen by ${others.join(', ')}` : ''}` }), el('div', { className: 'acts' }, el('button', { type: 'button', textContent: n.done ? 'Not done' : 'Done', onclick: () => put('notes/' + n.id, { done: !n.done }, 'update') }), el('button', { type: 'button', textContent: 'Edit', onclick: () => { editing = n.id; $('board').replaceChildren(); drawNotes(); $('board').querySelector('textarea')?.focus(); } }), el('button', { type: 'button', textContent: 'Delete', onclick: async () => { const { id, ...d } = n; if (await put('notes/' + id, null, 'delete')) toast('Note deleted', 'Undo', () => put('notes/' + id, d)); } }))); return e;
  }) : [el('p', { className: 'empty', textContent: 'No notes yet. Leave one and it is waiting when your brother opens the app.' })]);
}

/* ---------- you, and who is here ---------- */
let myColor; function drawMe() { const p = S.people[S.me]; if (document.activeElement !== $('me-name')) $('me-name').value = p?.name || ''; const taken = Object.values(S.people).filter(q => q.id !== S.me).map(q => q.color); myColor ||= p?.color || COLORS.find(c => !taken.includes(c)); $('me-colors').querySelector('div')?.remove(); $('me-colors').append(el('div', {}, ...COLORS.map((c, i) => { const b = el('button', { type: 'button', ariaLabel: ['Coral', 'Green', 'Yellow', 'Blue', 'Pink', 'Lilac'][i], onclick: () => { myColor = c; if (S.people[S.me]) put('people/' + S.me, { name: S.people[S.me].name, color: c }); drawMe(); } }); b.style.setProperty('--c', c); b.setAttribute('aria-pressed', myColor === c); return b; }))); }
let after = null; async function whoFirst() { if (S.people[S.me]?.name) return true; if (!S.ready.people) { toast('Still connecting. Try again in a second.'); return false; } after = S.view; go('you'); $('me-name').focus(); toast('Pick a nickname first, so everyone knows who is talking.'); return false; }
let peers = []; function drawHere() { const by = new Map(); for (const p of peers) if (!p.isMe && p.kind === 'viewer' && p.by) by.set(p.by, p.presence); $('here').replaceChildren(...[...by].slice(0, 2).map(([id, q]) => { const at = AGENTS[q.think]?.name || AGENTS[q.at]?.name, i = el('i', { textContent: nameOf(id) + (narrow() ? '' : at ? ` is with ${at}` : ' is here') }); i.style.background = colorOf(id); return i; })); }

/* ---------- light ---------- */
function lightNow() { const s = mem.get('light', 'auto'); if (s !== 'auto') return s; const h = new Date().getHours(); return h >= 6 && h < 11 ? 'morning' : h >= 11 && h < 17 ? 'noon' : h >= 17 && h < 21 ? 'sunset' : 'night'; }

/* ---------- wiring ---------- */
const grow = () => { const t = $('say'); t.style.height = 'auto'; t.style.height = Math.min(150, t.scrollHeight + 3) + 'px'; };
$('dock').append(...TABS.map(([k, n]) => { const b = el('button', { type: 'button' }); b.dataset.go = k; b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg>`; b.append(n); return b; }));
document.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) go(b.dataset.go); });
$('ask').addEventListener('submit', e => { e.preventDefault(); send(S.view, $('say').value); });
$('say').addEventListener('input', () => { grow(); drafts[S.view] = $('say').value; mem.set('drafts', drafts); });
$('say').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer:fine)').matches) { e.preventDefault(); $('ask').requestSubmit(); } });
for (const t of ['focusin', 'focusout']) document.addEventListener(t, () => setTimeout(() => { document.body.classList.toggle('typing', matchMedia('(pointer:coarse)').matches && /TEXTAREA|INPUT/.test(document.activeElement?.tagName)); insets(); }, 60));
$('older').onclick = () => { S.limit[S.view] += 80; listenChat(S.view); };
$('note-new').value = drafts.note || ''; $('note-new').addEventListener('input', () => { drafts.note = $('note-new').value; mem.set('drafts', drafts); });
$('note-form').addEventListener('submit', async e => { e.preventDefault(); const x = $('note-new').value.trim(); if (!x || !await whoFirst()) return; if (await put('notes/' + uid(), { x, by: S.me, t: Date.now() })) { $('note-new').value = ''; delete drafts.note; mem.set('drafts', drafts); } });
$('me-form').addEventListener('submit', async e => { e.preventDefault(); const name = $('me-name').value.trim(); if (!name || !S.me) return; if (await put('people/' + S.me, { name, color: myColor })) { S.people[S.me] = { id: S.me, name, color: myColor }; toast(`Hi ${name}`); if (after) { go(after); after = null; } } });
$('set-light').value = mem.get('light', 'auto'); $('set-light').onchange = e => { mem.set('light', e.target.value); poster(); if (!S.open && !S.live.fern) world?.showHome(lightNow()); };
$('set-look').value = mem.get('look', 'auto'); $('set-look').onchange = e => { mem.set('look', e.target.value); mem.set('tier', null); mem.set('boot', 0); if (e.target.value === 'off') { if (world) world.paused = true; $('view').classList.remove('on'); status(null); poster(); } else if (!world) wake(); else { world.scale = world.top = e.target.value === 'low' ? .55 : 1; world.paused = false; $('view').classList.add('on'); } };
$('sk-close').onclick = home; $('sk-change').onclick = () => { drafts.fern = `Change "${S.open.name}": `; go('fern'); $('say').focus(); };
$('sk-copy').onclick = async e => { const code = kit.luau(S.open.name, S.open.parts); await copy(code, e.target, 'Copied'); toast('In Roblox Studio open View, Command Bar, paste, then press Enter.'); };
$('sk-save').onclick = async e => { const b = e.target; if (!world) return toast('Saving a 3D file needs the 3D view switched on.'); b.disabled = true; try { const { glbZip } = await import('./export.js'), parts = S.open.parts, r = kit.buildParts([...parts, ...world.extras(parts)], world.mats); await downloads.save({ filename: (S.open.name.replace(/[^\w \-]/g, '').trim() || 'sketch') + '.zip', data: await glbZip(S.open.name, r.root) }); } catch (x) { if (x?.code !== 'declined') toast('The file could not be saved here.'); } b.disabled = false; };
addEventListener('hashchange', () => go(location.hash.slice(1), false)); addEventListener('resize', () => { insets(); drawHere(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) dots(); }); setInterval(() => { if (!document.hidden && AGENTS[S.view]) drawChat(); }, 20000);

async function connect() {
  const c = window.claude; S.me = mem.get('id') || uid(); mem.set('id', S.me);
  if (!c?.use) { sample = Promise.resolve(null); S.ready.people = 1; listenAll(); toast('Preview only: chats and notes are not saved here.'); return; }
  sample = c.use('sample').catch(() => null); const wait = setTimeout(() => toast('Still connecting to the studio.'), 10000);
  const [d, u] = await Promise.all([c.use('db').catch(() => null), c.use('user').catch(() => null)]); clearTimeout(wait); db = d; S.me = await u?.id?.().catch(() => null) || S.me; if (!db) toast('Sign in to Claude to see your shared chats and notes.');
  listenAll(); if (AGENTS[S.view]) drawChat();
  c.use('downloads').then(x => { downloads = x; $('sk-save').hidden = !x; }).catch(() => {});
  c.use('room').then(r => { room = r; if (!r) return; r.presence({ at: S.view }).catch(() => {}); r.onPeers(x => { peers = x.peers; drawHere(); }, () => { peers = []; drawHere(); }); }).catch(() => {});
}
/* ---------- waking the 3D world: always behind the app, never in front of it ---------- */
function poster() { $('poster').src = `scene/${lightNow()}-${innerWidth < innerHeight ? 'tall' : 'wide'}.jpg`; }
function status(text, part, label, act) { const s = $('load'); s.hidden = !text; if (!text) return; $('load-text').textContent = text; $('load-bar').hidden = part == null; $('load-bar').style.setProperty('--p', part || 0); const b = $('load-go'); b.hidden = !label; b.textContent = label || ''; b.onclick = act || null; }
function show() { const f = S.live.fern?.sk; if (f?.scene) { world.begin(f.scene); f.parts.forEach(p => world.addPart(p)); } else if (S.open) world.showSketch(S.open); else return false; return true; }
let waking = false;
async function wake() {
  if (world || waking) return; const look = mem.get('look', 'auto'), tries = mem.get('boot', 0); // tries: earlier starts that never finished, so this device needs something lighter
  if (look === 'off') return; if (tries > 1) return status('The 3D view was too much for this device last time.', null, 'Try again', () => { mem.set('boot', 1); wake(); });
  waking = true; mem.set('boot', tries + 1); const back = () => mem.set('boot', tries), lite = tries > 0 || mem.get('tier') === 'lite'; addEventListener('pagehide', back);
  try {
    status('Filling the lagoon', 0); const [{ World }] = await Promise.all([import('./world.js'), kitReady]); status('Waking up Sol and Fern', .1);
    const w = new World($('view'), { phone: matchMedia('(pointer:coarse)').matches || innerWidth < 700, still: calm, lite }); if (look === 'low') w.scale = .55; await w.open(lightNow(), p => status('Waking up Sol and Fern', .1 + p * .9)); if (w.lost) throw Error('graphics lost');
    world = w; world.onBot = id => go(id); world.onMini = () => S.sketches[0] && openSketch(S.sketches[0].id); insets(); world.insetNow = { ...world.inset };
    world.onLost = () => { $('view').classList.remove('on'); mem.set('tier', 'lite'); }; world.onBack = () => { world.scale = world.top = .6; world.saver = 1; if (!show()) world.showHome(lightNow()); $('view').classList.add('on'); };
    const draw = world.render.bind(world), tags = { sol: $('tag-sol'), fern: $('tag-fern') }; let drawn = 0; world.render = dt => { draw(dt); if (++drawn === 12) { removeEventListener('pagehide', back); mem.set('boot', 0); if (lite) mem.set('tier', 'lite'); } if (S.view === 'home') for (const id in tags) { const p = world.mode === 'home' && world.spot(id), g = tags[id]; g.classList.toggle('on', !!p); if (p) g.style.transform = `translate(${Math.max(8, Math.min(innerWidth - g.offsetWidth - 8, p[0] - g.offsetWidth / 2))}px,${p[1] - g.offsetHeight}px)`; } };
    world.render(0); world.start(); $('view').classList.add('on'); status(null); show(); showMini(); moods(); window.lagoon = { world, S };
  } catch (e) { console.error(e); removeEventListener('pagehide', back); status('This device cannot show the 3D view. Chats, notes and sketches still work.', null, 'OK', () => status(null)); }
  waking = false;
}
poster(); go(location.hash.slice(1), false); connect(); setTimeout(wake, 120); // the app paints and answers taps first
