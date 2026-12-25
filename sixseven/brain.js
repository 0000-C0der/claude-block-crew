'use strict';
/* What 6 and 7 can do without the internet, and the optional Google Gemini call. */
const Brain = (() => {
  const CRISIS = /\b(kill(ing)?|hurt(ing)?|harm(ing)?|cut(ting)?) (my ?self|me)\b|suicid|end (my|it) (life|all)|(want|wish|wanna|like) (to )?(die|be dead|disappear forever)|wish i (was|were)( ?n[o']?t| never)? (dead|born|alive)|(don'?t|do not|dont) (want|wanna) (to )?(live|be alive|exist|be here any ?more|wake up)|better off (dead|without me)|self[- ]?harm|no (reason|point) (to|in) liv|umbringen|selbstmord|suizid|nicht mehr leben|will sterben|overdos/i;
  const DANGER = /\b(hits?|beats?|hitting|beating|chok\w+|threaten\w*) me\b|\braped?\b|sexual(ly)? (assault|abus)|\babus(e|ed|es|ing|ive)\b|afraid of (him|her|my (partner|boyfriend|husband|dad|father|mum|mom))/i;
  const help = 'If you are in danger right now, please call 112 (999 in the UK, 911 or 988 in the US and Canada). Free helplines for your country are listed at findahelpline.com.';
  const crisis = 'I’m really glad you told me. This is too heavy to carry alone, and you deserve a real person with you, not just two numbers.\n\n' + help + '\n\nPlease tell someone you trust right now, like a parent, a teacher or a friend, and stay near other people if you can.';
  const danger = 'I’m so sorry. That is not okay, and it is not your fault.\n\n' + help + '\n\nIf you can, go somewhere safe and tell an adult you trust what is happening.';

  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1)), pick = a => a[rnd(0, a.length - 1)];
  const norm = s => s.toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}.,/-]+/gu, ' ').replace(/^(the|a|an) /, '').trim().replace(/[.,]+$/, '');
  const show = n => String(+n.toFixed(6));

  // Small sums with + - x / and brackets. null when it is not a sum.
  function calc(text) {
    const s = text.replace(/[×x*]/gi, '*').replace(/[÷:]/g, '/').replace(/−/g, '-').replace(/(\d),(\d)/g, '$1.$2').replace(/\s/g, '');
    if (!/^[\d.+\-*/()]+$/.test(s) || !/\d[+\-*/]/.test(s)) return null;
    let i = 0;
    const atom = () => { if (s[i] === '-') { i++; return -atom(); } if (s[i] === '(') { i++; const v = sum(); if (s[i++] !== ')') throw 0; return v; } const m = /^\d+(\.\d+)?/.exec(s.slice(i)); if (!m) throw 0; i += m[0].length; return +m[0]; };
    const prod = () => { let v = atom(); while (s[i] === '*' || s[i] === '/') v = s[i++] === '*' ? v * atom() : v / atom(); return v; };
    const sum = () => { let v = prod(); while (s[i] === '+' || s[i] === '-') v = s[i++] === '+' ? v + prod() : v - prod(); return v; };
    try { const v = sum(); return i === s.length && Number.isFinite(v) ? v : null; } catch { return null; }
  }

  // Lines like "6 x 7 = 42", "capital of France: Paris" or "H2O - water" become quiz cards.
  function cards(notes) {
    const out = [];
    for (const n of notes) for (const line of n.body.split('\n')) {
      const m = /^[\s•*-]*(.{1,150}?)\s*(?:=|:\s|\s[-–—]\s)\s*(.{1,150}?)\s*$/.exec(line);
      if (m && m[1].trim() && m[2].trim()) out.push({ q: m[1].trim(), a: m[2].trim() });
    }
    return out;
  }
  const deal = (from, last) => { const rest = from.filter(c => c.q !== last); return pick(rest.length ? rest : from); };
  function table(n, last) {
    const a = n || rnd(2, 10), all = Array.from({ length: 9 }, (_, i) => ({ q: `${a} × ${i + 2}`, a: String(a * (i + 2)), a1: a, b1: i + 2 }));
    return deal(all, last);
  }
  const next = (quiz, notes) => { const c = quiz.type === 'table' ? table(quiz.n, quiz.card?.q) : deal(cards(quiz.note ? notes.filter(n => n.title === quiz.note) : notes), quiz.card?.q); return c && { ...quiz, card: c, tries: 0 }; };
  const hint = c => c.b1 ? (c.b1 > 5 ? `Split it: ${c.a1} × 5 is ${c.a1 * 5}. Now add ${c.a1} × ${c.b1 - 5}.` : `Count up in ${c.a1}s, ${c.b1} times.`) : `It starts with “${[...c.a][0]}” and has ${[...c.a].length} characters.`;

  /* local(text, {notes, quiz}) gives {t, quiz, miss}
     quiz = the running quiz, or null. miss = the smart answers should have a go. */
  function local(text, { notes, quiz }) {
    const t = text.toLowerCase().replace(/’/g, "'").trim();
    if (CRISIS.test(t)) return { t: crisis, quiz: null, sure: true };
    if (DANGER.test(t)) return { t: danger, quiz: null, sure: true };
    const begin = (q, words) => { q = next(q, notes); return { t: `${words}\n\n${q.card.q} = ?`, quiz: q }; };

    if (/quiz|test me|times ?table|ask me/.test(t)) {
      const named = /note “(.+?)”/.exec(text), n = /(\d+)/.exec(named ? '' : t);
      if (/times|table|math|multipl/.test(named ? '' : t) || n) return begin({ type: 'table', n: n ? Math.min(+n[1], 100) : 0, score: 0, asked: 0 }, 'Times tables, let’s go! Say “stop” when you’ve had enough.');
      const q = { type: 'notes', note: named?.[1] || '', score: 0, asked: 0 };
      if (next(q, notes)) return begin(q, 'Okay, from your notes! Say “stop” when you’ve had enough.');
      return { t: 'I need lines I can turn into questions. Write them in Notes like this:\n\ncapital of France: Paris\n6 x 7 = 42\n\nOr say “times tables” and we’ll start now.', quiz: null, miss: true };
    }
    if (quiz) {
      if (/^(stop|quit|end|enough|done|exit)\b/.test(t)) return { t: `Good work! You got ${quiz.score} out of ${quiz.asked}.`, quiz: null };
      const c = quiz.card;
      if (/hint|help|stuck/.test(t)) return { t: `${hint(c)}\n\n${c.q} = ?`, quiz };
      const give = /don'?t know|no idea|idk|skip|give up/.test(t), num = calc(t), right = norm(text) === norm(c.a) || (num !== null && show(num) === c.a);
      if (!right && !give && !quiz.tries) return { t: `Not quite. ${hint(c)} Try once more!\n\n${c.q} = ?`, quiz: { ...quiz, tries: 1 } };
      const q = next({ ...quiz, asked: quiz.asked + 1, score: quiz.score + (right ? 1 : 0) }, notes);
      const said = right ? pick(['Yes!', 'Six sevennn, that’s right!', 'Correct!']) : `It’s ${c.a}. We’ll get it next time.`;
      return q ? { t: `${said}\n\nNext one: ${q.card.q} = ?`, quiz: q } : { t: said, quiz: null };
    }
    const sum = t.replace(/^(what'?s|what is|how much is|calculate)\s+/, '').replace(/[?=\s]+$/, ''), v = calc(sum);
    if (v !== null) {
      const m = /^(\d+)\s*[x×*]\s*(\d+)$/.exec(sum), how = m && +m[1] <= 12 && +m[2] > 5 && +m[2] <= 12 ? ` Trick: ${m[1]} × 5 is ${m[1] * 5}, plus ${m[1]} × ${m[2] - 5} is ${m[1] * (m[2] - 5)}.` : '';
      return { t: `That’s ${show(v)}.${how}`, quiz: null };
    }
    if (/^(hi|hey|hello|hallo|yo|six ?seven|67|6 ?7)\b[\s!.]*$/.test(t)) return { t: 'Six sevennn! Ask me a sum, say “times tables”, or let me quiz you on your notes.', quiz: null };
    if (/^(thanks|thank you|thx|danke)\b/.test(t)) return { t: 'Any time!', quiz: null };
    const words = t.split(/[^\p{L}\p{N}]+/u).filter(w => w.length > 3 && !/^(what|when|where|which|does|about|explain|that|this|have|with|tell|simpler|give|small|hint|stuck|your|notes?)$/.test(w));
    const hit = words.length && notes.map(n => ({ n, s: words.filter(w => (n.title + ' ' + n.body).toLowerCase().includes(w)).length })).filter(x => x.s).sort((a, b) => b.s - a.s)[0];
    if (hit) return { t: `Your note “${hit.n.title || 'Untitled'}” says:\n\n${hit.n.body.slice(0, 500)}`, quiz: null, miss: true };
    return { t: 'I don’t know that one by heart. I can do sums, times tables, and quizzes from your notes.', quiz: null, miss: true };
  }

  // The same Google Gemini connection as the Berri app. Throws 'key', 'limit' or 'down'.
  async function gemini(messages, key, outer) {
    const body = JSON.stringify({ systemInstruction: { parts: [{ text: CONFIG.persona }] }, contents: messages.map(m => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: m.content }] })), generationConfig: { maxOutputTokens: 2000 } });
    let why = 'down';
    for (const model of ['gemini-flash-lite-latest', 'gemini-flash-latest']) { // the light one is quick; the other steps in when it is busy
      if (outer?.aborted) break;
      const stop = new AbortController(), quit = () => stop.abort(), timer = setTimeout(quit, 20000);
      outer?.addEventListener('abort', quit);
      try {
        const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: 'POST', signal: stop.signal, headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body });
        if ([400, 401, 403].includes(r.status)) { why = 'key'; break; }
        if (r.status === 429) { why = 'limit'; continue; }
        if (!r.ok) continue;
        const j = await r.json(), out = (j.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('').trim();
        if (out) return out.slice(0, 4000);
      } catch { /* offline or too slow: try the next one */ } finally { clearTimeout(timer); outer?.removeEventListener('abort', quit); }
    }
    throw new Error(why);
  }
  return { local, gemini, calc };
})();
