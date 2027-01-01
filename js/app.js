import { Engine, DIALS, MOODS, AVOID, PLATFORMS, rescore } from './engine.js';
import { Store } from './store.js';
import { art, palette } from './art.js';

const $ = i => document.getElementById(i), esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const VIEWS = { 'for-you': 'For you', browse: 'Browse', 'my-shows': 'My shows', taste: 'My taste', quiz: 'Quiz' };
const END = { P: 'Proper ending', W: 'Cut short, but wraps up', D: 'Debated ending', X: 'Left hanging', E: 'No story to finish', A: 'New story each season', R: 'Still going' };
const MARK = { list: 'Shortlist', watching: 'Watching', loved: 'Loved', liked: 'Liked', ok: 'It was OK', nope: 'Disliked', seen: 'Seen', skip: 'Not interested' };
const RATE = ['loved', 'liked', 'ok', 'nope'], DONE = [...RATE, 'seen'];
const PRE = { 'Simple average': [1, 1, 1, 1, 1, 0], 'Add TVmaze': [1, 1, 1, 1, 1, 1], 'Trust critics': [1, 4, 1, 4, 1, 0], 'Trust audiences': [4, 1, 4, 1, 4, 2] };
const F0 = () => ({ q: '', g: {}, k: {}, e: {}, n: {}, len: 0, era: 0, fav: false, all: false, sort: 'match', list: false });
const st = new Store(); let S = [], by = {}, E, GL, KL, NL, AL, known, f = { ...F0(), ...st.ui.f }, pan = null, tab = 'list', open = null, tt;
const Q0 = () => ({ step: 0, mood: [], len: 0, avoid: [], asked: [], ask: null, pair: null, pass: {} });
let Q = Q0(), K = null;

const view = () => VIEWS[location.hash.slice(1)] ? location.hash.slice(1) : 'for-you';
const ev = () => E.evidence > 2, ix = o => E.ix.get(o.id), sty = o => { const p = palette(o); return `--a:${p[0]};--t:${p[3]}`; };
const day = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const nice = s => new Date(s + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const yrs = o => o.mini || o.y1 === o.y ? o.y : o.y1 ? o.y + '–' + o.y1 : o.y + '–now';
const meta = o => [yrs(o), o.net, o.mini ? 'limited series' : o.se + (o.se === 1 ? ' season' : ' seasons'), 'about\u00a0' + o.hr + '\u00a0h', o.lang !== 'English' && o.lang].filter(Boolean).join(', ');
const end = o => `<span class="end ${o.e}">${END[o.e]}</span>`, back = o => o.nx && o.nx >= day() ? ` New episodes from ${nice(o.nx)}.` : '';
const stream = o => `https://www.justwatch.com/my/search?q=${encodeURIComponent(o.t.replace(/ \((UK|US)\)/, ''))}`;
const fresh = () => S.filter(o => !st.m(o.id));

function learn() { const m = {}; for (const id in st.marks) m[id] = st.marks[id].m; E.learn(m, st.taste.pairs, st.pref.fav); }
function cover(o, { tag = true, el = 'button' } = {}) {
  const l = Math.max(...o.t.split(' ').map(w => w.length)), c = o.t.length > 32 || l > 11 ? 'xl' : o.t.length > 18 || l > 9 ? 'l' : '';
  return `<${el} class="cv" style="${sty(o)}" ${el === 'button' ? `data-open="${o.id}" aria-label="${esc(o.t)}, details"` : ''}>${art(o)}${tag ? `<i>#${o.rk}</i>${ev() && !st.m(o.id) ? `<i class="m">${E.match(ix(o))}% match</i>` : ''}` : ''}<b class="${c}">${esc(o.t)}</b></${el}>`;
}
function item(o) {
  const m = st.m(o.id);
  return `<div class="it" data-id="${o.id}">${cover(o)}<p class="cap"><span>${yrs(o)}</span><span>${m && m !== 'list' ? MARK[m] : 'score ' + o.sc.toFixed(1)}</span></p><div class="qk"><button data-mk="list" aria-pressed="${m === 'list'}">Shortlist</button><button data-mk="seen" aria-pressed="${DONE.includes(m)}">Seen it</button></div></div>`;
}
const why = (o, mood) => { const w = E.why(ix(o), mood); return w.good.length || w.but ? `<ul class="why">${w.good.slice(0, 3).map(x => `<li>${esc(x)}</li>`).join('')}${w.but ? `<li class="but">${esc(w.but)}</li>` : ''}</ul>` : ''; };
const shelf = (t, s, a) => a.length ? `<section class="shelf"><div><h2>${t}</h2><p class="mut">${s}</p></div><div class="rail" tabindex="0" aria-label="${esc(t)}">${a.map(item).join('')}</div></section>` : '';

/* ---------- For you ---------- */
function forYou() {
  const un = fresh(), ids = a => a.map(o => o.id), used = new Set(), take = (a, n = 12) => { const r = a.filter(o => !used.has(o.id)).slice(0, n); r.forEach(o => used.add(o.id)); return r; };
  if (!un.length) return '<div class="in sec"><div class="empty"><h2>You have marked every show</h2><p>There is nothing left to recommend. Take a few off your lists under My shows.</p></div></div>';
  const top = E.rank(ids(un), { vary: .9, n: 40 }), h = ev() ? top[0] : un.slice().sort((a, b) => a.ix - b.ix)[0]; used.add(h.id);
  const watching = S.filter(o => st.m(o.id) === 'watching'), loved = S.filter(o => st.m(o.id) === 'loved').sort((a, b) => st.marks[b.id].at - st.marks[a.id].at);
  const hero = `<section id="hero" style="${sty(h)}">${art(h)}<div class="in" data-id="${h.id}"><p style="font-weight:640">${ev() ? `Your best match right now, ${E.match(ix(h))}%` : 'The highest-rated show you haven’t marked'}</p><h1>${esc(h.t)}</h1><p class="hk">${esc(h.h)}</p>${ev() ? why(h) : '<p>Answer a few quick questions and this page becomes yours.</p>'}<p>${esc(meta(h))}. ${END[h.e]}.</p><div class="acts">${ev() ? `<button class="btn" data-open="${h.id}">See details</button>` : '<a class="btn" href="#quiz">Take the quiz</a>'}<button class="ghost" data-mk="list">Shortlist</button><button class="ghost" data-mk="seen">Seen it</button><button class="ghost" data-mk="skip">Not interested</button></div></div></section>`;
  const rk = a => ev() ? E.rank(ids(a)) : a.slice().sort((x, y) => x.ix - y.ix);
  let s = shelf('Still watching', 'Mark them when you’re done', watching);
  if (ev()) s += shelf('Picked for you', `Based on ${E.evidence} ratings and choices`, take(top, 14));
  for (const l of loved.slice(0, 2)) s += shelf('Because you loved ' + esc(l.t), 'Closest in tone, themes and makers', take(un.filter(o => o.id !== l.id).sort((a, b) => E.like(ix(b), ix(l)) - E.like(ix(a), ix(l)))));
  if (ev()) { const close = new Set(top.slice(0, 40).map(o => o.id)); s += shelf('A step outside your usual', 'Highly rated, and the quiz isn’t sure about them yet', take(un.filter(o => o.sc > 84 && !close.has(o.id)).sort((a, b) => E.variance(E.X[ix(b)]) * E.match(ix(b)) - E.variance(E.X[ix(a)]) * E.match(ix(a))))); }
  s += shelf('Done in a weekend', 'Ten hours or less, with a proper ending', take(rk(un.filter(o => o.hr <= 10 && o.e === 'P'))));
  s += shelf('They stuck the landing', 'Long stories whose last episode is among their best', take(rk(un.filter(o => o.e === 'P' && !o.mini && o.fin >= 9.3))));
  s += shelf('Hidden gems', 'Great scores, fewer viewers', take(rk(un.filter(o => o.v < 90 && o.ix <= 170))));
  s += shelf('Top of the chart', 'By overall score', take(un.slice().sort((a, b) => a.ix - b.ix)));
  return hero + `<div class="in">${s}</div>`;
}

/* ---------- Browse ---------- */
function hit(o) {
  const q = f.q.trim().toLowerCase();
  if (q) { if (!`${o.t} ${o.cast.join(' ')} ${o.cr.join(' ')} ${o.k.join(' ')} ${o.g.join(' ')} ${o.net}`.toLowerCase().includes(q)) return false; } else if (o.ix > st.pref.top) return false;
  for (const k of ['g', 'k']) for (const x in f[k]) { const h = o[k].includes(x); if (f[k][x] > 0 ? !h : h) return false; }
  for (const [k, v] of [['e', o.e], ['n', o.lang === 'English' ? o.ct : o.lang]]) { const inc = Object.keys(f[k]).filter(x => f[k][x] > 0); if (inc.length && !inc.includes(v) || f[k][v] < 0) return false; }
  if (f.fav && !o.cast.concat(o.cr).some(c => st.pref.fav.includes(c))) return false;
  if (!f.all && DONE.concat('skip').includes(st.m(o.id))) return false;
  return (!+f.len || o.hr <= +f.len) && (!+f.era || (f.era > 0 ? o.y >= f.era : o.y < -f.era));
}
const SORT = { match: 'Best match', score: 'Top score', fin: 'Best finale', short: 'Shortest', new: 'Newest', az: 'A to Z' };
function found() {
  const a = S.filter(hit), c = { score: (x, y) => x.ix - y.ix, fin: (x, y) => (y.fin ?? 0) - (x.fin ?? 0) || x.ix - y.ix, short: (x, y) => x.hr - y.hr, new: (x, y) => y.y - x.y || x.ix - y.ix, az: (x, y) => x.t.localeCompare(y.t) };
  return f.sort === 'match' && ev() ? E.rank(a.map(o => o.id)) : a.sort(c[f.sort] || c.score);
}
const on = k => Object.keys(f[k]).length;
const heat = v => v == null ? 'background:var(--pan);color:var(--mut)' : v >= 92 ? 'background:#1f8f63;color:#fff' : v >= 87 ? 'background:#79cfa0;color:#0c2b1b' : v >= 82 ? 'background:#d9efcf;color:#1b2a14' : v >= 77 ? 'background:#ffe0c2;color:#3a1c05' : v >= 70 ? 'background:#ff9f84;color:#3a0d02' : 'background:#c93d3d;color:#fff';
function chipset(k, list, lab = x => x) {
  return `<div class="chips">${list.map(x => { const keep = f[k], s = f[k][x] || 0; f[k] = k === 'e' || k === 'n' ? { [x]: 1 } : { ...keep, [x]: 1 }; const n = S.filter(hit).length; f[k] = keep; return `<button class="chip ${s < 0 ? 'no' : ''}" aria-pressed="${s > 0}" data-f="${k}" data-x="${esc(x)}" ${!n && !s ? 'disabled' : ''}>${esc(lab(x))} <small>${n}</small></button>`; }).join('')}</div>`;
}
function panel() {
  const tip = '<p class="sm mut">Tap once to require, again to rule out.</p>';
  if (pan === 'end') return `<div><h4>Is it finished, and how did it end?</h4>${chipset('e', Object.keys(END), x => END[x])}</div>`;
  if (pan === 'genre') return `${tip}<div><h4>Genre</h4>${chipset('g', GL)}</div><div><h4>Interests and mood</h4>${chipset('k', KL)}</div>`;
  if (pan === 'people') return `<div><h4>Favourite actors and creators</h4><input type="text" id="act" list="actl" placeholder="Type a name, such as ${esc(AL[1])}" autocomplete="off" aria-label="Add a favourite"><datalist id="actl">${AL.map(a => `<option value="${esc(a)}">`).join('')}</datalist></div><div class="chips">${st.pref.fav.map(n => `<button class="chip" aria-pressed="true" data-fav="${esc(n)}">${esc(n)} ×</button>`).join('')}</div>${st.pref.fav.length ? `<div><button class="chip" data-flip="fav" aria-pressed="${f.fav}">Only show their work</button></div>` : '<p class="sm mut">Favourites also lift your recommendations.</p>'}`;
  const sel = (k, t, o, v) => `<label><h4>${t}</h4><select id="s-${k}" data-sel="${k}">${o.map(([a, b]) => `<option value="${a}" ${+v === a ? 'selected' : ''}>${b}</option>`).join('')}</select></label>`;
  return `<div class="two">${sel('len', 'Time to watch it all', [[0, 'Any length'], [10, 'Up to 10 hours'], [25, 'Up to 25 hours'], [50, 'Up to 50 hours'], [100, 'Up to 100 hours']], f.len)}${sel('era', 'Started', [[0, 'Any year'], [2020, '2020 or later'], [2010, '2010 or later'], [2000, '2000 or later'], [-2000, 'Before 2000']], f.era)}${sel('top', 'How deep to go', [[50, 'Top 50'], [100, 'Top 100'], [150, 'Top 150'], [250, 'Top 250'], [999, `All ${S.length} scored`]], st.pref.top)}</div><div><h4>Made in</h4>${chipset('n', NL)}</div><div><button class="chip" data-flip="all" aria-pressed="${f.all}">Include shows I’ve crossed off</button></div>`;
}
function browse() {
  const a = found(), P = { end: ['Ending', on('e')], genre: ['Genre and interests', on('g') + on('k')], people: ['People', +f.fav], more: ['More', on('n') + !!+f.len + !!+f.era + f.all] }, n = Object.values(P).reduce((s, x) => s + x[1], 0);
  return `<div class="in"><div id="bar"><div class="r"><input type="search" id="q" value="${esc(f.q)}" placeholder="Search title, actor, creator or theme" aria-label="Search" autocomplete="off">${Object.keys(P).map(k => `<button class="ghost" data-pan="${k}" aria-expanded="${pan === k}" ${pan === k ? 'aria-pressed="true"' : ''}>${P[k][0]}${P[k][1] ? ` (${P[k][1]})` : ''}</button>`).join('')}</div>${pan ? `<div id="pan">${panel()}</div>` : ''}</div>
  <div class="r" style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:18px"><h2 style="margin-right:auto">${a.length} ${a.length === 1 ? 'show' : 'shows'}</h2>${n || f.q ? '<button class="ghost" data-act="clear">Clear filters</button>' : ''}<button class="ghost" data-flip="list" aria-pressed="${f.list}">${f.list ? 'Showing scores' : 'Compare scores'}</button><label><span class="mut sm">Sort </span><select id="sort" style="width:auto;border-radius:999px">${Object.keys(SORT).map(k => `<option value="${k}" ${f.sort === k ? 'selected' : ''}>${SORT[k]}</option>`).join('')}</select></label></div>
  ${!a.length ? '<div class="empty"><h2>No shows fit all of that</h2><p>Remove a filter, or include more of the chart under More.</p><button class="btn" data-act="clear">Clear filters</button></div>' : f.list ? table(a) : `<div class="grid">${a.map(item).join('')}</div>`}</div>`;
}
const table = a => `<div class="tw"><table><thead><tr><th>Rank</th><th style="text-align:left">Show</th>${ev() ? '<th>Match</th>' : ''}<th>Overall</th>${PLATFORMS.map(p => `<th class="pf">${p}</th>`).join('')}</tr></thead><tbody>${a.map(o => `<tr><td class="mut">${o.rk}</td><td class="n"><button data-open="${o.id}">${esc(o.t)}</button><div class="sm mut">${yrs(o)}, ${END[o.e].toLowerCase()}</div></td>${ev() ? `<td>${E.match(ix(o))}%</td>` : ''}<td style="font-weight:700;${heat(o.sc)}">${o.sc.toFixed(1)}</td>${o.s.map(v => `<td class="pf" style="${heat(v)}">${v ?? '–'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;

/* ---------- Detail ---------- */
function dial(d, a, b) { return `<div class="dial"><span>${d.ends[0]}</span><i>${a != null ? `<u style="--p:${a}%"></u>` : ''}${b != null ? `<em style="--p:${b}%"></em>` : ''}</i><span>${d.ends[1]}</span></div>`; }
function detail(id) {
  const o = by[id], m = st.m(id), i = ix(o), pr = E.profile(), D = $('dlg'); open = id;
  const like = S.filter(x => x !== o).sort((a, b) => E.like(ix(b), i) - E.like(ix(a), i)).slice(0, 10);
  const fin = o.fin != null && !o.mini && o.e !== 'E' && o.e !== 'A' ? `The last episode scores ${o.fin} on IMDb, against ${o.avg} for a typical one.` : '';
  const thin = [o.s[1] != null && o.rn < 20 && `Only ${o.rn} critic reviews on Rotten Tomatoes, so read that score loosely.`, o.miss.length && `No score from ${o.miss.join(' or ')}, so the overall is partly estimated.`].filter(Boolean).join(' ');
  const b = (k, c = 'ghost') => `<button class="${c}" data-mk="${k}" aria-pressed="${m === k}">${MARK[k]}</button>`, ppl = (a) => `<div class="chips">${a.map(c => `<button class="chip" data-fav="${esc(c)}" aria-pressed="${st.pref.fav.includes(c)}">${esc(c)}</button>`).join('')}</div>`;
  D.innerHTML = `<div id="dh" style="${sty(o)}">${art(o)}<button class="ghost" id="dx" data-act="close">Close</button><p style="font-weight:640">#${o.rk}${ev() && !DONE.includes(m) ? `, ${E.match(i)}% match` : ''}</p><h2 id="dt">${esc(o.t)}</h2><p style="font-size:20px;max-width:44ch;margin-top:10px;line-height:1.35">${esc(o.h)}</p><p style="margin-top:8px">${esc(meta(o))}</p></div>
  <div id="db" data-id="${id}"><div style="display:grid;gap:10px"><div class="acts">${b('list')}${b('watching')}${b('skip')}<a class="ghost" href="${stream(o)}">Where to stream in Malaysia</a></div><div class="acts" style="align-items:center"><span class="mut">Seen it?</span>${RATE.map(k => b(k)).join('')}</div></div>
  <p>${end(o)} ${esc(o.n + back(o))} ${fin}</p>${ev() && !DONE.includes(m) ? `<div><h3>Why it might suit you</h3>${why(o) || '<p class="mut">Nothing strong either way yet.</p>'}</div>` : ''}
  <div class="two"><div><h3>Scores: ${o.sc.toFixed(1)} overall</h3>${o.s.map((v, j) => `<div class="bar"><span>${PLATFORMS[j]}</span><i style="--v:${v ?? 0}%"></i><b>${v ?? '–'}</b></div>`).join('')}<p class="sm mut" style="margin-top:8px">${esc(thin)}</p></div>
  <div><h3>What it’s like</h3>${DIALS.map((d, j) => dial(d, +o.d[j] / 9 * 100, ev() && pr[j].sure > .08 ? 50 + pr[j].v * 46 : null)).join('')}<p class="sm mut" style="margin-top:8px">${ev() ? 'Solid dot: this show. Ring: where your taste leans.' : 'Rate a few shows to see your own taste here.'}</p></div></div>
  <div class="two"><div><h3>Cast</h3>${ppl(o.cast)}</div><div>${o.cr.length ? `<h3>Created by</h3>${ppl(o.cr)}` : ''}<h3 style="margin-top:${o.cr.length ? 20 : 0}px">Themes</h3><p>${esc([...new Set([...o.g, ...o.k])].join(', '))}</p><p class="sm mut" style="margin-top:10px">Tap a name to make it a favourite.</p></div></div>
  <div><h3>More like this</h3><div class="rail">${like.map(x => cover(x)).join('')}</div></div>
  <p class="sm">${[['IMDb', `https://www.imdb.com/title/${o.id}/`], ['Rotten Tomatoes', o.ru], ['Metacritic', o.mu], ['TVmaze', o.tu]].filter(x => x[1]).map(x => `<a href="${esc(x[1])}">${x[0]}</a>`).join(' &nbsp; ')}</p></div>`;
  if (!D.open) D.showModal(); D.scrollTop = 0;
}

/* ---------- Quiz ---------- */
const PICKS = 10;
function pool() { let a = fresh().concat(S.filter(o => st.m(o.id) === 'list')); a = a.filter(o => !Q.avoid.some(k => AVOID[k].f(o)) && (!Q.len || o.hr <= Q.len)); return a.map(o => o.id); }
function quiz() {
  const p = pool(), head = (n, t, s) => `<div class="prog" style="--v:${n}%" role="progressbar" aria-valuenow="${Math.round(n)}" aria-label="Quiz progress"></div><div><h1>${t}</h1><p class="mut" style="margin-top:8px;max-width:60ch">${s}</p></div>`;
  const opt = (a, k, t, p) => `<button class="opt" data-${a}="${k}" aria-pressed="${p}">${t}</button>`, nav = (t = 'Next', b = true) => `<div class="acts"><button class="btn" data-go="1">${t}</button>${b ? '<button class="ghost" data-go="-1">Back</button>' : ''}</div>`;
  if (Q.step === 0) return head(4, 'What are you after tonight?', 'Pick up to two, or skip it. This only affects tonight’s answer, not your long-term taste.') + `<div class="opts">${Object.keys(MOODS).map(k => opt('mood', k, MOODS[k].t, Q.mood.includes(k))).join('')}</div>` + nav(Q.mood.length ? 'Next' : 'No preference', false);
  if (Q.step === 1) return head(14, 'How much time, and anything to avoid?', 'These are firm limits. Nothing you rule out will be suggested.') + `<div class="opts">${[[0, 'Any length'], [10, 'A weekend, up to 10 h'], [30, 'A few weeks, up to 30 h'], [80, 'A season of evenings, up to 80 h']].map(([k, t]) => opt('len', k, t, Q.len === k)).join('')}</div><h2>Leave out</h2><div class="chips">${Object.keys(AVOID).map(k => `<button class="chip" style="min-height:44px" data-avoid="${k}" aria-pressed="${Q.avoid.includes(k)}">${AVOID[k].t}</button>`).join('')}</div><p class="mut">${p.length} shows still fit.</p>` + (p.length < 3 ? '<p>That leaves too few to choose from. Loosen something to carry on.</p><div class="acts"><button class="ghost" data-go="-1">Back</button></div>' : nav());
  if (Q.step === 2) {
    Q.ask ??= E.ask(S.filter(o => !DONE.concat('skip').includes(st.m(o.id))).map(o => o.id), 12).map(o => o.id);
    const n = Object.values(st.marks).filter(x => RATE.includes(x.m)).length;
    return head(26, 'Which of these have you seen?', `Rate the ones you know and leave the rest blank. Three or more makes a real difference.${n ? ` You’ve rated ${n} so far.` : ''}`) + `<div class="opts" style="grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr))">${Q.ask.map(id => by[id]).map(o => `<div class="kn" data-id="${o.id}">${cover(o, { tag: false, el: 'div' })}<div><h3>${esc(o.t)}</h3><div class="chips rt">${RATE.map(k => `<button class="chip" data-rate="${k}" aria-pressed="${st.m(o.id) === k}">${{ loved: 'Loved', liked: 'Liked', ok: 'OK', nope: 'No' }[k]}</button>`).join('')}</div></div></div>`).join('')}</div><div class="acts"><button class="btn" data-go="1">${n ? 'Next' : 'I haven’t seen any'}</button><button class="ghost" data-act="askmore">Show 12 more</button><button class="ghost" data-go="-1">Back</button></div>`;
  }
  if (Q.step === 3) {
    if (!Q.pair || !Q.pair.every(id => by[id])) { const r = E.nextPair(p, { mood: Q.mood, asked: Q.asked }); if (!r) { Q.step = 4; return quiz(); } Q.pair = r.map(o => o.id); }
    const n = Q.asked.length, c = o => `<button class="du" style="${sty(o)}" data-win="${o.id}">${art(o)}<h3>${esc(o.t)}</h3><p class="hk">${esc(o.h)}</p><p class="sm x">${esc([...o.k.slice(0, 3)].join(', '))}</p></button>`;
    return head(36 + 60 * n / PICKS, 'Which would you rather start?', 'Go by the description if you don’t know them. Each pair is chosen because your answer teaches the most.') + `<div class="duel">${Q.pair.map(id => c(by[id])).join('')}</div><div class="acts"><button class="ghost" data-act="neither">Neither appeals</button><button class="ghost" data-act="skippair">Can’t decide</button>${n ? '<button class="ghost" data-act="undopair">Undo last</button>' : ''}<button class="ghost" data-act="finish">Show my pick${n < 5 ? ' now' : ''}</button><span class="mut sm" style="align-self:center">${n} of ${PICKS}</span></div>`;
  }
  const r = E.rank(p.filter(id => st.m(id) !== 'skip'), { mood: Q.mood, vary: .8, n: 12 }), h = r[0]; if (!h) return head(100, 'Nothing left to suggest', 'Your limits rule out every show you haven’t seen.') + '<div class="acts"><button class="btn" data-act="again">Start again</button></div>';
  const ids = new Set(r.slice(0, 3).map(o => o.id)), rest = p.map(id => by[id]).filter(o => !ids.has(o.id)), by2 = g => rest.filter(g).sort((a, b) => E.score(ix(b), Q.mood) - E.score(ix(a), Q.mood))[0], alt = [['Runner-up', r[1]], ['Another strong fit', r[2]]];
  const gem = by2(o => o.v < 100); if (gem) { alt.push(['Hidden gem', gem]); ids.add(gem.id); } const sh = by2(o => !ids.has(o.id) && o.hr <= 12); if (sh) { alt.push(['Quick one', sh]); ids.add(sh.id); }
  const wild = rest.filter(o => !ids.has(o.id) && o.sc > 84 && E.match(ix(o), Q.mood) >= 50).sort((a, b) => E.variance(E.X[ix(b)]) - E.variance(E.X[ix(a)]))[0]; if (wild) alt.push(['Wild card', wild]);
  return `<section id="hero" style="${sty(h)};border-radius:20px">${art(h)}<div class="in" data-id="${h.id}"><p style="font-weight:640">Your next watch, ${E.match(ix(h), Q.mood)}% match</p><h1 style="font-size:clamp(46px,8vw,92px)">${esc(h.t)}</h1><p class="hk">${esc(h.h)}</p>${why(h, Q.mood)}<p>${esc(meta(h))}. ${END[h.e]}. ${esc(h.n)}</p><div class="acts"><button class="btn" data-mk="watching">I’ll watch this</button><button class="ghost" data-open="${h.id}">Details</button><button class="ghost" data-mk="list">Shortlist</button><button class="ghost" data-mk="seen">Seen it</button><button class="ghost" data-mk="skip">Not interested</button></div></div></section>
  <h2>If that isn’t the one</h2><div class="res">${alt.filter(x => x[1]).map(([t, o]) => `<div class="rc" data-id="${o.id}">${cover(o, { tag: false })}<div><p class="tagl sm">${t}, ${E.match(ix(o), Q.mood)}%</p><h3>${esc(o.t)}</h3><p class="sm" style="margin:6px 0">${esc(o.h)}</p><p class="sm mut">${esc(E.why(ix(o), Q.mood).good[0] || '')}</p></div></div>`).join('')}</div>
  <div class="card"><h3>What I’ve learned about your taste</h3>${tasteDials()}</div><div class="acts"><button class="btn" data-act="sharpen">Ask me 5 more</button><button class="ghost" data-act="again">Start again</button><a class="ghost" href="#for-you">See everything for me</a></div>`;
}
const tasteDials = () => `<div class="two">${[0, 5].map(a => `<div>${E.profile().slice(a, a + 5).map(d => dial(d, d.sure > .05 ? 50 + d.v * 46 : null)).join('')}</div>`).join('')}</div>`;

/* ---------- My shows ---------- */
function mine() {
  const T = { list: 'Shortlist', watching: 'Watching', done: 'Seen', skip: 'Not interested', tick: 'Tick off shows' }, g = { done: DONE }, of = k => S.filter(o => (g[k] || [k]).includes(st.m(o.id)));
  let b = '';
  if (K) b = knockout();
  else if (tab === 'tick') b = `<p class="mut">Rate what you’ve seen. Everything here sharpens your matches.</p><input type="search" id="tq" placeholder="Find a show" aria-label="Find a show" autocomplete="off"><div class="opts" id="tg" style="grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr))">${S.slice().sort((a, b) => b.v - a.v).map(o => `<div class="kn it" style="contain-intrinsic-size:auto 120px" data-id="${o.id}" data-t="${esc(o.t.toLowerCase())}">${cover(o, { tag: false, el: 'div' })}<div><h3>${esc(o.t)}</h3><div class="chips rt">${RATE.map(k => `<button class="chip" data-rate="${k}" aria-pressed="${st.m(o.id) === k}">${{ loved: 'Loved', liked: 'Liked', ok: 'OK', nope: 'No' }[k]}</button>`).join('')}</div></div></div>`).join('')}</div>`;
  else { const a = of(tab); if (tab === 'list') a.sort((x, y) => E.score(ix(y)) - E.score(ix(x))); else a.sort((x, y) => st.marks[y.id].at - st.marks[x.id].at);
    b = a.length ? (tab === 'list' && a.length > 1 ? '<div><button class="btn" data-act="ko">Settle it: knock out to one</button></div>' : '') + (tab === 'done' && st && a.some(o => st.m(o.id) === 'seen') ? '<p class="mut">Some of these have no rating yet. Open one to say how you liked it, which improves your matches.</p>' : '') + `<div class="grid">${a.map(item).join('')}</div>` : `<div class="empty"><h2>${{ list: 'Your shortlist is empty', watching: 'Nothing on the go', done: 'Nothing rated yet', skip: 'Nothing ruled out' }[tab]}</h2><p>${{ list: 'Tap Shortlist on anything that tempts you. With two or more, you can knock them out head to head.', watching: 'Mark a show as Watching from its details.', done: 'The quickest way to start is to tick off shows you know.', skip: 'Shows you mark Not interested stay out of your suggestions.' }[tab]}</p>${tab === 'done' ? '<button class="btn" data-tab="tick">Tick off shows</button>' : '<a class="btn" href="#for-you">Find something</a>'}</div>`; }
  return `<div class="in sec"><h1>My shows</h1><div class="tabs">${Object.keys(T).map(k => `<button class="ghost" data-tab="${k}" aria-pressed="${tab === k && !K}">${T[k]}${k === 'tick' ? '' : ' ' + of(k).length}</button>`).join('')}</div>${b}</div>`;
}
function knockout() {
  const a = K.map(id => by[id]); if (a.length === 1) { const o = a[0]; return `<section id="hero" style="${sty(o)};border-radius:20px">${art(o)}<div class="in" data-id="${o.id}"><p style="font-weight:640">Last one standing</p><h1>${esc(o.t)}</h1><p class="hk">${esc(o.h)}</p><p>${esc(meta(o))}</p><div class="acts"><button class="btn" data-mk="watching">I’ll watch this</button><a class="ghost" href="${stream(o)}">Where to stream in Malaysia</a><button class="ghost" data-act="koend">Back to shortlist</button></div></div></section>`; }
  return `<p class="mut">${a.length - 1} ${a.length === 2 ? 'choice' : 'choices'} to go. Losers stay on your shortlist.</p><div class="duel">${a.slice(0, 2).map(o => `<button class="du" style="${sty(o)}" data-ko="${o.id}">${art(o)}<h3>${esc(o.t)}</h3><p class="hk">${esc(o.h)}</p><p class="sm x">${esc(meta(o))}. ${END[o.e]}.</p></button>`).join('')}</div><div><button class="ghost" data-act="koend">Stop</button></div>`;
}

/* ---------- Taste ---------- */
function taste() {
  const c = Math.round(E.confidence() * 100), t = E.interests();
  return `<div class="in sec"><h1>My taste</h1><div class="card"><h3>${ev() ? 'Where you lean' : 'Nothing learned yet'}</h3>${ev() ? `<p class="mut" style="margin-bottom:14px">Learned from ${E.evidence} ratings and choices. Confidence so far: ${c}%. More ratings raise it.</p>${tasteDials()}<div class="two" style="margin-top:20px"><div><p class="mut sm">Drawn to</p><p>${esc(t.up.join(', ') || 'Not clear yet')}</p></div><div><p class="mut sm">Less keen on</p><p>${esc(t.down.join(', ') || 'Not clear yet')}</p></div></div>` : '<p>Rate shows or take the quiz, and this fills in.</p>'}<div class="acts" style="margin-top:18px"><a class="btn" href="#quiz">${ev() ? 'Sharpen it with the quiz' : 'Take the quiz'}</a><button class="ghost" data-tab="tick">Rate more shows</button></div></div>
  <div class="two"><div class="card"><h3>Favourite people</h3><input type="text" id="act" list="actl" placeholder="Add an actor or creator" autocomplete="off" aria-label="Add a favourite"><datalist id="actl">${AL.map(a => `<option value="${esc(a)}">`).join('')}</datalist><div class="chips" style="margin-top:12px">${st.pref.fav.map(n => `<button class="chip" aria-pressed="true" data-fav="${esc(n)}">${esc(n)} ×</button>`).join('') || '<p class="mut sm">Their shows get a lift in your matches.</p>'}</div></div>
  <div class="card"><h3>How scores are weighted</h3><div class="chips" style="margin-bottom:8px">${Object.keys(PRE).map(k => `<button class="chip" data-pre="${k}" aria-pressed="${PRE[k].join() === st.pref.w.join()}">${k}</button>`).join('')}</div>${PLATFORMS.map((p, i) => `<label class="ws" for="w${i}"><span>${p}</span><input type="range" id="w${i}" min="0" max="5" value="${st.pref.w[i]}" data-w="${i}"><output id="o${i}">${st.pref.w[i]}</output></label>`).join('')}</div></div>
  <div class="card"><h3>Move to another device</h3><p class="mut" style="margin-bottom:12px;max-width:66ch">Copy your code here, then paste it on the other device. It holds your ratings, shortlist, favourites and weights.</p><div class="acts"><button class="btn" data-act="copy">Copy my code</button></div><textarea id="code" rows="3" style="margin-top:12px" placeholder="Paste a code here to restore" aria-label="Backup code"></textarea><div class="acts" style="margin-top:10px"><button class="ghost" data-act="restore">Restore from code</button><button class="ghost" data-act="forget">Erase everything</button></div><p id="cm" class="sm" role="status" style="margin-top:8px"></p></div></div>`;
}

/* ---------- Shell ---------- */
function render(keep = true) {
  const v = view(), a = document.activeElement, fid = a?.id, sel = a?.selectionStart, y = scrollY, px = $('pan')?.scrollTop;
  $('nav').innerHTML = Object.keys(VIEWS).map(k => `<a href="#${k}" class="${k === 'quiz' ? 'q' : ''}" ${k === v ? 'aria-current="page"' : ''}>${VIEWS[k]}</a>`).join('');
  $('main').innerHTML = v === 'for-you' ? forYou() : v === 'browse' ? browse() : v === 'quiz' ? `<div class="in"><div class="qz">${quiz()}</div></div>` : v === 'my-shows' ? mine() : taste();
  $('sv').textContent = st.status;
  if (keep) { scrollTo(0, y); if (px && $('pan')) $('pan').scrollTop = px; if (fid && $(fid) && fid !== 'act') { $(fid).focus({ preventScroll: true }); if (sel != null && $(fid).type === 'search') $(fid).setSelectionRange(sel, sel); } } else scrollTo(0, 0);
}
function toast(t, btns = []) { clearTimeout(tt); const T = $('toast'); T.innerHTML = `<span>${esc(t)}</span>`; for (const [l, fn, go] of btns) { const b = document.createElement('button'); b.textContent = l; if (go) b.className = 'go'; b.onclick = () => { T.hidden = true; fn(); }; T.append(b); } T.hidden = false; ($('dlg').open ? $('dlg') : document.body).append(T); tt = setTimeout(() => T.hidden = true, btns.length > 2 ? 12000 : 6000); }
function refresh() { learn(); if (open && $('dlg').open) { const y = $('dlg').scrollTop; detail(open); $('dlg').scrollTop = y; } render(); }
function mark(id, m, quiet) {
  const old = st.m(id); let n = m; if (old === m || m === 'seen' && DONE.includes(old)) n = null; st.mark(id, n); refresh();
  if (quiet) return; const undo = ['Undo', () => { st.mark(id, old); refresh(); }], t = by[id].t;
  if (n === 'seen') toast(`How was ${t}?`, [...RATE.map(k => [MARK[k], () => { st.mark(id, k); refresh(); toast(`Noted. Your matches have been updated.`); }, k === 'loved']), undo]);
  else toast(n ? `${t}: ${MARK[n].toLowerCase()}` : `${t} is back in the running`, [undo]);
}
function fav(n) { const i = st.pref.fav.indexOf(n); i < 0 ? st.pref.fav.push(n) : st.pref.fav.splice(i, 1); if (!st.pref.fav.length) f.fav = false; st.savePref(); refresh(); }
const saveF = () => { st.ui.f = f; st.saveUi(); };
const ACT = {
  close: () => $('dlg').close(), clear: () => { f = { ...F0(), sort: f.sort, list: f.list }; saveF(); render(); },
  askmore: () => { const keep = Q.ask; Q.seen = (Q.seen || []).concat(keep); Q.ask = E.ask(S.filter(o => !st.m(o.id) && !Q.seen.includes(o.id)).map(o => o.id), 12).map(o => o.id); render(false); },
  neither: () => { st.addPair(Q.pair[0], Q.pair[1], 0); next(); }, skippair: () => { Q.asked.push(Q.pair); Q.skips = (Q.skips || 0) + 1; Q.pair = null; if (Q.asked.length >= Q.max) Q.step = 4; render(); },
  undopair: () => { const l = Q.asked.pop(); const p = st.taste.pairs, i = p.findLastIndex(x => x[0] === l[0] && x[1] === l[1] || x[0] === l[1] && x[1] === l[0]); if (i >= 0) { p.splice(i, 1); st.saveTaste(); } learn(); Q.pair = l; render(); },
  finish: () => { Q.step = 4; render(false); }, again: () => { Q = { ...Q0(), max: PICKS }; render(false); }, sharpen: () => { Q.max = Q.asked.length + 5; Q.step = 3; Q.pair = null; render(false); },
  ko: () => { K = S.filter(o => st.m(o.id) === 'list').sort((a, b) => E.score(ix(a)) - E.score(ix(b))).map(o => o.id); render(false); }, koend: () => { K = null; render(false); },
  copy: () => { const c = st.backup(), ok = () => $('cm').textContent = 'Copied. Paste it on your other device.', no = () => { $('code').value = c; $('code').select(); $('cm').textContent = 'Your code is in the box. Copy it from there.'; }; navigator.clipboard?.writeText ? navigator.clipboard.writeText(c).then(ok, no) : no(); },
  restore: () => { try { const n = st.restore($('code').value, known); rescore(S, st.pref.w); E.requality(); refresh(); $('cm').textContent = `Restored ${n} shows.`; } catch { $('cm').textContent = 'That code doesn’t look complete. Copy it again and paste the whole thing.'; } },
  forget: () => { const c = st.backup(); st.forget(); refresh(); toast('Everything erased', [['Undo', () => { st.restore(c, known); refresh(); }]]); },
};
function next() { Q.asked.push(Q.pair); Q.pair = null; learn(); if (Q.asked.length >= (Q.max || PICKS)) { Q.step = 4; render(false); } else render(); }
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (e.target === $('dlg')) return $('dlg').close(); if (!b || b.closest('#toast')) return; const d = b.dataset, id = b.closest('[data-id]')?.dataset.id;
  if (d.open) detail(d.open); else if (d.mk) mark(id, d.mk); else if (d.act) ACT[d.act](); else if (d.fav) fav(d.fav);
  else if (d.rate) { st.mark(id, st.m(id) === d.rate ? null : d.rate); learn(); b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', st.m(id) === x.dataset.rate)); }
  else if (d.pan) { pan = pan === d.pan ? null : d.pan; render(); } else if (d.flip) { f[d.flip] = !f[d.flip]; saveF(); render(); }
  else if (d.f) { const s = f[d.f][d.x] || 0, n = { ...f[d.f] }; if (!s) n[d.x] = 1; else if (s > 0) n[d.x] = -1; else delete n[d.x]; f[d.f] = n; saveF(); render(); document.querySelector(`[data-f="${d.f}"][data-x="${CSS.escape(d.x)}"]`)?.focus({ preventScroll: true }); }
  else if (d.tab) { tab = d.tab; K = null; if (view() !== 'my-shows') location.hash = 'my-shows'; else render(); } else if (d.mood) { const i = Q.mood.indexOf(d.mood); i < 0 ? Q.mood = [...Q.mood, d.mood].slice(-2) : Q.mood.splice(i, 1); render(); }
  else if (d.len != null) { Q.len = +d.len; render(); } else if (d.avoid) { const i = Q.avoid.indexOf(d.avoid); i < 0 ? Q.avoid.push(d.avoid) : Q.avoid.splice(i, 1); render(); }
  else if (d.go) { Q.step += +d.go; Q.max ??= PICKS; if (Q.step === 3) Q.pair = null; learn(); render(false); }
  else if (d.win) { const o = Q.pair.find(x => x !== d.win); st.addPair(d.win, o); next(); }
  else if (d.ko) { const [x, y, ...z] = K, l = d.ko === x ? y : x; st.addPair(d.ko, l); K = [...z, d.ko]; learn(); render(); }
  else if (d.pre) { st.pref.w = [...PRE[d.pre]]; weigh(); }
});
function weigh() { rescore(S, st.pref.w); E.requality(); st.savePref(); learn(); render(); }
let qt; document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'q') { f.q = t.value; clearTimeout(qt); qt = setTimeout(() => { saveF(); render(); }, 140); }
  else if (t.id === 'tq') { const q = t.value.trim().toLowerCase(); document.querySelectorAll('#tg .kn').forEach(x => x.hidden = !x.dataset.t.includes(q)); }
  else if (t.id === 'act') { const n = AL.find(a => a.toLowerCase() === t.value.trim().toLowerCase()); if (n && !st.pref.fav.includes(n)) { t.value = ''; fav(n); } }
  else if (t.dataset.w) { const i = +t.dataset.w; st.pref.w[i] = +t.value; if (!st.pref.w.some(Boolean)) st.pref.w[i] = 1; $('o' + i).textContent = st.pref.w[i]; clearTimeout(qt); qt = setTimeout(weigh, 250); }
});
document.addEventListener('change', e => { const t = e.target; if (t.id === 'sort') { f.sort = t.value; saveF(); render(); } else if (t.dataset.sel) { if (t.dataset.sel === 'top') { st.pref.top = +t.value; st.savePref(); } else { f[t.dataset.sel] = +t.value; saveF(); } render(); } });
$('dlg').addEventListener('close', () => { open = null; if (!$('toast').hidden) document.body.append($('toast')); });
addEventListener('hashchange', () => { K = null; if ($('dlg').open) $('dlg').close(); render(false); });
st.addEventListener('change', () => { rescore(S, st.pref.w); E.requality(); refresh(); }); st.addEventListener('status', () => $('sv').textContent = st.status);

async function boot() {
  try { const r = await fetch('data/shows.json'); if (!r.ok) throw 0; S = await r.json(); } catch { $('wait').textContent = 'The show list could not be loaded. Reload the page to try again.'; return; }
  const cnt = a => { const c = {}; for (const x of a) c[x] = (c[x] || 0) + 1; return Object.keys(c).sort((x, y) => c[y] - c[x] || x.localeCompare(y)); };
  const CT = { 'United States': 'US', 'United Kingdom': 'UK' }; for (const o of S) { by[o.id] = o; o.ct = CT[o.c] || (o.c ? o.c : 'US'); }
  known = new Set(S.map(o => o.id)); GL = cnt(S.flatMap(o => o.g)); KL = cnt(S.flatMap(o => o.k)).filter(x => !GL.includes(x)); NL = cnt(S.map(o => o.lang === 'English' ? o.ct : o.lang)); AL = cnt(S.flatMap(o => [...o.cast, ...o.cr.filter(c => !o.cast.includes(c))]));
  rescore(S, st.pref.w); E = new Engine(S); learn(); render(false); st.connect(known);
}
boot();
