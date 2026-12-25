'use strict';
/* Was 6 und 7 ohne Internet können, und die Verbindung zu Google Gemini. */
const Brain = (() => {
  const CRISIS = /\b(kill(ing)?|hurt(ing)?|harm(ing)?|cut(ting)?) (my ?self|me)\b|suicid|end (my|it) (life|all)|(want|wish|wanna|like) (to )?(die|be dead|disappear forever)|wish i (was|were)( ?n[o']?t| never)? (dead|born|alive)|(don'?t|do not|dont) (want|wanna) (to )?(live|be alive|exist|be here any ?more|wake up)|better off (dead|without me)|self[- ]?harm|no (reason|point) (to|in) liv|umbringen|selbstmord|suizid|nicht mehr leben|(will|möchte|moechte|würde gern) (nicht mehr da sein|tot sein|sterben)|will sterben|(tu|tue|antun).{0,12}mir (et)?was an|mir (et)?was an(zu)?tun|ritze? (ich )?mich|mich (selbst |selber )?(zu )?(verletz|ritz)|overdos/i;
  const DANGER = /(schlägt|schlaegt|verprügelt|bedroht|erpresst|würgt) mich|mich (geschlagen|verprügelt|bedroht|erpresst)|missbrauch|vergewaltig|(fasst|fässt) mich.{0,20}\ban\b|\b(hits?|beats?|hitting|beating|chok\w+|threaten\w*) me\b|\braped?\b|sexual(ly)? (assault|abus)|\babus(e|ed|es|ing|ive)\b|afraid of (him|her|my (partner|boyfriend|husband|dad|father|mum|mom))/i;
  const help = 'Bist du gerade in Gefahr, ruf bitte die 112 an. Die Nummer gegen Kummer für Kinder und Jugendliche ist kostenlos: 116 111. Die TelefonSeelsorge ist Tag und Nacht da: 0800 111 0 111. (Nummern für Deutschland)';
  const crisis = 'Ich bin wirklich froh, dass du das sagst. Das ist zu schwer, um es allein zu tragen, und du verdienst einen echten Menschen an deiner Seite, nicht nur zwei Zahlen.\n\n' + help + '\n\nBitte sprich jetzt gleich mit jemandem, dem du vertraust, zum Beispiel mit deinen Eltern oder einer Lehrerin, und bleib in der Nähe von anderen Menschen.';
  const danger = 'Das tut mir so leid. Das ist nicht okay, und du bist nicht schuld daran.\n\n' + help + '\n\nGeh, wenn du kannst, an einen sicheren Ort und erzähl es einer erwachsenen Person, der du vertraust.';

  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1)), pick = a => a[rnd(0, a.length - 1)];
  const norm = s => s.toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}.,/-]+/gu, ' ').replace(/^(der|die|das|ein|eine|the|a|an) /, '').trim().replace(/[.,]+$/, '');
  const show = n => String(+n.toFixed(6)).replace('.', ',');

  // Kleine Rechnungen mit + - x / und Klammern. null, wenn es keine ist.
  function calc(text) {
    const s = text.replace(/\bplus\b/g, '+').replace(/\bminus\b/g, '-').replace(/\bmal\b/g, '*').replace(/\bgeteilt durch\b/g, '/').replace(/[·•]/g, '*').replace(/[×x*]/gi, '*').replace(/[÷:]/g, '/').replace(/−/g, '-').replace(/(\d),(\d)/g, '$1.$2').replace(/\s/g, '');
    if (!/^[\d.+\-*/()]+$/.test(s) || !/\d[+\-*/]/.test(s)) return null;
    let i = 0;
    const atom = () => { if (s[i] === '-') { i++; return -atom(); } if (s[i] === '(') { i++; const v = sum(); if (s[i++] !== ')') throw 0; return v; } const m = /^\d+(\.\d+)?/.exec(s.slice(i)); if (!m) throw 0; i += m[0].length; return +m[0]; };
    const prod = () => { let v = atom(); while (s[i] === '*' || s[i] === '/') v = s[i++] === '*' ? v * atom() : v / atom(); return v; };
    const sum = () => { let v = prod(); while (s[i] === '+' || s[i] === '-') v = s[i++] === '+' ? v + prod() : v - prod(); return v; };
    try { const v = sum(); return i === s.length && Number.isFinite(v) ? v : null; } catch { return null; }
  }

  // Zeilen wie "6 x 7 = 42", "Hauptstadt von Frankreich: Paris" oder "H2O - Wasser" werden Quizfragen.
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
  const hint = c => c.b1 ? (c.b1 > 5 ? `Teil es auf: ${c.a1} × 5 ist ${c.a1 * 5}. Jetzt noch ${c.a1} × ${c.b1 - 5} dazu.` : `Zähl in ${c.a1}er-Schritten, ${c.b1}-mal.`) : `Es fängt mit „${[...c.a][0]}“ an und hat ${[...c.a].length} Zeichen.`;

  /* local(text, {notes, quiz}) gibt {t, quiz, miss} zurück.
     quiz = das laufende Quiz oder null. miss = die schlauen Antworten sollen ran. */
  function local(text, { notes, quiz }) {
    const t = text.toLowerCase().replace(/’/g, "'").trim();
    if (CRISIS.test(t)) return { t: crisis, quiz: null, sure: true };
    if (DANGER.test(t)) return { t: danger, quiz: null, sure: true };
    const begin = (q, words) => { q = next(q, notes); return { t: `${words}\n\n${q.card.q} = ?`, quiz: q }; };
    const row = /(\d+)\s*er[ -]?reihe/.exec(t);

    if (/\bquiz|\bfrag.{0,40}\bab\b|\babfragen\b/.test(t) || row || /^(das )?einmaleins[!.]*$/.test(t)) {
      if (row || /einmaleins/.test(t)) return begin({ type: 'table', n: row ? Math.min(+row[1], 100) : 0, score: 0, asked: 0 }, 'Einmaleins, los geht’s! Sag „Stopp“, wenn du genug hast.');
      const q = { type: 'notes', note: /notiz „(.+?)“/i.exec(text)?.[1] || '', score: 0, asked: 0 };
      if (next(q, notes)) return begin(q, 'Okay, aus deinen Notizen! Sag „Stopp“, wenn du genug hast.');
      return { t: 'Ich brauche Zeilen, aus denen ich Fragen machen kann. Schreib sie so in die Notizen:\n\nHauptstadt von Frankreich: Paris\n6 x 7 = 42\n\nOder sag „Einmaleins“, dann legen wir gleich los.', quiz: null, miss: true };
    }
    if (quiz && !(/\?$/.test(t) && /^(warum|wieso|was|wie|wer|wo|wann|welche)/.test(t))) {
      if (/^(stopp?|ende|schluss|fertig|genug|aufhören)\b/.test(t)) return { t: `Gut gemacht, ${CONFIG.name}! Du hattest ${quiz.score} von ${quiz.asked} richtig.`, quiz: null };
      const c = quiz.card;
      if (/tipp|hilfe|hänge/.test(t)) return { t: `${hint(c)}\n\n${c.q} = ?`, quiz };
      const give = /weiß (ich )?(es )?nicht|weiss (ich )?(es )?nicht|keine ahnung|weiter|lösung/.test(t), num = calc(t), right = norm(text) === norm(c.a) || (num !== null && show(num) === c.a);
      if (!right && !give && !quiz.tries) return { t: `Noch nicht ganz. ${hint(c)} Probier’s noch mal!\n\n${c.q} = ?`, quiz: { ...quiz, tries: 1 } };
      const q = next({ ...quiz, asked: quiz.asked + 1, score: quiz.score + (right ? 1 : 0) }, notes);
      const said = right ? pick(['Ja!', 'Six sevennn, richtig!', `Stimmt, ${CONFIG.name}!`]) : `Es ist ${c.a}. Nächstes Mal klappt’s.`;
      return q ? { t: `${said}\n\nNächste Frage: ${q.card.q} = ?`, quiz: q } : { t: said, quiz: null };
    }
    const sum = t.replace(/^(was ist|was sind|was ergibt|wie ?viel ist|wie ?viel sind|berechne|rechne)\s+/, '').replace(/[?=\s]+$/, ''), v = calc(sum);
    if (v !== null) {
      const m = /^(\d+)\s*(?:[x×*·]|mal)\s*(\d+)$/.exec(sum), how = m && +m[1] <= 12 && +m[2] > 5 && +m[2] <= 12 ? ` Trick: ${m[1]} × 5 ist ${m[1] * 5}, plus ${m[1]} × ${m[2] - 5} ist ${m[1] * (m[2] - 5)}.` : '';
      return { t: `Das ist ${show(v)}.${how}`, quiz: null };
    }
    if (/^(hi|hey|hallo|moin|servus|na|yo|six ?seven|67|6 ?7)[\s!.]*$/.test(t)) return { t: `Six sevennn, ${CONFIG.name}! Stell eine Frage, schick ein Foto, oder sag „Einmaleins“.`, quiz: null };
    if (/^(danke|dankeschön|vielen dank)\b/.test(t)) return { t: 'Immer gern!', quiz: null };
    const words = t.split(/[^\p{L}\p{N}]+/u).filter(w => w.length > 3 && !/^(warum|wieso|wann|welche[rsn]?|eine[rmns]?|nicht|kannst|bitte|einfacher|erklären|erkläre?|gib|noch|tipp|hänge|fest|zeig|ganze|lösung|rechenweg|meine[rmns]?|notiz(en)?|über|sind|wird|haben|dass)$/.test(w));
    const hit = words.length && notes.map(n => ({ n, s: words.filter(w => (n.title + ' ' + n.body).toLowerCase().includes(w)).length })).filter(x => x.s).sort((a, b) => b.s - a.s)[0];
    if (hit) return { t: `In deiner Notiz „${hit.n.title || 'Ohne Titel'}“ steht:\n\n${hit.n.body.slice(0, 500)}`, quiz: null, miss: true };
    return { t: 'Das weiß ich nicht auswendig. Allein kann ich rechnen, das Einmaleins üben und dich zu deinen Notizen abfragen.', quiz: null, miss: true };
  }

  /* Google Gemini, wie in der Berri-App. Wirft 'key', 'limit' oder 'down'.
     turns = [{role:'user'|'model', parts}] */
  const LITE = 'gemini-flash-lite-latest', FLASH = 'gemini-flash-latest';
  async function gemini(system, turns, key, { models = [LITE, FLASH], schema, signal } = {}) {
    const body = JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: turns, generationConfig: { maxOutputTokens: 8000, ...(schema && { responseMimeType: 'application/json', responseSchema: schema }) } });
    let why = 'down', done = false;
    const stop = new AbortController(), quit = () => stop.abort(), timer = setTimeout(quit, 35000);
    signal?.addEventListener('abort', quit); if (signal?.aborted) quit();
    const one = async model => {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: 'POST', signal: stop.signal, headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body });
      if ([400, 401, 403].includes(r.status)) { why = 'key'; quit(); }
      if (r.status === 429 && why === 'down') why = 'limit';
      if (!r.ok) throw 0;
      const c = (await r.json()).candidates?.[0], out = (c?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('').trim();
      if (!out || c.finishReason === 'MAX_TOKENS') throw 0;
      return schema ? JSON.parse(out) : out;
    };
    // Scheitert das erste Modell oder braucht es länger als 8 Sekunden, startet auch das zweite. Die erste gute Antwort zählt.
    const first = one(models[0]);
    const second = Promise.race([first.then(() => { done = true; }, () => {}), new Promise(ok => setTimeout(ok, 8000))]).then(async () => {
      for (let i = 0; i < 4 && !done && !stop.signal.aborted; i++) {  // "gerade überlastet" ist oft nach Sekunden vorbei
        if (i) await new Promise(ok => setTimeout(ok, 1500 * i));
        try { return await one(models[1]); } catch { if (why !== 'down') break; }
      }
      throw 0;
    });
    try { return await Promise.any([first, second]); }
    catch { throw new Error(why); }
    finally { done = true; clearTimeout(timer); quit(); signal?.removeEventListener('abort', quit); }
  }
  const hasPic = turns => turns.some(t => t.parts.some(p => p.inlineData));
  // 6 bearbeitet die Aufgabe.
  const six = (turns, mode, key, signal) => gemini(`${CONFIG.persona}\n\n${CONFIG[mode]}`, turns, key, { models: hasPic(turns) || mode === 'solve' ? [FLASH, LITE] : [LITE, FLASH], signal });
  // 7 löst sie noch einmal selbst und vergleicht: {rechnung, urteil, text}
  const seven = (turns, answer, mode, key, signal) => gemini(`${CONFIG.persona}\n\n${CONFIG.check}${mode === 'tips' ? '\n' + CONFIG.checkTips : ''}`,
    [...turns, { role: 'model', parts: [{ text: answer }] }, { role: 'user', parts: [{ text: 'An die 7: Prüfe jetzt diese letzte Antwort der 6.' }] }], key,
    { models: [FLASH, LITE], signal, schema: { type: 'OBJECT', properties: { rechnung: { type: 'STRING' }, urteil: { type: 'STRING', enum: ['richtig', 'falsch', 'unsicher'] }, text: { type: 'STRING' } }, required: ['rechnung', 'urteil', 'text'], propertyOrdering: ['rechnung', 'urteil', 'text'] } });
  return { local, six, seven, calc };
})();
