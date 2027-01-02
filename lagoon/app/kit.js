/* The building kit: turns simple part descriptions into bevelled 3D parts,
   and the same parts into a Roblox Studio script. 1 unit = 1 stud, y is up. */
import * as THREE from './lib/three.module.min.js';
import { RoundedBoxGeometry } from './lib/RoundedBoxGeometry.js';
import { mergeGeometries } from './lib/BufferGeometryUtils.js';
import { COMMON, SURF, defs } from './glsl.js';
import { roadShape, roadPaint, roadLine, roadBlocks, unroll, CARS } from './road.js';
import { SWARMS } from './swarm.js';
import { soundKind } from './sound.js';
import { LAYER, MEAN, glMean } from './tex.js';
import { sculpt, beads } from './sculpt.js';
import { KINDS, cleanAnimal, statue } from './fauna.js';

const V = THREE.Vector3, M4 = THREE.Matrix4, D = Math.PI / 180;
export const SHAPES = ['box', 'cyl', 'ball', 'wedge', 'cone', 'ring', 'capsule', 'tube', 'lathe', 'plate', 'road', 'sculpt'];
export const PROPS = ['tree', 'palm', 'bush', 'plant', 'fern', 'flower', 'grass', 'rock', 'crystal', 'lamp', 'car', 'swarm', 'pine', 'jungletree', 'vine', 'log', 'mushroom', 'orchid', 'reeds', 'lilypads', 'nest', 'animal', 'treefern', 'banana', 'bamboo', 'heliconia', 'bromeliad', 'stream', 'sound'];
export const heard = parts => [...parts.filter(o => o.p === 'sound'), ...flatten(parts).filter(o => o.p === 'swarm' || o.mat === 'water' || o.mat === 'falls')]; // what can be heard in a scene
export const flatten = parts => parts.flatMap(o => o.p === 'sound' ? [] : o.p === 'stream' ? stream(o) : o.p === 'animal' && o.mat !== 'alive' ? statue(o, clean) : unroll(o, clean)); // roads get their barriers, cars become parts

/* ---------- materials ---------- */
// surf: 0 smooth, 1 brushed metal, 2 wood, 3 stone, 4 fabric, 5 fine plastic, 6 marble, 7 concrete and asphalt, 8 car paint
const MATS = {
  paint:   { rough: .34, metal: 0, coat: .8, surf: 5, rbx: 'SmoothPlastic' },
  plastic: { rough: .42, metal: 0, surf: 5, rbx: 'SmoothPlastic' },
  metal:   { rough: .3, metal: 1, surf: 1, rbx: 'Metal' },
  gold:    { rough: .22, metal: 1, surf: 1, rbx: 'Metal', color: '#ffc861' },
  glass:   { rough: .04, metal: 0, glass: 1, rbx: 'Glass' },
  wood:    { rough: .6, metal: 0, tex: ['wood', 5, .8, .5], rbx: 'Wood' },
  stone:   { rough: .88, metal: 0, tex: ['rock', 7, .9, 1.6], rbx: 'Slate' },
  concrete:{ rough: .84, metal: 0, tex: ['rock', 13, .3, .25], rbx: 'Concrete' },
  marble:  { rough: .16, metal: 0, coat: .6, surf: 6, rbx: 'Marble' },
  fabric:  { rough: .95, metal: 0, surf: 4, rbx: 'Fabric' },
  rubber:  { rough: .78, metal: 0, surf: 0, rbx: 'SmoothPlastic' },
  ice:     { rough: .08, metal: 0, glass: .55, rbx: 'Ice' },
  asphalt: { rough: .9, metal: 0, tex: ['asphalt', 6, .9, .5], rbx: 'Asphalt', color: '#3b3f43' },
  carpaint:{ rough: .3, metal: .35, coat: 1, surf: 8, rbx: 'SmoothPlastic' },
  glass2:  { rough: .07, metal: 0, coat: 1, surf: 0, rbx: 'Glass', color: '#10181e' },
  wax:     { rough: .42, metal: 0, surf: 5, sss: .9, rbx: 'SmoothPlastic' },
  jelly:   { rough: .12, metal: 0, coat: .8, surf: 0, sss: 1, rbx: 'SmoothPlastic' },
  mirror:  { rough: .06, metal: 0, coat: .5, surf: 0, reflect: .85, rbx: 'Marble' },
  neon:    { rough: .45, metal: 0, glow: .55, rbx: 'Neon' },
  leaf:    { rough: .8, metal: 0, tex: ['moss', 5, 1, 1.6], rbx: 'LeafyGrass' },
  dirt:    { rough: .95, metal: 0, tex: ['soil', 6, .9, 1.2], rbx: 'Ground' },
  bark:    { rough: .92, metal: 0, tex: ['bark', 7, 1, 2.4], rbx: 'Wood' },
  moss:    { rough: .95, metal: 0, tex: ['moss', 4, 1, 1.8], rbx: 'LeafyGrass' },
  mossrock:{ rough: .9, metal: 0, tex: ['mossrock', 8, 1, .9], rbx: 'Slate' },
  sandstone:{ rough: .92, metal: 0, tex: ['sandstone', 9, 1, 1.4], rbx: 'Sandstone' },
  litter:  { rough: .9, metal: 0, tex: ['litter', 7, 1, 1.6], rbx: 'Ground' },
  planks:  { rough: .7, metal: 0, tex: ['planks', 8, 1, .9], rbx: 'WoodPlanks' },
  sand:    { rough: .96, metal: 0, tex: ['dry', 7, .8, .7], rbx: 'Sand' },
  snow:    { rough: .7, metal: 0, tex: ['snow', 9, .9, .9], sss: .3, rbx: 'Snow' },
  fur:     { rough: .95, metal: 0, tex: ['fur', 1.1, .75, .5], rbx: 'Fabric' },
  feather: { rough: .55, metal: 0, tex: ['feather', .8, .6, .35], rbx: 'SmoothPlastic' },
  skin:    { rough: .5, metal: 0, surf: 5, sss: .35, rbx: 'SmoothPlastic' },
  water:   { rough: .05, metal: 0, water: 1, rbx: 'Glass', color: '#2c5147' },
  falls:   { rough: .3, metal: 0, falls: 1, rbx: 'Glass', color: '#dcebf0' },
};
export const MAT_NAMES = Object.keys(MATS).filter(k => k !== 'glass2');
export const FX = ['rough', 'metal', 'bump', 'noise', 'sss', 'rim', 'glow', 'reflect']; // what agents may set on any part
const fxOf = o => { const r = {}; let any = false; for (const k of FX) if (o[k] != null) { r[k] = o[k]; any = true; } return any ? r : null; };

export function dress(mat, U, o = {}) {
  Object.assign(mat.defines ||= {}, defs());
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, mat.userData.fx);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
varying vec3 vW; varying vec3 vO; varying vec3 vNo; ${o.obj ? 'attribute vec3 obj;' : ''} uniform float uTime, uWind; ${o.vhead || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vO=${o.obj ? 'obj' : 'position'}; vNo=normal;
${o.wind ? `{ vec3 ip=(modelMatrix*instanceMatrix*vec4(0,0,0,1)).xyz; float k=${o.wind};
 float g=sin(uTime*1.3+ip.x*.35+ip.z*.22)*.6+sin(uTime*2.9+ip.x*.9-ip.z*.7)*.25+sin(uTime*.45+ip.z*.12)*.5;
 vec3 push=vec3(g,-.12*abs(g),g*.55)*uWind*k; transformed+=(transpose(mat3(instanceMatrix))*push)/max(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),1e-4); }` : ''} ${o.vbody || ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
{ vec4 wp=vec4(transformed,1.);
#ifdef USE_INSTANCING
 wp=instanceMatrix*wp;
#endif
 vW=(modelMatrix*wp).xyz; }`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vO; varying vec3 vNo;\n' + COMMON + SURF + (o.fx ? FX_HEAD : '') + (o.wind || o.see ? 'uniform vec4 uSee;\n' : '') + (o.fhead || ''))
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nfloat bumpH=0.;\n' + (o.wind || o.see ? OPEN : '') + (o.color || '') + (o.fx ? FX_COLOR : '') + '\nif(uWet>.01&&vW.y>uWater){ float wu=uWet*(.4+.6*abs(inverseTransformDirection(normalize(vNormal),viewMatrix).y)); diffuseColor.rgb*=1.-.3*wu; roughnessFactor*=1.-.5*wu; }\n')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=bumpN(normal,-vViewPosition,bumpH);\n' + (o.normal || ''))
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
if(vW.y<uWater){ float dp=uWater-vW.y; reflectedLight.directDiffuse*=1.+(causticRGB(vW.xz+uSun.xz*dp)*2.6-.35)*uCaust*smoothstep(0.,.5,dp)*exp(-dp*.16); reflectedLight.directSpecular*=.15; }
else if(vW.y<uWater+3.2&&uCaust>0.){ vec3 wn=inverseTransformDirection(normal,viewMatrix); /* ripples of light thrown back up */
  reflectedLight.indirectDiffuse+=diffuseColor.rgb*uSunCol*caustic(vW.xz*.8+vW.y*.7)*uCaust*.16*max(.35-wn.y,0.)*(1.-(vW.y-uWater)/3.2); }
${o.light || ''}${o.fx ? FX_LIGHT : ''}`)
      .replace('#include <opaque_fragment>', (o.out || '') + (o.fx ? FX_OUT : '') + '\n#include <opaque_fragment>\nif(!(dot(abs(gl_FragColor.rgb),vec3(1.))<400.)) gl_FragColor.rgb=dot(abs(diffuseColor.rgb),vec3(1.))<6.?diffuseColor.rgb*.5:vec3(.12);')
      .replace('#include <fog_fragment>', 'gl_FragColor.rgb=atmos(gl_FragColor.rgb,vW);');
  };
  mat.customProgramCacheKey = () => JSON.stringify(o);
  return mat;
}

/* per part extras: procedural noise, normal detail, light inside the material, a Fresnel rim, flat mirrors */
const OPEN = `if(uSee.w>0.){ vec3 sa=uSee.xyz-cameraPosition,sb=vW-cameraPosition; float sl=length(sa),sd=length(sb),al=dot(sb,sa)/sl,off=length(sb-sa/sl*al)/max(al,.05); float go=max(1.-smoothstep(1.,2.4,sd),al>0.&&al<sl-.9?1.-smoothstep(.13,.24,off):0.); if(go>hash(gl_FragCoord.xy+mod(floor(uTime*60.),16.)*7.3)) discard; }
`; // leaves right before the eye, or between it and the one you watch, make way
const FX_HEAD = 'uniform vec4 uFxA; uniform vec4 uFxRim; uniform float uFxMir,uMirY,uMirOn; uniform sampler2D uMir2; uniform mat4 uMir2M;\n';
const FX_COLOR = `if(uFxA.w>0.){ float w=warp(vO.xz*.45+vO.y*.37,0.),w2=tri(vO,3.4); diffuseColor.rgb*=mix(1.,.42+.95*w+.25*w2,uFxA.w); roughnessFactor=clamp(roughnessFactor*mix(1.,.45+.9*w2+.3*w,uFxA.w),.04,1.); }
if(uFxA.x>0.) bumpH=bumpH*(1.+uFxA.x)+(tri(vO,2.3)*.07+tri(vO,7.)*.03+tri(vO,23.)*.006)*uFxA.x;`;
const FX_LIGHT = `if(uFxA.y>0.){ vec3 sl=(viewMatrix*vec4(uSun,0.)).xyz, vv=normalize(vViewPosition); float nl=dot(normal,sl), wrap=max(0.,(nl+.6)/1.6)-max(0.,nl), back=pow(max(dot(-vv,normalize(sl+normal*.4)),0.),3.), thin=pow(1.-abs(dot(normal,vv)),2.);
 vec3 deep=diffuseColor.rgb*(.35+diffuseColor.rgb)*vec3(1.15,.95,.85); reflectedLight.directDiffuse+=uFxA.y*deep*(uSunCol*(wrap*.9+back*1.5+thin*.18)+uHorizon*.16); }`;
const FX_OUT = `{ float nv=max(dot(normal,normalize(vViewPosition)),0.); if(uFxMir>0.&&uMirOn>.5){ vec3 wn=inverseTransformDirection(normal,viewMatrix); float up=smoothstep(.85,.97,wn.y)*(1.-smoothstep(.15,.4,abs(vW.y-uMirY)));
 if(up>0.){ vec4 m=uMir2M*vec4(vW.x,uMirY,vW.z,1.); vec2 q=m.xy/m.w+wn.xz*.07; vec4 mi=texture2D(uMir2,clamp(q,.002,.998)); vec3 rd=reflect(normalize(vW-cameraPosition),vec3(0.,1.,0.)); vec3 re=mix(skyBase(rd),mi.rgb/max(mi.a,.01),smoothstep(.1,.9,mi.a)); outgoingLight=mix(outgoingLight,re,up*clamp(uFxMir*(.22+.85*pow(1.-nv,3.)),0.,1.)); } }
 if(uFxRim.a>0.) outgoingLight+=uFxRim.rgb*pow(1.-nv,2.6)*uFxRim.a*(uHorizon*.7+uSunCol*.55+.12); }`;

const SURF_CODE = [
  '',
  'float n1=tri(vO*vec3(1.,14.,1.),3.); roughnessFactor*=.8+.5*n1; diffuseColor.rgb*=.94+.1*n1;',
  `{ vec3 q=vO; float g=warp(vec2(q.x*.35+q.y*.2,q.z*.35+q.y*.8)*1.2,0.); float r=sin((q.x*.6+g*3.2+q.y*.4)*9.); float f=tri(q*vec3(1.,1.,.12),24.);
  diffuseColor.rgb*=.78+.16*r*g+.28*f; roughnessFactor*=.85+.4*f; bumpH=f*.006; }`,
  '{ float a=tri(vO,1.1),b=tri(vO,5.),c=tri(vO,22.); diffuseColor.rgb*=.74+.24*a+.16*b+.12*c; bumpH=a*.03+b*.03+c*.006; }',
  '{ float w=sin(vO.x*90.)*sin(vO.y*90.+vO.z*90.); diffuseColor.rgb*=.92+.08*w; bumpH=w*.002; }',
  '{ float c=tri(vO,2.2); roughnessFactor*=.9+.25*c; }',
  '{ float v=abs(warp(vO.xz*.55+vO.y*.4,0.)-.5)*7.; diffuseColor.rgb*=mix(vec3(.58,.6,.63),vec3(1.),smoothstep(0.,.8,v)); }',
  '{ float a=tri(vO,.55),b=tri(vO,6.),c=tri(vO,26.),far=1.-smoothstep(.02,.2,length(fwidth(vO))); diffuseColor.rgb*=.84+.2*a+(.12*b+.16*c-.14)*far; roughnessFactor*=.94+.1*a; bumpH=(b*.006+c*.007)*far; }',
  '{ float c=tri(vO,34.),far=1.-smoothstep(.01,.08,length(fwidth(vO))); diffuseColor.rgb*=1.+(step(.8,c)*.05-.01)*far; }',
];
// machined seams, sunk into the surface
const PANEL = `{ float s=max(groove(vO.x+.37,1.6,.03),max(groove(vO.y+.21,1.3,.03),groove(vO.z+.45,1.9,.03)));
 float id=hash(floor(vec2(vO.x/1.6+vO.y*3.,vO.z/1.9)+.5)); diffuseColor.rgb*=(1.-.62*s)*(.95+.07*id); roughnessFactor=mix(roughnessFactor*(.85+.4*id),.8,s); bumpH-=s*.02; }`;

const texCode = (n, size, k, b) => `{ vec4 q=tx3(vO/${size.toFixed(2)},${LAYER[n]}.); float h=q.a; vec3 t=q.rgb/${glMean(n)}; diffuseColor.rgb*=mix(vec3(1.),t,${k.toFixed(2)})*(.86+.28*vnoise(vO.xz*.23+vO.y*.31)); diffuseColor.rgb*=mix(1.,.62+.76*h,${Math.min(1, b * .5).toFixed(2)}); roughnessFactor=clamp(roughnessFactor*(1.12-.24*h),.04,1.); bumpH=h*${(size * .012 * b).toFixed(4)}; }`;
export const SHELLS = 9; // layers of a coat: each one only shows where a hair is still that long
const FUR = 'if(vSh>0.){ vec3 fq=vO*58.; vec3 fi=floor(fq),ff=fract(fq)-.5; float hr=hash(fi.xy+fi.z*17.3),th=.35+.65*hash(fi.zy*1.7+fi.x*3.1); vec3 fj=vec3(hr,hash(fi.yz+4.),hash(fi.xz+9.))-.5; float rd=length(ff-fj*.45); if(vSh>th||rd>.62*(1.-vSh*.75)) discard; diffuseColor.rgb*=.5+.72*vSh+.18*(hr-.5); } else diffuseColor.rgb*=.62;';
const PATTERN = {
  plume: '{ float rz=vO.z*33.+vO.y*13.+vnoise(vO.xy*11.+vO.z*7.)*1.5,rw=floor(rz),an=atan(vO.x,vO.y-.35)*7.5+mod(rw,2.)*.5; vec2 id=vec2(floor(an),rw),f=vec2(fract(an)-.5,fract(rz)); float e=length(vec2(f.x*1.25,f.y*.9)),t=smoothstep(.74,.2,e),nr=1.-smoothstep(.12,.5,fwidth(rz)),hr=hash(id); float brb=sin((f.y*2.2+abs(f.x)*3.4)*26.)*.5+.5,sh0=smoothstep(.06,.0,abs(f.x)); diffuseColor.rgb*=mix(1.,(.62+.5*smoothstep(.0,.75,f.y))*(.86+.28*hr)*(.88+.2*brb)*(1.+.25*sh0)+.28*smoothstep(.55,.7,e)*step(.3,f.y),nr); bumpH=(t*.0075+f.y*.004+brb*.0006)*nr; }', // coats
  stripe: '{ float a=vnoise(vO.xy*2.2)*2.4; float s=sin(vO.z*13.+a*2.+abs(vO.x)*3.); diffuseColor.rgb*=mix(1.,.16,smoothstep(.45,.8,s)*smoothstep(-.1,.25,vnoise(vO.zy*3.)-.2)); }',
  rosette: '{ vec3 n=triW(vO); vec2 q=(n.x>n.y&&n.x>n.z?vO.zy:n.y>n.z?vO.xz:vO.xy)*5.2; vec2 i=floor(q); float d=9.; for(int a=-1;a<2;a++) for(int b=-1;b<2;b++){ vec2 c=i+vec2(a,b); d=min(d,length(q-c-.5-.32*vec2(hash(c)-.5,hash(c+7.)-.5))); } float ring=smoothstep(.2,.27,d)*(1.-smoothstep(.38,.46,d))*step(.33,vnoise(q*2.6)); diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.22*(1.-smoothstep(.2,.3,d))),vec3(.03,.018,.01),ring*.94); }',
  spot: '{ float s=smoothstep(.62,.7,vnoise(vO.xz*9.+vO.y*3.)); diffuseColor.rgb*=1.-.55*s*step(.3,vO.y); roughnessFactor=.28; }',
  band: 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03,.02,.012),step(.5,fract(vO.z*9.)));',
  monarch: '{ float r=length(vO.xz); float v=smoothstep(.02,.0,abs(sin(atan(vO.z,vO.x)*7.))*r-.006); float e=smoothstep(.52,.62,r); diffuseColor.rgb*=.8+.5*vnoise(vO.xz*6.); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.02,.014,.01),max(v,e)); diffuseColor.rgb+=e*step(.72,vnoise(vO.xz*24.))*.5; }',
  clear: 'diffuseColor.a=.28+.3*step(.9,vnoise(vO.xz*vec2(40.,22.))); diffuseColor.rgb*=.7+.5*vnoise(vO.xz*30.);',
  blur: '{ float b=sin(vO.x*90.+vO.z*26.)*.5+.5; float bx=abs(vO.x); diffuseColor.rgb*=.8+.35*b; diffuseColor.a=mix(.62,.13,smoothstep(.12,.8,bx))*(.75+.35*b); }',
  barb: '{ float b=sin(vO.z*70.+abs(vO.x)*34.)*.5+.5; diffuseColor.rgb*=.72+.34*b*vnoise(vO.xz*9.)+.12; diffuseColor.rgb*=1.-.45*smoothstep(.55,1.2,-vO.z); }' };
const IRID = 'float irM=0.; { vec3 vn=normalize(vNormal); float nv=abs(dot(vn,normalize(vViewPosition))); float l=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b)),sat=(l-min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b)))/(l+.001); vec3 gz=diffuseColor.g>diffuseColor.r?mix(vec3(1.55,1.02,.25),vec3(.35,1.05,1.35),smoothstep(.35,.95,nv)):mix(vec3(1.5,.75,.2),vec3(1.1,.9,1.7),smoothstep(.3,.95,nv)); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*gz*1.25+l*.02,.85*smoothstep(.3,.7,sat)); roughnessFactor=mix(roughnessFactor,.3,sat); irM=.72*smoothstep(.35,.75,sat); }';
/* a creek: a winding strip of water with stones, reeds, ferns and lily pads along it */
function stream(o) { const c = new THREE.CatmullRomCurve3(o.path.map(q => new V(q[0], 0, q[1])), false, 'centripetal'), L = c.getLength(), n = Math.min(60, Math.max(6, Math.round(L / 1.2))), P = c.getSpacedPoints(n), l = [], r = [], out = [], h = i => { const q = Math.sin(i * 127.1 + L) * 43758.5; return q - Math.floor(q); }; P.forEach((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n, i + 1)], d = b.clone().sub(a).normalize(), w = o.wide / 2 * (.8 + .4 * h(i * 3)); l.push([p.x + d.z * w, -(p.z - d.x * w)]); r.push([p.x - d.z * w, -(p.z + d.x * w)]); for (const s of [1, -1]) { const e = w + .1, x = p.x + d.z * e * s, z = p.z - d.x * e * s, k = h(i * 7 + s); out.push({ p: 'rock', at: [x, -.12, z], s: .28 + h(i * 5 + s) * .45, color: '#8b9080' }); if (k > .72) out.push({ p: 'fern', at: [x + d.z * .7 * s, 0, z - d.x * .7 * s], s: .8 + k * .4 }); else if (k < .2) out.push({ p: 'reeds', at: [x, 0, z], s: .6 }); } if (i % 9 === 4) out.push({ p: 'lilypads', at: [p.x, .07, p.z], s: Math.min(.8, o.wide * .14) }); });
  const outline = [...l, ...r.reverse()], flatP = (y, mat, color) => ({ ...clean({ p: 'plate', at: [0, y, 0], rot: [-90, 0, 0], outline: [[0, 0], [1, 0], [0, 1]], depth: .03, bevel: 0, mat, color }), outline, solid: false }); return [flatP(.015, 'dirt', '#4a4230'), flatP(.05, 'water', o.color || '#2c5147'), ...out.map(clean).filter(Boolean)]; }
const WATER = '{ vec2 q=vW.xz; float t=uTime; bumpH=(vnoise(q*1.1+t*vec2(.35,.2))*.5+vnoise(q*2.7-t*vec2(.4,-.5))*.25+vnoise(q*6.+t*.8)*.08)*.05; diffuseColor.rgb*=.7+.5*vnoise(q*.35); }';
const FALLS = '{ float t=uTime,a=vO.x+vO.z; float s=vnoise(vec2(a*2.3,vO.y*.35+t*3.2))*.55+vnoise(vec2(a*6.1,vO.y*.8+t*5.))*.45; float e=smoothstep(.28,.72,s); diffuseColor.rgb=mix(vec3(.32,.45,.46),vec3(.95,.98,1.),e); diffuseColor.a=.35+.6*e; bumpH=s*.08; }';
export function makeMats(U) {
  const cache = new Map();
  const get = (name, color, panels, two, o = {}) => {
    if (o.noise && (MATS[name]?.tex || o.p === 'road')) o = { ...o, noise: 0 }; // a real scan needs no make-up
    const fx = fxOf(o), big = name === 'neon' && o.size && [o.size[0] * o.size[1], o.size[1] * o.size[2], o.size[0] * o.size[2]].sort((a, b) => b - a)[0] > 9, lying = (name === 'glass' || name === 'ice') && o.size && o.size[1] < .6 && o.size[0] * o.size[2] > 9, road = o.p === 'road' ? roadPaint(o) : '';
    const d = MATS[name] || MATS.paint, c = o.tints ? '#ffffff' : color || d.color || (d.tex ? '#' + new THREE.Color(...MEAN[d.tex[0]]).getHexString() : '#f2f4f3'), vc = !!o.tints, shell = o.shell || 0, skin = (o.pattern ? PATTERN[o.pattern] || '' : '') + (o.irid ? IRID : ''), k = [vc, skin, shell, name, c, !!panels, !!two, big, lying, road, fx ? JSON.stringify(fx) : ''].join();
    if (cache.has(k)) return cache.get(k);
    const phys = d.coat || d.glass;
    const m = new (phys ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)({ color: c, roughness: fx?.rough ?? d.rough, metalness: fx?.metal ?? d.metal, side: two || road || d.falls ? 2 : 0, vertexColors: vc });
    if (d.coat) { m.clearcoat = d.coat; m.clearcoatRoughness = .12; }
    let out = '';
    if (d.glow) { m.emissive.set(c); m.emissiveIntensity = big ? .18 : d.glow * Math.min(1.6, fx?.glow ?? 1); } else if (fx?.glow) { m.emissive.set(c); m.emissiveIntensity = Math.min(.9, fx.glow * .4); } // big glowing faces stay calm, small lamps may blaze
    if (lying) m.roughness = .4; // a puddle of ice on a road must not flash like a mirror
    const deep = fx?.sss ?? d.sss ?? 0, flip = fx?.reflect ?? d.reflect ?? 0, extra = !!(deep || flip || fx?.bump || fx?.noise || fx?.rim);
    if (d.glass) { m.transparent = true; m.opacity = d.glass === 1 ? .2 : .75; m.specularIntensity = 1; m.depthWrite = d.glass !== 1; m.envMapIntensity = 1.3;
      out = 'float fr=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.); diffuseColor.a=clamp(diffuseColor.a+fr*.7,0.,1.);'; }
    if (o.pattern === 'blur' || o.pattern === 'clear') { m.transparent = true; m.depthWrite = false; } if (d.water) { m.transparent = true; m.opacity = .82; m.envMapIntensity = 1.25; out = 'float fr=pow(1.-abs(dot(normal,normalize(vViewPosition))),4.); diffuseColor.a=clamp(.66+fr*.4,0.,1.);'; } if (d.falls) { m.transparent = true; m.depthWrite = false; }
    m.userData = { kit: name, hex: c }; if (extra) m.userData.fx = { uFxA: { value: new THREE.Vector4(fx?.bump || 0, deep, 0, fx?.noise || 0) }, uFxRim: { value: new THREE.Vector4(1, 1, 1, (fx?.rim || 0) * .16) }, uFxMir: { value: flip } };
    dress(m, U, { obj: 1, color: (road || (o.wing ? '' : d.tex ? texCode(...d.tex) : d.water ? WATER : d.falls ? FALLS : SURF_CODE[d.surf]) || '') + skin + (panels ? PANEL : '') + (shell ? FUR : ''), out, ...(o.irid ? { normal: 'metalnessFactor=irM;' } : {}), ...(shell ? { vhead: 'varying float vSh;', fhead: 'varying float vSh;', vbody: `vSh=(float(gl_InstanceID)+1.)/${SHELLS}.; transformed+=objectNormal*vSh*${shell.toFixed(4)}+vec3(0.,-.55,-.9)*vSh*vSh*${(shell * .8).toFixed(4)};` } : {}), ...(extra ? { fx: 1 } : {}) });
    cache.set(k, m); return m;
  };
  return { get };
}

/* ---------- reading a part ---------- */
const num = (v, d, a = -400, b = 400) => { v = +v; return Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d; };
const vec = (v, d, a, b) => Array.isArray(v) ? [0, 1, 2].map(i => num(v[i], d[i], a, b)) : typeof v === 'number' ? [num(v, d[0], a, b), num(v, d[1], a, b), num(v, d[2], a, b)] : d.slice();
const hex = c => /^#[0-9a-f]{6}$/i.test(c) ? c : /^#[0-9a-f]{3}$/i.test(c) ? '#' + [...c.slice(1)].map(x => x + x).join('') : null;
const pts = (v, n, max) => Array.isArray(v) ? v.filter(p => Array.isArray(p) && p.length >= n).slice(0, max).map(p => p.slice(0, n).map(x => num(x, 0))) : [];

const LIMIT = { rough: [.02, 1], metal: [0, 1], bump: [0, 3], noise: [0, 1], sss: [0, 1.5], rim: [0, 2], glow: [0, 3], reflect: [0, 1] }, fxClean = r => { const o = {}; for (const k of FX) if (r[k] != null && Number.isFinite(+r[k])) o[k] = num(r[k], 0, ...LIMIT[k]); return o; };
export function clean(r) { // anything in, a safe part or null out
  if (!r || typeof r !== 'object') return null;
  const p = String(r.p || r.shape || '');
  if (!SHAPES.includes(p) && !PROPS.includes(p)) return null;
  const o = { p, at: vec(r.at, [0, 0, 0]), rot: vec(r.rot, [0, 0, 0], -3600, 3600), color: hex(r.color), mat: MATS[r.mat] ? r.mat : 'paint' };
  o.size = vec(r.size, [1, 1, 1], .02, 300);
  if (PROPS.includes(p)) o.s = num(r.s ?? r.scale, 1, .1, 8);
  if (p === 'road') { const path = Array.isArray(r.path) ? r.path.filter(q => Array.isArray(q) && q.length > 1).slice(0, 60).map(q => q.length > 2 ? [num(q[0], 0) + o.at[0], num(q[1], 0, -5, 80) + o.at[1], num(q[2], 0) + o.at[2]] : [num(q[0], 0) + o.at[0], o.at[1], num(q[1], 0) + o.at[2]]) : []; if (path.length < (r.closed ? 3 : 2)) return null; return { p, path, at: [0, 0, 0], rot: [0, 0, 0], size: [1, 1, 1], color: o.color || '#3b3f43', mat: 'asphalt', wide: num(r.wide, 18, 6, 50), closed: !!r.closed, kerb: r.kerb !== false, lines: r.lines !== false, start: !!r.start, wall: ['barrier', 'tyres', 'rail', 'none'].includes(r.wall) ? r.wall : 'barrier', wallColor: hex(r.wallColor) || '#e2452f', kerbColor: hex(r.kerbColor) || hex(r.wallColor) || '#e2452f', ...(r.done ? { done: true } : {}), ...fxClean(r) }; }
  if (p === 'sound') { const kind = soundKind(r.kind); if (!kind) return null; return { p, kind, at: o.at, rot: [0, 0, 0], size: [1, 1, 1], color: null, mat: 'paint', r: r.r === 0 ? 0 : num(r.r ?? r.radius, 24, 3, 200), vol: num(r.vol ?? r.volume, .6, .02, 1), ...(r.every ? { every: num(r.every, 12, .5, 300) } : {}) }; }
  if (p === 'car') { o.style = CARS.includes(r.style) ? r.style : 'coupe'; if (hex(r.trim)) o.trim = hex(r.trim); }
  if (p === 'animal') return cleanAnimal(r, o);
  if (p === 'stream') { o.path = pts(r.path, 2, 24).map(q => [q[0] + o.at[0], q[1] + o.at[2]]); if (o.path.length < 2) return null; o.wide = num(r.wide, 4, 1, 14); o.at = [0, 0, 0]; return o; }
  if (p === 'sculpt') { const b = Array.isArray(r.form) ? r.form : [], one = b.length && Array.isArray(b[0]) && typeof b[0][0] === 'number' ? [b] : b; o.form = one.slice(0, 40).map(c => pts(c, 4, 24)).filter(c => c.length); if (!o.form.length) return null; for (const c of o.form) for (const q of c) q[3] = Math.max(.01, Math.abs(q[3])); o.blend = num(r.blend, .35, 0, 4); if (PATTERN[r.pattern]) o.pattern = r.pattern; if (r.irid) o.irid = 1; if (Array.isArray(r.tints)) o.tints = o.form.map((_, i) => hex(r.tints[i]) || o.color || '#9a9a92'); }
  if (p === 'swarm') { o.kind = SWARMS[r.kind] ? r.kind : 'birds'; o.radius = num(r.radius, 12, 1, 90); o.count = Math.round(num(r.count ?? r.n, 50, 3, ['rain', 'snow'].includes(o.kind) ? 1200 : 500)); o.speed = num(r.speed, 1, .1, 4); return o; }
  Object.assign(o, fxClean(r));
  if (r.bevel != null) o.bevel = num(r.bevel, .08, 0, 5);
  if (r.panels) o.panels = true;
  if (r.r != null) o.r = num(r.r, .2, .01, 60);
  if (p === 'tube') { o.path = pts(r.path, 3, 40); if (o.path.length < 2) return null; o.r = o.r || .15; }
  if (p === 'lathe') { o.profile = pts(r.profile, 2, 40).map(q => [Math.max(0, q[0]), q[1]]); if (o.profile.length < 2) return null; }
  if (p === 'plate') { o.outline = pts(r.outline, 2, 60); if (o.outline.length < 3) return null; o.depth = num(r.depth, .3, .02, 100); }
  if (p === 'ring') o.arc = num(r.arc, 360, 5, 360);
  if (r.n > 1) { o.n = Math.round(num(r.n, 1, 1, 60)); if (r.radius) { o.radius = num(r.radius, 3, .1, 200); o.sweep = num(r.sweep, 360, -360, 360); o.start = num(r.start, 0, -360, 360); } else o.step = vec(r.step, [1, 0, 0]); }
  if (r.mirror === 'x' || r.mirror === 'z') o.mirror = r.mirror;
  if (Array.isArray(r.spin)) o.spin = vec(r.spin, [0, 0, 0], -720, 720);
  if (Array.isArray(r.pivot)) o.pivot = vec(r.pivot, [0, 0, 0]);
  if (r.bob) o.bob = num(r.bob, .2, 0, 5);
  return o;
}
const STAGES = ['island', 'deck', 'jungle', 'meadow', 'canyon', 'snow', 'sea', 'avatar'], TIMES = ['morning', 'noon', 'sunset', 'night'];
export const MOOD = { fog: [0, 1], bloom: [0, 2.5], rays: [0, 2], soft: [0, 1], exposure: [.5, 1.7] }; // left out = the engine's own taste
export function cleanScene(s = {}) {
  const mood = {}; for (const k in MOOD) if (s[k] != null && Number.isFinite(+s[k])) mood[k] = num(s[k], 0, ...MOOD[k]);
  return { ...mood, name: String(s.name || 'Untitled sketch').slice(0, 60), stage: STAGES.includes(s.stage) ? s.stage : 'island', time: TIMES.includes(s.time) ? s.time : 'morning',
    ...(s.ambience === 'none' || soundKind(s.ambience) ? { ambience: s.ambience === 'none' ? 'none' : soundKind(s.ambience) } : {}), ...(s.sky === 'cycle' || s.sky === 'still' ? { sky: s.sky } : {}), waves: num(s.waves, .35, 0, 1), plants: num(s.plants, .6, 0, 1), size: num(s.size, 12, 5, 90) };
}
/* One line of Fern's answer at a time: {"scene":{…}} or {"p":"box",…} */
export function readLine(line) {
  line = line.trim().replace(/,$/, ''); if (line[0] !== '{') return null;
  let j; try { j = JSON.parse(line); } catch { return null; }
  if (j.scene) return { scene: cleanScene(j.scene) };
  const part = clean(j); return part && { part };
}

/* every place a part stands: repeats, circles and mirrors, as matrices */
export function places(o) {
  const base = new M4().compose(new V(...o.at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...o.rot.map(a => a * D))), new V(1, 1, 1)), out = [];
  for (let i = 0; i < (o.n || 1); i++) {
    const m = base.clone();
    if (o.radius) { const a = o.sweep / (Math.abs(o.sweep) === 360 ? o.n : Math.max(1, o.n - 1)) * i * D + (o.start || 0) * D; // stand on a circle round "at", facing out
      m.copy(new M4().makeTranslation(...o.at).multiply(new M4().makeRotationY(a)).multiply(new M4().makeTranslation(0, 0, o.radius)).multiply(new M4().makeRotationFromEuler(new THREE.Euler(...o.rot.map(a => a * D))))); }
    else if (i) m.premultiply(new M4().makeTranslation(o.step[0] * i, o.step[1] * i, o.step[2] * i));
    out.push(m);
    if (o.mirror) out.push(m.clone().premultiply(new M4().makeScale(o.mirror === 'x' ? -1 : 1, 1, o.mirror === 'z' ? -1 : 1)));
  }
  return out;
}

export function geometry(o) {
  const [w, h, d] = o.size, m = Math.min(w, h, d), bev = Math.min(o.bevel ?? Math.min(.09, m * .16), m * .49); let g;
  switch (o.p) {
    case 'box': g = bev < .004 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, bev > .25 ? 5 : 3, bev); break;
    case 'cyl': { const r = .5, b = Math.min(bev, h * .49, w * .25), rx = w / 2, prof = [[0, -h / 2]];
      for (let i = 0; i <= 4; i++) { const a = i / 4 * 90 * D; prof.push([rx - b + b * Math.sin(a), -h / 2 + b - b * Math.cos(a)]); }
      for (let i = 0; i <= 4; i++) { const a = i / 4 * 90 * D; prof.push([rx - b + b * Math.cos(a), h / 2 - b + b * Math.sin(a)]); }
      prof.push([0, h / 2]); g = lathe(prof, rx > 3 ? 96 : 48); g.scale(1, 1, d / w); break; }
    case 'ball': g = new THREE.SphereGeometry(.5, 48, 32); g.scale(w, h, d); break;
    case 'cone': { const rt = Math.min(o.r || 0, w / 2) || .001; g = lathe([[0, -h / 2], [w / 2 - bev, -h / 2], [w / 2, -h / 2 + bev * .6], [Math.max(rt, .02), h / 2 - .02], [0, h / 2]], 48); g.scale(1, 1, d / w); break; }
    case 'capsule': { const r = Math.min(w, h) / 2; g = new THREE.CapsuleGeometry(r, Math.max(.001, h - 2 * r), 10, 32); g.scale(1, 1, d / w); break; }
    case 'ring': { const t = o.r || .15; g = new THREE.TorusGeometry(Math.max(.05, w / 2 - t), t, 18, 96, (o.arc || 360) * D); g.rotateX(-Math.PI / 2); g.scale(1, h > 1.01 || h < .99 ? Math.min(h / (2 * t), 40) : 1, d / w); break; }
    case 'wedge': { const s = new THREE.Shape(); s.moveTo(-d / 2, -h / 2); s.lineTo(d / 2, -h / 2); s.lineTo(d / 2, h / 2); s.closePath();
      const b = Math.min(bev, m * .12); g = new THREE.ExtrudeGeometry(s, { depth: w - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 2 }); g.translate(0, 0, -w / 2 + b); g.rotateY(-Math.PI / 2); break; }
    case 'plate': { const s = new THREE.Shape(o.outline.map(q => new THREE.Vector2(...q))), b = Math.min(o.bevel ?? .05, o.depth * .45);
      g = new THREE.ExtrudeGeometry(s, { depth: o.depth - 2 * b, bevelEnabled: b > .004, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 3, curveSegments: 12 }); g.translate(0, 0, -o.depth / 2 + b); break; }
    case 'tube': { const c = new THREE.CatmullRomCurve3(o.path.map(q => new V(...q)), false, 'centripetal'); g = new THREE.TubeGeometry(c, Math.min(120, o.path.length * 12), o.r, 14); break; }
    case 'lathe': g = lathe(o.profile, 64); break;
    case 'road': g = roadShape(o); break;
    case 'sculpt': g = sculpt(o, geometry.fine || 1); break;
    default: return null;
  }
  return g;
}
function lathe(prof, seg) { return new THREE.LatheGeometry(prof.map(q => new THREE.Vector2(...q)), seg); }

function baked(g, mtx) { // ready to merge: own-space position kept in "obj"
  g = g.index ? g.toNonIndexed() : g.clone();
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'obj' && k !== 'color') g.deleteAttribute(k);
  if (!g.attributes.obj) g.setAttribute('obj', g.attributes.position.clone());
  g.applyMatrix4(mtx);
  if (mtx.determinant() < 0) for (const k of Object.keys(g.attributes)) { const a = g.attributes[k].array; for (let i = 0; i < a.length; i += 9) for (let j = 0; j < 3; j++) { const t = a[i + 3 + j]; a[i + 3 + j] = a[i + 6 + j]; a[i + 6 + j] = t; } }
  return g;
}

/* parts -> meshes. Still parts of one material become one mesh, which keeps phones quick. */
export function buildParts(parts, mats, { merge = true } = {}) {
  const root = new THREE.Group(), still = new Map(), moving = [], feet = []; let count = 0;
  const box = new THREE.Box3();
  for (const o of flatten(parts)) {
    if (!SHAPES.includes(o.p)) continue;
    let g; try { g = geometry(o); } catch { continue; }
    if (!g) continue;
    const mat = mats.get(o.mat, o.color, o.panels, false, o);
    for (const m of places(o)) {
      if (++count > 1600) break;
      if (o.spin || o.bob || !merge) {
        const pivot = o.pivot ? new V(...o.pivot) : new V().setFromMatrixPosition(m), rel = new M4().makeTranslation(-pivot.x, -pivot.y, -pivot.z).multiply(m);
        const me = new THREE.Mesh(baked(g, rel), mat); me.position.copy(pivot); shade(me, o); root.add(me);
        if (o.spin || o.bob) moving.push({ me, y: pivot.y, spin: o.spin, bob: o.bob || 0, ph: count });
        box.expandByObject(me);
      } else { if (!still.has(mat)) still.set(mat, []); const b = baked(g, m); b.computeBoundingBox(); box.union(b.boundingBox); if (o.p === 'road') for (const q of roadLine(o).pts) feet.push(new THREE.Box3().setFromCenterAndSize(new V(q.x, q.y, q.z), new V(o.wide * 1.5 + 4, 1, o.wide * 1.5 + 4))); else { b.boundingBox.tris = b; feet.push(b.boundingBox); } still.get(mat).push(b); }
    }
    g.dispose();
  }
  for (const [mat, list] of still) { const me = new THREE.Mesh(list.length > 1 ? mergeGeometries(list) : list[0], mat); shade(me, { mat: mat.userData.kit }); root.add(me); }
  return { root, moving, box, feet, count };
}
const shade = (me, o) => { const see = o.mat === 'glass', lit = o.mat === 'neon', wet = o.mat === 'water' || o.mat === 'falls'; me.castShadow = !see && !lit && !wet; me.receiveShadow = !see; if (see) me.renderOrder = 3; if (wet) me.renderOrder = 2; };
export function move(list, t) { for (const a of list) { if (a.spin) a.me.rotation.set(a.spin[0] * D * t, a.spin[1] * D * t, a.spin[2] * D * t); if (a.bob) a.me.position.y = a.y + Math.sin(t * 1.6 + a.ph) * a.bob; } }

/* ---------- Roblox Studio script ---------- */
const X = new M4(), T = (x, y, z) => new M4().makeTranslation(x, y, z);
function blocks(o) { // [Roblox shape, size, own matrix]; curves become rows of simple parts
  const [w, h, d] = o.size, upright = new M4().makeRotationZ(Math.PI / 2), out = [];
  const cyl = (dia, len, m) => out.push(['Cylinder', [len, dia, dia], m.clone().multiply(upright)]);
  const rod = (a, b, r) => { const A = new V(...a), B = new V(...b), L = A.distanceTo(B); if (L < .01) return; const q = new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), B.clone().sub(A).normalize()); cyl(r * 2, L, new M4().compose(A.add(B).multiplyScalar(.5), q, new V(1, 1, 1))); };
  switch (o.p) {
    case 'box': out.push(['Block', o.size, X]); break;
    case 'wedge': out.push(['Wedge', o.size, X]); break;
    case 'ball': if (Math.max(w, h, d) - Math.min(w, h, d) < .02) out.push(['Ball', o.size, X]); else out.push(['Ellipsoid', o.size, X]); break;
    case 'cyl': cyl(w, h, X); break;
    case 'capsule': { const r = Math.min(w, h) / 2, L = h - 2 * r; if (L > .02) cyl(2 * r, L, X); for (const s of L > .02 ? [-1, 1] : [1]) out.push(['Ball', [2 * r, 2 * r, 2 * r], T(0, s * L / 2, 0)]); break; }
    case 'cone': { const top = Math.min((o.r || 0) * 2, w); for (let i = 0; i < 6; i++) cyl(w + (top - w) * (i + .5) / 6, h / 6, T(0, -h / 2 + h / 12 + h / 6 * i, 0)); break; }
    case 'lathe': for (let i = 1; i < o.profile.length; i++) { const [a, y0] = o.profile[i - 1], [b, y1] = o.profile[i], H = Math.abs(y1 - y0); if (H < .02) continue; const n = Math.abs(a - b) > .3 ? 3 : 1; for (let k = 0; k < n; k++) { const f = (k + .5) / n; if (a + (b - a) * f > .02) cyl(2 * (a + (b - a) * f), H / n, T(0, y0 + (y1 - y0) * f, 0)); } } break;
    case 'tube': { const c = new THREE.CatmullRomCurve3(o.path.map(q => new V(...q)), false, 'centripetal'), P = c.getSpacedPoints(Math.min(24, (o.path.length - 1) * 4)); for (let i = 1; i < P.length; i++) rod(P[i - 1].toArray(), P[i].toArray(), o.r); break; }
    case 'sculpt': { for (const [x, y, z, r] of beads(o).slice(0, 60)) out.push(['Ball', [2 * r, 2 * r, 2 * r], T(x, y, z)]); break; }
    case 'ring': { const t = o.r || .15, R = Math.max(.05, w / 2 - t), n = Math.max(3, Math.round(24 * o.arc / 360)), p = i => { const a = o.arc * D * i / n; return [R * Math.cos(a), 0, -R * Math.sin(a) * d / w]; }; for (let i = 0; i < n; i++) rod(p(i), p(i + 1), t); break; }
    case 'plate': { const ys = o.outline.map(q => q[1]), lo = Math.min(...ys), hi = Math.max(...ys), n = 10, H = (hi - lo) / n;
      for (let i = 0; i < n; i++) { const y = lo + H * (i + .5), xs = []; o.outline.forEach((a, k) => { const b = o.outline[(k + 1) % o.outline.length]; if ((a[1] > y) !== (b[1] > y)) xs.push(a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); }); xs.sort((a, b) => a - b);
        for (let k = 0; k + 1 < xs.length; k += 2) if (xs[k + 1] - xs[k] > .02) out.push(['Block', [xs[k + 1] - xs[k], H, o.depth], T((xs[k] + xs[k + 1]) / 2, y, 0)]); } break; }
  }
  return out;
}
export const PROP_BLOCKS = { // plants and props as small sets of kit parts
  tree: s => [{ p: 'cyl', size: [.5 * s, 3 * s, .5 * s], at: [0, 1.5 * s, 0], mat: 'wood', color: '#7a5a3e' }, ...[[0, 3.9, 0, 2.8], [1, 3.4, .3, 2], [-.9, 3.6, -.4, 2.1]].map(([x, y, z, r]) => ({ p: 'ball', size: [r * s, r * s, r * s], at: [x * s, y * s, z * s], mat: 'leaf', color: '#5fae4d' }))],
  palm: s => [{ p: 'tube', path: [[0, 0, 0], [.3 * s, 2.2 * s, 0], [.9 * s, 4.2 * s, 0]], r: .18 * s, mat: 'wood', color: '#9a7a55' }, ...[0, 60, 120, 180, 240, 300].map(a => ({ p: 'box', size: [.5 * s, .08 * s, 2.4 * s], at: [(.9 + Math.sin(a * D) * 1.1) * s, 4 * s, Math.cos(a * D) * 1.1 * s], rot: [18, a, 0], mat: 'leaf', color: '#4f9d4a' }))],
  bush: s => [[0, .5, 0, 1.3], [.6, .4, .2, .9], [-.5, .4, -.2, 1]].map(([x, y, z, r]) => ({ p: 'ball', size: [r * s, r * s, r * s], at: [x * s, y * s, z * s], mat: 'leaf', color: '#63b356' })),
  plant: s => [0, 72, 144, 216, 288].map(a => ({ p: 'box', size: [.45 * s, .06 * s, 1.2 * s], at: [Math.sin(a * D) * .5 * s, .7 * s, Math.cos(a * D) * .5 * s], rot: [-35, a, 0], mat: 'leaf', color: '#3f9150' })),
  fern: s => PROP_BLOCKS.plant(s * .8),
  flower: s => [{ p: 'cyl', size: [.06 * s, .7 * s, .06 * s], at: [0, .35 * s, 0], mat: 'leaf', color: '#5da24e' }, { p: 'ball', size: [.3 * s, .3 * s, .3 * s], at: [0, .75 * s, 0], mat: 'plastic', color: '#ff9f8a' }],
  grass: () => [], reeds: () => [], lilypads: s => [0, 1, 2, 3].map(i => ({ p: 'cyl', size: [1.3 * s, .05 * s, 1.3 * s], at: [Math.sin(i * 2.4) * 1.3 * s, .04 * s, Math.cos(i * 2.4) * 1.3 * s], mat: 'leaf', color: '#4f8a3c' })),
  pine: s => [{ p: 'cyl', size: [.6 * s, 3 * s, .6 * s], at: [0, 1.5 * s, 0], mat: 'bark' }, ...[0, 1, 2, 3].map(i => ({ p: 'cone', size: [(4 - i * .8) * s, 2.6 * s, (4 - i * .8) * s], at: [0, (3 + i * 1.5) * s, 0], mat: 'leaf', color: '#3f6b3a' }))],
  jungletree: s => [{ p: 'cyl', size: [1.7 * s, 17 * s, 1.7 * s], at: [0, 8.5 * s, 0], mat: 'bark' }, ...[[0, 18, 0, 9], [4, 16.5, 1, 6], [-3.5, 17, -2, 6.5]].map(([x, y, z, r]) => ({ p: 'ball', size: [r * s, r * .55 * s, r * s], at: [x * s, y * s, z * s], mat: 'leaf', color: '#3f7a35' }))],
  vine: s => [{ p: 'cyl', size: [.14 * s, 8 * s, .14 * s], at: [0, -4 * s, 0], mat: 'leaf', color: '#47702f' }],
  log: s => [{ p: 'cyl', size: [1.5 * s, 7 * s, 1.5 * s], at: [0, .6 * s, 0], rot: [0, 0, 90], mat: 'bark' }],
  mushroom: s => [[0, 0, 1], [.5, .2, .7], [-.35, .35, .55]].flatMap(([x, z, k]) => [{ p: 'cyl', size: [.16 * s * k, .7 * s * k, .16 * s * k], at: [x * s, .35 * s * k, z * s], mat: 'wax', color: '#e9dfc8' }, { p: 'ball', size: [.8 * s * k, .4 * s * k, .8 * s * k], at: [x * s, .72 * s * k, z * s], mat: 'wax', color: '#b4532f' }]),
  orchid: s => PROP_BLOCKS.flower(s), stream: () => [], heliconia: s => PROP_BLOCKS.flower(s * 1.6), bromeliad: s => PROP_BLOCKS.fern(s), treefern: s => PROP_BLOCKS.palm(s * .7), banana: s => PROP_BLOCKS.palm(s * .6), bamboo: s => [0, 1, 2, 3, 4, 5, 6].map(i => ({ p: 'cyl', size: [.24 * s, 9 * s, .24 * s], at: [Math.sin(i * 2.4) * s, 4.5 * s, Math.cos(i * 2.4) * s], rot: [Math.cos(i * 2.4) * 6, 0, -Math.sin(i * 2.4) * 6], mat: 'bark', color: '#8fa04a' })), animal: () => [],
  nest: s => [{ p: 'ring', size: [2.2 * s, 1, 2.2 * s], r: .3 * s, at: [0, .35 * s, 0], mat: 'bark', color: '#8a6a44' }, { p: 'cyl', size: [1.9 * s, .2 * s, 1.9 * s], at: [0, .12 * s, 0], mat: 'moss' }],
  rock: s => [{ p: 'box', size: [1.5 * s, 1 * s, 1.2 * s], at: [0, .35 * s, 0], rot: [8, 30, 12], mat: 'stone', color: '#8f958f' }],
  crystal: s => [{ p: 'box', size: [.4 * s, 1.8 * s, .4 * s], at: [0, .8 * s, 0], rot: [6, 45, 8], mat: 'neon', color: '#7fe3d4' }],
  lamp: s => [{ p: 'cyl', size: [.16 * s, 2.6 * s, .16 * s], at: [0, 1.3 * s, 0], mat: 'metal', color: '#dfe5e2' }, { p: 'ball', size: [.6 * s, .6 * s, .6 * s], at: [0, 2.8 * s, 0], mat: 'neon', color: '#ffe2ae' }],
};
export function rows(parts, extra) { // Roblox parts as table rows; extra(part, place number) adds to the end of a row
  const out = [], f = x => String(+x.toFixed(3));
  for (const o of flatten(parts)) {
    const list = o.p === 'road' ? roadBlocks(o).map(clean) : SHAPES.includes(o.p) ? [o] : (PROP_BLOCKS[o.p]?.(o.s || 1) || []).map(q => ({ ...clean({ ...q, color: o.color && q.mat !== 'wood' && q.mat !== 'metal' ? o.color : q.color }), under: 1 }));
    for (const q of list) places(o).forEach((m, k) => {
      const own = q.under ? m.clone().multiply(places(q)[0]) : m;
      for (const [shape, size, l] of blocks(q)) {
        const w = own.clone().multiply(l), e = w.elements;
        if (w.determinant() < 0) for (let i = 0; i < 3; i++) e[i] *= -1; // these shapes look the same mirrored
        const kit = MATS[q.mat] || MATS.paint, c = new THREE.Color(q.color || kit.color || '#f2f4f3').getHexString();
        out.push(`{"${shape}","${kit.rbx}","${c}",${size.map(f)},${[e[12], e[13], e[14], e[0], e[4], e[8], e[1], e[5], e[9], e[2], e[6], e[10]].map(f)},${kit.glass ? (kit.glass === 1 ? .6 : .2) : 0}${extra ? extra(o, k) : ''}}`);
      }
    });
  }
  return out;
}
export function roomFor(size, parts) { let far = 0; for (const o of parts) if (o.p === 'road') for (const q of roadLine(o).pts) far = Math.max(far, Math.hypot(q.x, q.z) + o.wide / 2 + 3); return Math.min(125, Math.max(size, far / .86)); } // a track needs flat ground under all of it
export function luau(name, parts) {
  const safe = name.replace(/[^\w \-]/g, '').trim() || 'Sketch';
  const all = rows(parts).slice(0, 2500);
  return `--[[ ${safe}: ${all.length} parts. In Roblox Studio: View > Command Bar, paste, Enter. Undo with Ctrl+Z. ]]
local P={
${all.join(',\n')}
}
local model=Instance.new("Model") model.Name="${safe}"
for _,r in ipairs(P) do
	local shape=r[1]
	local p=Instance.new(shape=="Wedge" and "WedgePart" or "Part")
	if shape=="Ball" or shape=="Cylinder" then p.Shape=Enum.PartType[shape] end
	p.Size=Vector3.new(r[4],r[5],r[6])
	p.CFrame=CFrame.new(r[7],r[8],r[9],r[10],r[11],r[12],r[13],r[14],r[15],r[16],r[17],r[18])
	p.Material=Enum.Material[r[2]] p.Color=Color3.fromHex(r[3]) p.Transparency=r[19]
	if shape=="Ellipsoid" then local m=Instance.new("SpecialMesh") m.MeshType=Enum.MeshType.Sphere m.Parent=p end
	p.Anchored=true p.TopSurface=Enum.SurfaceType.Smooth p.BottomSurface=Enum.SurfaceType.Smooth
	p.Parent=model
end
model.Parent=workspace
game:GetService("Selection"):Set({model})
game:GetService("ChangeHistoryService"):SetWaypoint("Add ${safe}")
print("Added ${safe}: "..#P.." parts")
`;
}
