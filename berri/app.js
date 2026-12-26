'use strict';
{
const KEY = 'berri-planner-v1';
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* dates are always local, written YYYY-MM-DD */
const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const dt = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const plus = (s, n) => { const d = dt(s); d.setDate(d.getDate() + n); return iso(d); };
const now = () => iso(new Date());
const fmt = (s, o) => dt(s).toLocaleDateString('en-GB', o);
const isDate = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && iso(dt(s)) === s;

const PARTS = [['morning', 'Morning'], ['day', 'Daytime'], ['evening', 'Evening'], ['any', 'Any time']];
const MEALS = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];
const TAGS = ['Home-made', 'Fruit or veg', 'Eating out', 'Treat'];
const FEELS = ['Energised', 'Just right', 'Still hungry', 'Too full'];
const MOODS = ['Lovely', 'Good', 'Okay', 'Tired', 'Tough'];
const IDEAS = [['Make the bed', 'morning'], ['Morning skincare', 'morning'], ['Take vitamins', 'morning'], ['Go for a walk', 'day'], ['Tidy for 10 minutes', 'day'], ['Evening skincare', 'evening'], ['Read a few pages', 'evening'], ['Phone away before bed', 'evening']];
const SAVE_IDEAS = ['Holiday', 'New phone', 'Concert ticket', 'Rainy day', 'Gifts', 'Something pretty'];
const CURS = ['EUR', 'GBP', 'USD', 'CHF', 'PLN', 'SEK', 'DKK', 'NOK', 'CZK', 'TRY', 'CAD', 'AUD'];
const GO = { notebook: 'Open my diary', reading: 'Read a little', todo: 'Open my list', routines: 'My routines', food: 'Food and water', balance: 'My basket', savings: 'My savings', feel: 'Talk to Bibi' };
const DOW = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const wd = s => (dt(s).getDay() + 6) % 7; // Monday = 0

/* ---------- money: whole cents, never fractions ---------- */
const MAX = 99999999999;
const money = c => (c / 100).toLocaleString(undefined, { style: 'currency', currency: S.cur, minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 });
const plain = c => c % 100 ? (c / 100).toFixed(2) : String(c / 100);
function cents(x) { // takes 12,50 and 12.50 and 1.500 and 1,234.50
  x = x.replace(/[\s'’]/g, '');
  if (!/^\d[\d.,]*$/.test(x)) return 0;
  const m = x.match(/^(.*)[.,](\d{1,2})$/), n = +((m ? m[1] : x).replace(/[.,]/g, '')) * 100 + (m ? +m[2].padEnd(2, '0') : 0);
  return n > 0 && n <= MAX ? n : 0;
}
/* one ledger for everything. Places: 'out' (the world), 'bal' (basket), 'pot' (savings), 'g:<goal id>' (a jar) */
const at = k => S.tx.reduce((n, x) => n + (x.to === k ? x.a : 0) - (x.from === k ? x.a : 0), 0);
const saved = g => at('g:' + g.id);
const goals = () => S.goals.filter(g => !g.gone);
const inSavings = () => goals().reduce((n, g) => n + saved(g), at('pot'));
function move(from, to, a, note = '') { const x = { id: uid(), d: now(), from, to, a, note }; S.tx.push(x); return x; }
function unmove(id) { // take a movement back, unless that would leave a place below zero
  const x = S.tx.find(x => x.id === id); if (!x) return true;
  if (x.to !== 'out' && at(x.to) < x.a) return false;
  S.tx = S.tx.filter(y => y !== x); return true;
}

/* ---------- saved data ---------- */
const arr = x => Array.isArray(x) ? x : [];
const str = (x, n = 300) => typeof x === 'string' ? x.slice(0, n) : '';
const int = (x, a, b, d) => Number.isInteger(x) && x >= a && x <= b ? x : d;
function clean(o) {
  o = o && typeof o === 'object' ? o : {};
  const s = { name: str(o.name, 30), welcomed: !!o.welcomed, goal: int(o.goal, 1, 16, 8), cur: CURS.includes(o.cur) ? o.cur : 'EUR', ai: str(o.ai, 200).trim(), read: int(o.read, 1, 240, 20), routines: [], todos: [], goals: [], tx: [], books: [], reads: [], pages: [], timer: null, chat: { feel: [], ask: [] }, log: {} };
  for (const r of arr(o.routines)) if (r && str(r.t)) s.routines.push({ id: str(r.id, 40) || uid(), t: str(r.t), p: PARTS.some(p => p[0] === r.p) ? r.p : 'any', d: arr(r.d).filter(n => Number.isInteger(n) && n >= 0 && n < 7), from: isDate(r.from) ? r.from : now(), end: isDate(r.end) ? r.end : '' });
  for (const t of arr(o.todos)) if (t && str(t.t)) s.todos.push({ id: str(t.id, 40) || uid(), t: str(t.t), due: isDate(t.due) ? t.due : '', star: !!t.star, done: isDate(t.done) ? t.done : '' });
  for (const g of arr(o.goals)) if (g && str(g.t)) {
    const id = /^[a-z0-9]{1,40}$/i.test(g.id) ? g.id : uid();
    s.goals.push({ id, t: str(g.t, 80), target: int(g.target, 1, MAX, 10000), by: isDate(g.by) ? g.by : '', gone: !!g.gone });
    for (const e of arr(g.log)) if (e && isDate(e.d) && int(e.a, -MAX, MAX, 0)) s.tx.push({ id: str(e.id, 40) || uid(), d: e.d, from: e.a > 0 ? 'out' : 'g:' + id, to: e.a > 0 ? 'g:' + id : 'out', a: Math.abs(e.a), note: '' }); // first version kept a log per jar
  }
  const place = k => ['out', 'bal', 'pot'].includes(k) || s.goals.some(g => 'g:' + g.id === k);
  for (const x of arr(o.tx)) if (x && place(x.from) && place(x.to) && x.from !== x.to && int(x.a, 1, MAX, 0) && isDate(x.d)) s.tx.push({ id: str(x.id, 40) || uid(), d: x.d, from: x.from, to: x.to, a: x.a, note: str(x.note, 80) });
  for (const x of arr(o.books)) if (x && str(x.t)) s.books.push({ id: str(x.id, 40) || uid(), t: str(x.t, 120), by: str(x.by, 80), pages: int(x.pages, 0, 99999, 0), page: int(x.page, 0, 99999, 0), done: isDate(x.done) ? x.done : '' });
  for (const x of arr(o.reads)) if (x && isDate(x.d) && int(x.m, 1, 1440, 0)) s.reads.push({ id: str(x.id, 40) || uid(), b: str(x.b, 40), d: x.d, m: x.m });
  for (const x of arr(o.pages)) if (x) s.pages.push({ id: str(x.id, 40) || uid(), t: str(x.t, 80), x: str(x.x, 20000), d: isDate(x.d) ? x.d : now() });
  const T = o.timer; if (T && typeof T === 'object') s.timer = { b: str(T.b, 40), start: Number.isFinite(T.start) ? T.start : 0, acc: Number.isFinite(T.acc) ? Math.max(0, T.acc) : 0, goal: int(T.goal, 0, 240, 0), rung: !!T.rung };
  for (const k of ['feel', 'ask']) s.chat[k] = arr(o.chat?.[k]).filter(m => m && str(m.t, 5000)).slice(-60).map(m => ({ w: m.w === 'me' ? 'me' : 'berry', t: str(m.t, 5000), go: arr(m.go).filter(x => GO[x]) }));
  for (const [k, l] of Object.entries(o.log && typeof o.log === 'object' ? o.log : {})) if (isDate(k) && l && typeof l === 'object')
    s.log[k] = { r: arr(l.r).filter(x => typeof x === 'string'), w: int(l.w, 0, 16, 0), mood: int(l.mood, 0, 4, -1), note: str(l.note, 5000), good: str(l.good, 1000),
      meals: arr(l.meals).filter(m => m && str(m.t)).map(m => ({ id: str(m.id, 40) || uid(), k: int(m.k, 0, 3, 3), t: str(m.t), tags: arr(m.tags).filter(n => Number.isInteger(n) && n >= 0 && n < 4), feel: int(m.feel, 0, 3, -1) })) };
  return s;
}
let S = null, LOCK = null; // LOCK = { key, salt } while a passcode is set
let chain = Promise.resolve(), queued = false;
const b64 = u => { let t = ''; for (const c of new Uint8Array(u)) t += String.fromCharCode(c); return btoa(t); };
const un64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
async function makeKey(pass, salt) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass.normalize('NFKC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600000 }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function seal(text, L) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return JSON.stringify({ lock: 1, salt: b64(L.salt), iv: b64(iv), data: b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, L.key, new TextEncoder().encode(text))) });
}
async function unseal(box, pass) { // throws when the passcode is wrong
  const salt = un64(box.salt), key = await makeKey(pass, salt);
  const raw = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un64(box.iv) }, key, un64(box.data));
  return { o: JSON.parse(new TextDecoder().decode(raw)), L: { key, salt } };
}
const noSave = () => toast('Could not save on this device');
function save() {
  if (!S) return;
  if (!LOCK) { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { noSave(); } return; }
  if (queued) return; queued = true; // several changes in a row become one encrypted write
  chain = chain.then(async () => { queued = false; localStorage.setItem(KEY, await seal(JSON.stringify(S), LOCK)); }).catch(noSave);
}
const EMPTY = Object.freeze({ r: [], w: 0, meals: [], mood: -1, note: '', good: '' });
const look = d => S.log[d] || EMPTY;
const log = d => S.log[d] ||= { r: [], w: 0, meals: [], mood: -1, note: '', good: '' };

let tab = 'today', day = now(), today = day, month = day.slice(0, 7), filter = 'open', bounce = false, page = '', bookId = '', goalMin = 20, busy = '', lastSub = {}, open = false, turn = 0;

const due = (r, d) => r.d.includes(wd(d)) && d >= r.from && (!r.end || d < r.end);
const dayRoutines = d => S.routines.filter(r => due(r, d));
function streak(r) {
  let n = 0;
  for (let d = today; d >= r.from; d = plus(d, -1)) {
    if (!due(r, d)) continue;
    if (look(d).r.includes(r.id)) n++; else if (d !== today) break;
  }
  return n;
}

/* ---------- places ---------- */
const { berri, bibi, mini, heart, cross, gear } = Art;
const cup = Art.glass;
const GROUPS = [['today', 'Today', [['today', 'Today']]], ['plan', 'Plan', [['routines', 'Routines'], ['todo', 'To-do'], ['food', 'Food']]], ['money', 'Money', [['balance', 'Balance'], ['savings', 'Savings']]], ['cosy', 'Cosy', [['notebook', 'Diary'], ['reading', 'Reading']]], ['chat', 'Chat', [['ask', 'Berri'], ['feel', 'Bibi']]]];
const groupOf = t => GROUPS.find(g => g[2].some(x => x[0] === t));
const jar = g => Art.jar(Math.min(1, saved(g) / g.target));

function goalCard(g) {
  const n = saved(g), left = g.target - n, days = g.by ? Math.round((dt(g.by) - dt(today)) / 864e5) : 0, weeks = Math.max(1, Math.ceil(days / 7));
  const hint = left <= 0 ? 'You did it! The jar is full.' : !g.by ? money(left) + ' to go' : days < 0 ? `${money(left)} to go. The date has passed, tap the name to change it.`
    : days < 7 ? `${money(left)} to go by ${fmt(g.by, { day: 'numeric', month: 'long' })}` : `About ${money(Math.ceil(left / weeks / 100) * 100)} a week to get there by ${fmt(g.by, { day: 'numeric', month: 'long', year: 'numeric' })}`;
  return `<li class="goal">${jar(g)}<div>${b('editG', g.id, `<h2>${esc(g.t)}</h2>`, 'gname', `aria-label="Edit ${esc(g.t)}"`)}<p><b>${money(n)}</b> of ${money(g.target)}</p><p class="hint">${hint}</p><div class="chips">${b('put', g.id, 'Add money', 'go', `aria-label="Add money to ${esc(g.t)}"`)}${n > 0 ? b('take', g.id, 'Take out', '', `aria-label="Take money out of ${esc(g.t)}"`) : ''}</div></div></li>`;
}

/* ---------- pieces ---------- */
const b = (a, id, inner, cls = '', extra = '') => `<button type="button" data-a="${a}" data-id="${esc(id)}" class="${cls}" ${extra}>${inner}</button>`;
const press = x => `aria-pressed="${!!x}"`;
function week() {
  const end = day > plus(today, -7) ? today : plus(day, 3);
  return '<div class="week">' + [6, 5, 4, 3, 2, 1, 0].map(n => { const d = plus(end, -n); return b('day', d, `<small>${d === today ? 'Today' : DOW[wd(d)]}</small>${dt(d).getDate()}`, '', press(d === day) + ` aria-label="${fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })}"`); }).join('') + '</div>';
}
function routineRow(r, edit) {
  const on = look(day).r.includes(r.id), n = streak(r);
  const sub = n > 1 ? `<small>${n} times in a row</small>` : '';
  return `<li class="row ${on ? 'done' : ''}">${b('tick', r.id, heart, 'tick', press(on) + ` aria-label="Done: ${esc(r.t)}"`)}${edit ? b('editR', r.id, `<span>${esc(r.t)}</span>${sub}`, 'txt', `aria-label="Edit ${esc(r.t)}"`) : `<div class="txt"><span>${esc(r.t)}</span>${sub}</div>`}</li>`;
}
function todoRow(t) {
  const late = t.due && !t.done && t.due < today;
  const when = !t.due ? '' : t.due === today ? 'Today' : t.due === plus(today, 1) ? 'Tomorrow' : fmt(t.due, { weekday: 'short', day: 'numeric', month: 'short' });
  return `<li class="row ${t.done ? 'done' : ''}">${b('done', t.id, heart, 'tick', press(t.done) + ` aria-label="Done: ${esc(t.t)}"`)}${b('editT', t.id, `<span>${esc(t.t)}</span>${when ? `<small class="${late ? 'late' : ''}">${late ? 'Was due ' : ''}${when}</small>` : ''}`, 'txt', `aria-label="Edit ${esc(t.t)}"`)}${b('star', t.id, Art.star(t.star), 'x', press(t.star) + ' aria-label="Important"')}</li>`;
}
function water() {
  const w = look(day).w;
  return `<section class="water"><div class="head"><h2>Water</h2><b>${w} of ${S.goal} glasses</b></div><div class="cups">${Array.from({ length: Math.max(S.goal, w) }, (_, i) => b('water', i + 1, cup(i < w), '', press(i < w) + ` aria-label="Glass ${i + 1}"`)).join('')}${w >= S.goal && w < 16 ? b('water', w + 1, '<b>+1</b>', '', 'aria-label="One more glass"') : ''}</div></section>`;
}
const moods = () => `<div class="moods">${MOODS.map((m, i) => b('mood', i, mini(i) + m, '', press(look(day).mood === i))).join('')}</div>`;
const order = (a, c) => (c.star - a.star) || (a.due || '9').localeCompare(c.due || '9');
const dayName = () => day === today ? 'today' : fmt(day, { weekday: 'long' });

/* ---------- screens ---------- */
const V = {
  today() {
    const rs = dayRoutines(day), h = new Date().getHours(), part = h < 12 ? 'morning' : h < 17 ? 'day' : 'evening';
    const nowRs = day === today ? rs.filter(r => r.p === part || r.p === 'any') : rs;
    const done = rs.filter(r => look(day).r.includes(r.id)).length;
    const td = S.todos.filter(t => t.done ? t.done === today && (t.star || t.due) : t.star || (t.due && t.due <= today)).sort(order);
    return week() + (day === today ? tiles() : '') + `<section><div class="head"><h2>${day === today ? { morning: 'This morning', day: 'This afternoon', evening: 'This evening' }[part] : 'Routines'}</h2>${b('tab', 'routines', 'All routines', 'link')}</div>
    ${rs.length ? `<div class="bar" role="img" aria-label="${done} of ${rs.length} routines done"><i style="width:${done / rs.length * 100}%"></i></div>` : ''}
    ${nowRs.length ? `<ul>${nowRs.map(r => routineRow(r)).join('')}</ul>` : `<div class="empty"><p>${rs.length ? 'Nothing planned for this part of the day.' : 'No routines for this day yet.'}</p>${rs.length ? '' : b('addR', '', 'Add a routine', 'btn')}</div>`}</section>
    ${day === today ? `<section><div class="head"><h2>To do today</h2>${b('tab', 'todo', 'Whole list', 'link')}</div>${td.length ? `<ul>${td.map(todoRow).join('')}</ul>` : '<div class="empty"><p>Nothing due. Star something on your list to see it here.</p></div>'}</section>` : ''}
    ${water()}${day === today && goals().some(g => saved(g) < g.target) ? `<section><div class="head"><h2>Saving for</h2>${b('tab', 'savings', 'All savings', 'link')}</div><ul>${goals().filter(g => saved(g) < g.target).slice(0, 2).map(g => `<li class="row"><div class="txt"><span>${esc(g.t)}</span><small>${money(saved(g))} of ${money(g.target)}</small></div>${b('put', g.id, 'Add', 'link', `aria-label="Add money to ${esc(g.t)}"`)}</li>`).join('')}</ul></section>` : ''}<section><h2>How ${day === today ? 'are you feeling' : 'did you feel'}?</h2>${moods()}</section>${day === today ? `<section class="desk small3">${diaryBook('toD')}<div><h2>Dear diary</h2><p class="hint">${look(today).note || look(today).good ? 'You wrote something today. Tap to read or add more.' : 'Tap the book to write about today.'}</p></div></section>` : ''}`;
  },
  routines() {
    const rs = dayRoutines(day), rest = S.routines.filter(r => !r.end && !due(r, day));
    return week() + PARTS.map(([k, n]) => { const g = rs.filter(r => r.p === k); return g.length ? `<section><h2>${n}</h2><ul>${g.map(r => routineRow(r, 1)).join('')}</ul></section>` : ''; }).join('')
      + (rs.length ? '' : '<section class="empty"><h2>A fresh start</h2><p>Add the small things you want to do most days. You choose which days they show up.</p></section>')
      + `<section>${b('addR', '', 'Add a routine', 'btn')}</section>`
      + (rest.length ? `<section><h2>On other days</h2><ul>${rest.map(r => `<li class="row">${b('editR', r.id, `<span>${esc(r.t)}</span><small>${r.d.map(n => DOW[n]).join(', ')}</small>`, 'txt')}</li>`).join('')}</ul></section>` : '');
  },
  food() {
    const ms = look(day).meals;
    return week() + water() + MEALS.map((n, k) => { const g = ms.filter(m => m.k === k); return `<section style="margin-bottom:14px"><div class="head"><h2>${n}${k === 3 ? 's' : ''}</h2>${b('addM', k, 'Add', 'link', `aria-label="Add ${n.toLowerCase()}"`)}</div><ul>${g.map(m => `<li class="row">${b('editM', m.id, `<span>${esc(m.t)}</span>${m.tags.length || m.feel >= 0 ? `<small>${[...m.tags.map(i => TAGS[i]), m.feel >= 0 ? 'Felt: ' + FEELS[m.feel].toLowerCase() : ''].filter(Boolean).join(', ')}</small>` : ''}`, 'txt')}</li>`).join('')}</ul></section>`; }).join('')
      + `<section style="margin-top:30px"><h2>Last 7 days</h2><p style="color:var(--soft);margin-bottom:8px">Water, and how many meals you noted</p>${[6, 5, 4, 3, 2, 1, 0].map(n => { const d = plus(today, -n), l = look(d); return `<div class="wk"><span>${DOW[wd(d)]}</span><div class="bar"><i style="width:${Math.min(100, l.w / S.goal * 100)}%"></i></div><span>${l.w} · ${l.meals.length} meal${l.meals.length === 1 ? '' : 's'}</span></div>`; }).join('')}</section>`;
  },
  todo() {
    const open = S.todos.filter(t => !t.done).sort(order), dn = S.todos.filter(t => t.done).sort((a, c) => c.done.localeCompare(a.done));
    const list = filter === 'open' ? open : dn;
    return `<form class="add" data-f="todo"><input id="newTodo" maxlength="300" aria-label="New to-do" placeholder="What needs doing?" autocomplete="off" enterkeyhint="done"><button class="btn">Add</button></form>
    <div class="chips">${b('filter', 'open', `To do (${open.length})`, '', press(filter === 'open'))}${b('filter', 'done', `Done (${dn.length})`, '', press(filter === 'done'))}</div>
    ${list.length ? `<ul>${list.map(todoRow).join('')}</ul>` : `<div class="empty"><p>${filter === 'open' ? 'All clear. Enjoy it!' : 'Finished things will collect here.'}</p></div>`}
    ${filter === 'done' && dn.length ? b('clear', '', 'Clear done', 'btn alt', 'style="margin-top:14px"') : ''}
    ${filter === 'open' && open.length ? '<p class="saved">Tap a to-do to give it a date or change it.</p>' : ''}`;
  },
  balance() {
    const c = at('bal'), u = Art.unit(c), list = S.tx.filter(x => x.from === 'bal' || x.to === 'bal').reverse();
    return `<section class="paper mid"><p>In your basket</p><div class="big sum">${money(c)}</div>${Art.basket(c)}<p class="hint">${c ? `Each berry is ${money(u)}${c % u ? ', and the little one is the rest' : ''}.` : 'Your basket is empty. Add what you have right now.'}</p>
    <div class="acts">${b('cash', 'in', 'Money in', 'btn')}${c ? b('cash', 'spend', 'I spent', 'btn alt') : ''}</div>${c ? `<div class="acts tight">${b('cash', 'save', 'Move to savings', 'btn alt')}</div>` : ''}</section>
    <section><div class="head"><h2>What happened</h2>${b('cash', 'setbal', 'Correct balance', 'link')}</div>${list.length ? `<ul>${list.slice(0, 40).map(x => txRow(x, 'bal')).join('')}</ul>${list.length > 40 ? '<p class="saved">Showing the latest 40.</p>' : ''}` : '<div class="empty"><p>Money in, money out and moves to savings show up here.</p></div>'}</section><p class="saved">Berri only keeps count. No real money moves and no bank is connected.</p>`;
  },
  savings() {
    const gs = goals(), open = gs.filter(g => saved(g) < g.target), full = gs.filter(g => saved(g) >= g.target), pot = at('pot'), list = S.tx.filter(x => x.from === 'pot' || x.to === 'pot').reverse();
    const c = inSavings(), u = Art.unit(c), n = Math.floor(c / u), rest = c % u ? 1 : 0;
    return `<section class="paper"><p>Savings account</p><div class="big sum">${money(c)}</div><div class="field" id="field" data-n="${n}" data-r="${rest}" role="img" aria-label="Strawberry field with ${n + rest} ripe strawberries">${Art.field(n, rest)}</div><p class="hint">${c ? `Each strawberry is ${money(u)}${rest ? ', and the little one is the rest' : ''}.` : 'Nothing is ripe yet. Move some money here and watch it grow.'} ${gs.length ? `${money(pot)} free, ${money(inSavings() - pot)} in jars.` : 'Connected with your basket: what you move leaves one and lands in the other.'}</p>
    <div class="acts">${b('cash', 'save', 'From balance', 'btn')}${pot ? b('cash', 'back', 'To balance', 'btn alt') : ''}</div><div class="center">${b('cash', 'setpot', 'Correct the free savings', 'link')}</div></section>
    <section><div class="head"><h2>My jars</h2>${gs.length ? b('addG', '', 'New goal', 'link') : ''}</div>${gs.length ? `<ul>${[...open, ...full].map(goalCard).join('')}</ul>` : `<div class="empty"><p>What are you saving for? Choose anything you like and how much it costs.</p><div class="chips onpink">${SAVE_IDEAS.map((x, i) => b('addG', i, x)).join('')}</div>${b('addG', '', 'My own goal', 'btn')}</div>`}</section>
    ${list.length ? `<section><h2>What happened</h2><ul>${list.slice(0, 20).map(x => txRow(x, 'pot')).join('')}</ul></section>` : ''}`;
  },
  notebook() {
    if (page) {
      const g = S.pages.find(x => x.id === page);
      if (g) return `<section><div class="head">${b('page', '', 'All pages', 'link')}${b('delP', g.id, 'Delete page', 'link')}</div><div class="nb"><input id="pt" class="nbt" data-pg="t" maxlength="80" value="${esc(g.t)}" placeholder="Give it a title" aria-label="Title" autocomplete="off"><textarea id="px" data-pg="x" maxlength="20000" aria-label="Page text" placeholder="Write anything">${esc(g.x)}</textarea></div><p class="saved">Saves as you type.</p></section>`;
      page = '';
    }
    const l = look(day), first = month + '-01', len = new Date(+month.slice(0, 4), +month.slice(5), 0).getDate();
    return `${open ? `<section><div class="openb"><div class="nb"><div class="nbh">${b('day', plus(day, -1), Art.ic('<path d="M15 5l-7 7 7 7"/>', 2.6), 'x', 'aria-label="Day before"')}<h2>${fmt(day, { weekday: 'long', day: 'numeric', month: 'short' })}</h2>${b('day', plus(day, 1), Art.ic('<path d="M9 5l7 7-7 7"/>', 2.6), 'x', 'aria-label="Next day"' + (day >= today ? ' disabled style="visibility:hidden"' : ''))}</div>
    ${moods()}<label for="good">One good thing</label><input id="good" data-n="good" maxlength="1000" value="${esc(l.good)}" placeholder="big or tiny" autocomplete="off">
    <label for="note">Dear diary,</label><textarea id="note" data-n="note" maxlength="5000" placeholder="what’s on your mind?">${esc(l.note)}</textarea></div>${turn ? `<i class="leaf ${turn < 0 ? 'back' : ''}"></i>` : ''}</div><div class="head"><p class="saved">Saves as you type, only on this phone.</p>${b('shut', '', 'Close the diary', 'link')}</div></section>` : `<section class="desk">${diaryBook('openD')}<p class="hint">Tap the diary to open it</p></section>`}
    <section><div class="head"><h2>My pages</h2>${b('newP', '', 'New page', 'link')}</div>${S.pages.length ? `<ul>${[...S.pages].reverse().map(g => `<li class="row">${b('page', g.id, `<span>${esc(g.t || 'Untitled')}</span><small>${fmt(g.d, { day: 'numeric', month: 'short', year: 'numeric' })}</small>`, 'txt')}</li>`).join('')}</ul>` : '<div class="empty"><p>For lists, recipes, letters or ideas that don’t belong to one day.</p></div>'}</section>
    <section><div class="head">${b('month', -1, 'Earlier', 'link')}<h2>${fmt(first, { month: 'long', year: 'numeric' })}</h2>${b('month', 1, 'Later', 'link', month >= today.slice(0, 7) ? 'disabled style="visibility:hidden"' : '')}</div>
    <div class="cal">${DOW.map(d => `<b>${d}</b>`).join('')}${'<i></i>'.repeat(wd(first))}${Array.from({ length: len }, (_, i) => { const d = month + '-' + String(i + 1).padStart(2, '0'), m = look(d).mood; return b('day', d, m >= 0 ? mini(m) : i + 1, '', press(d === day) + (d > today ? ' disabled' : '') + ` aria-label="${i + 1}${m >= 0 ? ', ' + MOODS[m] : ''}"`); }).join('')}</div></section>`;
  },
  reading() {
    const T = S.timer, open = S.books.filter(x => !x.done), done = S.books.filter(x => x.done);
    if (!open.some(x => x.id === bookId)) bookId = open[0]?.id || '';
    const name = T && S.books.find(x => x.id === T.b)?.t, mins = d => S.reads.filter(x => x.d === d).reduce((n, x) => n + x.m, 0);
    const card = T ? `<p>${name ? 'Reading ' + esc(name) : 'Reading time'}</p>${ring()}<div class="acts">${b(T.start ? 'pauseT' : 'goT', '', T.start ? 'Pause' : 'Carry on', 'btn alt')}${b('endT', '', 'Finish', 'btn')}</div>`
      : `${Art.book}${open.length ? `<label class="f">Which book?</label><div class="chips">${open.map(x => b('book', x.id, esc(x.t), '', press(x.id === bookId))).join('')}</div>` : ''}<label class="f">How long?</label><div class="chips">${[10, 20, 30, 45, 0].map(n => b('mins', n, n ? n + ' min' : 'Open end', '', press(n === goalMin))).join('')}</div><div class="acts">${b('startT', '', 'Start reading', 'btn')}</div>`;
    return `<section class="paper ${T ? 'mid' : ''}">${card}</section>
    <section><div class="head"><h2>My books</h2>${b('addB', '', 'Add a book', 'link')}</div>${open.length ? `<ul>${open.map(bookRow).join('')}</ul>` : '<div class="empty"><p>Add the book you’re reading to keep track of your page. You can also just start the timer.</p></div>'}</section>
    <section><h2>Last 7 days</h2><p class="hint" style="margin-bottom:8px">Goal: ${S.read} minutes a day</p>${[6, 5, 4, 3, 2, 1, 0].map(n => { const d = plus(today, -n), m = mins(d); return `<div class="wk"><span>${DOW[wd(d)]}</span><div class="bar"><i style="width:${Math.min(100, m / S.read * 100)}%"></i></div><span>${m} min</span></div>`; }).join('')}</section>
    ${done.length ? `<section><h2>Finished books</h2><ul>${done.map(bookRow).join('')}</ul></section>` : ''}`;
  },
  ask() { return chatView('ask'); }, feel() { return chatView('feel'); }
};
const diaryBook = act => b(act, '', `<span class="bk"><span class="bkback"></span><span class="bkpages"></span><span class="bkside"></span><span class="bkfoot"></span><span class="bkfront"><span class="band"></span><span class="plate"><b class="big">My diary</b>${S.name ? `<small>${esc(S.name)}</small>` : ''}</span>${mini(look(today).mood >= 0 ? look(today).mood : 1)}</span><span class="mark"></span></span>`, 'diary', 'aria-label="Open my diary"');
const HELLO = { ask: ['Hi, I’m Berri! Ask me everyday things: what to cook, a quick sum, what’s on your list, or help with a choice.', ['What should I cook?', 'How much money do I have?', 'What’s on my list?', 'I’m bored']], feel: ['Hi, I’m Bibi. Tell me how you feel, and we’ll find something small that helps.', ['I’m stressed', 'I’m sad', 'I feel lonely', 'I can’t sleep', 'I’m happy']] };
const bubble = m => `<div class="msg ${m.w}">${esc(m.t).replace(/\n/g, '<br>')}${m.go?.length ? `<div class="chips onpink">${m.go.map(x => b('tab', x, GO[x])).join('')}</div>` : ''}</div>`;
const msgs = k => bubble({ w: 'berry', t: HELLO[k][0] }) + S.chat[k].map(bubble).join('') + (busy === k ? '<div class="msg berry dots" aria-label="Thinking"><i></i><i></i><i></i></div>' : '');
function chatView(k) {
  return `<div id="msgs" class="${k}" role="log" aria-live="polite">${msgs(k)}</div>${S.chat[k].length ? '' : `<div class="chips">${HELLO[k][1].map(x => b('say', x, x)).join('')}</div>`}
  <form class="talk" data-f="chat"><input id="say" maxlength="1000" autocomplete="off" enterkeyhint="send" aria-label="Message" placeholder="${k === 'ask' ? 'Ask Berri' : 'Tell Bibi'}"><button class="btn round" aria-label="Send">${Art.send}</button></form>
  <p class="saved">${k === 'feel' ? 'Bibi is a berry, not a therapist. In an emergency call 112, or find a free helpline at findahelpline.com.' : 'Berri can be wrong, so check important things.'} ${S.ai ? 'Messages are answered by Google Gemini.' : 'Answers come from the app itself. Nothing is sent anywhere.'} ${S.chat[k].length ? b('wipe', k, 'Clear chat', 'link') : ''}</p>`;
}
function drawMsgs(k) { if (tab !== k || !$('msgs')) return; $('msgs').innerHTML = msgs(k); $('msgs').lastElementChild?.scrollIntoView({ block: 'center' }); }
async function send(k, text) {
  text = text.trim(); if (!text || busy) return;
  const list = S.chat[k], add = (t, go = []) => { list.push({ w: 'berry', t, go }); if (list.length > 60) list.splice(0, list.length - 60); };
  list.push({ w: 'me', t: text });
  const l = look(today), a = Brain.local(k, text, { bal: money(at('bal')), sav: money(inSavings()), todos: S.todos.filter(t => !t.done).sort(order).slice(0, 8).map(t => t.t), read: S.reads.filter(x => x.d === today).reduce((n, x) => n + x.m, 0), water: l.w, goal: S.goal, date: fmt(today, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) });
  if (S.ai && !a.sure) {
    busy = k; render(); drawMsgs(k);
    try { add(await Brain.ai(k, list, S.ai), a.miss ? [] : a.go); }
    catch (e) { add(({ key: 'Google didn’t accept the key. You can check it in Settings.', limit: 'I’ve answered a lot today, so Google wants me to rest a bit.' }[e.message] || 'I can’t reach the internet answers right now.') + ' Here is what I know myself:\n\n' + a.t, a.go); }
    busy = '';
  } else add(a.miss && k === 'ask' ? a.t + ' Without smart answers I know about cooking basics, sums, units, laundry, your list and your money. You can turn on smart answers in Settings.' : a.t, a.go);
  save(); if (tab === k) { const draft = $('say')?.value || ''; render(); if ($('say') && draft !== text) $('say').value = draft; drawMsgs(k); }
}
function tiles() {
  const m = S.reads.filter(x => x.d === today).reduce((n, x) => n + x.m, 0);
  return `<div class="tiles">${b('tab', 'balance', `<small>Balance</small><b>${money(at('bal'))}</b>`)}${b('tab', 'reading', S.timer ? `<small>Reading now</small><b class="clock">${clock()}</b>` : `<small>Read today</small><b>${m} min</b>`)}${b('tab', 'feel', '<small>Need a chat?</small><b>Ask Bibi</b>')}</div>`;
}
function txRow(x, me) {
  const other = x.from === me ? x.to : x.from, plusSign = x.to === me, g = other.startsWith('g:') && S.goals.find(g => 'g:' + g.id === other);
  const what = x.note || (g ? (plusSign ? 'From ' : 'To ') + g.t : other === 'pot' ? (plusSign ? 'From savings' : 'To savings') : other === 'bal' ? (plusSign ? 'From balance' : 'To balance') : plusSign ? 'Money in' : 'Spent');
  return `<li class="row"><div class="txt"><span>${esc(what)}</span><small>${fmt(x.d, { day: 'numeric', month: 'short', year: 'numeric' })}</small></div><b class="${plusSign ? 'up' : ''}">${plusSign ? '+' : '−'}${money(x.a)}</b>${b('delX', x.id, cross, 'x', `aria-label="Remove: ${esc(what)}"`)}</li>`;
}
const bookRow = x => `<li class="row">${b('editB', x.id, `<span>${esc(x.t)}</span><small>${[x.by && esc(x.by), x.done ? 'Finished ' + fmt(x.done, { day: 'numeric', month: 'short', year: 'numeric' }) : x.pages ? `Page ${x.page} of ${x.pages}` : x.page ? 'Page ' + x.page : '', S.reads.some(r => r.b === x.id) ? S.reads.filter(r => r.b === x.id).reduce((n, r) => n + r.m, 0) + ' min read' : ''].filter(Boolean).join(' · ')}</small>`, 'txt')}</li>`;

/* ---------- reading timer: kept as a start time, so it is right even if the phone sleeps ---------- */
const elapsed = () => S.timer ? S.timer.acc + (S.timer.start ? Math.max(0, Date.now() - S.timer.start) : 0) : 0;
function clock() { const s = Math.floor(elapsed() / 1000), h = Math.floor(s / 3600), p2 = n => String(n).padStart(2, '0'); return (h ? h + ':' : '') + p2(Math.floor(s / 60) % 60) + ':' + p2(s % 60); }
const frac = () => S.timer.goal ? Math.min(1, elapsed() / (S.timer.goal * 6e4)) : 0;
const ring = () => `<div class="ring" style="--f:${frac()}"><div>${berri(3)}<b class="big clock">${clock()}</b><small>${!S.timer.start ? 'Paused' : S.timer.goal ? 'of ' + S.timer.goal + ' minutes' : 'Take your time'}</small></div></div>`;
function chime() { try { const c = new (window.AudioContext || window.webkitAudioContext)(); [523, 659, 784].forEach((f, i) => { const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + i * .25; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.2, t + .03); g.gain.exponentialRampToValueAtTime(.0001, t + .9); o.connect(g).connect(c.destination); o.start(t); o.stop(t + 1); }); } catch {} navigator.vibrate?.([200, 100, 200]); }
setInterval(() => {
  if (!S?.timer?.start) return;
  for (const e of document.querySelectorAll('.clock')) e.textContent = clock();
  document.querySelector('.ring')?.style.setProperty('--f', frac());
  if (S.timer.goal && !S.timer.rung && frac() >= 1) { S.timer.rung = true; save(); chime(); toast(`${S.timer.goal} minutes of reading. Lovely!`); }
}, 1000);
function headline() {
  const rs = dayRoutines(day), left = rs.filter(r => !look(day).r.includes(r.id)).length, m = look(day).mood;
  const happy = rs.length && !left, art = `<div class="mas"><div class="${bounce ? 'bounce' : ''}">${tab === 'feel' ? bibi(busy ? 2 : 1) : berri(happy || bounce ? 0 : m >= 3 ? m : 1)}</div></div>`;
  const G = groupOf(tab), subs = G[2].length > 1 ? `<div class="subs" role="group" aria-label="${G[1]}">${G[2].map(([k, n]) => b('tab', k, n, '', press(k === tab))).join('')}</div>` : '';
  if (tab !== 'today') return `<div class="small"><h1>${{ ask: 'Ask Berri', feel: 'Talk to Bibi' }[tab] || G[2].find(x => x[0] === tab)[1]}</h1>${art}</div>${subs}`;
  const h = new Date().getHours(), hi = h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  const line = m === 4 ? 'Tough days count too. Be gentle with yourself.' : happy ? 'Every routine done. Berri is so proud!' : rs.length ? `${left} little thing${left === 1 ? '' : 's'} left on your routines.` : 'Let’s plan something nice.';
  return `<div class="hi"><div><h1>${hi}${S.name ? ', ' + esc(S.name) : ''}</h1><p>${line}</p></div>${art}${b('settings', '', gear, 'gear', 'aria-label="Settings"')}</div>`;
}
const cloth = inner => `<div class="cloth"><div class="in">${inner}</div></div>`;
function grow() { for (const e of document.querySelectorAll('.nb textarea')) { e.style.height = 'auto'; e.style.height = Math.max(288, Math.ceil(e.scrollHeight / 32) * 32) + 'px'; } }
function render() {
  if (!S) return;
  const f = document.activeElement?.dataset?.a ? [document.activeElement.dataset.a, document.activeElement.dataset.id] : null;
  $('top').innerHTML = cloth(headline()); bounce = false;
  $('main').innerHTML = V[tab](); turn = 0; grow(); showField();
  $('tabs').innerHTML = GROUPS.map(([k, n, sub]) => b('group', k, Art.nav[k] + n, '', sub.some(x => x[0] === tab) ? 'aria-current="page"' : '')).join('');
  if (f) [...document.querySelectorAll('[data-a]')].find(e => e.dataset.a === f[0] && e.dataset.id === f[1] && !e.closest('dialog'))?.focus({ preventScroll: true });
}

/* ---------- the 3D field loads only when savings is opened ---------- */
let fieldMod = null;
async function showField() {
  if (tab !== 'savings') return;
  try { fieldMod ||= await import('./field.js?v=5'); } catch { return; } // offline before the first visit, or an old browser: the drawing stays
  const host = $('field'); if (!host) return;
  const t = document.documentElement.dataset.theme;
  try { fieldMod.mount(host, +host.dataset.n, +host.dataset.r, t ? t === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches); } catch { /* no WebGL: the drawing stays */ }
}

/* ---------- toast with undo ---------- */
let tt, undo;
function toast(msg, fn) {
  clearTimeout(tt); undo = fn;
  $('toast').innerHTML = `<span>${esc(msg)}</span>${fn ? b('undo', '', 'Undo') : ''}`;
  tt = setTimeout(() => { $('toast').textContent = ''; }, fn ? 6000 : 2800);
}

/* ---------- forms ---------- */
let F = null; // the item being edited
const pick = (k, list, multi, cls = '') => `<div class="chips ${cls}">${list.map(([v, n]) => b('pick', k + ':' + v, n, '', press(multi ? F[k].includes(v) : F[k] === v) + (multi ? ' data-m="1"' : ''))).join('')}</div>`;
const acts = (del, label = 'Save') => `<div class="acts">${del ? b(del, '', 'Delete', 'btn alt') : b('close', '', 'Cancel', 'btn alt')}<button class="btn">${label}</button></div>`;
function sheet(title, body, kind) {
  const old = $('dlg'); old.innerHTML = `<form data-f="${kind}"><div class="head"><h2 id="dlgt">${title}</h2>${b('close', '', cross, 'x', 'aria-label="Close"')}</div>${body}</form>`;
  if (!old.open) old.showModal();
}
function routineForm(r) {
  F = r ? { ...r, d: [...r.d] } : { t: '', p: 'any', d: [0, 1, 2, 3, 4, 5, 6] };
  const have = S.routines.filter(x => !x.end).map(x => x.t);
  sheet(r ? 'Edit routine' : 'New routine', `<label class="f" for="ft">What is it?</label><input id="ft" maxlength="300" required value="${esc(F.t)}" autocomplete="off">
  ${r ? '' : `<div class="chips">${IDEAS.map((x, i) => have.includes(x[0]) ? '' : b('idea', i, x[0])).join('')}</div>`}
  <label class="f">When?</label>${pick('p', PARTS)}<label class="f">Which days?</label>${pick('d', DOW.map((n, i) => [i, n]), 1, 'days')}${acts(r && 'delR')}`, 'routine');
}
function todoForm(t) {
  F = { ...t };
  sheet('Edit to-do', `<label class="f" for="ft">To-do</label><input id="ft" maxlength="300" required value="${esc(t.t)}" autocomplete="off"><label class="f" for="fd">Due date (optional)</label><input id="fd" type="date" value="${esc(t.due)}">${acts('delT')}`, 'editTodo');
}
function mealForm(m, k) {
  F = m ? { ...m, tags: [...m.tags] } : { t: '', k, tags: [], feel: -1 };
  sheet(m ? 'Edit meal' : 'Add ' + MEALS[k].toLowerCase(), `<label class="f" for="ft">What did you have?</label><input id="ft" maxlength="300" required value="${esc(F.t)}" autocomplete="off">
  <label class="f">Meal</label>${pick('k', MEALS.map((n, i) => [i, n]))}<label class="f">It was</label>${pick('tags', TAGS.map((n, i) => [i, n]), 1)}<label class="f">Afterwards I felt</label>${pick('feel', FEELS.map((n, i) => [i, n]))}${acts(m && 'delM')}`, 'meal');
}
function goalForm(g, name = '') {
  F = g ? { ...g } : { t: name, by: '' };
  sheet(g ? 'Edit goal' : 'New goal', `<label class="f" for="ft">What are you saving for?</label><input id="ft" maxlength="80" required value="${esc(F.t)}" autocomplete="off">
  <label class="f" for="fa">How much do you need? (${S.cur})</label><input id="fa" inputmode="decimal" required value="${g ? plain(g.target) : ''}" placeholder="For example 200" autocomplete="off">
  <label class="f" for="fd">By when? (optional)</label><input id="fd" type="date" value="${esc(F.by)}"><div id="hist">${g ? history(g) : ''}</div>${acts(g && 'delG')}`, 'goal');
}
function history(g) { const k = 'g:' + g.id, l = S.tx.filter(x => x.from === k || x.to === k).reverse(); return l.length ? `<label class="f">What you put in and took out</label><ul>${l.map(x => txRow(x, k)).join('')}</ul>` : ''; }
const spot = k => k === 'bal' ? 'Balance' : 'Savings';
const CASH = {
  in: ['Money in', 'out', 'bal', 'Add', 'Where from? (optional)'], spend: ['I spent', 'bal', 'out', 'Save', 'What for? (optional)'],
  save: ['Move to savings', 'bal', 'pot', 'Move'], back: ['Back to balance', 'pot', 'bal', 'Move'], setbal: ['What do you have right now?', 'bal', '', 'Save'], setpot: ['How much is free in savings?', 'pot', '', 'Save']
};
function cashForm(kind, g) {
  if (g) { const k = 'g:' + g.id, best = at('bal') > 0 || !at('pot') ? 'bal' : 'pot'; F = kind === 'put' ? { kind, from: best, to: k } : { kind, from: k, to: 'bal' }; }
  else F = { kind, from: CASH[kind][1], to: CASH[kind][2] };
  const set = kind.startsWith('set'), title = g ? (kind === 'put' ? 'Add to ' : 'Take out of ') + esc(g.t) : CASH[kind][0], side = kind === 'put' ? 'from' : 'to';
  sheet(title, `<label class="f" for="fa">${set ? 'The right amount' : 'How much?'} (${S.cur})</label><input id="fa" inputmode="decimal" required autocomplete="off" ${set ? `value="${plain(at(F.from))}"` : ''}>
  ${set ? '' : `<div class="chips">${[5, 10, 20, 50].map(n => b('quick', n, money(n * 100))).join('')}</div>`}
  ${g ? `<label class="f">${kind === 'put' ? 'Take it from' : 'Put it in'}</label>${pick(side, ['bal', 'pot'].map(k => [k, `${spot(k)} · ${money(at(k))}`]))}` : ''}
  ${CASH[kind]?.[4] ? `<label class="f" for="fw">${CASH[kind][4]}</label><input id="fw" maxlength="80" autocomplete="off">` : ''}
  ${!g && !set && F.from !== 'out' ? `<p class="saved">${money(at(F.from))} in ${spot(F.from).toLowerCase()} now.</p>` : ''}${acts(null, g ? (kind === 'put' ? 'Add' : 'Take out') : CASH[kind][3])}`, 'cash');
  $('fa').focus();
}
function bookForm(x) {
  F = x ? { ...x } : {};
  sheet(x ? 'Edit book' : 'New book', `<label class="f" for="ft">Title</label><input id="ft" maxlength="120" required value="${esc(F.t)}" autocomplete="off"><label class="f" for="fw">Author (optional)</label><input id="fw" maxlength="80" value="${esc(F.by)}" autocomplete="off">
  <div class="two"><div><label class="f" for="fp">I’m on page</label><input id="fp" type="number" inputmode="numeric" min="0" max="99999" value="${F.page || ''}"></div><div><label class="f" for="fq">Pages in total</label><input id="fq" type="number" inputmode="numeric" min="0" max="99999" value="${F.pages || ''}"></div></div>
  <div class="chips">${b('bdone', '', 'Finished it', '', press(F.done))}</div>${acts(x && 'delB')}`, 'book');
}
function endForm() {
  const T = S.timer, x = S.books.find(x => x.id === T.b); F = {};
  sheet('Well read!', `<label class="f" for="fm">Minutes</label><input id="fm" type="number" inputmode="numeric" min="1" max="1440" required value="${Math.min(1440, Math.max(1, Math.round(elapsed() / 6e4)))}">${x ? `<label class="f" for="fp">Which page are you on now?</label><input id="fp" type="number" inputmode="numeric" min="0" max="99999" value="${x.page || ''}"><div class="chips">${b('bdone', '', 'Finished the book', '', press(false))}</div>` : ''}${acts('dropT')}`, 'endT');
}
function welcome() {
  F = { ideas: [] };
  sheet(S.name ? `Hello ${esc(S.name)}, I’m Berri!` : 'Hello, I’m Berri!', `<p>I’ll keep you company through routines, meals, money, books and how you feel.</p><label class="f" for="fn">What should I call you?</label><input id="fn" maxlength="30" autocomplete="given-name" value="${esc(S.name)}"><label class="f">Pick a few routines to start with</label>${pick('ideas', IDEAS.map((x, i) => [i, x[0]]), 1)}${canLock ? `<label class="f" for="fk">Choose a passcode so only you can open it</label><input id="fk" type="password" autocomplete="new-password" maxlength="64" placeholder="At least 6 numbers or letters"><p class="saved">If you forget it, nobody can get your entries back. Leave it empty to decide later.</p>` : ''}<div class="acts"><button class="btn">Let’s go</button></div>`, 'welcome');
}
function settings() {
  F = {};
  sheet('Settings', `<label class="f" for="fn">Your name</label><input id="fn" maxlength="30" value="${esc(S.name)}"><div class="two"><div><label class="f" for="fg">Glasses a day</label><input id="fg" type="number" inputmode="numeric" min="1" max="16" required value="${S.goal}"></div><div><label class="f" for="fr">Reading minutes</label><input id="fr" type="number" inputmode="numeric" min="1" max="240" required value="${S.read}"></div></div>
  <label class="f" for="fc">Currency (does not convert amounts)</label><select id="fc">${CURS.map(c => `<option ${c === S.cur ? 'selected' : ''}>${c}</option>`).join('')}</select>${acts(null)}
  <h3>Passcode</h3><p>${LOCK ? 'On. Everything on this phone is encrypted, and the app locks when you’ve been away for two minutes.' : canLock ? 'Off. Anyone holding this unlocked phone can read the app.' : 'Not available in this browser.'}</p>${canLock ? `<div class="acts">${b('passForm', '', LOCK ? 'Change passcode' : 'Set a passcode', 'btn alt')}${LOCK ? b('lockNow', '', 'Lock now', 'btn alt') : ''}</div>` : ''}
  <h3>Smart answers in chat</h3><p>${S.ai ? 'On. Your chat messages go to Google Gemini.' : 'Off. The berries answer from the app only.'}</p><div class="acts">${b('aiForm', '', S.ai ? 'Change or turn off' : 'Turn on', 'btn alt')}</div>
  <h3>Backup</h3><p>Everything lives only on this phone. Save a copy now and then, and before changing phones.${LOCK ? ' The copy opens with your passcode.' : ''}</p><div class="acts">${b('backup', '', 'Save a copy', 'btn alt')}<label class="btn alt" for="ff" style="display:grid;place-items:center;cursor:pointer">Restore a copy</label><input id="ff" type="file" accept=".json,application/json" style="position:absolute;opacity:0;width:1px;height:1px"></div>`, 'settings');
}
const canLock = !!(window.crypto && crypto.subtle);
function passForm() {
  F = {};
  sheet(LOCK ? 'Change passcode' : 'Set a passcode', `<label class="f" for="fk">New passcode</label><input id="fk" type="password" autocomplete="new-password" minlength="6" maxlength="64" required placeholder="At least 6 numbers or letters"><label class="f" for="fk2">Once more</label><input id="fk2" type="password" autocomplete="new-password" maxlength="64" required><p class="saved">Only you know it. If you forget it, nobody can get your entries back, not even the person who made this app.</p>${acts(LOCK && 'passOff')}`, 'pass');
  if (LOCK) document.querySelector('[data-a=passOff]').textContent = 'Turn off';
}
function aiForm() {
  F = {};
  sheet('Smart answers', `<p>With a free Google Gemini key, Berri and Bibi can answer almost anything. You must be 18 or older to use one.</p><p style="margin-top:8px">Your chat messages are then sent to Google, which may use messages on the free plan to improve its products. Your notebook, money and lists are not sent. The key stays on this phone.</p>
  <label class="f" for="fk">Your key, from aistudio.google.com</label><input id="fk" type="password" autocomplete="off" maxlength="200" value="${esc(S.ai)}">${acts(null)}<p class="saved">Empty the box and save to turn it off.</p>`, 'ai');
}
async function setPass(pass) { const salt = crypto.getRandomValues(new Uint8Array(16)); LOCK = { key: await makeKey(pass, salt), salt }; save(); await chain; }
async function backup() {
  let text = JSON.stringify({ ...S, ai: '' }); if (LOCK) text = await seal(text, LOCK);
  const file = new File([text], `berri-backup-${today}.json`, { type: 'application/json' });
  try { if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return; } }
  catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
let incoming;
async function restore(file) {
  try {
    const o = JSON.parse(await file.text());
    if (o?.lock === 1) { incoming = o; F = {}; sheet('Open this copy', `<label class="f" for="fk">The passcode it was saved with</label><input id="fk" type="password" autocomplete="off" required>${acts(null, 'Open')}`, 'openCopy'); return; }
    offer(o);
  } catch { toastIn('That file is not a Berri backup'); }
}
function offer(o) {
  if (!o || !Array.isArray(o.routines) || !Array.isArray(o.todos)) throw new Error('file');
  incoming = clean(o);
  sheet('Restore this copy?', `<p>It has ${incoming.routines.filter(r => !r.end).length} routines, ${incoming.todos.length} to-dos, ${incoming.goals.filter(g => !g.gone).length} jars, ${incoming.books.length} books and ${Object.keys(incoming.log).length} days of notes. It replaces what is in the app now.</p>${acts(null, 'Replace')}`, 'restore');
}

/* ---------- actions ---------- */
const swap = (list, id, v) => { const i = list.findIndex(x => x.id === id); if (i >= 0) list[i] = v; };
const close = () => $('dlg').close();
const go = () => { save(); render(); };
const A = {
  tab(id) { tab = id; page = ''; open = false; lastSub[groupOf(id)[0]] = id; render(); scrollTo(0, 0); if (V[id] && (id === 'ask' || id === 'feel') && S.chat[id].length) drawMsgs(id); },
  group(id) { A.tab(lastSub[id] || GROUPS.find(g => g[0] === id)[2][0][0]); },
  cash(kind) { if ((kind === 'save' && !at('bal'))) return toast('Your basket is empty. Add money there first.'); cashForm(kind); },
  delX(id) {
    const open = $('dlg').open, x = S.tx.find(x => x.id === id);
    if (!unmove(id)) return (open ? toastIn : toast)('That money has already moved on, so this can’t be removed');
    save(); if (open) $('hist').innerHTML = history(F); render();
    if (!open) toast('Removed', () => { if (x.from === 'out' || at(x.from) >= x.a) S.tx.push(x); });
  },
  page(id) { page = id; render(); scrollTo(0, 0); },
  newP() { const g = { id: uid(), t: '', x: '', d: today }; S.pages.push(g); page = g.id; go(); scrollTo(0, 0); $('pt').focus(); },
  delP(id) { const g = S.pages.find(x => x.id === id); S.pages = S.pages.filter(x => x !== g); page = ''; go(); toast('Page deleted', () => { S.pages.push(g); }); },
  book(id) { bookId = id; render(); }, mins(n) { goalMin = +n; render(); },
  addB() { bookForm(); }, editB(id) { bookForm(S.books.find(x => x.id === id)); },
  bdone(_, el) { F.done = F.done ? '' : today; el.setAttribute('aria-pressed', !!F.done); },
  delB() { const x = S.books.find(x => x.id === F.id); S.books = S.books.filter(y => y !== x); close(); go(); toast('Book deleted', () => { S.books.push(x); }); },
  startT() { S.timer = { b: bookId, start: Date.now(), acc: 0, goal: goalMin, rung: false }; go(); scrollTo(0, 0); },
  pauseT() { S.timer.acc = elapsed(); S.timer.start = 0; go(); }, goT() { S.timer.start = Date.now(); go(); },
  endT() { if (S.timer.start) { S.timer.acc = elapsed(); S.timer.start = 0; go(); } endForm(); },
  dropT() { const t = S.timer; S.timer = null; close(); go(); toast('Not saved', () => { S.timer = t; }); },
  say(x) { send(tab, x); }, wipe(k) { const old = S.chat[k]; S.chat[k] = []; go(); toast('Chat cleared', () => { S.chat[k] = old; }); },
  passForm, aiForm, async lockNow() { await chain; location.reload(); },
  async passOff() { LOCK = null; await chain; close(); go(); toast('Passcode is off'); },
  forgot() { sheet('Forgot your passcode?', `<p>Nobody can open your entries without it. You can keep trying, or erase everything on this phone and start again. If you saved a copy without a passcode, you can restore that afterwards.</p><div class="acts">${b('close', '', 'Keep trying', 'btn')}${b('erase', '', 'Erase everything', 'btn alt')}</div>`, 'x'); },
  erase() { localStorage.removeItem(KEY); location.reload(); },
  openD(_, el) {
    if (el.classList.contains('opening')) return; el.classList.add('opening');
    setTimeout(() => { if (tab !== 'notebook') return; open = true; render(); scrollTo(0, 0); }, matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 850);
  },
  toD() { day = today; month = day.slice(0, 7); A.tab('notebook'); setTimeout(() => { const e = document.querySelector('[data-a=openD]'); if (e) A.openD('', e); }, 250); },
  shut() { open = false; render(); scrollTo(0, 0); },
  day(id) { if (tab === 'notebook') { if (open) turn = id < day ? -1 : id > day ? 1 : 0; else scrollTo(0, 0); open = true; } day = id; month = id.slice(0, 7); render(); },
  month(n) { const d = dt(month + '-01'); d.setMonth(d.getMonth() + +n); month = iso(d).slice(0, 7); render(); },
  tick(id) {
    const l = log(day), i = l.r.indexOf(id);
    i < 0 ? l.r.push(id) : l.r.splice(i, 1);
    bounce = i < 0 && dayRoutines(day).every(r => l.r.includes(r.id)); go();
    if (bounce) toast('All done!');
  },
  water(n) { const l = log(day); l.w = l.w === +n ? +n - 1 : +n; go(); },
  mood(n) { const l = log(day); l.mood = l.mood === +n ? -1 : +n; go(); },
  done(id) { const t = S.todos.find(t => t.id === id); t.done = t.done ? '' : today; go(); if (t.done) toast('Done!', () => { t.done = ''; }); },
  star(id) { const t = S.todos.find(t => t.id === id); t.star = !t.star; go(); },
  filter(id) { filter = id; render(); },
  clear() { const old = S.todos; S.todos = old.filter(t => !t.done); go(); toast('Cleared', () => { S.todos = [...S.todos, ...old.filter(t => t.done)]; }); },
  undo() { undo?.(); undo = null; $('toast').textContent = ''; go(); },
  addR() { routineForm(); }, editR(id) { routineForm(S.routines.find(r => r.id === id)); },
  editT(id) { todoForm(S.todos.find(t => t.id === id)); },
  addM(k) { mealForm(null, +k); }, editM(id) { mealForm(look(day).meals.find(m => m.id === id)); },
  addG(i) { goalForm(null, i === '' ? '' : SAVE_IDEAS[i]); }, editG(id) { goalForm(S.goals.find(g => g.id === id)); },
  put(id) { cashForm('put', S.goals.find(g => g.id === id)); }, take(id) { cashForm('take', S.goals.find(g => g.id === id)); },
  quick(n) { $('fa').value = n; },
  delG() { // the jar's money goes back to free savings, nothing gets lost
    const g = S.goals.find(g => g.id === F.id), a = saved(g), x = a ? move('g:' + g.id, 'pot', a) : null; g.gone = true;
    close(); go(); toast(a ? `Goal deleted. ${money(a)} is back in savings.` : 'Goal deleted', () => { if (x && !unmove(x.id)) return; g.gone = false; });
  },
  settings, close, backup,
  idea(i) { $('ft').value = IDEAS[i][0]; document.querySelector(`[data-id="p:${IDEAS[i][1]}"]`).click(); },
  pick(id, el) {
    const [k, raw] = id.split(':'), v = ['p', 'from', 'to'].includes(k) ? raw : +raw;
    if (el.dataset.m) { F[k] = F[k].includes(v) ? F[k].filter(x => x !== v) : [...F[k], v].sort((x, y) => x - y); el.setAttribute('aria-pressed', F[k].includes(v)); return; }
    F[k] = k === 'feel' && F[k] === v ? -1 : v;
    for (const e of el.parentNode.children) e.setAttribute('aria-pressed', e.dataset.id === k + ':' + F[k]);
  },
  delR() { const r = S.routines.find(r => r.id === F.id); r.end = r.from > today ? r.from : today; close(); go(); toast('Routine removed', () => { r.end = ''; }); },
  delT() { const t = S.todos.find(t => t.id === F.id); S.todos = S.todos.filter(x => x !== t); close(); go(); toast('To-do deleted', () => { S.todos.push(t); }); },
  delM() { const l = log(day), m = l.meals.find(m => m.id === F.id); l.meals = l.meals.filter(x => x !== m); close(); go(); toast('Meal deleted', () => { l.meals.push(m); }); }
};
const SUBMIT = {
  todo() { const t = $('newTodo').value.trim(); if (!t) return; S.todos.push({ id: uid(), t, due: '', star: false, done: '' }); filter = 'open'; go(); $('newTodo').focus(); },
  editTodo() { const t = $('ft').value.trim(); if (!t) return; swap(S.todos, F.id, { ...F, t, due: $('fd').value }); close(); go(); },
  routine() {
    const t = $('ft').value.trim(); if (!t) return;
    if (!F.d.length) return toastIn('Pick at least one day');
    if (F.id) swap(S.routines, F.id, { ...F, t }); else S.routines.push({ ...F, id: uid(), t, from: day, end: '' });
    close(); go();
  },
  meal() { const t = $('ft').value.trim(); if (!t) return; const l = log(day); if (F.id) swap(l.meals, F.id, { ...F, t }); else l.meals.push({ ...F, id: uid(), t }); close(); go(); },
  goal() {
    const t = $('ft').value.trim(), target = cents($('fa').value); if (!t) return;
    if (!target) return toastIn('Write the amount as a number, like 200 or 49.99');
    const g = { id: F.id || uid(), t, target, by: $('fd').value, gone: false };
    if (F.id) swap(S.goals, F.id, g); else S.goals.push(g);
    close(); go();
  },
  cash() {
    const raw = $('fa').value.trim(), a = cents(raw), set = F.kind.startsWith('set');
    if (!a && !(set && /^0+([.,]0*)?$/.test(raw))) return toastIn('Write the amount as a number, like 10 or 7.50');
    let x;
    if (set) { const diff = a - at(F.from); if (diff) x = diff > 0 ? move('out', F.from, diff, 'Corrected') : move(F.from, 'out', -diff, 'Corrected'); }
    else {
      if (F.from !== 'out' && a > at(F.from)) return toastIn(`There is only ${money(at(F.from))} ${F.from.startsWith('g:') ? 'in the jar' : 'in ' + spot(F.from).toLowerCase()}`);
      if (F.to !== 'out' && at(F.to) + a > MAX) return toastIn('That is too much');
      const g = S.goals.find(g => 'g:' + g.id === F.to), was = g ? saved(g) : 0;
      x = move(F.from, F.to, a, $('fw')?.value.trim() || '');
      bounce = !!g && was < g.target && was + a >= g.target;
    }
    const full = bounce, kind = F.kind; close(); go();
    if (x) toast(full ? 'The jar is full. Well done!' : { in: money(a) + ' added', spend: money(a) + ' taken off', save: money(a) + ' moved to savings', back: money(a) + ' back in your basket', put: money(a) + ' in the jar', take: money(a) + ' taken out' }[kind] || 'Corrected', () => { unmove(x.id); });
  },
  book() {
    const t = $('ft').value.trim(); if (!t) return;
    const x = { id: F.id || uid(), t, by: $('fw').value.trim(), page: int(+$('fp').value, 0, 99999, 0), pages: int(+$('fq').value, 0, 99999, 0), done: F.done || '' };
    if (F.id) swap(S.books, F.id, x); else { S.books.push(x); bookId = x.id; } close(); go();
  },
  endT() {
    const m = int(+$('fm').value, 1, 1440, 0); if (!m) return; const x = S.books.find(x => x.id === S.timer.b);
    S.reads.push({ id: uid(), b: S.timer.b, d: today, m }); if (x) { x.page = int(+$('fp').value, 0, 99999, x.page); if (F.done) { x.done = today; if (x.pages) x.page = x.pages; } }
    S.timer = null; bounce = true; close(); go(); toast(`${m} minute${m === 1 ? '' : 's'} saved`);
  },
  chat() { const v = $('say').value; if (busy) return; $('say').value = ''; send(tab, v); },
  async pass() { const a = $('fk').value; if (a.length < 6) return toastIn('Use at least 6 numbers or letters'); if (a !== $('fk2').value) return toastIn('The two don’t match'); await setPass(a); close(); render(); toast('Passcode is on'); },
  ai() { S.ai = $('fk').value.trim(); close(); go(); toast(S.ai ? 'Smart answers are on' : 'Smart answers are off'); },
  async openCopy() { let o; try { o = (await unseal(incoming, $('fk').value)).o; } catch { return toastIn('That passcode doesn’t fit this copy'); } try { offer(o); } catch { toastIn('That file is not a Berri backup'); } },
  async unlock() {
    const btn = document.querySelector('#main .btn'), e = $('lerr'); btn.disabled = true; e.textContent = 'Opening…';
    try { const { o, L } = await unseal(BOX, $('lk').value); LOCK = L; S = clean(o); begin(); }
    catch { e.textContent = 'That’s not it. Try again.'; btn.disabled = false; $('lk').value = ''; $('lk').focus(); }
  },
  async welcome() { const k = $('fk')?.value || ''; if (k && k.length < 6) return toastIn('Use at least 6 numbers or letters, or leave it empty'); S.name = $('fn').value.trim(); for (const i of F.ideas) S.routines.push({ id: uid(), t: IDEAS[i][0], p: IDEAS[i][1], d: [0, 1, 2, 3, 4, 5, 6], from: today, end: '' }); if (k) await setPass(k); close(); go(); },
  settings() { S.name = $('fn').value.trim(); S.goal = int(+$('fg').value, 1, 16, 8); S.read = int(+$('fr').value, 1, 240, 20); S.cur = $('fc').value; close(); go(); },
  restore() { const key = S.ai; S = incoming; S.ai = key; S.welcomed = true; page = ''; close(); go(); toast('Your copy is back'); }
};
function toastIn(msg) { // a dialog covers the toast, so show the message inside it
  let p = $('ferr'); if (!p) { p = document.createElement('p'); p.id = 'ferr'; p.className = 'late'; p.setAttribute('role', 'alert'); document.querySelector('#dlg .acts').before(p); }
  p.textContent = msg;
}
document.addEventListener('click', e => { const el = e.target.closest('[data-a]'); if (el) A[el.dataset.a](el.dataset.id, el); });
document.addEventListener('submit', e => { e.preventDefault(); SUBMIT[e.target.dataset.f]?.(); });
document.addEventListener('input', e => { const { n, pg } = e.target.dataset; if (n) { log(day)[n] = e.target.value; save(); } if (pg) { const g = S.pages.find(x => x.id === page); if (g) { g[pg] = e.target.value; save(); } } if (e.target.tagName === 'TEXTAREA') grow(); });
document.addEventListener('change', e => { if (e.target.id === 'ff' && e.target.files[0]) restore(e.target.files[0]); });
$('dlg').addEventListener('close', () => { if (S && !S.welcomed) { S.welcomed = true; save(); } });

/* a phone keeps the app open overnight: move on to the new day. With a passcode, lock after two minutes away */
let away = 0;
async function wake() {
  if (document.visibilityState !== 'visible') { away ||= Date.now(); return; }
  if (LOCK && away && Date.now() - away > 120000) { $('main').textContent = ''; await chain; location.reload(); return; }
  away = 0;
  if (!S || $('dlg').open || busy) return;
  const n = now(); if (n === today) return;
  if (/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName)) document.activeElement.blur();
  if (day === today) { day = n; month = n.slice(0, 7); }
  today = n; render();
}
document.addEventListener('visibilitychange', wake); setInterval(wake, 30000);

$('art').innerHTML = Art.defs;
let BOX = null;
function begin() { $('tabs').hidden = false; render(); scrollTo(0, 0); if (!S.welcomed) welcome(); navigator.storage?.persist?.().catch(() => {}); }
function lockScreen() {
  $('tabs').hidden = true;
  $('top').innerHTML = cloth(`<div class="hi"><div><h1>Hello you</h1><p>Berri is keeping your things safe.</p></div><div class="mas"><div>${berri(3)}</div></div></div>`);
  $('main').innerHTML = `<form class="paper" data-f="unlock"><label class="f" for="lk">Your passcode</label><input id="lk" type="password" autocomplete="current-password" required><p id="lerr" class="late" role="alert" style="min-height:26px"></p><div class="acts"><button class="btn">Open</button></div><div class="center">${b('forgot', '', 'I forgot it', 'link')}</div></form>`;
  $('lk').focus();
}
{
  let o = null, bad = false;
  try { o = JSON.parse(localStorage.getItem(KEY)); } catch { bad = true; }
  if (o?.lock === 1 && canLock) { BOX = o; lockScreen(); }
  else { S = clean(o); begin(); if (bad) toast('Berri could not read what was saved here'); }
}
if ('serviceWorker' in navigator && /(^|\.)github\.io$|^localhost$/.test(location.hostname)) navigator.serviceWorker.register('sw.js').catch(() => {});
}
