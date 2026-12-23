/* Notatki: wspólna logika (komputer, Android, przeglądarka) – karteczki, listy, przypomnienia i łączenie zmian z kilku urządzeń. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PakerNotes = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const COLORS = ['yellow', 'green', 'blue', 'pink', 'violet', 'orange', 'gray'];
  const REPEATS = ['', 'day', 'week', 'month'];
  const DAY = 86400000;
  const uid = () => { const b = new Uint8Array(9); crypto.getRandomValues(b); return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join(''); };
  const isId = (v) => typeof v === 'string' && /^[a-z0-9-]{1,40}$/i.test(v);
  const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
  const time = (v) => (Number.isFinite(v) && v > 0 && v < 8e15 ? Math.floor(v) : 0);

  /* Każda zmiana ma czas `u`. Pozycje listy mają własny czas, więc odhaczenie na telefonie i dopisanie na laptopie się nie gryzą.
     Skreślone na dobre notatki i pozycje zostają jako krótkie znaczniki `del`, żeby inne urządzenie ich nie przywróciło. */
  function cleanItem(i) {
    if (!i || !isId(i.id)) return null;
    return i.del ? { id: i.id, u: time(i.u), del: 1 } : { id: i.id, t: str(i.t, 500), done: !!i.done, u: time(i.u) };
  }
  /* nagrania: tu tylko opis (długość w sekundach); sam dźwięk zostaje na urządzeniu, na którym powstał */
  function cleanRec(r) { return !r || !isId(r.id) ? null : r.del ? { id: r.id, u: time(r.u), del: 1 } : { id: r.id, d: Number.isFinite(r.d) && r.d > 0 && r.d < 1e6 ? r.d : 0, u: time(r.u) }; }
  function clean(n) {
    if (!n || !isId(n.id)) return null;
    if (n.del) return { id: n.id, u: time(n.u), del: 1 };
    const seen = new Set(), items = [];
    for (const i of Array.isArray(n.items) ? n.items.slice(0, 2000) : []) { const c = cleanItem(i); if (c && !seen.has(c.id)) { seen.add(c.id); items.push(c); } }
    const recs = new Map(); for (const r of Array.isArray(n.recs) ? n.recs.slice(0, 200) : []) { const c = cleanRec(r); if (c && !recs.has(c.id)) recs.set(c.id, c); }
    return { id: n.id, title: str(n.title, 200), body: str(n.body, 200000), list: !!n.list, items, color: COLORS.includes(n.color) ? n.color : 'yellow', top: !!n.top,
      due: time(n.due), rep: REPEATS.includes(n.rep) ? n.rep : '', dom: n.dom >= 1 && n.dom <= 31 ? n.dom | 0 : 0, c: time(n.c), u: time(n.u), ...(recs.size ? { recs: [...recs.values()] } : {}) };
  }
  function create(o, now) { now = now || Date.now(); return clean(Object.assign({ id: uid(), c: now, u: now }, o)); }
  const item = (t, now) => ({ id: uid(), t: String(t || ''), done: false, u: now || Date.now() });
  /* nowszy wygrywa; przy równym czasie wynik zależy tylko od treści, więc na każdym urządzeniu wychodzi to samo */
  const newer = (a, b) => (a.u !== b.u ? (a.u > b.u ? a : b) : !!a.del !== !!b.del ? (a.del ? a : b) : JSON.stringify(a) >= JSON.stringify(b) ? a : b);
  function mergeNote(a, b) {
    if (!a) return b; if (!b) return a;
    const w = newer(a, b); if (w.del) return w;
    const l = w === a ? b : a; if (l.del) return w;
    const other = new Map(l.items.map((i) => [i.id, i])), items = [];
    for (const i of w.items) { const o = other.get(i.id); items.push(o ? newer(i, o) : i); other.delete(i.id); }
    for (const i of other.values()) items.push(i);
    const was = new Map((l.recs || []).map((r) => [r.id, r])), recs = []; // starsza wersja programu nie zna nagrań i je pomija – tu wracają
    for (const r of w.recs || []) { const o = was.get(r.id); recs.push(o ? newer(r, o) : r); was.delete(r.id); }
    for (const r of was.values()) recs.push(r);
    return Object.assign({}, w, { items }, recs.length ? { recs } : {});
  }
  function merge(a, b) {
    const m = new Map();
    for (const list of [a, b]) for (const raw of Array.isArray(list) ? list : []) { const n = clean(raw); if (n) m.set(n.id, mergeNote(m.get(n.id), n)); }
    return [...m.values()].sort((x, y) => (x.id < y.id ? -1 : 1));
  }
  const alive = (list) => list.filter((n) => !n.del);
  const recs = (n) => (n.recs || []).filter((r) => !r.del);
  const items = (n) => n.items.filter((i) => !i.del);
  function sorted(list) { return alive(list).sort((a, b) => (b.top - a.top) || (b.c - a.c) || (a.id < b.id ? -1 : 1)); }
  function matches(n, q, kind, lang) {
    if (kind === 'list' && !n.list) return false;
    if (kind === 'due' && !n.due) return false;
    if (!q) return true;
    const f = (s) => String(s).toLocaleLowerCase(lang).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l');
    const hay = f(n.title + '\n' + n.body + '\n' + items(n).map((i) => i.t).join('\n'));
    return f(q).split(/\s+/).every((w) => hay.includes(w));
  }

  /* ===== przypomnienia ===== */
  function next(due, rep, dom) {
    const d = new Date(due);
    if (rep === 'day') d.setDate(d.getDate() + 1);
    else if (rep === 'week') d.setDate(d.getDate() + 7);
    else if (rep === 'month') { const want = dom || d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + 1); d.setDate(Math.min(want, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); }
    else return 0;
    return d.getTime();
  }
  /* pierwszy termin po `now` – po długiej przerwie program nie dzwoni po kolei za każdy opuszczony dzień */
  function nextAfter(n, now) { let t = n.due, k = 0; while (t && t <= now && k++ < 20000) t = next(t, n.rep, n.dom); return t; }
  /* najbliższe terminy notatki (dla alarmów systemu, które działają też przy zamkniętym programie) */
  function upcoming(n, now, max) {
    const out = []; let t = n.due > now ? n.due : nextAfter(n, now);
    while (t && out.length < (max || 1)) { out.push(t); t = next(t, n.rep, n.dom); }
    return out;
  }
  const label = (n) => n.title || (n.list ? items(n).filter((i) => !i.done).map((i) => i.t).filter(Boolean).slice(0, 3).join(', ') : n.body.trim().split('\n')[0].slice(0, 80));
  const summary = (n) => (n.list ? items(n).filter((i) => !i.done).map((i) => '• ' + i.t).join('\n') : n.body).slice(0, 400);
  const asText = (n) => [n.title, n.list ? items(n).map((i) => (i.done ? '[x] ' : '[ ] ') + i.t).join('\n') : n.body].filter(Boolean).join('\n\n');
  function toList(n, now) { return Object.assign({}, n, { list: true, body: '', items: n.items.concat(n.body.split('\n').map((s) => s.replace(/^\s*(?:[-*•]|\[[ xX]?\])\s*/, '').trim()).filter(Boolean).map((t) => item(t, now))) }); }
  function toText(n, now) { return Object.assign({}, n, { list: false, body: items(n).map((i) => i.t).join('\n'), items: n.items.map((i) => (i.del ? i : { id: i.id, u: now, del: 1 })) }); }
  return { COLORS, REPEATS, DAY, uid, clean, create, item, merge, mergeNote, alive, items, recs, sorted, matches, next, nextAfter, upcoming, label, summary, asText, toList, toText };
});
