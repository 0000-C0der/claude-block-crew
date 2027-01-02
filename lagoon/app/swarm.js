/* Swarms: hundreds of small lives in one draw call. Every path is worked out on the graphics chip from the clock, so all players see the same flock. */
import * as THREE from './lib/three.module.min.js';
import { COMMON, defs } from './glsl.js';
import { rng } from './nature.js';
export const SWARMS = { // flap speed, size, colour, glow, way of moving (0 flock, 1 falls, 2 rises, 3 drifts, 4 pours)
  birds: [9, 1, '#f4f6f5', 0, 0], bats: [14, .8, '#2b2438', 0, 0], butterflies: [13, .5, '#ffb14e', 0, 3], bees: [40, .3, '#ffc93f', 0, 3], fish: [7, .8, '#ff9a4a', 0, 0], fireflies: [0, .14, '#ffe680', 4, 3], petals: [3, .32, '#ffb3cb', 0, 1], leaves: [3, .4, '#d98a3c', 0, 1], rain: [0, 1, '#cfe0e8', .12, 4], snow: [0, .13, '#ffffff', .25, 1], embers: [0, .11, '#ff7a2e', 5, 2], dust: [0, .05, '#fff2d6', .6, 3] };
const shapes = new Map();
function shape(k) { // position + how far each point is out on a wing
  if (shapes.has(k)) return shapes.get(k).clone(); let p, w; const tri = (...a) => a.flat();
  if (k === 'birds' || k === 'bats') { const b = k === 'bats' ? .9 : .62; p = tri([0, 0, .55], [-.1, 0, -.4], [.1, 0, -.4], [0, .1, .2], [0, .02, -.75], [.16, 0, -.6], [.08, 0, .28], [.08, 0, -.2], [1.15, 0, -.25 * b], [-.08, 0, .28], [-1.15, 0, -.25 * b], [-.08, 0, -.2], [1.15, 0, -.25 * b], [.08, 0, -.2], [.6, 0, -.5 * b], [-1.15, 0, -.25 * b], [-.6, 0, -.5 * b], [-.08, 0, -.2]); w = [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 1, 0, .5, 1, .5, 0]; }
  else if (k === 'butterflies') { // two scalloped wings on each side and a small body
    p = []; w = []; const fore = [[.02, .06], [.3, .42], [.62, .74], [.9, .88], [1, .76], [.95, .5], [.84, .3], [.66, .08], [.02, .0]], hind = [[.02, .02], [.5, .08], [.72, -.1], [.76, -.34], [.64, -.56], [.44, -.72], [.28, -.66], [.14, -.42], [.02, -.12]]; for (const s of [1, -1]) for (const [L, y] of [[hind, 0], [fore, .012]]) { const c = [.42, L === fore ? .36 : -.26]; for (let i = 0; i < L.length; i++) { const a = L[i], b = L[(i + 1) % L.length]; for (const q of s > 0 ? [c, b, a] : [c, a, b]) { p.push(q[0] * s, y, q[1]); w.push(q[0]); } } }
    const g = new THREE.SphereGeometry(.5, 6, 5).toNonIndexed(); g.scale(.1, .1, .95); p.push(...g.attributes.position.array); for (let i = 0; i < g.attributes.position.count; i++) w.push(0); }
  else if (k === 'rain') { p = tri([-.02, 0, 0], [.02, 0, 0], [.014, .9, 0], [-.02, 0, 0], [.014, .9, 0], [-.014, .9, 0]); w = [1, 1, 0, 1, 0, 0]; }
  else if (k === 'bees') { p = tri([0, 0, .1], [.9, 0, .75], [.75, 0, -.1], [0, 0, 0], [.75, 0, -.1], [.55, 0, -.75], [0, 0, .1], [-.75, 0, -.1], [-.9, 0, .75], [0, 0, 0], [-.55, 0, -.75], [-.75, 0, -.1], [.06, 0, .5], [-.06, 0, .5], [0, .05, -.5]); w = [0, 1, .9, 0, .9, .7, 0, .9, 1, 0, .7, .9, 0, 0, 0]; }
  else if (k === 'fish') { const g = new THREE.SphereGeometry(.5, 8, 6).toNonIndexed(); g.scale(.34, .7, 1.3); p = [...g.attributes.position.array, 0, 0, -.5, 0, .42, -1.05, 0, -.42, -1.05]; w = Array.from({ length: p.length / 3 }, (_, i) => Math.max(0, .25 - p[i * 3 + 2])); }
  else if (k === 'petals' || k === 'leaves') { p = tri([0, 0, -.5], [.32, .08, 0], [0, 0, .5], [0, 0, -.5], [0, 0, .5], [-.32, .08, 0]); w = [0, 0, 0, 0, 0, 0]; }
  else { const g = new THREE.OctahedronGeometry(.5, 1); p = [...g.attributes.position.array]; w = p.map(() => 0).slice(0, p.length / 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('wing', new THREE.Float32BufferAttribute(w, 1)); g.computeVertexNormals(); shapes.set(k, g); return g.clone();
}
const looks = new WeakMap();
export function swarm(o, U, detail) {
  const kind = SWARMS[o.kind] ? o.kind : 'birds', [flap, size, tint, glow, way] = SWARMS[kind], n = Math.max(3, Math.round(o.count * (kind === 'rain' ? 2.4 : 1) * Math.min(1, .45 + detail * .55))), g = shape(kind), R = rng(kind + o.at.join()), A = new Float32Array(n * 4), B = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { A.set([Math.floor(R() * 3) * 2.1, R(), R(), R()], i * 4); B.set([o.radius, o.speed, size * (o.s || 1) * (.75 + R() * .5), R()], i * 4); } g.setAttribute('aS', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('aT', new THREE.InstancedBufferAttribute(B, 4));
  let mine = looks.get(U); if (!mine) looks.set(U, mine = new Map()); let m = mine.get(kind); if (!m) mine.set(kind, m = new THREE.ShaderMaterial({ defines: { ...defs(), WAY: way, FLAP: flap.toFixed(1), FISH: kind === 'fish' ? 1 : 0, BFLY: kind === 'butterflies' ? 1 : 0 }, side: THREE.DoubleSide, ...(way === 4 ? { transparent: true, depthWrite: false } : {}), uniforms: { ...U, uGlow: { value: glow }, tZ: { value: null }, uCan: { value: new THREE.Vector2(1, 1) } },
    vertexShader: `uniform float uTime; uniform vec2 uLean; uniform vec4 uRoof; attribute float wing; attribute vec4 aS,aT; varying vec3 vW,vN,vC; varying float vB; varying vec3 vP;
vec3 way(float t){ vec3 q=aS.yzw*6.2832; 
#if WAY==4
 vec3 C=cameraPosition,S=vec3(16.,11.,16.),s=vec3(aS.z,aS.w,fract(aS.y*17.31+aS.z*5.7)); s.y-=t*(1.25+.3*aS.y); { vec3 q=(fract(s-C/S)-.5)*S; q.xz-=uLean*q.y; return C+q-instanceMatrix[3].xyz; } /* always round the eye: a few hundred drops are enough for a whole forest */
#elif WAY==0
 float c=aS.x; return aT.x*(vec3(sin(t*.33+c),.16*sin(t*.47+c*2.),cos(t*.27+c*1.3))*.66+.34*vec3(sin(t*.62+q.x),.55*sin(t*.83+q.y),cos(t*.57+q.z)));
#elif WAY==3
 vec3 h=vec3(cos(q.x)*sqrt(aS.z),(aS.w-.5)*.7,sin(q.x)*sqrt(aS.z))*.85; return aT.x*h+vec3(sin(t*.9+q.y)+.5*sin(t*2.1+q.z),.6*sin(t*1.3+q.x)+.3*sin(t*3.1+q.y),cos(t*.8+q.z)+.5*cos(t*1.9+q.x))*min(1.4,aT.x*.25);
#else
 float k=fract(aS.w+t*(.035+.03*aS.y)*(8./max(aT.x,4.))); vec3 h=vec3(cos(q.x)*sqrt(aS.z),0.,sin(q.x)*sqrt(aS.z)); h.y=WAY==1?1.-2.*k:2.*k-1.; return aT.x*h+vec3(sin(t*.7+q.y),0.,cos(t*.6+q.z))*.9;
#endif
}
void main(){ float t=(uTime+40.)*aT.y; vec3 c=way(t),f=way(t+.06)-c; 
#if WAY==1
 float a=t*(1.+aS.y*2.)+aS.z*9.; f=vec3(sin(a),.8*sin(a*.7),cos(a));
#endif
 vP=vec3(position.xz,wing); f=normalize(f+vec3(1e-4,0.,0.)); vec3 r=normalize(cross(vec3(0.,1.,0.),f)+vec3(1e-5)),u=cross(f,r); vec3 p=position; float w=sin(uTime*FLAP*(.85+.3*aS.y)+aS.z*40.);
#if FISH
 p.x+=wing*w*.35;
#else
 p.y+=wing*w*.62; p.x*=1.-wing*.18*abs(w);
#endif
 mat3 m=mat3(r,u,f);
#if WAY==4
 { vec3 o=(instanceMatrix*vec4(c,1.)).xyz-cameraPosition; m=mat3(normalize(vec3(-o.z,0.,o.x)+1e-4),vec3(0.,1.,0.),vec3(0.,0.,1.)); p=position*vec3(.055*length(o),.62,1.); p.xz-=uLean*p.y; vec3 w=cameraPosition+o; if(w.y<uRoof.y&&distance(w.xz,uRoof.xz)<uRoof.w) p*=0.; }
#endif

#if WAY==4
 if(length(c.xz)>aT.x||c.y>aT.x) p*=0.;
#endif
 vec4 q=instanceMatrix*vec4(c+m*(p*aT.z),1.); vW=q.xyz; vN=normalize(m*normal); vC=instanceColor; vB=.6+.4*sin(uTime*(1.5+aS.y*2.)+aS.z*40.); gl_Position=projectionMatrix*viewMatrix*q; }`,
    fragmentShader: COMMON + (way === 4 ? 'uniform sampler2D tZ; uniform vec2 uCan; ' : '') + 'uniform float uGlow; varying vec3 vW,vN,vC; varying float vB; varying vec3 vP; void main(){ vec3 n=normalize(vN),v=normalize(cameraPosition-vW); if(dot(n,v)<0.) n=-n; float l=max(dot(n,uSun),0.)*.8+.2*max(-dot(v,uSun),0.); vec3 al=vC;\n#if WAY==4\n if(texture2D(tZ,gl_FragCoord.xy/uCan).r<gl_FragCoord.z) discard; float far=length(cameraPosition-vW); gl_FragColor=vec4(mix(vec3(.86,.92,.95),vec3(.42,.5,.6),uNight)*(.85+.3*max(-dot(v,uSun),0.)),(.10+.34*vP.z)*smoothstep(.5,2.,far)); return;\n#endif\n#if BFLY\n { float ax=abs(vP.x),r=length(vec2(ax,vP.y)),an=atan(vP.y,ax); float vein=smoothstep(.10,.02,abs(fract(an*4.2)-.5)*r),rim=smoothstep(.66,.86,r+vP.y*.12+.05*sin(an*22.)); al*=.75+.5*smoothstep(.1,.6,r); al=mix(al,vec3(.02,.014,.012),max(vein*.75,rim)); al+=rim*step(.55,vnoise(vP.xy*16.+3.))*step(r,.99)*vec3(.5,.46,.4); if(vP.z<.01) al=vec3(.03,.022,.016); }\n#endif\n vec3 c=al*(uHorizon*.55+uZenith*.15+uSunCol*l); c+=pow(1.-max(dot(n,v),0.),3.)*uHorizon*.25; c=mix(c,vC*vB,step(.01,uGlow))+vC*uGlow*vB*vB; gl_FragColor=vec4(atmos(c,vW),1.); }' }));
  const me = new THREE.InstancedMesh(g, m, n), M = new THREE.Matrix4().makeTranslation(...o.at), C = new THREE.Color(), hsl = {}; for (let i = 0; i < n; i++) { me.setMatrixAt(i, M); C.set(o.color || tint).getHSL(hsl); C.setHSL((hsl.h + (R() - .5) * (kind === 'butterflies' || kind === 'fish' ? .12 : .03) + 1) % 1, hsl.s, Math.min(1, hsl.l * (.85 + R() * .3))); me.setColorAt(i, C); }
  me.frustumCulled = false; me.userData.swarm = 1; me.layers.set(way === 4 ? 2 : 1); if (way === 4) me.onBeforeRender = r => { const q = m.uniforms; r.getDrawingBufferSize(q.uCan.value); }; return me;
}
