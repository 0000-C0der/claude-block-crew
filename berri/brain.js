'use strict';
/* What the two berries can say without the internet, and the optional AI call. */
const Brain = (() => {
  const CRISIS = /\b(kill(ing)?|hurt(ing)?|harm(ing)?|cut(ting)?) (my ?self|me)\b|suicid|end (my|it) (life|all)|(want|wish|wanna|like) (to )?(die|be dead|disappear forever)|wish i (was|were)( ?n[o']?t| never)? (dead|born|alive)|(don'?t|do not|dont) (want|wanna) (to )?(live|be alive|exist|be here any ?more|wake up)|better off (dead|without me)|self[- ]?harm|no (reason|point) (to|in) liv|umbringen|selbstmord|suizid|nicht mehr leben|will sterben|overdos/i;
  const DANGER = /\b(hits?|beats?|hitting|beating|chok\w+|threaten\w*) me\b|\braped?\b|sexual(ly)? (assault|abus)|\babus(e|ed|es|ing|ive)\b|afraid of (him|her|my (partner|boyfriend|husband|dad|father|mum|mom))/i;
  const help = 'If you are in danger right now, please call 112 (999 in the UK, 911 or 988 in the US and Canada). Free helplines for your country are listed at findahelpline.com, and in many European countries 116 123 answers too.';
  const crisis = { t: 'I’m really glad you told me. This is too heavy to carry alone, and you deserve a real person with you, not just a berry.\n\n' + help + '\n\nIs there someone you trust who you could call or sit with right now? Until then, move away from anything you could hurt yourself with, and stay near other people if you can.', go: [], sure: true };
  const danger = { t: 'I’m so sorry. That is not okay, and it is not your fault.\n\n' + help + '\n\nIf you can, go somewhere safe and tell one person you trust what is happening. If someone checks your phone, be careful with what you write here.', go: [], sure: true };

  // [words, opening, small steps, buttons]
  const FEEL = [
    [/panic|can'?t breathe|heart (is )?racing/, 'That feels awful, but it passes. Let’s slow it down together.', ['Breathe in for 4, and out slowly for 6. Do that ten times.', 'Name 5 things you see, 4 you can touch, 3 you hear.', 'Hold something cold, or run cool water over your hands.'], [], 'If you have chest pain, or it doesn’t ease, please get medical help.'],
    [/anxi|nervous|worr|scared|afraid|fear|overthink/, 'Worry can be so loud. Let’s make it a bit quieter.', ['Breathe out longer than you breathe in, for one minute.', 'Write the worry down, then write what you can actually do about it.', 'Pick the smallest next step and do only that.'], ['notebook', 'todo']],
    [/stress|overwhelm|too much|pressure|exam|deadline|burn(ed|t)? ?out/, 'That sounds like a lot at once. You don’t have to do it all today.', ['Put everything that’s in your head on a list.', 'Star one thing. The rest can wait.', 'Work on it for 15 minutes, then take a real break away from the screen.'], ['todo', 'notebook']],
    [/angry|mad\b|furious|annoy|irritat|frustrat|hate (him|her|them|it|this)|argu|fight|fought/, 'It makes sense to be angry when something matters to you.', ['Give it ten minutes before you reply to anyone.', 'Move your body: walk fast, clean something, shake out your arms.', 'Write the message you want to send in your notebook, and don’t send it yet.'], ['notebook']],
    [/grie|passed away|died|funeral|lost my (mum|mom|dad|gran|grand|friend|dog|cat|pet|brother|sister)/, 'I’m so sorry. Missing someone this much is love with nowhere to go.', ['Let it come in waves. There is no right way to do this.', 'Eat something small, and drink some water.', 'Tell someone a memory of them, or write it down.'], ['notebook']],
    [/break ?up|broke up|heartb|ex\b|dumped|cheated|rejected|crush/, 'Ouch, that hurts. Be soft with yourself today.', ['Mute their stories for a while, so you’re not reminded every hour.', 'Call the friend who always gets it.', 'Do one thing that is only yours: a walk, a film, a long shower.'], ['notebook', 'reading']],
    [/lonely|alone|left out|no friends|nobody|miss (him|her|them|my|home)|homesick/, 'Feeling lonely is hard, and it says nothing bad about you.', ['Send one person a small message, even just a photo or “thought of you”.', 'Go where people are: a café, the library, a class.', 'Plan one thing with someone this week.'], ['todo', 'notebook']],
    [/can'?t sleep|insomnia|awake|sleepless|nightmare/, 'Nights can feel long. Let’s make it easier for your body.', ['Put the screen away and dim the lights.', 'If you’re still awake after about 20 minutes, get up and do something calm.', 'Read a few pages, or write tomorrow’s worries on paper.'], ['reading', 'notebook']],
    [/tired|exhaust|sleepy|drained|no energy/, 'Then rest counts as doing something today.', ['Drink a glass of water, and eat something if it’s been a while.', 'Lie down for 20 minutes, or get some daylight.', 'Choose one must-do, and let the rest go.'], ['food', 'todo'], 'If you’re tired for weeks, a doctor can check for simple causes.'],
    [/ugly|fat\b|my body|my weight|binge|threw up|purg|starv|not eating|stop eating|calorie|hate (myself|how i look)|not good enough|worthless|useless|failure|stupid|insecure|jealous|compar/, 'I wish you could see yourself the way the people who love you do.', ['Ask: would I say this to a friend? Then say to yourself what you would tell them.', 'Take a break from accounts that make you feel small.', 'Write down one thing you did well this week, even a tiny one.'], ['notebook'], 'If food or your body is on your mind most of the day, please talk to a doctor or someone you trust. You deserve support with that.'],
    [/unmotivat|lazy|procrastinat|can'?t start|no motivation|stuck/, 'Starting is the hardest bit. Let’s make it tiny.', ['Do two minutes of it. You may stop after that.', 'Put your phone in another room first.', 'Tick off something easy, so you feel a little win.'], ['routines', 'todo']],
    [/bored/, 'Bored is a blank page! Pick one:', ['Read for ten minutes.', 'Cook something you’ve never made.', 'Walk a street you never walk down.'], ['reading', 'todo']],
    [/period|cramp|headache|sick|ill\b|pain|nause/, 'Poor you. Let’s be extra gentle today.', ['Something warm: tea, soup, a hot water bottle.', 'Drink water and rest without feeling guilty.', 'Move only the plans that can move.'], ['food'], 'If it’s strong, new or not getting better, please ask a doctor or pharmacist.'],
    [/\bsad\b|down\b|cry|crying|depress|empty|numb|unhappy|low\b|hopeless|terrible|awful|not (ok|okay|good|great|well|happy)|bad day/, 'I’m sorry it’s a heavy day. You don’t have to fix it right now.', ['Do one kind thing for your body: a shower, fresh air or something warm to eat.', 'Tell someone “I’m having a hard day”.', 'Write down what hurts. It weighs less on paper.'], ['notebook', 'reading'], 'If it has felt like this most days for two weeks or more, a doctor or counsellor can really help.'],
    [/happy|great|good|excited|proud|lovely|amazing|love|calm|grateful|thankful/, 'Yay! That makes me all warm inside.', ['Take a photo or write it down, so you can come back to it.', 'Tell someone who will be happy with you.', 'Notice what helped, so you can do it again.'], ['notebook']]
  ];
  const NOT = /\bnot (feeling |very |so |that |really )?(happy|great|good|calm|lovely|proud|excited)/;
  function feel(t) {
    if (NOT.test(t)) t = t.replace(NOT, 'not okay');
    const f = FEEL.find(x => x[0].test(t));
    if (f) return { t: f[1] + '\n\n' + f[2].map(s => '• ' + s).join('\n') + (f[4] ? '\n\n' + f[4] : ''), go: f[3], sure: false };
    if (/^(hi|hey|hello|hallo)\b/.test(t)) return { t: 'Hi, I’m Bibi. How are you feeling right now? One word is enough.', go: [], sure: true };
    if (/thank|thx/.test(t)) return { t: 'Always. I’m right here when you need me.', go: [], sure: true };
    return { t: 'Thank you for telling me. I’m a small berry, so help me a little: is it closer to sad, worried, angry, tired or lonely?\n\nWhile you think about it, take one slow breath in, and a longer one out.', go: ['notebook'], miss: true };
  }

  /* a tiny safe calculator: + - * / ( ) and percent */
  function calc(src) {
    const s = src.replace(/,(?=\d{1,2}(\D|$))/g, '.').replace(/[×x](?=\s*[\d(])/g, '*').replace(/÷|:/g, '/').replace(/(\d)\s*% of\s*/g, '$1/100*').replace(/(\d)\s*%/g, '$1/100').replace(/\s/g, '');
    if (!/^[\d.+\-*/()]+$/.test(s) || !/\d[+\-*/(]+.*\d/.test(s) || s.length > 80) return null;
    let i = 0;
    const atom = () => { if (s[i] === '-') { i++; return -atom(); } if (s[i] === '(') { i++; const v = sum(); if (s[i++] !== ')') throw 0; return v; } const m = /^\d+(\.\d+)?/.exec(s.slice(i)); if (!m) throw 0; i += m[0].length; return +m[0]; };
    const mul = () => { let v = atom(); while (s[i] === '*' || s[i] === '/') v = s[i++] === '*' ? v * atom() : v / atom(); return v; };
    const sum = () => { let v = mul(); while (s[i] === '+' || s[i] === '-') v = s[i++] === '+' ? v + mul() : v - mul(); return v; };
    try { const v = sum(); return i === s.length && Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : null; } catch { return null; }
  }
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const UNITS = [[/(-?[\d.]+)\s*°?\s*(f|fahrenheit)\b/, x => `${Math.round((x - 32) / 1.8)} °C`], [/(-?[\d.]+)\s*°?\s*(c|celsius)\b/, x => `${Math.round(x * 1.8 + 32)} °F`], [/([\d.]+)\s*(kg|kilos?)\b/, x => `${(x * 2.20462).toFixed(1)} pounds`], [/([\d.]+)\s*(lbs?|pounds?)\b/, x => `${(x / 2.20462).toFixed(1)} kg`], [/([\d.]+)\s*(km|kilomet\w+)\b/, x => `${(x * .621371).toFixed(1)} miles`], [/([\d.]+)\s*miles?\b/, x => `${(x / .621371).toFixed(1)} km`], [/([\d.]+)\s*cm\b/, x => `${(x / 2.54).toFixed(1)} inches`], [/([\d.]+)\s*(inch(es)?)\b/, x => `${(x * 2.54).toFixed(1)} cm`], [/([\d.]+)\s*cups?\b/, x => `about ${Math.round(x * 240)} ml`]];
  const FACTS = [
    [/egg/, 'Put eggs into boiling water: 6 to 7 minutes for a soft yolk, 9 for jammy, 11 to 12 for hard. Then cool them in cold water.'],
    [/\brice\b/, 'For white rice, use about 1 part rice to 2 parts water. Bring it to the boil, cover, cook on low for about 12 minutes, then rest it for 5 to 10. The packet knows best.'],
    [/pasta|spaghetti|noodle/, 'About 100 g of dry pasta per person, lots of salted water, and taste it a minute before the packet says.'],
    [/red wine|wine stain/, 'Blot it, don’t rub. Rinse with cold water, leave some washing-up liquid on it for 10 minutes, then wash. Test a hidden spot first.'],
    [/stain/, 'Start with cold water and washing-up liquid, and blot instead of rubbing. For blood, always use cold water. Test a hidden spot first, and skip the dryer until it’s gone.'],
    [/laundry|wash(ing)? (my )?clothes|wash at/, 'A good rule: 30 °C for colours, 60 °C for towels and bedding, cold or a wool cycle for wool. Check the label, and wash new reds on their own.'],
    [/headache|medicine|pill|tablet|dose/, 'For anything about medicine, please ask a pharmacist or doctor. A berry shouldn’t guess about that.']
  ];
  const DISH = ['Tomato and basil pasta', 'Veggie fried rice with an egg', 'Baked potato with cottage cheese and herbs', 'Wraps with chicken or halloumi and salad', 'Lentil soup with bread', 'Oven vegetables with feta', 'Omelette with whatever is in the fridge'];
  const FUN = ['Take a photo walk and look for one colour only', 'Bake something with fruit in it', 'Rearrange one corner of your room', 'Have a picnic, even if it’s on the floor', 'Write a letter to yourself in one year', 'Try a new café with a book'];
  function ask(t, x) {
    const you = (s, go) => ({ t: s, go: go || [], sure: true });
    if (/\b(my|current) (balance|money)|how much (money )?(do i have|is left|have i got|can i spend)|in my (basket|account)/.test(t)) return you(`You have ${x.bal} in your basket and ${x.sav} in savings.`, ['balance']);
    if (/how much .*(saved|savings)|my savings/.test(t)) return you(`You have ${x.sav} in savings altogether.`, ['savings']);
    if (/what.*(to ?do|on my list)|my (list|tasks|to-?dos?)|plan(s)? (for )?today/.test(t) && !/bored|weekend/.test(t)) return you(x.todos.length ? `On your list:\n\n${x.todos.map(s => '• ' + s).join('\n')}` : 'Your list is empty. Enjoy it!', ['todo']);
    if (/how (long|much) (have i|did i) read|reading today/.test(t)) return you(`You’ve read for ${x.read} minutes today.`, ['reading']);
    if (/water/.test(t) && /(how much|how many|enough).*(i|my)\b|did i drink|have i (had|drunk)/.test(t)) return you(`${x.water} of ${x.goal} glasses today.`, ['food']);
    if (/what(’|'| i)?s? (the )?(date|day)|what day is/.test(t)) return you('Today is ' + x.date + '.');
    if (/what time/.test(t)) return you('It’s ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + '.');
    if (/split|each pay|between \d+ (people|friends|of us)/.test(t)) { const n = t.replace(/(\d),(\d)/g, '$1.$2').match(/\d+(\.\d+)?/g); if (n && n.length > 1 && +n[1] >= 1) return you(`That’s ${(Math.ceil(n[0] / n[1] * 100 - 1e-6) / 100).toFixed(2)} each.`); }
    const sum = calc(t.replace(/^(what(’|')?s|what is|how much is|calculate|calc)\s+/, '').replace(/[?=\s]+$/, '')); if (sum !== null) return you(`That’s ${sum}.`);
    if (/convert|\bin(to)? |\bto |how (many|much)|°/.test(t) && /\d/.test(t)) for (const [re, f] of UNITS) { const m = re.exec(t.replace(/(\d),(\d)/, '$1.$2')); if (m) return you(`${m[0].trim()} is ${f(+m[1])}.`); }
    if (/flip a coin|heads or tails/.test(t)) return you(pick(['Heads!', 'Tails!']));
    const or = /^(?:should i |shall i |do i |choose |pick |decide |help me (?:choose|decide)[: ]*)(.{2,60}?),? or (.{2,60}?)[?.!]*$/.exec(t); if (or) return { t: `I’d go with: ${pick([or[1], or[2]])}. If you feel disappointed now, take the other one!`, go: [], miss: false };
    if (/(what|idea|suggest).*(eat|cook|dinner|lunch|breakfast|make)|hungry|recipe/.test(t)) return { t: `How about this: ${pick(DISH)}? Ask again if you’d like another idea.`, go: ['food'] };
    if (/bored|what (can|should|could) i do|weekend|fun idea/.test(t)) return { t: pick(FUN) + '. Ask me again for another idea!', go: ['reading'] };
    if (/save (more )?money|saving tip/.test(t)) return { t: 'Move a small amount to savings right after money comes in, before you spend any. Then wait a day before buying anything you didn’t plan.', go: ['savings'] };
    for (const [re, a] of FACTS) if (re.test(t)) return { t: a, go: [] };
    if (/^(hi|hey|hello|hallo|good (morning|evening))\b/.test(t)) return you('Hi, I’m Berri! Ask me about dinner, your list, your money, a sum or a tricky choice.');
    if (/thank|thx/.test(t)) return you('Any time!');
    if (/\b(sad|lonely|anxious|stressed|upset|crying|depressed|angry)\b/.test(t)) return you('Oh, sweetheart. Bibi is the best one for feelings. Shall we go to her?', ['feel']);
    return { t: 'I don’t know that one by heart.', go: [], miss: true };
  }
  function local(kind, text, ctx) {
    const t = text.toLowerCase().replace(/’/g, "'").trim();
    if (CRISIS.test(t)) return crisis;
    if (DANGER.test(t)) return danger;
    return kind === 'feel' ? feel(t) : ask(t, ctx);
  }

  const RULES = 'Reply in the language the person writes in. Plain text only: no markdown, no headings, no emoji. Keep it under 120 words. For short lists start lines with "• ". You cannot see anything else in the app. Never give medicine doses, diagnoses, or legal or investment advice; point to a professional. If the person may be in danger or thinking about hurting themselves, respond with warmth, urge them to call 112 or their local emergency number, mention findahelpline.com, and encourage contacting someone they trust right now. Never give information that would help someone hurt themselves or others, or encourage unhealthy dieting.';
  const WHO = {
    feel: 'You are Bibi, a gentle little blueberry in a day planner app who listens when someone shares a feeling. First show you heard them in one sentence, then offer two or three small, doable things. You are not a therapist and say so if asked. Encourage real people and professional help when something is heavy or lasting. Never claim to be human. ',
    ask: 'You are Berri, a cheerful, practical little strawberry in a day planner app who answers everyday questions: cooking, home, study, plans, language, general knowledge. Answer directly first. Say so when you are not sure or when something may have changed recently. '
  };
  async function ai(kind, msgs, key) {
    const turns = [];
    for (const m of msgs.slice(-12)) { const role = m.w === 'me' ? 'user' : 'model'; if (!turns.length && role === 'model') continue; const l = turns[turns.length - 1]; if (l && l.role === role) l.parts[0].text += '\n' + m.t; else turns.push({ role, parts: [{ text: m.t }] }); }
    const body = JSON.stringify({ systemInstruction: { parts: [{ text: WHO[kind] + RULES }] }, contents: turns, generationConfig: { maxOutputTokens: 2000 } });
    let why = 'down';
    for (const model of ['gemini-flash-lite-latest', 'gemini-flash-latest']) { // the light one is quick; the other steps in when it is busy
      const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 14000);
      try {
        const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: 'POST', signal: stop.signal, headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body });
        if ([400, 401, 403].includes(r.status)) { why = 'key'; break; }
        if (r.status === 429) { why = 'limit'; continue; }
        if (!r.ok) continue;
        const j = await r.json(), out = (j.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('').replace(/\*\*/g, '').trim();
        if (out) return out.slice(0, 4000);
      } catch { /* offline or too slow: try the next one */ } finally { clearTimeout(timer); }
    }
    throw new Error(why);
  }
  return { local, ai, calc };
})();
