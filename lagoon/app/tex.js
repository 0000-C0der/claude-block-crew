/* Real surfaces: photo scans (CC0, from Poly Haven and ambientCG; leaves and two barks from the MIT library ez-tree), sixteen in one stack.
   Red, green, blue hold the colour, alpha holds the height, so one look gives colour, relief and shade. */
import * as THREE from './lib/three.module.min.js';
const N = 512, NAMES = ["bark", "bark2", "mossrock", "rock", "sandstone", "soil", "dry", "grass", "wood", "planks", "snow", "moss", "litter", "fur", "feather", "asphalt"];
export const LAYER = Object.fromEntries(NAMES.map((n, i) => [n, i]));
export const MEAN = {"bark": [0.1255, 0.1028, 0.0597], "bark2": [0.2444, 0.1922, 0.1498], "mossrock": [0.1626, 0.1553, 0.1006], "rock": [0.2562, 0.2281, 0.1946], "sandstone": [0.6396, 0.3587, 0.1767], "soil": [0.074, 0.0456, 0.0341], "dry": [0.3429, 0.2216, 0.1357], "grass": [0.0995, 0.152, 0.0275], "wood": [0.1139, 0.034, 0.0082], "planks": [0.1131, 0.0745, 0.0429], "snow": [0.7558, 0.8247, 0.8821], "moss": [0.0369, 0.0591, 0.0084], "litter": [0.0938, 0.0581, 0.028], "fur": [0.2338, 0.2338, 0.2338], "feather": [0.1768, 0.1768, 0.1768], "asphalt": [0.0628, 0.0628, 0.0667]}; // the average colour of each, in linear light
export const glMean = n => `vec3(${MEAN[n].map(v => v.toFixed(4)).join()})`;
const pics = {}; const pic = f => pics[f] ||= fetch(new URL('./tex/' + f, import.meta.url)).then(r => { if (!r.ok) throw Error(f); return r.blob(); });
export function surfaces() { // usable at once in plain grey, sharp as soon as the pictures are in
  const data = new Uint8Array(N * N * 4 * 16).fill(128), t = new THREE.DataArrayTexture(data, N, N, 16); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  const sheet = () => { const t = new THREE.Texture(); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t; }, leaf = sheet(), plants = sheet(); // two of their own: a clone() shares its picture with the original
  const ready = (async () => {
    const load = async (f, w, h) => { const b = await createImageBitmap(await pic(f)), c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0, w, h); b.close?.(); return x; };
    const [col, rel] = await Promise.all([load('ground.jpg', N * 4, N * 4), load('relief.jpg', N * 4, N * 4)]);
    for (let i = 0; i < 16; i++) { const a = col.getImageData(i % 4 * N, (i >> 2) * N, N, N).data, h = rel.getImageData(i % 4 * N, (i >> 2) * N, N, N).data, o = i * N * N * 4; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const s = (y * N + x) * 4, d = o + ((N - 1 - y) * N + x) * 4; data[d] = a[s]; data[d + 1] = a[s + 1]; data[d + 2] = a[s + 2]; data[d + 3] = h[s]; } if (i % 4 === 3) await new Promise(r => setTimeout(r)); }
    col.canvas.width = rel.canvas.width = 1; t.needsUpdate = true; leaf.image = await createImageBitmap(await pic('leaves.webp'), { premultiplyAlpha: 'none' }); leaf.needsUpdate = true; plants.image = await createImageBitmap(await pic('plants.webp'), { premultiplyAlpha: 'none' }); plants.needsUpdate = true;
  })().catch(e => { console.warn('surfaces', e); return false; });
  return { tex: t, leaf, plants, ready };
}
export const TEX = /* glsl */`
precision highp sampler2DArray; uniform sampler2DArray uTex; uniform float uBias; /* a small picture that is pieced together to a big one wants the big one's detail */
vec3 triW(vec3 p){ vec3 n=abs(normalize(cross(dFdx(p),dFdy(p)))+1e-4); n*=n; n*=n; return n/(n.x+n.y+n.z); }
vec4 tx3n(vec3 p,float l,vec3 n){ n=abs(normalize(n))+1e-4; n*=n; n*=n; n/=n.x+n.y+n.z; return texture(uTex,vec3(p.zy,l),uBias)*n.x+texture(uTex,vec3(p.xz,l),uBias)*n.y+texture(uTex,vec3(p.xy,l),uBias)*n.z; } /* with the smooth normal: the picture flows over the edges of a round thing instead of jumping there */
vec4 tx3(vec3 p,float l){ vec3 n=triW(p); return texture(uTex,vec3(p.zy,l),uBias)*n.x+texture(uTex,vec3(p.xz,l),uBias)*n.y+texture(uTex,vec3(p.xy,l),uBias)*n.z; }
vec4 flatTx(vec2 p,float l,float k){ vec4 a=texture(uTex,vec3(p,l),uBias),b=texture(uTex,vec3(mat2(.8,.6,-.6,.8)*p*.37+.31,l),uBias); return mix(a,b,k); } /* two sizes over each other, so no tile repeats */
`;
