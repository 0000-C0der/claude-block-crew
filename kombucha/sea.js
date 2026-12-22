// Living liquid, drawn on the graphics card. One Sea per canvas.
// Everything a caller animates sits in sea.v; draw() only reads it.
class Sea{
constructor(canvas){this.el=canvas;this.q=.8;this.slow=0;this.n=0;this.last=0;this.flow=Math.random()*60;this.rise=Math.random()*60;
this.v={c:[.4,.2,.1],c2:[.4,.2,.1],split:0,density:.5,rush:0,zoom:1,rays:1,box:null,rad:0,wob:0,shade:0};
this.p={x:.5,y:.5,tx:.5,ty:.5,f:0};
const gl=this.gl=canvas.getContext('webgl',{antialias:false,alpha:true,premultipliedAlpha:true,powerPreference:'high-performance'});if(!gl)return;
const pr=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'],[gl.FRAGMENT_SHADER,Sea.src]]){const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))console.warn(gl.getShaderInfoLog(o));gl.attachShader(pr,o)}
gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS)){this.gl=null;return}
gl.useProgram(pr);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
const a=gl.getAttribLocation(pr,'a');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
this.u={};for(const k of['r','t','tb','c','c2','sp','den','z','ray','b','rad','wob','sh','m'])this.u[k]=gl.getUniformLocation(pr,k);
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.gl=null});this.draw(0,2,2)}
stir(e){const b=this.el.getBoundingClientRect();if(!b.width)return;const x=(e.clientX-b.left)/b.width,y=1-(e.clientY-b.top)/b.height;this.p.f=Math.min(1,this.p.f+Math.hypot(x-this.p.tx,y-this.p.ty)*3);this.p.tx=x;this.p.ty=y}
draw(now,w=this.el.clientWidth,h=this.el.clientHeight){const gl=this.gl;if(!gl||!w||!h)return;const v=this.v,u=this.u,p=this.p;
const gap=this.last?now-this.last:16;this.last=now;const dt=Math.min(.05,gap/1000);
// keep it fluid: trade pixels for frame rate, slowly and only when needed
if(gap<250&&w>2){this.slow+=gap;if(++this.n===24){const m=this.slow/24;if(m>21&&this.q>.35)this.q*=.82;else if(m<12.5&&this.q<1.25)this.q*=1.08;this.n=this.slow=0}}
const q=Math.min(this.q,devicePixelRatio||1,Math.sqrt(1.7e6/(w*h))),W=Math.max(1,Math.round(w*q)),H=Math.max(1,Math.round(h*q));
if(this.el.width!==W||this.el.height!==H){this.el.width=W;this.el.height=H;gl.viewport(0,0,W,H)}
this.flow+=dt*(1+v.rush*3.5);this.rise+=dt*(1+v.rush*11);
const e=1-Math.exp(-dt*7);p.x+=(p.tx-p.x)*e;p.y+=(p.ty-p.y)*e;p.f*=Math.exp(-dt*1.4);
gl.uniform2f(u.r,W,H);gl.uniform1f(u.t,this.flow);gl.uniform1f(u.tb,this.rise);gl.uniform3f(u.c,...v.c);gl.uniform3f(u.c2,...v.c2);gl.uniform1f(u.sp,v.split);gl.uniform1f(u.den,v.density);gl.uniform1f(u.z,v.zoom);gl.uniform1f(u.ray,v.rays);
gl.uniform3f(u.m,p.x*W/H,p.y,p.f);const b=v.box;gl.uniform4f(u.b,...(b?[b[0]*q,H-b[1]*q,b[2]*q,b[3]*q]:[0,0,-1,-1]));gl.uniform1f(u.rad,v.rad*q);gl.uniform1f(u.wob,v.wob);gl.uniform1f(u.sh,v.shade);
gl.drawArrays(gl.TRIANGLES,0,3)}
}
Sea.src=`
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 r;uniform float t,tb,sp,den,z,ray,rad,wob,sh;uniform vec3 c,c2,m;uniform vec4 b;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return v;}
void main(){
vec2 px=gl_FragCoord.xy,u=px/r;float A=r.x/r.y,al=1.,ed=9.;
if(b.z>=0.){ // opening: a rounded shape with a living, wobbling edge
 vec2 q=abs(px-b.xy)-b.zw+rad;float d=length(max(q,0.))+min(max(q.x,q.y),0.)-rad;vec2 o=px/r.y;
 d+=wob*r.y*((n(o*4.+vec2(0,t*1.6))-.5)*.20+(n(o*11.-vec2(t*2.1,0))-.5)*.06);
 al=smoothstep(1.,-1.,d);ed=-d/r.y;
 if(al<=0.){gl_FragColor=vec4(0,0,0,sh*exp(-d/(r.y*.05)));return;}}
vec2 P=vec2(u.x*A,u.y),off=vec2(0);float rim=0.,hi=0.,bo=0.;
for(int l=0;l<5;l++){float L=float(l),s=3.2+L*3.6;vec2 g=P*s;float i=floor(g.x),a=h(vec2(i,L+3.)),e=h(vec2(i+9.,L)),on=step(h(vec2(i+4.,L+7.)),den);
 float y=(fract(e*7.+tb*(.045+.06*a)*(1.25-L*.12))*1.36-.18)*s,R=(.05+.15*a*a)*(1.+.12*L);
 vec2 d=vec2(fract(g.x)-.5-.2*sin(tb*1.1+a*40.),g.y-y);float w=.09*sin(tb*4.+a*30.);d*=vec2(1.+w,1.-w);
 float k=length(d)/R,in_=smoothstep(1.02,.97,k)*on;
 off-=d/s*in_*(1.-.75*k*k)*1.5;
 rim+=on*smoothstep(.5,.97,k)*smoothstep(1.05,.98,k)*(.55+.45*d.y/R)*(1.-L*.11);
 hi+=on*(smoothstep(.30,.0,length(d/R-vec2(-.36,.42)))+.45*smoothstep(.22,.0,length(d/R-vec2(.36,-.46))));bo+=in_;}
if(ed<.12)off+=vec2(.05)*(1.-ed/.12)*wob; // the edge bends what lies behind it
vec2 dm=P-m.xy;float sw=exp(-dot(dm,dm)*13.)*m.z;vec2 S=P+off+vec2(-dm.y,dm.x)*sw*1.5;
vec2 p=((S-vec2(A*.5,.5))*z+vec2(A*.5,.5))*1.55;p.y-=t*.05;
vec2 q=vec2(fb(p+t*.06),fb(p+vec2(5.2,1.3)-t*.05)),w=vec2(fb(p+2.4*q+vec2(1.7,9.2)+t*.045),fb(p+2.4*q+vec2(8.3,2.8)-t*.03));
float f=fb(p+2.6*w),g=pow(1.-abs(2.*fract(f*1.5)-1.),6.);
vec3 C=mix(c,c2,sp*smoothstep(-.10,.10,u.x-.5+(w.x-.5)*.42+(q.y-.5)*.16));
vec3 k=C*(.70+.52*f+.16*u.y);
float an=(u.x-.5-.1*sin(t*.11))/(1.7-u.y),ry=smoothstep(.42,.95,n(vec2(an*8.,t*.22)))*u.y*u.y*ray;
vec3 W=mix(vec3(1),C,.12);
k+=(W-k)*(g*.12+.09*smoothstep(.45,1.25,u.y+.25*w.x)+ry*.13+sw*.10);
k+=(W-k)*clamp(rim*.36+hi*.6+bo*.035,0.,.85);
if(b.z>=0.){k+=(W-k)*(exp(-max(ed,0.)/.006)*.55+exp(-max(ed,0.)/.05)*.16)*min(1.,wob*3.);}
k+=(h(px+fract(t))-.5)/170.;
gl_FragColor=vec4(k*al,al);}`;
