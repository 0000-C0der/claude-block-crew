'use strict';
/* All drawings. Berri (strawberry) and Bibi (blueberry) are original characters. */
const Art = (() => {
  const stop = (o, c, a = 1) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`;
  const rad = (id, x, y, r, ...s) => `<radialGradient id="${id}" cx="${x}" cy="${y}" r="${r}">${s.join('')}</radialGradient>`;
  const lin = (id, x, y, ...s) => `<linearGradient id="${id}" x2="${x}" y2="${y}">${s.join('')}</linearGradient>`;
  const BODY = 'M60 28C88 18 113 34 109 63C105 94 77 119 60 119C43 119 15 94 11 63C7 34 32 18 60 28Z';
  const LEAFP = 'M60 33C50 44 40 42 37 34C27 37 20 32 20 25C32 25 39 17 54 21C55 13 58 9 65 6L69 11C64 14 64 17 65 21C81 17 88 25 100 25C100 32 93 37 83 34C80 42 70 44 60 33Z';
  const MOODC = [['#ffc2d1', '#f7688f', '#c93763'], ['#ffd0de', '#fb8dae', '#d4587f'], ['#ffe6ee', '#ffb9cf', '#de86a4'], ['#efe0fb', '#ccaeea', '#9573bd'], ['#def0ff', '#9ccbf0', '#5e93c2']];
  const defs = '<defs>' + MOODC.map((c, i) => rad('m' + i, .34, .26, .85, stop(0, c[0]), stop(.45, c[1]), stop(1, c[2]))).join('')
    + rad('blue', .34, .26, .85, stop(0, '#e0f2ff'), stop(.45, '#93c8f2'), stop(1, '#4d87c0'))
    + lin('leaf', 0, 1, stop(0, '#a9d68a'), stop(1, '#5b9f55')) + lin('calyx', 0, 1, stop(0, '#b5dbf8'), stop(1, '#5790c6'))
    + lin('shoe', 0, 1, stop(0, '#ffffff'), stop(1, '#d6e8f6'))
    + rad('shade', .5, .5, .5, stop(0, '#6a5580', .32), stop(1, '#6a5580', 0))
    + lin('cane', 0, 1, stop(0, '#ffffff'), stop(.5, '#f7ebea'), stop(1, '#dcc3c6'))
    + lin('caneh', 1, 0, stop(0, '#dfc9cc'), stop(.5, '#ffffff'), stop(1, '#d3b9bf'))
    + lin('round', 1, 0, stop(0, '#7c6488', .32), stop(.25, '#7c6488', 0), stop(.7, '#7c6488', 0), stop(1, '#7c6488', .36))
    + lin('jam', 1, 0, stop(0, '#ea6f93'), stop(.35, '#ffa3bd'), stop(1, '#d0527a')) + lin('lid', 1, 0, stop(0, '#8fc3ea'), stop(.35, '#dff1ff'), stop(1, '#74aed9'))
    + lin('glass', 1, 0, stop(0, '#fff', .7), stop(.2, '#fff', .1), stop(.8, '#fff', .05), stop(1, '#fff', .45))
    + lin('wet', 1, 0, stop(0, '#c9e9fc'), stop(1, '#86c3ea'))
    + '<pattern id="weave" width="32" height="24" patternUnits="userSpaceOnUse"><path d="M0 0h32v24H0z" fill="#c9abb2"/><rect x="1" y="1" width="30" height="10" rx="5" fill="url(#cane)"/><rect x="-15" y="13" width="30" height="10" rx="5" fill="url(#cane)"/><rect x="17" y="13" width="30" height="10" rx="5" fill="url(#cane)"/></pattern>'
    + `<symbol id="sb" viewBox="6 2 108 120"><path d="${BODY}" fill="url(#m0)"/><g fill="#ffe0a0"><ellipse cx="36" cy="58" rx="3" ry="5"/><ellipse cx="60" cy="54" rx="3" ry="5"/><ellipse cx="85" cy="58" rx="3" ry="5"/><ellipse cx="46" cy="80" rx="3" ry="5"/><ellipse cx="74" cy="80" rx="3" ry="5"/><ellipse cx="60" cy="101" rx="3" ry="5"/></g><ellipse cx="32" cy="46" rx="11" ry="6" fill="#fff" opacity=".5" transform="rotate(-35 32 46)"/><path d="${LEAFP}" fill="url(#leaf)"/></symbol></defs>`;

  const MOUTH = ['M50 71q10 13 20 0z', 'M51 71q9 8 18 0', 'M53 74h14', 'M56 75a4 4 0 1 0 8 0a4 4 0 1 0-8 0', 'M52 77q8-7 16 0'];
  function face(m, blush = '#ffc9d8', k = '#4a2a3c') {
    const eye = m === 3 ? `<path d="M35 63q5 4 10 0M75 63q5 4 10 0" fill="none" stroke="${k}" stroke-width="3.4" stroke-linecap="round"/>`
      : m === 0 ? `<path d="M35 64q5-8 10 0M75 64q5-8 10 0" fill="none" stroke="${k}" stroke-width="3.6" stroke-linecap="round"/>`
      : `<circle cx="40" cy="61" r="5.4" fill="${k}"/><circle cx="80" cy="61" r="5.4" fill="${k}"/><circle cx="42" cy="59" r="1.9" fill="#fff"/><circle cx="82" cy="59" r="1.9" fill="#fff"/>`;
    return eye + `<ellipse cx="29" cy="72" rx="7" ry="4.5" fill="${blush}" opacity=".7"/><ellipse cx="91" cy="72" rx="7" ry="4.5" fill="${blush}" opacity=".7"/><path d="${MOUTH[m]}" fill="${m === 0 ? '#a03055' : 'none'}" stroke="${k}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  const seed = [[24, 50], [60, 50], [96, 50], [32, 87], [88, 87], [48, 98], [72, 98], [60, 109]].map(([x, y]) => `<ellipse cx="${x}" cy="${y - .8}" rx="3" ry="4.4" fill="#b13a60" opacity=".45"/><ellipse cx="${x}" cy="${y}" rx="2" ry="3.3" fill="#ffdc93"/>`).join('');
  const limbs = (m, c, s) => `<ellipse cx="60" cy="135" rx="38" ry="6" fill="url(#shade)"/><path d="M45 108v23M75 108v23" stroke="${c}" stroke-width="9" stroke-linecap="round"/><rect x="33" y="127" width="22" height="11" rx="5.500" fill="url(#shoe)"/><rect x="65" y="127" width="22" height="11" rx="5.500" fill="url(#shoe)"/><path d="${m < 2 ? 'M14 74Q-1 66 0 52M106 74Q121 66 120 52' : 'M15 78Q3 86 5 97M105 78Q117 86 115 97'}" stroke="${s}" stroke-width="9" stroke-linecap="round" fill="none"/>`;
  const leafVein = '<path d="M60 30Q48 30 38 31M61 30Q74 29 84 31M60 31Q64 20 66 9" stroke="#d6eeb0" stroke-opacity=".55" stroke-width="1.6" fill="none" stroke-linecap="round"/>';
  const berri = m => `<svg viewBox="-8 0 136 142" aria-hidden="true">${limbs(m, '#d24a73', '#ee6f94')}<path d="${BODY}" fill="url(#m0)"/><ellipse cx="33" cy="42" rx="13" ry="6" fill="#fff" opacity=".42" transform="rotate(-33 33 42)"/>${seed}<path d="${LEAFP}" fill="#8a2c4c" opacity=".28" transform="translate(1 4)"/><path d="${LEAFP}" fill="url(#leaf)"/>${leafVein}${face(m)}</svg>`;
  const crown = 'M60 34L50 38L47 28L36 25L45 18L44 8L55 13L62 5L67 14L78 11L75 21L84 28L73 30L69 39Z';
  const bibi = m => `<svg viewBox="-8 0 136 142" aria-hidden="true">${limbs(m, '#4d87c0', '#7fb7e6')}<circle cx="60" cy="69" r="50" fill="url(#blue)"/><path d="M20 58Q30 26 62 24" stroke="#dfe6ff" stroke-opacity=".35" stroke-width="13" stroke-linecap="round" fill="none"/><path d="${crown}" fill="#2f5580" opacity=".45" transform="translate(1 4)"/><path d="${crown}" fill="url(#calyx)" stroke="#d3eaff" stroke-width="1.500" stroke-linejoin="round"/><ellipse cx="60" cy="24" rx="9" ry="5" fill="#4478a8"/>${face(m, '#ffb9d0', '#2d3f5e')}</svg>`;
  const mini = m => `<svg viewBox="6 2 108 120" aria-hidden="true"><path d="${BODY}" fill="url(#m${m})"/><ellipse cx="33" cy="42" rx="12" ry="5" fill="#fff" opacity=".4" transform="rotate(-33 33 42)"/><path d="${LEAFP}" fill="url(#leaf)"/>${face(m)}</svg>`;

  /* basket: the pile shows the balance. unit = cents per berry, at most 60 berries */
  function unit(c) { let k = 100; for (;;) { for (const f of [1, 2, 5]) if (c / (k * f) < 60) return k * f; k *= 10; } }
  const ROWS = [12, 11, 10, 9, 8, 6, 4];
  function basket(c) {
    const u = unit(c), n = Math.floor(c / u), rest = c % u, spots = [];
    let left = n + (rest ? 1 : 0);
    ROWS.forEach((cap, r) => { const k = Math.min(cap, left); left -= k; for (let i = 0; i < k; i++) spots.push([160 + (i - (k - 1) / 2) * 18.5, 104 - r * 14]); });
    const pile = spots.map(([x, y], i) => { const s = rest && i === spots.length - 1 ? 17 : 27, a = Math.round(Math.sin(i * 7.3) * 28); return `<use href="#sb" x="${-s / 2}" y="${-s / 2}" width="${s}" height="${s * 1.1}" transform="translate(${x} ${y + (27 - s) / 3}) rotate(${a})"/>`; }).reverse().join('');
    return `<svg viewBox="0 0 320 226" class="basket" aria-hidden="true"><ellipse cx="160" cy="212" rx="140" ry="13" fill="url(#shade)"/><path d="M42 118C48 -34 272 -34 278 118" fill="none" stroke="#b99aa3" stroke-width="13"/><path d="M42 118C48 -34 272 -34 278 118" fill="none" stroke="url(#caneh)" stroke-width="9"/><path d="M42 118C48 -34 272 -34 278 118" fill="none" stroke="#b08f98" stroke-width="9" stroke-dasharray="2 11" opacity=".5"/>
    <ellipse cx="160" cy="116" rx="122" ry="15" fill="#a98a92"/>${pile}<path d="M38 114Q160 140 282 114L262 198Q258 212 242 212H78Q62 212 58 198Z" fill="url(#weave)"/><path d="M38 114Q160 140 282 114L262 198Q258 212 242 212H78Q62 212 58 198Z" fill="url(#round)"/>
    <path d="M36 116Q160 143 284 116" fill="none" stroke="#b99aa3" stroke-width="17" stroke-linecap="round"/><path d="M36 115Q160 142 284 115" fill="none" stroke="url(#caneh)" stroke-width="13" stroke-linecap="round"/><path d="M36 115Q160 142 284 115" fill="none" stroke="#b08f98" stroke-width="13" stroke-dasharray="2.500 10" opacity=".45"/><path d="M52 150Q160 176 268 150L266 162Q160 188 54 162Z" fill="#a9d6f7"/><path d="M52 150Q160 176 268 150" stroke="#e2f3ff" stroke-width="2" fill="none"/><path d="M158 170L144 200L153 197L158 205L163 176ZM162 170L176 200L167 197L162 205L157 176Z" fill="#8cc4ee"/><path d="M160 168C146 148 124 146 126 164C127 182 146 180 160 168ZM160 168C174 148 196 146 194 164C193 182 174 180 160 168Z" fill="#b9e0fb" stroke="#83bbe6" stroke-width="1.500"/><rect x="153" y="160" width="14" height="16" rx="5" fill="#8cc4ee"/></svg>`;
  }
  let jarN = 0;
  function jar(f) {
    const y = 112 - 78 * f, id = 'jar' + (jarN = (jarN + 1) % 1000), G = 'M20 28h56q12 8 12 22v50q0 14-14 14H22q-14 0-14-14V50q0-14 12-22z';
    return `<svg viewBox="0 0 96 124" aria-hidden="true"><defs><clipPath id="${id}"><path d="${G}"/></clipPath></defs><ellipse cx="48" cy="116" rx="44" ry="6" fill="url(#shade)"/><g clip-path="url(#${id})"><path d="M0 20h96v100H0z" fill="#fff" fill-opacity=".45"/>${f > 0 ? `<path d="M0 ${y}q12-5 24 0t24 0t24 0t24 0V122H0z" fill="url(#jam)"/><path d="M0 ${y}q12-5 24 0t24 0t24 0t24 0" fill="none" stroke="#ffd9e5" stroke-width="2.500"/>` : ''}<path d="M0 20h96v100H0z" fill="url(#glass)"/></g>
    <path d="${G}" fill="none" stroke="#b9d4e8" stroke-opacity=".6" stroke-width="2.500"/><rect x="14" y="8" width="68" height="20" rx="5" fill="url(#lid)"/><path d="M14 15h68M14 22h68" stroke="#4f86b5" stroke-opacity=".35" stroke-width="1.500"/>
    <rect x="22" y="60" width="52" height="28" rx="4" fill="#ffffff" stroke="#cfe3f3"/><text x="48" y="79.500" text-anchor="middle" font-size="15" font-weight="800" fill="#4a2a3c">${Math.min(100, Math.floor(f * 100))}%</text></svg>`;
  }
  function field(n, rest) { // simple drawn field, shown while the 3D one loads or if the phone can't show it
    let k = n + (rest ? 1 : 0), out = '';
    for (let y = 0; y < 5; y++) for (let x = 0; x < 12; x++) { const s = 13 + y * 3, px = 180 + (x - 5.5) * (s * 1.5), py = 128 + y * 30; out += `<ellipse cx="${px}" cy="${py + s * .2}" rx="${s * .7}" ry="${s * .42}" fill="#7dba68"/>`; }
    for (let y = 4; y >= 0; y--) for (let x = 0; x < 12 && k > 0; x++, k--) { const s = 13 + y * 3, px = 180 + (x - 5.5) * (s * 1.5), py = 128 + y * 30; out += `<use href="#sb" x="${px - s / 2}" y="${py - s * .4}" width="${s}" height="${s * 1.1}"/>`; }
    return `<svg viewBox="0 0 360 280" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d="M0 0h360v280H0z" fill="#bfe2fa"/><path d="M0 110Q90 60 190 100T360 84V280H0z" fill="#b9dfa6"/>${out}</svg>`;
  }
  const book = '<svg viewBox="0 0 260 104" class="openbook" aria-hidden="true"><ellipse cx="130" cy="94" rx="122" ry="9" fill="url(#shade)"/><path d="M8 20Q70 6 130 24Q190 6 252 20V90Q190 78 130 96Q70 78 8 90Z" fill="#9ccff3"/><path d="M16 14Q74 0 130 20V88Q74 70 16 82Z" fill="#ffffff"/><path d="M244 14Q186 0 130 20V88Q186 70 244 82Z" fill="#fff1f5"/><path d="M130 20V88" stroke="#e9c9d4" stroke-width="3"/><path d="M30 27q42-9 84 5M30 40q42-9 84 5M30 53q42-9 84 5M30 66q32-7 60 0M146 32q42-14 84-5M146 45q42-14 84-5M146 58q42-14 84-5M146 71q32-10 56-6" stroke="#d9c3d0" stroke-width="2.200" fill="none" stroke-linecap="round"/><path d="M176 5v34l7-7 7 7V7z" fill="#ff9fbe"/></svg>';
  const ic = (p, w = 2) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
  return { defs, berri, bibi, mini, basket, unit, jar, book, ic, field,
    heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5C5 15.5 2.5 12 2.5 8.4C2.5 3.4 9 2 12 6.6C15 2 21.5 3.4 21.5 8.4C21.5 12 19 15.5 12 20.5Z"/></svg>',
    star: on => ic(`<path fill="${on ? 'currentColor' : 'none'}" d="M12 3l2.700 5.700 6.200.8-4.600 4.300 1.200 6.200L12 17l-5.500 3 1.200-6.200L3.100 9.500l6.200-.8z"/>`),
    glass: on => `<svg viewBox="0 0 30 36" aria-hidden="true">${on ? '<path d="M5.500 11h19L22 32H8z" fill="url(#wet)"/>' : ''}<path d="M4 4h22l-3 28H7z" fill="url(#glass)" stroke="#8dbede" stroke-width="1.800" stroke-linejoin="round"/></svg>`,
    cross: ic('<path d="M6 6l12 12M18 6L6 18"/>', 2.6), gear: ic('<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.600"/><circle cx="8" cy="17" r="2.600"/>', 2.3), send: ic('<path d="M12 20V5M5 11l7-7 7 7"/>', 2.8),
    nav: { today: ic('<path d="M3 11l9-8 9 8v10h-6v-6H9v6H3z"/>'), plan: ic('<path d="M4 6l2 2 3-4M4 17l2 2 3-4M13 6h8M13 17h8"/>'), money: ic('<path d="M3 10h18l-2 10H5zM7 10a5 5 0 0 1 10 0M9 14v3M15 14v3"/>'), cosy: ic('<path d="M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v14"/>'), chat: ic('<path d="M21 12a8 7.500 0 0 1-8 7.500H4l1.800-3.200A7.500 7.500 0 1 1 21 12zM9 11h.01M13 11h.01M17 11h.01"/>') } };
})();
