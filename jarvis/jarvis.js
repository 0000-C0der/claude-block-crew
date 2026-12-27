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
let view='deck',top0=0;
function go(v,id){if(view==='deck')top0=scrollY;view=v;document.body.dataset.view=v;document.querySelectorAll('nav button').forEach(b=>b.dataset.v===v?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
 for(const k of ['crew','home'])$('m-'+k).inert=k!==v;$('deck').inert=v!=='deck';CORE.set({on:v==='deck'});SND.tick();
 try{if(v==='crew')win(v).JVGO(id||'');if(v==='home')win(v).JVA.go(id||'');}catch(_){}
 scrollTo(0,v==='deck'?top0:0);if(v==='deck')tickNow();}
document.querySelector('nav').onclick=e=>{const b=e.target.closest('button');if(b)go(b.dataset.v);};
addEventListener('keydown',e=>{if(e.key==='Escape'&&view!=='deck')go('deck');});

/* ---------- panels ---------- */
const FR='<svg class="fr" preserveAspectRatio="none" aria-hidden="true"><path/><path class="b"/></svg>';
const PANELS={today:['L','Today','cal'],todos:['L','To-dos','todos'],mail:['L','Needs you','mail'],news:['L','News','newsw'],bank:['R','Practice account','bank'],pos:['R','Open trades','live'],teams:['R','Trading teams','desks'],chart:['R','Market','']};
const el={};let pi=0;
for(const [k,[side,t,id]] of Object.entries(PANELS)){const d=document.createElement('section');d.className='p'+(k==='news'||k==='chart'?' grow':'');d.style.setProperty('--i',pi++);d.style.setProperty('--dx',side==='L'?'-46px':'46px');d.setAttribute('aria-label',t);
 d.innerHTML=`${FR}<h2><span>${t}</span><button type="button" data-go="${side==='L'?'home':'crew'}" data-id="${id}">Open</button></h2><div class="bd"></div>`;$(side).append(d);el[k]={d,b:d.querySelector(".bd"),t:d.querySelector('h2 span'),x:''};
 new ResizeObserver(()=>frame(d,side)).observe(d);}
function frame(d,side){const w=d.clientWidth,h=d.clientHeight,k=14,o=.5,s=d.querySelector('svg.fr');if(!w)return;s.setAttribute('viewBox',`0 0 ${w} ${h}`);const [a,b]=s.children;
 if(side==='L'){a.setAttribute('d',`M${o} ${o}H${w-k}L${w-o} ${k}V${h-o}H${k}L${o} ${h-k}Z`);b.setAttribute('d',`M${o+1} 34V${o+1}H52M${w-70} ${o+1}H${w-k}L${w-1} ${k}V${k+20}`);}
 else{a.setAttribute('d',`M${k} ${o}H${w-o}V${h-k}L${w-k} ${h-o}H${o}V${k}Z`);b.setAttribute('d',`M${w-1} 34V${o+1}H${w-52}M70 ${o+1}H${k}L1 ${k}V${k+20}`);}}
const put=(k,h,hide)=>{const p=el[k];p.d.hidden=!!hide;if(h!==p.x){p.x=h;p.b.innerHTML=h;}};
const none=t=>`<p class="none">${esc(t)}</p>`;
const lim=()=>innerWidth<1000?6:innerHeight<760?3:innerHeight<900?4:5;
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
function drawR(){if(!C){for(const k of ['bank','teams','chart'])put(k,none('Connecting…'));return put('pos','',true);}
 const op=C.open,tot=op.reduce((a,t)=>a+t.pnl,0);
 put('bank',C.mine?`<div class="fig"><strong>${usd(C.bal)}</strong><span class="${cl(C.day)}">${money(C.day)} today</span></div><svg id="curve" aria-hidden="true"></svg><div class="ends"><span>${C.done} trades, ${C.done?Math.round(C.won/C.done*100):0}% won</span><span>Tokyo ${usd(C.tokyo)}</span></div>`:none('Loading your trades…'));
 if(C.mine)curve();
 el.pos.t.innerHTML=op.length?`${op.length} open trade${op.length>1?'s':''} <b class="${cl(tot)}">${money(tot)}</b>`:'';
 put('pos',op.slice(0,lim()>3?3:2).map(t=>{const sh=t.side==='short',has=t.target&&t.px!=null,p=x=>Math.max(0,Math.min(100,(x-t.stop)/(t.target-t.stop)*100)),e=has?p(t.entry):0,x=has?p(t.px):0;
  return `<button type="button" class="pos" data-go="crew" data-id="live"><div class="fig"><strong class="${cl(t.pnl)}">${money(t.pnl)}</strong><span>${sh?'Sell':'Buy'} ${esc(t.size)} · ${esc(t.team)}</span></div>${has?`<div class="gauge"><i class="${x<e?'n':''}" style="left:${Math.min(e,x)}%;width:${Math.abs(x-e)}%"></i><u style="left:${e}%"></u><b style="left:${x}%"></b></div>`:''}<div class="ends"><span>Stop ${usd(t.stop)}</span><span>${t.target?'Target '+usd(t.target):'No target'}</span></div></button>`;}).join(''),!op.length);
 const T=[...C.teams].sort((a,b)=>(b.on-a.on)||(a.t-b.t));
 put('teams',`<div class="rows">${T.map(t=>`<button type="button" class="row" data-go="crew" data-id="desks" title="${esc(t.say)}"><span class="led${t.on?' on':''}"></span><span class="m">${esc(t.name)} <small>${esc(t.ag)}</small></span><small class="${t.on?cl(t.pnl):C.ask.includes(t.name)?'w':''}">${t.on?money(t.pnl):C.ask.includes(t.name)?'signal: your OK?':running(t)?'watching':'next '+esc(t.next)}</small></button>`).join('')}<button type="button" class="row" data-go="crew" data-id="desks"><span class="led${C.research.day?' on':''}"></span><span class="m">Research <small>P H D</small></span><small>${esc(C.research.say)}</small></button></div>`);
 el.chart.t.innerHTML=`${esc(C.chart.name)} <b>${C.chart.bars.length?usd(C.chart.name==='Bitcoin'?C.btc:C.gold):''}</b>${C.chart.name==='Gold'&&!C.goldOpen?' · closed':''}`;
 if(C.chart.bars.length>4){if(!$('chart'))put('chart','<svg id="chart" role="img" aria-label="Price over the last hours"></svg>');candles();}else put('chart',none('No candles right now.'));}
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
  +(hello&&helloAt===m.length&&!now?`<p>${esc(hello)}</p>`:'')+(now?`<p class="${now.t?'':'wait'}">${esc(now.t||now.note||'One moment')}</p>`:'');
 if(end||now)L.scrollTop=1e6;$('go').textContent=now||speaking||(H&&H.reading)?'Stop':'Send';}
let helloAt=0,fast=0;
$('ask').onsubmit=e=>{e.preventDefault();const A=act(),t=$('q').value.trim();
 if(!t){if(H&&(H.now||H.reading)||speaking){A&&A.stop();hush();}return;}
 if(!A)return note('The assistant is still loading. Try again in a moment.');
 hush();$('q').value='';A.ask(t);SND.tick();quick();};
function quick(){clearInterval(fast);let idle=0;fast=setInterval(()=>{H=pull('home')||H;talkDraw();energy();if(!H||!H.now&&!H.reading){if(++idle>12)clearInterval(fast);}else idle=0;},110);}
const energy=()=>CORE.set({energy:speaking||H&&H.reading?1:H&&H.now?.6:0});
const hush=()=>{speaking=false;try{tts&&Promise.resolve(tts.stop()).catch(()=>{});}catch(_){}try{speechSynthesis.cancel();}catch(_){}energy();};
document.addEventListener('click',async e=>{const g=e.target.closest('[data-go]');if(g)return go(g.dataset.go,g.dataset.id);
 if(e.target.id==='again'){const A=act();A&&A.again();return quick();}
 const t=e.target.closest('[data-tick]');if(t){const id=t.dataset.tick,A=act();gone.add(id);drawL();SND.ok();try{await A.tick(id);note('Done.','Undo',async()=>{gone.delete(id);await A.undo(id);tickNow();});}catch(_){gone.delete(id);drawL();note('That did not save. Try again.');}}});
let nt=0;function note(t,b,f){const n=$('note');n.textContent=t;if(b){const x=document.createElement('button');x.type='button';x.textContent=b;x.onclick=()=>{n.hidden=true;f();};n.append(x);}n.hidden=false;clearTimeout(nt);nt=setTimeout(()=>{n.hidden=true;},6000);}

/* ---------- sound: made here, no files ---------- */
let voice=mem('jarvis-voice')!=='0';
const SND=(()=>{let A=null,out=null;const on=()=>{if(!voice)return null;try{if(!A){A=new (window.AudioContext||window.webkitAudioContext)();out=A.createGain();out.gain.value=.5;const c=A.createDynamicsCompressor();out.connect(c);c.connect(A.destination);}if(A.state==='suspended')A.resume().catch(()=>{});return A.state==='running'?A:null;}catch(_){return null;}};
 const tone=(f,t,d,v,type,f2,cut)=>{const o=A.createOscillator(),g=A.createGain(),q=A.createBiquadFilter(),n=A.currentTime+t;o.type=type||'sine';o.frequency.setValueAtTime(f,n);if(f2)o.frequency.exponentialRampToValueAtTime(f2,n+d);q.type='lowpass';q.frequency.value=cut||6000;g.gain.setValueAtTime(0,n);g.gain.linearRampToValueAtTime(v,n+Math.min(.04,d/4));g.gain.exponentialRampToValueAtTime(.0004,n+d);o.connect(q);q.connect(g);g.connect(out);o.start(n);o.stop(n+d+.05);};
 const air=(t,d,v,a,b)=>{const n=A.currentTime+t,bf=A.createBuffer(1,A.sampleRate*d,A.sampleRate),x=bf.getChannelData(0);for(let i=0;i<x.length;i++)x[i]=Math.random()*2-1;const s=A.createBufferSource(),q=A.createBiquadFilter(),g=A.createGain();s.buffer=bf;q.type='bandpass';q.Q.value=1.4;q.frequency.setValueAtTime(a,n);q.frequency.exponentialRampToValueAtTime(b,n+d);g.gain.setValueAtTime(.0005,n);g.gain.exponentialRampToValueAtTime(v,n+d*.7);g.gain.exponentialRampToValueAtTime(.0005,n+d);s.connect(q);q.connect(g);g.connect(out);s.start(n);};
 return {ready:()=>!!on(),state:()=>A?A.state:'none',
  power(){if(!on())return false;tone(42,0,3.4,.5,'sawtooth',98,260);tone(84,.1,3.2,.2,'sine',196);air(0,2.6,.22,180,3400);for(let i=0;i<9;i++)tone(1250+i*150,.35+i*.19,.07,.05,'square',0,5200);[392,587.3,784,1174.7].forEach((f,i)=>tone(f,2.75+i*.05,1.9,.10));return true;},
  ping(){if(on())tone(1568,0,.12,.05);},tick(){if(on())tone(2100,0,.05,.03,'square',1500);},ok(){if(on()){tone(880,0,.16,.08);tone(1318.5,.07,.3,.07);}}};})();
$('voice').onclick=()=>{voice=!voice;mem('jarvis-voice',voice?'1':'0');paintVoice();const A=act();A&&A.loud(voice);if(!voice)hush();else SND.ok();};
function paintVoice(){$('voice').textContent=voice?'Voice on':'Voice off';$('voice').setAttribute('aria-pressed',voice);}paintVoice();
async function say(t){if(!voice)return;speaking=true;energy();talkDraw();let ok=false;
 try{if(tts){await tts.speak(t,{language:'en-GB'});ok=true;}else throw{code:'none'};}
 catch(e){const c=e&&e.code;if(c==='no_gesture'){speaking=false;energy();return 'wait';}
  if(['none','unavailable','upstream_error'].includes(c)&&window.speechSynthesis)ok=await new Promise(r=>{const v=speechSynthesis.getVoices(),u=new SpeechSynthesisUtterance(t);u.lang='en-GB';const b=v.find(x=>/en.GB/i.test(x.lang)&&/ryan|george|thomas|daniel|arthur/i.test(x.name))||v.find(x=>/en.GB/i.test(x.lang));if(b)u.voice=b;u.onend=()=>r(true);u.onerror=e=>r(e.error==='not-allowed'?'wait':false);speechSynthesis.speak(u);setTimeout(()=>r(speechSynthesis.speaking||'wait'),t.length*95+4000);});}
 speaking=false;energy();talkDraw();return ok;}

/* ---------- start-up ---------- */
const wait=ms=>new Promise(r=>setTimeout(r,ms)),calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
function greeting(){const n=bz(Date.now()),o=[n.h<5?'Working late, I see.':n.h<12?'Good morning.':n.h<18?'Good afternoon.':'Good evening.',`It is ${n.hm}.`];
 if(H&&H.events){const l=H.events.filter(e=>e.d===0&&(e.all||e.b>Date.now())),x=l.find(e=>!e.all&&e.a>Date.now());o.push(l.length?`You have ${l.length===1?'one appointment':l.length+' appointments'} left today${x?`, next ${x.title} at ${bz(x.a).hm}`:''}.`:'Your calendar is clear for the rest of today.');}
 if(H&&H.ready){const d=H.todos.filter(t=>t.late||t.now).length;if(d)o.push(`${d===1?'One to-do is':d+' to-dos are'} due.`);}
 if(H&&(H.jobs.length||H.mails&&H.mails.length)){const k=H.jobs.length+(H.mails||[]).length;o.push(`${k===1?'One item needs':k+' items need'} your attention.`);}
 if(C&&C.mine){const w=v=>v>=0?usd(v)+' up':usd(-v)+' down';o.push(`The practice account stands at ${usd(C.bal)}${Math.abs(C.day)>=.5?', '+w(C.day)+' today':''}.`);if(C.open.length)o.push(`${C.open.length===1?'One trade is':C.open.length+' trades are'} open.`);}
 return o.join(' ');}
async function boot(full){const b=document.body;
 const checks=[['Core',()=>1],['Trading desk',()=>C&&C.ready],['Practice account',()=>C&&C.mine],['To-dos',()=>H&&H.ready],['Calendar',()=>H&&(H.calReady||H.calErr&&'!')],['Mail',()=>H&&(H.mailReady||H.mailErr&&'!')],['Voice',()=>tts||window.speechSynthesis?1:'!']];
 const list=()=>{$('checks').innerHTML=checks.slice(0,shown).map(([n,f])=>{const v=f();return `<li><span>${n}</span><b class="${v==='!'?'w':''}">${v==='!'?'not available':v?'online':'connecting…'}</b></li>`;}).join('');};let shown=0;
 if(full){let snd=SND.power();const t0=performance.now(),D=4200;const unlock=()=>{if(!snd&&performance.now()-t0<2500)snd=SND.power();};addEventListener('pointerdown',unlock,{once:true});
  await new Promise(done=>{const st=()=>{const k=Math.min(1,(performance.now()-t0)/D);CORE.set({boot:k,energy:.8*Math.sin(k*Math.PI)});const s=Math.floor(k*9);if(s!==shown&&shown<checks.length){shown=Math.min(s,checks.length);SND.ping();}if(shown)list();tickNow();k<1?setTimeout(st,16):done();};st();});
  for(let i=0;i<20&&!(C&&C.mine&&H&&H.ready&&(H.calReady||H.calErr));i++){await wait(200);tickNow();list();}
  await wait(500);b.classList.add('arrive');}
 CORE.set({boot:1,energy:0});b.classList.remove('booting');$('boot').style.opacity=0;setTimeout(()=>{$('boot').remove();b.classList.remove('arrive');},2600);
 if(full){tickNow();helloAt=H?H.chat.length:0;hello=greeting();talkDraw();await wait(700);const t=hello,at=Date.now();
  if(await say(t)==='wait'&&voice){note('Click anywhere to hear Jarvis.');addEventListener('pointerdown',()=>{if(Date.now()-at<12e4&&hello===t&&!(H&&H.now)&&view==='deck')say(t);},{once:true});}}}
/* a new version or a reload is not a start: the sequence plays only when the app was closed for more than three minutes */
const last=+mem('jarvis-alive')||0,alive=()=>mem('jarvis-alive',String(Date.now()));
const fresh=Date.now()-last>18e4;alive();setInterval(alive,30000);

/* ---------- the clockwork ---------- */
let loudSet=false;
function tickNow(){C=pull('crew')||C;H=pull('home')||H;if(H&&!loudSet){const A=act();if(A&&A.loud){loudSet=true;if(H.loud!==voice)A.loud(voice);}}
 if(H)for(const id of [...gone])if(!H.todos.some(t=>t.id===id))gone.delete(id);
 try{dial();}catch(e){console.error(e);}if(view==='deck'){drawL();drawR();talkDraw();}energy();}
setInterval(tickNow,1000);addEventListener('resize',()=>{for(const s of ['curve','chart'])if($(s))$(s).dataset.k='';tickNow();});

/* ---------- Claude: sound button, desktop app ---------- */
if(window.claude&&claude.use){
 claude.use('tts').then(t=>{tts=t||null;if(t&&t.soundButton){$('sound').hidden=false;Promise.resolve(t.soundButton($('sound'),{tone:'dark'})).then(y=>{$('sound').hidden=!y;}).catch(()=>{$('sound').hidden=true;});}}).catch(()=>{});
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
window.JV_BOOT=boot(fresh&&!calm).catch(e=>{console.error(e);document.body.classList.remove('booting');CORE.set({boot:1});});
}
