/* The core and the space behind it, drawn on the graphics card like a game scene:
   core   an arc reactor of brushed metal, copper coils and plasma, with rings of light around it. Rendered in HDR, then bloom, lens streak, colour fringe and film tone mapping.
          On WebGL 2 the metal is real geometry (bevelled blocks, bolts, wound copper, all instanced) lit like metal: Fresnel, brushed highlights, light from the plasma. Without it the same parts are painted by the shader.
   space  the room behind everything: domain-warped fog lit by the core, light shafts, water with Fresnel reflections and caustics, glowing plants on its banks (instanced), floating dust.
   CORE.set({energy, warp, mood, on}), CORE.start(ms), CORE.pulse().
   Both run in their own threads where the browser can do that, so loading data or changing views never makes them stutter; this file is then both the page's part and the thread's. */
(()=>{
const PAGE=typeof document!=='undefined';
const TRI='attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0,1);}';
const NOISE=`float h(float n){return fract(sin(n*127.1)*43758.5);}
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float cau(vec2 u,float t){vec2 p=mod(u*6.2831853,6.2831853)-250.,i=p;float c=1.;for(int k=0;k<4;k++){float q=t*(1.-3.5/float(k+1));i=p+vec2(cos(q-i.x)+sin(q+i.y),sin(q-i.y)+cos(q+i.x));c+=1./length(vec2(p.x/(sin(i.x+q)/.005),p.y/(cos(i.y+q)/.005)));}c=1.17-pow(c*.25,1.4);return pow(abs(c),8.);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`;
/* the lamps: amber at rest, green while a trade is ahead, red while it is behind */
const lamp=m=>{const t=m<0?[1,.16,.12]:[.16,1,.45],a=Math.min(1,Math.abs(m)*2.2);return [1,.5,.15].map((x,i)=>x+(t[i]-x)*a);};
function kit(gl){
 const prog=(v,f)=>{const p=gl.createProgram();for(const [t,s] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS)&&!gl.isContextLost())throw Error(gl.getShaderInfoLog(x));gl.attachShader(p,x);}
  gl.bindAttribLocation(p,0,'p');gl.bindAttribLocation(p,1,'n');gl.bindAttribLocation(p,2,'i');gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS)&&!gl.isContextLost())throw Error(gl.getProgramInfoLog(p));const u={},n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS)||0;for(let i=0;i<n;i++){const k=gl.getActiveUniform(p,i).name;u[k]=gl.getUniformLocation(p,k);}return {p,u};};
 const buf=d=>{const x=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,x);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(d),gl.STATIC_DRAW);return x;};
 const use=(o,b,n)=>{gl.useProgram(o.p);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,n,gl.FLOAT,false,0,0);return o.u;};
 return {prog,buf,use};}
/* a slow graphics card gets fewer pixels, not a slow app; if fewer pixels don't help (a phone in low-power mode), the sharpness comes back */
function pacer(limit,low,apply){let n=0,sum=0,was=0,fixed=false,q=1;return {get q(){return q;},reset(){n=sum=0;},tick(dt){if(dt>250)return;n++;sum+=dt;if(n<50)return;const a=sum/n;n=sum=0;if(fixed&&a<limit*2.1)return;
 if(was){if(a>was*.9&&a<limit*2.1){q=Math.min(1,q/.8);fixed=true;was=0;return apply();}was=0;}
 if(a>limit&&q>low){q*=.8;was=a;apply();}}};}

/* ---------- the reactor ---------- */
function reactor(cv){
const S={boot:0,energy:0,mood:0,warp:0,on:true,tx:0,ty:0,calm:false},Q={e:0,m:0,w:0,mx:0,my:0,t:20,k:1,b0:0,bd:0};
const O={alpha:true,antialias:false,premultipliedAlpha:true,powerPreference:'high-performance'},gl2=cv.getContext('webgl2',O),gl=gl2||cv.getContext('webgl',O);if(!gl)return null;
let HDR=false,G=null,A,P,E,D,U,Z,bufs,rt=null,NL,N=900,NS=260;
const ROT=`mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1,0,0,0,c,s,0,-s,c);}
mat3 ry(float a){float c=cos(a),s=sin(a);return mat3(c,0,-s,0,1,0,s,0,c);}
mat3 rz(float a){float c=cos(a),s=sin(a);return mat3(c,s,0,-s,c,0,0,0,1);}`;
const ENV=`vec3 env(vec3 v,float g){return vec3(.62,.82,1.)*2.3/(1.+g*2.)*exp(-pow((v.y-.62)*4.2/(1.+g*3.),2.))+vec3(.12,.52,.95)*1.9/(1.+g*2.)*exp(-pow((v.x+.72)*4.6/(1.+g*3.),2.))+vec3(1.,.62,.34)*.85/(1.+g)*exp(-pow((v.x-.74)*5./(1.+g*3.),2.))*exp(-pow((v.y+.25)*2.4,2.))+vec3(.016,.030,.045)*(1.4+v.y);}`;
/* part: 0 = everything painted; 3 = around the 3D parts, in one go: the light behind them (skipped where metal covers it), the finished metal picture MT, the light in front */
const FS=part=>`precision highp float;
uniform vec2 R;uniform float T,B,E,K;uniform vec2 M;uniform mat3 MM,G0,G1,G2;${part?'uniform sampler2D MT;':''}
const float TAU=6.2831853;float px;${NOISE}
${ROT}
float ln(float r,float q,float w){return smoothstep(w+px,w,abs(r-q));}
float gw(float r,float q,float k){return exp(-abs(r-q)*k);}
float seg(float a,float n,float d){float f=fract(a/TAU*n),s=n*px*.35;return smoothstep(0.,s,f)*smoothstep(d,d-s,f);}
float bd(float r,float a,float b){return smoothstep(a-px,a,r)*smoothstep(b+px,b,r);}
vec3 hit(vec3 o,vec3 d,mat3 m,float z){vec3 n=m*vec3(0,0,1),c=n*z;vec3 w=o+d*(dot(c-o,n)/dot(d,n)),p=(w-c)*m;return vec3(length(p.xy),atan(p.y,p.x)+TAU*.5,w.z);}
float st(float i){return smoothstep(i*.085,i*.085+.32,B);}
float ease(float x){return 1.-pow(1.-x,3.);}
float sweep(float a,float s){return step(mod(a,TAU)/TAU,s);}
// a studio around the metal: a long soft light above, a cold rim from the left, a warm one from the right
${ENV}
vec3 env(vec3 v){return env(v,0.);}
// one piece of turned metal: r0..r1 with rounded edges (b), side = signed distance to its side edges, spill = plasma light falling on it
vec4 metal(vec3 q,mat3 m,vec3 d,float r0,float r1,float b,float side,float sgnA,vec3 base,float spill){
 float r=q.x,g=q.y-TAU*.5,cov=bd(r,r0,r1)*smoothstep(0.,px*1.2,side);if(cov<=0.)return vec4(0);
 vec2 er=vec2(cos(g),sin(g)),et=vec2(-er.y,er.x);
 float ei=1.-smoothstep(r0,r0+b,r),eo=smoothstep(r1-b,r1,r),es=1.-smoothstep(0.,b*.8,side);
 float br=(h(floor(r*620.))-.5)*.16+(vn(vec2(r*900.,g*3.))-.5)*.10; // turning marks
 vec3 n=normalize(vec3(er*((eo-ei)*1.15+br)+et*es*sgnA*1.1,1.));n=m*n;vec3 t=m*vec3(et,0.);
 vec3 L=normalize(vec3(.75*cos(T*.13),.62,.55+.2*sin(T*.17))),V=-d,H=normalize(L+V);
 float fr=.45+.55*pow(1.-max(0.,dot(n,V)),4.);
 float th=dot(t,H),an=pow(max(0.,1.-th*th),70.)*max(0.,dot(n,L)); // the turning light cone of lathed metal
 float th2=dot(t,normalize(vec3(-.8,-.35,.5)+V)),an2=pow(max(0.,1.-th2*th2),55.);
 vec3 c=base*(.05+.10*max(0.,dot(n,L)))+base*env(reflect(d,n))*fr*1.25+base*(an*vec3(.85,1.02,1.2)+an2*vec3(.10,.36,.62));
 c+=base*vec3(.12,.62,1.1)*spill*.8;
 c*=1.-.45*es*.5;return vec4(c*cov,cov);}
void over(inout vec4 a,vec4 b){a=vec4(b.rgb+a.rgb*(1.-b.a),b.a+a.a*(1.-b.a));}
${HDR?'vec4 enc(vec4 c){return c;}':'vec4 enc(vec4 c){return vec4(c.rgb/(1.+max(c.r,max(c.g,c.b))),c.a);}'}
void main(){
 vec2 u=(gl_FragCoord.xy*2.-R)/R.y*1.28;px=2.6/R.y;
 vec3 o=vec3(0,0,4.2),d=normalize(vec3(u,-4.2));float c=length(u);
 mat3 m=MM;float I=0.,W=0.,s,r,a,e;vec3 q;vec4 col=vec4(0);
 float hum=.86+.14*sin(T*2.1)*sin(T*1.3+1.),pw=(.55+.75*E)*hum;
 const vec3 ICE=vec3(.13,.62,1.),HOT=vec3(.62,.93,1.);
 ${part?'vec4 mt=texture2D(MT,gl_FragCoord.xy/R);bool open=mt.a<.998;if(open){':''}/* ---- behind the reactor: rings of light ---- */
 s=st(0.);q=hit(o,d,m,-.55);r=q.x;a=q.y+T*.03;
 I+=s*(.12*ln(r,.99,.0012)+.20*bd(r,.915,.965)*seg(a,120.,.22)*sweep(a,s)+.10*bd(r,.76,.89)*seg(a,6.,.62)*(.35+.65*seg(a,150.,.5)));
 s=st(1.6);q=hit(o,d,m,-.40);r=q.x;a=q.y+T*.055;
 {float n=180.,k=mod(floor(a/TAU*n),n);I+=s*.42*bd(r,.846,.856)*seg(a,n,.6)*step(.48,h(k+3.));
  float b=q.y-T*.075,k2=mod(floor(b/TAU*n),n);I+=s*.30*bd(r,.862,.869)*seg(b,n,.55)*step(.55,h(k2+71.));I+=s*.16*ln(r,.876,.001);}
 s=st(1.);q=hit(o,d,m,-.30);r=q.x/mix(.7,1.,s);a=q.y-T*.09;
 I+=s*(.46*bd(r,.775,.818)*seg(a,3.,.72)*(.5+.5*seg(a,90.,.55))+.9*ln(r,.828,.002)*seg(a+.3,3.,.5)+.10*gw(r,.80,26.));
 s=st(4.4);q=hit(o,d,m,-.14);r=q.x;a=q.y+T*.045;
 {float n=96.,k=mod(floor(a/TAU*n),n),l=.008+.030*(.30+E)*(.5+.5*sin(T*2.3+h(k)*TAU))*(.5+.5*sin(k*.41-T*1.7));
  I+=s*seg(a,n,.42)*bd(r,.728,.732+l)*(.7+1.1*E);I+=s*.3*ln(r,.724,.0011);}
 ${part?'}':''}/* gyroscope rings pass behind and in front */
 float Ib=0.,If=0.,Wb=0.,Wf=0.;
 for(int i=0;i<3;i++){float k=float(i);s=st(5.+k*.7);mat3 g=i==0?G0:i==1?G1:G2;
  q=hit(o,d,g,0.);r=q.x;a=q.y+T*.2;float z=.93-.07*k;
  float l=s*(.75*ln(r,z,.0018)*(.35+.65*seg(a,2.,.6))+.42*bd(r,z-.026,z-.009)*seg(a,64.,.3)*seg(a+1.,2.,.45)+.05*gw(r,z,40.));
  float hd=pow(max(0.,cos(a*.5-T*(.5+.13*k)-k*2.)),90.),wt=s*(2.4*ln(r,z,.004)+.34*gw(r,z,75.))*hd,fz=smoothstep(-.03,.03,q.z);
  Ib+=l*(1.-fz)*.6;If+=l*fz;Wb+=wt*(1.-fz)*.6;Wf+=wt*fz;}
 col.rgb+=ICE*(I+Ib)+HOT*Wb;
 /* ---- the machine: each part flies in and locks ---- */
 float sp=pw*st(3.); // plasma light on the metal
 ${part?'':`// outer housing: gunmetal, ten panels, bolts
 s=ease(st(2.));q=hit(o,d,m,-.10-(1.-s)*1.1);q.x/=mix(1.35,1.,s);r=q.x;a=q.y+(1.-s)*1.6;
 {float n=10.,f=abs(fract(a/TAU*n)-.5)*2.,side=(1.-f)*r*TAU/n*.5-.004,dir=fract(a/TAU*n)<.5?-1.:1.;
  vec4 h1=metal(q,m,d,.605,.705,.012,side,dir,vec3(.15,.19,.235),.8*sp*gw(r,.60,20.));
  float en=bd(r,.672,.690)*seg(a+T*0.,150.,.35);h1.rgb*=1.-.55*en;h1.rgb*=1.-.6*ln(r,.660,.0016); // engraved scale
  {float ba=(fract(a/TAU*20.)-.5)*TAU/20.*r;vec2 bp=vec2(r-.632,ba);float bl=length(bp);float bo=smoothstep(.0115,.0095,bl);h1.rgb=mix(h1.rgb,vec3(.22,.27,.33)*(.10+1.0*smoothstep(.2,1.,dot(normalize(vec3(bp*90.,1.)),normalize(vec3(.5,.5,.7))))),bo*h1.a);h1.rgb*=1.-.7*ln(bl,.0125,.0015)*h1.a;}
  h1.rgb+=h1.a*ICE*1.6*bd(r,.645,.6505)*seg(a+T*.10,5.,.42)*(.5+pw); // light channel
  over(col,h1*s);}
 `}${part?'if(open)':''}{// plasma chamber
 s=st(3.);q=hit(o,d,m,.0);r=q.x;a=q.y-T*.05;
 {float in_=bd(r,.470,.606);over(col,vec4(vec3(.004,.012,.02),1.)*in_*s);
  float n=10.,f=abs(fract(a/TAU*n)-.5)*2.;float sw=vn(vec2(a*7.+T*.6,r*30.-T*1.8))*.6+vn(vec2(a*19.-T*1.1,r*60.+T))*.4;
  float core=exp(-pow((r-.540)*24.,2.));
  col.rgb+=s*in_*(ICE*(.35+1.6*sw)*core*1.45+HOT*pow(core,5.)*(.3+1.5*sw)*1.25)*(.35+pw);
  col.rgb+=s*ICE*(.20+.30*E)*gw(r,.54,13.)*hum;}
 }${part?'over(col,mt);':`// coils: metal cores with copper windings, in front of the plasma
 s=ease(st(3.6));q=hit(o,d,m,.05+(1.-s)*1.0);r=q.x;a=q.y-T*.05-(1.-s)*2.2;
 {float n=10.,x=fract(a/TAU*n)-.5,wd=r*TAU/n*.5,side=.055-abs(x)*wd*2.,dir=x<0.?-1.:1.;
  vec4 k=metal(q,m,d,.478,.598,.010,side,dir,vec3(.13,.155,.19),.9*sp*(1.-smoothstep(0.,.03,side)));
  float wr=smoothstep(.0,.004,side-.007)*bd(r,.496,.580),cw=fract((r-.496)/.0084),rd=sin(cw*3.1416); // eleven turns of wire
  vec3 cn=m*normalize(vec3(vec2(cos(q.y-3.14159),sin(q.y-3.14159))*(cw-.5)*2.4,1.));
  vec3 cu=vec3(1.,.42,.17)*(.05+.60*rd*(.25+.75*max(0.,dot(cn,normalize(vec3(.4,.8,.6))))))+vec3(1.,.62,.36)*env(reflect(d,cn))*.24*rd;
  cu+=vec3(.20,.70,1.1)*sp*.30*(1.-smoothstep(0.,.026,side))*rd;
  k.rgb=mix(k.rgb,cu*k.a,wr);over(col,k*s);}
 // inner bezel
 s=ease(st(4.));q=hit(o,d,m,.15+(1.-s)*1.4);r=q.x/mix(.6,1.,s);q.x=r;a=q.y+T*.02;
 {vec4 k=metal(q,m,d,.424,.482,.013,1.,1.,vec3(.19,.235,.285),.9*sp*gw(r,.482,26.));
  k.rgb*=1.-.6*bd(r,.446,.458)*seg(a,120.,.4);over(col,k*s);}`}
 s=st(4.);q=hit(o,d,m,.15);r=q.x;{
  float v=.5+.5*sin(q.y*9.+T*5.)*sin(q.y*5.-T*3.7),w=.418+E*.012*v*sin(q.y*46.+T*13.);col.rgb+=s*(HOT*1.5*ln(r,w,.0016)+ICE*.30*gw(r,w,46.))*(.6+E);}
 // the lens: dark glass with a soft reflection, so the clock stays readable
 s=st(4.6);q=hit(o,d,m,.20);r=q.x;
 {float in_=smoothstep(.416+px,.416,r);vec3 n=m*normalize(vec3(vec2(cos(q.y-3.14159),sin(q.y-3.14159))*r*1.35,1.));float f=pow(clamp(r/.416,0.,1.),5.);
  vec4 g=vec4(vec3(.003,.012,.022)*(1.+2.*f),.80)*in_;g.rgb+=in_*(env(reflect(d,n))*(.028+.30*f)+ICE*.30*f*pw);over(col,g*s);
  a=q.y+T*.12;float i2=.75*bd(r,.352,.362)*seg(a,3.,.36)+.6*ln(r,.376,.0014)*seg(a+.5,3.,.72)+.30*bd(r,.384,.394)*seg(q.y-T*.05,120.,.3);
  col.rgb+=s*(ICE*i2+HOT*1.2*bd(r,.350,.364)*seg(a,3.,.03));}
 if(q.x>.12&&q.x<.418){vec2 cp=vec2(cos(q.y),sin(q.y))*q.x;float cg=cau(cp*1.7+vec2(T*.02,0.),T*.55);col.rgb+=s*ICE*cg*smoothstep(.12,.40,q.x)*smoothstep(.418,.40,q.x)*(.30+.7*E);} // the plasma's light, bent by the glass
 col.rgb+=ICE*If+HOT*Wf;
 /* ---- light in the air ---- */
 {float a2=atan(u.y,u.x),ry1=vn(vec2(a2*5.+T*.10,T*.12))*vn(vec2(a2*11.-T*.16,3.));col.rgb+=ICE*B*(.16+.45*E)*ry1*exp(-abs(c-.55)*3.2)*smoothstep(.30,.6,c);}
 if(K>0.){float w=K*1.34,f=(1.-K)*(1.-K);col.rgb+=HOT*f*(2.2*exp(-abs(c-w)*46.)+.35*exp(-abs(c-w)*9.));}
 float fl=smoothstep(.0,.05,B)*(1.-smoothstep(.05,.42,B));col.rgb+=HOT*fl*(3.5*exp(-c*c*90.)+1.1*exp(-abs(u.y)*70.)*exp(-abs(u.x)*1.6));
 col*=smoothstep(1.27,1.08,c);gl_FragColor=enc(col);}`;
const PV=`attribute vec4 p;uniform float T,B,E,D;uniform vec2 M;varying float v;
void main(){vec3 q=p.xyz;float w=sin(q.x*7.+T*1.3)*sin(q.y*6.-T)*sin(q.z*8.+T*.7);q*=.345+w*(.012+.03*E);q*=mix(3.,1.,smoothstep(.25,.85,B));
 float a=T*.11,c=cos(a),s=sin(a);q=vec3(c*q.x+s*q.z,q.y,-s*q.x+c*q.z);float t=.38+M.y;c=cos(t);s=sin(t);q=vec3(q.x,c*q.y-s*q.z,s*q.y+c*q.z);c=cos(M.x);s=sin(M.x);q=vec3(c*q.x+s*q.z,q.y,-s*q.x+c*q.z);
 float k=4.2/(4.2-q.z);gl_Position=vec4(q.xy*k/1.28,0,1);v=smoothstep(-.4,.4,q.z)*smoothstep(.25,.8,B)*p.w;gl_PointSize=D*(1.+1.6*p.w)*(.6+.8*smoothstep(-.4,.4,q.z));}`;
const PF=`precision mediump float;varying float v;uniform float L;void main(){float g=L>.5?.16:smoothstep(.5,.05,length(gl_PointCoord-.5));float i=g*(.10+.80*v);gl_FragColor=vec4(vec3(.22,.70,1.)*i*.8,0.);}`;
/* sparks that leave the plasma and drift outwards, near ones large and soft */
const SV=`attribute vec4 p;uniform float T,B,E,D;uniform vec2 M;varying float v,z;
void main(){float l=fract(p.x+T*(.05+.09*p.y)*(1.+E*.6)),an=p.z*6.2831853+T*.12+l*(1.2+p.w*1.6),r=.55+l*(.30+.62*p.w);
 vec3 q=vec3(cos(an)*r,sin(an)*r,(p.y-.35)*1.5*l+.05);float t=M.y,c=cos(t),s=sin(t);q=vec3(q.x,c*q.y-s*q.z,s*q.y+c*q.z);c=cos(M.x);s=sin(M.x);q=vec3(c*q.x+s*q.z,q.y,-s*q.x+c*q.z);
 float k=4.2/(4.2-q.z);gl_Position=vec4(q.xy*k/1.28,0,1);z=smoothstep(.35,1.,q.z);v=smoothstep(0.,.08,l)*pow(1.-l,1.6)*smoothstep(.7,1.,B)*(.55+.9*E);gl_PointSize=D*(1.6+2.2*p.w+z*13.);}`;
const SF=`precision mediump float;varying float v,z;void main(){float d=length(gl_PointCoord-.5)*2.,a=mix(exp(-d*d*5.),smoothstep(1.,.8,d)*(.5+.5*d)*.16,z)*smoothstep(1.,.9,d);gl_FragColor=vec4(mix(vec3(.45,.88,1.),vec3(.25,.7,1.),z)*a*v*1.7,0.);}`;
const DEC=()=>HDR?'vec3 dc(vec4 c){return c.rgb;}vec4 ec(vec3 c){return vec4(c,1);}':'vec3 dc(vec4 c){return c.rgb/max(.004,1.-max(c.r,max(c.g,c.b)));}vec4 ec(vec3 c){return vec4(c/(1.+max(c.r,max(c.g,c.b))),1);}';
const HEAD='precision highp float;varying vec2 v;uniform sampler2D X;uniform vec2 S;';
const DN=()=>HEAD+DEC()+`uniform float F;vec3 g(vec2 o){vec3 c=dc(texture2D(X,v+o*S));if(F>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.55,1.5,l);c=min(c,vec3(9.));}return c;}
void main(){gl_FragColor=ec((g(vec2(0))*4.+g(vec2(-1,-1))+g(vec2(1,-1))+g(vec2(-1,1))+g(vec2(1,1)))/8.);}`;
const UP=()=>HEAD+DEC()+`uniform float F;void main(){vec3 c=dc(texture2D(X,v+vec2(-2,0)*S))+dc(texture2D(X,v+vec2(2,0)*S))+dc(texture2D(X,v+vec2(0,2)*S))+dc(texture2D(X,v+vec2(0,-2)*S))+2.*(dc(texture2D(X,v+vec2(-1,1)*S))+dc(texture2D(X,v+vec2(1,1)*S))+dc(texture2D(X,v+vec2(1,-1)*S))+dc(texture2D(X,v+vec2(-1,-1)*S)));gl_FragColor=vec4(${HDR?'c/12.':'(c/12.)/(1.+max(c.r,max(c.g,c.b))/12.)'}*F,1);}`;
const FIN=()=>HEAD+DEC()+NOISE+`uniform sampler2D Y,C;uniform float T,E,WP;
vec3 aces(vec3 x){return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 k=v-.5;float r2=dot(k,k);vec2 ca=k*(r2*.016+WP*.02);vec4 b=texture2D(X,v);vec3 c=vec3(dc(texture2D(X,v+ca)).r,dc(b).g,dc(texture2D(X,v-ca)).b);
 vec3 bl=dc(texture2D(Y,v));vec3 sk=vec3(0);for(int i=-6;i<=6;i++){float f=float(i);sk+=dc(texture2D(C,vec2(v.x+f*.052,v.y)))*exp(-f*f*.055);}
 c+=bl*(.17+.20*E)+sk*vec3(.10,.42,1.)*.011*(1.+E);
 float ed=smoothstep(.5,.41,length(k));c*=ed;c=aces(c*1.02);c+=(h2(gl_FragCoord.xy+fract(T)*61.)-.5)*.022*max(c.g,.15)*ed;
 float al=max(b.a*ed,max(c.r,max(c.g,c.b)));gl_FragColor=vec4(max(c,0.),clamp(al,0.,1.));}`;
function target(w,h){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);if(HDR)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,w,h,0,gl.RGBA,gl.HALF_FLOAT,null);else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
 for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
 const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);return {t,f,w,h,ok:gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE};}
const drop=x=>{gl.deleteTexture(x.t);gl.deleteFramebuffer(x.f);};
/* ---- the 3D parts: small bevelled pieces, each drawn many times in one call ---- */
const MV=`attribute vec3 p,n;attribute vec4 i;uniform float T,B,SP,OFF,SC;uniform mat3 MR;varying vec3 w,nn,l,tt;varying float rd;
${ROT}
void main(){mat3 a=rz(i.x),m=MR;vec3 q=p;q.x+=i.y;q.z+=i.z;q=a*q;l=q;rd=i.w;q.xy*=SC;q.z+=OFF;w=m*q;nn=m*(a*n);vec2 e=length(l.xy)>.001?normalize(l.xy):vec2(1,0);tt=m*vec3(-e.y,e.x,0.);float W=4.2-w.z;gl_Position=vec4(w.xy*4.2/1.28,2.4286*W-8.5714,W);}`;
const MF=`precision highp float;varying vec3 w,nn,l,tt;varying float rd;uniform vec3 C,EM;uniform mat3 MR;uniform float T,RG,BR,PW,AL;
${NOISE}${ROT}${ENV}
void main(){vec3 n=normalize(nn),V=normalize(vec3(0,0,4.2)-w),t=normalize(tt),e=cross(n,t);float r=length(l.xy);
 vec2 g=l.xy*13.+rd*7.;float sm=vn(g+2.2*vec2(vn(g*1.3+4.),vn(g*1.3-9.))); // finger marks and wear, bent by themselves
 float top=smoothstep(.6,.95,abs(dot(n,normalize(cross(t,vec3(0,1,0))+vec3(0,0,3.)))));n=normalize(n+e*((h(floor(r*620.))-.5)*.16)*BR*top);
 float ro=RG*(.65+.8*sm),nv=max(.02,dot(n,V)),oc=mix(.30,1.,smoothstep(-.15,.03,l.z));
 vec3 F=C+(1.-C)*pow(1.-nv,5.)*(1.-ro*.6);
 vec3 c=env(reflect(-V,n),ro)*F*oc;
 vec3 K=normalize(vec3(.75*cos(T*.13),.62,.75+.2*sin(T*.17))),H=normalize(K+V);float a2=ro*ro*ro*ro+.0008,nh=max(0.,dot(n,H)),D=a2/(3.14*pow(nh*nh*(a2-1.)+1.,2.));
 float th=dot(t,H),an=pow(max(0.,1.-th*th),46.)*max(0.,dot(n,K))*BR*top;
 c+=F*vec3(.95,1.05,1.15)*(min(D,18.)*.16*max(0.,dot(n,K))+an*.9+.10*max(0.,dot(n,K)))*oc;
 vec3 P=MR*vec3(normalize(l.xy+1e-5)*.540,.012)-w;float d2=dot(P,P);P=normalize(P);vec3 Hp=normalize(P+V);
 float nl=max(0.,dot(n,P)*.85+.15),ap=pow(max(0.,dot(n,Hp)),mix(60.,10.,ro));c+=vec3(.13,.62,1.)*PW*(nl*(.06+C*.9)+ap*mix(vec3(1.6),C*1.6,.6))/(1.+d2*230.)*1.5;
 c+=EM*(1.+PW*.8);gl_FragColor=vec4(c*AL,AL);}`;
function parts(){const S=Math.SQRT1_2,TAU=Math.PI*2;
 const at=(r,z,a)=>[r*Math.cos(a),r*Math.sin(a),z],tri=(o,...v)=>{for(const [p,n] of v)o.push(...p,...n);},quad=(o,a,b,c,d)=>{tri(o,a,b,c);tri(o,a,c,d);};
 const FN=[[0,-1],[S,-S],[1,0],[S,S],[0,1],[-S,S],[-1,0],[-S,-S]];
 // a block along a ring, every edge bevelled; a0=0 a1=TAU gives a closed ring
 const arc=(o,r0,r1,z0,z1,a0,a1,b,n)=>{const full=a1-a0>=TAU-1e-6,P=[[r0+b,z0],[r1-b,z0],[r1,z0+b],[r1,z1-b],[r1-b,z1],[r0+b,z1],[r0,z1-b],[r0,z0+b]],cl=(v,a,c)=>Math.min(c,Math.max(a,v)),Q=P.map(([r,z])=>[cl(r,r0+b,r1-b),cl(z,z0+b,z1-b)]),db=full?0:b/((r0+r1)/2);
  const nr=(f,a,k)=>{const x=f[0]*Math.cos(a)-k*Math.sin(a),y=f[0]*Math.sin(a)+k*Math.cos(a),z=f[1],q=Math.hypot(x,y,z);return [x/q,y/q,z/q];};
  for(let i=0;i<n;i++){const u=a0+db+(a1-a0-2*db)*i/n,v=a0+db+(a1-a0-2*db)*(i+1)/n;for(let j=0;j<8;j++){const p=P[j],q=P[(j+1)%8],f=FN[j];quad(o,[at(...p,u),nr(f,u,0)],[at(...q,u),nr(f,u,0)],[at(...q,v),nr(f,v,0)],[at(...p,v),nr(f,v,0)]);}}
  if(!full)for(const [a,b2,k] of [[a0,a0+db,-1],[a1,a1-db,1]]){for(let j=0;j<8;j++){const q=(j+1)%8,N=nr(FN[j],a,k);quad(o,[at(...P[j],b2),N],[at(...P[q],b2),N],[at(...Q[q],a),N],[at(...Q[j],a),N]);}
   const N=nr([0,0],a,k),c=[r0+b,z0+b,r1-b,z1-b];quad(o,[at(c[0],c[1],a),N],[at(c[2],c[1],a),N],[at(c[2],c[3],a),N],[at(c[0],c[3],a),N]);}
  return o;};
 const prism=(o,n,R,z0,z1,b)=>{for(let i=0;i<n;i++){const a=TAU*i/n,c=TAU*(i+1)/n,m=(a+c)/2,N=[Math.cos(m),Math.sin(m),0],B=[Math.cos(m)*S,Math.sin(m)*S,S],U=[0,0,1];quad(o,[at(R,z0,a),N],[at(R,z0,c),N],[at(R,z1-b,c),N],[at(R,z1-b,a),N]);quad(o,[at(R,z1-b,a),B],[at(R,z1-b,c),B],[at(R-b,z1,c),B],[at(R-b,z1,a),B]);tri(o,[[0,0,z1],U],[at(R-b,z1,a),U],[at(R-b,z1,c),U]);}return o;};
 // one turn of wire around a coil: a round tube along a rounded rectangle
 const wire=(o,hy,z0,z1,c,t)=>{const L=[],zc=(z0+z1)/2,hz=(z1-z0)/2;for(const [sy,sz,a0] of [[1,1,0],[-1,1,1],[-1,-1,2],[1,-1,3]])for(let k=0;k<=3;k++){const a=(a0+k/3)*Math.PI/2;L.push([sy*(hy-c)+Math.cos(a)*c,zc+sz*(hz-c)+Math.sin(a)*c,Math.cos(a),Math.sin(a)]);}
  const M=5,pt=(q,j)=>{const a=TAU*j/M,x=Math.cos(a),y=Math.sin(a),N=[x,q[2]*y,q[3]*y];return [[N[0]*t,q[0]+N[1]*t,q[1]+N[2]*t],N];};
  for(let i=0;i<L.length;i++)for(let j=0;j<M;j++){const a=L[i],b=L[(i+1)%L.length];quad(o,pt(a,j),pt(b,j),pt(b,j+1),pt(a,j+1));}return o;};
 const ring=(n,o={})=>Array.from({length:n},(_,k)=>[TAU*(k+(o.at||0))/n,o.r||0,o.z||0,(k*.618)%1]).flat(),all=(...f)=>{const o=[];f.forEach(x=>x(o));return o;};
 const GUN=[.17,.205,.25],DARK=[.055,.066,.08],STEEL=[.40,.46,.53],CU=[.98,.34,.10],NO=[0,0,0],ICE=[.35,1.5,2.4],AMB=[2.2,.95,.25],turns=[];
 for(let k=0;k<10;k++)for(let j=0;j<11;j++)turns.push(TAU*k/10,.4965+j*.0083,0,(j*.37)%1);
 /* [geometry, places, colour, roughness, brushed, glow, start, comes from, turns in, speed] */
 return [
  [all(o=>arc(o,.606,.704,-.135,-.030,.014,TAU/10-.014,.010,14)),ring(10),GUN,.42,1,NO,2,-1.1,1.6,0],                       // housing
  [all(o=>arc(o,.655,.694,-.034,-.012,.075,TAU/10-.075,.006,12),o=>arc(o,.618,.640,-.034,-.020,.16,TAU/10-.16,.005,8)),ring(10),STEEL,.30,1,NO,2.3,1.0,1.6,0], // armour plates
  [all(o=>arc(o,.6445,.6505,-.034,-.0235,.06,TAU/10-.06,.002,10)),ring(10),DARK,.5,0,ICE,2.6,-.4,1.6,0],                       // light channel
  [all(o=>{for(let k=0;k<7;k++)arc(o,.661,.688,-.014,-.007,.17+k*.045,.187+k*.045,.0022,1);}),ring(10),DARK,.35,0,NO,2.6,1.0,1.6,0], // cooling fins
  [prism([],6,.0098,-.034,-.012,.0025),[...ring(10,{r:.629,at:.17}),...ring(10,{r:.629,at:.83})],STEEL,.22,0,NO,3,1.5,1.6,0], // bolts
  [prism([],6,.0048,-.014,-.0112,.0006),[...ring(10,{r:.629,at:.17}),...ring(10,{r:.629,at:.83})],[.01,.012,.015],.7,0,NO,3,1.5,1.6,0],
  [all(o=>arc(o,.690,.792,-.150,-.020,-.075,.075,.014,4),o=>arc(o,.706,.770,-.024,.012,-.046,.046,.009,3),o=>arc(o,.640,.712,-.030,.004,-.030,.030,.006,2)),ring(5,{at:.5}),GUN,.34,.6,NO,3.2,1.6,-1.2,0], // clamps
  [all(o=>arc(o,.722,.756,.010,.0145,-.012,.012,.0015,1)),ring(5,{at:.5}),DARK,.5,0,AMB,3.6,1.6,-1.2,0],                        // their lamps
  [all(o=>arc(o,.730,.744,-.110,-.096,0,TAU,.004,120)),ring(1),STEEL,.25,0,NO,2.4,-1.2,0,0],                                    // pipe around the housing
  [all(o=>arc(o,.4955,.584,-.036,.055,-.079,.079,.006,4)),ring(10),DARK,.5,0,NO,3.6,1,-2.2,1],                                 // coil cores
  [all(o=>arc(o,.474,.494,-.046,.072,-.108,.108,.006,4),o=>arc(o,.5865,.602,-.046,.072,-.094,.094,.005,4)),ring(10),STEEL,.28,.4,NO,3.6,1,-2.2,1], // coil ends
  [wire([],.0508,-.043,.0625,.012,.0040),turns,CU,.26,0,NO,3.6,1,-2.2,1],                                                        // copper windings
  [all(o=>arc(o,.426,.472,-.050,.120,0,TAU,.012,160),o=>arc(o,.419,.4285,.085,.108,0,TAU,.003,160)),ring(1),STEEL,.24,1,NO,4,1.4,0,-.4], // bezel
  [all(o=>arc(o,.4705,.4785,.040,.100,-.0125,.0125,.002,1)),ring(120),GUN,.3,0,NO,4,1.4,0,-.4],                                  // its knurled grip
  [all(o=>arc(o,.446,.452,.112,.1225,-.004,.004,.001,1)),ring(60),DARK,.6,0,[.10,.42,.68],4.2,1.4,0,-.4]                        // its scale
 ];}
let MP=null,PT=null,ms=null;
function meshes(){MP=null;PT=null;if(!gl2||!HDR)return;try{MP=G.prog(MV,MF);PT=parts().map(([v,i,c,rg,br,em,s0,off,tw,sp])=>({v:G.buf(v),n:v.length/6,i:G.buf(i),k:i.length/4,c,rg,br,em,s0,off,tw,sp}));}catch(e){MP=null;console.warn('core parts',e);}}
/* edges are smoothed four times over, then the picture is copied into a texture */
function layer(w){const t=target(w,w),f=gl.createFramebuffer(),c=gl.createRenderbuffer(),z=gl.createRenderbuffer(),mx=Math.min(4,gl.getParameter(gl.MAX_SAMPLES)||0);gl.bindFramebuffer(gl.FRAMEBUFFER,f);
 for(const n of [mx,0]){gl.bindRenderbuffer(gl.RENDERBUFFER,c);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,n,gl.RGBA16F,w,w);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,c);gl.bindRenderbuffer(gl.RENDERBUFFER,z);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,n,gl.DEPTH_COMPONENT24,w,w);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,z);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE)return {t,f,c,z,w};}
 drop(t);gl.deleteFramebuffer(f);gl.deleteRenderbuffer(c);gl.deleteRenderbuffer(z);return null;}
/* turns, worked out once per picture; the same for every pixel (columns, as the shaders store them) */
const mul=(a,b)=>{const o=[];for(let c=0;c<3;c++)for(let r=0;r<3;r++)o.push(a[r]*b[c*3]+a[r+3]*b[c*3+1]+a[r+6]*b[c*3+2]);return o;},cs=(a,f)=>f(Math.cos(a),Math.sin(a));
const rx=a=>cs(a,(c,s)=>[1,0,0,0,c,s,0,-s,c]),ry=a=>cs(a,(c,s)=>[c,0,-s,0,1,0,s,0,c]),rz=a=>cs(a,(c,s)=>[c,s,0,-s,c,0,0,0,1]);
const tilt=(mx,my)=>mul(ry(mx),rx(my)),gyro=(m,T,k)=>mul(mul(mul(m,rz(T*.05*(1+k)+k*2.1)),rx(1.12+.22*Math.sin(T*.21+k*1.7))),ry(T*(.10+.035*k)*(k%2*2-1)));
/* nearest first, so covered metal is never lit */
const FRONT=[14,13,12,11,7,10,6,9,5,4,3,1,2,0,8];
function solid(T,mx,my,B,pw){const st=i=>{const x=Math.min(1,Math.max(0,(B-i*.085)/.32));return x*x*(3-2*x);},w=cv.width;gl.bindFramebuffer(gl.FRAMEBUFFER,ms.f);gl.viewport(0,0,w,w);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND);
 gl.useProgram(MP.p);const u=MP.u,mm=tilt(mx,my);gl.uniform2f(u.M,mx,my);gl.uniform1f(u.T,T);gl.uniform1f(u.PW,pw*st(3));gl.enableVertexAttribArray(1);gl.enableVertexAttribArray(2);gl.enableVertexAttribArray(0);gl.vertexAttribDivisor(2,1);
 for(const q of FRONT.map(i=>PT[i])){const s=1-Math.pow(1-st(q.s0),3);if(s<=.002)continue;gl.bindBuffer(gl.ARRAY_BUFFER,q.v);gl.vertexAttribPointer(0,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(1,3,gl.FLOAT,false,24,12);gl.bindBuffer(gl.ARRAY_BUFFER,q.i);gl.vertexAttribPointer(2,4,gl.FLOAT,false,0,0);
  gl.uniform3fv(u.C,q.c);gl.uniform3fv(u.EM,q.em[0]===2.2?lamp(Q.m).map(x=>x*2.2):q.em);gl.uniform1f(u.RG,q.rg);gl.uniform1f(u.BR,q.br);gl.uniform1f(u.AL,Math.min(1,s*1.6));gl.uniform1f(u.OFF,(1-s)*q.off);gl.uniform1f(u.SC,1+(1-s)*.3);gl.uniformMatrix3fv(u.MR,false,mul(mm,rz((1-s)*q.tw+T*.05*q.sp)));gl.drawArraysInstanced(gl.TRIANGLES,0,q.n,q.k);}
 gl.vertexAttribDivisor(2,0);gl.disableVertexAttribArray(1);gl.disableVertexAttribArray(2);gl.disable(gl.DEPTH_TEST);
 gl.bindFramebuffer(gl.READ_FRAMEBUFFER,ms.f);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,ms.t.f);gl.blitFramebuffer(0,0,w,w,0,0,w,w,gl.COLOR_BUFFER_BIT,gl.NEAREST);}

function init(){rt=null;ms=null;G=kit(gl);HDR=false;if(gl2&&(gl.getExtension('EXT_color_buffer_half_float')||gl.getExtension('EXT_color_buffer_float'))){HDR=true;const x=target(4,4);HDR=x.ok;drop(x);}
 meshes();A=G.prog(TRI,FS(MP?3:0));P=G.prog(PV,PF);E=G.prog(SV,SF);D=G.prog(TRI,DN());U=G.prog(TRI,UP());Z=G.prog(TRI,FIN());
 const pts=[],xyz=[];for(let i=0;i<N;i++){const y=1-2*(i+.5)/N,r=Math.sqrt(1-y*y),t=i*2.39996323;xyz.push([Math.cos(t)*r,y,Math.sin(t)*r]);pts.push(...xyz[i],((i*7919)%101)/101);}
 const lines=[];for(let i=0;i<N;i+=2)for(const j of [i+21,i+34]){if(j<N&&(i*31+j)%3){lines.push(...xyz[i],.8,...xyz[j],.4);}}NL=lines.length/4;
 const sp=[];let x=7;const rn=()=>(x=(x*16807)%2147483647)/2147483647;for(let i=0;i<NS*4;i++)sp.push(rn());
 bufs={q:G.buf([-1,-1,3,-1,-1,3]),p:G.buf(pts),l:G.buf(lines),s:G.buf(sp)};gl.disable(gl.DEPTH_TEST);gl.blendFunc(gl.ONE,gl.ONE);}
let css=0,dpr=1,last=0,raf=0,lost=false;
const pace=pacer(21,.42,()=>fit());
function fit(){const w=Math.round(css*dpr*pace.q);if(w>0&&(cv.width!==w||cv.height!==w))cv.width=cv.height=w;}
function chain(){const w=cv.width;if(rt&&rt.w===w)return;if(rt)[rt.s,...rt.d].forEach(drop);const d=[];let k=w;for(let i=0;i<5;i++){k=Math.max(4,k>>1);d.push(target(k,k));}rt={w,s:target(w,w),d};
 if(MP){if(ms){drop(ms.t);gl.deleteFramebuffer(ms.f);gl.deleteRenderbuffer(ms.c);gl.deleteRenderbuffer(ms.z);}ms=layer(w);if(!ms){MP=null;A=G.prog(TRI,FS(0));}}}
const k=(dt,r)=>1-Math.exp(-dt*r);
const tex=(i,t)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);},into=t=>{gl.bindFramebuffer(gl.FRAMEBUFFER,t?t.f:null);gl.viewport(0,0,t?t.w:cv.width,t?t.h:cv.height);};
function draw(now,dt){const s=dt/1000;
 if(Q.bd&&S.boot<1)S.boot=Math.min(1,(now-Q.b0)/Q.bd);
 Q.m+=(S.mood-Q.m)*k(s,1.2);Q.e+=(S.energy-Q.e)*k(s,4.5);Q.w+=(S.warp-Q.w)*k(s,S.warp>Q.w?9:2.6);Q.mx+=(S.tx-Q.mx)*k(s,3);Q.my+=(S.ty-Q.my)*k(s,3);
 Q.t+=s*(1+Q.w*7+Q.e*.7+(S.boot<1?2.2*(1-S.boot):0));if(Q.k<1)Q.k=Math.min(1,Q.k+s/1.15);
 const T=Q.t,mx=Q.mx*.17+Math.sin(T*.23)*.12,my=Q.my*.14+Math.cos(T*.19)*.09-.03,b=S.boot,B=b*b*(3-2*b)*.35+b*.65,K=Q.k<1?1-Math.pow(1-Q.k,2.2):0,en=Math.min(1.3,Q.e+Q.w*.5);
 if(!cv.width||!css)return;chain();
 const mm=tilt(mx,my),gy=[0,1,2].map(k=>gyro(mm,T,k)),un=u=>{if(u.G0){gl.uniformMatrix3fv(u.MM,false,mm);gy.forEach((g,k)=>gl.uniformMatrix3fv(u['G'+k],false,g));}gl.uniform2f(u.R,cv.width,cv.height);gl.uniform1f(u.T,T);gl.uniform1f(u.B,B);gl.uniform1f(u.E,en);gl.uniform1f(u.K,K);gl.uniform2f(u.M,mx,my);gl.uniform1f(u.D,dpr*pace.q*Math.max(.8,css/760));return u;};
 if(MP)solid(T,mx,my,B,(.55+.75*en)*(.86+.14*Math.sin(T*2.1)*Math.sin(T*1.3+1)));
 into(rt.s);gl.disable(gl.BLEND);if(MP)tex(0,ms.t.t);{const u=un(G.use(A,bufs.q,2));if(MP)gl.uniform1i(u.MT,0);}gl.drawArrays(gl.TRIANGLES,0,3);
 gl.enable(gl.BLEND);gl.uniform1f(un(G.use(P,bufs.l,4)).L,1);gl.drawArrays(gl.LINES,0,NL);
 gl.uniform1f(un(G.use(P,bufs.p,4)).L,0);gl.drawArrays(gl.POINTS,0,N);
 un(G.use(E,bufs.s,4));gl.drawArrays(gl.POINTS,0,NS);gl.disable(gl.BLEND);
 // bloom: down five sizes, back up adding
 let u=G.use(D,bufs.q,2),src=rt.s;gl.uniform1i(u.X,0);rt.d.forEach((t,i)=>{into(t);tex(0,src.t);gl.uniform2f(u.S,1/src.w,1/src.h);gl.uniform1f(u.F,i?0:1);gl.drawArrays(gl.TRIANGLES,0,3);src=t;});
 u=G.use(U,bufs.q,2);gl.uniform1i(u.X,0);gl.enable(gl.BLEND);for(let i=4;i>0;i--){into(rt.d[i-1]);tex(0,rt.d[i].t);gl.uniform2f(u.S,.5/rt.d[i].w,.5/rt.d[i].h);gl.uniform1f(u.F,.85);gl.drawArrays(gl.TRIANGLES,0,3);}gl.disable(gl.BLEND);
 u=G.use(Z,bufs.q,2);into(null);tex(0,rt.s.t);tex(1,rt.d[0].t);tex(2,rt.d[3].t);gl.uniform1i(u.X,0);gl.uniform1i(u.Y,1);gl.uniform1i(u.C,2);gl.uniform1f(u.T,T);gl.uniform1f(u.E,en);gl.uniform1f(u.WP,Q.w);gl.drawArrays(gl.TRIANGLES,0,3);}
function loop(now){raf=0;if(!S.on||lost)return;const dt=last?now-last:16;last=now;const q0=pace.q;draw(now,Math.min(60,dt));if(S.boot>=1)pace.tick(dt);if(pace.q!==q0)draw(now,0);if(!(S.calm&&S.boot>=1))raf=requestAnimationFrame(loop);}
const wake=()=>{if(!raf&&S.on&&!lost){last=0;pace.reset();raf=requestAnimationFrame(loop);}};
init();
cv.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;});cv.addEventListener('webglcontextrestored',()=>{lost=false;init();wake();});
return m=>{if(m.size){css=m.size;dpr=m.dpr;fit();if(!lost)draw(performance.now(),0);}
 if(m.set){Object.assign(S,m.set);if(m.set.boot>=1)Q.bd=0;}
 if(m.start){S.boot=0;Q.b0=performance.now();Q.bd=m.start;}
 if(m.pulse)Q.k=0;wake();};}

/* ---------- the room ---------- */
function room(cv){
const S={on:true,energy:0,mood:0,warp:0,tx:0,ty:0,calm:false,cy:.6,fl:.2,dim:0},Q={e:0,m:0,w:0,mx:0,my:0,t:40,cy:.6,d:0,k:1};
const O={alpha:false,antialias:false,powerPreference:'high-performance'},gl2=cv.getContext('webgl2',O),gl=gl2||cv.getContext('webgl',O);if(!gl)return null;let G,A,FG,BD,fog=null,tick=0,P,L,bufs,N=110,NB=0,div=null;
/* the fog is soft, so it is worked out small (F = 1) and the water mirrors that same picture */
const FS=F=>`precision highp float;uniform sampler2D FT;uniform vec2 R,M;uniform float T,E,CY,FL,DM,K;${NOISE}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
void main(){vec2 f=gl_FragCoord.xy/R;float as=R.x/R.y,sc=min(1.,as*1.7);vec2 p=vec2((f.x-.5)*as,f.y-CY)/sc-M*vec2(.03,.02);float d=length(p);
 float hz=FL;${F?`vec3 c=mix(vec3(.004,.012,.022),vec3(.001,.004,.009),smoothstep(0.,.9,d));
 // fog: noise bent by noise bent by noise, lit by the core
 vec2 w=vec2(fb(p*1.7+vec2(T*.018,0.)),fb(p*1.7+vec2(5.2,-T*.014)));vec2 w2=vec2(fb(p*2.1+w*2.4+vec2(1.7,9.2)+T*.021),fb(p*2.1+w*2.4+vec2(8.3,2.8)-T*.017));float n=fb(p*2.2+w2*2.6+M*.05),n2=fb(p*5.5-w2*1.4+vec2(-T*.03,T*.01)+M*.12);n=n*.75+.55*length(w2)*n;
 float li=1./(1.+d*d*16.);
 c+=vec3(.020,.105,.170)*pow(n,2.)*(1.6*li+.10)*(1.+.7*E);c+=vec3(.05,.24,.36)*pow(n*n2,1.6)*li*1.7*(1.+E);
 // light shafts
 float a=atan(p.y,p.x);float s=vn(vec2(a*4.+T*.03,T*.05))*vn(vec2(a*9.-T*.05,7.));c+=vec3(.03,.16,.25)*s*s*(1.2+2.*E)*exp(-d*2.4)*smoothstep(.12,.5,d)*2.;
 gl_FragColor=vec4(sqrt(c),length(w2)*.7);}`:`vec4 fg=texture2D(FT,f);vec3 c=fg.rgb*fg.rgb;
 // water: seen flat at the far edge it mirrors, seen from above it lets the light through to the bottom (Fresnel)
 float y=hz-f.y;if(y>0.){float z=.09/(y+.006),X=((f.x-.5)*as-M.x*.02)*z*9.;vec2 g=vec2(X,z*7.);
  float e=.06,t0=T*.22;vec2 wv=vec2(vn(g*.7+t0),vn(g*.7-t0+7.));float h0=vn(g*1.6+wv*1.8+vec2(0.,t0*2.)),hx=vn(g*1.6+vec2(e,0.)+wv*1.8+vec2(0.,t0*2.))-h0,hy=vn(g*1.6+vec2(0.,e)+wv*1.8+vec2(0.,t0*2.))-h0;vec2 nr=vec2(hx,hy)/e*min(1.,3./z);
  float rr=length(vec2(p.x*as*3.,z*.9-1.6)),rp=sin(rr*17.-T*1.9)*exp(-rr*1.1)*.35;nr+=vec2(p.x*2.,1.)*rp*(.5+E);
  float ct=clamp(y*2.6/(y+.16)+nr.y*.05,.02,1.),Fr=.03+.97*pow(1.-ct,5.);
  vec2 q=vec2(p.x+nr.x*.020*(1.+z*.12),(y*1.15+nr.y*.018)+(CY-hz));float qd=abs(q.x);
  vec3 sky=vec3(.05,.27,.40)*(exp(-pow(q.x*(2.4+y*3.),2.))*1.35*exp(-y*3.2)+.10);sky+=vec3(.30,.72,.95)*exp(-pow(q.x*9./(1.+y*3.),2.))*exp(-y*5.)*(.55+.45*h0)*1.2;vec3 mr=texture2D(FT,vec2(clamp(f.x+nr.x*.03*(1.+z*.1),.01,.99),hz+y*1.7+nr.y*.02)).rgb;sky+=mr*mr*1.1;
  float bed=cau(g*vec2(.21,.23)+nr*.05,T*.35),dep=exp(-z*.30)*smoothstep(0.,.05,y);
  vec3 bot=vec3(.004,.020,.030)+vec3(.05,.30,.36)*bed*dep*(.35+1.5*exp(-pow(p.x*2.2,2.)))*(.75+.7*E);
  c=mix(bot,sky*(.85+.7*E),clamp(Fr*1.15+.10,0.,1.));c+=vec3(.5,.85,1.)*pow(max(0.,h0-.62)*2.6,3.)*exp(-pow(p.x*(3.+y*4.),2.))*.55*(1.+E);
  c*=mix(1.,.75,smoothstep(.05,.2,y));}
 c+=vec3(.03,.16,.24)*exp(-abs(f.y-hz)*46.)*exp(-pow(p.x*1.5,2.))*(.7+.5*E);
 if(K<1.)c+=vec3(.10,.42,.6)*(1.-K)*(1.-K)*exp(-abs(d-K*1.5)*14.)*.5;
 c*=1.-.45*DM;vec2 v=f-.5;c*=1.-dot(v,v)*.9;
 c=1.-exp(-c*1.7);c=pow(c,vec3(.94));c+=(h2(gl_FragCoord.xy+fract(T*7.)*37.)-.5)*.012;gl_FragColor=vec4(c,1);}`}`;
/* plants on the banks: one leaf shape, drawn hundreds of times. kind 0 reed, 1 fern, 2 stalk with a glowing bud; f = 1 draws them again, upside down, in the water */
const LV=`attribute vec2 p;attribute vec4 n,i;uniform vec2 R,M;uniform float T,FL,CY,E,FP;varying vec2 q;varying float k,b,g,z,sd;
void main(){q=p;k=n.z;z=i.y;b=n.w;float as=R.x/R.y,sc=min(1.,.62+as*.35),h=i.z*sc*(.55+.65*z),wd=n.x*sc*(.55+.6*z)*(k>.5?(k>1.5?.55:3.6):1.),v=p.y;
 float sw=sin(T*(.6+.3*b)+i.x*9.+b*6.)*.05+sin(T*1.7+b*20.)*.012+M.x*.012*z;wd=max(wd,1.7/R.y);float ln=(n.y+sw)*v*v*h*1.6;sd=sign(.5-i.x);
 float x=i.x+(p.x*wd+ln)/as*(1.),y=FL-.012-.185*z*z+(FP>.5?-.62:1.)*v*(h-abs(ln)*.35);if(FP>.5)x+=sin(y*160.+T*2.)*.004*v;
 vec2 l=vec2((x-.5)*as,y-CY);g=1./(1.+dot(l,l)*5.);gl_Position=vec4(x*2.-1.,y*2.-1.,0,1);}`;
const LF=`precision highp float;varying vec2 q;varying float k,b,g,z,sd;uniform float T,E,FP,DM;uniform vec3 AM;
void main(){float u=q.x,v=q.y,w,a,vein;vec3 gl=mix(vec3(.05,.55,.62),vec3(.10,.36,.95),b);
 if(k<.5){w=(1.-v*v)*.72+.26;a=smoothstep(w,w-.35,abs(u));vein=exp(-abs(u)*9.);}
 else if(k<1.5){float t=fract(v*15.-abs(u)*2.4),e=(1.-v)*(.35+.65*smoothstep(0.,.15,v));w=e*smoothstep(0.,.35,t)*smoothstep(1.,.62,t);a=max(smoothstep(w,w-.22,abs(u))*step(abs(u),e),smoothstep(.09,.03,abs(u)));vein=exp(-abs(u)*14.)+.35*smoothstep(.55,1.,abs(u)/max(e,.02));}
 else{a=smoothstep(.5,.2,abs(u));vein=.5+v;gl=mix(gl,AM,step(.72,b)*v);}
 float rim=smoothstep(-.2,1.,u*sd)*g;vec3 c=vec3(.004,.016,.020)*(1.+z)+vec3(.13,.60,.80)*rim*(.6+.7*v)*(1.+.9*E)+gl*vein*(.16+.75*v*v)*(.45+g)*(1.+.7*E);
 float o=a*smoothstep(0.,.06,v+.02);c*=1.-.45*DM;if(FP>.5){o*=.34*(1.-v*.8);}gl_FragColor=vec4((1.-exp(-c*1.7))*o,o);}`;
/* the buds: a lit bead and its halo at the tip of every stalk */
const BV=()=>LV.slice(LV.indexOf('uniform vec2 R'),LV.indexOf('void main')).replace('varying vec2 q;varying float k,b,g,z,sd;','uniform float D;varying float b,a;').replace(/^/,'attribute vec2 p;attribute vec4 n,i;')+`void main(){float z=i.y;b=n.w;float as=R.x/R.y,sc=min(1.,.62+as*.35),h=i.z*sc*(.55+.65*z),sw=sin(T*(.6+.3*b)+i.x*9.+b*6.)*.05+sin(T*1.7+b*20.)*.012+M.x*.012*z,ln=(n.y+sw)*h*1.6,x=i.x+ln/as,y=FL-.012-.185*z*z+(h-abs(ln)*.35);
 a=n.z>1.5?(.55+.45*sin(T*(.8+b)+b*40.))*(1.+.8*E):0.;gl_Position=n.z>1.5?vec4(x*2.-1.,y*2.-1.,0,1):vec4(9,9,0,1);gl_PointSize=D*(9.+20.*z);}`;
const BF=`precision highp float;varying float b,a;uniform float DM;uniform vec3 AM;void main(){float d=length(gl_PointCoord-.5)*2.;vec3 c=b>.72?AM:b>.4?vec3(.25,.95,.95):vec3(.35,.70,1.);gl_FragColor=vec4((c*(exp(-d*d*9.)*.55+exp(-d*d*70.)*1.1)+vec3(.5)*exp(-d*d*160.))*a*smoothstep(1.,.8,d)*(1.-.45*DM),0.);}`;
function plants(){NB=0;const x=gl2?null:gl.getExtension('ANGLE_instanced_arrays');div=gl2?{d:(a,b)=>gl2.vertexAttribDivisor(a,b),n:(...a)=>gl2.drawArraysInstanced(...a)}:x?{d:(a,b)=>x.vertexAttribDivisorANGLE(a,b),n:(...a)=>x.drawArraysInstancedANGLE(...a)}:null;if(!div)return;
 let q=5;const rn=()=>(q=(q*16807)%2147483647)/2147483647,l=[];
 for(let k=0;k<620;k++){const z=Math.pow(rn(),.8),side=rn()<.5?0:1,e=Math.pow(rn(),1.5)*(.20+.20*(1-z)),kind=rn()<.68?0:rn()<.62?1:2,x=side?1.02-e:e-.02;l.push([rn()<.5?-.35-rn()*.4:.35+rn()*.4,0,kind,rn(),x,z,(kind===2?.12+rn()*.13:kind?.10+rn()*.10:.06+rn()*.17),0]);const m=l[k];m[1]=m[0]*(kind===1?.95:kind?.42:.62);m[0]=(.0030+rn()*.0034)*(kind===1?1.5:1);}
 l.sort((a,b)=>a[5]-b[5]);NB=l.length;const strip=S=>{const o=[];for(let k=0;k<S;k++){const a=k/S,b=(k+1)/S;o.push(-1,a,1,a,1,b,-1,a,1,b,-1,b);}return o;},st=strip(8),lo=strip(4);
 L=G.prog(LV,LF);BD=G.prog(BV(),BF);bufs.st=G.buf(st);bufs.li=G.buf(l.flat());bufs.sn=st.length/2;bufs.lo=G.buf(lo);bufs.ln=lo.length/2;}
function grow(un,f){const u=G.use(L,f?bufs.lo:bufs.st,2),near=f?Math.floor(NB*.45):NB;un(u);gl.uniform1f(u.FP,f);gl.bindBuffer(gl.ARRAY_BUFFER,bufs.li);for(const a of [1,2]){gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,4,gl.FLOAT,false,32,(a-1)*16);div.d(a,1);}
 div.n(gl.TRIANGLES,0,f?bufs.ln:bufs.sn,near);for(const a of [1,2]){div.d(a,0);gl.disableVertexAttribArray(a);}}
/* dust: far specks and a few large out-of-focus ones close to the eye */
const PV=`attribute vec4 p;uniform vec2 R,M;uniform float T,CY,D,E,DM;varying float v,z;
void main(){z=p.z;float sp=.006+.02*z;vec2 q=vec2(fract(p.x+T*sp*(.4+.6*p.w)+.02*sin(T*.3+p.w*40.)),fract(p.y+T*sp*.7))*1.3-.15;q+=M*(.01+.06*z)*vec2(1,1);
 vec2 l=vec2((q.x-.5)*R.x/R.y,q.y-CY);v=(.10+.9/(1.+dot(l,l)*14.))*(.4+.6*sin(T*(.5+p.w)+p.x*50.)*sin(T*.3+p.y*30.))*(1.+E)*(1.-.5*DM);gl_Position=vec4(q*2.-1.,0,1);gl_PointSize=D*(z>.86?14.+46.*(z-.86)*7.:1.2+2.2*z);}`;
const PF=`precision mediump float;varying float v,z;void main(){float d=length(gl_PointCoord-.5)*2.;float a=z>.86?smoothstep(1.,.88,d)*(.55+.45*smoothstep(.5,.95,d))*.055:exp(-d*d*4.)*.55;gl_FragColor=vec4(vec3(.30,.78,1.)*a*max(v,0.),0.);}`;
function init(){G=kit(gl);A=G.prog(TRI,FS(0));FG=G.prog(TRI,FS(1));fog=null;P=G.prog(PV,PF);let x=11;const rn=()=>(x=(x*16807)%2147483647)/2147483647,l=[];for(let i=0;i<N*4;i++)l.push(rn());bufs={q:G.buf([-1,-1,3,-1,-1,3]),p:G.buf(l)};try{plants();}catch(e){NB=0;console.warn('core plants',e);}}
let W=0,H=0,last=0,raf=0,lost=false;const pace=pacer(44,.4,()=>fit());
function fit(){const f=Math.min(1,Math.sqrt(620000/(W*H||1)))*pace.q,w=Math.round(W*f),h=Math.round(H*f);if(w>0&&(cv.width!==w||cv.height!==h)){cv.width=w;cv.height=h;}}
const k=(dt,r)=>1-Math.exp(-dt*r);
function draw(dt){const s=dt/1000;Q.m+=(S.mood-Q.m)*k(s,1.2);Q.e+=(S.energy-Q.e)*k(s,3);Q.w+=(S.warp-Q.w)*k(s,S.warp>Q.w?9:2.2);Q.mx+=(S.tx-Q.mx)*k(s,2.4);Q.my+=(S.ty-Q.my)*k(s,2.4);Q.cy+=(S.cy-Q.cy)*k(s,9);Q.d+=(S.dim-Q.d)*k(s,3);Q.t+=s*(1+Q.w*9);if(Q.k<1)Q.k=Math.min(1,Q.k+s/1.5);
 if(!cv.width||!W)return;gl.viewport(0,0,cv.width,cv.height);const en=Math.min(1.4,Q.e+Q.w*.8);
 const un=u=>{gl.uniform2f(u.R,cv.width,cv.height);gl.uniform2f(u.M,Q.mx+Math.sin(Q.t*.09)*.5,Q.my+Math.cos(Q.t*.07)*.4);gl.uniform1f(u.T,Q.t);gl.uniform1f(u.E,en);gl.uniform1f(u.CY,Q.cy);gl.uniform1f(u.FL,S.fl);gl.uniform1f(u.DM,Q.d);gl.uniform1f(u.K,Q.k);gl.uniform1f(u.D,cv.width/W);gl.uniform3fv(u.AM,lamp(Q.m));};
 gl.disable(gl.BLEND);const fw=Math.max(16,Math.round(cv.width/4)),fh=Math.max(16,Math.round(cv.height/4));let nw=false;
 if(!fog||fog.w!==fw||fog.h!==fh){if(fog){gl.deleteTexture(fog.t);gl.deleteFramebuffer(fog.f);}const t=gl.createTexture(),f=gl.createFramebuffer();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,fw,fh,0,gl.RGBA,gl.UNSIGNED_BYTE,null);for(const [a,b] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,a,b);gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);fog={t,f,w:fw,h:fh};nw=true;}
 if(nw||tick++%2===0){gl.bindFramebuffer(gl.FRAMEBUFFER,fog.f);gl.viewport(0,0,fw,fh);const u=G.use(FG,bufs.q,2);un(u);gl.uniform2f(u.R,fw,fh);gl.drawArrays(gl.TRIANGLES,0,3);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,cv.width,cv.height);}
 {const u=G.use(A,bufs.q,2);un(u);gl.bindTexture(gl.TEXTURE_2D,fog.t);gl.uniform1i(u.FT,0);}gl.drawArrays(gl.TRIANGLES,0,3);gl.enable(gl.BLEND);if(NB){gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);grow(un,1);grow(un,0);}gl.blendFunc(gl.ONE,gl.ONE);if(NB){const u=G.use(BD,bufs.li,2);gl.disableVertexAttribArray(0);un(u);for(const a of [1,2]){gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,4,gl.FLOAT,false,32,(a-1)*16);}gl.drawArrays(gl.POINTS,0,NB);for(const a of [1,2])gl.disableVertexAttribArray(a);}un(G.use(P,bufs.p,4));gl.drawArrays(gl.POINTS,0,N);}
/* thirty pictures a second are enough for fog */
function loop(now){raf=0;if(!S.on||lost)return;raf=requestAnimationFrame(loop);const dt=last?now-last:33;if(dt<30)return;last=now;draw(Math.min(80,dt));pace.tick(dt);if(S.calm){cancelAnimationFrame(raf);raf=0;}}
const wake=()=>{if(!raf&&S.on&&!lost){last=0;pace.reset();raf=requestAnimationFrame(loop);}};init();
cv.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;});cv.addEventListener('webglcontextrestored',()=>{lost=false;init();wake();});
return m=>{if(m.size){W=m.size;H=m.h;fit();if(!lost)draw(0);}if(m.set)Object.assign(S,m.set);if(m.pulse)Q.k=0;wake();};}

const engine=(cv,kind)=>kind==='room'?room(cv):reactor(cv);
if(!PAGE){ // the thread
 let run=null;onmessage=e=>{const m=e.data;
  if(m.probe){let ok=false;try{ok=typeof requestAnimationFrame==='function'&&!!new OffscreenCanvas(8,8).getContext('webgl');}catch(_){}return postMessage(ok?'yes':'no');}
  if(m.canvas){try{run=engine(m.canvas,m.kind);}catch(_){}return postMessage(run?'on':'off');}
  run&&run(m);};return;}

const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
/* one picture: in its own thread if possible, else on the page */
function stage(cv,kind,info,where){let send=null,q=[];
 const put=m=>{if(send)send(m);else q.push(m);},size=()=>{const w=cv.clientWidth;if(w)put({size:w,h:cv.clientHeight,dpr:Math.min(devicePixelRatio||1,2),...info&&info()});};
 const ready=(f,w)=>{if(send)return;send=f;where(w);size();f({set:{calm:still}});for(const m of q)f(m);q=[];new ResizeObserver(size).observe(cv);};
 const here=()=>{if(send)return;let f=null;try{f=engine(cv,kind);}catch(e){console.warn('core',e);}ready(f||(()=>{}),f?'page':'off');};
 try{if(!cv.transferControlToOffscreen||!window.Worker)throw 0;
  const w=new Worker('core.js'),t=setTimeout(()=>{w.terminate();here();},1500),fail=()=>{clearTimeout(t);if(!send){w.terminate();here();}};
  w.onerror=e=>{e.preventDefault&&e.preventDefault();fail();};
  w.onmessage=e=>{if(send&&e.data!=='off')return;if(e.data==='no')return fail();
   if(e.data==='yes'){clearTimeout(t);const o=cv.transferControlToOffscreen();w.postMessage({canvas:o,kind},[o]);}
   if(e.data==='on')ready(m=>w.postMessage(m),'thread');
   if(e.data==='off'){w.terminate();const c=cv.cloneNode();cv.replaceWith(c);cv=c;here();}};
  w.postMessage({probe:1});
 }catch(_){here();}
 return put;}
window.CORE={where:'waiting'};
const core=stage(document.getElementById('gl'),'core',null,w=>{CORE.where=w;}),bg=document.getElementById('room'),back=bg?stage(bg,'room',null,w=>{CORE.room=w;}):()=>{};
let on=true;
const light=()=>{const s=document.getElementById('stage');if(!bg||!s)return;const r=s.getBoundingClientRect();back({set:{cy:1-(r.top+r.height/2)/innerHeight}});};
CORE.set=o=>{const b={};for(const k of ['energy','warp','mood'])if(k in o)b[k]=o[k];if('on' in o){on=o.on;b.dim=on?0:1;o={...o,on:on&&!document.hidden};}core({set:o});if(Object.keys(b).length)back({set:b});};
CORE.start=ms=>core({start:ms});CORE.pulse=()=>{core({pulse:1});back({pulse:1});};
const look=o=>{core({set:o});back({set:o});};
addEventListener('pointermove',e=>e.pointerType==='mouse'&&e.isTrusted&&(e.clientX||e.clientY)&&look({tx:e.clientX/innerWidth*2-1,ty:e.clientY/innerHeight*2-1}),{passive:true});
addEventListener('scroll',light,{passive:true});addEventListener('resize',light);setInterval(light,1500);light();
document.addEventListener('visibilitychange',()=>{core({set:{on:on&&!document.hidden}});back({set:{on:!document.hidden}});});
})();
