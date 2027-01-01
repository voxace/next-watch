// Recommendation engine. Pure functions, no DOM, so it also runs under Node for tests.
//
// 1. Every show becomes a feature vector: ten taste dials, interests, genres and overall quality.
// 2. A Bayesian logistic model learns weights for those features from ratings and this-or-that picks.
// 3. Closeness to shows you rated, plus shared creators and actors, is added on top.
// 4. Because the model knows how unsure it is, the quiz can ask the most informative next question.

export const DIALS = [
  { k: 'dark', hi: 'dark', lo: 'light in tone', ends: ['Light', 'Dark'] },
  { k: 'funny', hi: 'funny', lo: 'played straight', ends: ['Serious', 'Funny'] },
  { k: 'pace', hi: 'fast-moving', lo: 'patient', ends: ['Slow burn', 'Fast'] },
  { k: 'complex', hi: 'demanding', lo: 'easy to follow', ends: ['Easy', 'Demanding'] },
  { k: 'other', hi: 'set in a strange world', lo: 'grounded in real life', ends: ['Real world', 'Otherworldly'] },
  { k: 'warm', hi: 'warm-hearted', lo: 'cool-headed', ends: ['Cool', 'Warm'] },
  { k: 'intense', hi: 'intense', lo: 'gentle', ends: ['Gentle', 'Intense'] },
  { k: 'romance', hi: 'romantic', lo: 'light on romance', ends: ['No romance', 'Romantic'] },
  { k: 'serial', hi: 'one long story', lo: 'easy to dip into', ends: ['Episodic', 'One long story'] },
  { k: 'odd', hi: 'offbeat', lo: 'straightforward', ends: ['Conventional', 'Offbeat'] },
];

// Moods only affect tonight's answer. They never change the learned taste.
export const MOODS = {
  comfort: { t: 'Something comforting', d: { dark: -1, warm: 1, intense: -1, complex: -.5 } },
  laugh: { t: 'A proper laugh', d: { funny: 1.5, dark: -.4 } },
  gripped: { t: 'Unable to stop watching', d: { pace: .8, intense: .6, serial: .8 } },
  deep: { t: 'Something to chew on', d: { complex: 1.3, pace: -.3 } },
  escape: { t: 'Another world entirely', d: { other: 1.5 } },
  feel: { t: 'A good cry', d: { warm: .9, serial: .5, funny: -.3, dark: .3 } },
  weird: { t: 'Something strange', d: { odd: 1.5 } },
};

export const AVOID = {
  violent: { t: 'Graphic or intense', f: o => +o.d[6] >= 7 },
  bleak: { t: 'Bleak', f: o => +o.d[0] >= 8 || o.k.includes('Bleak') },
  horror: { t: 'Horror', f: o => o.g.includes('Horror') },
  subs: { t: 'Subtitles', f: o => o.lang !== 'English' },
  cancelled: { t: 'Unfinished stories', f: o => o.e === 'X' },
  debated: { t: 'Disappointing endings', f: o => o.e === 'D' },
  running: { t: 'Shows still going', f: o => o.e === 'R' },
  old: { t: 'Anything before 2000', f: o => o.y < 2000 },
};

// How each mark is read: [how much you liked it, how strongly to believe it]
export const SIGNAL = {
  loved: [1, 1.8], liked: [.8, 1], ok: [.42, .8], nope: [0, 1.8],
  skip: [.2, .6], list: [.75, .45], watching: [.8, .5],
};
const PULL = { loved: 1, liked: .5, ok: -.1, nope: -.9, skip: -.3 };

const GENRES = ['Comedy', 'Horror', 'Fantasy', 'Sci-fi', 'Western', 'Medical', 'History', 'Action', 'Mystery'];
const sig = x => 1 / (1 + Math.exp(-x));
const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
const uniq = a => [...new Set(a)];

export class Engine {
  constructor(shows) {
    this.shows = shows;
    this.ix = new Map(shows.map((o, i) => [o.id, i]));
    const n = shows.length;
    this.mean = DIALS.map((_, j) => shows.reduce((a, o) => a + +o.d[j], 0) / n);
    this.sd = DIALS.map((_, j) => Math.sqrt(shows.reduce((a, o) => a + (+o.d[j] - this.mean[j]) ** 2, 0) / n) || 1);
    this.tags = uniq(shows.flatMap(o => o.k));
    this.freq = {};
    for (const t of this.tags) this.freq[t] = shows.filter(o => o.k.includes(t)).length / n;
    for (const g of GENRES) this.freq['g:' + g] = shows.filter(o => o.g.includes(g)).length / n;
    this.names = ['base', 'quality', ...DIALS.map(d => d.k), ...this.tags, ...GENRES.map(g => 'g:' + g)];
    this.P = this.names.length;
    this.m0 = new Float64Array(this.P); this.m0[1] = .4;
    this.lam = this.names.map((_, i) => 1 / (i === 0 ? .6 : i === 1 ? .25 : i < 12 ? .38 : .5) ** 2);
    this.X = shows.map(o => Float64Array.from([1, this.q(o),
      ...DIALS.map((_, j) => (+o.d[j] - this.mean[j]) / this.sd[j]),
      ...this.tags.map(t => +o.k.includes(t) - this.freq[t]),
      ...GENRES.map(g => +o.g.includes(g) - this.freq['g:' + g])]));
    this.len = this.X.map(x => Math.sqrt(dot(x.subarray(2), x.subarray(2))));
    this.nb = shows.map(o => new Map(o.nb || []));
    this.learn({}, []);
  }
  q(o) { return ((o.sc ?? 84) - 84) / 4; }
  requality() { this.shows.forEach((o, i) => { this.X[i][1] = this.q(o); }); }

  // Likeness of two shows, 0 to 1: shared profile plus similarity of their plot descriptions.
  like(i, j) {
    if (i === j) return 1;
    const c = dot(this.X[i].subarray(2), this.X[j].subarray(2)) / (this.len[i] * this.len[j]);
    const t = Math.max(this.nb[i].get(this.shows[j].id) || 0, this.nb[j].get(this.shows[i].id) || 0);
    return Math.max(0, .75 * c + .35 * t);
  }

  // marks: {showId: mark}. picks: [[chosenId, otherId]] or [idA, idB, 0] when neither appealed.
  learn(marks, picks, fav = []) {
    this.marks = marks; this.fav = fav;
    const rows = [];
    for (const id in marks) { const i = this.ix.get(id), s = SIGNAL[marks[id]]; if (i != null && s) rows.push([this.X[i], s[0], s[1]]); }
    for (const [a, b, r = 1] of picks) {
      const i = this.ix.get(a), j = this.ix.get(b); if (i == null || j == null) continue;
      if (r) rows.push([this.X[i].map((v, k) => v - this.X[j][k]), 1, 1]);
      else rows.push([this.X[i], .2, .5], [this.X[j], .2, .5]);
    }
    const P = this.P, w = Float64Array.from(this.w && this.w.length === P ? this.w : this.m0);
    for (let it = 0; it < 12; it++) {
      const H = Array.from({ length: P }, (_, i) => { const r = new Float64Array(P); r[i] = this.lam[i]; return r; });
      const g = Float64Array.from(w, (v, i) => this.lam[i] * (v - this.m0[i]));
      for (const [x, y, c] of rows) {
        const p = sig(dot(w, x)), e = c * (p - y), h = c * Math.max(p * (1 - p), .02);
        for (let i = 0; i < P; i++) { g[i] += e * x[i]; const hx = h * x[i], Hi = H[i]; for (let j = 0; j <= i; j++) Hi[j] += hx * x[j]; }
      }
      this.L = chol(H);
      const d = solve(this.L, g); let mx = 0;
      for (let i = 0; i < P; i++) { w[i] -= d[i]; mx = Math.max(mx, Math.abs(d[i])); }
      if (mx < 1e-4) break;
    }
    this.w = w; this.evidence = rows.length;
    this.rated = Object.keys(marks).filter(id => this.ix.has(id) && PULL[marks[id]]).map(id => [this.ix.get(id), PULL[marks[id]]]);
    this.cast = {}; this.crew = {};
    for (const [i, p] of this.rated) if (p > 0) {
      for (const c of this.shows[i].cast.slice(0, 6)) this.cast[c] = Math.max(this.cast[c] || 0, p);
      for (const c of this.shows[i].cr) this.crew[c] = Math.max(this.crew[c] || 0, p);
    }
    return this;
  }
  variance(x) { const z = fwd(this.L, x); return dot(z, z); }

  // How appealing show i is. mood is a list of MOODS keys.
  parts(i, mood = []) {
    const o = this.shows[i], x = this.X[i];
    let up = 0, down = 0;
    for (const [j, p] of this.rated) if (j !== i) { const v = this.like(i, j) ** 2 * p; if (p > 0) up = Math.max(up, v) + .12 * Math.min(up, v); else down = Math.min(down, v); }
    let people = 0;
    for (const c of o.cast) if (this.fav.includes(c)) people += .55; else if (this.cast[c]) people += .1 * this.cast[c];
    for (const c of o.cr) if (this.fav.includes(c)) people += .6; else if (this.crew[c]) people += .35 * this.crew[c];
    let m = 0;
    for (const k of mood) for (const d in MOODS[k].d) m += MOODS[k].d[d] * x[2 + DIALS.findIndex(y => y.k === d)];
    return { taste: dot(this.w, x), near: 1.5 * (up + down), people: Math.min(people, 1), mood: mood.length ? .75 * m / mood.length : 0 };
  }
  score(i, mood) { const p = this.parts(i, mood); return p.taste + p.near + p.people + p.mood; }
  match(i, mood) { return Math.round(100 * Math.min(.99, Math.max(.01, sig(this.score(i, mood) * .72)))); }

  // Ordered picks. vary > 0 trades a little fit for variety so the list isn't ten versions of one show.
  rank(ids, { mood = [], vary = 0, n = ids.length } = {}) {
    const pool = ids.map(id => this.ix.get(id)).map(i => ({ i, s: this.score(i, mood), top: 0 })).sort((a, b) => b.s - a.s);
    if (!vary) return pool.slice(0, n).map(p => this.shows[p.i]);
    const out = [], rest = pool.slice(0, Math.max(60, n * 4));
    while (out.length < n && rest.length) {
      let b = 0, bs = -1e9;
      rest.forEach((p, k) => { const v = p.s - vary * p.top; if (v > bs) { bs = v; b = k; } });
      const [p] = rest.splice(b, 1); out.push(this.shows[p.i]);
      for (const r of rest) r.top = Math.max(r.top, this.like(r.i, p.i));
    }
    return out;
  }

  // The pair whose answer should teach the model most, among shows still worth recommending.
  nextPair(ids, { mood = [], asked = [], rand = Math.random } = {}) {
    const cand = ids.map(id => this.ix.get(id)).map(i => ({ i, s: this.score(i, mood), z: fwd(this.L, this.X[i]) })).sort((a, b) => b.s - a.s);
    const pool = cand.slice(0, Math.min(70, Math.max(14, Math.ceil(cand.length * .6))));
    const used = {}; const seen = new Set();
    for (const [a, b] of asked) { used[a] = (used[a] || 0) + 1; used[b] = (used[b] || 0) + 1; seen.add(a + b); seen.add(b + a); }
    const K = Math.sqrt(Math.PI / 8), C = Math.sqrt(Math.PI * Math.LN2 / 2);
    const Hb = p => -(p * Math.log2(p) + (1 - p) * Math.log2(1 - p));
    let best = null, bv = -1;
    for (let a = 0; a < pool.length; a++) for (let b = a + 1; b < pool.length; b++) {
      const A = pool[a], B = pool[b], ia = this.shows[A.i].id, ib = this.shows[B.i].id;
      if (seen.has(ia + ib)) continue;
      let v = 0; for (let k = 0; k < this.P; k++) v += (A.z[k] - B.z[k]) ** 2;
      const mu = (A.s - B.s) * K, s2 = v * K * K;
      const p = Math.min(.999, Math.max(.001, sig(mu / K / Math.sqrt(1 + Math.PI * v / 8))));
      const info = Hb(p) - C / Math.sqrt(s2 + C * C) * Math.exp(-mu * mu / (2 * (s2 + C * C)));
      const val = info * (.45 + sig((A.s + B.s) / 2)) / (1 + .8 * ((used[ia] || 0) + (used[ib] || 0))) * (.94 + .12 * rand());
      if (val > bv) { bv = val; best = [this.shows[A.i], this.shows[B.i]]; }
    }
    return best;
  }

  // Well-known shows that would tell us most, for "have you seen these?"
  ask(ids, n = 12) {
    const out = [], pool = ids.map(id => this.ix.get(id)).map(i => ({ i, v: Math.log10(this.shows[i].v + 1) ** 3 * Math.sqrt(this.variance(this.X[i])), top: 0 }));
    while (out.length < n && pool.length) {
      let b = 0; pool.forEach((p, k) => { if (p.v * (1 - p.top) > pool[b].v * (1 - pool[b].top)) b = k; });
      const [p] = pool.splice(b, 1); out.push(this.shows[p.i]); for (const r of pool) r.top = Math.max(r.top, .9 * this.like(r.i, p.i));
    }
    return out;
  }

  // 0 to 1: share of the starting uncertainty about dials and interests that has been removed.
  confidence() {
    let a = 0, b = 0;
    for (let i = 0; i < this.X.length; i += 3) { const x = this.X[i].slice(); x[0] = x[1] = 0; a += this.variance(x); for (let k = 2; k < this.P; k++) b += x[k] * x[k] / this.lam[k]; }
    return Math.max(0, 1 - Math.sqrt(a / b)) ** .8;
  }
  // -1 to 1 per dial, with certainty, for the taste profile.
  profile() {
    return DIALS.map((d, j) => { const e = new Float64Array(this.P); e[2 + j] = 1; const sd = Math.sqrt(this.variance(e)); return { ...d, v: Math.max(-1, Math.min(1, this.w[2 + j] * 2.2)), sure: Math.max(0, 1 - sd / .38) }; });
  }
  interests(n = 8) {
    // Tags that only repeat a dial are left out, so the two lists can't contradict the dials.
    const dup = new Set(['Slow burn', 'Fast-paced', 'Bleak', 'Feel-good', 'Romance', 'Female lead', 'g:Comedy']);
    const r = this.names.map((k, i) => [k, this.w[i]]).slice(12).filter(x => !dup.has(x[0])).map(([k, v]) => [k.replace('g:', ''), v]).sort((a, b) => b[1] - a[1]);
    return { up: r.slice(0, n).filter(x => x[1] > .1).map(x => x[0]), down: r.slice(-n).reverse().filter(x => x[1] < -.1).map(x => x[0]) };
  }

  // Plain reasons, strongest first, and one honest caution.
  why(i, mood = []) {
    const o = this.shows[i], x = this.X[i], out = [];
    const fav = [...o.cast, ...o.cr].filter(c => this.fav.includes(c));
    if (fav.length) out.push(`Has ${list(uniq(fav).slice(0, 2))}, ${fav.length > 1 ? 'some' : 'one'} of your favourites`);
    const near = this.rated.filter(r => r[0] !== i && r[1] > 0).map(([j, p]) => [this.like(i, j) * (.6 + .4 * p), j]).sort((a, b) => b[0] - a[0]).filter(r => r[0] > .3).slice(0, 2).map(r => this.shows[r[1]]);
    for (const c of o.cr) { const s = this.rated.find(([j, p]) => p > 0 && j !== i && this.shows[j].cr.includes(c)); if (s && !fav.includes(c)) { out.push(`${c} also made ${this.shows[s[0]].t}, which you ${this.marks[this.shows[s[0]].id]}`); break; } }
    if (near.length) out.push('Close in spirit to ' + list(near.map(s => s.t)));
    const c = this.names.map((k, j) => [j, this.w[j] * x[j]]).slice(2);
    const word = j => j < 12 ? (x[j] > 0 ? DIALS[j - 2].hi : DIALS[j - 2].lo) : x[j] > 0 ? this.names[j].replace('g:', '').toLowerCase().replace('lgbtq+', 'LGBTQ+') : null;
    const good = c.filter(r => r[1] > .07 && (r[0] >= 12 ? x[r[0]] > 0 : Math.abs(x[r[0]]) > .5)).sort((a, b) => b[1] - a[1]).map(r => word(r[0])).filter(Boolean);
    if (this.evidence > 2 && good.length) out.push('Fits your taste: ' + uniq(good).slice(0, 3).join(', '));
    const bad = c.filter(r => r[1] < -.14 && r[0] < 12 && Math.abs(x[r[0]]) > .7).sort((a, b) => a[1] - b[1]).map(r => word(r[0])).filter(Boolean)[0];
    const wm = mood.map(k => MOODS[k]).filter(m => Object.keys(m.d).reduce((a, d) => a + m.d[d] * x[2 + DIALS.findIndex(y => y.k === d)], 0) > .8).map(m => m.t.toLowerCase());
    if (wm.length) out.push('Suits tonight: ' + list(wm));
    return { good: out, but: this.evidence > 4 && bad ? `One doubt: it’s ${bad}` : '' };
  }
}
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);
function chol(A) { const n = A.length, L = Array.from({ length: n }, () => new Float64Array(n)); for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) { let s = A[i][j]; for (let k = 0; k < j; k++) s -= L[i][k] * L[j][k]; L[i][j] = i === j ? Math.sqrt(Math.max(s, 1e-12)) : s / L[j][j]; } return L; }
function fwd(L, b) { const n = L.length, y = new Float64Array(n); for (let i = 0; i < n; i++) { let s = b[i]; for (let k = 0; k < i; k++) s -= L[i][k] * y[k]; y[i] = s / L[i][i]; } return y; }
function solve(L, b) { const n = L.length, y = fwd(L, b), x = new Float64Array(n); for (let i = n - 1; i >= 0; i--) { let s = y[i]; for (let k = i + 1; k < n; k++) s -= L[k][i] * x[k]; x[i] = s / L[i][i]; } return x; }

// ---- Scores -------------------------------------------------------------------------------
export const PLATFORMS = ['IMDb', 'RT critics', 'RT audience', 'Metacritic critics', 'Metacritic users', 'TVmaze'];
const MU = [82.4, 87.3, 84.5, 71.8, 78.3, 79.2];
// Weighted average. A missing platform is estimated from how far the show sits above or below the norm elsewhere.
export function rescore(shows, w) {
  const W = w.reduce((a, b) => a + b, 0) || 1, av = a => { a = a.filter(x => x != null); return a.length ? Math.round(a.reduce((x, y) => x + y) / a.length) : null; };
  for (const o of shows) {
    let n = 0, d = 0; o.miss = [];
    o.s.forEach((v, i) => { if (!w[i]) return; if (v == null) o.miss.push(PLATFORMS[i]); else { d += (v - MU[i]) * w[i]; n += w[i]; } });
    o.sc = o.s.reduce((a, v, i) => a + w[i] * (v ?? MU[i] + d / (n + 1)), 0) / W;
    o.cr2 = av([o.s[1], o.s[3]]); o.au = av([o.s[0], o.s[2], o.s[4]]);
  }
  [...shows].sort((a, b) => b.sc - a.sc || b.s[0] - a.s[0]).forEach((o, i, a) => { o.ix = i + 1; o.rk = i && Math.abs(a[i - 1].sc - o.sc) < .005 ? a[i - 1].rk : i + 1; });
  return shows;
}
