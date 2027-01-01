// Saves everything in this browser. When the page runs as a Claude artifact it also syncs to the owner's private store.
const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const PREF = { w: [1, 1, 1, 1, 1, 0], fav: [], top: 250 };
export const MARKS = ['list', 'watching', 'loved', 'liked', 'ok', 'nope', 'skip', 'seen'];

export class Store extends EventTarget {
  constructor() {
    super();
    this.marks = get('nw-m', {}); this.pref = { ...PREF, ...get('nw-pref', {}) }; this.taste = { pairs: [], ...get('nw-t', {}) };
    this.ui = get('nw-ui', {}); this.pend = get('nw-p', {}); this.q = {}; this.status = 'Saved in this browser.';
    if (this.pref.top === 150) this.pref.top = 250;
  }
  m(id) { return this.marks[id]?.m; }
  mark(id, m) { const old = this.m(id); if (m) this.marks[id] = { m, at: Date.now() }; else delete this.marks[id]; put('nw-m', this.marks); this.send(id, this.marks[id] || null); return old; }
  savePref() { put('nw-pref', this.pref); this.later('prefs', () => ({ ...this.pref })); }
  addPair(a, b, r = 1) { this.taste.pairs = [...this.taste.pairs, [a, b, r]].slice(-400); this.saveTaste(); }
  saveTaste() { put('nw-t', this.taste); this.later('taste', () => ({ pairs: JSON.stringify(this.taste.pairs) })); }
  saveUi() { put('nw-ui', this.ui); }
  later(k, f) { this.pend[k] = 1; put('nw-p', this.pend); clearTimeout(this['t' + k]); this['t' + k] = setTimeout(() => this.send(k, f()), 600); }
  send(k, v) { this.pend[k] = 1; put('nw-p', this.pend); this.q[k] = (this.q[k] || Promise.resolve()).then(() => this.push(k, v)); }
  async push(k, v) {
    if (!this.db) return;
    try {
      const d = this.db.doc(`data/users/${this.uid}/${k}`); v ? await d.set(v) : await d.delete();
      if (k === 'prefs' || k === 'taste' || JSON.stringify(this.marks[k] || null) === JSON.stringify(v)) { delete this.pend[k]; put('nw-p', this.pend); }
      this.say('Saved privately to your Claude account.');
    } catch { this.say('Saved in this browser. The account copy will retry next time.'); }
  }
  say(t) { this.status = t; this.dispatchEvent(new Event('status')); }
  async connect(known) {
    if (!window.claude?.use) return;
    try {
      const u = await window.claude.use('user'), d = await window.claude.use('db'); if (!u || !d) return;
      this.uid = await u.id(); if (!this.uid) return; this.db = d;
      let first = true;
      d.collection('data/users/' + this.uid).onSnapshot(s => {
        if (s.metadata?.fromCache) return;
        const srv = {}; let p, t;
        s.docs.forEach(x => { const v = x.data(); if (x.id === 'prefs') p = v; else if (x.id === 'taste') t = v; else if (known.has(x.id) && MARKS.includes(v?.m)) srv[x.id] = { ...v }; });
        for (const k in this.pend) if (k !== 'prefs' && k !== 'taste') { if (this.marks[k]) srv[k] = this.marks[k]; else delete srv[k]; }
        const key = o => JSON.stringify(Object.keys(o).sort().map(k => [k, o[k].m])); let ch = key(srv) !== key(this.marks);
        this.marks = srv; put('nw-m', srv);
        if (p && !this.pend.prefs && p.w?.length === 6) { const n = { w: p.w.map(Number), fav: (p.fav || []).map(String), top: +p.top === 150 ? 250 : +p.top || 250 }; if (JSON.stringify(n) !== JSON.stringify({ w: this.pref.w, fav: this.pref.fav, top: this.pref.top })) { this.pref = n; put('nw-pref', n); ch = true; } }
        if (t && !this.pend.taste) { try { const n = cleanPairs(JSON.parse(t.pairs)); if (JSON.stringify(n) !== JSON.stringify(this.taste.pairs)) { this.taste.pairs = n; put('nw-t', this.taste); ch = true; } } catch {} }
        this.say('Saved privately to your Claude account.');
        if (ch) this.dispatchEvent(new Event('change'));
        if (first) { first = false; for (const k of Object.keys(this.pend)) this.send(k, k === 'prefs' ? { ...this.pref } : k === 'taste' ? { pairs: JSON.stringify(this.taste.pairs) } : this.marks[k] || null); }
      }, () => this.say('Saved in this browser only for now.'));
    } catch { this.say('Saved in this browser only for now.'); }
  }
  backup() { const m = {}; for (const k in this.marks) m[k] = this.marks[k].m; return 'NW1.' + btoa(unescape(encodeURIComponent(JSON.stringify({ m, p: this.pref, t: this.taste.pairs })))); }
  restore(code, known) {
    const s = code.trim(); if (!s.startsWith('NW1.')) throw 0;
    const d = JSON.parse(decodeURIComponent(escape(atob(s.slice(4))))); let n = 0;
    for (const id in d.m || {}) if (known.has(id) && MARKS.includes(d.m[id])) { this.mark(id, d.m[id]); n++; }
    if (d.p?.w?.length === 6) { this.pref = { w: d.p.w.map(v => Math.min(5, Math.max(0, +v || 0))), fav: (d.p.fav || []).map(String), top: +d.p.top || 250 }; this.savePref(); }
    this.taste.pairs = cleanPairs(d.t); this.saveTaste(); return n;
  }
  forget() { for (const id of Object.keys(this.marks)) this.mark(id, null); this.taste.pairs = []; this.saveTaste(); this.pref.fav = []; this.savePref(); }
}
const cleanPairs = a => Array.isArray(a) ? a.filter(p => Array.isArray(p) && typeof p[0] === 'string' && typeof p[1] === 'string').map(p => [p[0], p[1], +p[2] ? 1 : 0]).slice(-400) : [];
