/* The shell: reads both apps (crew.html, home.html) every second and draws what matters around the core. It keeps no data of its own. */
{
const $=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const mem=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v);}catch(_){return null;}};
const BZ='Europe/Berlin',f2=n=>String(n).padStart(2,'0');
const DF=new Intl.DateTimeFormat('en-GB',{timeZone:BZ,hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',weekday:'short'});
const bz=ms=>{const p=Object.fromEntries(DF.formatToParts(new Date(ms)).map(x=>[x.type,x.value]));return {h:+p.hour,m:+p.minute,wd:p.weekday,hm:p.hour+':'+p.minute,min:+p.hour*60+ +p.minute,day:`${p.year}-${p.month}-${p.day}`};};
const usd=n=>n==null||!isFinite(n)?'–':'$'+Number(n).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const money=n=>{n=Math.round(n*100)/100;return (n>0?'+':n<0?'−':'')+usd(Math.abs(n));},cl=n=>n>0?'up':n<0?'down':'';
let C=null,H=null,hot=null;

/* ---------- the two apps behind the shell ---------- */
window.JARVIS={facts:()=>{try{return C&&C.ready?win('crew').JVFACTS():'';}catch(_){return '';}}};
const win=k=>{const f=$('m-'+k).firstElementChild;return f&&f.contentWindow;};
for(const k of ['crew','home']){const f=document.createElement('iframe');f.src=k+'.html';f.title=k==='crew'?'Trading':'Assistant';$('m-'+k).append(f);}
const pull=k=>{try{const w=win(k);return w&&w.JVS?w.JVS():null;}catch(_){return null;}};
const act=()=>{try{return win('home').JVA||null;}catch(_){return null;}};
/* changing views: the old one flies past, rings open, the new one comes forward. Only position and opacity move, so the graphics card does all of it. */
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches,EASE='cubic-bezier(.22,1,.3,1)';
const LAY={deck:$('deck'),crew:$('m-crew'),home:$('m-home')},ORD=['deck','crew','home'],flying=new Map();
let view='deck',quiet=0;const hold=ms=>{quiet=Math.max(quiet,performance.now()+ms);};
const frm=(x,y,s,o)=>({transform:`translate3d(${x},${y},0) scale(${s})`,opacity:o});
function fly(k,to,a,o){const e=LAY[k],was=flying.get(k),c=was?{transform:getComputedStyle(e).transform,opacity:getComputedStyle(e).opacity}:a;if(was)was.cancel();
 e.classList.remove('off');if(k==='deck')e.style.transformOrigin=`50% ${innerHeight/2-e.getBoundingClientRect().top}px`;
 const n=e.animate([c||frm(0,0,1,1),to],{fill:'both',...o,delay:was?0:o.delay||0});flying.set(k,n);
 n.onfinish=()=>{if(flying.get(k)!==n)return;flying.delete(k);if(k!==view){e.classList.add('off');if(k==='deck')CORE.set({on:false});}n.cancel();};}
function gate(d){const [glow,r1,r2,r3,beam]=$('gate').children,D=720;
 const t=(e,a,b,o,x)=>e.animate([{transform:a,opacity:0},{opacity:o,offset:.35},{transform:b,opacity:0}],{duration:D,easing:'cubic-bezier(.3,.1,.25,1)',...x});
 const z=d?1:-1,s=(a,b)=>d?[a,b]:[b,a];for(const [e,p,q,r,o,w] of [[r1,.55,2.5,70,.95,0],[r2,.4,2.9,-110,.8,40],[r3,.25,3.3,150,.9,80]]){const [a,b]=s(p,q);t(e,`scale(${a}) rotate(0deg)`,`scale(${b}) rotate(${r*z}deg)`,o,{delay:w});}
 t(glow,`scale(${s(.3,1.7)[0]})`,`scale(${s(.3,1.7)[1]})`,.9);t(beam,'scaleX(.05)','scaleX(1)',.85,{duration:480});}
function pill(){const b=document.querySelector('nav [aria-current]'),p=$('pill');p.style.width=b.offsetWidth+'px';p.style.transform=`translate3d(${b.offsetLeft}px,0,0)`;}
const rested={};function rest(){for(const k of ['crew','home']){const v=k!==view;if(rested[k]===v)continue;try{const w=win(k),f=k==='crew'?w.JVREST:w.JVA.rest;if(f){f(v);rested[k]=v;}}catch(_){}}}
function go(v,id,open){const from=view; // open: the start screen's own animation brings the view
 const jump=()=>{try{if(v==='crew')win(v).JVGO(id||'');if(v==='home')win(v).JVA.go(id||'');}catch(_){}};
 if(v!=='deck')TALK.off();if(v===from){if(v==='deck')scrollTo({top:0,behavior:calm?'auto':'smooth'});else jump();return;}
 view=v;document.body.dataset.view=v;document.querySelectorAll('nav button').forEach(b=>b.dataset.v===v?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));pill();
 for(const k of ORD)LAY[k].inert=k!==v;rest();jump();if(!open)SND.swish(ORD.indexOf(v)>ORD.indexOf(from)?1:-1);
 if(calm){for(const k of ORD)LAY[k].classList.toggle('off',k!==v);CORE.set({on:v==='deck'});if(v==='deck')tickNow();return;}
 hold(900);const f=ORD.indexOf(v)>ORD.indexOf(from)?1:-1,mm=v!=='deck'&&from!=='deck';
 if(v==='deck')CORE.set({on:true});CORE.set({warp:1});CORE.pulse();setTimeout(()=>CORE.set({warp:0}),320);
 fly(from,mm?frm(-f*9+'%',0,.94,0):from==='deck'?frm(0,0,1.22,0):frm(0,0,.86,0),null,{duration:300,easing:'cubic-bezier(.5,0,.8,.4)'});
 fly(v,frm(0,0,1,1),open?frm(0,0,.8,0):mm?frm(f*12+'%',0,.94,0):v==='deck'?frm(0,0,1.2,0):frm(0,0,.86,0),{duration:open?760:560,delay:open?0:170,easing:EASE});
 for(const k of ORD)if(k!==v&&k!==from&&flying.has(k)){flying.get(k).finish();}
 if(!open)gate(v!=='deck');if(v==='deck')setTimeout(tickNow,920);}
document.querySelector('nav').onclick=e=>{const b=e.target.closest('button');if(b)b.dataset.v==='deck'?overview():go(b.dataset.v);};
addEventListener('keydown',e=>{if(e.key==='Escape'&&view!=='deck')overview();});

/* ---------- panels ---------- */
const FR='<svg class="fr" preserveAspectRatio="none" aria-hidden="true"><path/><path class="b"/></svg>';
const PANELS={pos:['R','Active trade','live'],today:['L','Today','cal'],todos:['L','To-dos','todos'],mail:['L','Needs you','mail'],news:['L','News','newsw'],bank:['R','Practice account','bank'],teams:['R','Crew League','league'],chart:['R','Market','']};
const el={};let pi=0;
for(const [k,[side,t,id]] of Object.entries(PANELS)){const d=document.createElement('section');d.className='p'+(k==='news'||k==='chart'?' grow':'');d.style.setProperty('--i',pi++);d.style.setProperty('--dx',side==='L'?'-46px':'46px');d.setAttribute('aria-label',t);
 d.innerHTML=`${FR}<h2><span>${t}</span><button type="button" data-go="${side==='L'?'home':'crew'}" data-id="${id}">Open</button></h2><div class="bd"></div>`;$(side).append(d);el[k]={d,b:d.querySelector(".bd"),t:d.querySelector('h2 span'),x:''};
 new ResizeObserver(()=>frame(d,d.closest('.side.r')?'R':'L')).observe(d);}
/* on the phone the active trade sits right under the core, not at the end of the page */
const slim=matchMedia('(max-width:999px)'),place=()=>{const d=el.pos.d;if(slim.matches)$('mid').insertBefore(d,$('talk'));else $('R').prepend(d);};place();slim.addEventListener('change',place);
function frame(d,side){const w=d.clientWidth,h=d.clientHeight,k=14,o=.5,s=d.querySelector('svg.fr');if(!w)return;s.setAttribute('viewBox',`0 0 ${w} ${h}`);const [a,b]=s.children;
 if(side==='L'){a.setAttribute('d',`M${o} ${o}H${w-k}L${w-o} ${k}V${h-o}H${k}L${o} ${h-k}Z`);b.setAttribute('d',`M${o+1} 34V${o+1}H52M${w-70} ${o+1}H${w-k}L${w-1} ${k}V${k+20}`);}
 else{a.setAttribute('d',`M${k} ${o}H${w-o}V${h-k}L${w-k} ${h-o}H${o}V${k}Z`);b.setAttribute('d',`M${w-1} 34V${o+1}H${w-52}M70 ${o+1}H${k}L1 ${k}V${k+20}`);}}
const put=(k,h,hide)=>{const p=el[k];p.d.hidden=!!hide;if(h!==p.x){p.x=h;p.b.innerHTML=h;}};
const none=t=>`<p class="none">${esc(t)}</p>`;
const lim=()=>innerWidth<1000?5:3;
let gone=new Set();
function drawL(){const n=lim();
 if(!H){for(const k of ['today','todos','mail','news'])put(k,none('Connecting…'));return;}
 const now=Date.now();
 if(!H.events)put('today',none(H.calErr||'Reading your calendar…'));
 else{const l=H.events.filter(e=>e.d===0),left=l.filter(e=>e.all||e.b>now),show=(left.length?left:[]).slice(0,n),m=H.events.filter(e=>e.d===1).slice(0,Math.max(1,n-show.length-1));
  put('today',(show.length?'':none(l.length?'Nothing more today.':'No appointments today.'))+`<div class="rows">${show.map(e=>ev(e,now)).join('')}${m.map(e=>`<button type="button" class="row" data-go="home" data-id="cal"><span class="t">Tmrw</span><span class="m">${esc(e.title)}</span><small>${esc(e.all?'all day':e.time.split(' ')[0])}</small></button>`).join('')}</div>`);}
 const td=H.todos.filter(t=>!gone.has(t.id));el.todos.t.textContent=td.length?`To-dos · ${td.length} open`:'To-dos';
 put('todos',!H.ready?none('Loading your to-dos…'):td.length?`<div class="rows">${td.slice(0,n).map(t=>`<div class="row"><button type="button" class="tick" data-tick="${esc(t.id)}" aria-label="Done: ${esc(t.text)}"></button><button type="button" class="m" data-go="home" data-id="todos">${esc(t.text)}</button><small class="${t.late||t.now?'w':''}">${t.late?'overdue':esc(t.when)}</small></div>`).join('')}</div>`:none('All clear.'));
 const ok=H.jobs.map(j=>`<button type="button" class="row" data-go="home" data-id="jobs"><span class="t w">OK?</span><span class="m">${esc(j.text)}</span><small class="w">your approval</small></button>`),
  hs=H.house.map(x=>`<button type="button" class="row" data-go="home" data-id="home"><span class="led"></span><span class="m">${esc(x.t)}</span><small>${esc(x.when)}</small></button>`),
  ml=(H.mails||[]).map(m=>`<button type="button" class="row" data-go="home" data-id="mail"><span class="led on"></span><span class="m">${esc(m.subject)}</span><small>${esc(m.from.slice(0,18))}</small></button>`),all=[...ok,...ml,...hs];
 el.mail.t.textContent=all.length?`Needs you · ${all.length}`:'Needs you';
 put('mail',all.length?`<div class="rows">${all.slice(0,n).join('')}</div>`:none(H.mailErr||(H.mailReady?'Nothing is waiting for you.':'Reading your mail…')));
 const nw=H.news;el.news.t.textContent=nw&&!nw.today?'News · latest saved':'News';
 put('news',nw?`<div class="rows">${[...nw.up.map(t=>[1,t]),...nw.items.map(t=>[0,t])].slice(0,8).map(([u,t])=>`<button type="button" class="row" data-go="home" data-id="newsw"><span class="led${u?' on':''}"></span><span class="m" style="white-space:normal;line-height:1.25">${esc(t)}</span></button>`).join('')}</div>`:none('The news arrives in the morning.'));}
const ev=(e,now)=>`<button type="button" class="row${!e.all&&e.a<=now&&e.b>now?' now':''}" data-go="home" data-id="cal"><span class="t">${esc(e.all?'All day':e.time.split(' ')[0])}</span><span class="m">${esc(e.title)}</span><small>${esc(e.all?'':e.a<=now?'now':'in '+dur(e.a-now))}</small></button>`;
const dur=ms=>{const m=Math.max(1,Math.round(ms/6e4));return m<60?m+' min':Math.floor(m/60)+' h'+(m%60&&m<600?' '+m%60:'');};
/* numbers glide to their new value */
const rolling=new WeakMap();function roll(e,v,f){const a=rolling.get(e);if(a===v)return;rolling.set(e,v);if(a==null||calm||v==null){e.textContent=f(v);return;}
 const t0=performance.now(),st=t=>{if(rolling.get(e)!==v)return;const k=Math.min(1,(t-t0)/800),q=1-Math.pow(1-k,3);e.textContent=f(a+(v-a)*q);if(k<1)requestAnimationFrame(st);};requestAnimationFrame(st);}
const m0=n=>{n=Math.round(n);return (n>0?'+$':n<0?'−$':'$')+Math.abs(n).toLocaleString('en-US');};
const asset=t=>/BTC/.test(t.size)?'Bitcoin':'Gold',clock=ms=>bz(ms).hm;
/* what the stop would cost and the target would bring, from the trade's own result per dollar of price; remembered, because at the entry price itself it cannot be told */
const per=new Map(),worth=t=>{const d=t.px-t.entry;if(t.px!=null&&Math.abs(d)>Math.abs(t.entry-t.stop)*.02&&t.pnl)per.set(t.id,Math.abs(t.pnl/d));const u=per.get(t.id);return u?{l:-u*Math.abs(t.entry-t.stop),w:t.target?u*Math.abs(t.target-t.entry):0}:null;};
const risk=(t,w)=>{const s=t.side==='short'?-1:1,m=(t.stop-t.entry)*s;return m>=0?w.l=-w.l:w.l;}; // a stop moved past the entry locks a win in
const lev=t=>{const w=worth(t),l=w&&risk(t,w);return `<div class="lv4"><span><small>Stop loss</small>${usd(t.stop)}${w?`<em class="${cl(l)}">${money(l)}</em>`:''}</span><span><small>Entry</small>${usd(t.entry)}</span><span><small>Take profit</small>${t.target?usd(t.target)+(w?`<em class="${cl(w.w)}">${money(w.w)}</em>`:''):'none'}</span></div>`;};
const G=t=>{const p=x=>Math.max(0,Math.min(1,(x-t.stop)/(t.target-t.stop)));return t.target&&t.px!=null?{e:p(t.entry),x:p(t.px)}:null;};
const gx=(g,at)=>{const x=at==null?g.x:at;return [`translateX(${Math.min(g.e,x)*100}%) scaleX(${Math.abs(x-g.e)})`,`translateX(${g.e*100}%)`,`translateX(${x*100}%)`];};
const feed=t=>t.feed&&t.feed.live?'Price live, updates every minute':t.feed&&t.feed.at?`Price from ${clock(t.feed.at)}`:'';
const graph=t=>'<div class="tgr"></div>';
const card=(t,start,g2)=>{const g=G(t),m=g&&gx(g,start?g.e:null);return `<div class="ph"><em class="${t.side==='short'?'sell':''}">${t.side==='short'?'SELL':'BUY'}</em><span>${asset(t)} ${esc(t.size)} · ${esc(t.team)}${t.at?' · since '+clock(t.at*1000):''}</span></div>
 <div class="fig"><strong class="pl ${cl(t.pnl)}">${money(t.pnl)}</strong><div class="nowp"><small>Price now</small><b>${t.px!=null?usd(t.px):'–'}</b></div></div>
 ${g2?graph(t):g?`<div class="gauge"><i class="${g.x<g.e?'n':''}" style="transform:${m[0]}"></i><u style="transform:${m[1]}"></u><b style="transform:${m[2]}"></b></div>`:''}
 ${lev(t)}<div class="src">${feed(t)}</div>`;};
function slide(e,t){const g=G(t),q=e.querySelector('.gauge');if(!g||!q)return;const m=gx(g),[i,u,b]=q.children;i.className=g.x<g.e?'n':'';i.style.transform=m[0];u.style.transform=m[1];b.style.transform=m[2];}
const nextTeam=()=>[...C.teams].filter(t=>isFinite(t.t)&&t.t>Date.now()).sort((a,b)=>a.t-b.t)[0];
function lastLine(){const l=C.last[0];return l?`${l.team} ${l.side==='short'?'sell':'buy'}, ${l.how}${l.at?' at '+clock(l.at*1000):''}`:'';}
let posKey='';
/* the open trade as a graph, drawn by the trading app: candles, entry, take profit, stop loss and the price now */
function plot(e,t){const b=e.querySelector('.tgr'),w=b&&b.clientWidth;if(!w)return;const h=slim.matches?190:innerHeight<900?140:170;let s='';try{s=win('crew').JVSVG(t.id,w,h);}catch(_){}if(s&&b.dataset.k!==s){b.dataset.k=s;b.innerHTML=s;}}
function drawPos(op,tot){document.body.toggleAttribute('data-open',!!op.length);el.pos.t.innerHTML=op.length>1?`${op.length} active trades <b class="${cl(tot)}">${money(tot)}</b>`:'Active trade';
 if(!op.length){posKey='';const l=C.last[0],n=nextTeam();return put('pos',C.mine?`<p class="none">No trade is open right now.</p>${l?`<div class="row"><span class="t">Last</span><span class="m">${esc(lastLine())}</span><small class="${cl(l.pnl)}">${money(l.pnl)}</small></div>`:''}${n?`<div class="row"><span class="t">Next</span><span class="m">${esc(n.name)} team</span><small>${esc(n.next)}</small></div>`:''}`:none('Loading your trades…'));}
 const l=op.slice(0,3),k=l.map(t=>[t.id,t.stop,t.target,t.entry,!!G(t),!!worth(t)].join()).join('|');
 if(k!==posKey){posKey=k;put('pos',l.map(t=>`<button type="button" class="pos" data-go="crew" data-id="live">${card(t,false,true)}</button>`).join(''));el.pos.b.querySelectorAll('.pos').forEach((e,i)=>{rolling.set(e.querySelector('.pl'),l[i].pnl);rolling.set(e.querySelector('.nowp b'),l[i].px);plot(e,l[i]);});return;}
 el.pos.b.querySelectorAll('.pos').forEach((e,i)=>{const t=l[i],p=e.querySelector('.pl');p.className='pl '+cl(t.pnl);roll(p,t.pnl,money);roll(e.querySelector('.nowp b'),t.px,usd);plot(e,t);const s=e.querySelector('.src'),f=feed(t);if(s.textContent!==f)s.textContent=f;});}
function drawR(){if(!C){for(const k of ['bank','teams','chart'])put(k,none('Connecting…'));return put('pos',none('Connecting…'));}
 const op=C.open,tot=op.reduce((a,t)=>a+t.pnl,0);
 put('bank',C.mine?`<div class="fig"><strong>${usd(C.bal)}</strong><span class="${cl(C.day)}">${money(C.day)} today</span></div><svg id="curve" aria-hidden="true"></svg><div class="ends"><span>${C.done} trades, ${C.done?Math.round(C.won/C.done*100):0}% won</span><span>Tokyo ${usd(C.tokyo)}</span></div>${(C.today||[]).length&&(slim.matches||innerHeight>=950)?`<div class="dayt" aria-label="Finished today">${C.today.slice(-4).map(t=>`<span><small>${t.at?clock(t.at*1000):''} ${esc(t.team)} ${t.side==='short'?'sell':'buy'}</small><b class="${cl(t.pnl)}">${money(t.pnl)}</b></span>`).join('')}</div>`:''}`:none('Loading your trades…'));
 if(C.mine)curve();
 drawPos(op,tot);{const far=op.reduce((a,t)=>{const g=G(t);return a+(g?g.x>=g.e?(g.x-g.e)/Math.max(.01,1-g.e):(g.x-g.e)/Math.max(.01,g.e):0);},0)/(op.length||1);CORE.set({mood:Math.max(-1,Math.min(1,far))});} // the lamps show how the trade stands
 const LT=C.league?[...C.league.table,{name:'Research',ag:'P H D',m:null}]:C.teams.map(t=>({name:t.name,ag:t.ag,m:null})),few=op.length&&!slim.matches&&innerHeight<900;el.teams.t.textContent=C.league?slim.matches?'Crew League':`Crew League · first to ${C.league.goal}`:'Trading teams';
 put('teams',`<div class="rows">${LT.slice(0,few?4:5).map((l,i)=>{const t=C.teams.find(t=>t.name===l.name),ask=C.ask.includes(l.name),say=!t?C.research.say:t.on?l.live!=null?`${m0(l.live)} live`:'in a trade':ask?'signal: your OK?':running(t)?'watching':'next '+t.next;
  return `<button type="button" class="row lgw" data-go="crew" data-id="league" title="${esc(t?t.say:C.research.say)}"><span class="t">${l.m==null?'':i+1}</span><span class="m">${esc(l.name)}${C.league&&C.league.leader===l.name?' <svg viewBox="0 0 20 16" class="crn" role="img" aria-label="leads"><path d="M2 15L1 4l5 4 4-7 4 7 5-4-1 11z"/></svg>':''} <small class="${t&&t.on?cl(l.live||t.pnl):ask?'w':''}">${esc(say)}</small></span><b class="${cl(l.m||0)}">${l.m==null?'':m0(l.m)}</b></button>`;}).join('')}</div>`);
 el.chart.t.innerHTML=`${esc(C.chart.name)} <b>${C.chart.bars.length?usd(C.chart.name==='Bitcoin'?C.btc:C.gold):''}</b>${C.chart.name==='Gold'&&!C.goldOpen?' · closed':''}`;
 if(C.chart.bars.length>4){if(!$('chart'))put('chart','<svg id="chart" role="img" aria-label="Price over the last hours"></svg>');candles();}else put('chart',none('No candles right now.'));
 el.chart.d.hidden=!!op.length;} // an open trade shows its own graph
/* phone: each panel is one line with its key fact, a tap opens it */
let unfold={};try{unfold=JSON.parse(localStorage.getItem('jarvis-panels')||'{}')||{};}catch(_){}
function sums(){const s={};if(H){const e=(H.events||[]).find(e=>e.d||e.all||e.b>Date.now());s.today=e?`${e.d?'Tomorrow':e.all?'All day':e.time.split(' ')[0]} · ${e.title}`:H.events?'Free':'';const d=H.todos.filter(t=>!gone.has(t.id)),u=d.filter(t=>t.late||t.now).length;s.todos=u?u+' due now':d.length?d.length+' open':H.ready?'All clear':'';const n=H.jobs.length+(H.mails||[]).length+H.house.length;s.mail=n?n+' waiting':H.mailReady?'Nothing':'';s.news=H.news?H.news.items.length+' stories':'';}
 if(C){s.bank=C.mine?usd(C.bal):'';const o=C.teams.filter(t=>t.on),n=nextTeam();s.teams=C.league&&C.league.leader?`${C.league.leader} leads, ${C.league.lead}`:n?`${n.name} next, ${n.next}`:'';}
 for(const k in el){const m=el[k].sm;if(m&&m.textContent!==(s[k]||''))m.textContent=s[k]||'';}}
for(const k in el)if(k!=='pos'){const {d}=el[k],h=d.querySelector('h2'),m=el[k].sm=document.createElement('small');m.className='sm';h.insertBefore(m,h.lastChild);d.classList.toggle('min',!unfold[k]);h.onclick=e=>{if(!slim.matches||e.target.closest('[data-go]'))return;const v=d.classList.toggle('min');unfold[k]=v?0:1;try{localStorage.setItem('jarvis-panels',JSON.stringify(unfold));}catch(_){}if($('curve'))$('curve').dataset.k='';if($('chart'))$('chart').dataset.k='';tickNow();};}
const SES={'XAU-A':['Tokyo','Asia/Tokyo',540,900],'XAU-L':['London','Europe/London',480,855],'XAU-N':['New York','America/New_York',570,955],'BTC-W':['Weekend','UTC',480,1260]};
const zoff=z=>{const d=new Date();d.setSeconds(0,0);const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:z,hourCycle:'h23',hour:'2-digit',minute:'2-digit'}).formatToParts(d).map(x=>[x.type,+x.value]));return ((bz(+d).min-(p.hour*60+p.minute))%1440+1440)%1440;};
function sessions(){const we=/Sat|Sun/.test(bz(Date.now()).wd);return Object.entries(SES).filter(([k])=>(k==='BTC-W')===we).map(([k,[n,z,a,b]])=>{const o=zoff(z);return {k,n,a:(a+o)%1440,b:(b+o)%1440};});}
const inS=(s,m)=>s.a<s.b?m>=s.a&&m<s.b:m>=s.a||m<s.b;
const running=t=>{const s=sessions().find(x=>x.k===t.s);return !!s&&inS(s,bz(Date.now()).min)&&(t.s==='BTC-W'||C.goldOpen);};
function curve(){const s=$('curve');if(!s)return;const w=s.clientWidth||260,h=34;let v=C.start;const y=[v,...C.curve.map(x=>v+=x),C.bal];if(y.length<3)return;const lo=Math.min(...y),hi=Math.max(...y),X=i=>(i/(y.length-1)*(w-4)+1).toFixed(1),Y=q=>(h-3-(q-lo)/((hi-lo)||1)*(h-8)).toFixed(1),d='M'+y.map((q,i)=>X(i)+' '+Y(q)).join('L');
 const k=d+w;if(s.dataset.k===k)return;s.dataset.k=k;s.setAttribute('viewBox',`0 0 ${w} ${h}`);s.innerHTML=`<defs><linearGradient id="cg" x2="0" y2="1"><stop stop-color="#5fd6ff" stop-opacity=".4"/><stop offset="1" stop-color="#5fd6ff" stop-opacity="0"/></linearGradient></defs><path d="${d}V${h}H1Z" fill="url(#cg)"/><path d="${d}" fill="none" stroke="#5fd6ff" stroke-width="1.5"/><circle cx="${X(y.length-1)}" cy="${Y(C.bal)}" r="2.6" fill="#fff"/>`;}
function candles(){const s=$('chart');if(!s)return;const w=s.clientWidth||280,h=s.clientHeight||110,R=58,n=Math.min(C.chart.bars.length,Math.floor((w-R)/5)),b=C.chart.bars.slice(-n),sym=C.chart.name==='Bitcoin'?'Weekend':'',tr=C.open.filter(t=>(t.team==='Weekend')===!!sym)[0];
 const lv=tr?[tr.entry,tr.stop,tr.target].filter(Boolean):[],lo=Math.min(...b.map(x=>x[3]),...lv),hi=Math.max(...b.map(x=>x[2]),...lv),Y=v=>(8+(hi-v)/((hi-lo)||1)*(h-24)).toFixed(1),st=(w-R)/n,k=JSON.stringify([w,h,b[b.length-1],b.length,lv]);if(s.dataset.k===k)return;s.dataset.k=k;
 const px=v=>v>=10000?Math.round(v).toLocaleString('en-US'):(+v).toFixed(1),tm=i=>bz(b[i][0]*1000).hm;
 s.setAttribute('viewBox',`0 0 ${w} ${h}`);s.innerHTML=b.map((x,i)=>{const up=x[4]>=x[1],c=up?'#8fe6ff':'#2f86ad',X=(i*st+st/2).toFixed(1),t=Y(Math.max(x[1],x[4]));return `<path d="M${X} ${Y(x[2])}V${Y(x[3])}" stroke="${c}"/><rect x="${(i*st+st*.18).toFixed(1)}" y="${t}" width="${(st*.64).toFixed(1)}" height="${Math.max(1,Y(Math.min(x[1],x[4]))-t).toFixed(1)}" fill="${c}"/>`;}).join('')
  +(tr?[['Stop',tr.stop,'#ff7a4a'],['In',tr.entry,'#c9f1ff'],['Target',tr.target,'#7dffe0']].filter(x=>x[1]):[['',b[n-1][4],'#c9f1ff']]).map(([l,v,c])=>`<path d="M0 ${Y(v)}H${w-R+4}" stroke="${c}" stroke-dasharray="3 4" opacity=".8"/><text x="${w-R+7}" y="${+Y(v)+4}" fill="${c}" font-size="12">${px(v)}</text>`).join('')
  +[0,n>>1].map(i=>`<text x="${(i*st).toFixed(1)}" y="${h-2}" fill="#84b4c9" font-size="12">${tm(i)}</text>`).join('');}

/* ---------- the dial: 24 hours, midnight at the top ---------- */
const pt=(m,r)=>{const a=m/1440*Math.PI*2-Math.PI/2;return (Math.cos(a)*r).toFixed(1)+' '+(Math.sin(a)*r).toFixed(1);};
const arc=(a,b,r)=>{if(b<=a)b+=1440;return `M${pt(a,r)}A${r} ${r} 0 ${b-a>720?1:0} 1 ${pt(b,r)}`;};
let dialKey='';
function dial(){const n=bz(Date.now()),ss=sessions(),evs=H&&H.events?H.events.filter(e=>e.d===0&&!e.all):[],key=n.hm+JSON.stringify([ss,evs.map(e=>[e.a,e.b]),C&&C.open.length]);
 $('hm').textContent=n.hm;$('date').textContent=new Date().toLocaleDateString('en-GB',{timeZone:BZ,weekday:'long',day:'numeric',month:'long'});
 const nx=evs.find(e=>e.a>Date.now()),tr=C&&C.open.length?C.open.reduce((a,t)=>a+t.pnl,0):null;
 $('next').textContent=nx&&nx.a-Date.now()<72e5?`${nx.title} in ${dur(nx.a-Date.now())}`:tr!=null?`${C.open.length} open trade${C.open.length>1?'s':''} ${money(tr)}`:nx?`${bz(nx.a).hm} ${nx.title}`:'';
 if(key===dialKey)return;dialKey=key;let s='';
 for(let i=0;i<96;i++){const m=i*15,big=i%4===0;s+=`<path d="M${pt(m,494)}L${pt(m,big?482:488)}" stroke="#5fd6ff" stroke-opacity="${big?.75:.3}" stroke-width="${big?2:1}"/>`;}
 for(let i=0;i<24;i+=3)s+=`<text transform="translate(${pt(i*60,517)})">${f2(i)}</text>`;
 for(const x of ss){const on=inS(x,n.min)&&(x.k==='BTC-W'||!C||C.goldOpen),mid=(x.a+((x.b-x.a+1440)%1440)/2)%1440,id='ds'+x.k,lo=mid>360&&mid<1080;
  s+=`<path d="${arc(x.a,x.b,468)}" fill="none" stroke="${on?'#e6fbff':'#5fd6ff'}" stroke-opacity="${on?.95:.42}" stroke-width="${on?9:7}"${on?' style="filter:drop-shadow(0 0 9px #5fd6ff)"':''}/>`;
  const r=lo?452:438,len=(x.b-x.a+1440)%1440;if(len>200){const a=(mid-110+1440)%1440,b=(mid+110)%1440;s+=`<path id="${id}" fill="none" d="${lo?`M${pt(b,r)}A${r} ${r} 0 0 0 ${pt(a,r)}`:arc(a,b,r)}"/><text style="font-size:22px;fill:${on?'#fff':'#84b4c9'};dominant-baseline:auto"><textPath href="#${id}" startOffset="50%">${x.n}</textPath></text>`;}}
 for(const e of evs){const a=bz(e.a).min,b=Math.max(a+8,bz(e.b).min);s+=`<path d="${arc(a,b,480)}" fill="none" stroke="#ffb54a" stroke-width="5"/>`;}
 s+=`<path d="M${pt(n.min,498)}L${pt(n.min,446)}" stroke="#fff" stroke-width="3" style="filter:drop-shadow(0 0 7px #5fd6ff)"/><path d="${arc(0,n.min||1,499)}" fill="none" stroke="#5fd6ff" stroke-opacity=".8" stroke-width="2"/>`;
 $('dial').innerHTML=s;}

/* ---------- conversation ---------- */
let hello='',logKey='',tts=null,speaking=false;
function talkDraw(){const m=H?H.chat:[],now=H&&H.now,show=m.slice(-12),k=JSON.stringify([show,now,hello]);if(k===logKey)return;logKey=k;const L=$('log'),end=L.scrollHeight-L.scrollTop-L.clientHeight<70;
 L.innerHTML=show.map(x=>`<p class="${x.me?'me':x.e?'err':''}">${esc(x.t)}${x.s.length?'<br>'+x.s.slice(0,4).map(s=>`<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc((s.title||s.url).slice(0,50))}</a>`).join(''):''}${x.g?'<br><button type="button" data-go="home" data-id="livew">Show the drawing</button>':''}${x.e?'<br><button type="button" id="again">Try again</button>':''}</p>`).join('')
  +(hello&&helloAt===m.length&&!now?`<p>${esc(hello)} <button type="button" id="replay">Play the briefing</button></p>`:'')+(now?`<p class="${now.t?'':'wait'}">${esc(now.t||now.note||'One moment')}</p>`:'');
 if(end||now)L.scrollTop=1e6;$('go').textContent=now||speaking||(H&&H.reading)?'Stop':'Send';}
let helloAt=0,fast=0;
$('ask').onsubmit=e=>{e.preventDefault();const A=act(),t=$('q').value.trim();
 if(!t){if(H&&(H.now||H.reading)||speaking){hush();A&&A.stop();}return;}
 if(!A)return note('The assistant is still loading. Try again in a moment.');
 hush();$('q').value='';SND.tick();TALK.off();TALK.typed(t);};
function quick(){clearInterval(fast);let idle=0;fast=setInterval(()=>{H=pull('home')||H;talkDraw();energy();if(!H||!H.now&&!H.reading){if(++idle>12)clearInterval(fast);}else idle=0;},110);}
const energy=()=>GEORGE.on()||TALK.on()||CORE.set({energy:speaking||H&&H.reading?1:H&&H.now?.6:0});
const hush=all=>{const was=all||speaking||H&&H.reading;TALK.quiet();speaking=false;GEORGE.stop();try{was&&tts&&Promise.resolve(tts.stop()).catch(()=>{});}catch(_){}try{speechSynthesis.cancel();}catch(_){}energy();};
document.addEventListener('click',async e=>{const g=e.target.closest('[data-go]');if(g)return go(g.dataset.go,g.dataset.id);
 if(e.target.id==='replay')return brief();
 if(e.target.id==='again'){hush();return TALK.again();}
 const t=e.target.closest('[data-tick]');if(t){const id=t.dataset.tick,A=act();gone.add(id);drawL();SND.ok();try{await A.tick(id);note('Done.','Undo',async()=>{gone.delete(id);await A.undo(id);tickNow();});}catch(_){gone.delete(id);drawL();SND.no();note('That did not save. Try again.');}}});
let nt=0;function note(t,b,f){const n=$('note');n.textContent=t;if(b){const x=document.createElement('button');x.type='button';x.textContent=b;x.onclick=()=>{n.hidden=true;f();};n.append(x);}n.hidden=false;clearTimeout(nt);nt=setTimeout(()=>{n.hidden=true;},6000);}

/* ---------- sound: made here, no files ---------- */
let voice=mem('jarvis-voice')!=='0';
const SND=(()=>{let A=null,out=null,wet=null;const on=()=>{if(!voice)return null;try{if(!A){A=new (window.AudioContext||window.webkitAudioContext)();out=A.createGain();out.gain.value=.9;const c=A.createDynamicsCompressor();out.connect(c);c.connect(A.destination);
   const ir=A.createBuffer(2,A.sampleRate*1.9,A.sampleRate);for(let k=0;k<2;k++){const x=ir.getChannelData(k);for(let i=0;i<x.length;i++)x[i]=(Math.random()*2-1)*Math.pow(1-i/x.length,3.2)*(i<900?i/900:1);} // the hall around the reactor
   const v=A.createConvolver(),w=A.createGain();v.buffer=ir;w.gain.value=.55;wet=A.createGain();wet.connect(v);v.connect(w);w.connect(c);}if(A.state==='suspended')A.resume().catch(()=>{});return A.state==='running'?A:null;}catch(_){return null;}};
 const tone=(f,t,d,v,type,f2,cut)=>{const o=A.createOscillator(),g=A.createGain(),q=A.createBiquadFilter(),n=A.currentTime+t;o.type=type||'sine';o.frequency.setValueAtTime(f,n);if(f2)o.frequency.exponentialRampToValueAtTime(f2,n+d);q.type='lowpass';q.frequency.value=cut||6000;g.gain.setValueAtTime(0,n);g.gain.linearRampToValueAtTime(v,n+Math.min(.04,d/4));g.gain.exponentialRampToValueAtTime(.0004,n+d);o.connect(q);q.connect(g);g.connect(out);g.connect(wet);o.start(n);o.stop(n+d+.05);};
 const air=(t,d,v,a,b,l,r)=>{const n=A.currentTime+t,bf=A.createBuffer(1,A.sampleRate*d,A.sampleRate),x=bf.getChannelData(0);for(let i=0;i<x.length;i++)x[i]=Math.random()*2-1;const s=A.createBufferSource(),q=A.createBiquadFilter(),g=A.createGain();s.buffer=bf;q.type='bandpass';q.Q.value=1.4;q.frequency.setValueAtTime(a,n);q.frequency.exponentialRampToValueAtTime(b,n+d);g.gain.setValueAtTime(.0005,n);g.gain.exponentialRampToValueAtTime(v,n+d*.7);g.gain.exponentialRampToValueAtTime(.0005,n+d);s.connect(q);q.connect(g);let e=g;if(l!==undefined&&A.createStereoPanner){e=A.createStereoPanner();e.pan.setValueAtTime(l,n);e.pan.linearRampToValueAtTime(r,n+d);g.connect(e);}e.connect(out);e.connect(wet);s.start(n);};
 const lock=(t,p,v)=>{tone(92*p,t,.22,v,'sine',38*p);air(t,.05,v*.5,2400,900);for(const [m,q] of [[1,.10],[2.76,.05],[5.4,.03],[8.93,.014]])tone(412*p*m,t+.004,.34,v*q*2.4,'sine',0,9000);}; // two heavy metal parts meet
 return {ctx:()=>on(),ready:()=>!!on(),state:()=>A?A.state:'none',
  power(){if(!on())return false;tone(42,0,3.4,.5,'sawtooth',98,260);tone(84,.1,3.2,.2,'sine',196);air(0,2.6,.22,180,3400);for(let i=0;i<9;i++)tone(1250+i*150,.35+i*.19,.07,.035,'square',0,5200);for(const [t,p,v] of [[1.46,.8,.34],[1.76,1.05,.24],[1.87,1.3,.20],[2.02,.62,.42]])lock(t,p,v);[392,587.3,784,1174.7].forEach((f,i)=>tone(f,2.75+i*.05,1.9,.10));return true;},
  swish(d){if(on()){const z=d||1;air(0,.46,.13,260,3000,-.8*z,.8*z);air(.10,.36,.05,3200,700,-.4*z,.6*z);tone(z>0?150:230,0,.42,.13,'sine',z>0?330:120);tone(1568,.30,.22,.025);tone(2349,.34,.30,.014);lock(.36,1.5,.07);}},
  tap(){if(on()){tone(1760,0,.045,.035,'triangle',1240);tone(3520,.004,.06,.010);}},no(){if(on()){tone(311,0,.16,.07,'triangle',294);tone(233,.11,.26,.07,'triangle',220);}},
  /* the openings: a market waking up (ticks climbing, ever faster), and notes falling into place */
  market(){if(!on())return;tone(55,0,2.1,.34,'sawtooth',165,420);air(.25,1.6,.20,240,5200,-.5,.5);for(let i=0,t=.1;i<17;i++){t+=.13*Math.pow(.93,i);tone([523.3,587.3,698.5,784,880][i%5]*(1+Math.floor(i/5)*.5),t,.09,.045,'triangle',0,5200);}lock(1.62,.8,.3);[523.3,784,1046.5,1568].forEach((f,i)=>tone(f,1.66+i*.035,1.4,.07));},
  order(){if(!on())return;tone(174.6,0,1.9,.13,'sine',349.2);air(.05,.8,.07,600,2600,.5,-.5);[1046.5,784,1318.5,880,1174.7,1568,987.8,1318.5,1760].forEach((f,i)=>{tone(f,.78+i*.075,.42,.05);tone(f*2,.78+i*.075,.16,.012);});[349.2,523.3,659.3,880].forEach((f,i)=>tone(f,1.62+i*.05,1.7,.075));},
  trade(){if(on())[523.3,784,1046.5].forEach((f,i)=>tone(f,i*.09,.5,.07,'triangle'));},win(){if(on()){[659.3,830.6,987.8,1318.5].forEach((f,i)=>tone(f,i*.08,.9,.07));air(0,.5,.03,1500,6000);}},loss(){if(on())[440,349.2,261.6].forEach((f,i)=>tone(f,i*.13,.7,.07,'triangle'));},part(){if(on()){air(0,.3,.05,900,3200);tone(1174.7,.05,.25,.035);}},ping(){if(on())tone(1568,0,.12,.05);},tick(){if(on())tone(2100,0,.05,.03,'square',1500);},ok(){if(on()){tone(880,0,.16,.08);tone(1318.5,.07,.3,.07);}}};})();
$('voice').onclick=()=>{voice=!voice;mem('jarvis-voice',voice?'1':'0');paintVoice();const A=act();A&&A.loud(voice);if(!voice)hush();else SND.ok();};
function paintVoice(){$('voice').textContent=voice?'Voice on':'Voice off';$('voice').setAttribute('aria-pressed',voice);}paintVoice();

/* ---------- George: his own recordings (desk/george.py). Standard sentences are packs in george/, the user's own lines are in the private database. ---------- */
const line=t=>[...String(t||'').replace(/https?:\/\/\S+/g,' ').replace(/\s+/g,' ').trim()].slice(0,160).join('').replace(/[.\s]+$/,'');
const GEORGE=(()=>{let ix=null,db=null,run=null,asked='';const packs={},bufs=new Map(),docs=new Map();
 const index=fetch('george/index.json').then(r=>r.ok?r.json():null).then(j=>{ix=j;}).catch(()=>{});
 const dbin=window.claude&&claude.use?claude.use('db').then(d=>{db=d;}).catch(()=>{}):Promise.resolve();
 const pack=n=>packs[n]||(packs[n]=fetch(`george/${n}.mp3`).then(r=>{if(!r.ok)throw 0;return r.arrayBuffer();}).catch(()=>{delete packs[n];return null;}));
 const own=t=>{if(!docs.has(t))docs.set(t,(async()=>{if(!db)return null;const h=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)))].map(b=>b.toString(16).padStart(2,'0')).join('').slice(0,20),q=await db.doc('voice/'+h).get(),d=q.exists&&q.data();
   if(!d||typeof d.a!=='string')return null;const b=atob(d.a),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u.buffer;})().catch(()=>null).then(v=>{if(!v)docs.delete(t);return v;}));return docs.get(t);};
 const bytes=async k=>{if(typeof k!=='string')return own(k.t);const e=ix&&ix[k];if(!e)return null;const b=await pack(e[0]);return b&&b.slice(e[1],e[1]+e[2]);};
 const id=k=>typeof k==='string'?k:'='+k.t;
 async function buf(A,k){const i=id(k);if(bufs.has(i))return bufs.get(i);const b=await bytes(k);if(!b)return null;const v=await new Promise((r,j)=>{const p=A.decodeAudioData(b.slice(0),r,j);p&&p.catch&&p.catch(j);}).catch(()=>null);if(v)bufs.set(i,v);return v;}
 const HANG=/^(w\d|acc|first|next|today|tmw|news)$/;
 return {on:()=>!!run,
  async load(L){await Promise.all([index,dbin]);if(!ix)return;await Promise.all(L.flatMap(p=>p.g||[]).map(bytes));}, // fetched while the core starts
  async want(l){l=[...new Set(l.map(line).filter(Boolean))].slice(0,40);await dbin;if(!db)return;const miss=[];for(const t of l)if(!await own(t))miss.push(t);const k=JSON.stringify(miss);if(!miss.length||k===asked)return;asked=k;
   const d=db.doc('voicewant/now'),o=await d.get().catch(()=>null);if(o&&o.exists&&JSON.stringify(o.data().lines)===k)return;d.set({lines:miss,at:Date.now()}).catch(()=>{});}, // the next desk run records these
  async read(L,k,part){await Promise.all([index,dbin]);const A=SND.ctx();if(!ix)return null;if(!A)return 'tap';const me=run={src:[],parts:[]};
   const all=await Promise.all(L.slice(k).map(p=>Promise.all((p.g||[]).map(q=>buf(A,q)))));const nw=await buf(A,'new');if(run!==me)return 'none';if(!all.some(a=>a.some(Boolean))){run=null;return null;}
   try{navigator.audioSession.type='playback';}catch(_){}
   const g=A.createGain(),an=A.createAnalyser(),x=new Float32Array(512);an.fftSize=512;g.connect(an);an.connect(A.destination);me.g=g;let t=A.currentTime+.12;
   all.forEach((a,i)=>{me.parts.push([t,k+i]);const G=L[k+i].g||[];let missed=false,said=false;const put=(b,gap)=>{const s=A.createBufferSource();s.buffer=b;s.connect(g);s.start(t);me.src.push(s);t+=b.duration+gap;};
    a.forEach((b,q)=>{if(!b){if(typeof G[q]!=='string')missed=true;return;}if(typeof G[q]!=='string')said=true;put(b,typeof G[q]==='string'?HANG.test(G[q])?.05:.26:.14);});
    if(missed&&!said&&nw)put(nw,.26);t+=.55;});
   return new Promise(r=>{let sm=0;me.end=v=>{clearInterval(me.t);if(run===me)run=null;try{g.gain.setTargetAtTime(0,A.currentTime,.03);me.src.forEach(s=>{try{s.stop(A.currentTime+.15);}catch(_){}});}catch(_){}try{navigator.audioSession.type='auto';}catch(_){}energy();r(v);};
    me.t=setInterval(()=>{while(me.parts.length&&A.currentTime>=me.parts[0][0]-.05)part(me.parts.shift()[1]);an.getFloatTimeDomainData(x);let e=0;for(const v of x)e+=v*v;sm+=(Math.min(1.15,Math.sqrt(e/512)*8)-sm)*.45;CORE.set({energy:sm});if(A.currentTime>=t-.3)me.end('read');},40);});},
  stop(){const m=run;if(!m)return;run=null;m.end&&m.end('none');}};})();

/* ---------- talking: a tap on the core listens, answers aloud and listens again. Home's chat engine (home.html) writes the answers and has the tools. ---------- */
const SR=window.SpeechRecognition||window.webkitSpeechRecognition,IOS=/iPhone|iPad|iPod/.test(navigator.userAgent)||(/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1);
let dict=null,sound={drawn:false,on:false},noTts=false;
const isDe=s=>/[äöüß]/i.test(s)||(s.match(/\b(der|die|das|und|ist|nicht|ein|eine|mit|für|auf|von|zu|den|im|du|dein|deine|ich)\b/gi)||[]).length>=2;
const session=t=>{try{navigator.audioSession.type=t;}catch(_){}};
const TALK=(()=>{let open=false,st='',rec=null,sp=null,me=null,miss=0,keys=false,srNo=false,bump=0,lock=null,beat=0,wait2=0,was=null;
 let lang=mem('home-lang')||(/^de/i.test(navigator.language||'')?'de-DE':'en-US');
 const SAY={listen:'I am listening',think:'One moment',speak:'Interrupt',rest:'Tap to go on',keys:'Tap to speak'};
 function set(s,m){st=s;speaking=s==='speak';if(open)document.body.dataset.talk=s;else delete document.body.dataset.talk;$('orbt').textContent=open?SAY[s]:'Tap to talk';$('orb').setAttribute('aria-label',!open?'Talk to Jarvis':s==='listen'?'Send now':s==='speak'||s==='think'?'Interrupt and speak':'Speak');if(open)$('lst').textContent=m||'';}
 const pulse=()=>{clearInterval(beat);beat=setInterval(()=>{if(!open&&!sp){clearInterval(beat);beat=0;return energy();}bump*=.86;const t=performance.now()/1000;CORE.set({energy:st==='listen'?.18+bump:st==='think'?.5+.12*Math.sin(t*5):st==='speak'?.55+.4*Math.abs(Math.sin(t*7.3)*Math.sin(t*3.1)):.08});
   if(open&&st==='think'&&H&&H.now&&H.now.note)$('lst').textContent=H.now.note;},60);};
 /* the voice: every finished sentence is spoken while the rest is still being written */
 const best=l=>{const v=speechSynthesis.getVoices().filter(v=>v.lang.replace('_','-').slice(0,2)===l.slice(0,2)),n=r=>v.find(x=>r.test(x.name));return l[0]==='d'?n(/premium|enhanced|siri|google/i)||n(/markus|martin|viktor|yannick/i)||v[0]:v.find(x=>/en.GB/i.test(x.lang)&&/ryan|george|daniel|arthur|thomas/i.test(x.name))||v.find(x=>/en.GB/i.test(x.lang))||v[0];};
 function speaker(done,stopped){const s={pos:0,n:0,left:0,end:false,dead:false,used:false,own:!!tts&&!noTts&&(!sound.drawn||sound.on),q:Promise.resolve()};session('playback');
  const fin=()=>{if(s.dead||s.left)return;if(s.end){s.dead=true;done();}else if(st==='speak')set('think');};
  const device=t=>new Promise(ok=>{const y=window.speechSynthesis;if(s.dead||!voice||noTts||!y)return setTimeout(ok,s.dead?0:Math.min(t.length*45,6000));const u=s.u=new SpeechSynthesisUtterance(t),l=isDe(t)||lang==='de-DE'&&t.length<25?'de-DE':'en-GB';u.lang=l;try{const v=best(l);if(v)u.voice=v;}catch(_){}let on=false;u.onstart=()=>{on=true;};u.onend=u.onerror=()=>ok();y.speak(u);y.resume&&y.resume();setTimeout(()=>on||s.dead||(y.cancel(),ok()),4000);setTimeout(ok,t.length*110+5000);});
  const say=async t=>{s.left++;if(st!=='speak')set('speak');
   try{if(s.own&&voice){const p=s.used?tts.add([{text:t}]):tts.speak([{text:t}]);s.used=true;try{await p;}catch(e){const c=e&&e.code,r=e&&e.reason;if(s.dead)return;if(c==='not_granted')noTts=true;if(c==='stopped'&&/viewer_stopped|hidden/.test(r||'')){s.kill();return stopped();}s.own=false;await(s.q=s.q.then(()=>device(t)));}}else await(s.q=s.q.then(()=>device(t)));}
   finally{s.left--;fin();}};
  s.feed=(text,all)=>{if(s.dead)return;const rest=text.slice(s.pos);let cut=0;if(all)cut=rest.length;else{const re=/(?:[^\d\s.]{2}[.!?…]["”“)]?\s)|\n/g;let m;while((m=re.exec(rest)))if(m.index+m[0].length>=(s.n?60:10))cut=m.index+m[0].length;}
   if(cut){s.pos+=cut;const l=rest.slice(0,cut).replace(/https?:\/\/\S+/g,'').replace(/[•▪◦*#_`]+/g,' ').replace(/\s+/g,' ').trim();for(const p of s.own?l.match(/[\s\S]{1,1800}(?:\s|$)|\S{1800}/g)||[]:l.match(/[^.!?]{1,200}(?:[.!?]+\s*|\s|$)|\S{200}/g)||(l?[l]:[]))if(p.trim()){s.n++;say(p.trim());}}
   if(all){s.end=true;fin();}};
  s.kill=()=>{if(s.dead)return;s.dead=true;try{if(tts&&s.used)Promise.resolve(tts.stop()).catch(()=>{});}catch(_){}try{speechSynthesis.cancel();}catch(_){}};return s;}
 /* the ear */
 const deaf=()=>{const r=rec;rec=null;if(!r)return;clearTimeout(r.t);clearTimeout(r.t0);try{r.sr?r.sr.abort():Promise.resolve(dict.stop()).catch(()=>{});}catch(_){}};
 const quiet=()=>{deaf();clearTimeout(wait2);if(sp){sp.kill();sp=null;}if(me){me=null;if(H&&H.now||st==='think'||st==='speak'){const A=act();A&&A.stop();}}speaking=false;if(!open)st='';};
 const rest=m=>{if(open){session('auto');set(keys?'keys':'rest',m);}};
 function useKeys(tap){keys=true;$('lkf').hidden=false;$('lsaf').hidden=!IOS;$('lwhy').textContent=IOS?'I get no microphone here. The Claude app never gives one to Jarvis: open him in Safari and allow the microphone, then we can simply talk. Here you can use the microphone on your keyboard: pause for two seconds and I answer.':'I get no microphone here. Allow it for this page, or type below.';rest();if(tap){$('lk').value='';$('lk').focus();}}
 function listen(tap){if(!open)return;quiet();try{speechSynthesis.cancel();}catch(_){}if(keys){rest();if(tap){$('lk').value='';$('lk').focus();}return;}
  session('auto');$('lme').textContent='';if(tap){$('lja').textContent='';$('lmk').textContent='';}
  const h={fin:'',part:'',err:'',tap,on:false},first=!mem('home-voice-ok');rec=h;const mine=f=>e=>{if(rec===h)f(e);},words=()=>(h.fin+' '+h.part).replace(/\s+/g,' ').trim();
  h.stop=()=>{try{h.sr?h.sr.stop():Promise.resolve(dict.stop()).catch(()=>{}).then(()=>h.end());}catch(_){}setTimeout(()=>h.end(),1500);};
  const heard=()=>{clearTimeout(h.t0);h.on=true;bump=Math.min(.8,bump+.35);$('lme').textContent=words();clearTimeout(h.t);if(words())h.t=setTimeout(h.stop,1400);};h.words=words;
  h.end=mine(()=>{rec=null;clearTimeout(h.t);clearTimeout(h.t0);const t=words();
   if(t){miss=0;mem('home-voice-ok','1');mem('jarvis-mic','0');return send(t);}
   if(h.err==='no'){setTimeout(()=>mem('jarvis-mic','0'),5000);if(!h.tap)return rest();if(h.sr&&dict){srNo=true;return rest('Tap the core once more.');}return useKeys(false);}
   if(h.err==='audio')return rest('I found no microphone.');if(h.err==='tap')return rest();if(h.err==='gone')return rest('That was interrupted.');
   if(++miss<3&&h.on){wait2=setTimeout(()=>{if(open&&!rec&&st==='listen')listen(false);},250);return;}miss=0;rest('I heard nothing.');});
  const wake=m=>{set('listen',m);pulse();},ask=first&&tap;if(ask)mem('jarvis-mic',String(Date.now()));
  if(SR&&!srNo){const r=h.sr=new SR();r.lang=lang;r.interimResults=true;r.maxAlternatives=1;
   r.onstart=mine(()=>{clearTimeout(h.t0);h.on=true;set('listen');SND.ping();});
   r.onresult=mine(e=>{h.fin='';h.part='';for(const x of e.results)h[x.isFinal?'fin':'part']+=' '+x[0].transcript;heard();});
   r.onerror=mine(e=>{h.err=/not-allowed/.test(e.error)?'no':e.error==='audio-capture'?'audio':e.error==='no-speech'?'':'gone';});r.onend=()=>h.end();
   h.t0=setTimeout(mine(()=>{h.err='no';try{r.abort();}catch(_){}h.end();}),ask?60000:9000);wake(ask?'Please allow the microphone. The page may reload: then tap the core again.':'');try{r.start();}catch(_){h.err='no';h.end();}}
  else if(dict){h.partial=x=>{h.part=x;heard();};h.final=x=>{h.fin+=' '+x;h.part='';heard();};h.idle=()=>{if(h.on)h.end();};wake(ask?'Please allow the microphone.':'');
   Promise.resolve(dict.start({language:lang.slice(0,2)})).then(mine(()=>{h.on=true;set('listen');SND.ping();h.t=setTimeout(h.stop,12000);})).catch(mine(e=>{h.err=e&&(e.code==='not_granted'||e.code==='unavailable')?'no':e&&e.code==='no_gesture'?'tap':'gone';h.end();}));}
  else{rec=null;useKeys(tap);}}
 const BYE=/^(ok(ay)?[, ]+)?(stop|stopp|end|ende|bye|goodbye|good bye|tschüss|that('s| is) all|das war('s| es)|thank you that('s| is) all|danke das war('s| es))( jarvis)?[.! ]*$/i;
 const ids=()=>({t:new Set(H?H.todos.map(t=>t.id):[]),j:new Set(H&&H.given?H.given.map(j=>j.id):[])});
 /* what the answer really created, read back from the lists themselves */
 function made(b){H=pull('home')||H;if(!H||!open)return;const out=[...H.todos.filter(t=>!b.t.has(t.id)).map(t=>`<button type="button" class="si" data-go="home" data-id="todos"><b>To-do</b><span>${esc(t.text)}</span><small>${esc(t.due?t.when:'')}</small></button>`),...(H.given||[]).filter(j=>!b.j.has(j.id)).map(j=>`<button type="button" class="si" data-go="home" data-id="jlist"><b>${/^Calendar: /.test(j.text)?'Calendar':esc(j.agent||'Task')}</b><span>${esc(j.text.replace(/^Calendar: /,''))}</span><small>${j.status==='needs_ok'?'needs your OK':j.status==='done'?'added':'given'}</small></button>`)];$('lmk').innerHTML=out.join('');}
 function run(go,typed){const A=act();if(!A)return typed?note('The assistant is still loading. Try again in a moment.'):rest('I am still loading. Try again in a moment.');const my=me={},b=ids();if(open)set('think');$('lja').textContent='';pulse();
  const over=()=>{sp=null;speaking=false;me=null;if(open&&!typed)listen(false);else{session('auto');if(!open)st='';energy();}},stopped=()=>{sp=null;me=null;speaking=false;rest();};
  go(A,{typed:!!typed,f:(text,all)=>{if(me!==my)return;if(open){$('lja').textContent=text.replace(/\n{2,}/g,'\n');$('lja').scrollTop=1e6;}if(!sp)sp=speaker(over,stopped);sp.feed(text,all);if(open){made(b);if(all)for(const ms of [700,2500])setTimeout(()=>open&&made(b),ms);}}});quick();}
 function send(t){if(BYE.test(t))return off();$('lme').textContent=t;run((A,v)=>A.ask(t,v));}
 function on(){if(telling)telling.stop();if(view!=='deck')go('deck');hush();prime();if(!open){open=true;miss=0;$('live').hidden=false;$('lme').textContent=$('lja').textContent=$('lmk').textContent='';paint();scrollTo({top:0,behavior:calm?'auto':'smooth'});try{navigator.wakeLock&&navigator.wakeLock.request('screen').then(l=>{if(open)lock=l;else l.release();}).catch(()=>{});}catch(_){}}listen(true);}
 function off(){quiet();if(!open)return;open=false;session('auto');$('live').hidden=true;$('lk').blur();set('');if(lock){lock.release().catch(()=>{});lock=null;}energy();talkDraw();}
 const paint=()=>document.querySelectorAll('#live [data-l]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.l===lang));
 $('orb').onclick=()=>{if(st==='listen'&&rec){if(rec.words())return rec.stop();deaf();return rest();}miss=0;on();};
 $('lend').onclick=off;$('live').addEventListener('click',e=>{const b=e.target.closest('[data-l]');if(!b)return;lang=b.dataset.l;mem('home-lang',lang);paint();if(st==='listen')listen(true);});
 let kt=0;const keySend=()=>{clearTimeout(kt);const t=$('lk').value.trim();if(!t)return;$('lk').value='';$('lk').blur();$('lwhy').textContent='';quiet();prime();send(t);};
 $('lkf').onsubmit=e=>{e.preventDefault();keySend();};$('lk').addEventListener('input',()=>{clearTimeout(kt);if(st==='speak'||st==='think')quiet();kt=setTimeout(keySend,2200);});
 $('ltry').onclick=()=>{keys=false;srNo=false;$('lkf').hidden=true;listen(true);};
 $('lsaf').onclick=()=>navigator.clipboard.writeText('https://0000-c0der.github.io/claude-block-crew/app/?go=1').then(()=>{$('lsaf').textContent='Copied. Paste it into Safari';}).catch(()=>{$('lwhy').textContent='Open this in Safari: https://0000-c0der.github.io/claude-block-crew/app/';});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&open&&st==='listen'){deaf();rest();}});addEventListener('pagehide',quiet);
 /* an agent finished or needs an answer while the app is open */
 function watch(){if(!H||!H.ready||!H.given)return;const now=new Map(H.given.map(j=>[j.id,j.status]));if(was)for(const j of H.given){const o=was.get(j.id);if(o&&o!==j.status&&/^(done|failed|needs_ok)$/.test(j.status))note(`${j.agent||'Your agent'} ${j.status==='done'?'has finished':j.status==='failed'?'could not do it':'needs your OK'}: ${j.text.slice(0,60)}`,'Open',()=>go('home','jlist'));}was=now;}
 return {on:()=>open||!!sp,open:()=>open,start:on,off,quiet,watch,typed:t=>run((A,v)=>A.ask(t,v),true),again:()=>run((A,v)=>A.again(v),true),
  ear:d=>{dict=d;d.onPartial(({text})=>rec&&rec.partial&&rec.partial(text||''));d.onFinal(({text})=>rec&&rec.final&&rec.final(text||''));d.onState(({state})=>{if(state==='idle'&&rec&&rec.idle)rec.idle();});}};})();
window.JARVIS.talk=()=>TALK.start();

/* ---------- start-up and briefing ---------- */
const wait=ms=>new Promise(r=>setTimeout(r,ms)),many=(n,a,b)=>n===1?'one '+a:n+' '+(b||a+'s'),us0=v=>'$'+Math.round(v).toLocaleString('en-US'),said=v=>us0(Math.abs(v))+(v>=0?' up':' down');
/* the parts, from what is in the app at this moment: what is shown and what is said */
function parts(){const T=t=>({t:line(t)}),cash=v=>{let r=Math.round(Math.abs(v));if(!r)return 'even';if(r>200)r=Math.round(r/10)*10;return (v>0?'up':'down')+r;},acc=()=>['acc','a'+Math.round(C.bal/10)*10,...(Math.abs(C.day)>=.5?['today',cash(C.day)]:[])],team=t=>/^My own/.test(t)?'own':t;
 const now=Date.now(),n=bz(now),out=[],row=(a,b,c,w)=>`<div class="si"><b>${esc(a)}</b><span>${esc(b)}</span><small class="${w?'w':''}">${esc(c||'')}</small></div>`,max=innerHeight<720?3:4;
 const hi=n.h<5?'Working late, I see.':n.h<12?'Good morning.':n.h<18?'Good afternoon.':'Good evening.',date=new Date().toLocaleDateString('en-GB',{timeZone:BZ,weekday:'long',day:'numeric',month:'long'});
 out.push({say:`${hi} It is ${date}, ${n.hm}. Here is your briefing.`,g:[n.h<5?'late':n.h<12?'morning':n.h<18?'afternoon':'evening','w'+['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(n.wd),`d${+n.day.slice(5,7)}-${+n.day.slice(8)}`,'brief'],html:`<h2 class="big">${hi}</h2><p>${date}</p>`,show:[]});
 if(H){
  if(H.events){const t=H.events.filter(e=>e.d===0&&(e.all||e.b>now)),m=H.events.filter(e=>e.d===1),tell=e=>e.all?`${e.title}, all day`:e.a<=now?`${e.title}, running now`:`${e.title} at ${bz(e.a).hm}`,G=e=>[T(e.title),e.all?'allday':e.a<=now&&e.d===0?'running':'t'+bz(e.a).min];
   out.push({g:[t.length?'cal'+t.length:'cal0',...t.slice(0,3).flatMap(G),...(m.length?['tmw',...m.slice(0,2).flatMap(G)]:t.length?[]:['tmw0'])],say:(t.length?`You have ${many(t.length,'appointment')} left today: ${t.slice(0,3).map(tell).join('; ')}.`:'Your calendar is clear for the rest of today.')+(m.length?` Tomorrow: ${m.slice(0,2).map(tell).join('; ')}.`:t.length?'':' Tomorrow is free as well.'),
    html:'<h2>Calendar</h2>'+(t.length||m.length?[...t.map(e=>row(e.all?'All day':bz(e.a).hm,e.title,e.all?'':e.a<=now?'now':'in '+dur(e.a-now))),...m.map(e=>row(e.all?'All day':bz(e.a).hm,e.title,'tomorrow'))].slice(0,max).join(''):'<p>Nothing today or tomorrow.</p>'),show:['today']});}
  else out.push({g:['calerr'],say:'I could not read your calendar just now.',html:`<h2>Calendar</h2><p>${esc(H.calErr||'Not answering yet.')}</p>`,show:['today']});
  if(H.ready){const d=H.todos.filter(t=>t.late||t.now),l=[...d,...H.todos.filter(t=>!d.includes(t))],q=H.jobs.length,ml=(H.mails||[]).length,more=[q?`${many(q,'request')} ${q===1?'needs':'need'} your approval`:'',ml?`${many(ml,'mail')} ${ml===1?'is':'are'} waiting for you`:''].filter(Boolean).join(', and ');
   out.push({g:[...(l.length?['todo'+l.length,...(d.length?[l.length===1?'dueone':d.length===l.length?'dueall':'due'+d.length,...(d.length>1?['first']:[]),...d.slice(0,2).map(t=>T(t.text))]:['due0','next',T(l[0].text)])]:['todo0']),...(q?['req'+q]:[]),...(ml?['mail'+ml]:[])],
    say:(l.length?`You have ${many(l.length,'to-do')} open${d.length?`, ${d.length===l.length?(l.length===1?'and it is':'all of them'):d.length} due. ${d.length>1?'First':'That is'}: ${d.slice(0,2).map(t=>t.text).join('; ')}.`:`. Nothing is due yet. Next: ${l[0].text}.`}`:'Your to-do list is empty.')+(more?` ${more[0].toUpperCase()+more.slice(1)}.`:''),
    html:'<h2>To-dos</h2>'+(l.length?l.slice(0,max-(more?1:0)).map(t=>row('◇',t.text,t.late?'overdue':t.when,t.late||t.now)).join(''):'<p>All clear.</p>')+(more?`<p class="w">${esc(more[0].toUpperCase()+more.slice(1))}.</p>`:''),show:['todos','mail']});}}
 if(C&&C.mine){const o=C.open,l=C.last[0],nx=nextTeam(),bal=`The practice account stands at ${us0(C.bal)}${Math.abs(C.day)>=.5?`, ${said(C.day)} today`:''}.`;
  out.push(o.length?{g:['trade'+o.length,...o.slice(0,2).flatMap(t=>[`op-${team(t.team)}-${t.side==='short'?'short':'long'}`,...(t.px!=null?[cash(t.pnl)]:[])]),...acc()],say:`${o.length===1?'One trade is':many(o.length,'trade')+' are'} open. ${o.slice(0,2).map(t=>`${t.team==='My own trade'?'You':'The '+t.team+' team'} ${t.side==='short'?'sold':'bought'} ${asset(t)} at ${us0(t.entry)}${t.px!=null?`; it is now at ${us0(t.px)}, ${said(t.pnl)}`:''}. The stop is at ${us0(t.stop)}${t.target?`, the target at ${us0(t.target)}`:''}.`).join(' ')} ${bal}`,
    html:`<h2>${o.length===1?'Active trade':o.length+' active trades'}</h2>`+o.slice(0,innerHeight<900?1:2).map(t=>`<div class="pos">${card(t,true)}</div>`).join('')+(o.length>1&&innerHeight<900?`<p>${o.length-1} more in Trading</p>`:''),trades:o,show:['pos','bank','teams','chart']}
   :{g:['trade0',...(l?[`last-${team(l.team)}-${l.side==='short'?'short':'long'}`,cash(l.pnl)]:[]),...acc()],say:`No trade is open right now.${l?` The last one was a ${l.team} ${l.side==='short'?'sell':'buy'}, ${said(l.pnl)}.`:''} ${bal}`,html:`<h2>Trades</h2><p>No trade is open right now.</p>`+(l?row('Last',lastLine(),money(l.pnl)):'')+row('Account',usd(C.bal),money(C.day)+' today')+(nx?row('Next',nx.name+' team',nx.next):''),show:['pos','bank','teams','chart']});}
 if(C&&C.league&&C.league.leader){const G=C.league,l=G.table.find(t=>t.name===G.leader),L=`${G.leader} leads the league`;
  out.push({g:['lg-'+G.leader,cash(l.m)],say:`${L}, ${said(l.m)}.`,html:`<h2>First to ${G.goal}</h2>${G.table.slice(0,max).map((t,i)=>row(i+1,t.name,m0(t.m))).join('')}`,show:['teams']});}
 if(H&&H.news&&(H.news.items.length||H.news.up.length)){const l=[...H.news.up,...H.news.items],old=!H.news.today,d=old?new Date(H.news.date+'T12:00').toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'}):'';
  out.push({g:[old?'newsold':'news',...l.slice(0,3).map(T)],say:`${old?`The latest news I have is from ${d}`:'In the news'}: ${l.slice(0,3).map(t=>t.replace(/[.\s]+$/,'')).join('. ')}.`,html:`<h2>News</h2>${l.slice(0,max).map(t=>`<div class="si solo"><span>${esc(t)}</span></div>`).join('')}${old?`<p>From ${d}</p>`:''}`,show:['news']});}
 out.push({g:['end'],say:'That is everything. I am here if you need me.',html:'<h2 class="big">All yours.</h2>',show:[]});return out;}
/* where the core stands: in the middle while starting, above the parts during the briefing, then in its own place */
function stand(how){const s=$('stage');if(!how){s.style.transform='';return;}let y=0;for(let e=s;e;e=e.offsetParent)y+=e.offsetTop;y-=scrollY;const h=s.offsetHeight,room=innerHeight-(how==='up'?sceneH()+8:0),k=how==='up'?Math.min(1,(room-16)/(h*1.06)):Math.min(slim.matches?1:1.1,innerHeight*(how==='pick'?slim.matches?.33:.60:slim.matches?.52:.78)/h);
 s.style.transform=`translate3d(0,${(how==='up'?8+room/2:innerHeight*(how==='pick'?slim.matches?.19:.42:slim.matches?.36:.44))-(y+h/2)}px,0) scale(${k})`;}
const sceneH=()=>Math.round(Math.min(slim.matches?350:320,innerHeight*.52));
function arrive(k,delay){const d=el[k].d;if(d.classList.contains('in'))return;d.classList.add('in');const dx=slim.matches?0:k in {pos:1,bank:1,teams:1,chart:1}?60:-60;
 if(!calm)d.animate([{opacity:0,transform:`translate3d(${dx}px,${slim.matches?46:0}px,0) scale(.94)`},{opacity:1,transform:'none'}],{duration:900,delay,easing:EASE,fill:'backwards'});}
let telling=null;
async function brief(){if(telling)return;TALK.off();if(view!=='deck'){go('deck');await wait(700);}
 const B=document.body,L=parts();let i=-1,end=false,byVoice=false,wake=()=>{},tapped=null;hush();scrollTo(0,0);
 B.classList.add('booting');for(const k in el)el[k].d.classList.remove('in');$('scene').style.setProperty('--sh',sceneH()+'px');$('scene').style.opacity=1;$('scene').hidden=false;$('sc').innerHTML='';$('dots').innerHTML=L.map(()=>'<i></i>').join('');stand('up');requestAnimationFrame(()=>B.classList.add('told'));
 const stopAll=()=>{end=true;hush(true);wake();};telling={stop:stopAll};$('skip').onclick=e=>{e.stopPropagation();stopAll();};
 function show(n){if(n===i||n<i||end)return;i=n;hold(1000);const p=L[n],old=$('sc').lastElementChild,d=document.createElement('div');d.className='ch';d.innerHTML=p.html;
  [...$('dots').children].forEach((x,k)=>x.classList.toggle('y',k<=n));
  if(old){const c=[...old.children];if(calm)old.remove();else{c.forEach((x,k)=>x.animate([{transform:'none',opacity:1},{transform:`translate3d(0,${-140-k*26}px,0) scale(.35)`,opacity:0}],{duration:420,delay:(c.length-1-k)*28,easing:'cubic-bezier(.55,0,.85,.35)',fill:'both'}));setTimeout(()=>old.remove(),460+c.length*28);}}
  $('sc').append(d);if(!calm)[...d.children].forEach((x,k)=>x.animate([{transform:`translate3d(0,${-120-k*30}px,0) scale(.4)`,opacity:0},{opacity:1,offset:.55},{transform:'none',opacity:1}],{duration:820,delay:(old?300:120)+k*85,easing:EASE,fill:'backwards'}));
  if(p.trades)setTimeout(()=>d.querySelectorAll('.pos').forEach((e,k)=>slide(e,p.trades[k])),calm?0:900);
  if(n){CORE.pulse();SND.part();}if(!slim.matches)p.show.forEach((k,q)=>arrive(k,350+q*130));}
 /* reads from part k on; the parts change with the voice. Answers: read, tap (needs a tap first) or none */
 async function read(k){if(!voice||end)return 'none';const began=()=>{if(end)return;byVoice=true;speaking=true;energy();$('tap').hidden=true;wake();};
  {const r=await GEORGE.read(L,k,n=>{began();show(n);}).catch(e=>{console.warn('george',e);GEORGE.stop();return null;});if(r)return r;} // null: his recordings are not there, then the built-in voice reads
  if(tts){let off=null;try{if(tts.onLine)off=tts.onLine(x=>{const m=/^p(\d+)$/.exec(x&&x.id||'');if(m){began();show(+m[1]);}});const p=tts.speak(L.slice(k).map((x,q)=>({id:'p'+(k+q),text:x.say})),{language:'en'});await p;return 'read';}
   catch(e){const c=e&&e.code;if(c==='no_gesture')return 'tap';if(end||c==='viewer_stopped')return 'none';k=Math.max(k,i);console.warn('voice',c);}finally{try{typeof off==='function'&&off();}catch(_){}}}
  if(!window.speechSynthesis){note('The voice is not answering right now.');return 'none';}
  return new Promise(r=>{let on=false;const v=speechSynthesis.getVoices(),b=v.find(x=>/en.GB/i.test(x.lang)&&/ryan|george|thomas|daniel|arthur/i.test(x.name))||v.find(x=>/en.GB/i.test(x.lang));
   L.slice(k).forEach((x,q,all)=>{const u=new SpeechSynthesisUtterance(x.say);u.lang='en-GB';if(b)u.voice=b;u.onstart=()=>{on=true;began();show(k+q);};if(q===all.length-1)u.onend=()=>r('read');u.onerror=e=>r(e.error==='not-allowed'?'tap':'none');speechSynthesis.speak(u);});
   setTimeout(()=>{if(!on){speechSynthesis.cancel();r('tap');}},1800);});}
 const spoken=k=>read(k).then(r=>{byVoice=false;speaking=false;energy();if(r==='read'){i=L.length-1;end=true;}else if(r==='tap'&&!end){$('tap').hidden=false;if(!tapped){tapped=e=>{if(e.target.closest('#skip,#orb'))return;removeEventListener('click',tapped,true);tapped=null;prime();$('tap').hidden=true;SND.ok();spoken(Math.max(0,i));};addEventListener('click',tapped,true);}}wake();return r;});
 show(0);let first=null;spoken(0).then(r=>{first=r;});for(let t=0;t<60&&!byVoice&&!first&&!end;t++)await wait(100); // the voice needs a moment to begin
 while(!end){if(byVoice){await new Promise(r=>{wake=r;});continue;}
  const ms=i===0?2600:i===L.length-1?1600:2600+Math.min(4,L[i].html.split('class="si').length)*650+(L[i].trades?2200:0);let hit=false;await Promise.race([wait(ms),new Promise(r=>{wake=()=>{hit=true;r();};})]);if(hit||byVoice||end)continue;if(i>=L.length-1)break;show(i+1);}
 end=true;if(tapped)removeEventListener('click',tapped,true);$('tap').hidden=true;await curtain();telling=null;}
async function curtain(){hold(1500);const o=$('sc').lastElementChild;if(o&&!calm)[...o.children].forEach((x,k)=>x.animate([{transform:'none',opacity:1},{transform:`translate3d(0,${-160-k*26}px,0) scale(.3)`,opacity:0}],{duration:420,delay:k*25,easing:'cubic-bezier(.55,0,.85,.35)',fill:'both'}));
 $('scene').style.opacity=0;CORE.pulse();CORE.set({warp:.6});stand('');setTimeout(()=>CORE.set({warp:0}),420);let q=0;for(const k of slim.matches?['pos','today','todos','mail','news','bank','teams','chart']:['today','pos','todos','bank','mail','teams','news','chart'])arrive(k,260+q++*90);
 if(H)GEORGE.want([...(H.events||[]).map(e=>e.title),...H.todos.slice(0,14).map(t=>t.text),...(H.news?[...H.news.up,...H.news.items].slice(0,8):[])]).catch(()=>{});
 document.body.classList.remove('booting','told');helloAt=H?H.chat.length:0;hello='Your briefing is done. Ask me anything.';talkDraw();await wait(560);$('scene').hidden=true;$('sc').innerHTML='';for(const k in el)el[k].d.classList.add('in');}
const prime=()=>{SND.ready();try{const u=new SpeechSynthesisUtterance(' ');u.volume=0;speechSynthesis.speak(u);}catch(_){}}; // the first touch unlocks the sound, the phone's own voice (the reserve) too
/* the start screen: nothing plays and nobody speaks until the user has chosen (start.js draws it). Jarvis greets only when he is chosen, here or later in the tab bar. */
let greeted=true,picking=null;
function pickLines(){const A=$('pick'),t=(k,x)=>{const e=A.querySelector(`[data-p=${k}] small`);if(e.textContent!==x)e.textContent=x;};if(A.hidden)return;
 t('deck',voice?'Greeting and briefing':'Briefing, voice off');
 const q=(n,a)=>`${n} ${a}${n===1?'':'s'}`;
 if(C&&C.mine){const o=C.open;t('crew',o.length?`${q(o.length,'trade')} open, ${m0(o.reduce((a,x)=>a+x.pnl,0))}`:'No trade open');}
 if(H&&H.ready){const n=(H.events||[]).filter(e=>e.d===0&&(e.all||e.b>Date.now())).length;t('home',(n?q(n,'appointment')+', ':'')+q(H.todos.length,'to-do'));}}
const bare=()=>{for(const k in el)el[k].d.classList.remove('in');}; // no panel shows until he brings it
function pick(){const B=document.body,A=$('pick');hush();scrollTo(0,0);B.classList.add('booting','picking');bare();stand('pick');CORE.set({boot:.3,energy:.15});
 for(const k of ['crew','home'])LAY[k].classList.add('warm'); // drawn once, unseen, so the first change of view is as quick as the next
 A.hidden=false;A.classList.remove('gone');pickLines();
 const box=k=>{const b=A.querySelector(`[data-p=${k}]`),q=b.getBoundingClientRect(),l=b.querySelector('b').getBoundingClientRect();return {x:q.left,y:q.top,w:q.width,h:l.top-q.top-10};};
 START.show({bars:()=>C&&C.chart?C.chart.bars:[],name:()=>C&&C.chart?C.chart.name:'',measure:()=>{const c=box('deck');return {crew:box('crew'),home:box('home'),core:{x:innerWidth/2,y:innerHeight*(slim.matches?.19:.42)}};}});
 if(document.fonts)document.fonts.ready.then(START.again);
 return new Promise(r=>{picking=r;A.onclick=e=>{const b=e.target.closest('[data-p]');if(!b||!picking)return;picking=null;prime();A.classList.add('gone');setTimeout(()=>{A.hidden=true;},calm?0:320);r(b.dataset.p);};});}
const cool=()=>{for(const k of ['crew','home'])LAY[k].classList.remove('warm');};
async function enter(v){const B=document.body;
 if(v==='deck'){CORE.pulse();START.run('deck');await wait(calm?0:420);B.classList.remove('picking');return greet();}
 v==='crew'?SND.market():SND.order();B.classList.add('leaving');
 await START.run(v,()=>{cool();go(v,'',true);B.classList.remove('booting','picking');});
 B.classList.remove('leaving');stand('');CORE.set({boot:1,energy:0});for(const k in el)el[k].d.classList.add('in');}
/* Jarvis himself: the core builds itself, the systems report, then the briefing */
async function greet(){greeted=true;const B=document.body;B.classList.add('booting');
 const checks=[['Core',()=>1],['Trading desk',()=>C&&C.ready],['Practice account',()=>C&&C.mine],['To-dos',()=>H&&H.ready],['Calendar',()=>H&&(H.calReady||H.calErr&&'!')],['Mail',()=>H&&(H.mailReady||H.mailErr&&'!')]];
 $('boot').hidden=false;$('boot').style.opacity=1;$('checks').innerHTML='';$('checks').dataset.h='';stand('mid');SND.power();let shown=0;
 const list=()=>{const h=checks.slice(0,shown).map(([n,f])=>{const v=f();return `<li><span>${n}</span><b class="${v==='!'?'w':''}">${v==='!'?'not available':v?'online':'connecting…'}</b></li>`;}).join('');if($('checks').dataset.h!==h){$('checks').dataset.h=h;$('checks').innerHTML=h;}};
 if(calm)CORE.set({boot:1});else CORE.start(3000);CORE.set({energy:.7});
 for(let k=0;k<checks.length;k++){await wait(calm?60:430);shown=k+1;list();SND.ping();}
 CORE.set({energy:0});for(let k=0;k<24&&!(C&&C.mine&&H&&H.ready&&(H.calReady||H.calErr)&&H.news!==undefined);k++){await wait(200);list();}
 list();await Promise.race([Promise.all([GEORGE.load(parts()).catch(()=>{}),wait(350)]),wait(3000)]);cool();$('boot').style.opacity=0;setTimeout(()=>{$('boot').hidden=true;},700);await brief();}
const upright=e=>{console.error(e);START.stop();cool();greeted=true;picking=null;telling=null;$('pick').hidden=$('boot').hidden=true;document.body.classList.remove('booting','told','picking','leaving');$('scene').hidden=true;stand('');CORE.set({boot:1,on:view==='deck'});for(const k in el)el[k].d.classList.add('in');};
function overview(){if(greeted||view==='deck')return go('deck');document.body.classList.add('booting');bare();stand('mid');go('deck');greet().catch(upright);} // his first visit after Trading or the Assistant was opened first
async function boot(full){
 if(!full){CORE.set({boot:1,energy:0});document.body.classList.remove('booting');$('boot').hidden=true;return;}
 greeted=false;await enter(await pick());}
/* a reload within 15 seconds is not an opening; coming back after ten minutes is one */
const last=+mem('jarvis-alive')||0,alive=()=>{if(!document.hidden)mem('jarvis-alive',String(Date.now()));};
const micAsked=Date.now()-(+mem('jarvis-mic')||0)<18e4;mem('jarvis-mic','0'); // allowing the microphone reloads the page once
const fresh=!micAsked&&Date.now()-last>15000;alive();if(micAsked)setTimeout(()=>note('Now tap the core and talk.'),600);setInterval(alive,5000);addEventListener('pagehide',alive);
let left=0;document.addEventListener('visibilitychange',()=>{if(document.hidden){left=Date.now();return;}const away=left?Date.now()-left:0;left=0;alive();
 if(away>6e5&&!telling&&!document.body.classList.contains('booting')&&view!=='home'&&!$('q').value&&!TALK.open()&&!(H&&H.now)){tickNow();if(view!=='deck')go('deck','',true);boot(true).catch(upright);}});

/* ---------- the clockwork ---------- */
/* every button answers with a soft tick, in the trading and assistant pages too; the ones with a sound of their own are left out */
const taps=d=>d&&d.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('button,a,summary,[role=button],[role=tab],select');if(b&&!b.disabled&&!b.closest('nav,#voice,#orb,#pick,#skip,[data-tick]'))SND.tap();},true);taps(document);
for(const k of ['crew','home']){const f=$('m-'+k).firstElementChild,g=()=>{try{const d=f.contentDocument;if(d&&d.URL!=='about:blank'&&!d.taps){d.taps=true;taps(d);}}catch(_){}};if(f){f.addEventListener('load',g);g();}}
let hadOpen=null;
let loudSet=false;
function tickNow(){if(performance.now()<quiet)return;rest();C=pull('crew')||C;H=pull('home')||H;if(H&&!loudSet){const A=act();if(A&&A.loud){loudSet=true;if(H.loud!==voice)A.loud(voice);}}
 if(C&&C.mine){const m=new Map(C.open.map(t=>[t.id,t]));if(hadOpen&&!document.hidden){if([...m.keys()].some(k=>!hadOpen.has(k)))SND.trade();else if([...hadOpen.keys()].some(k=>!m.has(k))){const l=C.last[0];l&&+l.pnl>0?SND.win():SND.loss();}}hadOpen=m;}
 if(H)for(const id of [...gone])if(!H.todos.some(t=>t.id===id))gone.delete(id);
 try{dial();}catch(e){console.error(e);}if(view==='deck'){drawL();drawR();sums();talkDraw();}pickLines();TALK.watch();if(!picking)energy();}
setInterval(tickNow,1000);addEventListener('resize',()=>{pill();for(const s of ['curve','chart'])if($(s))$(s).dataset.k='';tickNow();});pill();if(document.fonts)document.fonts.ready.then(pill);

/* ---------- Claude: sound button, desktop app ---------- */
if(window.claude&&claude.use){
 claude.use('dictation').then(d=>{if(d)TALK.ear(d);}).catch(()=>{});
 claude.use('tts').then(t=>{tts=t||null;if(t&&t.onSound)t.onSound(e=>{sound=e;});if(t&&t.soundButton){$('sound').hidden=false;Promise.resolve(t.soundButton($('sound'),{tone:'dark'})).then(y=>{sound={drawn:!!y,on:sound.on};$('sound').hidden=!y;}).catch(()=>{$('sound').hidden=true;});}}).catch(()=>{});
 claude.use('desktop').then(async d=>{if(!d)return;
  if(d.window){d.app.dock.setIcon(icon()).catch(()=>{});d.window.setOptions({width:1600,height:1000,minWidth:420,minHeight:560,backgroundColor:'#02070c'}).catch(()=>{});return;}
  const s=await d.install.state().catch(()=>'unavailable'),b=$('inst');if(s==='available'||s==='installed'&&d.install.open){b.hidden=false;b.textContent=s==='installed'?'Open the app':'Install on this computer';b.onclick=()=>d.install[s==='installed'?'open':'request']().then(r=>{if(r==='installed')b.hidden=true;}).catch(()=>note('That did not work. Use "Install as app" in the menu of this page.'));}
 }).catch(()=>{});
 const h=claude.hot;if(h&&h.snapshot){h.snapshot(()=>({v:view,q:$('q').value,hello,helloAt}));if(h.ready)h.ready(x=>{if(!x)return;if(x.q)$('q').value=x.q;if(x.hello){hello=x.hello;helloAt=x.helloAt;}if(x.v&&x.v!=='deck')setTimeout(()=>go(x.v),600);});}
}
function icon(){const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d'),R=(r,w,a,s,e)=>{g.beginPath();g.arc(128,128,r,s||0,e||7);g.lineWidth=w;g.strokeStyle=`rgba(125,222,255,${a})`;g.stroke();};
 g.fillStyle='#03101a';g.beginPath();g.roundRect(0,0,256,256,56);g.fill();const q=g.createRadialGradient(128,128,4,128,128,120);q.addColorStop(0,'#fff');q.addColorStop(.18,'#b9efff');q.addColorStop(.42,'#1f9fd666');q.addColorStop(1,'#0000');g.fillStyle=q;g.fillRect(0,0,256,256);
 g.shadowColor='#5fd6ff';g.shadowBlur=14;R(98,3,.9);for(let i=0;i<10;i++)R(78,20,.85,i*Math.PI/5+.07,i*Math.PI/5+.5);R(56,4,1);R(30,3,.9);return c.toDataURL('image/png');}
$('deck').inert=false;for(const k of ['crew','home'])$('m-'+k).inert=true;
window.JV_BOOT=boot(fresh).catch(upright);
}
