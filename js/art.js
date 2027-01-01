// Original cover art, drawn from each show's own profile: subject picks the motif, tone picks the palette,
// pace sets how busy it is. Nothing here copies a real poster.
const PAL = { // [ground, shape, accent, lettering] for brighter and darker shows
  crime: [['#e8472b', '#ff8a5c', '#2a0d16', '#fff3ea'], ['#3a0f18', '#8f1f2b', '#f2603f', '#ffe3d8']],
  detective: [['#1f8a86', '#56c2b2', '#06292e', '#eafff8'], ['#0d2f3a', '#1d6672', '#f0c75e', '#dff6f2']],
  comedy: [['#ffc93c', '#ff8f3f', '#3a1a4a', '#2b1236'], ['#d6662e', '#ffb648', '#2b1236', '#fff4dc']],
  space: [['#4b5bdc', '#8fb4ff', '#ffd9a0', '#f5f6ff'], ['#1b1f55', '#4650b8', '#ff9d7a', '#e6e9ff']],
  strange: [['#8a55d6', '#c9a0ff', '#ffe08a', '#fbf4ff'], ['#2c1650', '#6a3bab', '#8fe0c0', '#f0e4ff']],
  period: [['#b98a3a', '#e8c987', '#42210f', '#2b1408'], ['#4a2f1a', '#96692f', '#e6c27a', '#fbeccb']],
  war: [['#7d8a4a', '#b9c07a', '#2a2f14', '#fbffe6'], ['#2f3620', '#626c38', '#e0a04a', '#f0f2d8']],
  love: [['#ff8fb1', '#ffc4cf', '#7a1740', '#5a0f2e'], ['#8a2350', '#d9527f', '#ffd0a8', '#ffeaf0']],
  power: [['#3d6fb5', '#8db7e8', '#f4e3c0', '#f4f9ff'], ['#16294a', '#35588f', '#d9b56a', '#e6eefb']],
  tech: [['#2fa39a', '#8de0cf', '#ffd66b', '#03211f'], ['#0c2e33', '#1f6d70', '#ff8d6b', '#dcfaf4']],
  home: [['#5fa8d8', '#bfe0f0', '#f7714f', '#0c2a40'], ['#274a66', '#4f86a8', '#f2a65a', '#eaf5fb']],
};
const kind = o => {
  const k = new Set([...o.k, ...o.g]), d = o.d;
  if (k.has('Space')) return 'space';
  if (k.has('War')) return 'war';
  if (k.has('Supernatural') || k.has('Superhero') || (+d[4] >= 7 && !k.has('Sci-fi'))) return 'strange';
  if (k.has('Sci-fi') || k.has('Time travel') || k.has('Geek culture')) return 'tech';
  if (+d[7] >= 8 && k.has('Romance')) return 'love';
  if (k.has('Detective')) return 'detective';
  if (k.has('Organised crime') || k.has('Prison') || k.has('Heist & cons')) return 'crime';
  if (+d[1] >= 7) return 'comedy';
  if (k.has('Politics') || k.has('Spies') || k.has('Courtroom')) return 'power';
  if (k.has('Period')) return 'period';
  if (k.has('Crime')) return 'crime';
  return 'home';
};
const rng = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; };
// Nudge the hue a little per show so neighbours differ while staying in the family.
function shift(hex, deg) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), k = (1 - c) / 3, q = Math.sqrt(1 / 3) * s;
  return '#' + [r * (c + k) + g * (k - q) + b * (k + q), r * (k + q) + g * (c + k) + b * (k - q), r * (k - q) + g * (k + q) + b * (c + k)].map(v => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('');
}
const memo = new Map();
export function palette(o) {
  if (!memo.has(o.id)) { const p = PAL[kind(o)][+o.d[0] >= 6 ? 1 : 0], h = rng(o.id + 'h')() * 44 - 22; memo.set(o.id, [shift(p[0], h), shift(p[1], h * 1.3), shift(p[2], h * .5), p[3]]); }
  return memo.get(o.id);
}
export function art(o) {
  const t = kind(o), [, b, c] = palette(o), r = rng(o.id), n = 4 + Math.round(+o.d[2] * .7), R = (a, z) => a + r() * (z - a), f = x => x.toFixed(1); let s = ''; const V = Math.floor(rng(o.id + 'v')() * 3);
  const q = (d, fill, op = 1) => `<path d="${d}" fill="${fill}"${op < 1 ? ` opacity="${op}"` : ''}/>`, ci = (x, y, rad, fill, op = 1, st = '') => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(rad)}" fill="${fill}" opacity="${op}" ${st}/>`;
  if (t === 'crime' && V === 1) { // a street at night
    const w = 200 / 7; s += ci(R(40, 160), R(40, 70), R(18, 30), c); for (let i = 0; i < 7; i++) { const h = R(80, 180); s += `<rect x="${f(i * w)}" y="${f(240 - h)}" width="${f(w + 1)}" height="${f(h + 60)}" fill="${b}" opacity="${f(R(.55, 1))}"/>`; for (let y = 252 - h; y < 210; y += 17) if (r() < .45) s += `<rect x="${f(i * w + 7)}" y="${f(y)}" width="6" height="8" fill="${c}"/><rect x="${f(i * w + 17)}" y="${f(y)}" width="5" height="8" fill="${r() < .5 ? c : palette(o)[0]}"/>`; } }
  else if (t === 'crime' && V === 2) { const x = R(75, 125); for (let i = 0; i < n; i++) s += `<rect x="${f(x - 60 - i * 7)}" y="${f(24 + i * 20)}" width="${f(120 + i * 14)}" height="11" fill="${b}" opacity=".9"/>`; s += q(`M${f(x - 34)} 190L${f(x)} 52L${f(x + 34)} 190z`, c); }
  else if (t === 'detective' && V === 1) { // a beam through fog
    const y = R(40, 80); s += q(`M-10 ${f(y)}L230 ${f(y - 30)}V${f(y + 170)}z`, b, .8) + q(`M-10 ${f(y)}L230 ${f(y + 30)}V${f(y + 105)}z`, c, .9); for (let i = 0; i < n; i++) s += q(`M0 ${f(150 + i * 13)}Q50 ${f(140 + i * 13 + R(-9, 9))} 100 ${f(150 + i * 13)}T200 ${f(150 + i * 13)}v5H0z`, b, .6); }
  else if (t === 'detective' && V === 2) { const pts = Array.from({ length: n + 2 }, (_, i) => [R(18, 182), 22 + i * 165 / (n + 1)]); pts.forEach((p, i) => pts.slice(i + 1, i + 3).forEach(z => s += `<path d="M${f(p[0])} ${f(p[1])}L${f(z[0])} ${f(z[1])}" stroke="${c}" stroke-width="2.5"/>`)); pts.forEach(p => { s += `<rect x="${f(p[0] - 15)}" y="${f(p[1] - 11)}" width="30" height="23" fill="${b}" transform="rotate(${f(R(-14, 14))} ${f(p[0])} ${f(p[1])})"/>` + ci(p[0], p[1] - 7, 3, c); }); }
  else if (t === 'comedy' && V === 1) { const m = 12; for (let i = 0; i < m; i++) { const a = i / m * 6.283; s += q(`M100 96L${f(100 + 240 * Math.cos(a))} ${f(96 + 240 * Math.sin(a))}L${f(100 + 240 * Math.cos(a + .26))} ${f(96 + 240 * Math.sin(a + .26))}z`, b); } s += ci(100, 96, 46, c) + ci(85, 86, 6, palette(o)[0]) + ci(115, 86, 6, palette(o)[0]) + `<path d="M76 104q24 30 48 0" fill="none" stroke="${palette(o)[0]}" stroke-width="7" stroke-linecap="round"/>`; }
  else if (t === 'comedy' && V === 2) { for (let y = 0; y < 6; y++) { let d = `M-10 ${20 + y * 34}`; for (let x = 0; x < 6; x++) d += `q20 ${(x + y) % 2 ? 26 : -26} 40 0`; s += `<path d="${d}" fill="none" stroke="${y % 3 === 1 ? c : b}" stroke-width="${f(R(10, 18))}"/>`; } }
  else if (t === 'strange' && V === 1) { const x = R(60, 140); s += ci(x, 90, 56, c) + ci(x + 24, 78, 50, palette(o)[0]); for (let i = 0; i < 9; i++) { const X = i * 25 - 4, h = R(50, 130); s += q(`M${f(X)} 300L${f(X + 10)} ${f(250 - h)}L${f(X + 20)} 300z`, b, .9); } }
  else if (t === 'strange' && V === 2) { for (let i = 9; i > 0; i--) s += `<rect x="${f(100 - i * 14)}" y="${f(105 - i * 17)}" width="${i * 28}" height="${i * 34}" fill="${i % 2 ? b : palette(o)[0]}" opacity="${i % 2 ? .8 : 1}" transform="rotate(${f(i * R(1, 4))} 100 105)"/>`; s += `<rect x="90" y="88" width="20" height="34" fill="${c}"/>`; }
  else if (t === 'period' && V === 1) { const w = 200 / 4; for (let y = 0; y < 5; y++) for (let x = 0; x < 4; x++) s += q(`M${x * w + 25} ${y * 46 + 4}l21 21l-21 21l-21 -21z`, (x + y) % 3 ? b : c, .9); }
  else if (t === 'period' && V === 2) { s += q('M30 210V110a70 70 0 0 1 140 0V210z', b) + q('M50 210V112a50 50 0 0 1 100 0V210z', c) + q('M70 210V114a30 30 0 0 1 60 0V210z', palette(o)[0]); for (let i = 0; i < 9; i++) { const a = Math.PI + i * Math.PI / 8; s += `<path d="M${f(100 + 74 * Math.cos(a))} ${f(110 + 74 * Math.sin(a))}L${f(100 + 110 * Math.cos(a))} ${f(110 + 110 * Math.sin(a))}" stroke="${c}" stroke-width="4"/>`; } }
  else if (t === 'power' && V === 1) { for (let i = 0; i < 9; i++) s += `<rect x="0" y="${i * 24}" width="200" height="12" fill="${b}" opacity=".85"/>`; const P = Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, z = i % 2 ? 24 : 60; return `${f(100 + z * Math.cos(a))} ${f(98 + z * Math.sin(a))}`; }); s += q('M' + P.join('L') + 'z', c); }
  else if (t === 'tech') { const w = V === 1 ? 20 : 25; if (V) { for (let y = 0; y < 210; y += w) for (let x = 0; x < 200; x += w) if (r() < .55) s += `<rect x="${x + 2}" y="${y + 2}" width="${w - 4}" height="${w - 4}" fill="${r() < .13 ? c : b}" opacity="${f(R(.4, 1))}"/>`; } else { for (let i = 0; i < 12; i++) { const y = 110 + i * i * 1.5; s += `<path d="M0 ${f(y)}H200" stroke="${b}" stroke-width="3"/><path d="M100 110L${f(-250 + i * 64)} 300" stroke="${b}" stroke-width="3"/>`; } s += `<path d="M44 110a56 56 0 0 1 112 0z" fill="${c}"/>`; } }
  else if (t === 'home' && V === 1) { for (let i = 0; i < 5; i++) { const x = R(-10, 150), y = R(30, 150), w = R(40, 70); s += `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(w)}" fill="${b}" opacity=".9"/>` + q(`M${f(x - 8)} ${f(y)}l${f(w / 2 + 8)} -${f(w * .55)}l${f(w / 2 + 8)} ${f(w * .55)}z`, i % 2 ? c : b); } }
  else if (t === 'crime') { const h = 300 / (n + 3), sk = R(-70, 70); for (let i = 0; i < n + 3; i++) { const y = i * h; s += q(`M0 ${f(y)}L200 ${f(y + sk)}v${f(h * .45)}L0 ${f(y + h * .45)}z`, b, .85); } s += ci(R(50, 150), R(60, 140), R(26, 46), c); }
  else if (t === 'detective') { const x = R(40, 160), y = R(50, 130); for (let i = n + 2; i > 0; i--) s += ci(x, y, i * 19, 'none', .9, `stroke="${b}" stroke-width="${f(R(3, 9))}"`); s += ci(x, y, 11, c) + q(`M${f(x + 8)} ${f(y + 8)}l90 110 14 -12 -92 -108z`, c); }
  else if (t === 'comedy') { for (let i = 0; i < n + 1; i++) s += ci(R(0, 200), R(0, 190), R(14, 52), i % 3 ? b : c, i % 3 ? .9 : 1); s += q(`M${f(R(20, 60))} ${f(R(110, 150))}q50 60 100 0`, 'none') + `<path d="M50 ${f(R(120, 160))}q50 ${f(R(30, 60))} 100 0" fill="none" stroke="${c}" stroke-width="12" stroke-linecap="round"/>`; }
  else if (t === 'space') { const x = R(50, 150), y = R(60, 120), z = R(34, 62); for (let i = 0; i < 22; i++) s += ci(R(0, 200), R(0, 300), R(.6, 2), '#fff', .7); s += ci(x, y, z, b) + `<clipPath id="c${o.id}"><circle cx="${f(x)}" cy="${f(y)}" r="${f(z)}"/></clipPath><g clip-path="url(#c${o.id})">${ci(x + z * .5, y + z * .35, z, '#000', .28)}</g><ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(z * 1.75)}" ry="${f(z * .34)}" fill="none" stroke="${c}" stroke-width="5" transform="rotate(${f(R(-30, 30))} ${f(x)} ${f(y)})"/>`; }
  else if (t === 'strange') { const x = R(70, 130), y = R(80, 120), m = 10 + n; for (let i = 0; i < m; i++) { const a = i / m * 6.283, e = .11; s += q(`M${f(x)} ${f(y)}L${f(x + 260 * Math.cos(a - e))} ${f(y + 260 * Math.sin(a - e))}L${f(x + 260 * Math.cos(a + e))} ${f(y + 260 * Math.sin(a + e))}z`, b, .55); } s += q(`M${f(x - 62)} ${f(y)}q62 -58 124 0q-62 58 -124 0z`, c) + ci(x, y, 21, palette(o)[0]) + ci(x, y, 8, c); }
  else if (t === 'love') { for (let i = n; i > 0; i--) s += ci(70, 125, i * 15, 'none', .95, `stroke="${b}" stroke-width="6"`) + ci(135, 105, i * 15, 'none', .95, `stroke="${c}" stroke-width="4"`); }
  else if (t === 'war' || t === 'period') { s += ci(R(50, 150), R(60, 100), R(26, 44), c); for (let i = 0; i < 4; i++) { const y = 105 + i * 44; s += q(`M0 ${f(y + R(-14, 14))}C60 ${f(y - R(10, 44))} 130 ${f(y + R(0, 34))} 200 ${f(y - R(0, 30))}V300H0z`, i % 2 ? palette(o)[0] : b, i % 2 ? 1 : .55 + i * .15); } if (t === 'war') for (let i = 0; i < n; i++) s += q(`M${f(12 + i * 178 / n)} ${f(R(128, 150))}h5v60h-5z`, c, .8); }
  else if (t === 'power') { const w = 200 / (n + 1); for (let i = 0; i <= n; i++) { const h = R(70, 210); s += q(`M${f(i * w)} ${f(230 - h)}h${f(w * .58)}V300h-${f(w * .58)}z`, i % 4 === 1 ? c : b, .95); } }
  else { const w = 200 / 5; for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) if (r() < .78) { const l = r() < .2; s += `<rect x="${f(x * w + 5)}" y="${f(y * 42 + 8)}" width="${f(w - 10)}" height="32" fill="${l ? c : b}" opacity="${l ? 1 : .8}"/>`; } }
  return `<svg viewBox="0 0 200 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">${s}</svg>`;
}
