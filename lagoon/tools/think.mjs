/* Lets a creature's life pass and gives it one deeper thought, outside the app. Used by the scheduled task.
   node think.mjs live <mind file> <sketches file> <builds file> <out dir>   lives the missed time, writes mind.json and prints what the thought needs
   node think.mjs keep <out dir> <thought.json>                             checks the thought and puts it into mind.json
   The input files are what the artifact database tools save: one JSON object per line with id, data and version. */
import fs from 'fs';
import path from 'path';
const S = await import(new URL('../app/soul.js', import.meta.url)), [, , step, ...a] = process.argv, SOUL = process.env.SOUL || 'kolibrihome1';
const rows = f => fs.readFileSync(f, 'utf8').split('\n').filter(l => l.trim()[0] === '{').map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(r => r?.data), stop = x => { console.log('SKIP: ' + x); process.exit(0); };
if (step === 'live') {
  const [mf, sf, bf, dir] = a, m = rows(mf).find(r => !r.id || r.id === SOUL || r.id.endsWith('/' + SOUL)); if (!m) stop('there is no such mind');
  const s = rows(sf).filter(r => (r.data.soul || r.id) === SOUL && r.data.hero).sort((x, y) => (y.data.t || 0) - (x.data.t || 0))[0], b = s && rows(bf).find(r => r.id === s.id); if (!b) stop('there is no world for it');
  const M = S.cleanMind(m.data); if (Date.now() - M.t < 9e5) stop('somebody was with him in the last quarter of an hour');
  const world = S.offers(b.data), news = S.live(M, world); M.deep = M.t; fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, 'mind.json'), JSON.stringify(M)); let ask = ''; await S.reflect(M, s.data.hero, world, async t => { ask = t[0].content; return { text: '' }; });
  console.log(`VERSION ${m.version}\nHAPPENED ${news.map(n => n.x).join(' | ') || 'nothing special'}\n\n${ask}`);
} else if (step === 'keep') {
  const f = path.join(a[0], 'mind.json'), M = S.cleanMind(JSON.parse(fs.readFileSync(f, 'utf8'))), text = fs.readFileSync(a[1], 'utf8'); if (!await S.reflect(M, {}, { topics: [], animals: [] }, async () => ({ text }))) { console.log('BAD: the thought is not one JSON object'); process.exit(1); }
  fs.writeFileSync(f, JSON.stringify(M)); console.log('OK', fs.statSync(f).size, 'bytes:', M.self);
} else console.log('live or keep?');
