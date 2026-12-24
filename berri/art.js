'use strict';
/* All drawings. Berri (strawberry) and Bibi (blueberry) are original characters. */
const Art = (() => {
  const stop = (o, c, a = 1) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`;
  const rad = (id, x, y, r, ...s) => `<radialGradient id="${id}" cx="${x}" cy="${y}" r="${r}">${s.join('')}</radialGradient>`;
  const lin = (id, x, y, ...s) => `<linearGradient id="${id}" x2="${x}" y2="${y}">${s.join('')}</linearGradient>`;
  const BODY = 'M60 28C88 18 113 34 109 63C105 94 77 119 60 119C43 119 15 94 11 63C7 34 32 18 60 28Z';
  const LEAFP = 'M60 33C50 44 40 42 37 34C27 37 20 32 20 25C32 25 39 17 54 21C55 13 58 9 65 6L69 11C64 14 64 17 65 21C81 17 88 25 100 25C100 32 93 37 83 34C80 42 70 44 60 33Z';
  const MOODC = [['#ff9ccb', '#ff2482', '#b8005a'], ['#ffb3da', '#ff5aa8', '#c71873'], ['#ffd3e6', '#ff93c4', '#d0528d'], ['#f0c4ff', '#c274ea', '#7f35ab'], ['#c3c8ff', '#7f86f5', '#4640b4']];
  const defs = '<defs>' + MOODC.map((c, i) => rad('m' + i, .34, .26, .85, stop(0, c[0]), stop(.45, c[1]), stop(1, c[2]))).join('')
    + rad('blue', .34, .26, .85, stop(0, '#b4c6ff'), stop(.45, '#5a6bff'), stop(1, '#2f1fa8'))
    + lin('leaf', 0, 1, stop(0, '#b6f04a'), stop(1, '#2f9e3c')) + lin('calyx', 0, 1, stop(0, '#93a8ff'), stop(1, '#3a2fc0'))
    + lin('skin', 1, 0, stop(0, '#ff2482'), stop(1, '#b0005a')) + lin('skinb', 1, 0, stop(0, '#5a6bff'), stop(1, '#2f1fa8'))
    + lin('shoe', 0, 1, stop(0, '#ffffff'), stop(1, '#ffbfe0'))
    + rad('shade', .5, .5, .5, stop(0, '#8a0050', .38), stop(1, '#8a0050', 0))
    + lin('cane', 0, 1, stop(0, '#ffb0d8'), stop(.5, '#ff78bb'), stop(1, '#d42a86'))
    + lin('caneh', 1, 0, stop(0, '#d9237f'), stop(.5, '#ffc4e2'), stop(1, '#c21070'))
    + lin('round', 1, 0, stop(0, '#7a0048', .5), stop(.25, '#7a0048', 0), stop(.7, '#7a0048', 0), stop(1, '#7a0048', .55))
    + lin('jam', 1, 0, stop(0, '#e0107a'), stop(.35, '#ff56ab'), stop(1, '#a30058')) + lin('lid', 1, 0, stop(0, '#e01a83'), stop(.35, '#ffb8dc'), stop(1, '#b80664'))
    + lin('glass', 1, 0, stop(0, '#fff', .7), stop(.2, '#fff', .1), stop(.8, '#fff', .05), stop(1, '#fff', .45))
    + lin('wet', 1, 0, stop(0, '#5fe9ff'), stop(1, '#00a9d6'))
    + '<pattern id="weave" width="32" height="24" patternUnits="userSpaceOnUse"><path d="M0 0h32v24H0z" fill="#b30f69"/><rect x="1" y="1" width="30" height="10" rx="5" fill="url(#cane)"/><rect x="-15" y="13" width="30" height="10" rx="5" fill="url(#cane)"/><rect x="17" y="13" width="30" height="10" rx="5" fill="url(#cane)"/></pattern>'
    + `<symbol id="sb" viewBox="6 2 108 120"><path d="${BODY}" fill="url(#m0)"/><g fill="#ffe0a0"><ellipse cx="36" cy="58" rx="3" ry="5"/><ellipse cx="60" cy="54" rx="3" ry="5"/><ellipse cx="85" cy="58" rx="3" ry="5"/><ellipse cx="46" cy="80" rx="3" ry="5"/><ellipse cx="74" cy="80" rx="3" ry="5"/><ellipse cx="60" cy="101" rx="3" ry="5"/></g><ellipse cx="32" cy="46" rx="11" ry="6" fill="#fff" opacity=".5" transform="rotate(-35 32 46)"/><path d="${LEAFP}" fill="url(#leaf)"/></symbol></defs>`;

  const MOUTH = ['M50 71q10 13 20 0z', 'M51 71q9 8 18 0', 'M53 74h14', 'M56 75a4 4 0 1 0 8 0a4 4 0 1 0-8 0', 'M52 77q8-7 16 0'];
  function face(m, blush = '#ffb0d6', k = '#3a0020') {
    const eye = m === 3 ? `<path d="M35 63q5 4 10 0M75 63q5 4 10 0" fill="none" stroke="${k}" stroke-width="3.4" stroke-linecap="round"/>`
      : m === 0 ? `<path d="M35 64q5-8 10 0M75 64q5-8 10 0" fill="none" stroke="${k}" stroke-width="3.6" stroke-linecap="round"/>`
      : `<circle cx="40" cy="61" r="5.4" fill="${k}"/><circle cx="80" cy="61" r="5.4" fill="${k}"/><circle cx="42" cy="59" r="1.9" fill="#fff"/><circle cx="82" cy="59" r="1.9" fill="#fff"/>`;
    return eye + `<ellipse cx="29" cy="72" rx="7" ry="4.5" fill="${blush}" opacity=".7"/><ellipse cx="91" cy="72" rx="7" ry="4.5" fill="${blush}" opacity=".7"/><path d="${MOUTH[m]}" fill="${m === 0 ? '#7d0040' : 'none'}" stroke="${k}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  const seed = [[24, 50], [60, 50], [96, 50], [32, 87], [88, 87], [48, 98], [72, 98], [60, 109]].map(([x, y]) => `<ellipse cx="${x}" cy="${y - .8}" rx="3" ry="4.4" fill="#93004c" opacity=".45"/><ellipse cx="${x}" cy="${y}" rx="2" ry="3.3" fill="#ffdc93"/>`).join('');
  const limbs = (m, c, s) => `<ellipse cx="60" cy="135" rx="38" ry="6" fill="url(#shade)"/><path d="M45 108v23M75 108v23" stroke="${c}" stroke-width="9" stroke-linecap="round"/><rect x="33" y="127" width="22" height="11" rx="5.500" fill="url(#shoe)"/><rect x="65" y="127" width="22" height="11" rx="5.500" fill="url(#shoe)"/><path d="${m < 2 ? 'M14 74Q-1 66 0 52M106 74Q121 66 120 52' : 'M15 78Q3 86 5 97M105 78Q117 86 115 97'}" stroke="${s}" stroke-width="9" stroke-linecap="round" fill="none"/>`;
  const leafVein = '<path d="M60 30Q48 30 38 31M61 30Q74 29 84 31M60 31Q64 20 66 9" stroke="#d6eeb0" stroke-opacity=".55" stroke-width="1.6" fill="none" stroke-linecap="round"/>';
  const berri = m => `<svg viewBox="-8 0 136 142" aria-hidden="true">${limbs(m, '#c40062', '#f01c7d')}<path d="${BODY}" fill="url(#m0)"/><ellipse cx="33" cy="42" rx="13" ry="6" fill="#fff" opacity=".42" transform="rotate(-33 33 42)"/>${seed}<path d="${LEAFP}" fill="#75003c" opacity=".28" transform="translate(1 4)"/><path d="${LEAFP}" fill="url(#leaf)"/>${leafVein}${face(m)}</svg>`;
  const crown = 'M60 34L50 38L47 28L36 25L45 18L44 8L55 13L62 5L67 14L78 11L75 21L84 28L73 30L69 39Z';
  const bibi = m => `<svg viewBox="-8 0 136 142" aria-hidden="true">${limbs(m, '#2f1fa8', '#4b57e8')}<circle cx="60" cy="69" r="50" fill="url(#blue)"/><path d="M20 58Q30 26 62 24" stroke="#dfe6ff" stroke-opacity=".35" stroke-width="13" stroke-linecap="round" fill="none"/><path d="${crown}" fill="#1d2658" opacity=".45" transform="translate(1 4)"/><path d="${crown}" fill="url(#calyx)" stroke="#9fb0ee" stroke-width="1.500" stroke-linejoin="round"/><ellipse cx="60" cy="24" rx="9" ry="5" fill="#26316c"/>${face(m, '#f3a6c4', '#141a3f')}</svg>`;
  const mini = m => `<svg viewBox="6 2 108 120" aria-hidden="true"><path d="${BODY}" fill="url(#m${m})"/><ellipse cx="33" cy="42" rx="12" ry="5" fill="#fff" opacity=".4" transform="rotate(-33 33 42)"/><path d="${LEAFP}" fill="url(#leaf)"/>${face(m)}</svg>`;

  /* basket: the pile shows the balance. unit = cents per berry, at most 60 berries */
  function unit(c) { let k = 100; for (;;) { for (const f of [1, 2, 5]) if (c / (k * f) < 60) return k * f; k *= 10; } }
  const ROWS = [12, 11, 10, 9, 8, 6, 4];
  function basket(c) {
    const u = unit(c), n = Math.floor(c / u), rest = c % u, spots = [];
    let left = n + (rest ? 1 : 0);
    ROWS.forEach((cap, r) => { const k = Math.min(cap, left); left -= k; for (let i = 0; i < k; i++) spots.push([160 + (i - (k - 1) / 2) * 18.5, 104 - r * 14]); });
    const pile = spots.map(([x, y], i) => { const s = rest && i === spots.length - 1 ? 17 : 27, a = Math.round(Math.sin(i * 7.3) * 28); return `<use href="#sb" x="${-s / 2}" y="${-s / 2}" width="${s}" height="${s * 1.1}" transform="translate(${x} ${y + (27 - s) / 3}) rotate(${a})"/>`; }).reverse().join('');
    return `<svg viewBox="0 0 320 226" class="basket" aria-hidden="true"><ellipse cx="160" cy="212" rx="140" ry="13" fill="url(#shade)"/><path d="M42 118C48 -34 272 -34 278 118" fill="none" stroke="#a30a5e" stroke-width="13"/><path d="M42 118C48 -34 272 -34 278 118" fill="none" stroke="url(#caneh)" stroke-width="9"/><path d="M42 118C48 -34 272 -34 278 118" fill="none" stroke="#b01268" stroke-width="9" stroke-dasharray="2 11" opacity=".5"/>
    <ellipse cx="160" cy="116" rx="122" ry="15" fill="#8a0a50"/>${pile}<path d="M38 114Q160 140 282 114L262 198Q258 212 242 212H78Q62 212 58 198Z" fill="url(#weave)"/><path d="M38 114Q160 140 282 114L262 198Q258 212 242 212H78Q62 212 58 198Z" fill="url(#round)"/>
    <path d="M36 116Q160 143 284 116" fill="none" stroke="#a30a5e" stroke-width="17" stroke-linecap="round"/><path d="M36 115Q160 142 284 115" fill="none" stroke="url(#caneh)" stroke-width="13" stroke-linecap="round"/><path d="M36 115Q160 142 284 115" fill="none" stroke="#b01268" stroke-width="13" stroke-dasharray="2.500 10" opacity=".45"/>${tube('M54 150Q160 174 266 150', '#d4ff3a', 3)}${tube('M160 160C146 146 134 152 142 162C146 168 154 166 160 160C174 146 186 152 178 162C174 168 166 166 160 160', '#3df2ff', 3)}</svg>`;
  }
  let jarN = 0;
  function jar(f) {
    const y = 112 - 78 * f, id = 'jar' + (jarN = (jarN + 1) % 1000), G = 'M20 28h56q12 8 12 22v50q0 14-14 14H22q-14 0-14-14V50q0-14 12-22z';
    return `<svg viewBox="0 0 96 124" aria-hidden="true"><defs><clipPath id="${id}"><path d="${G}"/></clipPath></defs><ellipse cx="48" cy="116" rx="44" ry="6" fill="url(#shade)"/><g clip-path="url(#${id})"><path d="M0 20h96v100H0z" fill="#fff" fill-opacity=".45"/>${f > 0 ? `<path d="M0 ${y}q12-5 24 0t24 0t24 0t24 0V122H0z" fill="url(#jam)"/><path d="M0 ${y}q12-5 24 0t24 0t24 0t24 0" fill="none" stroke="#ffc0e2" stroke-width="2.500"/>` : ''}<path d="M0 20h96v100H0z" fill="url(#glass)"/></g>
    <path d="${G}" fill="none" stroke="#ff4fa5" stroke-opacity=".6" stroke-width="2.500"/><rect x="14" y="8" width="68" height="20" rx="5" fill="url(#lid)"/><path d="M14 15h68M14 22h68" stroke="#8a0050" stroke-opacity=".35" stroke-width="1.500"/>
    <rect x="22" y="60" width="52" height="28" rx="4" fill="#ffffff" stroke="#ff8cc6"/><text x="48" y="79.500" text-anchor="middle" font-size="15" font-weight="800" fill="#5c0035">${Math.min(100, Math.floor(f * 100))}%</text></svg>`;
  }
  // neon tube: soft glow, coloured glass, white core. Plain strokes, so it stays smooth on phones
  const tube = (d, c, w = 4) => `<g class="lit" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${d}" stroke="${c}" stroke-opacity=".16" stroke-width="${w * 4}"/><path d="${d}" stroke="${c}" stroke-opacity=".32" stroke-width="${w * 2.2}"/><path d="${d}" stroke="${c}" stroke-width="${w}"/><path d="${d}" stroke="#fff" stroke-width="${w * .38}"/></g>`;
  const halo = c => `<svg class="neon" viewBox="0 0 150 150" aria-hidden="true">${tube('M22 118A62 62 0 1 1 128 118', c)}${tube('M8 40l0 11M2.500 45.500h11M141 24l0 9M136.500 28.500h9', '#fff27a', 2.4)}</svg>`;
  const SIGN = { plan: ['M12 32l13 13 25-29', '#d4ff3a'], money: ['M30 50C12 38 7 28 10 20C14 10 26 12 30 22C34 12 46 10 50 20C53 28 48 38 30 50Z', '#3df2ff'], cosy: ['M42 40A19 19 0 1 1 27 11A15 15 0 0 0 42 40ZM46 12v10M41 17h10', '#d4ff3a'], chat: ['M10 14h40v26H30L20 50V40H10ZM21 27h.1M30 27h.1M39 27h.1', '#3df2ff'] };
  const sign = k => SIGN[k] ? `<svg class="neon sign" viewBox="0 0 60 60" aria-hidden="true">${tube(SIGN[k][0], SIGN[k][1], 3.6)}</svg>` : '';
  const book = '<svg viewBox="0 0 260 104" class="openbook" aria-hidden="true"><ellipse cx="130" cy="94" rx="122" ry="9" fill="url(#shade)"/><path d="M8 20Q70 6 130 24Q190 6 252 20V90Q190 78 130 96Q70 78 8 90Z" fill="#e0107a"/><path d="M16 14Q74 0 130 20V88Q74 70 16 82Z" fill="#fffafd"/><path d="M244 14Q186 0 130 20V88Q186 70 244 82Z" fill="#ffeaf5"/><path d="M130 20V88" stroke="#ff9fce" stroke-width="3"/><path d="M30 27q42-9 84 5M30 40q42-9 84 5M30 53q42-9 84 5M30 66q32-7 60 0M146 32q42-14 84-5M146 45q42-14 84-5M146 58q42-14 84-5M146 71q32-10 56-6" stroke="#f0a3c9" stroke-width="2.200" fill="none" stroke-linecap="round"/><path d="M176 5v34l7-7 7 7V7z" fill="#b8f000"/></svg>';
  const ic = (p, w = 2) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
  return { defs, berri, bibi, mini, basket, unit, jar, book, ic, halo, sign,
    heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5C5 15.5 2.5 12 2.5 8.4C2.5 3.4 9 2 12 6.6C15 2 21.5 3.4 21.5 8.4C21.5 12 19 15.5 12 20.5Z"/></svg>',
    star: on => ic(`<path fill="${on ? 'currentColor' : 'none'}" d="M12 3l2.700 5.700 6.200.8-4.600 4.300 1.200 6.200L12 17l-5.500 3 1.200-6.200L3.100 9.500l6.200-.8z"/>`),
    glass: on => `<svg viewBox="0 0 30 36" aria-hidden="true">${on ? '<path d="M5.500 11h19L22 32H8z" fill="url(#wet)"/>' : ''}<path d="M4 4h22l-3 28H7z" fill="url(#glass)" stroke="#19b9dc" stroke-width="1.800" stroke-linejoin="round"/></svg>`,
    cross: ic('<path d="M6 6l12 12M18 6L6 18"/>', 2.6), gear: ic('<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.600"/><circle cx="8" cy="17" r="2.600"/>', 2.3), send: ic('<path d="M12 20V5M5 11l7-7 7 7"/>', 2.8),
    nav: { today: ic('<path d="M3 11l9-8 9 8v10h-6v-6H9v6H3z"/>'), plan: ic('<path d="M4 6l2 2 3-4M4 17l2 2 3-4M13 6h8M13 17h8"/>'), money: ic('<path d="M3 10h18l-2 10H5zM7 10a5 5 0 0 1 10 0M9 14v3M15 14v3"/>'), cosy: ic('<path d="M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v14"/>'), chat: ic('<path d="M21 12a8 7.500 0 0 1-8 7.500H4l1.800-3.200A7.500 7.500 0 1 1 21 12zM9 11h.01M13 11h.01M17 11h.01"/>') } };
})();
