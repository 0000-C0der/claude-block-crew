// Daily check of the Jarvis app in a simulated browser, with sample data only (mock.js). Nothing real is read, written or sent.
//   node jarvis/check/app.cjs <brief|talk|keys|calendar|desktop> <port>     prints one line per check: "ok|FAIL <scenario>: <what>"
const {chromium,devices}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
const R=path.join(__dirname,'..','dist'),mode=process.argv[2],port=+process.argv[3];
const TYPES={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.mp3':'audio/mpeg'};
let bad=0;const ok=(what,yes,why)=>{if(!yes)bad++;console.log(`${yes?'ok  ':'FAIL'} ${mode}: ${what}${yes||why===undefined?'':' ('+String(why).slice(0,220)+')'}`)};
const now=Math.round(Date.now()/1000);
/* the test trade sits around the desk's last Bitcoin price: a fixed one gets stopped out as soon as the market moves */
const BTC=Math.round(JSON.parse(require('fs').readFileSync(require('path').join(__dirname,'../../page/trading.json'),'utf8')).weekend.price)||49800,LV=[BTC,BTC-3000,BTC+4000];
const DAY=new Date().toISOString().slice(0,10),TRADE={[DAY+'-BTC-W']:{auto:true,be:null,bek:null,day:DAY,entry:LV[0],flagged:null,oz:.1,p_stop:.4,p_target:.6,practice:true,session:'Weekend',side:'long',sig:1,src:'btc',status:'open',stop:LV[1],taken_at:now-1500,target:LV[2],team:'BTC-W'}};
function page(m){if(window.top!==window)return;
 localStorage.setItem('jarvis-alive',m!=='brief'&&m!=='desktop'?String(Date.now()):'0');
 window.LOG=[];const L=(...a)=>LOG.push(a.join(' '));window.SAYQ=m==='calendar'?['Dentist check tomorrow at two']:['Remind me to call the bank tomorrow and let News research solar panels'];window.HEAR=0;
 class Rec{start(){L('SR');const n=()=>{if(this.d)return;if(m==='keys'){this.onerror&&this.onerror({error:'service-not-allowed'});this.onend&&this.onend();return}this.onstart&&this.onstart();const w=SAYQ[HEAR++];if(!w){setTimeout(()=>{if(!this.d){this.onerror({error:'no-speech'});this.onend()}},900);return}
   let i=0,ws=w.split(' ');const t=setInterval(()=>{if(this.d)return clearInterval(t);i++;this.onresult({results:[Object.assign([{transcript:ws.slice(0,i).join(' ')}],{isFinal:false})]});if(i>=ws.length)clearInterval(t)},70)};setTimeout(n,150)}
  stop(){setTimeout(()=>{if(!this.d){this.d=1;this.onend()}},60)}abort(){this.d=1}}
 window.webkitSpeechRecognition=window.SpeechRecognition=Rec;
 Object.defineProperty(window,'speechSynthesis',{value:{getVoices:()=>[{name:'Daniel',lang:'en-GB'},{name:'Anna',lang:'de-DE'}],cancel(){clearTimeout(this.t)},speak(u){if(!u.text.trim())return;L('SPOKE '+u.text);u.onstart&&u.onstart();this.t=setTimeout(()=>u.onend&&u.onend(),500)},resume(){}}});
 window.SpeechSynthesisUtterance=function(t){this.text=t};
 const o=AudioBufferSourceNode.prototype.start;window.CLIPS=0;const made=new WeakSet(),cb=BaseAudioContext.prototype.createBuffer;BaseAudioContext.prototype.createBuffer=function(...x){const b=cb.apply(this,x);made.add(b);return b};AudioBufferSourceNode.prototype.start=function(t){if(this.buffer&&!made.has(this.buffer)&&this.buffer.duration>.4&&t>0)CLIPS++;return o.call(this,t)};
 const use=claude.use,seen=new Set();claude.use=async n=>{const c=await use(n);if(seen.has(n)&&n==='mcp')return c;seen.add(n);
  if(n==='tts'&&m!=='brief'&&m!=='desktop')return null;
  if(n==='mcp'){const f=c.callTool;c.callTool=async(s,t,a)=>{L('TOOL '+t+' '+JSON.stringify(a||{}));if(t==='create_event')return {payload:{id:'x'}};return f(s,t,a)}}
  if(n==='sample'&&m!=='brief'&&m!=='desktop'){const f=async(ms,q)=>{const T=x=>(q.tools||[]).find(t=>t.name===x),day=k=>new Date(Date.now()+k*864e5).toISOString().slice(0,10);
    if(!q.tools)return {text:JSON.stringify({title:'Haircut',date:day(2),start:'15:00',end:'',last:'',place:'',remind:-1,repeat:'',sure:true})};
    let s='';const w=async t=>{for(const x of t.split(' ')){s+=(s&&!s.endsWith('\n')?' ':'')+x;await new Promise(r=>setTimeout(r,25));if(q.signal&&q.signal.aborted)throw {code:'cancelled'};q.onText({text:s,delta:x})}};
    if(m==='calendar')await w(await T('add_appointment').execute({title:'Dentist check',date:day(1),start:'14:00'},{}));
    else{await T('add_todo').execute({text:'Call the bank',due:day(1)},{});if(m==='talk')await T('give_task').execute({task:'Research solar panels',agent:'News'},{});await w('Done. Call the bank is on your list for tomorrow.')}
    return {text:s,truncated:false}};f.limits=c.limits;f.json=c.json;return f}
  return c}}
(async()=>{
 const srv=http.createServer((q,r)=>{const f=path.join(R,path.normalize(decodeURIComponent(q.url.split('?')[0])).replace(/\/$/,'/index.html'));fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':TYPES[path.extname(f)]||'x/y'});r.end(b)})}).listen(port);
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required']});
 const pc=mode==='desktop',cx=await b.newContext({...(pc?{viewport:{width:1536,height:864}}:{...devices['iPhone 14'],defaultBrowserType:undefined,deviceScaleFactor:1}),timezoneId:'Europe/Berlin',locale:'en-GB'});
 await cx.addInitScript('window.__TR='+JSON.stringify(TRADE));await cx.addInitScript({path:path.join(__dirname,'mock.js')});await cx.addInitScript(page,mode);
 const p=await cx.newPage();p.setDefaultTimeout(8000);const err=[];p.on('pageerror',e=>err.push(e.message));p.on('console',m=>m.type()==='error'&&!/ERR_|Failed to load|GPU stall|GL Driver|404/.test(m.text())&&err.push(m.text()));
 const at=(f,a,ms=12000)=>p.waitForFunction(f,a,{timeout:ms}).then(()=>true,()=>false),log=()=>p.evaluate(()=>LOG),col=c=>p.evaluate(async c=>(await (await claude.use('db')).collection(c).get()).docs.map(x=>({id:x.id,...x.data()})),c);
 const text=i=>p.evaluate(i=>document.getElementById(i).innerText,i),spoke=async w=>(await log()).some(x=>x.startsWith('SPOKE')&&x.includes(w));
 await p.goto(`http://localhost:${port}/`);
 if(mode==='brief'||pc){
  ok('opens with the choice of Jarvis, Trading or Assistant',await at(()=>!document.getElementById('pick').hidden&&document.querySelectorAll('#pick button').length===3));
  await p.waitForTimeout(pc?600:5000);ok('Jarvis stays silent until he is chosen',await p.evaluate(()=>CLIPS===0&&document.getElementById('scene').hidden));
  if(pc){for(const v of ['crew','home']){await p.click(`#pick [data-p=${v}]`);ok('start screen opens '+v,await at(v=>document.body.dataset.view===v&&document.body.className.trim()===''&&+getComputedStyle(document.getElementById('m-'+v)).opacity>.9&&document.getElementById('opn').hidden,v));await p.waitForTimeout(600);ok('no greeting in '+v,await p.evaluate(()=>CLIPS===0&&document.getElementById('scene').hidden));
    if(v==='crew'){await p.goto(`http://localhost:${port}/`);await at(()=>!document.getElementById('pick').hidden);await p.waitForTimeout(600)}}
   await p.click('nav [data-v=deck]');await p.waitForTimeout(1200);ok('nothing shines through while he starts',await p.evaluate(()=>document.body.classList.contains('booting')&&[...document.querySelectorAll('#deck .p')].every(e=>+getComputedStyle(e).opacity<.05)));
   ok('Jarvis greets at the first visit to his tab',await at(()=>!document.getElementById('scene').hidden&&document.querySelector('#sc .ch')))}
  else await p.tap('#pick [data-p=deck]');
  if(mode==='brief'){
   const seen=[];for(let k=0;k<330;k++){const s=await p.evaluate(()=>{const c=document.querySelector('#sc .ch:last-child');return document.getElementById('scene').hidden&&!document.body.classList.contains('booting')?'END':c?c.innerText.split('\n')[0]:''});if(s==='END'&&seen.length)break;if(s&&s!=='END'&&!seen.includes(s))seen.push(s);await p.waitForTimeout(250)}
   for(const w of ['Calendar','To-dos','Active trade','News'])ok('briefing shows '+w,seen.some(x=>x===w||w==='Active trade'&&/^\d+ active trades$/.test(x)),seen.join(', '));
   ok('briefing greets and ends by itself',/^Good/.test(seen[0]||'')&&await p.evaluate(()=>document.getElementById('scene').hidden),seen.join(', '));
   const n=await p.evaluate(()=>CLIPS);ok("George's recordings play",n>8,n+' clips')}
  else{await p.waitForTimeout(1500);await p.click('#skip').catch(()=>{});ok('briefing can be skipped',await at(()=>document.getElementById('scene').hidden));
   for(const v of ['crew','home','deck']){await p.click(`nav [data-v=${v}]`);await p.waitForTimeout(1500);ok('tab opens: '+v,await p.evaluate(v=>{const e=document.getElementById(v==='deck'?'deck':'m-'+v);return document.body.dataset.view===v&&+getComputedStyle(e).opacity>.9},v))}
   for(const v of ['crew','home']){const f=p.frames().find(f=>f.url().includes(v+'.html')),nm=v==='crew'?'trading page':'assistant';
    const r=await f.evaluate(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),a=document.querySelector('.mxall'),out={rows:0,bad:[]};if(!a)return out;if(a.getAttribute('aria-expanded')!=='true')a.click();
     for(const b of document.querySelectorAll('.mx:not(.mxall):not([hidden])')){out.rows++;if(b.getAttribute('aria-expanded')!=='true')b.click();}await w(700);
     for(const b of document.querySelectorAll('.mx:not(.mxall):not([hidden])')){const e=b.nextElementSibling;if(!e.offsetHeight||!(e.innerText.trim()||e.querySelector('svg')))out.bad.push(b.firstChild.textContent);}out.t=document.body.innerText.length;return out;});
    ok(nm+' has content',r.t>400,r.t+' letters');ok(nm+': every row opens',r.rows>=9&&!r.bad.length,r.rows+' rows, empty: '+r.bad.join(', '))}
   {const g=await p.evaluate(()=>{const e=document.querySelector('.pos .tgr svg');return e?e.textContent:''}),h=await p.frames().find(f=>/crew\.html/.test(f.url())).evaluate(()=>{const e=document.querySelector('#live .lgr svg');return e?e.textContent:''});ok('open trade is drawn as a graph with TP, SL and entry',[g,h].every(x=>/SL \d/.test(x)&&/TP \d/.test(x)&&/Entry \d/.test(x)&&/Now \d/.test(x)),g+' | '+h)}
   {const f=p.frames().find(f=>/crew\.html/.test(f.url())),r=await f.evaluate(()=>({n:document.querySelectorAll('#league .lgl li').length,t:raceFacts()}));ok('the league shows the four teams',r.n===4&&/Table: 1\. /.test(r.t)&&(await p.evaluate(()=>document.querySelectorAll('.lgw').length))>=4,JSON.stringify(r))}
   {await p.waitForTimeout(500);const t=(await text('deck')).replace(/[,\s]/g,'');ok('active trade shows entry, stop and target',LV.every(x=>t.includes(String(x))))}
   ok('logo is drawn',await p.evaluate(()=>[...document.querySelectorAll('canvas')].some(c=>c.width>100&&c.height>100)))}
 }else{
  await p.waitForTimeout(2500);await p.tap('#orb');
  if(mode==='talk'){
   ok('a tap starts listening',await at(()=>LOG.includes('SR')));
   ok('hears the question',await at(()=>/solar panels/.test(document.getElementById('lme').textContent)));
   ok('answers on screen',await at(()=>/on your list/.test(document.getElementById('lja').textContent)));await p.waitForTimeout(1200);
   ok('answers aloud',await spoke('Call the bank'));ok('to-do is created',(await col('tasks')).some(x=>x.text==='Call the bank'));ok('agent task is created',(await col('jobs')).some(x=>/solar/i.test(x.text)&&x.status==='new'));ok('agents are started',(await log()).some(x=>x.startsWith('TOOL fire_trigger')));
   ok('listens again after the answer',await at(()=>LOG.filter(x=>x==='SR').length>1));await at(()=>document.body.dataset.talk!=='listen');await p.waitForTimeout(400);
   await p.evaluate(()=>{SAYQ=['That is all'];HEAR=0});await p.tap('#orb');ok('"That is all" ends the talk',await at(()=>document.getElementById('live').hidden))}
  if(mode==='keys'){await p.waitForTimeout(900);await p.tap('#orb');ok('without a microphone the keyboard field opens',await at(()=>document.activeElement.id==='lk'));await p.fill('#lk','Remind me to call the bank');
   ok('typed question is answered',await at(()=>/on your list/.test(document.getElementById('lja').textContent)));await p.waitForTimeout(1200);ok('typed question is answered aloud',await spoke('Call the bank'));ok('to-do is created',(await col('tasks')).some(x=>x.text==='Call the bank'))}
  if(mode==='calendar'){const made=async w=>(await log()).filter(x=>x.startsWith('TOOL create_event')&&x.includes(w)).length,until=async w=>{for(let i=0;i<40&&!await made(w);i++)await p.waitForTimeout(250);return made(w)};
   ok('spoken appointment goes into the calendar',await until('Dentist check')===1);
   await p.evaluate(async()=>{const d=await claude.use('db'),D=new Date(Date.now()+3*864e5).toISOString().slice(0,10);await d.doc('jobs/n1').set({text:'Calendar: From agent',status:'needs_ok',agent:'Check',at:Date.now(),result:'',action:{type:'event',title:'From agent',date:D,start:'10:00',end:'11:00'}});await d.doc('jobs/m1').set({text:'Mail',status:'needs_ok',agent:'Check',at:Date.now(),result:'',action:{type:'send',to:['a@example.com'],cc:[],subject:'x',body:'y'}})});
   ok('appointment found by an agent is added',await until('From agent')===1);
   const h=p.frames().find(f=>/home\.html/.test(f.url()));await h.evaluate(()=>{document.getElementById('calq').value='Haircut on Tuesday at 3';document.getElementById('calqf').requestSubmit()});ok('typed appointment is added',await until('Haircut')===1);
   await p.waitForTimeout(3500);ok('nothing is added twice',await made('From agent')===1&&await made('Haircut')===1);
   ok('a mail still waits for approval',(await col('jobs')).find(x=>x.id==='m1').status==='needs_ok'&&!(await log()).some(x=>/TOOL (send_message|reply|trash_thread|mark_thread_spam)/.test(x)))}
 }
 ok('no script errors',!err.length,err.join(' / '));await b.close();srv.close();process.exit(bad?1:0)
})().catch(e=>{console.log(`FAIL ${mode}: the check itself stopped (${String(e.message).split('\n')[0]})`);process.exit(1)});
