/* The core and the space behind it, drawn on the graphics card like a game scene:
   core   an arc reactor of brushed metal, copper coils and plasma, with rings of light around it. Rendered in HDR, then bloom, lens streak, colour fringe and film tone mapping.
   space  the room behind everything: fog lit by the core, light shafts, a glossy floor, floating dust.
   CORE.set({energy, warp, on}), CORE.start(ms), CORE.pulse().
   Both run in their own threads where the browser can do that, so loading data or changing views never makes them stutter; this file is then both the page's part and the thread's. */
(()=>{
const PAGE=typeof document!=='undefined';
const TRI='attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0,1);}';
const NOISE=`float h(float n){return fract(sin(n*127.1)*43758.5);}
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`;
function kit(gl){
 const prog=(v,f)=>{const p=gl.createProgram();for(const [t,s] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS)&&!gl.isContextLost())throw Error(gl.getShaderInfoLog(x));gl.attachShader(p,x);}
  gl.bindAttribLocation(p,0,'p');gl.linkProgram(p);const u={},n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS)||0;for(let i=0;i<n;i++){const k=gl.getActiveUniform(p,i).name;u[k]=gl.getUniformLocation(p,k);}return {p,u};};
 const buf=d=>{const x=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,x);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(d),gl.STATIC_DRAW);return x;};
 const use=(o,b,n)=>{gl.useProgram(o.p);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,n,gl.FLOAT,false,0,0);return o.u;};
 return {prog,buf,use};}
/* a slow graphics card gets fewer pixels, not a slow app; if fewer pixels don't help (a phone in low-power mode), the sharpness comes back */
function pacer(limit,low,apply){let n=0,sum=0,was=0,fixed=false,q=1;return {get q(){return q;},reset(){n=sum=0;},tick(dt){if(dt>250)return;n++;sum+=dt;if(n<50)return;const a=sum/n;n=sum=0;if(fixed&&a<limit*2.1)return;
 if(was){if(a>was*.9&&a<limit*2.1){q=Math.min(1,q/.8);fixed=true;was=0;return apply();}was=0;}
 if(a>limit&&q>low){q*=.8;was=a;apply();}}};}

/* ---------- the reactor ---------- */
function reactor(cv){
const S={boot:0,energy:0,warp:0,on:true,tx:0,ty:0,calm:false},Q={e:0,w:0,mx:0,my:0,t:20,k:1,b0:0,bd:0};
const O={alpha:true,antialias:false,premultipliedAlpha:true,powerPreference:'high-performance'},gl2=cv.getContext('webgl2',O),gl=gl2||cv.getContext('webgl',O);if(!gl)return null;
let HDR=false,G=null,A,P,E,D,U,Z,bufs,rt=null,NL,N=900,NS=260;
const FS=()=>`precision highp float;
uniform vec2 R;uniform float T,B,E,K;uniform vec2 M;
const float TAU=6.2831853;float px;${NOISE}
mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1,0,0,0,c,s,0,-s,c);}
mat3 ry(float a){float c=cos(a),s=sin(a);return mat3(c,0,-s,0,1,0,s,0,c);}
mat3 rz(float a){float c=cos(a),s=sin(a);return mat3(c,s,0,-s,c,0,0,0,1);}
float ln(float r,float q,float w){return smoothstep(w+px,w,abs(r-q));}
float gw(float r,float q,float k){return exp(-abs(r-q)*k);}
float seg(float a,float n,float d){float f=fract(a/TAU*n),s=n*px*.35;return smoothstep(0.,s,f)*smoothstep(d,d-s,f);}
float bd(float r,float a,float b){return smoothstep(a-px,a,r)*smoothstep(b+px,b,r);}
vec3 hit(vec3 o,vec3 d,mat3 m,float z){vec3 n=m*vec3(0,0,1),c=n*z;vec3 w=o+d*(dot(c-o,n)/dot(d,n)),p=(w-c)*m;return vec3(length(p.xy),atan(p.y,p.x)+TAU*.5,w.z);}
float st(float i){return smoothstep(i*.085,i*.085+.32,B);}
float ease(float x){return 1.-pow(1.-x,3.);}
float sweep(float a,float s){return step(mod(a,TAU)/TAU,s);}
// a studio around the metal: a long soft light above, a cold rim from the left, a warm one from the right
vec3 env(vec3 v){return vec3(.62,.82,1.)*2.1*exp(-pow((v.y-.62)*4.2,2.))+vec3(.12,.52,.95)*1.7*exp(-pow((v.x+.72)*4.6,2.))+vec3(1.,.62,.34)*.75*exp(-pow((v.x-.74)*5.,2.))*exp(-pow((v.y+.25)*2.4,2.))+vec3(.016,.030,.045)*(1.4+v.y);}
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
 mat3 m=ry(M.x)*rx(M.y);float I=0.,W=0.,s,r,a,e;vec3 q;vec4 col=vec4(0);
 float hum=.86+.14*sin(T*2.1)*sin(T*1.3+1.),pw=(.55+.75*E)*hum;
 const vec3 ICE=vec3(.13,.62,1.),HOT=vec3(.62,.93,1.);
 /* ---- behind the reactor: rings of light ---- */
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
 /* gyroscope rings pass behind and in front */
 float Ib=0.,If=0.,Wb=0.,Wf=0.;
 for(int i=0;i<3;i++){float k=float(i);s=st(5.+k*.7);mat3 g=m*rz(T*.05*(1.+k)+k*2.1)*rx(1.12+.22*sin(T*.21+k*1.7))*ry(T*(.10+.035*k)*(mod(k,2.)*2.-1.));
  q=hit(o,d,g,0.);r=q.x;a=q.y+T*.2;float z=.93-.07*k;
  float l=s*(.75*ln(r,z,.0018)*(.35+.65*seg(a,2.,.6))+.42*bd(r,z-.026,z-.009)*seg(a,64.,.3)*seg(a+1.,2.,.45)+.05*gw(r,z,40.));
  float hd=pow(max(0.,cos(a*.5-T*(.5+.13*k)-k*2.)),90.),wt=s*(2.4*ln(r,z,.004)+.34*gw(r,z,75.))*hd,fz=smoothstep(-.03,.03,q.z);
  Ib+=l*(1.-fz)*.6;If+=l*fz;Wb+=wt*(1.-fz)*.6;Wf+=wt*fz;}
 col.rgb+=ICE*(I+Ib)+HOT*Wb;
 /* ---- the machine: each part flies in and locks ---- */
 float sp=pw*st(3.); // plasma light on the metal
 // outer housing: gunmetal, ten panels, bolts
 s=ease(st(2.));q=hit(o,d,m,-.10-(1.-s)*1.1);q.x/=mix(1.35,1.,s);r=q.x;a=q.y+(1.-s)*1.6;
 {float n=10.,f=abs(fract(a/TAU*n)-.5)*2.,side=(1.-f)*r*TAU/n*.5-.004,dir=fract(a/TAU*n)<.5?-1.:1.;
  vec4 h1=metal(q,m,d,.605,.705,.012,side,dir,vec3(.15,.19,.235),.8*sp*gw(r,.60,20.));
  float en=bd(r,.672,.690)*seg(a+T*0.,150.,.35);h1.rgb*=1.-.55*en;h1.rgb*=1.-.6*ln(r,.660,.0016); // engraved scale
  {float ba=(fract(a/TAU*20.)-.5)*TAU/20.*r;vec2 bp=vec2(r-.632,ba);float bl=length(bp);float bo=smoothstep(.0115,.0095,bl);h1.rgb=mix(h1.rgb,vec3(.22,.27,.33)*(.10+1.0*smoothstep(.2,1.,dot(normalize(vec3(bp*90.,1.)),normalize(vec3(.5,.5,.7))))),bo*h1.a);h1.rgb*=1.-.7*ln(bl,.0125,.0015)*h1.a;}
  h1.rgb+=h1.a*ICE*1.6*bd(r,.645,.6505)*seg(a+T*.10,5.,.42)*(.5+pw); // light channel
  over(col,h1*s);}
 // plasma chamber
 s=st(3.);q=hit(o,d,m,.0);r=q.x;a=q.y-T*.05;
 {float in_=bd(r,.470,.606);over(col,vec4(vec3(.004,.012,.02),1.)*in_*s);
  float n=10.,f=abs(fract(a/TAU*n)-.5)*2.;float sw=vn(vec2(a*7.+T*.6,r*30.-T*1.8))*.6+vn(vec2(a*19.-T*1.1,r*60.+T))*.4;
  float core=exp(-pow((r-.540)*24.,2.));
  col.rgb+=s*in_*(ICE*(.35+1.6*sw)*core*1.45+HOT*pow(core,5.)*(.3+1.5*sw)*1.25)*(.35+pw);
  col.rgb+=s*ICE*(.20+.30*E)*gw(r,.54,13.)*hum;}
 // coils: metal cores with copper windings, in front of the plasma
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
  k.rgb*=1.-.6*bd(r,.446,.458)*seg(a,120.,.4);over(col,k*s);
  float v=.5+.5*sin(q.y*9.+T*5.)*sin(q.y*5.-T*3.7),w=.418+E*.012*v*sin(q.y*46.+T*13.);col.rgb+=s*(HOT*1.5*ln(r,w,.0016)+ICE*.30*gw(r,w,46.))*(.6+E);}
 // the lens: dark glass with a soft reflection, so the clock stays readable
 s=st(4.6);q=hit(o,d,m,.20);r=q.x;
 {float in_=smoothstep(.416+px,.416,r);vec3 n=m*normalize(vec3(vec2(cos(q.y-3.14159),sin(q.y-3.14159))*r*1.35,1.));float f=pow(clamp(r/.416,0.,1.),5.);
  vec4 g=vec4(vec3(.003,.012,.022)*(1.+2.*f),.80)*in_;g.rgb+=in_*(env(reflect(d,n))*(.028+.30*f)+ICE*.30*f*pw);over(col,g*s);
  a=q.y+T*.12;float i2=.75*bd(r,.352,.362)*seg(a,3.,.36)+.6*ln(r,.376,.0014)*seg(a+.5,3.,.72)+.30*bd(r,.384,.394)*seg(q.y-T*.05,120.,.3);
  col.rgb+=s*(ICE*i2+HOT*1.2*bd(r,.350,.364)*seg(a,3.,.03));}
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
function init(){rt=null;G=kit(gl);HDR=false;if(gl2&&(gl.getExtension('EXT_color_buffer_half_float')||gl.getExtension('EXT_color_buffer_float'))){HDR=true;const x=target(4,4);HDR=x.ok;drop(x);}
 A=G.prog(TRI,FS());P=G.prog(PV,PF);E=G.prog(SV,SF);D=G.prog(TRI,DN());U=G.prog(TRI,UP());Z=G.prog(TRI,FIN());
 const pts=[],xyz=[];for(let i=0;i<N;i++){const y=1-2*(i+.5)/N,r=Math.sqrt(1-y*y),t=i*2.39996323;xyz.push([Math.cos(t)*r,y,Math.sin(t)*r]);pts.push(...xyz[i],((i*7919)%101)/101);}
 const lines=[];for(let i=0;i<N;i+=2)for(const j of [i+21,i+34]){if(j<N&&(i*31+j)%3){lines.push(...xyz[i],.8,...xyz[j],.4);}}NL=lines.length/4;
 const sp=[];let x=7;const rn=()=>(x=(x*16807)%2147483647)/2147483647;for(let i=0;i<NS*4;i++)sp.push(rn());
 bufs={q:G.buf([-1,-1,3,-1,-1,3]),p:G.buf(pts),l:G.buf(lines),s:G.buf(sp)};gl.disable(gl.DEPTH_TEST);gl.blendFunc(gl.ONE,gl.ONE);}
let css=0,dpr=1,last=0,raf=0,lost=false;
const pace=pacer(21,.42,()=>fit());
function fit(){const w=Math.round(css*dpr*pace.q);if(w>0&&cv.width!==w)cv.width=cv.height=w;}
function chain(){const w=cv.width;if(rt&&rt.w===w)return;if(rt)[rt.s,...rt.d].forEach(drop);const d=[];let k=w;for(let i=0;i<5;i++){k=Math.max(4,k>>1);d.push(target(k,k));}rt={w,s:target(w,w),d};}
const k=(dt,r)=>1-Math.exp(-dt*r);
const tex=(i,t)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);},into=t=>{gl.bindFramebuffer(gl.FRAMEBUFFER,t?t.f:null);gl.viewport(0,0,t?t.w:cv.width,t?t.h:cv.height);};
function draw(now,dt){const s=dt/1000;
 if(Q.bd&&S.boot<1)S.boot=Math.min(1,(now-Q.b0)/Q.bd);
 Q.e+=(S.energy-Q.e)*k(s,4.5);Q.w+=(S.warp-Q.w)*k(s,S.warp>Q.w?9:2.6);Q.mx+=(S.tx-Q.mx)*k(s,3);Q.my+=(S.ty-Q.my)*k(s,3);
 Q.t+=s*(1+Q.w*7+Q.e*.7+(S.boot<1?2.2*(1-S.boot):0));if(Q.k<1)Q.k=Math.min(1,Q.k+s/1.15);
 const T=Q.t,mx=Q.mx*.17+Math.sin(T*.23)*.12,my=Q.my*.14+Math.cos(T*.19)*.09-.03,b=S.boot,B=b*b*(3-2*b)*.35+b*.65,K=Q.k<1?1-Math.pow(1-Q.k,2.2):0,en=Math.min(1.3,Q.e+Q.w*.5);
 if(!cv.width||!css)return;chain();
 const un=u=>{gl.uniform2f(u.R,cv.width,cv.height);gl.uniform1f(u.T,T);gl.uniform1f(u.B,B);gl.uniform1f(u.E,en);gl.uniform1f(u.K,K);gl.uniform2f(u.M,mx,my);gl.uniform1f(u.D,dpr*pace.q*Math.max(.8,css/760));return u;};
 into(rt.s);gl.disable(gl.BLEND);un(G.use(A,bufs.q,2));gl.drawArrays(gl.TRIANGLES,0,3);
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
const S={on:true,energy:0,warp:0,tx:0,ty:0,calm:false,cy:.6,fl:.2,dim:0},Q={e:0,w:0,mx:0,my:0,t:40,cy:.6,d:0,k:1};
const gl=cv.getContext('webgl',{alpha:false,antialias:false,powerPreference:'high-performance'});if(!gl)return null;let G,A,P,bufs,N=110;
const FS=`precision highp float;uniform vec2 R,M;uniform float T,E,CY,FL,DM,K;${NOISE}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
void main(){vec2 f=gl_FragCoord.xy/R;float as=R.x/R.y,sc=min(1.,as*1.7);vec2 p=vec2((f.x-.5)*as,f.y-CY)/sc-M*vec2(.03,.02);float d=length(p);
 float hz=FL;vec3 c=mix(vec3(.004,.012,.022),vec3(.001,.004,.009),smoothstep(0.,.9,d));
 // fog in two depths, lit by the core
 vec2 w=vec2(fb(p*1.7+vec2(T*.018,0.)),fb(p*1.7+vec2(5.2,-T*.014)));float n=fb(p*2.6+w*1.9+M*.05),n2=fb(p*5.5-w*1.2+vec2(-T*.03,T*.01)+M*.12);
 float li=1./(1.+d*d*16.);
 c+=vec3(.020,.105,.170)*pow(n,2.)*(1.6*li+.10)*(1.+.7*E);c+=vec3(.05,.24,.36)*pow(n*n2,1.6)*li*1.7*(1.+E);
 // light shafts
 float a=atan(p.y,p.x);float s=vn(vec2(a*4.+T*.03,T*.05))*vn(vec2(a*9.-T*.05,7.));c+=vec3(.03,.16,.25)*s*s*(1.2+2.*E)*exp(-d*2.4)*smoothstep(.12,.5,d)*2.;
 // floor: glossy tiles in perspective, the core mirrored in them
 float y=hz-f.y;if(y>0.){float z=.09/(y+.004),x=((f.x-.5)*as-M.x*.02)*z*9.;float fade=smoothstep(0.,.05,y)*exp(-z*.16);vec2 g=vec2(x,z*5.+T*.0);
  vec2 q=abs(fract(g)-.5),ww=vec2(z*9.*as/R.x,z*z*55./R.y)*1.4;float l=max(smoothstep(.5-ww.x-.012,.5,q.x),smoothstep(.5-ww.y-.012,.5,q.y));
  float r=h2(floor(g)),rf=exp(-pow(p.x*(3.4+y*5.),2.))*(.45+.55*vn(vec2(x*2.,z*22.)))*exp(-y*4.5);
  c=mix(c,vec3(.0015,.006,.011),.75*smoothstep(0.,.04,y));c+=vec3(.05,.27,.40)*rf*(.55+.45*r)*(.8+.8*E);c+=vec3(.03,.17,.26)*l*fade*(.25+2.*rf);}
 c+=vec3(.03,.16,.24)*exp(-abs(f.y-hz)*46.)*exp(-pow(p.x*1.5,2.))*(.7+.5*E);
 if(K<1.)c+=vec3(.10,.42,.6)*(1.-K)*(1.-K)*exp(-abs(d-K*1.5)*14.)*.5;
 c*=1.-.45*DM;vec2 v=f-.5;c*=1.-dot(v,v)*.9;
 c=1.-exp(-c*1.7);c=pow(c,vec3(.94));c+=(h2(gl_FragCoord.xy+fract(T*7.)*37.)-.5)*.012;gl_FragColor=vec4(c,1);}`;
/* dust: far specks and a few large out-of-focus ones close to the eye */
const PV=`attribute vec4 p;uniform vec2 R,M;uniform float T,CY,D,E,DM;varying float v,z;
void main(){z=p.z;float sp=.006+.02*z;vec2 q=vec2(fract(p.x+T*sp*(.4+.6*p.w)+.02*sin(T*.3+p.w*40.)),fract(p.y+T*sp*.7))*1.3-.15;q+=M*(.01+.06*z)*vec2(1,1);
 vec2 l=vec2((q.x-.5)*R.x/R.y,q.y-CY);v=(.10+.9/(1.+dot(l,l)*14.))*(.4+.6*sin(T*(.5+p.w)+p.x*50.)*sin(T*.3+p.y*30.))*(1.+E)*(1.-.5*DM);gl_Position=vec4(q*2.-1.,0,1);gl_PointSize=D*(z>.86?14.+46.*(z-.86)*7.:1.2+2.2*z);}`;
const PF=`precision mediump float;varying float v,z;void main(){float d=length(gl_PointCoord-.5)*2.;float a=z>.86?smoothstep(1.,.88,d)*(.55+.45*smoothstep(.5,.95,d))*.055:exp(-d*d*4.)*.55;gl_FragColor=vec4(vec3(.30,.78,1.)*a*max(v,0.),0.);}`;
function init(){G=kit(gl);A=G.prog(TRI,FS);P=G.prog(PV,PF);let x=11;const rn=()=>(x=(x*16807)%2147483647)/2147483647,l=[];for(let i=0;i<N*4;i++)l.push(rn());bufs={q:G.buf([-1,-1,3,-1,-1,3]),p:G.buf(l)};gl.blendFunc(gl.ONE,gl.ONE);}
let W=0,H=0,last=0,raf=0,lost=false;const pace=pacer(44,.4,()=>fit());
function fit(){const f=Math.min(1,Math.sqrt(620000/(W*H||1)))*pace.q,w=Math.round(W*f),h=Math.round(H*f);if(w>0&&(cv.width!==w||cv.height!==h)){cv.width=w;cv.height=h;}}
const k=(dt,r)=>1-Math.exp(-dt*r);
function draw(dt){const s=dt/1000;Q.e+=(S.energy-Q.e)*k(s,3);Q.w+=(S.warp-Q.w)*k(s,S.warp>Q.w?9:2.2);Q.mx+=(S.tx-Q.mx)*k(s,2.4);Q.my+=(S.ty-Q.my)*k(s,2.4);Q.cy+=(S.cy-Q.cy)*k(s,9);Q.d+=(S.dim-Q.d)*k(s,3);Q.t+=s*(1+Q.w*9);if(Q.k<1)Q.k=Math.min(1,Q.k+s/1.5);
 if(!cv.width||!W)return;gl.viewport(0,0,cv.width,cv.height);const en=Math.min(1.4,Q.e+Q.w*.8);
 const un=u=>{gl.uniform2f(u.R,cv.width,cv.height);gl.uniform2f(u.M,Q.mx+Math.sin(Q.t*.09)*.5,Q.my+Math.cos(Q.t*.07)*.4);gl.uniform1f(u.T,Q.t);gl.uniform1f(u.E,en);gl.uniform1f(u.CY,Q.cy);gl.uniform1f(u.FL,S.fl);gl.uniform1f(u.DM,Q.d);gl.uniform1f(u.K,Q.k);gl.uniform1f(u.D,cv.width/W);};
 gl.disable(gl.BLEND);un(G.use(A,bufs.q,2));gl.drawArrays(gl.TRIANGLES,0,3);gl.enable(gl.BLEND);un(G.use(P,bufs.p,4));gl.drawArrays(gl.POINTS,0,N);}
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
CORE.set=o=>{const b={};for(const k of ['energy','warp'])if(k in o)b[k]=o[k];if('on' in o){on=o.on;b.dim=on?0:1;o={...o,on:on&&!document.hidden};}core({set:o});if(Object.keys(b).length)back({set:b});};
CORE.start=ms=>core({start:ms});CORE.pulse=()=>{core({pulse:1});back({pulse:1});};
const look=o=>{core({set:o});back({set:o});};
addEventListener('pointermove',e=>e.pointerType==='mouse'&&e.isTrusted&&(e.clientX||e.clientY)&&look({tx:e.clientX/innerWidth*2-1,ty:e.clientY/innerHeight*2-1}),{passive:true});
addEventListener('scroll',light,{passive:true});addEventListener('resize',light);setInterval(light,1500);light();
document.addEventListener('visibilitychange',()=>{core({set:{on:on&&!document.hidden}});back({set:{on:!document.hidden}});});
})();
