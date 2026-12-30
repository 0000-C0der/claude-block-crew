/* A sketch as a .glb model in a small zip (Studio's 3D Importer and Blender both open .glb). */
import * as THREE from './lib/three.module.min.js';
import { GLTFExporter } from './lib/GLTFExporter.js';
export async function glbZip(name, root) {
  const out = new THREE.Group(), mats = new Map(); root.updateMatrixWorld(true);
  root.traverse(o => { if (!o.isMesh) return; const g = o.geometry.clone(); g.deleteAttribute('obj'); g.applyMatrix4(o.matrixWorld); let m = mats.get(o.material); if (!m) { const s = o.material; m = new THREE.MeshStandardMaterial({ color: s.color, roughness: s.roughness, metalness: s.metalness, transparent: s.transparent, opacity: s.opacity, emissive: s.emissive, emissiveIntensity: 1 }); m.name = (s.userData.kit || 'part') + ' ' + (s.userData.hex || ''); mats.set(s, m); } const me = new THREE.Mesh(g, m); me.name = m.name; out.add(me); });
  out.name = name; const glb = new Uint8Array(await new GLTFExporter().parseAsync(out, { binary: true })); out.traverse(o => o.geometry?.dispose());
  return zip([[name.replace(/[^\w \-]/g, '').trim().replace(/ +/g, '-').toLowerCase() + '.glb', glb]]);
}
const TABLE = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ n >>> 1 : n >>> 1; return n >>> 0; });
function zip(files) {
  const enc = new TextEncoder(), parts = [], dir = []; let at = 0;
  for (const [name, data] of files) { let crc = ~0; for (const b of data) crc = TABLE[(crc ^ b) & 255] ^ crc >>> 8; crc = ~crc >>> 0; const n = enc.encode(name), core = v => { v.setUint16(0, 20, true); v.setUint16(2, 0x800, true); v.setUint16(4, 0, true); v.setUint16(6, 0, true); v.setUint16(8, 0x5C21, true); v.setUint32(10, crc, true); v.setUint32(14, data.length, true); v.setUint32(18, data.length, true); v.setUint16(22, n.length, true); };
    const a = new Uint8Array(30 + n.length), va = new DataView(a.buffer); va.setUint32(0, 0x04034b50, true); core(new DataView(a.buffer, 4)); a.set(n, 30); const c = new Uint8Array(46 + n.length), vc = new DataView(c.buffer); vc.setUint32(0, 0x02014b50, true); vc.setUint16(4, 20, true); core(new DataView(c.buffer, 6)); vc.setUint32(42, at, true); c.set(n, 46); parts.push(a, data); dir.push(c); at += a.length + data.length; }
  const size = dir.reduce((s, d) => s + d.length, 0), e = new Uint8Array(22), v = new DataView(e.buffer); v.setUint32(0, 0x06054b50, true); v.setUint16(8, files.length, true); v.setUint16(10, files.length, true); v.setUint32(12, size, true); v.setUint32(16, at, true); return new Blob([...parts, ...dir, e], { type: 'application/zip' });
}
