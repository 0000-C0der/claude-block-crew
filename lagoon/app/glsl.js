/* Shared shader code: noise, domain warping, sky, Gerstner waves, water light. */
/* Phones get the PHONE versions below: the same look from far fewer sums per pixel. */
import { TEX } from './tex.js';
export const tier = { phone: false }, defs = () => tier.phone ? { PHONE: '' } : {};
export const COMMON = /* glsl */`
uniform float uTime, uFog, uWater, uCaust, uNight, uCloud, uWave, uWet, uRain;
uniform vec3 uSun, uSunCol, uZenith, uHorizon, uAbsorb, uScatter, uFloor;
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vnoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; mat2 m=mat2(1.6,1.2,-1.2,1.6); for(int i=0;i<4;i++){ s+=a*vnoise(p); p=m*p; a*=.5; } return s; }
/* domain warping: noise that is bent by more noise */
#ifdef PHONE
float warp(vec2 p,float t){ vec2 q=vec2(vnoise(p*1.7+t*.05),vnoise(p*1.7+vec2(5.2,1.3)-t*.04)); p+=1.9*q; float s=.5*vnoise(p); p=mat2(1.6,1.2,-1.2,1.6)*p; s+=.27*vnoise(p); p=mat2(1.6,1.2,-1.2,1.6)*p; return s+.17*vnoise(p); }
#else
float warp(vec2 p,float t){ vec2 q=vec2(fbm(p+t*.05),fbm(p+vec2(5.2,1.3)-t*.04)); return fbm(p+2.2*q); }
#endif
vec3 skyBase(vec3 d){
  float h=max(d.y,0.); float s=max(dot(d,uSun),0.);
  vec3 c=mix(uHorizon,uZenith,1.-exp(-h*3.4));
  c+=uSunCol*(pow(s,6.)*.05+pow(s,60.)*.12)*(1.-uNight*.7);
  return c; }
vec3 skyColor(vec3 d){
  vec3 c=skyBase(d); float s=max(dot(d,uSun),0.),cov=0.;
  if(d.y>.015){
    vec2 p=d.xz/(d.y+.16)*.75+uTime*.0035;
    float n=warp(p,uTime*.25);
#ifdef PHONE
 n=(n-.47)*1.55+.56;
#endif
 n+=(vnoise(p*5.+uTime*.01)-.5)*.16+(vnoise(p*12.-uTime*.012)-.5)*.08;
 float dens=smoothstep(1.-uCloud,1.22-uCloud*.6,n);
    float lit=clamp((n-warp(p+uSun.xz*.16,uTime*.25))*3.+.6,0.,1.);
    vec3 cl=mix(mix(uHorizon,uZenith,.35)*.95,uSunCol*.30+uHorizon*.62,lit)+uSunCol*pow(s,12.)*.16;
    cov=dens*smoothstep(.015,.2,d.y)*.9; c=mix(c,cl*(1.-.45*uNight),cov);
  }
  if(uNight>.01&&d.y>0.){ vec2 g=vec2(atan(d.z,d.x)*90.,d.y*130.); vec2 i=floor(g); float r=hash(i);
    c+=uNight*step(.987,r)*smoothstep(.45,.05,length(fract(g)-.5))*(.6+.4*sin(uTime*2.+r*90.))*smoothstep(0.,.35,d.y)*.9*(1.-min(cov*1.2,1.)); }
  return c; }
/* rings where drops hit standing water */
float rings(vec2 p){ float s=0.; for(int i=0;i<2;i++){ vec2 c=floor(p),f=fract(p)-.5; float h=hash(c),t=fract(uTime*(.9+h*.5)+h*7.); float d=length(f-(vec2(hash(c+3.7),hash(c+9.1))-.5)*.45),e=d-t*.42; s+=sin(e*55.)*smoothstep(.07,0.,abs(e))*(1.-t)*step(h,uRain*1.1); p=p*1.63+4.7; } return s; }
/* light bent by the waves and focused on the sea floor */
float caustic(vec2 p){ float t=uTime*.55+20.; vec2 q=mod(p*1.25,6.28318)-250.,i=q; float c=1.;
  for(int n=0;n<4;n++){ float k=t*(1.-3.5/float(n+1)); i=q+vec2(cos(k-i.x)+sin(k+i.y),sin(k-i.y)+cos(k+i.x)); c+=1./length(vec2(q.x/(sin(i.x+k)/.005),q.y/(cos(i.y+k)/.005))); }
  c=1.17-pow(c/4.,1.4); return min(pow(abs(c),8.),3.); }
vec3 causticRGB(vec2 p){ p+=.35*vec2(vnoise(p*.6+uTime*.1),vnoise(p*.6-uTime*.12));
#ifdef PHONE
 return vec3(caustic(p));
#endif
 return vec3(caustic(p),caustic(p+.035),caustic(p+.07)); }
vec3 atmos(vec3 c,vec3 w){
  vec3 v=w-cameraPosition; float dist=length(v); vec3 d=v/dist;
  if(w.y<uWater&&cameraPosition.y>uWater){ /* depth absorption: red dies first, blue last */
    float deep=uWater-w.y, path=min(deep/max(-d.y,.18),dist);
    vec3 tr=exp(-uAbsorb*(path+deep*.7));
    c=c*tr+uScatter*(1.-exp(-uAbsorb.b*2.2*path)); }
  float f=(1.-exp(-pow(max(dist-26.,0.)*uFog,1.5)))*exp(-max(w.y,0.)*.012);
  vec3 hz=skyBase(normalize(vec3(d.x,max(d.y,0.)*.4+.03,d.z)));
  return mix(c,hz,clamp(f,0.,.86)); }
`;
/* Gerstner waves: points move in circles, so crests get sharp and troughs wide */
export const GERSTNER = /* glsl */`
vec3 gerstner(vec2 p,vec2 dir,float len,float steep,inout vec3 T,inout vec3 B){
  float k=6.28318/len,c=sqrt(9.8/k)*.62; vec2 d=normalize(dir); float f=k*(dot(d,p)-c*uTime),a=steep/k,S=sin(f),C=cos(f);
  T+=vec3(-d.x*d.x*steep*S,d.x*steep*C,-d.x*d.y*steep*S); B+=vec3(-d.x*d.y*steep*S,d.y*steep*C,-d.y*d.y*steep*S);
  return vec3(d.x*a*C,a*S,d.y*a*C); }
vec3 sea(vec2 p,float amp,out vec3 N){ vec3 T=vec3(1,0,0),B=vec3(0,0,1),o=vec3(0);
  o+=gerstner(p,vec2(1,.35),17.,.16*amp,T,B); o+=gerstner(p,vec2(.7,-.6),9.5,.15*amp,T,B);
  o+=gerstner(p,vec2(.2,1.),6.1,.13*amp,T,B); o+=gerstner(p,vec2(-.6,.8),3.7,.11*amp,T,B); o+=gerstner(p,vec2(.9,.9),2.3,.09*amp,T,B);
  N=normalize(cross(B,T)); return o; }
`;
/* Surface looks, worked out in each part's own space, so nothing needs image files. */
export const SURF = TEX + /* glsl */`
float tri(vec3 p,float s){ vec3 n=abs(normalize(cross(dFdx(p),dFdy(p)))+1e-4); n/=n.x+n.y+n.z; return vnoise(p.yz*s)*n.x+vnoise(p.xz*s)*n.y+vnoise(p.xy*s)*n.z; }
float groove(float x,float gap,float w){ float d=abs(fract(x/gap+.5)-.5)*gap; float a=fwidth(x)*.9; return (1.-smoothstep(max(w*.4-a,0.),w+a,d))*min(1.,w/(a+1e-4)); }
vec3 bumpN(vec3 N,vec3 P,float h){ vec3 sx=dFdx(P),sy=dFdy(P),r1=cross(sy,N),r2=cross(N,sx); float det=dot(sx,r1);
  vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2); if(!(abs(det)>1e-14)) return N; float m=length(g)/abs(det); g*=.55/(.55+m); return normalize(abs(det)*N-g); }
`;
