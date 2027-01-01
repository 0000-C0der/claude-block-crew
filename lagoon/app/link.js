/* The live line between everyone who has the studio open: nothing here is stored, the database does that.
   op   a change to a chat message or note, sent ahead of the database
   say  an agent's answer, in pieces, as it is being written: { i: message, a: agent, o: where this piece starts, x: piece }
   need "I missed something, start again from o"
   ping/pong  how long the line takes */
const bytes = d => new TextEncoder().encode(JSON.stringify(d)).length, MAX = 3900;
export class Link {
  constructor(room, on) {
    this.room = room; this.on = on; this.out = null; this.in = {}; this.ms = null; const mine = fn => m => { if (!m.sameTab && m.data && typeof m.data === 'object') fn(m.data, m); };
    const off = () => on.peers([], []);
    room.on('op', mine((d, m) => on.op(d, m)), off); room.on('say', mine((d, m) => this.hear(d, m)));
    room.on('need', mine(d => { const o = this.out; if (o && d.i === o.i && d.o >= 0 && d.o < o.sent) { o.sent = Math.floor(d.o); this.pump(); } }));
    room.on('ping', mine((d, m) => this.send('pong', { n: d.n, to: m.peer })));
    room.on('pong', mine(d => { if (d.n === this.ping?.n && d.to === this.me) { const ms = (performance.now() - this.ping.t) / 2; this.ms = this.ms == null ? ms : this.ms * .6 + ms * .4; on.ms(this.ms); } }));
    room.onPeers(c => { this.me = c.peers.find(p => p.sameTab)?.peer; for (const p of c.left) for (const a in this.in) if (this.in[a].peer === p.peer) this.drop(a); on.peers(c.peers, c.joined); }, off);
    room.onConnection?.(on.line, () => {}); setInterval(() => { for (const a in this.in) if (Date.now() - this.in[a].at > 12000) this.drop(a); }, 2000);
    setInterval(() => { if (document.hidden || !this.others().length) return; this.ping = { n: Math.random(), t: performance.now() }; this.send('ping', { n: this.ping.n }); }, 6000);
  }
  others() { return this.room.peers().filter(p => !p.sameTab && p.kind === 'viewer'); }
  send(topic, data) { return this.room.emit(topic, data).catch(e => { if (e?.code !== 'upstream_error') console.warn('live', topic, e?.code); }); }
  op(p, h, d) { const m = { p, h, d }; if (bytes(m) < MAX) this.send('op', m); }
  /* sending an answer */
  start(a, i) { clearInterval(this.out?.timer); this.out = { a, i, text: '', sent: 0, beat: 0 }; this.out.timer = setInterval(() => this.pump(), 110); this.pump(true); }
  feed(text) { if (this.out) this.out.text = text; }
  pump(first) {
    const o = this.out; if (!o) return; if (o.sent >= o.text.length) { if (first || Date.now() - o.beat > 2500) { o.beat = Date.now(); this.send('say', { i: o.i, a: o.a, o: o.sent, x: '' }); } return; }
    let n = Math.min(2600, o.text.length - o.sent), d; for (;;) { const c = o.text.charCodeAt(o.sent + n - 1); if (n > 1 && c >= 0xD800 && c < 0xDC00) n--; d = { i: o.i, a: o.a, o: o.sent, x: o.text.slice(o.sent, o.sent + n) }; if (n < 40 || bytes(d) < MAX) break; n = n * .7 | 0; }
    o.sent += n; o.beat = Date.now(); this.send('say', d);
  }
  end(k) { const o = this.out; if (!o) return; clearInterval(o.timer); for (let i = 0; i < 40 && o.sent < o.text.length; i++) this.pump(); this.out = null; this.send('say', { i: o.i, a: o.a, o: o.sent, x: '', end: 1, k: k || null }); }
  /* hearing one */
  hear(d, m) {
    if (!['sol', 'fern', 'reef'].includes(d.a) || typeof d.i !== 'string' || typeof d.x !== 'string' || !(d.o >= 0)) return; let s = this.in[d.a];
    if (!s || s.i !== d.i) { if (d.end) return; if (s) this.drop(d.a); s = this.in[d.a] = { i: d.i, text: '', peer: m.peer, by: m.by, asked: 0 }; } else if (s.peer !== m.peer) return;
    s.at = Date.now(); const have = s.text.length;
    if (d.o > have) { if (Date.now() - s.asked > 400) { s.asked = Date.now(); this.send('need', { i: d.i, o: have }); } if (!d.end) return; }
    else if (have < 2e5) s.text += d.x.slice(have - d.o);
    this.on.say(d.a, s); if (d.end) this.drop(d.a, typeof d.k === 'string' ? d.k : null);
  }
  drop(a, k) { const s = this.in[a]; delete this.in[a]; if (s) this.on.over(a, s, k); }
}
