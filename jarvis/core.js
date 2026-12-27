/* The core: rings of light at different depths, drawn on the graphics card. CORE.set({boot, energy}) drives it. */
window.CORE=(()=>{
const cv=document.getElementById('gl'),S={boot:0,energy:0,e:0,mx:0,my:0,tx:0,ty:0,on:true};
const gl=cv.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:true,powerPreference:'low-power'});
const api={set:o=>Object.assign(S,o),S};if(!gl)return api;
const FS=`precision highp float;
uniform vec2 R;uniform float T,B,E;uniform vec2 M;
const float TAU=6.2831853;float px;
mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1,0,0,0,c,s,0,-s,c);}
mat3 ry(float a){float c=cos(a),s=sin(a);return mat3(c,0,-s,0,1,0,s,0,c);}
mat3 rz(float a){float c=cos(a),s=sin(a);return mat3(c,s,0,-s,c,0,0,0,1);}
float h(float n){return fract(sin(n*127.1)*43758.5);}
float ln(float r,float q,float w){return smoothstep(w+px,w,abs(r-q));}
float gw(float r,float q,float k){return exp(-abs(r-q)*k);}
float seg(float a,float n,float d){float f=fract(a/TAU*n),s=n*px*.35;return smoothstep(0.,s,f)*smoothstep(d,d-s,f);}
float bd(float r,float a,float b){return smoothstep(a-px,a,r)*smoothstep(b+px,b,r);}
vec2 hit(vec3 o,vec3 d,mat3 m,float z){vec3 n=m*vec3(0,0,1),c=n*z;vec3 p=o+d*(dot(c-o,n)/dot(d,n))-c;p=p*m;return vec2(length(p.xy),atan(p.y,p.x)+TAU*.5);}
float st(float i){return smoothstep(i*.085,i*.085+.32,B);}
float sweep(float a,float s){return step(mod(a,TAU)/TAU,s);}
void main(){
 vec2 u=(gl_FragCoord.xy*2.-R)/R.y*1.28;px=2.6/R.y;
 vec3 o=vec3(0,0,4.2),d=normalize(vec3(u,-4.2));
 mat3 m=ry(M.x)*rx(M.y);float I=0.,W=0.,s,r,a;vec2 q;
 // back plate
 s=st(0.);q=hit(o,d,m,-.55);r=q.x;a=q.y+T*.03;
 I+=s*(.10*ln(r,.98,.0012)+.22*bd(r,.90,.965)*seg(a,120.,.22)*sweep(a,s)+.13*bd(r,.70,.86)*seg(a,6.,.62)*(.35+.65*seg(a,150.,.5)));
 I+=s*.05*exp(-r*2.2);
 // wide broken band
 s=st(1.);q=hit(o,d,m,-.32);r=q.x/mix(.7,1.,s);a=q.y-T*.09;
 I+=s*(.34*bd(r,.735,.79)*seg(a,3.,.72)*(.55+.45*seg(a,90.,.55))+.55*ln(r,.80,.002)*seg(a+.3,3.,.5)+.10*gw(r,.77,26.));
 // fine ring with travelling marks
 s=st(2.);q=hit(o,d,m,-.12);r=q.x/mix(.6,1.,s);a=q.y+T*.16;
 I+=s*(.55*ln(r,.665,.0016)*sweep(a,s)+.5*bd(r,.672,.695)*seg(a,180.,.28)+.95*bd(r,.655,.70)*seg(a,4.,.035)+.12*gw(r,.665,34.));
 W+=s*.8*ln(r,.665,.003)*pow(max(0.,cos(a*.5-T*.55)),60.);
 // coil ring: ten segments, like the reactor
 s=st(3.);q=hit(o,d,m,.06);r=q.x/mix(.5,1.,s);a=q.y-T*.05;
 {float f=abs(fract(a/TAU*10.)-.5)*2.,k=smoothstep(.80,.80-px*7.,f),e=bd(r,.485,.575);
  I+=s*k*e*(.42+.5*E)*(.5+.5*seg(a,200.,.62));I+=s*(.7+E)*k*(ln(r,.578,.003)+ln(r,.482,.0022));I+=s*(.16+.3*E)*gw(r,.53,17.);
  W+=s*k*(.22+.7*E)*ln(r,.578,.0022);}
 // voice ring: ripples while Jarvis thinks or speaks
 s=st(4.);q=hit(o,d,m,.2);a=q.y;r=q.x/mix(.4,1.,s);
 {float v=.5+.5*sin(a*9.+T*5.)*sin(a*5.-T*3.7);float w=.435+E*.030*v*sin(a*46.+T*13.);
  I+=s*(.85*ln(r,w,.0018)+.2*gw(r,w,42.));I+=s*.35*bd(r,.40,.415)*seg(a-T*.22,72.,.45)*seg(a+T*.3,2.,.7);}
 // gyroscope rings, turning in space
 for(int i=0;i<3;i++){float k=float(i);s=st(5.+k*.7);mat3 g=m*rz(T*.05*(1.+k)+k*2.1)*rx(1.12+.22*sin(T*.21+k*1.7))*ry(T*(.10+.035*k)*(mod(k,2.)*2.-1.));
  q=hit(o,d,g,0.);r=q.x;a=q.y+T*.2;float z=.90-.075*k;
  I+=s*(.5*ln(r,z,.0016)*(.35+.65*seg(a,2.,.6))+.4*bd(r,z-.028,z-.008)*seg(a,64.,.3)*seg(a+1.,2.,.45)+.07*gw(r,z,40.));}
 float c=length(u);
 I+=B*(.16+.16*E)*exp(-c*c*6.);
 float fl=smoothstep(.0,.05,B)*(1.-smoothstep(.05,.42,B));W+=fl*(1.6*exp(-c*c*90.)+.5*exp(-abs(u.y)*70.)*exp(-abs(u.x)*1.6));
 float dim=smoothstep(.10,.40,c)*.75+.25;
 vec3 col=vec3(.16,.66,1.)*I*dim+vec3(.10,.30,.36)*I*I*dim+vec3(.75,.95,1.)*W;
 col*=.97+.03*sin(T*31.)*h(floor(T*9.));col+=(h(dot(gl_FragCoord.xy,vec2(.013,.77))+T)-.5)*.012*B;
 col=1.-exp(-col*1.9);float al=max(col.r,max(col.g,col.b));gl_FragColor=vec4(col,al);}`;
const VS='attribute vec2 p;void main(){gl_Position=vec4(p,0,1);}';
/* the particle shell: a sphere of points joined by faint lines */
const PV=`attribute vec4 p;uniform float T,B,E,D;uniform vec2 M;varying float v;
void main(){vec3 q=p.xyz;float w=sin(q.x*7.+T*1.3)*sin(q.y*6.-T)*sin(q.z*8.+T*.7);q*=.62+w*(.018+.05*E);q*=mix(2.6,1.,smoothstep(.25,.85,B));
 float a=T*.11,c=cos(a),s=sin(a);q=vec3(c*q.x+s*q.z,q.y,-s*q.x+c*q.z);float t=.38+M.y;c=cos(t);s=sin(t);q=vec3(q.x,c*q.y-s*q.z,s*q.y+c*q.z);c=cos(M.x);s=sin(M.x);q=vec3(c*q.x+s*q.z,q.y,-s*q.x+c*q.z);
 float k=4.2/(4.2-q.z);gl_Position=vec4(q.xy*k/1.28,0,1);v=smoothstep(-.7,.7,q.z)*smoothstep(.25,.8,B)*p.w;gl_PointSize=D*(1.1+2.0*p.w)*(.6+.8*smoothstep(-.6,.6,q.z));}`;
const PF=`precision mediump float;varying float v;uniform float L;void main(){float g=L>.5?.17:smoothstep(.5,.05,length(gl_PointCoord-.5));float i=g*(.12+.88*v);gl_FragColor=vec4(vec3(.35,.80,1.)*i,i*.6);}`;
const prog=(v,f)=>{const p=gl.createProgram();for(const [t,s] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(x));gl.attachShader(p,x);}gl.linkProgram(p);const u={};for(const n of ['R','T','B','E','M','D','L'])u[n]=gl.getUniformLocation(p,n);return {p,u};};
let A,P,bufs,N=760,NL;
function init(){A=prog(VS,FS);P=prog(PV,PF);
 const pts=[],xyz=[];for(let i=0;i<N;i++){const y=1-2*(i+.5)/N,r=Math.sqrt(1-y*y),t=i*2.39996323;xyz.push([Math.cos(t)*r,y,Math.sin(t)*r]);pts.push(...xyz[i],((i*7919)%101)/101);}
 const lines=[];for(let i=0;i<N;i+=2)for(const j of [i+21,i+34]){if(j<N&&(i*31+j)%3){lines.push(...xyz[i],.8,...xyz[j],.4);}}NL=lines.length/4;
 const b=d=>{const x=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,x);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(d),gl.STATIC_DRAW);return x;};
 bufs={q:b([-1,-1,3,-1,-1,3]),p:b(pts),l:b(lines)};gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);}
const use=(o,b,n)=>{gl.useProgram(o.p);gl.bindBuffer(gl.ARRAY_BUFFER,b);const l=gl.getAttribLocation(o.p,'p');gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,0,0);};
let dpr=Math.min(devicePixelRatio||1,1.5),t0=performance.now(),last=0,slow=0,raf=0;
function size(){const w=cv.clientWidth*dpr|0;if(w&&(cv.width!==w)){cv.width=cv.height=w;}}
function draw(now){const T=(now-t0)/1000+20;size();if(!cv.width)return;
 S.e+=(S.energy-S.e)*.07;S.mx+=(S.tx-S.mx)*.05;S.my+=(S.ty-S.my)*.05;
 const mx=S.mx*.22+Math.sin(T*.23)*.07,my=S.my*.18+Math.cos(T*.19)*.06;
 gl.viewport(0,0,cv.width,cv.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
 const un=o=>{gl.uniform2f(o.u.R,cv.width,cv.height);gl.uniform1f(o.u.T,T);gl.uniform1f(o.u.B,S.boot);gl.uniform1f(o.u.E,S.e);gl.uniform2f(o.u.M,mx,my);gl.uniform1f(o.u.D,dpr*Math.max(.8,cv.clientWidth/760));};
 use(A,bufs.q,2);un(A);gl.drawArrays(gl.TRIANGLES,0,3);
 use(P,bufs.l,4);un(P);gl.uniform1f(P.u.L,1);gl.drawArrays(gl.LINES,0,NL);
 use(P,bufs.p,4);un(P);gl.uniform1f(P.u.L,0);gl.drawArrays(gl.POINTS,0,N);}
const still=matchMedia('(prefers-reduced-motion:reduce)');
function loop(now){raf=0;if(!S.on||document.hidden)return;
 if(now-last>=(S.boot<1?0:30)){const g=now-last;last=now;draw(now);
  slow=g>55&&g<400?slow+1:Math.max(0,slow-1);if(slow>40&&dpr>.75){dpr*=.75;slow=0;}} // a slow graphics card gets fewer pixels, not a slow app
 if(!(still.matches&&S.boot>=1))raf=requestAnimationFrame(loop);}
const wake=()=>{if(!raf&&S.on&&!document.hidden)raf=requestAnimationFrame(loop);};
try{init();}catch(e){console.error(e);return api;}
addEventListener('pointermove',e=>{S.tx=e.clientX/innerWidth*2-1;S.ty=e.clientY/innerHeight*2-1;},{passive:true});
document.addEventListener('visibilitychange',wake);addEventListener('resize',wake);
cv.addEventListener('webglcontextlost',e=>{e.preventDefault();cancelAnimationFrame(raf);raf=1;});cv.addEventListener('webglcontextrestored',()=>{init();raf=0;wake();});
wake();api.set=o=>{Object.assign(S,o);wake();};return api;})();
