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
const saved = g => g.log.reduce((n, e) => n + e.a, 0);

/* ---------- saved data ---------- */
const arr = x => Array.isArray(x) ? x : [];
const str = (x, n = 300) => typeof x === 'string' ? x.slice(0, n) : '';
const int = (x, a, b, d) => Number.isInteger(x) && x >= a && x <= b ? x : d;
function clean(o) {
  o = o && typeof o === 'object' ? o : {};
  const s = { name: typeof o.name === 'string' ? str(o.name, 30) : 'Eli', welcomed: !!o.welcomed, goal: int(o.goal, 1, 16, 8), cur: CURS.includes(o.cur) ? o.cur : 'EUR', routines: [], todos: [], goals: [], log: {} };
  for (const r of arr(o.routines)) if (r && str(r.t)) s.routines.push({ id: str(r.id, 40) || uid(), t: str(r.t), p: PARTS.some(p => p[0] === r.p) ? r.p : 'any', d: arr(r.d).filter(n => Number.isInteger(n) && n >= 0 && n < 7), from: isDate(r.from) ? r.from : now(), end: isDate(r.end) ? r.end : '' });
  for (const t of arr(o.todos)) if (t && str(t.t)) s.todos.push({ id: str(t.id, 40) || uid(), t: str(t.t), due: isDate(t.due) ? t.due : '', star: !!t.star, done: isDate(t.done) ? t.done : '' });
  for (const g of arr(o.goals)) if (g && str(g.t)) s.goals.push({ id: str(g.id, 40) || uid(), t: str(g.t, 80), target: int(g.target, 1, MAX, 10000), by: isDate(g.by) ? g.by : '',
    log: arr(g.log).filter(e => e && int(e.a, -MAX, MAX, 0) && isDate(e.d)).map(e => ({ id: str(e.id, 40) || uid(), a: e.a, d: e.d })) });
  for (const [k, l] of Object.entries(o.log && typeof o.log === 'object' ? o.log : {})) if (isDate(k) && l && typeof l === 'object')
    s.log[k] = { r: arr(l.r).filter(x => typeof x === 'string'), w: int(l.w, 0, 16, 0), mood: int(l.mood, 0, 4, -1), note: str(l.note, 5000), good: str(l.good, 1000),
      meals: arr(l.meals).filter(m => m && str(m.t)).map(m => ({ id: str(m.id, 40) || uid(), k: int(m.k, 0, 3, 3), t: str(m.t), tags: arr(m.tags).filter(n => Number.isInteger(n) && n >= 0 && n < 4), feel: int(m.feel, 0, 3, -1) })) };
  return s;
}
let S;
try { S = clean(JSON.parse(localStorage.getItem(KEY))); } catch { S = clean({}); }
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); return true; }
  catch { toast('Could not save on this device'); return false; }
}
const EMPTY = Object.freeze({ r: [], w: 0, meals: [], mood: -1, note: '', good: '' });
const look = d => S.log[d] || EMPTY;
const log = d => S.log[d] ||= { r: [], w: 0, meals: [], mood: -1, note: '', good: '' };

let tab = 'today', day = now(), today = day, month = day.slice(0, 7), filter = 'open', bounce = false;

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

/* ---------- drawings ---------- */
const MOUTH = ['M50 71q10 13 20 0z', 'M51 71q9 8 18 0', 'M53 74h14', 'M56 75a4 4 0 1 0 8 0a4 4 0 1 0-8 0', 'M52 77q8-7 16 0'];
function face(m) {
  const eye = m === 3 ? '<path d="M35 63q5 4 10 0M75 63q5 4 10 0" fill="none" stroke="#4a1024" stroke-width="3.4" stroke-linecap="round"/>'
    : m === 0 ? '<path d="M35 64q5-8 10 0M75 64q5-8 10 0" fill="none" stroke="#4a1024" stroke-width="3.6" stroke-linecap="round"/>'
    : '<circle cx="40" cy="61" r="5" fill="#4a1024"/><circle cx="80" cy="61" r="5" fill="#4a1024"/><circle cx="42" cy="59" r="1.7" fill="#fff"/><circle cx="82" cy="59" r="1.7" fill="#fff"/>';
  return eye + `<ellipse cx="29" cy="72" rx="7" ry="4.5" fill="#ffb0bf"/><ellipse cx="91" cy="72" rx="7" ry="4.5" fill="#ffb0bf"/><path d="${MOUTH[m]}" fill="${m === 0 ? '#7d1230' : 'none'}" stroke="#4a1024" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
}
const BODY = 'M60 28C88 18 113 34 109 63C105 94 77 119 60 119C43 119 15 94 11 63C7 34 32 18 60 28Z';
const LEAF = '<path d="M60 33C50 44 40 42 37 34C27 37 20 32 20 25C32 25 39 17 54 21C55 13 58 9 65 6L69 11C64 14 64 17 65 21C81 17 88 25 100 25C100 32 93 37 83 34C80 42 70 44 60 33Z" fill="#58b368"/><path d="M60 33C50 44 40 42 37 34C48 35 54 29 60 24C66 29 72 35 83 34C80 42 70 44 60 33Z" fill="#3f9553"/>';
const SEEDS = [[24, 50], [60, 50], [96, 50], [32, 87], [88, 87], [48, 98], [72, 98], [60, 109]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2" ry="3.2" fill="#ffd98a"/>`).join('');
const berri = m => `<svg viewBox="-8 0 136 140" aria-hidden="true"><path d="M45 112v19M75 112v19" stroke="#c22548" stroke-width="9" stroke-linecap="round"/><path d="M38 134h12M70 134h12" stroke="#fff" stroke-width="10" stroke-linecap="round"/><path d="${m < 2 ? 'M14 74Q-1 66 0 52M106 74Q121 66 120 52' : 'M15 78Q3 86 5 97M105 78Q117 86 115 97'}" stroke="#c22548" stroke-width="9" stroke-linecap="round" fill="none"/><path d="${BODY}" fill="#f2486b"/><path d="M109 63C105 94 77 119 60 119C49 119 34 109 24 95C58 109 92 92 101 35C108 42 111 51 109 63Z" fill="#dc3157"/><path d="M21 45Q25 36 35 34" stroke="#ff9db1" stroke-width="5" stroke-linecap="round" fill="none"/>${SEEDS}${LEAF}${face(m)}</svg>`;
const mini = m => `<svg viewBox="6 2 108 120" aria-hidden="true"><path d="${BODY}" fill="${['#f2486b', '#ff7192', '#ff93a9', '#d592c4', '#a99add'][m]}"/>${LEAF}${face(m)}</svg>`;
const heart = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5C5 15.5 2.5 12 2.5 8.4C2.5 3.4 9 2 12 6.6C15 2 21.5 3.4 21.5 8.4C21.5 12 19 15.5 12 20.5Z"/></svg>';
const star = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="VAR" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3l2.7 5.7 6.2.8-4.6 4.3 1.2 6.2L12 17l-5.500 3 1.200-6.200L3.100 9.500l6.200-.8z"/></svg>';
const cup = '<svg viewBox="0 0 30 36" aria-hidden="true"><path d="M4 4h22l-3 28H7z" stroke-linejoin="round"/></svg>';
const cross = '<svg viewBox="0 0 20 20" aria-hidden="true" stroke="currentColor" stroke-width="2.600" stroke-linecap="round"><path d="M4 4l12 12M16 4L4 16"/></svg>';
const gear = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.600"/><circle cx="8" cy="17" r="2.600"/></svg>';
const TABS = [['today', 'Today', '<path d="M3 11l9-8 9 8v10h-6v-6H9v6H3z"/>'], ['routines', 'Routines', '<path d="M20 12a8 8 0 1 1-3-6.200M20 3v5h-5M12 8v4l3 2"/>'], ['food', 'Food', '<path d="M6 3v6a3 3 0 0 0 6 0V3M9 3v18M18 21V3c-3 2-4 6-3 10h3"/>'], ['todo', 'To-do', '<path d="M4 6l2 2 3-4M4 17l2 2 3-4M13 6h8M13 17h8"/>'], ['savings', 'Savings', '<path d="M7 3h10v4H7zM7 7c-2 1-3 2.500-3 5v6a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-6c0-2.500-1-4-3-5M4 14h16"/>'], ['diary', 'Diary', '<path d="M6 3h13v18H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8 3v18M13 8h2"/>']];

function jar(g) {
  const f = Math.min(1, saved(g) / g.target), y = 112 - 78 * f, id = 'j' + S.goals.indexOf(g);
  return `<svg viewBox="0 0 96 122" aria-hidden="true"><defs><clipPath id="${id}"><path d="M20 28h56q12 8 12 22v50q0 14-14 14H22q-14 0-14-14V50q0-14 12-22z"/></clipPath></defs>
  <g clip-path="url(#${id})"><path d="M0 20h96v100H0z" fill="var(--bg)"/>${f > 0 ? `<path d="M0 ${y}q12-6 24 0t24 0t24 0t24 0V122H0z" fill="#f2486b"/><path d="M66 ${y + 4}H96V122H50Q70 90 66 ${y + 4}z" fill="#dc3157"/>` : ''}</g>
  <path d="M20 28h56q12 8 12 22v50q0 14-14 14H22q-14 0-14-14V50q0-14 12-22z" fill="none" stroke="var(--check)" stroke-width="4"/><path d="M18 52v30" stroke="#fff" stroke-opacity=".75" stroke-width="5" stroke-linecap="round"/>
  <rect x="14" y="8" width="68" height="20" rx="7" fill="#58b368"/><path d="M14 20h68v1q0 7-7 7H21q-7 0-7-7z" fill="#3f9553"/>
  <rect x="24" y="60" width="48" height="28" rx="9" fill="#fff"/><text x="48" y="79.500" text-anchor="middle" font-size="15" font-weight="800" fill="#561630">${Math.min(100, Math.floor(f * 100))}%</text></svg>`;
}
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
  return `<li class="row ${t.done ? 'done' : ''}">${b('done', t.id, heart, 'tick', press(t.done) + ` aria-label="Done: ${esc(t.t)}"`)}${b('editT', t.id, `<span>${esc(t.t)}</span>${when ? `<small class="${late ? 'late' : ''}">${late ? 'Was due ' : ''}${when}</small>` : ''}`, 'txt', `aria-label="Edit ${esc(t.t)}"`)}${b('star', t.id, star.replace('VAR', t.star ? 'currentColor' : 'none'), 'x', press(t.star) + ' aria-label="Important"')}</li>`;
}
function water() {
  const w = look(day).w;
  return `<section class="water"><div class="head"><h2>Water</h2><b>${w} of ${S.goal} glasses</b></div><div class="cups">${Array.from({ length: Math.max(S.goal, w) }, (_, i) => b('water', i + 1, cup, '', press(i < w) + ` aria-label="Glass ${i + 1}"`)).join('')}${w >= S.goal && w < 16 ? b('water', w + 1, '<b>+1</b>', '', 'aria-label="One more glass"') : ''}</div></section>`;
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
    return week() + `<section><div class="head"><h2>${day === today ? { morning: 'This morning', day: 'This afternoon', evening: 'This evening' }[part] : 'Routines'}</h2>${b('tab', 'routines', 'All routines', 'link')}</div>
    ${rs.length ? `<div class="bar" role="img" aria-label="${done} of ${rs.length} routines done"><i style="width:${done / rs.length * 100}%"></i></div>` : ''}
    ${nowRs.length ? `<ul>${nowRs.map(r => routineRow(r)).join('')}</ul>` : `<div class="empty"><p>${rs.length ? 'Nothing planned for this part of the day.' : 'No routines for this day yet.'}</p>${rs.length ? '' : b('addR', '', 'Add a routine', 'btn')}</div>`}</section>
    ${day === today ? `<section><div class="head"><h2>To do today</h2>${b('tab', 'todo', 'Whole list', 'link')}</div>${td.length ? `<ul>${td.map(todoRow).join('')}</ul>` : '<div class="empty"><p>Nothing due. Star something on your list to see it here.</p></div>'}</section>` : ''}
    ${water()}${day === today && S.goals.some(g => saved(g) < g.target) ? `<section><div class="head"><h2>Saving for</h2>${b('tab', 'savings', 'All savings', 'link')}</div><ul>${S.goals.filter(g => saved(g) < g.target).slice(0, 2).map(g => `<li class="row"><div class="txt"><span>${esc(g.t)}</span><small>${money(saved(g))} of ${money(g.target)}</small></div>${b('put', g.id, 'Add', 'link', `aria-label="Add money to ${esc(g.t)}"`)}</li>`).join('')}</ul></section>` : ''}<section><h2>How ${day === today ? 'are you feeling' : 'did you feel'}?</h2>${moods()}</section>`;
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
  savings() {
    const open = S.goals.filter(g => saved(g) < g.target), full = S.goals.filter(g => saved(g) >= g.target);
    if (!S.goals.length) return `<section class="empty"><h2>What are you saving for?</h2><p>Choose anything you like and how much it costs. Every bit you put aside fills the jar.</p><div class="chips onpink">${SAVE_IDEAS.map((x, i) => b('addG', i, x)).join('')}</div>${b('addG', '', 'My own goal', 'btn')}</section>`;
    return `<section class="water"><p>Saved so far</p><div class="big" style="font-size:38px">${money(S.goals.reduce((n, g) => n + saved(g), 0))}</div></section>
    ${open.length ? `<section><ul>${open.map(goalCard).join('')}</ul></section>` : ''}<section>${b('addG', '', 'Add a goal', 'btn')}</section>
    ${full.length ? `<section><h2>Full jars</h2><ul>${full.map(goalCard).join('')}</ul></section>` : ''}<p class="saved">Berri only keeps count. No real money moves and no bank is connected.</p>`;
  },
  diary() {
    const l = look(day), first = month + '-01', len = new Date(+month.slice(0, 4), +month.slice(5), 0).getDate();
    return week() + `<section><h2>How ${day === today ? 'are you feeling' : 'did you feel'}?</h2>${moods()}
    <label class="f" for="good">One good thing about ${dayName()}</label><input id="good" data-n="good" maxlength="1000" value="${esc(l.good)}" placeholder="Big or tiny" autocomplete="off">
    <label class="f" for="note">Dear diary</label><textarea id="note" data-n="note" maxlength="5000" placeholder="Anything on your mind">${esc(l.note)}</textarea><p class="saved">Saves as you type, only on this device.</p></section>
    <section><div class="head">${b('month', -1, 'Earlier', 'link')}<h2>${fmt(first, { month: 'long', year: 'numeric' })}</h2>${b('month', 1, 'Later', 'link', month >= today.slice(0, 7) ? 'disabled style="visibility:hidden"' : '')}</div>
    <div class="cal">${DOW.map(d => `<b>${d}</b>`).join('')}${'<i></i>'.repeat(wd(first))}${Array.from({ length: len }, (_, i) => { const d = month + '-' + String(i + 1).padStart(2, '0'), m = look(d).mood; return b('day', d, m >= 0 ? mini(m) : i + 1, '', press(d === day) + (d > today ? ' disabled' : '') + ` aria-label="${i + 1}${m >= 0 ? ', ' + MOODS[m] : ''}"`); }).join('')}</div></section>`;
  }
};
function headline() {
  const rs = dayRoutines(day), left = rs.filter(r => !look(day).r.includes(r.id)).length, m = look(day).mood;
  const happy = rs.length && !left, art = `<div class="${bounce ? 'bounce' : ''}">${berri(happy ? 0 : m >= 3 ? m : 1)}</div>`;
  if (tab !== 'today') return `<div class="small"><h1>${TABS.find(t => t[0] === tab)[1]}</h1>${art}</div>`;
  const h = new Date().getHours(), hi = h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  const line = m === 4 ? 'Tough days count too. Be gentle with yourself.' : happy ? 'Every routine done. Berri is so proud!' : rs.length ? `${left} little thing${left === 1 ? '' : 's'} left on your routines.` : 'Let’s plan something nice.';
  return `<div class="hi" style="padding-top:34px"><div><h1>${hi}${S.name ? ', ' + esc(S.name) : ''}</h1><p>${line}</p></div>${art}${b('settings', '', gear, 'gear', 'aria-label="Settings"')}</div>`;
}
function render() {
  const f = document.activeElement?.dataset?.a ? [document.activeElement.dataset.a, document.activeElement.dataset.id] : null;
  $('top').innerHTML = headline(); bounce = false;
  $('main').innerHTML = V[tab]();
  $('tabs').innerHTML = TABS.map(([k, n, p]) => b('tab', k, `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>${n}`, '', k === tab ? 'aria-current="page"' : '')).join('');
  if (f) [...document.querySelectorAll('[data-a]')].find(e => e.dataset.a === f[0] && e.dataset.id === f[1] && !e.closest('dialog'))?.focus({ preventScroll: true });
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
  F = g ? { ...g, log: [...g.log] } : { t: name, by: '', log: [] };
  sheet(g ? 'Edit goal' : 'New goal', `<label class="f" for="ft">What are you saving for?</label><input id="ft" maxlength="80" required value="${esc(F.t)}" autocomplete="off">
  <label class="f" for="fa">How much do you need? (${S.cur})</label><input id="fa" inputmode="decimal" required value="${g ? plain(g.target) : ''}" placeholder="For example 200" autocomplete="off">
  <label class="f" for="fd">By when? (optional)</label><input id="fd" type="date" value="${esc(F.by)}"><div id="hist">${history()}</div>${acts(g && 'delG')}`, 'goal');
}
const history = () => F.log.length ? `<label class="f">What you put in and took out</label><ul>${[...F.log].reverse().map(e => `<li class="row"><div class="txt"><span>${e.a > 0 ? '+' : '−'}${money(Math.abs(e.a))}</span><small>${fmt(e.d, { day: 'numeric', month: 'short', year: 'numeric' })}</small></div>${b('delE', e.id, cross, 'x', 'aria-label="Remove this entry"')}</li>`).join('')}</ul>` : '';
function moneyForm(g, out) {
  F = { id: g.id, out };
  sheet((out ? 'Take out of ' : 'Add to ') + esc(g.t), `<label class="f" for="fa">How much? (${S.cur})</label><input id="fa" inputmode="decimal" required autocomplete="off">
  <div class="chips">${[5, 10, 20, 50].map(n => b('quick', n, money(n * 100))).join('')}</div><p class="saved">${money(saved(g))} in the jar now.</p>${acts(null, out ? 'Take out' : 'Add')}`, 'money');
  $('fa').focus();
}
function welcome() {
  F = { ideas: [] };
  sheet(S.name ? `Hello ${esc(S.name)}, I’m Berri!` : 'Hello, I’m Berri!', `<p>I’ll keep you company through routines, meals, to-dos and how you feel.</p><label class="f" for="fn">What should I call you?</label><input id="fn" maxlength="30" autocomplete="given-name" value="${esc(S.name)}"><label class="f">Pick a few routines to start with</label>${pick('ideas', IDEAS.map((x, i) => [i, x[0]]), 1)}<div class="acts"><button class="btn">Let’s go</button></div>`, 'welcome');
}
function settings() {
  F = {};
  sheet('Settings', `<label class="f" for="fn">Your name</label><input id="fn" maxlength="30" value="${esc(S.name)}"><label class="f" for="fg">Glasses of water a day</label><input id="fg" type="number" inputmode="numeric" min="1" max="16" required value="${S.goal}"><label class="f" for="fc">Money for savings</label><select id="fc">${CURS.map(c => `<option ${c === S.cur ? 'selected' : ''}>${c}</option>`).join('')}</select>${acts(null)}
  <h3 style="margin-top:26px">Backup</h3><p>Everything lives only on this device. Save a copy now and then, and before changing phones.</p><div class="acts">${b('backup', '', 'Save a copy', 'btn alt')}<label class="btn alt" for="ff" style="display:grid;place-items:center;cursor:pointer">Restore a copy</label><input id="ff" type="file" accept=".json,application/json" style="position:absolute;opacity:0;width:1px;height:1px"></div>`, 'settings');
}
async function backup() {
  const file = new File([JSON.stringify(S)], `berri-backup-${today}.json`, { type: 'application/json' });
  try { if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return; } }
  catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
let incoming;
async function restore(file) {
  try {
    const o = JSON.parse(await file.text());
    if (!o || !Array.isArray(o.routines) || !Array.isArray(o.todos)) throw 0;
    incoming = clean(o);
    sheet('Restore this copy?', `<p>It has ${incoming.routines.filter(r => !r.end).length} routines, ${incoming.todos.length} to-dos, ${incoming.goals.length} saving goals and ${Object.keys(incoming.log).length} days of notes. It replaces what is in the app now.</p>${acts(null, 'Replace')}`, 'restore');
  } catch { toast('That file is not a Berri backup'); }
}

/* ---------- actions ---------- */
const swap = (list, id, v) => { const i = list.findIndex(x => x.id === id); if (i >= 0) list[i] = v; };
const close = () => $('dlg').close();
const go = () => { save(); render(); };
const A = {
  tab(id) { tab = id; render(); scrollTo(0, 0); },
  day(id) { day = id; month = id.slice(0, 7); render(); },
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
  put(id) { moneyForm(S.goals.find(g => g.id === id), false); }, take(id) { moneyForm(S.goals.find(g => g.id === id), true); },
  quick(n) { $('fa').value = n; },
  delE(id) { F.log = F.log.filter(e => e.id !== id); $('hist').innerHTML = history(); },
  delG() { const i = S.goals.findIndex(g => g.id === F.id), [g] = S.goals.splice(i, 1); close(); go(); toast('Goal deleted', () => { S.goals.splice(i, 0, g); }); },
  settings, close, backup,
  idea(i) { $('ft').value = IDEAS[i][0]; document.querySelector(`[data-id="p:${IDEAS[i][1]}"]`).click(); },
  pick(id, el) {
    const [k, raw] = id.split(':'), v = k === 'p' ? raw : +raw;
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
    if (saved(F) < 0) return toastIn('Without that entry the jar would be below zero');
    const g = { ...F, t, target, by: $('fd').value };
    if (F.id) swap(S.goals, F.id, g); else S.goals.push({ ...g, id: uid() });
    close(); go();
  },
  money() {
    const g = S.goals.find(g => g.id === F.id), a = cents($('fa').value), was = saved(g);
    if (!a) return toastIn('Write the amount as a number, like 10 or 7.50');
    if (F.out && a > was) return toastIn(`There is only ${money(was)} in the jar`);
    if (!F.out && was + a > MAX) return toastIn('That is too much for one jar');
    const e = { id: uid(), a: F.out ? -a : a, d: today }; g.log.push(e);
    const full = was < g.target && was + e.a >= g.target;
    bounce = full; close(); go();
    toast(full ? 'The jar is full. Well done!' : F.out ? money(a) + ' taken out' : money(a) + ' saved', () => { const x = S.goals.find(x => x.id === g.id); if (x) x.log = x.log.filter(y => y.id !== e.id); });
  },
  welcome() { S.name = $('fn').value.trim(); for (const i of F.ideas) S.routines.push({ id: uid(), t: IDEAS[i][0], p: IDEAS[i][1], d: [0, 1, 2, 3, 4, 5, 6], from: today, end: '' }); close(); go(); },
  settings() { S.name = $('fn').value.trim(); S.goal = int(+$('fg').value, 1, 16, 8); S.cur = $('fc').value; close(); go(); },
  restore() { S = incoming; S.welcomed = true; close(); go(); toast('Your copy is back'); }
};
function toastIn(msg) { // a dialog covers the toast, so show the message inside it
  let p = $('ferr'); if (!p) { p = document.createElement('p'); p.id = 'ferr'; p.className = 'late'; p.setAttribute('role', 'alert'); document.querySelector('#dlg .acts').before(p); }
  p.textContent = msg;
}
document.addEventListener('click', e => { const el = e.target.closest('[data-a]'); if (el) A[el.dataset.a](el.dataset.id, el); });
document.addEventListener('submit', e => { e.preventDefault(); SUBMIT[e.target.dataset.f]?.(); });
document.addEventListener('input', e => { const n = e.target.dataset.n; if (n) { log(day)[n] = e.target.value; save(); } });
document.addEventListener('change', e => { if (e.target.id === 'ff' && e.target.files[0]) restore(e.target.files[0]); });
$('dlg').addEventListener('close', () => { if (!S.welcomed) { S.welcomed = true; save(); } });

/* a phone keeps the app open overnight: move on to the new day */
function wake() {
  if (document.visibilityState !== 'visible' || $('dlg').open) return;
  const n = now(); if (n === today) return;
  if (day === today) { day = n; month = n.slice(0, 7); }
  today = n; render();
}
document.addEventListener('visibilitychange', wake); setInterval(wake, 30000);

render();
if (!S.welcomed) welcome();
navigator.storage?.persist?.().catch(() => {});
if ('serviceWorker' in navigator && /(^|\.)github\.io$|^localhost$/.test(location.hostname)) navigator.serviceWorker.register('sw.js').catch(() => {});
}
