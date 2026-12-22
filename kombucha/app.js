{
const $=i=>document.getElementById(i);
const greens=[
['Hausklassiker','Schwarzer Tee, sonst nichts. Herb und klar, fast wie trockener Cidre.','#c98a35','#f3dcab','#3b2508'],
['Ingwer & Zitrone','Erst warmer Ingwer, dann spritzige Zitrone.','#e8b52c','#ffe680','#3d2f00'],
['Apfel & Minze','Knackiger grüner Apfel mit frischer Gartenminze.','#a9c64a','#cfe89a','#1d3a10'],
['Himbeere & Hibiskus','Reife Beeren, blumig und kräftig pink.','#dd4a72','#ffc9d6','#4c0c22'],
['Pfirsich & Grüntee','Weich, rund und die mildeste der neun Sorten.','#f29a5c','#ffd3b0','#4a2008'],
['Holunderblüte','Leicht und duftig wie ein Tag im Juni.','#d9cf74','#bfe3cf','#0f3a2a'],
['Rhabarber & Vanille','Säuerlicher Rhabarber, cremig abgerundet. Wie Omas Kompott, nur mit Bläschen.','#e8748a','#ffd0d6','#4c0f1f'],
['Fichtenspitze & Honig','Harzig, hell und leicht süß. Ein Waldspaziergang im Glas.','#8fa650','#d3e0b0','#22330f'],
['Mango & Maracuja','Saftig, tropisch und herrlich unkompliziert.','#f5a623','#ffdc94','#442600']];
const reds=[
['Sauerkirsche','Dunkle Kirschen, trocken im Abgang.','#8e1027','#f7b3b3','#430510','5 % vol'],
['Blutorange','Bittersüß, am besten mit Eis im großen Glas.','#dc4a22','#ffb48c','#4a1202','4,5 % vol'],
['Ingwer & Chili','Erst scharf, dann schärfer. Langsam trinken.','#c9782a','#ffcf70','#472400','6 % vol'],
['Dunkle Traube','Am nächsten dran an einem Glas Rotwein.','#4d2060','#d9b5e0','#32093f','7 % vol'],
['Schwarzwald','Kirsche, Kakao und Vanille. Die Torte, die man trinken kann.','#5a1420','#e8b9b4','#3a0a10','5,5 % vol'],
['Rauchtee & Pflaume','Dunkel, rauchig, tief. Für alle, die sonst Whisky bestellen.','#4a2436','#d3b3bf','#2f1220','6,5 % vol']];
const all=[...greens,...reds],id=n=>all.findIndex(x=>x[0]===n),esc=t=>t.replace(/&/g,'&amp;'),low=matchMedia('(prefers-reduced-motion:reduce)');
const pic=(n,big)=>`img/flaschen/${id(n)}${big?'':'-s'}.webp`;
// Preise in Cent, dazu 15 Cent Pfand je Flasche
const cents=n=>id(n)<greens.length?220:290,eur=c=>(c/100).toFixed(2).replace('.',',')+' €',price=n=>`<span class="pr"><strong>${eur(cents(n))}</strong> + 0,15 € Pfand</span>`;
const card=([n,t,,b,k,s='Alkoholfrei'])=>`<article class="item" style="--b:${b};color:${k}"><span class="sh"></span><img src="${pic(n)}" width="256" height="800" loading="lazy" alt="Flasche Stillwild ${esc(n)}"><h3><button type="button" aria-haspopup="dialog" data-n="${esc(n)}">${esc(n)}</button></h3><p>${t}</p><b>${s}</b>${price(n)}</article>`;
$('greens').innerHTML=greens.map(card).join('');$('reds').innerHTML=reds.map(card).join('');

const step=([d,h,t,c])=>`<li><strong>${d}</strong><i style="--c:${c}"></i><h3>${h}</h3><p>${t}</p></li>`;
const s1=['Tag 1','Tee kochen','Loser Tee, Wasser und Zucker. Der Zucker ist Futter für die Kultur.','#8a5a2a'],s2=['Tag 2–10','Gären lassen','Die Kultur kommt hinein, ein Tuch obendrauf, und das Glas ruht an einem warmen Ort.','#c98a35'];
$('gs').innerHTML=[s1,s2,['Tag 11–14','Geschmack dazu','Früchte und Kräuter kommen in die verschlossene Flasche. Dort entsteht die Kohlensäure.','#e8b52c'],['Tag 15','Kühlen, einschenken','Kälte bremst die Gärung. Deshalb gehört er in den Kühlschrank.','#cfe89a']].map(step).join('');
$('rs').innerHTML=[s1,s2,['Tag 11–21','Nochmal gären','Mehr Zucker und frische Hefe kommen dazu. Unter Luftabschluss wird der Zucker zu Alkohol.','#dc4a22'],['Tag 22–28','Aroma und Ruhe','Zuletzt kommen die Früchte hinein, dann ruhen die Flaschen in der Kälte.','#ffb48c']].map(step).join('');

$('people').innerHTML=[['Florian Held','Der Sohn'],['Christoph Maul','Der gute Freund'],['Martin Held','Der Vater']].map(([n,t])=>`<div><h3>${n}</h3><p>${t}</p></div>`).join('');

// Erfundene Beispielbewertungen: vor dem Start durch echte ersetzen.
const revs=[
[5,'Endlich ein Kombucha, der nach Ingwer schmeckt und nicht nur danach riecht.','Lena','Ingwer & Zitrone'],
[5,'Schmeckt wie Kirschen klauen im Sommer. Die Flasche war schneller leer als geplant.','Jonas','Sauerkirsche'],
[4,'Schön herb und nicht zu süß. Ein bisschen mehr Kohlensäure dürfte es sein.','Miriam','Hausklassiker'],
[5,'Mit viel Eis auf dem Balkon, besser geht es kaum.','Tobias','Blutorange'],
[3,'Mir zu scharf, aber mein Mann hat sofort nach der zweiten Flasche gefragt.','Sabine','Ingwer & Chili'],
[5,'Meine Mutter mag eigentlich keinen Kombucha. Den hier schon.','Emre','Himbeere & Hibiskus'],
[4,'Ganz mild und fruchtig. Genau richtig für alle, die Kombucha zum ersten Mal probieren.','Carla','Pfirsich & Grüntee'],
[5,'Passt zur Käseplatte erstaunlich gut. Hätte ich nicht gedacht.','Philipp','Dunkle Traube'],
[4,'Schwarzwälder Kirschtorte zum Trinken. Klingt verrückt, funktioniert aber.','Nele','Schwarzwald']];
const st=n=>`<span class="stars" role="img" aria-label="${n} von 5 Sternen">${'★'.repeat(n)+'☆'.repeat(5-n)}</span>`;
const avg=(revs.reduce((a,v)=>a+v[0],0)/revs.length).toFixed(1).replace('.',',');
$('score').innerHTML=`<div><strong>${avg}</strong>von 5 Sternen<br>(Beispielwert)</div><div>${[5,4,3,2,1].map(n=>{const c=revs.filter(v=>v[0]===n).length;return `<div class="bar"><span>${n} ${n>1?'Sterne':'Stern'}</span><i style="--w:${c/revs.length*100}%"></i><span>${c}</span></div>`}).join('')}</div>`;
$('quotes').innerHTML=revs.map(([n,t,w,f])=>{const d=all[id(f)];return `<blockquote class="quote" style="background:${d[3]};color:${d[4]}">${st(n)}<p>${t}</p><footer><b>${w} (Beispiel)</b>${esc(f)}</footer></blockquote>`}).join('');

// Zutaten und erfundene Braugeschichten, je Sorte: [Zutaten, Absatz, Absatz]
const tales={
'Hausklassiker':['Wasser, Assam-Schwarztee, Rohrzucker, Kombucha-Kultur','Der allererste Ansatz stand auf der Fensterbank, zwischen Basilikum und Spülmittel. Wir wollten eigentlich nur wissen, ob es überhaupt klappt.','Nach neun Tagen war das Glas leer und wir hatten kein einziges Mal an Früchte gedacht. Seitdem bleibt dieser hier, wie er ist.'],
'Ingwer & Zitrone':['Wasser, Grüntee, Rohrzucker, Kombucha-Kultur, frischer Ingwer, Zitronensaft, Zitronenschale','In der ersten Version war so viel Ingwer, dass beim Probieren keiner mehr sprechen konnte. In der zweiten war zu wenig.','Bei Versuch sieben haben wir den Ingwer gerieben statt geschnitten und nur zwei Tage ziehen lassen. Jetzt wärmt er, ohne zu brennen.'],
'Apfel & Minze':['Wasser, Grüntee, Rohrzucker, Kombucha-Kultur, Saft aus grünen Äpfeln, Gartenminze','Ein Korb Falläpfel, zu sauer zum Essen und zu schade für den Kompost. Also ab in die Presse.','Die Minze kam aus Versehen dazu: Sie lag noch im Sieb. Nach dem ersten Schluck lag sie dort jedes Mal.'],
'Himbeere & Hibiskus':['Wasser, Schwarztee, Rohrzucker, Kombucha-Kultur, Himbeeren, Hibiskusblüten','Die Himbeeren allein machten den Kombucha blass und ein bisschen brav. Ihm fehlte die Farbe.','Eine Handvoll Hibiskusblüten im letzten Aufguss hat das geändert. Seitdem haben wir auch pinke Holzlöffel.'],
'Pfirsich & Grüntee':['Wasser, Sencha-Grüntee, Rohrzucker, Kombucha-Kultur, weiße Pfirsiche','Dieser hier braucht Geduld. Der Grüntee zieht kühl und lange, damit er nicht bitter wird.','Die Pfirsiche kommen erst ganz am Schluss dazu, überreif und von Hand zerdrückt. Klebrig, aber jede Minute wert.'],
'Holunderblüte':['Wasser, Weißtee, Rohrzucker, Kombucha-Kultur, Holunderblüten, Zitrone','Holunder blüht nur wenige Wochen. Wir sind früh losgezogen, mit Leiter, Korb und zu wenig Kaffee.','Die Blüten ziehen eine Nacht im fertigen Kombucha, mehr nicht. Am Morgen riecht die ganze Küche nach Juni.'],
'Rhabarber & Vanille':['Wasser, Schwarztee, Rohrzucker, Kombucha-Kultur, Rhabarbersaft, Vanilleschote','Das Vorbild war ein Kompott: heiß, sauer und mit viel zu viel Vanillesoße. Genau das wollten wir in die Flasche bekommen.','Der Rhabarber bringt die Säure, eine ausgekratzte Schote rundet sie ab. Die Soße haben wir weggelassen. Meistens.'],
'Fichtenspitze & Honig':['Wasser, Grüntee, Rohrzucker, Kombucha-Kultur, junge Fichtenspitzen, Waldhonig','Im Mai sind die Spitzen hellgrün und so weich, dass man sie vom Zweig essen kann. Sie schmecken nach Harz und Zitrone.','Wir legen sie zwei Tage in Honig ein, bevor sie in den Kombucha dürfen. Danach riecht das Glas wie ein Waldweg nach dem Regen.'],
'Mango & Maracuja':['Wasser, Schwarztee, Rohrzucker, Kombucha-Kultur, Mangopüree, Maracujasaft','Draußen war November, drinnen brauchten wir dringend Sommer. Mehr Plan steckte nicht dahinter.','Die Mango macht ihn weich, die Maracuja hält ihn wach. Die Flasche ist beim ersten Öffnen übergelaufen, deshalb füllen wir jetzt etwas weniger ein.'],
'Sauerkirsche':['Wasser, Schwarztee, Rohrzucker, Kombucha-Kultur, Weinhefe, Sauerkirschen','Drei Eimer Kirschen, ein Entsteiner und ein weißes Hemd, das heute ein Putzlappen ist.','Die Kirschen gären mit der Weinhefe gemeinsam weiter, elf Tage unter Luftabschluss. So bleibt am Ende die Frucht, aber kaum Süße.'],
'Blutorange':['Wasser, Grüntee, Rohrzucker, Kombucha-Kultur, Champagnerhefe, Blutorangensaft, Orangenschale','Gesucht war etwas für den ersten warmen Abend im Jahr, bitter genug für Eis und ein großes Glas.','Die Schale macht den Unterschied: hauchdünn, ohne Weiß, nur für ein paar Stunden. Einmal haben wir sie vergessen. Einmal.'],
'Ingwer & Chili':['Wasser, Schwarztee, Rohrzucker, Kombucha-Kultur, Bierhefe, Ingwer, rote Chili','Begonnen hat das als Wette: Wer trinkt das Glas aus, ohne zu blinzeln? Niemand hat gewonnen.','Heute kommt eine Chili auf fünf Liter, ohne Kerne. Zuerst der Ingwer, dann eine kurze Pause, dann merkt man die Chili.'],
'Dunkle Traube':['Wasser, Schwarztee, Rohrzucker, Kombucha-Kultur, Weinhefe, Saft roter Trauben, Traubenschalen','Wir wollten wissen, wie nah Kombucha an Wein herankommt. Ziemlich nah, wenn man die Schalen mitgären lässt.','Danach ruht er zwei Wochen länger als alle anderen. Am besten schmeckt er aus einem richtigen Weinglas.'],
'Schwarzwald':['Wasser, Schwarztee, Rohrzucker, Kombucha-Kultur, Weinhefe, Sauerkirschen, Kakaoschalen, Vanille','Die Idee kam bei Kaffee und Kuchen, als vom Kuchen nichts mehr übrig war.','Für den Kakao nehmen wir nur die gerösteten Schalen, denn Pulver macht alles trüb. Kirsche vorne, Schokolade hinten, Sahne bitte dazudenken.'],
'Rauchtee & Pflaume':['Wasser, geräucherter Lapsang-Souchong-Tee, Rohrzucker, Kombucha-Kultur, Weinhefe, Dörrpflaumen','Der Tee trocknet über Kiefernfeuer. Beim ersten Aufguss haben die Nachbarn gefragt, ob bei uns alles in Ordnung ist.','Die Pflaumen fangen den Rauch auf und machen ihn rund. Ein Kombucha für späte Abende und lange Gespräche.']};

// ---------- small helpers ----------
const lerp=(a,b,t)=>a+(b-a)*t,cl=t=>t<0?0:t>1?1:t,ss=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*x*(x*(x*6-15)+10)};
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
const lum=c=>c.reduce((a,v,i)=>a+(v<=.04?v/12.9:((v+.055)/1.055)**2.4)*[.2126,.7152,.0722][i],0);

// ---------- dive into a bottle ----------
// One number, k, runs from 0 (bottle on its card) to 1 (inside the drink). Every part of the
// picture is a function of k, so closing halfway simply turns the film around.
const dive=$('dive'),hero=$('hero'),veil=$('in');let sea=null;
const D={k:0,dir:0,last:0,img:null,name:'',parts:[]};
const FOCUS=.44; // height in the picture where the liquid is, just above the label
const paint=now=>{
 if(!dive.open)return;const dt=Math.min(.04,(now-D.last)/1000||.016);D.last=now;
 D.k=cl(D.k+D.dir*dt/(D.dir>0?1.75:1.15));const k=D.k,w=innerWidth,h=innerHeight;
 if(D.k===0&&D.dir<0){finish();return}
 const r=D.img.getBoundingClientRect(),H=Math.max(h*.9,520),W=H*.32;
 // the bottle: lift, hang for a moment, then rush in
 const lift=ss(0,.34,k),rush=ss(.24,.74,k),s0=r.height/H,s1=Math.max(.62,s0*1.25),s2=Math.max(w,h*.55)/W*1.9;
 const sc=Math.exp(lerp(lerp(Math.log(s0),Math.log(s1),lift),Math.log(s2),rush));
 const fx=lerp(r.left+r.width/2,w/2,ss(0,.42,k)),fy=lerp(r.top+r.height*FOCUS,h*.5,ss(0,.42,k))-Math.sin(Math.PI*lift)*h*.035;
 const tilt=Math.sin(Math.PI*cl(k/.42))*(r.left+r.width/2<w/2?-7:7);
 hero.style.transform=`translate(${fx-W/2}px,${fy-H*FOCUS}px) rotate(${tilt}deg) scale(${sc})`;hero.style.opacity=1-ss(.55,.72,k);
 // the liquid opens where you enter and swallows the screen
 if(sea&&sea.gl){const g=ss(.40,.90,k),R=Math.hypot(w,h)*.5,v=sea.v,body=W*sc*.36;
  const e=lerp(0,1,g),hw=lerp(Math.min(body,w*.1)*ss(.36,.5,k),R*1.12,e),hh=lerp(Math.min(H*sc*.1,h*.1)*ss(.36,.5,k),R*1.12,e);
  v.box=k>=.995?null:k<.36?[-9999,-9999,0,0]:[lerp(fx,w/2,g),lerp(fy,h/2,g),hw,hh];v.rad=Math.min(hw,hh)*.98;v.wob=Math.sin(Math.PI*cl((k-.34)/.62));
  v.shade=.45;dive.style.background=k>=.995?'none':`rgb(12 10 6/${.55*ss(0,.3,k)})`;v.zoom=lerp(3.4,1,ss(.36,1,k));v.rush=D.dir>0?Math.max(0,ss(.34,.5,k)-ss(.72,1,k)*.999):.35*(1-k);v.density=lerp(.95,.42,ss(.7,1,k));v.rays=ss(.6,1,k);sea.draw(now)}
 else{dive.style.background=`color-mix(in srgb,var(--dc) ${100*ss(.45,.8,k)}%,rgb(0 0 0/.4))`}
 D.parts.forEach((p,i)=>{const e=ss(.70+Math.min(i,14)*.012,.86+Math.min(i,14)*.010,k);p.style.opacity=e;p.style.transform=e<1?`translateY(${(1-e)*(34+i*3)}px)`:'none'});
 $('up').style.opacity=ss(.8,1,k);
 if(low.matches&&k===1&&D.dir>0)return;requestAnimationFrame(paint)};
const finish=()=>dive.close();
dive.addEventListener('close',()=>{D.dir=0;D.k=0;if(D.img)D.img.style.visibility='';hero.removeAttribute('src')});
const open=(name,img)=>{if(dive.open){D.dir=1;return}
 const d=all[id(name)],[z,...st]=tales[name],c0=rgb(d[2]),pale=lum(c0)>.33,c=c0.map(v=>pale?v+(1-v)*.22:v*.62);
 D.img=img;D.name=name;D.k=low.matches?1:0;D.dir=1;D.last=performance.now();
 dive.style.setProperty('--dc',`rgb(${c.map(v=>Math.round(v*255))})`);dive.style.setProperty('--dk',pale?d[4]:'#fff8ec');
 $('dn').textContent=name;$('dp').innerHTML=price(name);const mk=(t,x)=>{const l=document.createElement(t);l.textContent=x;return l};
 $('dz').replaceChildren(...z.split(', ').map(x=>mk('li',x)));$('ds').replaceChildren(...st.map(x=>mk('p',x)));
 $('put').textContent=pack.includes(null)?'In die 6er-Box legen':'Deine 6er-Box ist voll';$('put').disabled=!pack.includes(null);
 D.parts=[$('dn'),$('dp'),$('zh'),...$('dz').children,$('sh'),...$('ds').children,$('put')];D.parts.forEach(p=>p.style.opacity=0);
 // start with the picture that is already on screen, sharpen it as soon as the big one is decoded
 hero.src=img.currentSrc||img.src;const big=new Image;big.src=pic(name,1);big.decode().then(()=>{if(D.name===name&&dive.open)hero.src=big.src}).catch(()=>{});
 if(!sea)sea=new Sea($('sea'));sea.v.c=sea.v.c2=c;sea.last=0;
 dive.showModal();veil.scrollTop=0;if(!low.matches)img.style.visibility='hidden';requestAnimationFrame(paint)};
const shut=()=>{if(!dive.open)return;if(low.matches||!D.img.isConnected){finish();return}D.dir=-1};
document.addEventListener('click',e=>{const b=e.target.closest('button[data-n]');if(b)open(b.dataset.n,b.closest('[data-card],.item').querySelector('img'))});
document.addEventListener('pointerover',e=>{const i=e.target.closest('.item,[data-card]');const b=i&&i.querySelector('button[data-n]');if(b&&!b.warm){b.warm=1;new Image().src=pic(b.dataset.n,1)}},{passive:true});
$('up').addEventListener('click',shut);dive.addEventListener('cancel',e=>{e.preventDefault();shut()});
dive.addEventListener('pointermove',e=>sea&&sea.stir(e),{passive:true});
$('put').addEventListener('click',()=>{if(add(D.name,null)){$('put').textContent=pack.includes(null)?`Liegt drin. Noch ${pack.filter(x=>x===null).length} frei, noch eine?`:'Deine 6er-Box ist voll';$('put').disabled=!pack.includes(null)}});
// compile the liquid while nobody is waiting for it
(window.requestIdleCallback||(f=>setTimeout(f,900)))(()=>{if(!sea)sea=new Sea($('sea'))});

// ---------- story: the liquid changes as you scroll ----------
document.querySelectorAll('.duo button').forEach(b=>b.insertAdjacentHTML('afterend',price(b.dataset.n)));
const tale=$('story'),chaps=[...document.querySelectorAll('.chap')];let brew=null,seen=false;
const looks=[['#40200e','#40200e',0,.10],['#6a3412','#6a3412',0,.24],['#8a4d14','#8a4d14',0,.55],['#4c6429','#7d1521',1,.6],['#566f2c','#8f1a24',1,1]].map(([a,b,s,d])=>[rgb(a),rgb(b),s,d]);
const pour=now=>{if(!seen)return;const mid=innerHeight*.55;let at=0;chaps.forEach((c,i)=>{const b=c.getBoundingClientRect();if(b.top<mid)at=i+cl((mid-b.top)/b.height)});
 const x=cl((at-.75)/(chaps.length-1))*(chaps.length-1),i=Math.min(chaps.length-2,Math.floor(x)),f=ss(.15,.85,x-i),a=looks[i],b=looks[i+1],v=brew.v;
 const e=low.matches?1:.09;v.c=v.c.map((o,j)=>lerp(o,lerp(a[0][j],b[0][j],f),e));v.c2=v.c2.map((o,j)=>lerp(o,lerp(a[1][j],b[1][j],f),e));v.split=lerp(v.split,lerp(a[2],b[2],f),e);v.density=lerp(a[3],b[3],f);
 v.rush=lerp(v.rush,at>chaps.length-.9&&!low.matches?.45:0,.05);if(!dive.open)brew.draw(now);if(!low.matches)requestAnimationFrame(pour)};
new IntersectionObserver(([e])=>{const was=seen;seen=e.isIntersecting;if(seen&&!was){if(!brew){brew=new Sea($('brew'));brew.v.c=[...looks[0][0]];brew.v.c2=[...looks[0][1]]}brew.last=0;if(brew.gl)requestAnimationFrame(pour)}},{rootMargin:'120px'}).observe(tale);
if(low.matches)addEventListener('scroll',()=>seen&&brew&&brew.gl&&requestAnimationFrame(pour),{passive:true});
tale.addEventListener('pointermove',e=>brew&&brew.stir(e),{passive:true});

// ---------- six-pack ----------
const KEY='stillwild-box',crate=$('crate'),slots=$('slots');let pack=Array(6).fill(null),label='',only='alle';
try{const o=JSON.parse(localStorage.getItem(KEY));if(o&&Array.isArray(o.p)){pack=Array.from({length:6},(_,i)=>id(o.p[i])>=0?o.p[i]:null);label=String(o.n||'').slice(0,28)}}catch{}
const keep=()=>{try{localStorage.setItem(KEY,JSON.stringify({p:pack,n:label}))}catch{}};
const spot=i=>(23.5+(i-2.5)*7-3.776)/47*100;
const glass=(i,n)=>{const b=document.createElement('button');b.type='button';b.className='fl';b.style.left=spot(i)+'%';b.setAttribute('aria-label',`${n} wieder herausnehmen`);const m=new Image;m.alt='';m.src=pic(n,1);b.append(m);b.addEventListener('click',()=>take(i));return b};
const seat=Array(6).fill(null);
const names={still:['Ruhige Kugel','Sonntag im Garten','Balkon um elf','Sanfte Runde'],wild:['Lange Nacht','Volle Kelle','Kein Taxi heute','Wilde Hilde'],mix:['Halb zahm','Tag und Nacht','Brav, aber nicht heute','Erst still, dann wild']};
const count=()=>pack.filter(Boolean).length,wilds=()=>pack.filter(n=>n&&id(n)>=greens.length).length;
const kind=()=>{const w=wilds();return w===0?'still':w===count()?'wild':'mix'};
const tell=()=>{const n=count(),w=wilds();$('badge').textContent=n||'';$('badge').hidden=!n;
 $('left').textContent=n===6?'Deine Box ist voll':n===0?'Such dir sechs Flaschen aus':n===5?'Noch eine Flasche':`Noch ${6-n} Flaschen`;
 $('sum').textContent=n?`${n-w} still, ${w} wild`:'Misch, wie du magst: still, wild oder beides.';
 $('cost').innerHTML=n?`<strong>${eur(pack.reduce((c,x)=>c+(x?cents(x):0),0))}</strong> + ${eur(n*15)} Pfand`:'';
 $('bs').style.flexGrow=n-w;$('bw').style.flexGrow=w;$('be').style.flexGrow=6-n;
 $('empty').disabled=!n;crate.classList.toggle('full',n===6);$('tag').textContent=label||(n===6?'Wie heißt deine Mischung?':'');
 document.querySelectorAll('#pick .pk').forEach(p=>{const c=pack.filter(x=>x===p.dataset.f).length;p.querySelector('i').textContent=c?`${c}×`:'';p.querySelector('.plus').disabled=n===6});keep()};
const quake=(i,f=1)=>{if(low.matches)return;crate.animate([{transform:'none'},{transform:`translateY(${4*f}px)`},{transform:`translateY(${-1.5*f}px)`},{transform:'none'}],{duration:340,easing:'ease-out'});
 seat.forEach((s,j)=>{if(s&&j!==i){const a=(j<i?-1:1)*1.5*f/Math.abs(j-i);s.firstChild.animate([{transform:'none'},{transform:`rotate(${a}deg)`},{transform:`rotate(${-a*.5}deg)`},{transform:'none'}],{duration:520,easing:'ease-out'})}})};
const bezier=(a,b,c,t)=>(1-t)*(1-t)*a+2*(1-t)*t*b+t*t*c;
const fly=(b,i,from)=>{if(low.matches||!slots.offsetWidth)return;const m=b.firstChild,t=m.getBoundingClientRect();if(!t.height)return;
 const f=from?from.getBoundingClientRect():{left:t.left,top:t.top-t.height*1.1,width:t.width,height:t.height};
 const x0=f.left+f.width/2-t.left-t.width/2,y0=f.top+f.height/2-t.top-t.height/2,s0=f.height/t.height,up=-t.height*.62,K=[];
 // arc up over the crate, then gravity
 for(let q=0;q<=20;q++){const u=q/20,e=u*u*(3-2*u);K.push({offset:u*.58,transform:`translate(${bezier(x0,x0*.35,0,e)}px,${bezier(y0,Math.min(y0,up)*1.05+up*.2,up,e)}px) rotate(${Math.sin(Math.PI*e)*(x0<0?9:-9)}deg) scale(${lerp(s0,1,Math.min(1,e*1.25))})`})}
 for(let q=1;q<=10;q++){const u=q/10;K.push({offset:.58+u*.20,transform:`translateY(${up*(1-u*u)}px)`})}
 K.push({offset:.86,transform:`translateY(${t.height*-.022}px) rotate(.7deg)`},{offset:.93,transform:'none'},{offset:1,transform:'none'});
 const a=m.animate(K,{duration:1050,fill:'backwards'});b.style.zIndex=9;setTimeout(()=>{b.style.zIndex=''},1050*.6);setTimeout(()=>quake(i),1050*.77);return a.finished.catch(()=>{})};
const party=()=>{if(low.matches||count()<6)return;seat.forEach((s,j)=>s&&s.firstChild.animate([{transform:'none'},{transform:'translateY(-7%)',easing:'cubic-bezier(.5,0,.8,.4)'},{transform:'none'},{transform:'translateY(-1.4%)'},{transform:'none'}],{duration:760,delay:j*70,easing:'cubic-bezier(.2,.7,.3,1)'}));
 $('tag').animate([{opacity:0,transform:'translate(-50%,14px)'},{opacity:1,transform:'translate(-50%,0)'}],{duration:500,delay:420,fill:'backwards',easing:'cubic-bezier(.2,.8,.2,1)'})};
const add=(n,from,delay=0)=>{const i=pack.indexOf(null);if(i<0)return false;pack[i]=n;const b=seat[i]=glass(i,n);slots.append(b);const go=()=>{b.style.visibility='';const p=fly(b,i,from);if(p&&count()===6&&!pack.includes(null))p.then(()=>{if(i===5||delay>=0)party()})};
 if(delay>0&&!low.matches){b.style.visibility='hidden';setTimeout(go,delay)}else go();tell();$('live').textContent=`${n} liegt in der Box. ${$('left').textContent}.`;return true};
const take=i=>{const b=seat[i],n=pack[i];if(!b)return;pack[i]=null;seat[i]=null;tell();$('live').textContent=`${n} ist wieder draußen. ${$('left').textContent}.`;b.disabled=true;
 if(low.matches){b.remove();return}b.style.zIndex=9;quake(i,.5);b.firstChild.animate([{transform:'none',opacity:1},{transform:'translateY(-42%) rotate(3deg)',opacity:1,offset:.55},{transform:'translateY(-62%) rotate(6deg)',opacity:0}],{duration:520,easing:'cubic-bezier(.3,.1,.3,1)',fill:'forwards'}).finished.catch(()=>{}).then(()=>b.remove())};
$('pick').innerHTML=all.map(([n,t,,b,k,s='Alkoholfrei'],i)=>`<li class="pk" data-f="${esc(n)}" data-card data-s="${i<greens.length?'still':'wild'}" style="--b:${b};color:${k}"><span class="im"><img src="${pic(n)}" width="256" height="800" loading="lazy" alt=""></span><div><h3><button type="button" class="nm" aria-haspopup="dialog" data-n="${esc(n)}">${esc(n)}</button></h3><small>${s}</small>${price(n)}</div><i aria-hidden="true"></i><button type="button" class="plus" aria-label="${esc(n)} in die Box legen"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3v14M3 10h14" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg></button></li>`).join('');
$('pick').addEventListener('click',e=>{const p=e.target.closest('.plus');if(p){const l=p.closest('.pk');add(l.dataset.f,l.querySelector('img'))}});
$('only').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;only=b.dataset.o;[...$('only').children].forEach(x=>x.setAttribute('aria-pressed',x===b));document.querySelectorAll('#pick .pk').forEach(p=>p.hidden=only!=='alle'&&p.dataset.s!==only)});
$('luck').addEventListener('click',()=>{const pool=all.filter((_,i)=>only==='alle'||(i<greens.length)===(only==='still')).map(x=>x[0]);
 if(!pack.includes(null)){for(let i=0;i<6;i++)take(i)}const free=pack.filter(x=>x===null).length,w=free===6?380:0;
 let bag=pool.filter(n=>!pack.includes(n)).sort(()=>Math.random()-.5);for(let j=0;j<free;j++){if(!bag.length)bag=[...pool].sort(()=>Math.random()-.5);add(bag.pop(),null,j?w+j*170:w)}});
$('empty').addEventListener('click',()=>{for(let i=0;i<6;i++)take(i)});
$('mix').value=label;$('mix').addEventListener('input',e=>{label=e.target.value.slice(0,28);tell()});
$('idea').addEventListener('click',()=>{const o=names[kind()].filter(x=>x!==label);label=o[Math.floor(Math.random()*o.length)];$('mix').value=label;tell();if(!low.matches)$('tag').animate([{opacity:.2},{opacity:1}],{duration:300})});
pack.forEach((n,i)=>{if(n)slots.append(seat[i]=glass(i,n))});tell();

// the seam between still and wild: calm at the top, waves at the bottom, like the line in the logo
const stitch=()=>{const tall=innerWidth<=680;let d='';for(let i=0;i<=60;i++){const t=i/60,a=.042*t**1.5*Math.sin(t*t*Math.PI*6.5)*Math.min(1,t*4);d+=tall?`${i?'L':'M'}${t.toFixed(3)} ${(.045+a*.8).toFixed(4)}`:`${i?'L':'M'}${(.06+a).toFixed(4)} ${t.toFixed(3)}`}$('seamp').setAttribute('d',d+(tall?'V1H0Z':'H1V0Z'))};
stitch();addEventListener('resize',stitch);

// ---------- pages ----------
const root=document.documentElement,tabs=[...document.querySelectorAll('.tabs a')],homely=['start','story','bewertungen'];
const place=(jump)=>{const s=location.hash.slice(1);if(s==='kontakt'&&jump)return $(s).scrollIntoView({behavior:jump===2?'smooth':'instant'});
 const side=s==='green'||s==='red',view=side?'side':s==='box'?'box':!s||s==='top'||homely.includes(s)||s==='kontakt'||!$(s)?'home':'side';
 if(side)root.dataset.side=s;root.dataset.view=view;const on=view==='side'?root.dataset.side:view==='box'?'box':'start';
 tabs.forEach(a=>a.hash==='#'+on?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
 if(side||view==='box'||!s||s==='start'||s==='top'){if(jump)scrollTo({top:0,behavior:'instant'})}else $(s)?.scrollIntoView({behavior:jump===2?'smooth':'instant'})};
addEventListener('hashchange',()=>{const s=location.hash.slice(1),same=root.dataset.view==='home'&&['story','bewertungen','kontakt'].includes(s)||root.dataset.view==='side'&&['flavours','brewing','us','questions','kontakt'].includes(s);
 if(dive.open)finish();if(same)place(2);else if(document.startViewTransition&&!low.matches)document.startViewTransition(()=>place(1));else place(1)});
document.addEventListener('click',e=>{const a=e.target.closest('a[href^="#"]');if(a&&a.hash===location.hash){e.preventDefault();place(2)}});
place(0);
}
