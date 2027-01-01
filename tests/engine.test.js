import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { Engine, rescore, AVOID, DIALS, MOODS } from '../js/engine.js';
import { art, palette } from '../js/art.js';
const load = () => rescore(JSON.parse(readFileSync(new URL('../data/shows.json', import.meta.url))), [1, 1, 1, 1, 1, 0]);
const S = load(), id = t => { const o = S.find(o => o.t === t); assert(o, t); return o.id; }, ids = S.map(o => o.id);
const E = (l, d = [], p = [], fav) => { const m = {}; l.forEach(t => m[id(t)] = 'loved'); d.forEach(t => m[id(t)] = 'nope'); return new Engine(S).learn(m, p, fav); };
test('data is complete', () => {
  assert(S.length >= 250); assert.equal(new Set(ids).size, S.length);
  for (const o of S) { assert.match(o.d, /^\d{10}$/, o.t); assert.match(o.e, /^[PWDXEAR]$/); assert(o.h && o.k.length && o.g.length && o.ep > 0 && o.hr > 0, o.t); assert.equal(o.s.length, 6); assert(o.s.slice(0, 5).filter(v => v != null).length >= 3, o.t); for (const [n] of o.nb) assert(ids.includes(n)); }
});
test('simple average matches the published chart', () => { const g = t => S.find(o => o.t === t).sc.toFixed(1); assert.equal(g('Breaking Bad'), '93.8'); assert.equal(g('The Sopranos'), '93.4'); assert.equal(g('Chernobyl'), '91.6'); });
test('loving dark crime ranks crime above sitcoms', () => { const e = E(['The Wire', 'Mindhunter'], ['Friends']); const r = e.rank(ids).map(o => o.t); assert(r.indexOf('The Shield') < r.indexOf('New Girl')); });
test('shared creators and favourites lift a show', () => {
  const a = E(['Firefly']), i = a.ix.get(id('Buffy the Vampire Slayer')); assert(a.parts(i).people > 0); assert(a.why(i).good.some(x => x.includes('Joss Whedon')));
  const j = a.ix.get(id('Broadchurch')), b = a.score(j); a.learn({ [id('Firefly')]: 'loved' }, [], ['Olivia Colman']); assert(a.score(j) > b);
});
test('a pick moves the chosen show up and the other down', () => { const e = new Engine(S), x = e.ix.get(id('Dark')), y = e.ix.get(id('Cheers')), g = e.score(x) - e.score(y); e.learn({}, [[id('Dark'), id('Cheers')]]); assert(e.score(x) - e.score(y) > g); });
test('confidence grows with answers', () => { const e = new Engine(S), P = []; const c0 = e.confidence(); for (let k = 0; k < 8; k++) { const [a, b] = e.nextPair(ids, { asked: P }); P.push([a.id, b.id]); e.learn({}, P); } assert(e.confidence() > c0 + .05); });
test('the quiz never repeats a pair and respects its pool', () => { const pool = S.filter(o => !AVOID.violent.f(o) && o.hr < 30).map(o => o.id), e = new Engine(S), P = [], seen = new Set(); for (let k = 0; k < 15; k++) { const r = e.nextPair(pool, { asked: P }); const key = r.map(o => o.id).sort().join(); assert(!seen.has(key)); seen.add(key); assert(r.every(o => pool.includes(o.id))); P.push(r.map(o => o.id)); } });
test('moods change tonight, not taste', () => { const e = E(['The Wire']), w = [...e.w]; const i = e.ix.get(id('The Good Place')); assert(e.score(i, ['laugh']) > e.score(i)); assert.deepEqual([...e.w], w); for (const m of Object.values(MOODS)) for (const k in m.d) assert(DIALS.some(d => d.k === k)); });
test('every show gets cover art with no broken numbers', () => { for (const o of S) { const a = art(o); assert(!/NaN|undefined/.test(a), o.t); assert(palette(o).every(c => /^#[0-9a-f]{6}$/.test(c))); } });
