// Łączenie zmian z dwóch urządzeń, terminy przypomnień i synchronizacja z udawanym Dyskiem Google.
Object.assign(require('../shared/notes-config.js'), { id: 'x', key: 'y' }); const assert = require('assert'), P = require('../shared/notes-core.js'), S = require('../shared/notes-sync.js');
const t = 1e12, base = P.create({ title: 'Zakupy', list: true, items: [P.item('masło', t), P.item('chleb', t)] }, t);
const phone = { ...base, u: t + 5, items: base.items.map((i, k) => (k ? i : { ...i, done: true, u: t + 5 })) }, laptop = { ...base, title: 'Zakupy sobota', u: t + 9, items: [...base.items, P.item('orzechy', t + 9)] };
for (const m of [P.merge([phone], [laptop])[0], P.merge([laptop], [phone])[0]]) { assert.equal(m.title, 'Zakupy sobota'); assert.equal(m.items.length, 3); assert.equal(m.items.find((i) => i.t === 'masło').done, true); }
assert.deepEqual(P.merge([phone], [laptop]), P.merge([laptop], [phone]));
const gone = { id: base.id, u: t + 20, del: 1 }; assert.equal(P.alive(P.merge([gone], [laptop])).length, 0);
assert.equal(P.merge([{ id: '../x' }, null, 5], []).length, 0);
{ // nagrania: opis przeżywa zmianę zrobioną w starszej wersji programu, a usunięcie wygrywa
  const n = P.create({ title: 'Wywiad', recs: [{ id: 'r1', d: 12.5, u: t }] }, t), old = Object.assign({}, n, { title: 'Wywiad 2', u: t + 5 }); delete old.recs;
  assert.equal(P.merge([n], [old])[0].title, 'Wywiad 2'); assert.equal(P.recs(P.merge([n], [old])[0])[0].d, 12.5);
  const gone = Object.assign({}, n, { u: t + 6, recs: [{ id: 'r1', u: t + 6, del: 1 }] }); assert.equal(P.recs(P.merge([gone], [n])[0]).length, 0); assert.equal(P.recs(P.merge([n], [gone])[0]).length, 0); assert(!('recs' in P.create({}, t)));
}
const d = (...a) => new Date(...a).getTime();
assert.equal(P.next(d(2027, 0, 31, 8), 'month', 31), d(2027, 1, 28, 8)); assert.equal(P.next(d(2027, 1, 28, 8), 'month', 31), d(2027, 2, 31, 8));
assert.equal(P.nextAfter({ due: d(2027, 0, 1, 8), rep: 'day', dom: 1 }, d(2027, 0, 10, 9)), d(2027, 0, 11, 8));
assert.deepEqual(P.upcoming({ due: d(2027, 0, 1, 8), rep: '' }, d(2027, 0, 2), 5), []);
assert(P.matches({ title: 'Żółty Łoś', body: '', items: [] }, 'zolty los', 'all', 'pl'));
(async () => {
  const drive = new Map(); let n = 0, fail = '';
  const http = async (m, url, h, body) => {
    const ok = (o) => ({ status: 200, text: JSON.stringify(o) });
    if (url.includes('/token')) return fail === 'grant' ? { status: 400, text: '{"error":"invalid_grant"}' } : ok({ access_token: 'a', expires_in: 3600 });
    assert.equal(h.Authorization, 'Bearer a'); if (fail === 'net') throw new Error('offline');
    const id = (url.match(/files\/([^?]+)/) || [])[1];
    if (m === 'GET' && id) return { status: 200, text: drive.get(id).body };
    if (m === 'GET') return ok({ files: [...drive].map(([id, f]) => ({ id, name: f.name, md5Checksum: 'm' + f.v, modifiedTime: new Date().toISOString() })) });
    if (m === 'PATCH') { const f = drive.get(id); f.body = body; f.v++; return ok({}); }
    if (m === 'POST') { const p = body.split('\r\n\r\n'); drive.set('f' + ++n, { name: JSON.parse(p[1].split('\r\n')[0]).name, body: p[2].split('\r\n--')[0], v: 1 }); return ok({}); }
    throw new Error(m + url);
  };
  const device = () => { const o = { state: { dev: P.uid(), rt: 'r' }, notes: [] }; o.sync = S.make({ http, load: () => ({ ...o.state }), save: (s) => { o.state = s; }, notes: () => o.notes, put: async (l) => { o.notes = P.merge(o.notes, l); } }); return o; };
  const a = device(), b = device(); a.notes = [base]; assert(await a.sync.sync()); assert(await b.sync.sync()); assert.equal(b.notes[0].title, 'Zakupy');
  a.notes = P.merge(a.notes, [laptop]); b.notes = P.merge(b.notes, [phone]); await Promise.all([a.sync.sync(), b.sync.sync()]); await a.sync.sync(); await b.sync.sync(); await a.sync.sync();
  assert.deepEqual(a.notes, b.notes); assert.equal(a.notes[0].items.length, 3); assert.equal(drive.size, 2);
  const v = [...drive.values()].map((f) => f.v).join(); await a.sync.sync(); await b.sync.sync(); assert.equal([...drive.values()].map((f) => f.v).join(), v, 'bez zmian nic nie wysyła');
  fail = 'net'; assert.equal(await a.sync.sync(), false); assert.equal(a.sync.state().err, 'net'); assert.equal(a.sync.state().on, true);
  const c = device(); fail = 'grant'; await c.sync.sync(); assert.equal(c.sync.state().expired, true); assert.equal(c.sync.state().on, false);
  console.log('Notatki i synchronizacja: OK');
})().catch((e) => { console.error(e); process.exit(1); });
