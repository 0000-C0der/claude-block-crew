/* The home scene: a white studio deck on the lagoon. Written in the same part language Fern uses. */
const W = '#f4f5f2', T = '#b98a5e', G = '#6fbf5a', S = '#ff8a5c', M = '#cfd6d4', B = '#3f9be8';
const pot = (x, z, w, d, h = .7) => [{ p: 'box', at: [x, h / 2, z], size: [w, h, d], bevel: .12, color: W }, { p: 'box', at: [x, h - .02, z], size: [w - .24, .1, d - .24], bevel: .02, mat: 'dirt', color: '#5a4334' }];
export const HOME = {
  view: { dist: 15.5, yaw: .3, pitch: .17 },
  scene: { name: 'lagoon home', stage: 'deck', size: 9.5, waves: .22, plants: .9 },
  parts: [
    // the deck: bevelled white shell, sunk teak, a lit seam under the rim
    { p: 'cyl', at: [0, -.24, 0], size: [17, .48, 17], bevel: .2, color: W },
    { p: 'cyl', at: [0, -.62, 0], size: [15.6, .5, 15.6], bevel: .1, mat: 'metal', color: '#7d8a8c' },
    { p: 'ring', at: [0, -.43, 0], size: [16.5, 1, 16.5], r: .035, mat: 'neon', color: '#bff3e2' },
    { p: 'cyl', at: [0, -2.6, 5.4], size: [.8, 4, .8], mat: 'concrete', color: '#d5d8d3', n: 5, radius: .01 },
    { p: 'cyl', at: [0, -2.7, 0], size: [.9, 4, .9], mat: 'concrete', color: '#d9dbd6', n: 6, radius: 6 },
    { p: 'box', at: [-4.32, .03, 1.2], size: [.42, .09, 8.2], bevel: .025, mat: 'wood', color: T, n: 20, step: [.455, 0, 0] },
    { p: 'box', at: [0, .02, 5.5], size: [9.5, .12, .16], bevel: .03, color: W }, { p: 'box', at: [0, .02, -3.05], size: [9.5, .12, .16], bevel: .03, color: W },
    // floating roof ring on slim columns
    { p: 'ring', at: [0, 5.5, -.6], size: [13.7, .46, 13.7], r: .62, color: W, panels: true },
    { p: 'ring', at: [0, 5.27, -.6], size: [12.6, 1, 12.6], r: .035, mat: 'neon', color: '#fff0cf' },
    { p: 'ring', at: [0, 5.52, -.6], size: [11.3, 1, 11.3], r: .07, mat: 'metal', color: '#aeb9b8' },
    { p: 'box', at: [0, 5.95, -.6], size: [.16, .3, 11.4], bevel: .04, mat: 'metal', color: '#e8ece9', n: 7, step: [0, 0, 0], rot: [0, 0, 0] },
    { p: 'cyl', at: [0, 2.6, -.6], size: [.2, 5.3, .2], color: '#f4f5f2', n: 5, radius: 6.25, start: 53 },
    { p: 'cyl', at: [0, .12, -.6], size: [.66, .24, .66], bevel: .08, mat: 'metal', color: '#9aa6a6', n: 5, radius: 6.25, start: 53 },
    // slatted sun screen at the back
    { p: 'box', at: [0, 2.5, -.6], size: [.1, 4.9, .42], bevel: .03, mat: 'wood', color: '#c08a58', n: 38, radius: 6.25, sweep: 124, start: 142 },
    // build table
    { p: 'cyl', at: [0, .12, 0], size: [3.3, .2, 3.3], bevel: .08, color: W }, { p: 'ring', at: [0, .235, 0], size: [3.05, 1, 3.05], r: .025, mat: 'neon', color: '#8ff0cf' },
    { p: 'lathe', at: [0, .2, 0], profile: [[0, 0], [.95, 0], [.9, .1], [.5, .3], [.42, .6], [.62, .85], [1.15, .95], [1.22, 1.02], [1.2, 1.1], [0, 1.12]], color: W, mat: 'paint' },
    { p: 'cyl', at: [0, 1.31, 0], size: [2.15, .04, 2.15], bevel: .01, mat: 'metal', color: '#28393b' }, { p: 'ring', at: [0, 1.325, 0], size: [2.2, 1, 2.2], r: .022, mat: 'neon', color: '#8ff0cf' },
    // planters and seats
    ...pot(-6.1, 1.6, 1.5, 3.4), ...pot(6, -1.8, 1.5, 3.8), ...pot(-3.3, -4.9, 3, 1.3, .9), ...pot(2.2, -5.4, 3.6, 1.2, .6),
    { p: 'cyl', at: [7.15, .35, 1.9], size: [1.7, .7, 1.7], bevel: .14, color: W }, { p: 'cyl', at: [7.15, .69, 1.9], size: [1.42, .08, 1.42], mat: 'dirt', color: '#5a4334' },
    { p: 'box', at: [-3.6, .42, 5.7], size: [2.3, .5, .9], bevel: .2, mat: 'fabric', color: '#e9e4d8', rot: [0, -30, 0] }, { p: 'box', at: [-3.6, .12, 5.7], size: [2, .16, .7], bevel: .05, mat: 'wood', color: T, rot: [0, -30, 0] },
    { p: 'box', at: [2.9, .36, 5.9], size: [.9, .72, .9], bevel: .2, color: S, rot: [0, 18, 0] }, { p: 'box', at: [3.9, .28, 6.2], size: [.62, .56, .62], bevel: .15, color: G, rot: [0, -14, 0] }, { p: 'box', at: [2.95, .97, 5.9], size: [.5, .5, .5], bevel: .12, color: '#ffd061', rot: [0, 42, 0] },
    // jetty
    { p: 'box', at: [-9.3, -.12, 4.2], size: [2.1, .12, .4], bevel: .03, mat: 'wood', color: T, n: 13, step: [-.38, -.012, .17], rot: [0, 66, 0] },
    { p: 'cyl', at: [-9.6, -1, 5.55], size: [.2, 2.4, .2], mat: 'wood', color: '#8d6a4a', n: 3, step: [-2, 0, .9] },
    { p: 'tree', at: [7.15, .62, 1.9], s: .95, color: '#79b84e' }, { p: 'tree', at: [-3.4, .8, -5], s: 1.35, color: '#6fae4c' },
    { p: 'plant', at: [-6.1, .62, .6], s: 1.35 }, { p: 'fern', at: [-6.05, .62, 1.9], s: 1.1 }, { p: 'plant', at: [-6.1, .62, 2.8], s: 1, color: '#4f9f52' }, { p: 'flower', at: [-5.7, .62, 1.3], s: .9, color: '#ff9a86' },
    { p: 'plant', at: [6, .62, -3], s: 1.4, color: '#35854c' }, { p: 'fern', at: [6, .62, -1.7], s: 1.2 }, { p: 'plant', at: [6, .62, -.5], s: 1.05 }, { p: 'flower', at: [5.6, .62, -1.1], s: .9, color: '#fff0d0' },
    { p: 'fern', at: [-2.3, .82, -4.8], s: 1.1 }, { p: 'fern', at: [-4.4, .82, -4.8], s: 1 }, { p: 'bush', at: [1.2, .52, -5.4], s: .9 }, { p: 'plant', at: [2.3, .52, -5.4], s: 1.3 }, { p: 'bush', at: [3.4, .52, -5.4], s: .8, color: '#7cb653' },
    { p: 'grass', at: [7.15, .7, 1.9], s: .5 }, { p: 'lamp', at: [-6.6, .02, 4.3], s: .75 }, { p: 'lamp', at: [5.9, .02, 4.7], s: .75 },
  ],
};
// roof fins, fanned out
HOME.parts = HOME.parts.filter(p => !(p.step && p.step.every(x => x === 0)));

export function robotParts(id) {
  const c = { sol: S, fern: G, reef: B }[id], eye = { sol: '#ffd9a0', fern: '#a9ffd6', reef: '#a8dcff' }[id], dark = '#16211f';
  return {
    at: { sol: [-3, .05, 1.1], fern: [3.3, .05, 1.1], reef: [.75, .05, 3.7] }[id], face: { sol: .42, fern: -.05, reef: .2 }[id],
    still: [
      { p: 'box', at: [0, .84, 0], size: [1.02, .92, .78], bevel: .24, color: W, panels: false }, { p: 'box', at: [0, .8, .37], size: [.62, .5, .1], bevel: .045, color: c }, { p: 'cyl', at: [0, .83, .425], size: [.2, .04, .2], rot: [90, 0, 0], mat: 'neon', color: eye },
      { p: 'cyl', at: [0, 1.34, 0], size: [.42, .2, .42], mat: 'rubber', color: dark }, { p: 'lathe', at: [0, .06, 0], profile: [[0, 0], [.2, 0], [.3, .08], [.36, .34], [0, .36]], mat: 'metal', color: '#8b9796' }, { p: 'ring', at: [0, .1, 0], size: [.62, 1, .62], r: .045, mat: 'neon', color: eye },
      { p: 'ball', at: [.62, 1.08, 0], size: [.3, .3, .3], mat: 'metal', color: '#7f8b8a', mirror: 'x' }, { p: 'capsule', at: [.74, .74, .06], size: [.24, .62, .24], rot: [-14, 0, 12], color: W, mirror: 'x' }, { p: 'ball', at: [.8, .42, .14], size: [.27, .27, .27], color: c, mirror: 'x' },
      { p: 'box', at: [0, .9, -.44], size: [.6, .52, .24], bevel: .09, mat: 'metal', color: '#aab5b3', panels: true },
    ],
    head: [
      { p: 'box', at: [0, .02, 0], size: [1.36, 1, 1.02], bevel: .3, color: W }, { p: 'box', at: [0, 0, .4], size: [1.12, .7, .28], bevel: .135, mat: 'marble', color: dark },
      { p: 'cyl', at: [.71, 0, 0], size: [.42, .14, .42], rot: [0, 0, 90], color: c, mirror: 'x' }, { p: 'cyl', at: [.79, 0, 0], size: [.2, .06, .2], rot: [0, 0, 90], mat: 'neon', color: eye, mirror: 'x' },
      ...(id === 'sol' ? [{ p: 'cyl', at: [0, .62, 0], size: [.05, .34, .05], mat: 'metal', color: '#9aa6a5' }, { p: 'ball', at: [0, .86, 0], size: [.24, .24, .24], mat: 'neon', color: '#ffc069' }, { p: 'ring', at: [0, .86, 0], size: [.5, 1, .5], r: .022, rot: [18, 0, 12], mat: 'gold' }] : id === 'reef' ? [ // a game pad for a hat
        { p: 'box', at: [0, .58, 0], size: [1.02, .2, .56], bevel: .09, color: c }, { p: 'cyl', at: [.27, .71, 0], size: [.2, .1, .2], mat: 'rubber', color: dark, mirror: 'x' }, { p: 'cyl', at: [.27, .82, 0], size: [.1, .16, .1], mat: 'metal', color: '#9aa6a5', mirror: 'x' }, { p: 'ball', at: [.27, .93, 0], size: [.2, .2, .2], mat: 'neon', color: '#ffc069', mirror: 'x' },
      ] : [{ p: 'cyl', at: [0, .52, 0], size: [.5, .1, .5], bevel: .04, color: c }]),
    ],
    eyes: [{ p: 'capsule', at: [.23, .02, .545], size: [.15, .27, .05], mat: 'neon', color: eye, mirror: 'x' }],
  };
}
/* a plain blocky stand-in for trying on add-ons; feet at y 0, 5 studs tall */
export function avatarParts() {
  const c = '#dfe4e1', b = '#c9d0cc', raw = [
    { p: 'box', at: [.5, 1, 0], size: [.98, 2, 1], color: b, mirror: 'x' }, { p: 'box', at: [0, 3, 0], size: [2, 2, 1], color: c }, { p: 'box', at: [1.5, 3, 0], size: [.98, 2, 1], color: b, mirror: 'x' },
    { p: 'cyl', at: [0, 4.6, 0], size: [1.24, 1.2, 1.24], bevel: .22, color: c }, { p: 'ball', at: [.2, 4.68, .59], size: [.13, .2, .08], mat: 'rubber', color: '#2b3633', mirror: 'x' },
    { p: 'cyl', at: [0, -.16, 0], size: [6.4, .3, 6.4], bevel: .1, color: W }, { p: 'cyl', at: [0, -.42, 0], size: [11, .36, 11], bevel: .15, mat: 'wood', color: T }, { p: 'ring', at: [0, -.2, 0], size: [6.7, 1, 6.7], r: .03, mat: 'neon', color: '#bff3e2' }, { p: 'cyl', at: [0, -2.6, 0], size: [1, 4.2, 1], mat: 'concrete', color: '#d9dbd6', n: 5, radius: 4 },
  ];
  return raw.map(o => ({ rot: [0, 0, 0], mat: 'paint', size: [1, 1, 1], ...o }));
}
