// Draws all pictures as SVG files into assets/.   node tools/make-art.js [--force]
// Existing files are kept unless --force is given, so you can replace any picture with your own.
const fs = require('fs'), path = require('path');
const force = process.argv.includes('--force');
const BX = require('../tests/load.js');

const K = '#1b2230', W = '#f8f1e0', R = '#e0523e', G = '#f2b632', B = '#4a90d9', N = '#3f9d6d', V = '#8462c4', P = '#ef93a8', S = '#f3c9a2', D = '#8a5a3c', E = '#aab4c2';
const p = (d, f, x = '') => `<path d="${d}" fill="${f}" ${x}/>`;
const line = (d, c = K, w = 5) => p(d, 'none', `stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`);
const c = (x, y, r, f, o = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${o}/>`;
const el = (x, y, a, b, f, o = '') => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}" ${o}/>`;
const r = (x, y, w, h, f, rx = 0, o = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}" ${o}/>`;
const g = (x, y, s, rot, inner) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})">${inner}</g>`;
/* Text is drawn as shapes, so that it looks the same whatever fonts a device has. x is the middle, y the baseline.
   ^ raises the next letter. squeeze narrows the text. */
const GLYPHS = require('./glyphs.json');
const t = (x, y, size, txt, f = K, { italic = false, squeeze = 1 } = {}) => {
  let w = 0, up = false;
  const shapes = [];
  for (const ch of txt) {
    if (ch === '^') { up = true; continue; }
    const from = (italic ? ['italic', 'bold', 'symbol'] : ['bold', 'italic', 'symbol']).find(k => GLYPHS[k][ch]);
    if (!from) throw new Error(`No shape for "${ch}": add it to tools/make-glyphs.py`);
    const { w: width, d } = GLYPHS[from][ch], s = up ? 0.6 : 1;
    shapes.push(`<path transform="translate(${w} ${up ? -330 : 0}) scale(${s})" d="${d}"/>`);
    w += width * s; up = false;
  }
  const k = size * 1.06 / 1000, n = v => +v.toFixed(4);
  return `<g transform="translate(${n(x - w * k * squeeze / 2)} ${y}) scale(${n(k * squeeze)} ${n(k)})" fill="${f}">${shapes.join('')}</g>`;
};
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');

/* Suit symbols, centred on 0,0 and about 100 wide. */
const SUIT_COLOR = ['#232b45', '#cf2f3f', '#1f7a4f', '#d9730d'];
const suit = (s, x, y, size, f = SUIT_COLOR[s], rot = 0) => g(x, y, size / 100, rot, [
  p('M0-46C10-24 42-8 42 14C42 28 32 34 22 34C13 34 7 30 3 24C4 36 8 42 15 46H-15C-8 42-4 36-3 24C-7 30-13 34-22 34C-32 34-42 28-42 14C-42-8-10-24 0-46Z', f),
  p('M0 42C-32 14-44 0-44-17C-44-32-34-41-22-41C-11-41-3-34 0-25C3-34 11-41 22-41C34-41 44-32 44-17C44 0 32 14 0 42Z', f),
  c(0, -22, 22, f) + c(-23, 10, 22, f) + c(23, 10, 22, f) + p('M-8-8H8L4 18C5 34 9 41 16 46H-16C-9 41-5 34-4 18Z', f),
  p('M0-48L36 0L0 48L-36 0Z', f),
][s]);

/* ---------- Playing cards ---------- */
const PIPS = {
  2: [[1, 0], [1, 6]], 3: [[1, 0], [1, 3], [1, 6]], 4: [[0, 0], [2, 0], [0, 6], [2, 6]], 5: [[0, 0], [2, 0], [1, 3], [0, 6], [2, 6]],
  6: [[0, 0], [2, 0], [0, 3], [2, 3], [0, 6], [2, 6]], 7: [[0, 0], [2, 0], [1, 1.5], [0, 3], [2, 3], [0, 6], [2, 6]],
  8: [[0, 0], [2, 0], [1, 1.5], [0, 3], [2, 3], [1, 4.5], [0, 6], [2, 6]],
  9: [[0, 0], [2, 0], [0, 2], [2, 2], [1, 3], [0, 4], [2, 4], [0, 6], [2, 6]],
  10: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2], [0, 4], [2, 4], [1, 5], [0, 6], [2, 6]],
};
function royal(rank, s) {
  const col = SUIT_COLOR[s], alt = G;
  const hat = {
    11: p('M-34-62L30-74L38-52L-32-46Z', col) + p('M26-72C44-92 52-80 40-58Z', alt),
    12: p('M-32-50L-36-78L-18-64L0-84L18-64L36-78L32-50Z', alt) + c(0, -84, 5, col) + c(-36, -78, 4, col) + c(36, -78, 4, col),
    13: r(-34, -62, 68, 14, alt, 2) + p('M-34-62V-86L-17-72L0-90L17-72L34-86V-62Z', alt) + r(-3, -108, 6, 22, alt) + r(-9, -103, 18, 6, alt),
  }[rank];
  const hair = {
    11: p('M-34-48C-42-20-36-4-26-2V-46ZM34-50C42-20 36-4 26-2V-46Z', D),
    12: p('M-32-52C-52-10-46 14-30 16L-20-40ZM32-52C52-10 46 14 30 16L20-40Z', D),
    13: p('M-30-48C-40-10-22 16 0 18C22 16 40-10 30-48Z', D),
  }[rank];
  return p('M-64 62C-62 22-34 8 0 8C34 8 62 22 64 62Z', col) + p('M-18 8L0 62L18 8Z', W) + p('M-8 18L0 62L8 18Z', alt) + line('M-46 62C-44 38-36 28-26 20M46 62C44 38 36 28 26 20', alt, 4)
    + hair + el(0, -26, 25, 30, S) + hat + c(-9, -28, 3, K) + c(9, -28, 3, K)
    + (rank === 13 ? line('M-14-12C-6-18 6-18 14-12', D, 6) : line('M-7-10C-3-6 3-6 7-10', '#b04a3c', 3));
}
function playingCard(rank, s) {
  const col = SUIT_COLOR[s], name = BX.rankName(rank);
  const corner = t(38, 62, 62, name, col, { squeeze: name === '10' ? 0.85 : 1 }) + suit(s, 38, 92, 38);
  let mid;
  if (rank === 14) mid = suit(s, 125, 175, 130);
  else if (rank > 10) {
    const half = `<g transform="translate(125 ${175 - 62})">${royal(rank, s)}</g>`;
    mid = half + `<g transform="rotate(180 125 175)">${half}</g>` + line('M61 175H189', G, 4);
  } else mid = PIPS[rank].map(([x, y]) => suit(s, 93 + x * 32, 62 + y * 37.7, 36, col, y > 3 ? 180 : 0)).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 250 350">${r(1.5, 1.5, 247, 347, '#fdfaf2', 20, 'stroke="#c9bfa8" stroke-width="3"')}${mid}${corner}<g transform="rotate(180 125 175)">${corner}</g></svg>`;
}

const goldCard = n => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 250 350">${r(1.5, 1.5, 247, 347, G, 20, 'stroke="#a87a14" stroke-width="3"')}${r(16, 16, 218, 318, 'none', 12, 'stroke="#fbe3a0" stroke-width="5"')}${c(125, 175, 82, '#fbe3a0', 'stroke="#a87a14" stroke-width="7"')}${t(125, 208, 96, `$${n}`, '#6b4a08')}</svg>`;

/* ---------- Jokers: [background, drawing on a 200 x 200 square] ---------- */
const face = (skin = S, mouth = 'M-14 12C-6 22 6 22 14 12') => c(0, 0, 34, skin) + c(-12, -6, 4, K) + c(12, -6, 4, K) + line(mouth, K, 4);
const cap = (a, b) => p('M-36-14C-70-30-72-60-60-74C-46-52-26-48-10-40Z', a) + p('M36-14C70-30 72-60 60-74C46-52 26-48 10-40Z', b) + p('M-36-14C-24-60-10-78 0-88C10-78 24-60 36-14C14-24-14-24-36-14Z', G) + c(-60, -76, 8, W) + c(60, -76, 8, W) + c(0, -90, 8, W);
const mini = (x, y, rot, s, size = 1) => g(x, y, size, rot, r(-28, -40, 56, 80, W, 7, `stroke="${K}" stroke-width="3"`) + suit(s, 0, 0, 38));
const coin = (x, y, q = 22) => c(x, y, q, G, `stroke="#b97f12" stroke-width="4"`) + t(x, y + q * 0.38, q * 1.1, '$', '#8a5c06');
const star = (x, y, q, f = G) => g(x, y, q / 50, 0, p('M0-50L14-17L50-15L22 8L32 44L0 24L-32 44L-22 8L-50-15L-14-17Z', f));
const crown = (x, y, s, f = G) => g(x, y, s, 0, p('M-40 26L-46-22L-20 0L0-34L20 0L46-22L40 26Z', f) + r(-40, 30, 80, 10, f, 3));
const flame = (x, y, s) => g(x, y, s, 0, p('M0 50C-34 50-42 22-30-4C-26 8-18 10-14 6C-22-24 0-44 8-58C8-34 40-18 36 16C34 38 20 50 0 50Z', R) + p('M0 50C-16 50-20 34-12 20C-6 26-2 22 2 6C12 18 20 28 16 38C13 46 8 50 0 50Z', G));
const power = (base, exp, f = W) => t(84, 142, 100, base, f, { italic: true }) + t(138, 84, 54, exp, G);

const JOKERS = {
  clown: [R, g(100, 116, 1.05, 0, cap(B, N) + face(W) + c(0, 4, 8, R))],
  pebble: [N, p('M34 146C30 104 62 70 104 72C146 74 172 108 166 146C150 160 50 160 34 146Z', E) + p('M60 100C76 84 100 80 118 84', 'none', `stroke="${W}" stroke-width="7" stroke-linecap="round"`) + c(82, 116, 6, K) + c(120, 116, 6, K) + line('M88 134C96 142 106 142 114 134')],
  gravedigger: ['#5b678a', p('M44 160V88C44 54 80 42 100 42C120 42 156 54 156 88V160Z', E) + suit(0, 100, 100, 70) + r(28, 156, 144, 14, D, 5)],
  heartthrob: ['#f6b8c0', suit(1, 100, 104, 140) + c(80, 92, 6, W) + c(120, 92, 6, W) + line('M82 116C92 128 108 128 118 116', W)],
  gardener: ['#cfe3b4', suit(2, 100, 84, 100) + p('M62 128H138L128 174H72Z', '#c4673a') + r(56, 120, 88, 14, '#a8522b', 4)],
  jeweller: ['#35506e', p('M56 62H144L172 98L100 168L28 98Z', '#ff9d3c') + p('M56 62L74 98L100 62L126 98L144 62M28 98H172M74 98L100 168L126 98', 'none', `stroke="${W}" stroke-width="4" stroke-linejoin="round"`)],
  twins: [V, g(66, 112, 0.85, -6, face() + p('M-34-4C-34-44 34-44 34-4C14-24-14-24-34-4Z', D)) + g(136, 112, 0.85, 6, face() + p('M-34-4C-34-44 34-44 34-4C14-24-14-24-34-4Z', D))],
  triplets: [B, [[56, 122, R], [144, 122, N], [100, 86, G]].map(([x, y, f]) => g(x, y, 0.8, 0, face() + p('M-34-10C-30-44 30-44 34-10Z', f) + c(0, -38, 8, f))).join('')],
  ladder: ['#f0cd86', line('M66 172L82 32M134 172L118 32', D, 10) + many(6, i => line(`M${69 + i * 2.4} ${152 - i * 21}H${131 - i * 2.4}`, D, 8))],
  painter: ['#a9d3ea', r(44, 40, 100, 38, R, 8) + line('M144 58H164V96H100V112', K, 6) + r(91, 110, 18, 58, D, 6) + p('M44 76H72V108C72 118 58 118 58 108V92C58 86 44 88 44 78Z', R)],
  paparazzo: ['#f7d774', r(34, 70, 132, 88, K, 12) + r(76, 54, 48, 22, K, 5) + c(100, 114, 34, E) + c(100, 114, 24, '#31517a') + c(92, 105, 7, W) + star(156, 54, 24, W)],
  level: ['#bfe0cf', r(24, 86, 152, 40, G, 8) + r(70, 94, 60, 24, '#dff5c0', 12) + c(100, 106, 9, N) + line('M84 94V118M116 94V118', K, 3)],
  oddball: [P, c(100, 104, 62, K) + c(100, 92, 32, W) + t(100, 108, 44, '7')],
  minimalist: ['#e9e4d8', c(100, 104, 58, 'none', `stroke="${K}" stroke-width="7"`) + c(100, 104, 9, R)],
  hoarder: ['#d6b58c', mini(74, 96, -16, 1) + mini(102, 86, 2, 3) + mini(130, 96, 18, 2) + p('M38 112H162L152 172H48Z', '#a06b3b') + r(32, 104, 136, 16, '#7d4f28', 3)],
  breath: ['#3d4a66', r(82, 82, 36, 84, W, 4) + p('M82 96C90 112 94 90 104 108C110 116 116 96 118 100V82H82Z', '#ddd0b2') + line('M100 82V70', K, 4) + flame(100, 50, 0.42) + el(100, 168, 46, 9, G)],
  piggy: ['#bfe3f2', el(98, 112, 58, 42, P) + r(62, 142, 16, 24, P, 5) + r(118, 142, 16, 24, P, 5) + p('M132 72L156 64L152 92Z', P) + el(156, 112, 14, 17, '#e0748d') + c(152, 112, 3, K) + c(160, 112, 3, K) + c(130, 100, 5, K) + r(82, 70, 32, 6, K, 3) + coin(98, 48, 18) + line('M40 106C28 100 30 88 38 90', P, 6)],
  tips: ['#93d0b4', p('M62 60H138V152C138 166 62 166 62 152Z', '#e6f4f7', 'opacity=".9"') + coin(84, 142, 17) + coin(116, 144, 17) + coin(100, 116, 17) + r(56, 50, 88, 14, D, 4) + r(74, 82, 52, 18, W, 2) + t(100, 97, 15, 'TIPS')],
  recycler: ['#dff0c4', many(3, i => g(100, 108, 1, i * 120, line('M-30-46A56 56 0 0 1 34-44', N, 16) + p('M22-72L58-34L14-24Z', N)))],
  crowd: ['#5a4a8c', [[50, 100, R], [100, 88, G], [150, 100, N], [74, 136, B], [126, 136, P]].map(([x, y, f]) => c(x, y, 22, S) + p(`M${x - 34} ${y + 62}C${x - 34} ${y + 22} ${x + 34} ${y + 22} ${x + 34} ${y + 62}Z`, f)).join('') + star(60, 48, 15) + star(140, 48, 15)],
  echo: ['#24527a', many(4, i => c(100, 104, 74 - i * 18, 'none', `stroke="${W}" stroke-width="6" opacity="${0.3 + i * 0.2}"`)) + c(100, 104, 10, G)],
  smallfry: ['#8fd0e6', [[72, 78, 1], [128, 102, 0.8], [78, 142, 0.62]].map(([x, y, s]) => g(x, y, s, 0, el(0, 0, 38, 20, '#ff9d3c') + p('M-30 0L-58-18V18Z', '#ff9d3c') + c(20, -5, 4, K) + line('M-2-16V16', W, 5))).join('')],
  encore: ['#7a1f2e', p('M20 24H92C88 90 58 130 20 146ZM180 24H108C112 90 142 130 180 146Z', R) + line('M44 24C42 76 34 110 26 126M156 24C158 76 166 110 174 126', '#a93428', 5) + r(20, 160, 160, 14, D, 3) + star(100, 122, 34)],
  pockets: ['#e8d3a8', p('M48 62H152V132C152 164 126 172 100 172C74 172 48 164 48 132Z', '#4b6fa5') + line('M56 74H144M58 80V130C58 156 82 164 100 164C118 164 142 156 142 130V80', G, 3) + mini(78, 58, -14, 1, 0.75) + mini(122, 58, 14, 0, 0.75) + p('M48 84H152V96H48Z', '#4b6fa5')],
  workhorse: ['#f1c27a', p('M60 172C56 120 64 84 92 62L90 36L112 54C140 62 156 92 164 118C166 132 150 140 140 130L116 118C118 140 128 150 130 172Z', D) + p('M92 58C66 72 50 110 52 160L62 160C62 120 72 88 98 68Z', K) + c(118, 82, 5, K) + c(154, 122, 3, K) + line('M112 60L124 122M124 104L150 98', R, 5)],
  snowball: ['#5f93c4', p('M0 200L200 110V200Z', W) + c(104, 96, 50, '#eef6fb', `stroke="#b9d3e6" stroke-width="5"`) + line('M84 82C92 70 108 68 118 74M86 112C98 124 116 122 126 108', '#b9d3e6', 5) + line('M22 70H48M16 92H42M28 114H46', W, 5)],
  mason: ['#e5b28c', [[36, 128], [84, 128], [132, 128], [60, 100], [108, 100], [84, 72]].map(([x, y]) => r(x, y, 44, 24, '#b5533c', 3)).join('') + g(142, 62, 1, 35, p('M-24-20L24-20L0 30Z', E) + line('M0-20V-36', K, 5) + r(-7, -62, 14, 28, D, 5))],
  shark: ['#2d6f94', p('M52 176C48 96 84 40 100 30C116 40 152 96 148 176Z', '#8ba3b5') + p('M66 176C66 132 84 112 100 112C116 112 134 132 134 176Z', W) + c(80, 88, 6, K) + c(120, 88, 6, K) + p('M72 124H128L121 138L114 124L107 138L100 124L93 138L86 124L79 138Z', W, `stroke="${K}" stroke-width="3" stroke-linejoin="round"`) + coin(100, 164, 14)],
  blacktie: [W, p('M30 176C34 130 64 116 100 116C136 116 166 130 170 176Z', K) + p('M76 116L100 176L124 116Z', '#fff') + p('M100 122L66 104V142ZM100 122L134 104V142Z', K) + c(100, 123, 8, '#3b465c') + c(100, 72, 34, S) + p('M66 66C66 30 134 30 134 66C114 54 86 54 66 66Z', K) + c(88, 76, 4, K) + c(112, 76, 4, K)],
  redcarpet: ['#2a2140', p('M84 60H116L164 180H36Z', R) + line('M88 60L48 178M112 60L152 178', G, 4) + [[36, 110], [164, 110]].map(([x, y]) => line(`M${x} ${y}V168`, G, 7) + c(x, y - 6, 9, G)).join('') + star(100, 38, 18) + star(50, 46, 9, W) + star(150, 46, 9, W)],
  shortcut: ['#b9d98e', line('M20 150H70V60H176', '#fff', 20) + line('M34 150C70 150 120 70 160 62', R, 8).replace('/>', ' stroke-dasharray="16 14"/>') + c(32, 150, 12, K) + p('M160 60C146 40 148 22 160 22C172 22 174 40 160 60Z', B)],
  everyone: ['#e9d7f5', r(24, 48, 152, 116, W, 5, `stroke="${G}" stroke-width="9"`) + many(5, i => suit([0, 1, 2, 3, 1][i], 50 + i * 25, i % 2 ? 90 : 120, 36))],
  student: ['#5fa58c', p('M100 48L180 84L100 120L20 84Z', K) + p('M58 104V136C76 156 124 156 142 136V104L100 124Z', '#38445c') + line('M166 90V132', G, 5) + c(166, 138, 8, G) + star(100, 84, 14)],
  coupon: ['#f5a26b', g(106, 92, 1, -10, r(-62, -34, 124, 68, W, 6, `stroke="${K}" stroke-width="4" stroke-dasharray="9 7"`) + t(0, 14, 40, '−$2', R)) + c(56, 160, 14, 'none', `stroke="${K}" stroke-width="7"`) + c(88, 166, 14, 'none', `stroke="${K}" stroke-width="7"`) + line('M64 148L96 108M82 153L66 106', E, 7)],
  spring: ['#cfeaf5', line('M140 32L92 118', D, 9) + p('M66 104L112 128C112 152 92 176 66 176L34 158C52 146 58 130 66 104Z', G) + line('M72 128L54 158M88 136L76 168', '#b97f12', 4) + c(146, 120, 14, W, `stroke="${B}" stroke-width="3"`) + c(166, 92, 9, W, `stroke="${B}" stroke-width="3"`) + c(134, 154, 8, W, `stroke="${B}" stroke-width="3"`)],
  bond: ['#e8c4d8', line('M70 104m-32 0a32 32 0 1 0 64 0a32 32 0 1 0-64 0', G, 13) + line('M124 104m-32 0a32 32 0 1 0 64 0a32 32 0 1 0-64 0', E, 13) + line('M97 86A32 32 0 0 1 101 112', G, 13) + suit(1, 98, 48, 30)],
  throttle: ['#2f3a52', p('M22 140A78 78 0 0 1 178 140', 'none', `stroke="${E}" stroke-width="14"`) + p('M138 72A78 78 0 0 1 178 140', 'none', `stroke="${R}" stroke-width="14"`) + line('M100 140L150 92', W, 8) + c(100, 140, 13, G) + t(100, 180, 30, '×3', W)],
  monochrome: ['#d9d9d9', many(5, i => g(100, 172, 1, -40 + i * 20, r(-24, -136, 48, 70, ['#222', '#444', '#222', '#444', '#222'][i], 6, 'stroke="#fff" stroke-width="3"') + suit(0, 0, -101, 30, '#fff')))],
  mirror: ['#6a4c93', el(100, 88, 50, 62, '#cfe8f5', `stroke="${G}" stroke-width="10"`) + r(91, 150, 18, 34, G, 6) + line('M74 82L104 52M80 108L128 60', W, 7)],
  guard: ['#7d2346', p('M56 92C40 150 48 176 48 176H152C152 176 160 150 144 92Z', D) + c(100, 102, 36, S) + crown(100, 50, 0.85) + c(87, 98, 4, K) + c(113, 98, 4, K) + line('M90 118C96 123 104 123 110 118', R, 4) + line('M168 176V60', E, 7) + p('M168 24L180 62H156Z', E)],
  kaleidoscope: ['#1f2440', many(12, i => g(100, 104, 1, i * 30, p('M0 0L-19-70L0-84L19-70Z', [R, G, N, B, V, P][i % 6]))) + many(6, i => g(100, 104, 1, i * 60 + 15, p('M0 0L-9-34L0-44L9-34Z', W, 'opacity=".75"'))) + c(100, 104, 9, K)],
  intern: ['#3b5f8a', power('x', '.1') + r(40, 158, 120, 8, G, 4)],
  pilot: ['#9fd0f0', c(100, 104, 42, S) + p('M56 100C52 44 148 44 144 100L136 92H64Z', D) + r(56, 86, 88, 12, K, 5) + c(80, 96, 18, '#bfe6ff', `stroke="${K}" stroke-width="6"`) + c(120, 96, 18, '#bfe6ff', `stroke="${K}" stroke-width="6"`) + line('M86 128C96 136 106 136 114 128') + p('M70 148L100 158L170 178L110 172L60 166Z', R)],
  slowburn: ['#2e2433', r(28, 146, 144, 16, D, 7) + g(100, 156, 1, 12, r(-66, -7, 132, 14, '#6d4229', 7)) + flame(100, 98, 1)],
  finale: ['#1e2747', many(10, i => g(100, 92, 1, i * 36, line('M0-22V-62', [G, R, B, P, N][i % 5], 6) + c(0, -74, 5, [G, R, B, P, N][i % 5]))) + star(100, 92, 16, W) + line('M100 122V176', G, 4)],
  purist: ['#f4ead2', many(5, i => mini(44 + i * 28, 108 - Math.abs(2 - i) * -6, (i - 2) * 7, i % 4, 0.82))],
  theorem: ['#1d5943', power('e', 'iπ') + line('M30 164H170', W, 4) + star(40, 44, 10) + star(168, 130, 8)],
  ouroboros: ['#2c1d3f', line('M118 46A62 62 0 1 1 82 46', N, 22) + line('M118 46A62 62 0 1 1 82 46', '#8fd6a9', 5).replace('/>', ' stroke-dasharray="4 16"/>') + p('M74 28L112 34C122 44 118 62 104 66L80 62Z', N) + c(98, 44, 5, G) + `<g stroke="${G}" stroke-width="60">${t(100, 117, 46, '↻', G)}</g>`],
  infinity: ['#101a3a', line('M100 104C76 66 30 66 30 104C30 142 76 142 100 104C124 66 170 66 170 104C170 142 124 142 100 104Z', G, 15) + star(50, 40, 7, W) + star(150, 166, 7, W) + star(140, 36, 5, W) + star(60, 168, 5, W)],
  professor: ['#6b3d1f', r(34, 40, 132, 96, '#234f3d', 4, `stroke="${G}" stroke-width="6"`) + t(100, 104, 44, 'c·m^x', W, { italic: true }) + c(100, 150, 25, S) + p('M72 146C66 118 88 122 100 126C112 122 134 118 128 146C118 134 82 134 72 146Z', W) + c(90, 152, 8, 'none', `stroke="${K}" stroke-width="3"`) + c(110, 152, 8, 'none', `stroke="${K}" stroke-width="3"`)],
  polymath: ['#3c1f52', c(100, 104, 20, G) + [0, 60, 120].map(a => el(100, 104, 74, 27, 'none', `stroke="${W}" stroke-width="5" transform="rotate(${a} 100 104)"`)).join('') + c(174, 104, 9, R) + c(63, 40, 9, B) + c(63, 168, 9, N)],
};
const FRAME = { common: '#7f93a8', uncommon: '#3f9d6d', rare: '#d0483a', legendary: '#f2b632' };
const jokerCard = (rarity, [bg, art]) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">${r(4, 4, 192, 192, bg, 18, `stroke="${FRAME[rarity]}" stroke-width="8"`)}${g(18, 16, 0.82, 0, art)}</svg>`;

/* ---------- Bosses: round badges ---------- */
const eyes = (f = W) => p('M52 92L88 104L84 116C70 118 56 110 52 92ZM148 92L112 104L116 116C130 118 144 110 148 92Z', f);
const BOSSES = {
  thorn: ['#5c1626', many(8, i => g(100, 100, 1, i * 45, p('M-9-50L0-86L9-50Z', '#d9c39a'))) + suit(1, 100, 104, 96)],
  rust: ['#4d2a12', many(8, i => g(100, 100, 1, i * 45, r(-11, -78, 22, 30, '#a4582a', 3))) + c(100, 100, 56, '#a4582a') + suit(3, 100, 100, 74, '#ffb169')],
  frost: ['#1c4a66', many(6, i => g(100, 100, 1, i * 60, line('M0 0V-76M0-54L-16-68M0-54L16-68', '#cfeefb', 7))) + suit(2, 100, 100, 56, '#0f3448')],
  eclipse: ['#141428', c(100, 100, 66, G) + c(108, 96, 58, '#22223c') + suit(0, 106, 98, 60, '#8f93c9')],
  toll: ['#3d3a24', r(40, 60, 18, 104, E, 3) + g(50, 82, 1, -14, r(0, -9, 118, 18, W, 3) + many(4, i => r(12 + i * 28, -9, 14, 18, R))) + coin(118, 134, 28)],
  thief: ['#26323a', c(100, 100, 52, S) + r(44, 78, 112, 32, K, 10) + c(80, 94, 9, W) + c(120, 94, 9, W) + c(82, 94, 4, K) + c(118, 94, 4, K) + p('M46 72C52 30 148 30 154 72Z', '#4d5d68') + line('M84 128C94 120 108 120 118 130')],
  wall: ['#4a2a24', many(4, y => many(3, x => r(32 + x * 48 - (y % 2) * 16, 50 + y * 27, 42, 22, '#c06a4e', 3)))],
  mask: ['#43215e', p('M42 60C70 74 130 74 158 60C164 120 134 160 100 166C66 160 36 120 42 60Z', W) + p('M58 94C70 84 84 88 90 100C78 108 64 106 58 94ZM142 94C130 84 116 88 110 100C122 108 136 106 142 94Z', K) + line('M78 132C92 144 108 144 122 132', R)],
  giant: ['#2f4a2a', p('M60 40H112V104L156 122C166 130 164 150 152 150H60Z', '#a5743f') + r(56, 146, 110, 16, K, 5) + line('M112 66H92M112 84H92', W, 5)],
  vise: ['#3a4048', r(34, 56, 22, 92, E, 4) + r(144, 56, 22, 92, E, 4) + line('M22 102H34M166 102H178', E, 12) + mini(100, 102, 0, 1, 0.95)],
  desert: ['#8a5a1f', c(140, 62, 20, G) + p('M22 150C60 112 100 140 178 128V170H22Z', '#e6bd6c') + line('M92 150V66M92 118H66V90M92 106H118V78', '#3f7a4c', 16)],
  clock: ['#22384f', c(100, 100, 62, W, `stroke="${G}" stroke-width="9"`) + line('M100 100V58M100 100L128 116', K, 8) + c(100, 100, 7, R)],
  judge: ['#4a1d1d', g(92, 82, 1, -35, r(-42, -22, 84, 44, D, 6) + r(-48, -26, 14, 52, G, 4) + r(34, -26, 14, 52, G, 4) + r(-7, 22, 14, 74, D, 5)) + r(56, 154, 88, 14, G, 5)],
  parrot: ['#1c5a50', p('M54 160C46 80 80 44 108 44C140 46 150 76 144 96C142 140 110 162 54 160Z', R) + p('M126 72C162 74 166 104 146 116C146 100 138 94 124 94Z', G) + c(112, 76, 13, W) + c(114, 76, 6, K) + p('M58 156C66 118 90 108 108 112C108 140 86 156 58 156Z', B)],
  axe: ['#30343c', line('M70 170L122 46', D, 13) + p('M104 40C140 24 172 52 168 98C150 82 126 82 96 88Z', E) + line('M168 98C172 52 140 24 104 40', W, 4)],
  hush: ['#2b2b52', c(100, 100, 58, S) + eyes(K) + r(91, 104, 18, 68, '#e2b088', 9, `stroke="${K}" stroke-width="3"`) + line('M78 126H122', R, 6)],
  leveller: ['#103a3c', t(84, 136, 88, 'x', W, { italic: true }) + t(134, 82, 46, 'n', G) + line('M112 92L158 44', R, 10)],
};
const bossBadge = ([bg, art]) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">${c(100, 100, 94, bg, 'stroke="#e9dfc6" stroke-width="6"')}${art}</svg>`;

let written = 0, kept = 0;
function save(file, svg) {
  const full = path.join(__dirname, '../assets', file);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  if (!force && fs.existsSync(full)) { kept++; return; }
  fs.writeFileSync(full, svg + '\n'); written++;
}
for (let s = 0; s < 4; s++) for (let rank = 2; rank <= 14; rank++) save(`cards/${'shcd'[s]}${rank}.svg`, playingCard(rank, s));
for (const n of Object.keys(BX.RULES.goldPrice)) save(`cards/gold${n}.svg`, goldCard(n));
for (const j of BX.JOKERS) save(`jokers/${j.id}.svg`, jokerCard(j.rarity, JOKERS[j.id] || ['#44506a', g(100, 116, 1, 0, cap(R, B) + face())]));
for (const b of BX.BOSSES) save(`bosses/${b.id}.svg`, bossBadge(BOSSES[b.id] || ['#333', eyes()]));
const missing = [...BX.JOKERS.filter(j => !JOKERS[j.id]), ...BX.BOSSES.filter(b => !BOSSES[b.id])].map(x => x.id);
console.log(`${written} pictures written, ${kept} kept.${missing.length ? ' Placeholder art used for: ' + missing.join(', ') : ''}`);
