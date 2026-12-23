/* Zbudowany program: pobiera składniki tym samym adresem co program, sprawdza sumy i rozpoznaje polskie zdanie (głos z syntezatora).
   Uruchamianie: node tests/silnik.cjs <folder resources zbudowanego programu> */
const fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto'), zlib = require('zlib'), assert = require('assert');
const M = require('../shared/voice-models.js'), V = require('../shared/voice-core.js'), worker = path.resolve(process.argv[2], 'app.asar.unpacked', 'voice-worker.js');
(async () => {
  const dir = process.env.MODELS || fs.mkdtempSync(path.join(os.tmpdir(), 'glos-'));
  if (!process.env.MODELS) for (const f of M.FILES) { const r = await fetch(M.URL + f.name + '.gz'); assert.equal(r.status, 200, f.name); const b = zlib.gunzipSync(Buffer.from(await r.arrayBuffer())); assert.equal(b.length, f.size); assert.equal(crypto.createHash('sha256').update(b).digest('hex'), f.sha); fs.writeFileSync(path.join(dir, f.name), b); }
  const run = (people) => require(worker).recognize({ wav: path.join(__dirname, 'zakupy.wav'), models: dir, people }, () => {}), text = run(-1).map((p) => p.text).join(' '), r = V.parse(text, 'pl', Date.now(), { shop: 'Lista zakupów' });
  console.log(text); assert.equal(r.kind, 'list'); assert.deepEqual(r.items.slice(0, 2), ['Mleko', 'Chleb']); assert.equal(run(2).every((p) => Number.isInteger(p.who)), true); console.log('Silnik mowy w zbudowanym programie: OK');
})().catch((e) => { console.error(e); process.exit(1); });
