/* The app around the world: chats, notes, sketches, who is here. */
import { AGENTS, prompt, review } from './agents.js';
import { Link } from './link.js';
const $ = id => document.getElementById(id), el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k != null)); return e; };
const mem = { get(k, d) { try { return JSON.parse(localStorage.getItem('lagoon.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('lagoon.' + k, JSON.stringify(v)); } catch {} } };
const COLORS = ['#ffc9b3', '#c4ebc4', '#ffe39a', '#b8e3f2', '#f6c6dc', '#d9d3f5'], ICONS = {
  home: '<path d="M4 11.5L12 5l8 6.5"/><path d="M6.5 10v9h11v-9"/>', sol: '<circle cx="12" cy="12" r="4"/><path d="M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2M6 6l1.4 1.4M16.6 16.6L18 18M18 6l-1.4 1.4M7.4 16.6L6 18"/>',
  reef: '<path d="M7.500 8h9a4.500 4.500 0 0 1 4.300 5.800l-.8 2.600a1.900 1.900 0 0 1-3.300.6L15 15H9l-1.700 2a1.900 1.900 0 0 1-3.300-.6l-.8-2.600A4.500 4.500 0 0 1 7.500 8z"/><path d="M8.500 10.300v2.600M7.200 11.600h2.600M15.500 11.600h.01"/>',
  fern: '<path d="M12 20v-8"/><path d="M12 13c0-4 2.500-7 7.500-7 0 4.500-3 7-7.500 7z"/><path d="M12 15c0-3-2-5.500-6.500-5.500C5.500 13 8 15 12 15z"/>', notes: '<path d="M5 5h14v9l-5 5H5z"/><path d="M14 19v-5h5M8.500 9.500h7M8.500 13h3"/>', sketches: '<path d="M12 4l7.500 4v8L12 20l-7.500-4V8z"/><path d="M4.500 8L12 12l7.500-4M12 12v8"/>' };
const TABS = [['home', 'Lagoon'], ['sol', 'Sol'], ['fern', 'Fern'], ['reef', 'Reef'], ['notes', 'Notes'], ['sketches', 'Builds']], CREW = ['sol', 'fern', 'reef'];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, narrow = () => innerWidth <= 820;

const S = { me: null, people: {}, chat: { sol: [], fern: [], reef: [] }, limit: { sol: 60, fern: 60, reef: 60 }, scores: [], playing: null, full: {}, notes: [], sketches: [], builds: new Map(), live: {}, view: 'home', open: null, seen: mem.get('seen', {}), ready: {} };
let db = null, room = null, downloads = null, sample, world = null, kit = null; let gk = null; const kitReady = Promise.all([import('./kit.js'), import('./gamekit.js')]).then(([k, g]) => { kit = k; gk = g; }).catch(e => console.error(e));
const nameOf = id => AGENTS[id]?.name || S.people[id]?.name || (id === S.me ? 'You' : 'Someone'), colorOf = id => S.people[id]?.color || { sol: '#ffdccb', fern: '#d2eecb', reef: '#cfe6fb' }[id] || '#d9efe0';
let toastT; function toast(text, label, act) { const t = $('toast'); t.textContent = text; if (label) t.append(el('button', { textContent: label, onclick: () => { t.className = ''; act(); } })); t.className = 'on'; clearTimeout(toastT); toastT = setTimeout(() => t.className = '', label ? 7000 : 4200); }
const ago = t => { const m = (Date.now() - t) / 6e4; return m < 1 ? 'just now' : m < 60 ? `${m | 0} min ago` : m < 1440 ? `${m / 60 | 0} h ago` : new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }); };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/* ---------- saving: the shared database, or this visit only when there is none ---------- */
const local = {}, hear = {};
const fold = name => { const list = [...(local[name] || new Map())].map(([id, d]) => ({ id, ...d })); hear[name]?.(list); };
/* A change shows on every open screen at once; the database confirms it a moment later. ops holds what is still on its way. */
const ops = [], raw = {}, take = {}, QUICK = /^(chat-sol|chat-fern|chat-reef|notes)\/[\w-]{4,60}$/; let link = null;
const same = (a, b) => a === b || (a && b && typeof a === 'object' && typeof b === 'object' && Object.keys({ ...a, ...b }).every(k => same(a[k], b[k])));
function refresh(name) {
  const now = Date.now(), docs = raw[name] || [], m = new Map(docs.map(d => [d.id, d]));
  for (let i = ops.length; i--;) { const o = ops[i], d = m.get(o.id); if (o.c !== name) continue; if ((o.how === 'delete' ? !d : d && Object.keys(o.d).every(k => same(d[k], o.d[k]))) && !o.mine || (!o.mine && now - o.at > (d ? 3000 : 12000))) ops.splice(i, 1); }
  for (const o of ops) if (o.c === name) { if (o.how === 'delete') m.delete(o.id); else if (o.how === 'set') m.set(o.id, { ...o.d, id: o.id }); else if (m.has(o.id)) m.set(o.id, { ...m.get(o.id), ...o.d }); }
  take[name]?.([...m.values()]);
}
function early(path, how, d, mine) { const [c, id] = path.split('/'); if (how !== 'update') for (let i = ops.length; i--;) if (ops[i].c === c && ops[i].id === id && !ops[i].mine) ops.splice(i, 1); const o = { c, id, how, d, at: Date.now(), mine }; ops.push(o); refresh(c); if (!mine) setTimeout(refresh, 3100, c); return o; }
function unearly(o) { const i = ops.indexOf(o); if (i >= 0) ops.splice(i, 1); refresh(o.c); }
function heard(d, from) { // a change from another screen: checked, shown, never saved from here
  if (typeof d.p !== 'string' || !QUICK.test(d.p) || !db) return; const [c, id] = d.p.split('/');
  if (d.h === 'undo') { for (let i = ops.length; i--;) if (ops[i].c === c && ops[i].id === id && !ops[i].mine) ops.splice(i, 1); return refresh(c); } if (d.h === 'delete') return void early(d.p, 'delete', {});
  const x = d.d, o = {}; if (!x || typeof x !== 'object' || (d.h !== 'set' && d.h !== 'update')) return; for (const k of ['r', 'by', 'x', 's', 'k', 'why', 'job', 'brief']) if (typeof x[k] === 'string') o[k] = x[k].slice(0, 2e4); if (Number.isFinite(x.t)) o.t = Math.min(x.t, Date.now() + 6e4); if (typeof x.done === 'boolean') o.done = x.done; if (x.seen && typeof x.seen === 'object') o.seen = { ...x.seen };
  if (d.h === 'set' && (typeof o.x !== 'string' || !o.t || !o.by || (from.by && o.by !== from.by && !(o.r === 'u' && AGENTS[o.by])))) return; early(d.p, d.h, o);
}
async function put(path, data, how = 'set') {
  const [c, id] = path.split('/');
  if (!db) { const m = local[c] ||= new Map(); if (how === 'delete') m.delete(id); else m.set(id, how === 'update' ? { ...m.get(id), ...data } : data); fold(c); return true; }
  const quick = QUICK.test(path), o = quick && early(path, how, data || {}, true); if (quick) link?.op(path, how, data || {});
  try { await (how === 'delete' ? db.doc(path).delete() : db.doc(path)[how](data)); if (o) { o.mine = false; o.at = Date.now(); refresh(c); setTimeout(refresh, 3100, c); } return true; }
  catch (e) { if (o) { unearly(o); link?.op(path, 'undo'); } console.warn('save', path, e.code, e.message); toast(e.code === 'invalid_argument' ? 'This link is view-only for you. Ask the owner to make you an Editor under Share.' : e.code === 'quota_exceeded' ? 'The studio is full. Delete some old sketches first.' : 'That did not save. Check your connection and try again.'); return false; }
}
async function load(path) { const [c, id] = path.split('/'); if (!db) return local[c]?.get(id); const s = await db.doc(path).get(); return s.exists ? s.data() : null; }
const stops = {};
const again = {};
function listen(name, q, fn) { // and listen again by itself when the line drops
  stops[name]?.(); clearTimeout(again[name]?.t); if (!db) { hear[name] = fn; fold(name); return; } take[name] = fn;
  stops[name] = q(db.collection(name)).onSnapshot(s => { delete again[name]; raw[name] = s.docs.map(d => ({ id: d.id, ...d.data() })); refresh(name); }, e => { console.warn('listen', name, e.code); const w = again[name] ||= { n: 0 }; if (e.code === 'revoked' || e.code === 'not_granted') return toast('You no longer have access to this studio.'); if (w.n === 2) toast('The connection is shaky. Still trying.'); w.t = setTimeout(() => listen(name, q, fn), Math.min(20000, 1000 * 2 ** w.n++)); });
}
const byTime = a => a.sort((x, y) => (x.t || 0) - (y.t || 0));
function listenChat(id) { listen('chat-' + id, c => c.orderBy('t', 'desc').limit(S.limit[id]), docs => { S.full[id] = docs.length >= S.limit[id]; S.chat[id] = byTime(docs.filter(m => typeof m.x === 'string')); S.ready[id] = 1; if (S.view === id) drawChat(); moods(); dots(); crew(); }); }
function listenAll() {
  listen('people', c => c.limit(50), docs => { S.people = Object.fromEntries(docs.map(d => [d.id, d])); S.ready.people = 1; if (AGENTS[S.view]) drawChat(); if (S.view === 'notes') drawNotes(); drawMe(); drawHere(); });
  CREW.forEach(listenChat); listen('scores', c => c.limit(400), docs => { S.scores = docs.filter(d => d.ms > 0 && typeof d.g === 'string').sort((a, b) => a.ms - b.ms); bar(); if (S.view === 'sketches') drawGallery(); });
  listen('notes', c => c.orderBy('t', 'desc').limit(200), docs => { S.notes = byTime(docs.filter(n => typeof n.x === 'string')).reverse(); if (S.view === 'notes') { drawNotes(); readNotes(); } dots(); });
  listen('sketches', c => c.orderBy('t', 'desc').limit(120), docs => { S.sketches = byTime(docs).reverse(); if (S.view === 'sketches') drawGallery(); dots(); showMini(); });
}

/* ---------- moving around ---------- */
const drafts = mem.get('drafts', {});
function go(v, push = true) {
  if (!TABS.some(t => t[0] === v) && v !== 'you') v = 'home';
  if (v === 'home' && S.view === 'home' && S.open) closeSketch();
  const was = S.view, order = [...TABS.map(t => t[0]), 'you']; S.view = v; document.body.dataset.view = v; if (v !== 'home') document.body.dataset.pane = v; if (push && location.hash.slice(1) !== v) { try { history.replaceState(null, '', v === 'home' ? '#home' : '#' + v); } catch {} }
  for (const b of $('dock').querySelectorAll('button')) b.dataset.go === v ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
  const a = AGENTS[v]; if (v !== 'home') $('face').hidden = !a; if (a) $('face').style.setProperty('--c', a.color);
  pill(); world?.focus(a ? v : null); if (v !== 'home') $('title').textContent = a?.name || { notes: 'Notes', sketches: 'Builds', you: 'You' }[v] || ''; if (v !== 'home') $('sub').textContent = a?.job || { notes: 'You both see these', sketches: 'Games by Reef, worlds by Fern', you: 'Name, graphics, usage and sharing' }[v] || '';
  if (a) { $('say').value = drafts[v] || ''; $('say').placeholder = `Message ${a.name}`; grow(); $('chips').replaceChildren(...a.chips.map(c => el('button', { type: 'button', textContent: c, onclick: () => send(v, c) }))); drawChat(true); }
  if (v === 'notes') { drawNotes(); readNotes(); }
  if (v === 'sketches') drawGallery(); if (v === 'you') { drawMe(); drawUse(); }
  mark(); insets(); tell({ at: v, typing: null }); drawTyping();
  if (was !== v && was !== 'home' && v !== 'home') { const d = Math.sign(order.indexOf(v) - order.indexOf(was)) * 34; for (const e of [document.querySelector('.top'), ...document.querySelectorAll('.pane'), $('ask')]) if (e.offsetParent) glide(e, [{ transform: `translateX(${d}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], 300); }
}
const aside = () => S.view !== 'home' && go('home'); // the panel out of the way; going home twice would close what is open
function readNotes() { if (document.hidden) return; for (const n of S.notes) if (n.by !== S.me && S.me && !n.seen?.[S.me] && !marked.has(n.id)) { marked.add(n.id); put('notes/' + n.id, { seen: { ...n.seen, [S.me]: 1 } }, 'update'); } } const marked = new Set();

/* ---------- movement ---------- */
function glide(e, frames, ms = 280, o = {}) { if (!calm) return e.animate(frames, { duration: ms, easing: 'cubic-bezier(.2,.8,.2,1)', ...o }); }
function pill() { const b = $('dock').querySelector('[aria-current=page]'), p = $('pill'); p.style.opacity = b ? 1 : 0; if (b) { p.style.width = b.offsetWidth + 'px'; p.style.transform = `translateX(${b.offsetLeft}px)`; } }
function flip(box, draw) { // redraw a board; things that moved slide over, new ones pop in
  const old = new Map([...box.children].filter(e => e.dataset.id).map(e => [e.dataset.id, e.getBoundingClientRect()])); draw(); if (!old.size || !box.offsetParent) return;
  for (const e of box.children) { const a = old.get(e.dataset.id), b = e.getBoundingClientRect(); if (!a) glide(e, [{ transform: 'scale(.8)', opacity: 0 }, { transform: 'none', opacity: 1 }], 380); else if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) > 2) glide(e, [{ transform: `translate(${a.x - b.x}px,${a.y - b.y}px)` }, { transform: 'none' }], 380); }
}
let swaps = 0; function swap(change) { // one 3D scene melts into the next: a still of the old one lies on top until the new one is ready
  if (!world || calm || world.lost || world.paused) return change(); const c = $('still'), v = $('view'), n = ++swaps, t = performance.now();
  if (!world.held) { world.render(0); c.width = v.width >> 1; c.height = v.height >> 1; c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); c.className = 'on'; } change();
  const wait = () => { if (n !== swaps) return; if (world.held && performance.now() - t < 15000) return setTimeout(wait, 40); requestAnimationFrame(() => requestAnimationFrame(() => { if (n === swaps) c.className = ''; })); }; wait();
}
function insets() { if (!world) return; const on = S.view !== 'home', p = $('panel'); world.inset = on ? narrow() ? { r: 0, b: p.offsetHeight } : { r: 440, b: 0 } : { r: 0, b: narrow() ? -40 : 0 }; world.lazy = on && !S.live.fern && !S.live.reef; world.dirty = 1; }
const newest = { sol: () => S.chat.sol, fern: () => S.chat.fern, reef: () => S.chat.reef, notes: () => S.notes, sketches: () => S.sketches };
function mark() { const f = newest[S.view]; if (!f) return dots(); const t = Math.max(0, ...f().map(x => x.t || 0)); if (t > (S.seen[S.view] || 0)) { S.seen[S.view] = t; mem.set('seen', S.seen); } dots(); }
function dots() { for (const b of $('dock').querySelectorAll('button')) { const k = b.dataset.go, f = newest[k]; b.classList.toggle('dot', !!f && k !== S.view && f().some(x => x.by !== S.me && x.t > (S.seen[k] || 0))); } if (newest[S.view] && !document.hidden) { const t = Math.max(0, ...newest[S.view]().map(x => x.t || 0)); if (t > (S.seen[S.view] || 0)) { S.seen[S.view] = t; mem.set('seen', S.seen); } } }

/* ---------- chat ---------- */
function rich(text) { // the little bit of formatting the agents use, built as elements, never as HTML
  const box = el('div', { className: 'txt' }), inline = (s, to) => { for (const p of s.split(/(\*\*[^*]+\*\*|`[^`]+`)/)) to.append(p.startsWith('**') && p.length > 4 ? el('b', { textContent: p.slice(2, -2) }) : p[0] === '`' && p.length > 2 ? el('code', { textContent: p.slice(1, -1) }) : p); return to; };
  text.split(/```/).forEach((part, i) => {
    if (i % 2) { const code = part.replace(/^\w*\n/, '').replace(/\n$/, ''); if (!code.trim()) return; box.append(el('div', { className: 'code' }, el('pre', { textContent: code, tabIndex: 0 }), el('button', { type: 'button', textContent: 'Copy script', onclick: e => copy(code, e.target, 'Copied') }))); return; }
    let ul = null, p = null; for (const raw of part.split('\n')) { const l = raw.trim(); if (!l) { ul = p = null; continue; } const li = l.match(/^(?:[-*•]|\d+[.)])\s+(.*)/); if (li) { p = null; if (!ul) box.append(ul = el(/^\d/.test(l) ? 'ol' : 'ul')); ul.append(inline(li[1], el('li'))); } else { ul = null; const h = l.replace(/^#+\s+/, ''); if (p) { p.append(el('br')); inline(h, p); } else box.append(p = inline(h !== l ? `**${h}**` : h, el('p'))); } }
  }); return box;
}
async function copy(text, btn, done) { const was = btn.textContent; try { await navigator.clipboard.writeText(text); } catch { const t = el('textarea', { value: text }); document.body.append(t); t.select(); const ok = document.execCommand('copy'); t.remove(); if (!ok) return toast('Copying is blocked here. Press and hold the text instead.'); } btn.textContent = done; setTimeout(() => btn.textContent = was, 1800); }
const waits = (m, agent) => m.r === 'u' && AGENTS[m.by] && S.chat[agent].at(-1)?.id === m.id && !S.live[agent] && Date.now() - m.t > 12000;
const rows = new Map(), stuck = m => m.s === 'think' && (m.by === S.me ? S.live[S.view]?.id !== m.id && Date.now() - m.t > 15000 : Date.now() - m.t > 4e5);
function drawRow(m, agent) {
  const live = S.live[agent]?.id === m.id ? S.live[agent] : null, sig = JSON.stringify([m.s, m.x, m.k, !!live, live?.text, live?.parts, stuck(m), waits(m, agent), m.brief && handed(m), nameOf(m.by), colorOf(m.by), S.sketches.find(s => s.id === m.k)?.name]); let row = rows.get(m.id); if (row?.sig === sig) return row.e;
  const e = row?.e || el('div'); e.replaceChildren(); e.className = 'msg ' + m.r; if (!row && Date.now() - m.t < 8000) glide(e, [{ transform: 'translateY(22px) scale(.96)', opacity: 0 }, { transform: 'none', opacity: 1 }], 340);
  if (m.r === 'u') { e.style.setProperty('--c', colorOf(m.by)); if (m.by !== S.me) e.append(el('div', { className: 'who', textContent: nameOf(m.by) })); e.append(el('div', { className: 'txt', textContent: m.x })); if (waits(m, agent)) e.append(el('div', { className: 'acts' }, el('button', { type: 'button', textContent: 'Carry on', onclick: () => answer(agent) }))); }
  else {
    const text = live ? live.text : m.x; if (text) e.append(rich(text));
    if (m.k) { const s = S.sketches.find(s => s.id === m.k); e.append(s ? card(s) : el('p', { className: 'who', textContent: 'This one was deleted.' })); }
    if (live && (m.s === 'err' || m.s === 'stop')) e.append(el('p', { className: 'who', textContent: m.why || 'Stopped.' })); // still being saved, asking again works in a moment
    else if (stuck(m) || m.s === 'err' || m.s === 'stop') { e.append(el('p', { className: 'who', textContent: m.why || (m.s === 'stop' ? 'Stopped.' : 'This answer was cut off.') }), el('div', { className: 'acts' }, el('button', { type: 'button', textContent: 'Ask again', onclick: () => answer(agent, m.id) }))); }
    else if (m.s === 'think') { const t = el('div', { className: 'think' }, el('i'), el('span', { textContent: live?.parts ? `${agent === 'reef' ? 'Making the game' : 'Building'}, ${live.parts} pieces so far` : live?.text ? 'Writing' : `${AGENTS[agent].name} is thinking` + (m.by !== S.me ? ` about what ${nameOf(m.by)} asked` : '') })); t.style.setProperty('--c', AGENTS[agent].color); e.append(t); if (live?.ctl) e.append(el('div', { className: 'acts' }, el('button', { type: 'button', textContent: 'Stop', onclick: () => live.ctl.abort() }))); }
    else if (m.x) e.append(el('div', { className: 'acts' }, m.brief && !handed(m) ? el('button', { type: 'button', textContent: m.to === 'reef' ? 'Hand it to Reef' : 'Hand it to Fern', onclick: () => next(agent, m) }) : null, agent === 'fern' && m.k && S.sketches.some(s => s.id === m.k) ? el('button', { type: 'button', textContent: 'Make it a game', onclick: () => toGame(m.k) }) : null, el('button', { type: 'button', textContent: 'Keep as note', onclick: ev => { ev.target.disabled = true; put('notes/' + uid(), { x: `${AGENTS[agent].name}: ${m.x}`.slice(0, 2000), by: S.me, t: Date.now() }).then(ok => ok && toast('Saved to your notes')); } })));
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
  text = text.trim(); if (!text) return; if (S.live[id]) return toast(`${AGENTS[id].name} is still answering${S.live[id].far ? ' ' + nameOf(S.live[id].by) : ''}. One moment.`);
  if (!await whoFirst()) return; const box = S.view === id && $('say'); if (box) { box.value = ''; grow(); } typing(null); delete drafts[id]; mem.set('drafts', drafts);
  if (!await put('chat-' + id + '/' + uid(), { r: 'u', by: S.me, x: text, t: Date.now(), s: 'ok' })) { if (box && S.view === id && !box.value) { box.value = text; grow(); } drafts[id] = text; return; } answer(id);
}
const WHY = { not_granted: 'Claude is not allowed for this page yet. Reload it and choose Allow when asked.', sampling_disabled: 'Claude is not available on this account.', session_expired: 'Please sign in to Claude again.', refused: 'That one was turned down. Try asking in another way.', rate_limited: 'Too many questions for now, or your Claude limit is used up. Try again later.', empty_completion: 'No answer came back.' };
const LOW = { modelTier: 'default', effort: 'low' }, HIGH = { modelTier: 'complex', effort: 'high' }, THINK = { save: { sol: { modelTier: 'quick' }, fern: LOW, reef: LOW }, deep: { sol: HIGH, fern: HIGH, reef: HIGH } };
/* ---------- counting: Claude does not tell a page what is left, so the studio counts its own answers ---------- */
const dayOf = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }; let counting = Promise.resolve();
const USED = [...CREW, 'mind'];
function countUse(id) { mem.set('asked', 1); counting = counting.then(async () => { const day = dayOf(), path = `usage/${S.me}_${day}`; let d = mem.get('use'); if (d?.day !== day || d.by !== S.me) { d = { by: S.me, day, t: 0, sol: 0, fern: 0, reef: 0 }; if (db) try { const s = await db.doc(path).get(), o = s.exists !== false && s.data?.(); if (o) for (const c of USED) d[c] = +o[c] || 0; } catch {} } d[id] = (+d[id] || 0) + 1; d.t = Date.now(); mem.set('use', d); if (db) await db.doc(path).set(d).catch(e => console.warn('usage', e?.code)); if (S.view === 'you') drawUse(); }).catch(() => {}); }
async function drawUse() {
  let list = []; if (db) try { list = (await db.collection('usage').orderBy('t', 'desc').limit(120).get()).docs.map(d => d.data()); } catch (e) { console.warn('usage', e?.code); } const mine = mem.get('use'); if (mine && !list.some(d => d.by === mine.by && d.day === mine.day)) list.push(mine);
  const sum = l => l.reduce((n, d) => n + USED.reduce((a, c) => a + (+d[c] || 0), 0), 0), today = dayOf(), week = new Set(Array.from({ length: 7 }, (_, i) => dayOf(Date.now() - i * 864e5))), who = [...new Set([S.me, ...list.map(d => d.by)])], top = Math.max(1, ...who.map(w => sum(list.filter(d => d.by === w && week.has(d.day)))));
  const own = sum(list.filter(d => d.by === S.me && d.day === today)); $('use-now').textContent = own ? `You asked for ${own} answer${own > 1 ? 's' : ''} today.` : 'No answers on your plan today.';
  $('use-rows').replaceChildren(...who.map(w => { const l = list.filter(d => d.by === w && week.has(d.day)), n = sum(l), r = el('div', { className: 'use' }), bar = el('i'); bar.append(...USED.map(c => { const s = el('b'); s.style.width = l.reduce((a, d) => a + (+d[c] || 0), 0) / top * 100 + '%'; s.style.background = AGENTS[c]?.color || '#c77dd1'; return s; })); r.append(el('span', { textContent: w === S.me ? 'You' : nameOf(w) }), el('span', { textContent: `${n} in 7 days` }), bar, el('small', { textContent: USED.map(c => `${AGENTS[c]?.name || 'Creatures'} ${l.reduce((a, d) => a + (+d[c] || 0), 0)}`).join(', ') })); return r; }));
}
const OPENS = { fern: /```(?:sketch|json)?\s*\n?\s*\{/, reef: /```(?:game|json)?\s*\n?\s*\{/ }, HAND = /\n?\s*[*_#> ]*(?:HANDOFF|REEFTASK)\s*:?[*_]*:?\s*/;
function reader(id, live) { // turns the answer so far into text and parts, for the one who asked and for everyone watching
  const sk = live.sk = { scene: null, parts: [], things: [], use: false }; let seen = 0;
  return (full, done) => { // text first, then the build, one part per line as it is written
    if (id === 'sol') { const h = full.search(HAND); if (h < 0) { live.text = full.replace(/\n[*_#> ]*(?:H(A(N(D(O(F)?)?)?)?)?|R(E(E(F(T(A(S)?)?)?)?)?)?)$/, ''); return; } live.text = full.slice(0, h).trim(); live.to = /REEFTASK/.test(full.slice(h, h + 24)) ? 'reef' : 'fern'; live.brief = full.slice(h).replace(HAND, '').trim() || ' '; return; }
    const at = full.search(OPENS[id]); live.text = (at < 0 ? full.replace(/```\w*$/, '') : full.slice(0, at)).trim(); if (at < 0) return;
    const lines = full.slice(full.indexOf('{', at)).split('\n'), n = done ? lines.length : lines.length - 1, start = scene => { sk.scene = scene; if (live.watch) watch(live, 1); }, show = live.watch ? world : null;
    for (; seen < n; seen++) {
      const r = id === 'reef' ? gk?.readGame(lines[seen]) : kit?.readLine(lines[seen]); if (!r) continue; if (r.scene) { if (!sk.scene) start(r.scene); continue; } if (sk.parts.length + sk.things.length > 259) continue; if (!sk.scene) start(id === 'reef' ? gk.cleanGame({}) : kit.cleanScene({}));
      if (r.use) { sk.use = true; if (sk.base) show?.addMany(sk.base); } else if (r.thing) { sk.things.push(r.thing); show?.addThing(r.thing); } else { sk.parts.push(r.part); show?.addPart(r.part); }
    } live.parts = sk.parts.length + sk.things.length;
  };
}
async function withBase(live, log) { const o = await current('reef', log); const s = o && { scene: o.game || o.scene, parts: o.game ? o.base : o.parts }; if (!s?.parts.length) return o; live.sketch = s; live.sk.base = s.parts; if (live.sk.use && live.watch && live.building) world?.addMany(s.parts); return o; }
function watch(live, fresh) { live.watch = live.building = true; S.open = null; bar(); const sc = live.sketch && live.sk.things ? { ...live.sk.scene, stage: live.sketch.scene.stage === 'avatar' ? live.sk.scene.stage : live.sketch.scene.stage, size: Math.max(live.sk.scene.size, live.sketch.scene.size || 0) } : live.sk.scene; swap(() => { world?.begin(sc); if (!fresh) pour(live.sk); }); document.body.classList.toggle('build', S.view === 'fern' || S.view === 'reef'); insets(); }
function pour(sk) { if (sk.use && sk.base) world?.addMany(sk.base); sk.parts.forEach(p => world?.addPart(p)); sk.things.forEach(t => world?.addThing(t)); }
const building = () => S.live.reef?.building || S.live.fern?.building;
/* the other one's answer, live */
function overhear(id, s) {
  let l = S.live[id]; if (l && !l.far) return; if (!l || l.id !== s.i) { l = S.live[id] = { id: s.i, far: true, by: s.by, text: '', parts: 0, watch: (!S.open || S.open.auto) && !S.playing }; l.eat = reader(id, l); if (id === 'reef') withBase(l, S.chat.reef.filter(m => m.id !== s.i)).catch(() => {}); world?.mood(id, 'think'); insets(); }
  if (!kit) return void kitReady.then(() => S.live[id] === l && overhear(id, s)); const had = l.sk.scene; l.eat(s.text); if (s.text) world?.mood(id, 'talk'); crew(); if (!had && l.sk.scene && !l.watch && !S.playing) toast(`${nameOf(l.by)} and ${AGENTS[id].name} are building something.`, 'Watch', () => S.live[id] === l && (watch(l), narrow() && aside())); if (S.view === id) drawChat();
}
async function overheard(id, s, k) {
  const l = S.live[id]; if (!l?.far || l.id !== s.i) return; delete S.live[id]; document.body.classList.remove('build'); world?.mood(id, 'idle'); rows.delete(l.id); if (S.view === id) drawChat(); insets(); moods(); crew(); if (!l.building || S.open || building()) return;
  const b = k && /^[\w-]+$/.test(k) && await build(k).catch(() => null); if (S.open || building()) return; if (!b) return home(); S.open = { id: k, name: S.sketches.find(x => x.id === k)?.name || (b.game || b.scene).name, auto: true, ...b }; bar(); swap(showOpen);
}
async function askedAll() { // every prompt either of them ever gave Sol or Fern
  const all = await Promise.all(['sol', 'fern'].map(async to => { let list = S.chat[to]; if (db && S.full[to]) try { const s = await db.collection('chat-' + to).orderBy('t', 'desc').limit(600).get(); list = s.docs.map(d => d.data()); } catch (e) { console.warn('asked', e?.code); } return list.filter(m => m.r === 'u' && typeof m.x === 'string' && !AGENTS[m.by]).map(m => ({ ...m, to })); })); return byTime(all.flat());
}
async function answer(id, again) {
  if (S.live[id]) return; const live = S.live[id] = { id: again || uid(), ctl: new AbortController(), text: '', parts: 0, sk: null }, path = `chat-${id}/${live.id}`; let old = S.chat[id].find(m => m.id === again), then = null;
  const log = again && old ? S.chat[id].filter(m => m.t < old.t) : S.chat[id].slice(), doc = { r: 'a', by: S.me, t: old?.t || Date.now() + 1, x: '', s: 'think' }, job = id === 'sol' ? null : log.filter(m => m.r === 'u').at(-1)?.job; if (job) doc.job = live.job = job;
  world?.mood(id, 'think'); tell({ think: id }); link?.start(id, live.id); live.watch = !S.playing; const eat = reader(id, live), sk = live.sk, made = () => sk.parts.length + sk.things.length; let kept = null; crew(); if (id === 'reef') { const say = l => l.filter(m => m.r === 'u').at(-1)?.x || ''; sk.words = job ? [S.chat.sol.find(m => m.id === job)?.brief, say(S.chat.sol), say(log)].filter(Boolean).join('\n') : say(log); }
  const draw = () => { if (S.view === id) drawChat(); crew(); };
  try {
    const saved = put(path, doc); draw(); // saving and asking run side by side
    const ask = await sample; await kitReady; if (!ask) throw { code: 'none' };
    const open = id === 'reef' ? await withBase(live, log) : await current(id, log), other = Object.fromEntries(CREW.filter(c => c !== id).map(c => [c, S.chat[c]])); if (live.ctl.signal.aborted) throw { code: 'cancelled' };
    const turns = prompt(id, { log, other, asked: id === 'reef' ? await askedAll() : [], plan: S.chat.sol.filter(m => m.brief).at(-1)?.x, notes: S.notes, sketches: S.sketches, open, nameOf });
    const { text, truncated } = await ask(turns, { cache: false, ...THINK[mem.get('think', 'normal')]?.[id] || { modelTier: AGENTS[id].tier }, signal: live.ctl.signal, onText: u => { world?.mood(id, 'talk'); link?.feed(u.text); eat(u.text); draw(); } });
    countUse(id); if (!await saved) throw { code: 'nosave' }; link?.feed(text); eat(text, true); if (job && !made()) throw { code: 'nothing' };
    const end = { x: live.text || (made() ? 'Here it is.' : live.brief ? 'On it.' : ''), s: 'ok' }; if (truncated) end.x += '\n\n(I ran out of room there. Ask me to go on.)'; if (live.brief?.trim()) { end.brief = live.brief.slice(0, 4000); end.job = live.job = live.id; end.to = live.to; }
    if (made()) { const k = kept = await keep(sk, live.sketch); if (k) end.k = k; if (k && ask.eyes) { const n = await selfCheck(id, k, live, ask, draw); if (n) end.x += `\n\nThen I looked at it with my own eyes and ${n}`; } if (sk.fixed?.length) end.x += `\n\nI played it through first and ${sk.fixed.join(', ')}.`; }
    if (await put(path, { ...doc, ...end })) then = { ...doc, ...end, id: live.id };
  } catch (e) {
    console.warn('answer', e?.code, e?.message || e); if (e?.code !== 'nosave') { const why = e?.code === 'cancelled' ? null : e?.code === 'none' ? 'The agents only answer inside Claude. Open the app from its claude.ai link while signed in.' : e?.reason === 'usage_limit' || e?.details?.reason === 'usage_limit' ? 'Your Claude plan is used up for now. It fills up again by itself: see claude.ai, Settings, Usage. Your brother can still ask with his own plan.' : e?.code === 'nothing' ? `${AGENTS[id].name} talked but built nothing. Ask again and the crew carries on from here.` : WHY[e?.code] || 'The answer broke off. Try again.'; const end = { x: e?.code === 'refused' ? '' : live.text, s: e?.code === 'cancelled' ? 'stop' : 'err' }; if (why) end.why = why; if (made() > 7 && !job) { const k = kept = await keep(sk, live.sketch).catch(() => null); if (k) end.k = k; } await put(path, { ...doc, ...end }); }
    if (live.building && !S.open && !S.playing) home();
  } finally { delete S.live[id]; document.body.classList.remove('build'); world?.mood(id, 'idle'); tell({ think: null }); link?.end(kept); rows.delete(live.id); draw(); insets(); moods(); }
  if (then) next(id, then).catch(e => console.warn('next', e));
}
/* ---------- the crew: Sol plans, Fern builds, Reef makes it playable ---------- */
const handed = m => S.chat[m.to === 'reef' ? 'reef' : 'fern'].some(f => f.job === m.job && f.r === 'u');
async function pass(to, msg) { // the next one gets the work, as soon as they are free
  const t = Date.now(); S.pass = { to }; crew(); try { while (S.live[to] && Date.now() - t < 6e5) await new Promise(r => setTimeout(r, 400)); if (S.live[to]) return; if (!await put(`chat-${to}/${uid()}`, { r: 'u', t: Date.now(), s: 'ok', ...msg })) return; } finally { S.pass = null; crew(); }
  if (CREW.includes(S.view) && !document.body.classList.contains('typing')) go(to); answer(to);
}
async function next(id, m) { if (id === 'sol' && m.brief && m.job && m.to === 'reef') await pass('reef', { by: 'sol', x: m.brief, job: m.job }); else if (id === 'sol' && m.brief && m.job) await pass('fern', { by: 'sol', x: m.brief, job: m.job }); else if (id === 'fern' && m.job && m.k) await pass('reef', { by: 'fern', x: `The world is ready: "${S.open?.name || 'my newest build'}". Make it playable.`, k: m.k, job: m.job }); else if (id === 'reef' && m.k && S.open?.id === m.k) { if (narrow()) aside(); toast(`${S.open.name} is ready.`, 'Play', () => play(m.k)); } }
async function toGame(k) { if (!await whoFirst()) return; const s = S.sketches.find(x => x.id === k); if (S.live.reef) return toast('Reef is still busy. One moment.'); go('reef'); await put('chat-reef/' + uid(), { r: 'u', by: S.me, x: `Make "${s?.name || 'this build'}" into a game.`, k, t: Date.now(), s: 'ok' }); answer('reef'); }
function crew() { // who has the work right now
  const at = CREW.slice().reverse().find(id => { const l = S.live[id]; return l && (l.brief || l.job || S.chat[id].find(m => m.id === l.id)?.job); }), now = S.pass?.to || at, e = $('crew'); e.hidden = !now || !!S.playing; if (!now) return; const i = CREW.indexOf(now), key = now + !!S.live[now]?.ctl; if (e.dataset.key === key) return; e.dataset.key = key;
  e.replaceChildren(...CREW.map((c, n) => { const b = el('button', { type: 'button', textContent: ['Sol plans', 'Fern builds', 'Reef makes it'][n], className: n < i ? 'done' : n === i ? 'now' : '' }); b.dataset.go = c; b.style.setProperty('--c', AGENTS[c].color); return b; }), S.live[now]?.ctl ? el('button', { type: 'button', className: 'halt', textContent: 'Stop', onclick: () => S.live[now]?.ctl?.abort() }) : '');
}
function moods() { if (!world) return; for (const id of CREW) { const m = S.chat[id].at(-1); if (!S.live[id]) world.mood(id, m?.s === 'think' && Date.now() - m.t < 4e5 ? 'think' : 'idle'); } }
async function current(id, log) { const mine = log.filter(m => m.k).at(-1), fresh = id === 'reef' && mine?.r === 'u' && log.at(-1)?.id === mine.id; if (S.open && !fresh) return S.open; const k = mine?.k || (id === 'reef' ? S.chat.fern.filter(m => m.k).at(-1)?.k : null), s = S.sketches.find(s => s.id === k); if (!s) return null; const b = await build(k).catch(() => null); return b && { ...b, name: s.name }; }

/* ---------- sketches ---------- */
async function build(id) { if (S.builds.has(id)) return S.builds.get(id); const b = await load('builds/' + id); if (b) S.builds.set(id, b); return b; }
function showOpen() { if (!S.open) world?.showHome(lightNow()); else if (S.open.game) world?.showGame(S.open); else world?.showSketch(S.open); }
async function finish(sk, sketch) { // play the whole thing through before anybody else does
  const [{ playtest }, { heightOf }] = await Promise.all([import('./solid.js'), import('./nature.js')]), g = gk.assemble(gk.honour({ game: sk.scene, use: sketch && (sk.use || sk.parts.length < 12), parts: sk.parts, things: sk.things }, sk.words), sketch), s = g.game; if (!g.base.length && sketch && !sk.parts.length) g.base = sketch.parts;
  if (s.ride === 'watch') return g; try { sk.fixed = playtest(g, heightOf(s.stage, s.size), ['meadow', 'canyon', 'snow', 'jungle'].includes(s.stage) ? -999 : s.stage === 'sea' ? 0 : -.9).log; } catch (e) { console.warn('playtest', e); } return g;
}
/* ---------- souls: a creature stays itself when its world is rebuilt, and lives on while nobody watches ---------- */
const soulOf = s => s?.soul || s?.id, sameName = (a, b) => { a = String(a || '').toLowerCase(); b = String(b || '').toLowerCase(); return a === b || !a || !b || a.includes(b) || b.includes(a); };
function soulFor(g, id) { const h = g.hero || {}, was = h.fresh ? null : S.sketches.find(s => s.hero?.kind === h.kind && sameName(s.hero.name, h.name)); delete h.fresh; return was ? soulOf(was) : id; }
const watched = soul => (S.playing && soulOf(S.sketches.find(s => s.id === S.playing)) === soul) || friends().some(p => typeof p.presence.play === 'string' && soulOf(S.sketches.find(s => s.id === p.presence.play)) === soul);
let living = false, mute = false;
async function souls() { // every minute: whoever has the app open, on any page, lets the quarter hours pass for the creatures nobody is looking at
  if (living || mute || document.hidden || !S.me || !S.sketches.length) return; living = true;
  try { const seen = new Set(), list = S.sketches.filter(s => s.hero && !seen.has(soulOf(s)) && seen.add(soulOf(s))).slice(0, 4);
    for (const s of list) { const k = soulOf(s), path = 'minds/' + k; if (watched(k)) continue; const raw = await load(path); if (!raw) continue; const { cleanMind, offers, live, reflect } = await import('./soul.js'), M = cleanMind(raw); S.minds ||= {}; S.minds[k] = M; if (Date.now() - M.t < 9e5) continue;
      const b = await build(s.id); if (!b?.game) continue; const place = offers(b), from = M.t, news = live(M, place), keepIt = async () => { const now = await load(path); if (watched(k) || (now?.t || 0) > M.t || ((now?.t || 0) !== from && now?.deep !== M.deep)) return false; try { if (db) await db.doc(path).set(M); else await put(path, M); } catch (e) { mute = true; return false; } if (world?.game?.life && !S.playing && soulOf(S.open) === k) world.game.load(JSON.parse(JSON.stringify(M))); return true; };
      const mode = mem.get('think', 'normal'), deep = mode !== 'save' && mem.get('asked') && M.t - Math.max(M.deep, M.born) > 3 * 36e5; if (deep) M.deep = M.t; if (!await keepIt()) continue; if (news.length) { toast(`${s.hero.name || s.name}: ${news.at(-1).x}`, 'Look', () => play(s.id)); if (S.view === 'sketches') drawGallery(); }
      if (deep) { const ask = await sample; if (ask) { countUse('mind'); if (await reflect(M, s.hero, place, ask, { modelTier: 'default', effort: 'low' }).catch(e => { console.warn('reflect', e?.code || e); return false; })) await keepIt(); } } }
  } catch (e) { console.warn('souls', e?.code || e); } living = false;
}
setInterval(souls, 6e4); setTimeout(souls, 9000); document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(souls, 1500); });
async function keep(sk, sketch) { // finish, take its picture, save it for both
  const game = !!sk.scene.win, id = uid(), b = game ? await finish(sk, sketch) : { scene: sk.scene, parts: sk.parts }, name = b.game?.name || sk.scene.name, alive = b.game?.ride === 'watch'; if (alive) b.soul = soulFor(b.game, id); let pic = ''; S.builds.set(id, b); const look = world && !S.playing; if (look) { S.open = { id, name, ...b }; swap(showOpen); try { pic = world.shot(400, 250, 'image/jpeg', .68); } catch {} }
  if (!S.playing) { S.open = { id, name, ...b }; bar(); } if (!await put('builds/' + id, b)) return null; if (!await put('sketches/' + id, { name, by: S.me, t: Date.now(), n: sk.parts.length, stage: sk.scene.stage, pic, ...(game ? { kind: 'game', goal: b.game.goal } : {}), ...(alive ? { soul: b.soul, hero: { kind: b.game.hero.kind, name: b.game.hero.name || '', about: b.game.hero.about || '' } } : {}) })) return null; return id;
}
/* the artist steps back: pictures of the finished work go to Claude, which repairs what looks wrong */
async function selfCheck(id, k, live, ask, draw) {
  const b = S.builds.get(k), mode = mem.get('think', 'normal'); if (!world || S.playing || !b || mode === 'save' || S.open?.id !== k) return ''; const was = live.text; live.text = (was ? was + '\n\n' : '') + 'Built. Now I step back and look at it.'; draw();
  try {
    for (let i = 0; i < 200 && world.held; i++) await new Promise(r => setTimeout(r, 60)); if (live.ctl.signal.aborted || S.open?.id !== k || S.playing) return ''; const images = await world.portraits(), lists = b.game ? [['base', b.base], ['parts', b.parts]] : [['parts', b.parts]], rows = []; lists.forEach(([l, a]) => a.forEach((o, i) => rows.push([l, i, o]))); const say = askedFor(id, live);
    const { text } = await ask([{ role: 'user', content: review({ id, asked: say, scene: b.game || b.scene, rows: rows.map(r => r[2]), things: b.things || [] }) }], { images, cache: false, modelTier: mode === 'deep' ? 'complex' : 'default', signal: live.ctl.signal }); countUse(id); if (S.playing) return '';
    const f = gk.readFix(text, rows.length, !!b.game); if (!f.n) return 'left it as it is. Rare, but it happens.'; const nb = JSON.parse(JSON.stringify(b)), R = rows.map(([l, i]) => [l, nb[l][i]]); for (const [i, o] of f.set) Object.assign(R[i], [R[i][0], o]); const gone = new Set(f.del); for (const [l] of lists) nb[l] = R.filter((r, i) => r[0] === l && !gone.has(i)).map(r => r[1]); nb.parts.push(...f.add); if (f.scene) { const s = nb.game || nb.scene; for (const q of ['time', 'plants', 'waves', 'fog', 'bloom', 'rays', 'soft', 'exposure']) if (f.scene[q] != null) s[q] = f.scene[q]; }
    const c = b.game ? gk.reopen(nb) : { scene: kit.cleanScene(nb.scene), parts: nb.parts }; if (b.game && c.game.ride !== 'watch') { const [{ playtest }, { heightOf, DRY }] = await Promise.all([import('./solid.js'), import('./nature.js')]); playtest(c, heightOf(c.game.stage, c.game.size), DRY.includes(c.game.stage) ? -999 : c.game.stage === 'sea' ? 0 : -.9); }
    if (b.soul) c.soul = b.soul; if (!await put('builds/' + k, c)) return ''; S.builds.set(k, c); if (S.open?.id === k && !S.playing) { S.open = { id: k, name: S.open.name, ...c }; swap(showOpen); bar(); for (let i = 0; i < 200 && world.held; i++) await new Promise(r => setTimeout(r, 60)); try { await put('sketches/' + k, { pic: world.shot(400, 250, 'image/jpeg', .68) }, 'update'); } catch {} } return f.note || `repaired ${f.n} thing${f.n > 1 ? 's' : ''}.`;
  } catch (e) { console.warn('look', e?.code, e?.message); return ''; } finally { live.text = was; }
}
function askedFor(id, live) { const l = S.chat[id].filter(m => m.r === 'u').slice(-2).map(m => m.x), first = S.chat.sol.filter(m => m.r === 'u').at(-1)?.x; return [first && live.job ? 'To Sol: ' + first : '', ...l].filter(Boolean).join('\n').slice(0, 4000); }
function card(s) { const pic = /^data:image\/(jpeg|png|webp);base64,/.test(s.pic || '') ? el('img', { src: s.pic, alt: '', loading: 'lazy' }) : el('div', { className: 'none' }); return el('button', { type: 'button', className: 'card', onclick: () => openSketch(s.id) }, pic, el('div', {}, s.name || 'Sketch', el('small', { textContent: `${s.kind === 'game' ? 'Game. ' : ''}${nameOf(s.by)}, ${ago(s.t)}${s.hero && S.minds?.[soulOf(s)] ? `. Nest ${Math.round(S.minds[soulOf(s)].nest * 100)}%, ${S.minds[soulOf(s)].mem.length} memories` : ''}` }))); }
async function openSketch(id, quiet) { const s = S.sketches.find(x => x.id === id); try { const b = await build(id); if (!b) return toast('That sketch is gone.'); S.open = { id, name: s?.name || (b.game || b.scene).name, ...b }; if (world) swap(showOpen); else if (waking) toast('The 3D is still getting ready. Your sketch opens as soon as it is.'); else { wake(); } bar(); if (narrow() && !quiet) aside(); } catch { toast('Could not open that sketch. Try again.'); } }
function bar() { const o = S.open; tell({ open: o?.id || null }); $('sketchbar').hidden = !o; if (!o) return; $('sk-name').textContent = o.name; if (o.game) { import('./rbx.js'); import(o.game.ride === 'watch' ? './watch.js' : './play.js'); } /* ready before the tap: Safari only copies right away */ const top = o.game && S.scores.find(s => s.g === o.id); $('sk-info').textContent = o.game ? `${o.game.goal || (o.game.ride === 'watch' ? 'A life of its own. You only watch.' : 'A game by Reef.')}${top ? ` Best: ${nameOf(top.by)}, ${Math.floor(top.ms / 60000)}:${String(Math.floor(top.ms / 1000) % 60).padStart(2, '0')}.` : ''}` : `${o.parts.length} pieces. Drag to look around.`; $('sk-play').textContent = o.game ? o.game.ride === 'watch' ? 'Watch' : 'Play' : 'Make it a game'; $('sk-save').hidden = !downloads || !!o.game; $('sketchbar').classList.toggle('game', !!o.game); }
function home() { S.open = null; bar(); swap(() => world?.showHome(lightNow())); moods(); } const closeSketch = home;
let miniId; async function showMini() { const s = S.sketches.find(s => s.kind !== 'game'); if (!world || !s || s.id === miniId) return; miniId = s.id; try { const b = await build(s.id); if (b && miniId === s.id) world.setMini(b.parts); } catch { miniId = null; } }
function drawGallery() { flip($('gallery'), () => $('gallery').replaceChildren(...S.sketches.length ? S.sketches.map(s => tagged(s.id, el('div', { className: 'item' }, card(s), el('div', { className: 'acts' }, el('button', { type: 'button', textContent: 'Delete', onclick: e => { if (e.target.dataset.sure) { put('sketches/' + s.id, null, 'delete').then(ok => ok && put('builds/' + s.id, null, 'delete')); const k = soulOf(s); if (!S.sketches.some(o => o.id !== s.id && soulOf(o) === k)) load('minds/' + k).then(m => m && put('minds/' + k, null, 'delete')).catch(() => {}); /* the mind goes only with its last world */ if (S.open?.id === s.id) home(); } else { e.target.dataset.sure = 1; e.target.textContent = 'Tap again to delete'; setTimeout(() => { if (e.target.isConnected) { delete e.target.dataset.sure; e.target.textContent = 'Delete'; } }, 3500); } } }))))) : [el('p', { className: 'empty', textContent: 'Nothing built yet. Tell Sol what game you want, or ask Fern for a questionable submarine.' })])); }
const tagged = (id, e) => { e.dataset.id = id; return e; };

/* ---------- notes ---------- */
let editing = null;
function drawNotes() {
  if (editing && $('board').querySelector('textarea')) return;
  flip($('board'), () => $('board').replaceChildren(...S.notes.length ? S.notes.map(n => {
    const e = tagged(n.id, el('article', { className: 'note' + (n.done ? ' done' : '') })); e.style.setProperty('--c', colorOf(n.by)); const others = Object.keys(n.seen || {}).filter(i => i !== n.by).map(nameOf);
    if (editing === n.id) { const t = el('textarea', { value: n.x, rows: 4, maxLength: 2000, ariaLabel: 'Edit note' }); e.append(t, el('div', { className: 'acts' }, el('button', { type: 'button', textContent: 'Save', onclick: async () => { const x = t.value.trim(); if (!x) return; if (await put('notes/' + n.id, { x }, 'update')) { editing = null; n.x = x; $('board').replaceChildren(); drawNotes(); } } }), el('button', { type: 'button', textContent: 'Cancel', onclick: () => { editing = null; $('board').replaceChildren(); drawNotes(); } }))); return e; }
    e.append(el('p', { textContent: n.x }), el('small', { textContent: `${nameOf(n.by)}, ${ago(n.t)}${others.length ? `. Seen by ${others.join(', ')}` : ''}` }), el('div', { className: 'acts' }, el('button', { type: 'button', textContent: n.done ? 'Not done' : 'Done', onclick: () => put('notes/' + n.id, { done: !n.done }, 'update') }), el('button', { type: 'button', textContent: 'Edit', onclick: () => { editing = n.id; $('board').replaceChildren(); drawNotes(); $('board').querySelector('textarea')?.focus(); } }), el('button', { type: 'button', textContent: 'Delete', onclick: async () => { const { id, ...d } = n; if (await put('notes/' + id, null, 'delete')) toast('Note deleted', 'Undo', () => put('notes/' + id, d)); } }))); return e;
  }) : [el('p', { className: 'empty', textContent: 'No notes yet. Leave one and it is waiting when your brother opens the app.' })]));
}

/* ---------- you, and who is here ---------- */
let myColor; function drawMe() { const p = S.people[S.me]; if (document.activeElement !== $('me-name')) $('me-name').value = p?.name || ''; const taken = Object.values(S.people).filter(q => q.id !== S.me).map(q => q.color); myColor ||= p?.color || COLORS.find(c => !taken.includes(c)); $('me-colors').querySelector('div')?.remove(); $('me-colors').append(el('div', {}, ...COLORS.map((c, i) => { const b = el('button', { type: 'button', ariaLabel: ['Coral', 'Green', 'Yellow', 'Blue', 'Pink', 'Lilac'][i], onclick: () => { myColor = c; if (S.people[S.me]) put('people/' + S.me, { name: S.people[S.me].name, color: c }); drawMe(); } }); b.style.setProperty('--c', c); b.setAttribute('aria-pressed', myColor === c); return b; }))); }
let after = null; async function whoFirst() { if (S.people[S.me]?.name) return true; if (!S.ready.people) { toast('Still connecting. Try again in a second.'); return false; } after = S.view; go('you'); $('me-name').focus(); toast('Pick a nickname first, so everyone knows who is talking.'); return false; }
let peers = [], offline = false, following = null; const tell = p => { room?.presence(p).catch(() => {}); }, friends = () => peers.filter(p => !p.isMe && p.kind === 'viewer' && p.by);
function drawHere() { // who has the studio open right now; tap someone to see what they see
  const by = new Map(); for (const p of friends()) if (!by.has(p.by) || p.updatedAt > by.get(p.by).updatedAt) by.set(p.by, p);
  const want = [...by.values()].slice(0, 2).map(p => { const q = p.presence, at = AGENTS[q.think]?.name || AGENTS[q.at]?.name, on = following === p.peer, b = [...$('here').children].find(e => e.dataset.id === p.by) || tagged(p.by, el('button', { type: 'button' })); b.onclick = () => follow(on ? null : p); b.textContent = nameOf(p.by) + (narrow() ? '' : on ? ', following' : q.play ? ' is playing' : at ? ` is with ${at}` : ' is here'); b.setAttribute('aria-pressed', on); b.title = on ? 'Stop following' : `See what ${nameOf(p.by)} sees`; b.style.background = colorOf(p.by); return b; });
  if (offline) want.unshift(el('i', { textContent: 'Reconnecting' })); $('here').replaceChildren(...want); document.body.classList.toggle('company', want.length > 0); drawTyping(); drawLine();
}
function drawTyping() { const who = friends().filter(p => p.presence.typing === S.view).map(p => nameOf(p.by)); for (const e of document.querySelectorAll('.typing-now')) { const t = who.length && S.view !== 'home' ? `${who[0]} is ${S.view === 'notes' ? 'writing a note' : 'typing'}` : ''; if (e.dataset.t !== t) { e.dataset.t = t; e.replaceChildren(...t ? [t, el('i'), el('i'), el('i')] : []); } } }
let typeT, typed = null; function typing(at) { clearTimeout(typeT); if (at) typeT = setTimeout(typing, 3500, null); if (at !== typed) { typed = at; tell({ typing: at }); } }
function drawLine() { const n = friends()[0]; $('line').textContent = !room ? 'Not connected. Changes still save and show up, just a little later.' : offline ? 'Reconnecting. Nothing is lost, it catches up by itself.' : !n ? 'Ready. Nobody else has the studio open right now.' : link?.ms == null ? `${nameOf(n.by)} is here. Measuring the line.` : `${nameOf(n.by)} is here. Things take about ${Math.max(1, Math.round(link.ms))} ms to reach them.`; }
/* ---------- playing ---------- */
async function play(id) {
  if (!world) return toast(waking ? 'The 3D is still getting ready. One moment.' : 'Playing needs the 3D view. Switch it on under your name.'); if (S.playing) return; if (!await whoFirst()) return; const mine0 = S.sketches.find(s => s.id === id), there = mine0?.hero && friends().map(p => [p, S.sketches.find(s => s.id === p.presence.play)]).find(([, s]) => s && s.id !== id && soulOf(s) === soulOf(mine0)); if (there) { id = there[1].id; toast(`${nameOf(there[0].by)} is with ${there[1].hero?.name || 'him'} in another world right now. One soul, one place: going there.`); } if (S.open?.id !== id) await openSketch(id, true); if (!S.open?.game || S.open.id !== id) return;
  follow(null); aside(); const wait = performance.now(); while ((world.held || !world.game) && performance.now() - wait < 15000) await new Promise(r => setTimeout(r, 50)); if (!world.game || S.playing) return; S.playing = id; tell({ play: id, typing: null }); crew();
  if (S.open.game.ride === 'watch') { const W = await import('./watch.js'), ask = await sample, mode = mem.get('think', 'normal'), soul = soulOf(S.open); S.run = await W.start({ world, id, name: S.open.name, me: { id: S.me, owner: !!S.owner }, room, nameOf, ask: ask && ((t, o) => ask(t, o).then(r => { countUse('mind'); return r; })), every: { save: 480, deep: 110 }[mode] || 190, tier: { save: { talk: { modelTier: 'quick' }, think: { modelTier: 'quick' } }, deep: { talk: { modelTier: 'complex', effort: 'low' }, think: { modelTier: 'complex' } } }[mode] || {}, loadMind: () => load('minds/' + soul), saveMind: d => put('minds/' + soul, d), onExit: () => { S.playing = S.run = null; tell({ play: null }); insets(); bar(); crew(); if (S.open) swap(showOpen); } }); return; }
  const P = await import('./play.js'), mine = () => S.scores.find(s => s.g === id && s.by === S.me);
  S.run = await P.start({ world, id, name: S.open.name, me: { color: colorOf(S.me) }, room, colorOf, nameOf, scores: () => S.scores.filter(s => s.g === id), saveScore: r => { const was = mine(); if (was && was.ms <= r.ms) return false; const d = { g: id, by: S.me, ms: r.ms, coins: r.coins, t: Date.now() }; S.scores = [...S.scores.filter(s => s !== was), { id: id + '_' + S.me, ...d }].sort((a, b) => a.ms - b.ms); put('scores/' + id + '_' + S.me, d); return true; },
    onExit: () => { S.playing = S.run = null; tell({ play: null }); insets(); bar(); crew(); if (S.open) swap(showOpen); } });
}
const told = new Set(); function invite() { for (const p of friends()) { const g = p.presence.play, k = p.peer + g; if (typeof g !== 'string' || !/^[\w-]+$/.test(g) || told.has(k) || S.playing) continue; told.add(k); toast(`${nameOf(p.by)} is playing ${S.sketches.find(s => s.id === g)?.name || 'a game'}.`, 'Join', () => play(g)); } }
/* looking around together */
function follow(p) { following = p?.peer || null; tell({ follow: p ? { of: p.peer } : null }); drawHere(); if (p) { toast(`You now see what ${nameOf(p.by)} sees. Touch the 3D view to stop.`); keepUp(true); } }
let kept = ''; function keepUp(now) {
  const p = peers.find(p => p.peer === following); if (!following) return; if (!p) { following = null; tell({ follow: null }); return; } const q = p.presence, key = [q.at, q.open].join();
  if (now || key !== kept) { kept = key; const id = typeof q.open === 'string' && /^[\w-]+$/.test(q.open) ? q.open : null; if (id && S.open?.id !== id) openSketch(id, true); else if (!id && S.open) home(); if (TABS.some(t => t[0] === q.at) && q.at !== S.view) go(q.at); }
  if (Array.isArray(q.cam) && q.cam.length === 3 && q.cam.every(Number.isFinite)) world?.look(...q.cam);
}
let camAt = 0; function shareView() { const n = performance.now(); if (!room || S.playing || following || n - camAt < 80 || n - world.lastTouch > 1500 || !friends().length) return; camAt = n; const g = world.goal; tell({ cam: [g.yaw, g.pitch, g.dist].map(x => Math.round(x * 1000) / 1000) }); }

/* ---------- light ---------- */
function lightNow() { const s = mem.get('light', 'auto'), m = mem.get('theme', 'auto'); if (s !== 'auto') return s; if (m === 'dark') return 'night'; const h = new Date().getHours(); if (m === 'light' && (h < 6 || h >= 21)) return 'morning'; return h >= 6 && h < 11 ? 'morning' : h >= 11 && h < 17 ? 'noon' : h >= 17 && h < 21 ? 'sunset' : 'night'; }

/* ---------- dark and bright ---------- */
const isDark = () => { const m = mem.get('theme', 'auto'), v = document.documentElement.dataset.theme; return m !== 'auto' ? m === 'dark' : v ? v === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; };
function paint() { const m = mem.get('theme', 'auto'), r = document.documentElement; if (m === 'auto') delete r.dataset.mode; else r.dataset.mode = m; $('set-theme').value = m; const d = isDark(); $('mode').setAttribute('aria-label', d ? 'Switch to bright mode' : 'Switch to dark mode'); $('mode').classList.toggle('dark', d); document.querySelector('meta[name=theme-color]').content = d ? '#06222b' : '#0b8c9e'; poster(); }
async function theme(m) { // the new look spreads out from the button, then the lagoon follows
  const before = lightNow(); mem.set('theme', m); const b = $('mode').getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2;
  if (document.startViewTransition && !calm) { const t = document.startViewTransition(paint); try { await t.ready; document.documentElement.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${Math.hypot(innerWidth, innerHeight)}px at ${x}px ${y}px)`] }, { duration: 520, easing: 'ease-in-out', pseudoElement: '::view-transition-new(root)' }); await t.finished; } catch {} } else paint();
  if (before !== lightNow() && !S.open && !building()) swap(() => world?.showHome(lightNow()));
}

/* ---------- wiring ---------- */
const grow = () => { const t = $('say'); t.style.height = 'auto'; t.style.height = Math.min(150, t.scrollHeight + 3) + 'px'; };
$('dock').append(...TABS.map(([k, n]) => { const b = el('button', { type: 'button' }); b.dataset.go = k; b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg>`; b.append(n); return b; })); $('dock').prepend(el('i', { id: 'pill' }));
$('mode').onclick = () => theme(isDark() ? 'light' : 'dark'); $('set-theme').onchange = e => theme(e.target.value); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', paint); new MutationObserver(paint).observe(document.documentElement, { attributeFilter: ['data-theme'] });
if (document.fonts) document.fonts.ready.then(pill);
for (const e of ['pointerdown', 'wheel']) $('view').addEventListener(e, () => following && follow(null), { passive: true }); $('dock').addEventListener('click', () => following && follow(null));
document.addEventListener('input', e => { if (e.target.id === 'say' || e.target.closest('#p-notes')) typing(e.target.value.trim() ? S.view : null); });
document.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) go(b.dataset.go); });
$('ask').addEventListener('submit', e => { e.preventDefault(); send(S.view, $('say').value); });
$('say').addEventListener('input', () => { grow(); drafts[S.view] = $('say').value; mem.set('drafts', drafts); });
$('say').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer:fine)').matches) { e.preventDefault(); $('ask').requestSubmit(); } });
for (const t of ['focusin', 'focusout']) document.addEventListener(t, () => setTimeout(() => { document.body.classList.toggle('typing', matchMedia('(pointer:coarse)').matches && /TEXTAREA|INPUT/.test(document.activeElement?.tagName)); insets(); }, 60));
$('older').onclick = () => { S.limit[S.view] += 80; listenChat(S.view); };
$('note-new').value = drafts.note || ''; $('note-new').addEventListener('input', () => { drafts.note = $('note-new').value; mem.set('drafts', drafts); });
$('note-form').addEventListener('submit', async e => { e.preventDefault(); const x = $('note-new').value.trim(); if (!x || !await whoFirst()) return; if (await put('notes/' + uid(), { x, by: S.me, t: Date.now() })) { $('note-new').value = ''; delete drafts.note; mem.set('drafts', drafts); typing(null); } });
$('me-form').addEventListener('submit', async e => { e.preventDefault(); const name = $('me-name').value.trim(); if (!name || !S.me) return; if (await put('people/' + S.me, { name, color: myColor })) { S.people[S.me] = { id: S.me, name, color: myColor }; toast(`Hi ${name}`); if (after) { go(after); after = null; } } });
$('set-light').value = mem.get('light', 'auto'); $('set-light').onchange = e => { mem.set('light', e.target.value); poster(); if (!S.open && !building()) swap(() => world?.showHome(lightNow())); };
/* graphics: a level, or your own mix */
const QS = ['sharp', 'aa', 'shadow', 'mirror', 'ao', 'glow', 'rays', 'fog', 'fps']; let LEVELS = null;
const levelOf = k => k === 'custom' ? { ...LEVELS.high, ...mem.get('mix', {}) } : LEVELS[k] || { ...LEVELS.high, aa: world?.phone ? 2 : 4 };
function looks(apply) { const k = mem.get('look', 'auto'); $('set-look').value = k; $('fine').hidden = k === 'off'; if (!LEVELS) return; const q = levelOf(k); for (const n of QS) { const e = $('q-' + n); if (e.type === 'checkbox') e.checked = !!q[n]; else e.value = String(q[n]); } if (apply && world && k !== 'off') { world.quality(q, k !== 'auto'); world.paused = false; $('view').classList.add('on'); } }
$('set-look').onchange = e => { const k = e.target.value; mem.set('look', k); mem.set('tier', null); mem.set('boot', 0); if (k === 'off') { if (world) world.paused = true; $('view').classList.remove('on'); status(null); poster(); } else if (!world) wake(); looks(true); };
for (const n of QS) $('q-' + n).onchange = () => { const q = {}; for (const m of QS) { const e = $('q-' + m); q[m] = e.type === 'checkbox' ? +e.checked : +e.value; } mem.set('mix', q); mem.set('look', 'custom'); looks(true); };
$('set-think').value = mem.get('think', 'normal'); $('set-think').onchange = e => mem.set('think', e.target.value);
$('set-meter').checked = !!mem.get('meter'); $('set-meter').onchange = e => { mem.set('meter', e.target.checked); $('meter').hidden = !e.target.checked; }; $('meter').hidden = !mem.get('meter'); let frames = 0, since = performance.now(); setInterval(() => { const n = performance.now(); if (!$('meter').hidden) $('meter').textContent = world?.paused || !world ? '3D is off' : `${Math.round(frames / (n - since) * 1000)} fps, ${world.size?.join(' x ') || ''}`; frames = 0; since = n; }, 1000); looks();
$('sk-close').onclick = home; $('sk-play').onclick = () => S.open.game ? play(S.open.id) : toGame(S.open.id); $('sk-change').onclick = () => { const a = S.open.game ? 'reef' : 'fern'; drafts[a] = `Change "${S.open.name}": `; go(a); $('say').focus(); };
$('sk-copy').onclick = async e => { const code = S.open.game?.ride === 'watch' ? kit.luau(S.open.name, [...S.open.base, ...S.open.parts]) : S.open.game ? (await import('./rbx.js')).gameLuau(gk.reopen(S.open)) : kit.luau(S.open.name, S.open.parts); await copy(code, e.target, 'Copied'); toast(S.open?.game?.ride === 'watch' ? 'The world is copied. The mind stays here in the studio: Roblox gets the forest, not the soul. Paste it in Studio: View, Command Bar, Enter.' : S.open?.game ? 'In an empty Roblox Studio place open View, Command Bar, paste, press Enter, then Play.' : 'In Roblox Studio open View, Command Bar, paste, then press Enter.'); };
$('sk-save').onclick = async e => { const b = e.target; if (!world) return toast('Saving a 3D file needs the 3D view switched on.'); b.disabled = true; try { const { glbZip } = await import('./export.js'), parts = S.open.parts, r = kit.buildParts([...parts, ...world.extras(parts)], world.mats); await downloads.save({ filename: (S.open.name.replace(/[^\w \-]/g, '').trim() || 'sketch') + '.zip', data: await glbZip(S.open.name, r.root) }); } catch (x) { if (x?.code !== 'declined') toast('The file could not be saved here.'); } b.disabled = false; };
addEventListener('hashchange', () => go(location.hash.slice(1), false)); addEventListener('resize', () => { insets(); drawHere(); pill(); });
let left = 0; document.addEventListener('visibilitychange', () => { if (document.hidden) { left = Date.now(); return typing(null); } if (db && Date.now() - left > 15000) listenAll(); if (S.view === 'notes') readNotes(); dots(); }); // phones cut the line in the background, so pick it up again
setInterval(() => { if (!document.hidden && AGENTS[S.view]) drawChat(); }, 20000);

async function connect() {
  const c = window.claude; S.me = mem.get('id') || uid(); mem.set('id', S.me);
  if (!c?.use) { sample = Promise.resolve(null); S.ready.people = 1; listenAll(); toast('Preview only: chats and notes are not saved here.'); return; }
  sample = c.use('sample').then(async a => { if (a) try { a.eyes = !!(await a.limits?.())?.images; } catch {} return a; }).catch(() => null); const wait = setTimeout(() => toast('Still connecting to the studio.'), 10000);
  const [d, u] = await Promise.all([c.use('db').catch(() => null), c.use('user').catch(() => null)]); clearTimeout(wait); db = d; S.me = await u?.id?.().catch(() => null) || S.me; S.owner = !!await u?.isOwner?.().catch(() => false); if (!db) toast('Sign in to Claude to see your shared chats and notes.');
  listenAll(); if (AGENTS[S.view]) drawChat(); if (S.view === 'you') drawUse();
  c.use('downloads').then(x => { downloads = x; if (S.open) bar(); }).catch(() => {});
  c.use('room').then(r => {
    room = r; if (!r) return drawLine(); tell({ at: S.view, open: S.open?.id || null }); let lost;
    link = new Link(r, { op: heard, say: overhear, over: overheard, ms: drawLine, line: up => { clearTimeout(lost); if (up) { offline = false; drawHere(); } else lost = setTimeout(() => { offline = true; drawHere(); }, 3000); }, peers: (all, joined) => { peers = all; if (joined.some(p => !p.isMe) && link?.out) link.out.sent = 0; drawHere(); keepUp(); invite(); } });
  }).catch(() => {});
}
/* ---------- waking the 3D world: always behind the app, never in front of it ---------- */
function poster() { $('poster').src = `scene/${lightNow()}-${innerWidth < innerHeight ? 'tall' : 'wide'}.jpg`; }
function status(text, part, label, act) { const s = $('load'); s.hidden = !text; if (!text) return; $('load-text').textContent = text; $('load-bar').hidden = part == null; $('load-bar').style.setProperty('--p', part || 0); const b = $('load-go'); b.hidden = !label; b.textContent = label || ''; b.onclick = act || null; }
function show() { const l = [S.live.reef, S.live.fern].find(l => l?.sk?.scene); if (l) { l.building = true; world.begin(l.sk.scene); pour(l.sk); } else if (S.open) showOpen(); else return false; return true; }
let waking = false;
async function wake() {
  if (world || waking) return; const look = mem.get('look', 'auto'), tries = mem.get('boot', 0); // tries: earlier starts that never finished, so this device needs something lighter
  if (look === 'off') return; if (tries > 1) return status('The 3D view was too much for this device last time.', null, 'Try again', () => { mem.set('boot', 1); wake(); });
  waking = true; mem.set('boot', tries + 1); const back = () => mem.set('boot', tries), lite = tries > 0 || mem.get('tier') === 'lite'; addEventListener('pagehide', back);
  try {
    status('Filling the lagoon', 0); const [{ World, LEVELS: levels }] = await Promise.all([import('./world.js'), kitReady]); status('Waking up the crew', .1);
    const w = new World($('view'), { phone: matchMedia('(pointer:coarse)').matches || innerWidth < 700, still: calm, lite }); LEVELS = levels; if (!['auto', 'off'].includes(look) && !lite) w.quality(levelOf(look), true); const lit = lightNow(); await w.open(lit, p => status('Waking up the crew', .1 + p * .9)); if (w.lost) throw Error('graphics lost');
    world = w; looks(); world.onBot = id => go(id); world.onLife = l => { const id = soulOf(S.open); if (id) load('minds/' + id).then(m => { if (m && world.game === l && !l.playing) l.load(m); }).catch(() => {}); }; world.onMini = () => S.sketches[0] && openSketch(S.sketches[0].id); insets(); world.insetNow = { ...world.inset };
    world.onLost = () => { S.run?.exit(); $('view').classList.remove('on'); mem.set('tier', 'lite'); }; world.onBack = () => { world.scale = world.top = .6; world.saver = 1; if (!show()) world.showHome(lightNow()); $('view').classList.add('on'); };
    const draw = world.render.bind(world), tags = { sol: $('tag-sol'), fern: $('tag-fern'), reef: $('tag-reef') }; let drawn = 0; world.render = dt => { draw(dt); frames++; shareView(); if (++drawn === 12) { removeEventListener('pagehide', back); mem.set('boot', 0); if (lite) mem.set('tier', 'lite'); } if (S.view === 'home') for (const id in tags) { const p = world.mode === 'home' && world.spot(id), g = tags[id]; g.classList.toggle('on', !!p); if (p) g.style.transform = `translate(${Math.max(8, Math.min(innerWidth - g.offsetWidth - 8, p[0] - g.offsetWidth / 2))}px,${p[1] - g.offsetHeight}px)`; } };
    world.render(0); world.start(); $('view').classList.add('on'); status(null); if (!show()) { if (lit !== lightNow()) swap(() => world.showHome(lightNow())); } if (!S.open && AGENTS[S.view]) world.focus(S.view); showMini(); moods(); window.lagoon = { world, S };
  } catch (e) { console.error(e); removeEventListener('pagehide', back); status('This device cannot show the 3D view. Chats, notes and sketches still work.', null, 'OK', () => status(null)); }
  waking = false;
}
paint(); go(location.hash.slice(1), false); connect(); setTimeout(wake, 120); // the app paints and answers taps first
