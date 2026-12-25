'use strict';
/* All drawings. Berri (strawberry) and Bibi (blueberry) are original characters. */
const Art = (() => {
  const BODY = 'M60 28C88 18 113 34 109 63C105 94 77 119 60 119C43 119 15 94 11 63C7 34 32 18 60 28Z';
  const LEAFP = 'M60 33C50 44 40 42 37 34C27 37 20 32 20 25C32 25 39 17 54 21C55 13 58 9 65 6L69 11C64 14 64 17 65 21C81 17 88 25 100 25C100 32 93 37 83 34C80 42 70 44 60 33Z';
  const defs = '<defs>'
    + `<symbol id="sb" viewBox="6 2 108 120"><path d="${BODY}" fill="#f2486b"/><path d="M109 63C105 94 77 119 60 119C49 119 34 109 24 95C58 109 92 92 101 35C108 42 111 51 109 63Z" fill="#dc3157"/><path d="M24 52Q28 40 40 37" stroke="#ff9db1" stroke-width="7" stroke-linecap="round" fill="none"/><g fill="#ffd98a"><ellipse cx="38" cy="62" rx="3" ry="5"/><ellipse cx="60" cy="56" rx="3" ry="5"/><ellipse cx="83" cy="62" rx="3" ry="5"/><ellipse cx="48" cy="84" rx="3" ry="5"/><ellipse cx="73" cy="84" rx="3" ry="5"/><ellipse cx="60" cy="103" rx="3" ry="5"/></g><path d="${LEAFP}" fill="#58b368"/></symbol></defs>`;

  const MOUTH = ['M50 71q10 13 20 0z', 'M51 71q9 8 18 0', 'M53 74h14', 'M56 75a4 4 0 1 0 8 0a4 4 0 1 0-8 0', 'M52 77q8-7 16 0'];
  function face(m, blush = '#ffb0bf', k = '#4a1024') {
    const eye = m === 3 ? `<path d="M35 63q5 4 10 0M75 63q5 4 10 0" fill="none" stroke="${k}" stroke-width="3.4" stroke-linecap="round"/>`
      : m === 0 ? `<path d="M35 64q5-8 10 0M75 64q5-8 10 0" fill="none" stroke="${k}" stroke-width="3.6" stroke-linecap="round"/>`
      : `<circle cx="40" cy="61" r="5" fill="${k}"/><circle cx="80" cy="61" r="5" fill="${k}"/><circle cx="42" cy="59" r="1.7" fill="#fff"/><circle cx="82" cy="59" r="1.7" fill="#fff"/>`;
    return eye + `<ellipse cx="29" cy="72" rx="7" ry="4.5" fill="${blush}"/><ellipse cx="91" cy="72" rx="7" ry="4.5" fill="${blush}"/><path d="${MOUTH[m]}" fill="${m === 0 ? '#7d1230' : 'none'}" stroke="${k}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  const LEAF = '<path d="M60 33C50 44 40 42 37 34C27 37 20 32 20 25C32 25 39 17 54 21C55 13 58 9 65 6L69 11C64 14 64 17 65 21C81 17 88 25 100 25C100 32 93 37 83 34C80 42 70 44 60 33Z" fill="#58b368"/><path d="M60 33C50 44 40 42 37 34C48 35 54 29 60 24C66 29 72 35 83 34C80 42 70 44 60 33Z" fill="#3f9553"/>';
  const SEEDS = [[24, 50], [60, 50], [96, 50], [32, 87], [88, 87], [48, 98], [72, 98], [60, 109]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2" ry="3.2" fill="#ffd98a"/>`).join('');
  const berri = m => `<svg viewBox="-8 0 136 140" aria-hidden="true"><path d="M45 112v19M75 112v19" stroke="#c22548" stroke-width="9" stroke-linecap="round"/><path d="M38 134h12M70 134h12" stroke="#fff" stroke-width="10" stroke-linecap="round"/><path d="${m < 2 ? 'M14 74Q-1 66 0 52M106 74Q121 66 120 52' : 'M15 78Q3 86 5 97M105 78Q117 86 115 97'}" stroke="#c22548" stroke-width="9" stroke-linecap="round" fill="none"/><path d="${BODY}" fill="#f2486b"/><path d="M109 63C105 94 77 119 60 119C49 119 34 109 24 95C58 109 92 92 101 35C108 42 111 51 109 63Z" fill="#dc3157"/><path d="M21 45Q25 36 35 34" stroke="#ff9db1" stroke-width="5" stroke-linecap="round" fill="none"/>${SEEDS}${LEAF}${face(m)}</svg>`;
  const mini = m => `<svg viewBox="6 2 108 120" aria-hidden="true"><path d="${BODY}" fill="${['#f2486b', '#ff7192', '#ff93a9', '#d592c4', '#a99add'][m]}"/>${LEAF}${face(m)}</svg>`;
  const crown = 'M60 36L50 39L46 30L35 27L44 19L43 9L55 14L62 6L67 15L79 12L76 22L86 28L74 31L70 40Z';
  const bibi = m => `<svg viewBox="-8 0 136 140" aria-hidden="true"><path d="M45 112v19M75 112v19" stroke="#4a63b8" stroke-width="9" stroke-linecap="round"/><path d="M38 134h12M70 134h12" stroke="#fff" stroke-width="10" stroke-linecap="round"/><path d="${m < 2 ? 'M14 74Q-1 66 0 52M106 74Q121 66 120 52' : 'M15 78Q3 86 5 97M105 78Q117 86 115 97'}" stroke="#4a63b8" stroke-width="9" stroke-linecap="round" fill="none"/><circle cx="60" cy="70" r="49" fill="#7f9bea"/><path d="M109 70A49 49 0 0 1 24 103C60 112 94 88 99 40A49 49 0 0 1 109 70Z" fill="#6580d4"/><path d="M20 54Q25 42 36 35" stroke="#c3d1fb" stroke-width="5" stroke-linecap="round" fill="none"/><path d="${crown}" fill="#4f6bc6" stroke="#4f6bc6" stroke-width="4" stroke-linejoin="round"/><ellipse cx="61" cy="24" rx="9" ry="5" fill="#354c9c"/>${face(m, '#ffb0c8', '#1f2650')}</svg>`;

  /* basket: the pile shows the balance. unit = cents per berry, at most 60 berries */
  function unit(c) { let k = 100; for (;;) { for (const f of [1, 2, 5]) if (c / (k * f) < 60) return k * f; k *= 10; } }
  const ROWS = [12, 11, 10, 9, 8, 6, 4];
  function basket(c) {
    const u = unit(c), n = Math.floor(c / u), rest = c % u, spots = [];
    let left = n + (rest ? 1 : 0);
    ROWS.forEach((cap, r) => { const k = Math.min(cap, left); left -= k; for (let i = 0; i < k; i++) spots.push([160 + (i - (k - 1) / 2) * 18.5, 104 - r * 14]); });
    const pile = spots.map(([x, y], i) => { const s = rest && i === spots.length - 1 ? 17 : 27, a = Math.round(Math.sin(i * 7.3) * 28); return `<use href="#sb" x="${-s / 2}" y="${-s / 2}" width="${s}" height="${s * 1.1}" transform="translate(${x} ${y + (27 - s) / 3}) rotate(${a})"/>`; }).reverse().join('');
    const front = 'M42 116Q160 138 278 116L260 198Q257 211 243 211H77Q63 211 60 198Z';
    return `<svg viewBox="0 0 320 218" class="basket" aria-hidden="true"><defs><clipPath id="bfront"><path d="${front}"/></clipPath></defs><path d="M44 118C50 -32 270 -32 276 118" fill="none" stroke="#e8a15c" stroke-width="12" stroke-linecap="round"/><path d="M44 118C50 -32 270 -32 276 118" fill="none" stroke="#c97f3d" stroke-width="12" stroke-dasharray="3 15"/><ellipse cx="160" cy="116" rx="120" ry="14" fill="#a5622d"/>${pile}
    <path d="${front}" fill="#f3b775"/><g clip-path="url(#bfront)"><path d="M30 142H290M30 164H290M30 186H290" stroke="#d98f4a" stroke-width="3.500"/>${[0, 1, 2, 3].map(q => Array.from({ length: 9 }, (_, i) => `<path d="M${50 + i * 30 + (q % 2) * 15} ${122 + q * 22}v18" stroke="#d98f4a" stroke-width="3.500" stroke-linecap="round"/>`).join('')).join('')}<path d="M278 110L250 215H215Q246 170 252 110Z" fill="#c97f3d" opacity=".35"/></g>
    <path d="M38 116Q160 141 282 116" fill="none" stroke="#e8a15c" stroke-width="15" stroke-linecap="round"/><path d="M40 112Q160 136 280 112" fill="none" stroke="#ffd3a0" stroke-width="3.500" stroke-linecap="round"/>
    <path d="M160 163C143 143 122 141 124 160C125 179 146 176 160 163ZM160 163C177 143 198 141 196 160C195 179 174 176 160 163Z" fill="#ff8fb4"/><path d="M157 166L146 194L156 190L162 198L163 167ZM163 166L176 192L166 190" fill="#e8628f"/><circle cx="160" cy="163" r="8" fill="#e8628f"/></svg>`;
  }
  let jarN = 0;
  function jar(f) {
    const y = 112 - 78 * f, id = 'jar' + (jarN = (jarN + 1) % 1000), G = 'M20 28h56q12 8 12 22v50q0 14-14 14H22q-14 0-14-14V50q0-14 12-22z';
    return `<svg viewBox="0 0 96 122" aria-hidden="true"><defs><clipPath id="${id}"><path d="M20 28h56q12 8 12 22v50q0 14-14 14H22q-14 0-14-14V50q0-14 12-22z"/></clipPath></defs>
  <g clip-path="url(#${id})"><path d="M0 20h96v100H0z" fill="var(--bg)"/>${f > 0 ? `<path d="M0 ${y}q12-6 24 0t24 0t24 0t24 0V122H0z" fill="#f2486b"/><path d="M66 ${y + 4}H96V122H50Q70 90 66 ${y + 4}z" fill="#dc3157"/>` : ''}</g>
  <path d="M20 28h56q12 8 12 22v50q0 14-14 14H22q-14 0-14-14V50q0-14 12-22z" fill="none" stroke="var(--check)" stroke-width="4"/><path d="M18 52v30" stroke="#fff" stroke-opacity=".75" stroke-width="5" stroke-linecap="round"/>
  <rect x="14" y="8" width="68" height="20" rx="7" fill="#58b368"/><path d="M14 20h68v1q0 7-7 7H21q-7 0-7-7z" fill="#3f9553"/>
  <rect x="24" y="60" width="48" height="28" rx="9" fill="#fff"/><text x="48" y="79.500" text-anchor="middle" font-size="15" font-weight="800" fill="#561630">${Math.min(100, Math.floor(f * 100))}%</text></svg>`;
  }
  function field(n, rest) { // simple drawn field, shown while the 3D one loads or if the phone can't show it
    let k = n + (rest ? 1 : 0), out = '';
    for (let y = 0; y < 5; y++) for (let x = 0; x < 12; x++) { const s = 13 + y * 3, px = 180 + (x - 5.5) * (s * 1.5), py = 128 + y * 30; out += `<ellipse cx="${px}" cy="${py + s * .2}" rx="${s * .7}" ry="${s * .42}" fill="#58b368"/>`; }
    for (let y = 4; y >= 0; y--) for (let x = 0; x < 12 && k > 0; x++, k--) { const s = 13 + y * 3, px = 180 + (x - 5.5) * (s * 1.5), py = 128 + y * 30; out += `<use href="#sb" x="${px - s / 2}" y="${py - s * .4}" width="${s}" height="${s * 1.1}"/>`; }
    return `<svg viewBox="0 0 360 280" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d="M0 0h360v280H0z" fill="#cdeaf8"/><path d="M0 110Q90 60 190 100T360 84V280H0z" fill="#b9dfa6"/>${out}</svg>`;
  }
  const book = '<svg viewBox="0 0 260 100" class="openbook" aria-hidden="true"><path d="M8 20Q70 6 130 24Q190 6 252 20V90Q190 78 130 96Q70 78 8 90Z" fill="#d6244a"/><path d="M16 14Q74 0 130 20V88Q74 70 16 82Z" fill="#fff"/><path d="M244 14Q186 0 130 20V88Q186 70 244 82Z" fill="#ffe9f1"/><path d="M30 27q42-9 84 5M30 40q42-9 84 5M30 53q42-9 84 5M30 66q32-7 60 0M146 32q42-14 84-5M146 45q42-14 84-5M146 58q42-14 84-5M146 71q32-10 56-6" stroke="#ffb3cd" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M176 5v34l7-7 7 7V7z" fill="#58b368"/></svg>';
  const ic = (p, w = 2) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
  return { defs, berri, bibi, mini, basket, unit, jar, book, ic, field,
    heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5C5 15.5 2.5 12 2.5 8.4C2.5 3.4 9 2 12 6.6C15 2 21.5 3.4 21.5 8.4C21.5 12 19 15.5 12 20.5Z"/></svg>',
    star: on => ic(`<path fill="${on ? 'currentColor' : 'none'}" d="M12 3l2.700 5.700 6.200.8-4.600 4.300 1.200 6.200L12 17l-5.500 3 1.200-6.200L3.100 9.500l6.200-.8z"/>`),
    glass: () => '<svg viewBox="0 0 30 36" aria-hidden="true"><path d="M4 4h22l-3 28H7z" stroke-linejoin="round"/></svg>',
    cross: ic('<path d="M6 6l12 12M18 6L6 18"/>', 2.6), gear: ic('<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.600"/><circle cx="8" cy="17" r="2.600"/>', 2.3), send: ic('<path d="M12 20V5M5 11l7-7 7 7"/>', 2.8),
    nav: { today: ic('<path d="M3 11l9-8 9 8v10h-6v-6H9v6H3z"/>'), plan: ic('<path d="M4 6l2 2 3-4M4 17l2 2 3-4M13 6h8M13 17h8"/>'), money: ic('<path d="M3 10h18l-2 10H5zM7 10a5 5 0 0 1 10 0M9 14v3M15 14v3"/>'), cosy: ic('<path d="M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v14"/>'), chat: ic('<path d="M21 12a8 7.500 0 0 1-8 7.500H4l1.800-3.200A7.500 7.500 0 1 1 21 12zM9 11h.01M13 11h.01M17 11h.01"/>') } };
})();
