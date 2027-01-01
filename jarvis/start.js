/* The start screen's pictures, on one canvas over the page (build.py puts this file in front of jarvis.js).
   Trading: the real last candles as a street of glass blocks; choosing it swings the camera round and flies down the street.
   Assistant: a ball of light that breathes; choosing it pours the ball into tidy rows, like notes finding their place.
   Jarvis: both are drawn into the core, which then builds itself (core.js).
   START.show({bars, name, rect}), START.run('crew'|'home'|'deck', arrive) -> promise, START.stop() */
const START=(()=>{
 const cv=document.getElementById('opn'),g=cv.getContext('2d'),still=matchMedia('(prefers-reduced-motion:reduce)').matches;
 let W=0,H=0,raf=0,src=null,act=null,seen=0;
 const cl=(x,a=0,b=1)=>x<a?a:x>b?b:x,mix=(a,b,t)=>a+(b-a)*t,seg=(t,a,b)=>cl((t-a)/(b-a)),io=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2,out=t=>1-Math.pow(1-t,3);
 const size=()=>{const d=Math.min(devicePixelRatio||1,2);W=innerWidth;H=innerHeight;cv.width=W*d;cv.height=H*d;g.setTransform(d,0,0,d,0,0);};

 /* ---- the candle street ---- */
 const N=34;let C=[],key='';
 function candles(){const b=(src.bars()||[]).slice(-N),k=b.length?b.length+':'+b[b.length-1]:'';if(k===key&&C.length)return;key=k;
  const q=b.length>=12?b.map(x=>x.slice(1,5)):[...Array(N)].map((_,i)=>{const f=i=>Math.sin(i*.42)*1.6+Math.sin(i*.17+1)*2.4,o=f(i),c=f(i+1);return [o,Math.max(o,c)+.5,Math.min(o,c)-.5,c];}); // no prices yet: a plain wave, and no number
  const lo=Math.min(...q.map(x=>x[2])),hi=Math.max(...q.map(x=>x[1])),y=v=>(v-lo)/((hi-lo)||1)*9;C=q.map(x=>({o:y(x[0]),h:y(x[1]),l:y(x[2]),c:y(x[3]),up:x[3]>=x[0]}));
  C.last=b.length>=12?q[q.length-1][3]:null;}
 function street(r,t,a,now){ // r: its place on the start screen, t: 0 waiting … 1 through
  candles();const n=C.length,s=io(seg(t,0,.46)),z0=-7+(n+4)*Math.pow(seg(t,.2,1),1.9),sway=still?0:Math.sin(now/2600)*1.6;
  const mid=n-9.5,from=[17,9.5,mid-9+sway],to=[0,4.6,z0],p=from.map((v,i)=>mix(v,to[i],s)),aim=[-3.2-from[0],4.3-from[1],mid-from[2]],L=Math.hypot(...aim);
  let d=aim.map((v,i)=>mix(v/L,i===2?1:0,s));const m=Math.hypot(...d);d=d.map(v=>v/m);
  const fx=mix(r.x+r.w/2,W/2,s),fy=mix(r.y+r.h/2,H*.5,s),f=mix(Math.min(r.w*1.12,r.h*1.9),Math.max(W,H)*.62,s),h=Math.hypot(d[0],d[2]),R=[d[2]/h,0,-d[0]/h],U=[-d[1]*d[0]/h,h,-d[1]*d[2]/h];
  const P=(x,y,z)=>{const a=x-p[0],b=y-p[1],c=z-p[2],w=a*d[0]+b*d[1]+c*d[2];return w<.35?null:[fx+(a*R[0]+c*R[2])/w*f,fy-(a*U[0]+b*U[1]+c*U[2])/w*f,w];};
  const line=(A,B,col,o,w)=>{if(!A||!B||o<=.01)return;g.globalAlpha=o;g.strokeStyle=col;g.lineWidth=w;g.beginPath();g.moveTo(A[0],A[1]);g.lineTo(B[0],B[1]);g.stroke();};
  const face=(q,col,o)=>{if(q.some(v=>!v))return;g.globalAlpha=o;g.fillStyle=col;g.beginPath();q.forEach((v,i)=>i?g.lineTo(v[0],v[1]):g.moveTo(v[0],v[1]));g.closePath();g.fill();};
  const fade=(w,z)=>cl(1.25-w/mix(64,38,s))*a*mix(cl((z-mid+13)/7),1,s);
  for(let z=0;z<=n;z+=2){const A=P(-3.9,-.4,z),B=P(mix(-2.5,3.9,s),-.4,z);if(A)line(A,B,'#2f86ad',.5*fade(A[2],z),1);}
  const list=[];for(let i=0;i<n;i++)for(const sd of s>.05?[-1,1]:[-1])list.push([i,sd]);
  const dist=([i,sd])=>Math.hypot(sd*3.2-p[0],i+.5-p[2]);list.sort((a,b)=>dist(b)-dist(a));
  for(const [i,sd] of list){const k=C[i],x=sd*3.2,z=i+.5,t1=Math.max(k.o,k.c,Math.min(k.o,k.c)+.16),b1=Math.min(k.o,k.c),c=P(x,(t1+b1)/2,z);if(!c)continue;const o=fade(c[2],z)*(sd>0?cl(s*1.6-.3):1);if(o<.02)continue;
   const grow=still||t>0?1:out(cl((now-seen)/900-i*.03)),v=y=>mix(4,y,grow),T=v(t1),B=v(b1),e=.34,near=p[2]<z?z-e:z+e,side=p[0]>x?x+e:x-e,lit=k.up?'#9be9ff':'#2c7ea6';
   line(P(x,v(k.h),z),P(x,v(k.l),z),lit,o*.9,cl(f*.05/c[2],1,5));
   face([P(side,B,z-e),P(side,T,z-e),P(side,T,z+e),P(side,B,z+e)],k.up?'#48b6e6':'#154e6d',o);
   face([P(x-e,B,near),P(x-e,T,near),P(x+e,T,near),P(x+e,B,near)],lit,o);
   if(p[1]>T)face([P(x-e,T,z-e),P(x+e,T,z-e),P(x+e,T,z+e),P(x-e,T,z+e)],k.up?'#e6f9ff':'#57a9cd',o);}
  if(C.last!=null&&t>0){const q=seg(t,.46,.6)*(1-seg(t,.8,.93)),z=Math.max(4,n+2-p[2]);if(q>0){g.globalAlpha=q*a;g.textAlign='center';const k=cl(26/z,1,3.4);g.fillStyle='#fff';g.font=`300 ${Math.round(30*k)}px "Saira Semi Condensed","Segoe UI",sans-serif`;g.fillText('$'+C.last.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}),fx,fy);g.fillStyle='#84b4c9';g.font=`400 ${Math.round(15*k)}px "Saira Semi Condensed","Segoe UI",sans-serif`;g.fillText(src.name(),fx,fy-34*k);}}
  const l=seg(t,.66,.86);if(l>0){const w=W*out(l),o=(1-seg(t,.86,1))*a,q=g.createLinearGradient(fx-w/2,0,fx+w/2,0);q.addColorStop(0,'#5fd6ff00');q.addColorStop(.5,'#fff');q.addColorStop(1,'#5fd6ff00');g.globalAlpha=o;g.fillStyle=q;g.fillRect(fx-w/2,fy+18-1.5,w,3);}
 }

 /* ---- the ball of light that becomes a list ---- */
 const M=innerWidth<1000?460:720,ROWS=9,LEN=[.62,.84,.5,.74,.9,.56,.8,.44,.68],B=[...Array(M)].map((_,i)=>{const y=1-2*(i+.5)/M,r=Math.sqrt(1-y*y),a=i*2.39996,row=i%ROWS,c=Math.floor(i/ROWS),m=Math.floor(M/ROWS);return {x:Math.cos(a)*r,y,z:Math.sin(a)*r,row,dot:c<7,k:c<7?c/7*6.283:(c-7)/(m-7),j:(i*.618)%1};});
 function ball(r,t,a,now){const s=io(seg(t,0,.34)),rad=mix(Math.min(r.w,r.h)*.36,Math.min(W,H)*.34,s)*(1+.10*Math.sin(seg(t,.2,.4)*Math.PI)),cx=mix(r.x+r.w/2,W/2,s),cy=mix(r.y+r.h/2,H*.46,s),T=still?0:now/1000,ca=Math.cos(T*.45+s*2.2),sa=Math.sin(T*.45+s*2.2);
  const X0=W<1000?28:W*.14,XW=W<1000?W-56:W*.72,Y0=H*.19,DY=H*.6/(ROWS-1),grow=still||t>0?1:out(cl((now-seen)/1000)),end=1-seg(t,.84,1);
  if(t<.5){const q=g.createRadialGradient(cx,cy,0,cx,cy,rad*1.5);q.addColorStop(0,'#5fd6ff55');q.addColorStop(.6,'#2a86ad1c');q.addColorStop(1,'#2a86ad00');g.globalAlpha=a*grow*(1-seg(t,.3,.5));g.fillStyle=q;g.fillRect(cx-rad*1.5,cy-rad*1.5,rad*3,rad*3);}
  for(const p of B){const w=1+.07*Math.sin(p.y*7-T*2.4)+.03*Math.sin(p.x*9+T*1.7),x=(p.x*ca-p.z*sa)*w,z=(p.x*sa+p.z*ca)*w,y=p.y*w,k=1/(1.9-z*.55)*1.9;let px=cx+x*rad*k*grow,py=cy+y*rad*k*grow,o=(.28+.72*(z+1)/2)*a*grow,d=mix(1.3,2.9,(z+1)/2)*mix(Math.min(1,rad/90+.35),1,s);
   const u=io(seg(t,.36+p.row*.022+p.j*.06,.62+p.row*.022+p.j*.06));if(u>0){const tx=p.dot?X0+Math.cos(p.k)*6:X0+26+p.k*(XW-26)*LEN[p.row],ty=Y0+p.row*DY+(p.dot?Math.sin(p.k)*6:0),b=Math.sin(u*Math.PI)*(p.j-.5)*120;px=mix(px,tx,u)+b;py=mix(py,ty,u)-Math.abs(b)*.5;o=mix(o,.95*a,u);d=mix(d,2,u);}
   g.globalAlpha=o*end;g.fillStyle=p.dot&&u>.5?'#fff':p.j>.82?'#fff':'#7fdcff';g.beginPath();g.arc(px,py,d,0,6.3);g.fill();}
  for(let i=0;i<ROWS;i++){const l=seg(t,.64+i*.018,.8+i*.018);if(l>0){g.globalAlpha=.8*a*end;g.fillStyle='#c9f1ff';g.fillRect(X0+26,Y0+i*DY-1,(XW-26)*LEN[i]*out(l),2);}}
  const v=seg(t,.02,.4);if(v>0&&v<1)for(let i=0;i<3;i++){const q=cl(v*1.5-i*.22);if(q>0&&q<1){g.globalAlpha=(1-q)*.7*a;g.strokeStyle='#7fdcff';g.lineWidth=1.5;g.beginPath();g.arc(cx,cy,rad*(1+out(q)*1.5),0,6.3);g.stroke();}}}

 const into=(r,c,q)=>({x:mix(r.x,c.x-r.w*.05,q),y:mix(r.y,c.y-r.h*.05,q),w:mix(r.w,r.w*.1,q),h:mix(r.h,r.h*.1,q)});
 function frame(now){raf=0;if(!src)return;if(!seen)seen=now;g.clearRect(0,0,W,H);const r=src.rect;let T=1,A=1,t=0;
  if(act){if(!act.t0)act.t0=now;t=cl((now-act.t0)/act.ms);if(!act.came&&t>=act.at){act.came=true;act.arrive&&act.arrive();}}
  const o=act?1-seg((now-act.t0)/1000,0,.28):1,k=act&&act.v;
  if(k==='deck'){const q=Math.pow(seg(t,0,.85),2.2),al=1-seg(t,.7,1);street(into(r.crew,r.core,q),0,al,now);ball(into(r.home,r.core,q),0,al,now);}
  else{if(k==='crew'){ball(r.home,0,o,now);street(r.crew,t,1-seg(t,.9,1),now);}else if(k==='home'){street(r.crew,0,o,now);ball(r.home,t,1,now);}else{street(r.crew,0,1,now);ball(r.home,0,1,now);}}
  g.globalAlpha=1;
  if(act&&t>=1){const e=act.end;stop();return e();}
  if(!still)raf=requestAnimationFrame(frame);}
 function stop(){if(raf)cancelAnimationFrame(raf);raf=0;src=act=null;seen=0;cv.hidden=true;}
 const again=()=>{if(src){size();if(!act)src.rect=src.measure();if(!raf)raf=requestAnimationFrame(frame);}};addEventListener('resize',again);
 return {show(o){stop();cv.hidden=false;src=o;size();src.rect=o.measure();C=[];key='';raf=requestAnimationFrame(frame);},again,stop,
  run(v,arrive){return new Promise(end=>{if(still||!src){stop();arrive&&arrive();return end();}act={v,arrive,end,at:v==='crew'?.74:v==='home'?.78:2,ms:v==='deck'?620:v==='crew'?2300:2200};if(!raf)raf=requestAnimationFrame(frame);});}};
})();
