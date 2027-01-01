// Simulated viewers with a hidden taste answer the quiz. We then check how good the top pick really is for them.
// Simulation only: it shows the engine learns efficiently, not how happy real people will be.
import { readFileSync } from 'node:fs';
import { Engine, rescore } from '../js/engine.js';
const shows = rescore(JSON.parse(readFileSync(new URL('../data/shows.json', import.meta.url))), [1, 1, 1, 1, 1, 0]);
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const gau = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(2 * Math.PI * rnd());
const sig = x => 1 / (1 + Math.exp(-x)), N = +process.argv[2] || 60, ids = shows.map(s => s.id);
// Previous engine: overlap of interests with the three closest loved shows.
function old(marks, pool) {
  const F = o => new Set([...o.g.filter(x => x !== 'Drama'), ...o.k]), idf = {}; for (const o of shows) for (const f of F(o)) idf[f] = (idf[f] || 0) + 1; for (const f in idf) idf[f] = Math.log(shows.length / idf[f]);
  const nm = s => Math.sqrt([...s].reduce((a, f) => a + idf[f] ** 2, 0)) || 1, sim = (a, b) => { const A = F(a), B = F(b); return [...A].filter(f => B.has(f)).reduce((x, f) => x + idf[f] ** 2, 0) / nm(A) / nm(B); };
  const L = shows.filter(o => marks[o.id] === 'loved'), D = shows.filter(o => marks[o.id] === 'nope');
  return [...pool].sort((a, b) => S(b) - S(a)); function S(o) { const r = L.map(l => sim(o, l)).sort((a, b) => b - a).slice(0, 3); return (r.length ? r.reduce((a, b) => a + b) / r.length : 0) * 25 - .35 * 25 * Math.max(0, ...D.map(d => sim(o, d))) + o.sc; }
}
const res = { 'top-rated list': [], 'previous engine': [], 'new engine, ratings only': [], 'new engine, random pairs': [], 'new engine, full quiz': [] };
const E = new Engine(shows), E2 = new Engine(shows);
for (let u = 0; u < N; u++) {
  const w = E.lam.map((l, i) => i < 2 ? [0, .5][i] : 1.5 * gau() / Math.sqrt(l)), odd = shows.map(() => .8 * gau());
  const truth = shows.map((_, i) => E.X[i].reduce((a, v, k) => a + v * w[k], 0) + odd[i]);
  E.w = null; E.learn({}, []);
  const marks = {};
  for (const o of E.ask(ids, 12)) if (rnd() < .5) { const p = sig(truth[E.ix.get(o.id)] + .4 * gau()); marks[o.id] = p > .78 ? 'loved' : p > .55 ? 'liked' : p > .35 ? 'ok' : 'nope'; }
  const pool = shows.filter(o => !marks[o.id]), pid = pool.map(o => o.id), T = o => truth[E.ix.get(o.id)], all = pool.map(T).sort((a, b) => a - b);
  const pc = a => a.slice(0, 5).reduce((s, o) => s + all.filter(t => t < T(o)).length / all.length, 0) / 5 * 100;
  res['top-rated list'].push(pc([...pool].sort((a, b) => b.sc - a.sc))); res['previous engine'].push(pc(old(marks, pool)));
  E.learn(marks, []); res['new engine, ratings only'].push(pc(E.rank(pid)));
  const run = (e, pick) => { const P = []; for (let k = 0; k < 10; k++) { e.learn(marks, P); const [a, b] = pick(e, P); P.push(rnd() < sig(1.5 * (T(a) - T(b))) ? [a.id, b.id] : [b.id, a.id]); } e.learn(marks, P); return pc(e.rank(pid)); };
  E2.w = null; res['new engine, random pairs'].push(run(E2, () => { const a = pool[Math.floor(rnd() * pool.length)]; let b; do b = pool[Math.floor(rnd() * pool.length)]; while (b === a); return [a, b]; }));
  res['new engine, full quiz'].push(run(E, (e, P) => e.nextPair(pid, { asked: P, rand: rnd })));
}
console.log(`Average rank of the top 5 picks among everything unseen, ${N} simulated viewers (50 = random, 100 = perfect)`);
for (const k in res) console.log(k.padEnd(28), (res[k].reduce((a, b) => a + b) / N).toFixed(1));
