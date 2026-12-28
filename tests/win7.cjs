/* Wydanie dla starszych Windows: Electron 22 (32 bity w Windows), zapytania sieciowe bez net.fetch i dyktafon bez silnika mowy.
   Uruchamianie: cd desktop && <electron 22> ../tests/win7.cjs */
const { app } = require('electron'), http = require('http'), assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'notatnik7-')));
process.on('unhandledRejection', (e) => { console.error(e); process.exit(1); });
setTimeout(() => { console.error('Za długo'); process.exit(1); }, 90000);
const main = require('../desktop/main.js'), F = require('../desktop/starsze.js'), wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  assert.equal(parseInt(process.versions.electron, 10), 22); if (process.platform === 'win32') assert.equal(process.arch, 'ia32');
  await app.whenReady(); assert.equal(F, F.old);
  const srv = http.createServer((q, s) => { if (q.url === '/dalej') { s.writeHead(302, { location: '/' }); return s.end(); } if (q.url === '/cisza') return; const c = []; q.on('data', (d) => c.push(d)); q.on('end', () => { s.writeHead(q.url === '/brak' ? 404 : 200); s.end(JSON.stringify({ m: q.method, h: q.headers['x-proba'], b: Buffer.concat(c).toString() })); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const U = 'http://127.0.0.1:' + srv.address().port;
  const a = await F(U + '/', { method: 'POST', headers: { 'X-Proba': 'tak' }, body: 'zażółć', redirect: 'error', signal: AbortSignal.timeout(9000) }); assert.equal(a.status, 200); assert.deepEqual(JSON.parse(await a.text()), { m: 'POST', h: 'tak', b: 'zażółć' });
  const b = await F(U + '/brak', {}); assert.equal(b.status, 404); assert.equal(b.ok, false);
  await assert.rejects(F(U + '/dalej', { redirect: 'error' })); assert.equal((await F(U + '/dalej', {})).status, 200);
  await assert.rejects(F(U + '/cisza', { signal: AbortSignal.timeout(500) })); srv.close();
  for (let i = 0; i < 60 && !(main.win() && !main.win().webContents.isLoading()); i++) await wait(300); await wait(1500);
  const js = (c) => main.win().webContents.executeJavaScript(c), errs = [];
  main.win().webContents.on('console-message', (e, l, m) => { if (l > 2) errs.push(m); });
  assert.equal(await js('window.paker.voice.engine'), false); assert.equal(await js("typeof window.PakerNotesView"), 'object');
  assert.equal(await js('window.paker.notes.all().then((s) => Array.isArray(s.notes))'), true);
  await js('window.pakerSpeak()'); await wait(700); assert.equal(await js("!!document.querySelector('.vbox')"), true, 'okno „Powiedz”'); assert.equal(await js("!!document.querySelector('.vbox .vmodel')"), false, 'bez pobierania silnika mowy');
  if (process.env.OBRAZ) fs.writeFileSync(process.env.OBRAZ, (await main.win().webContents.capturePage()).toPNG());
  assert.deepEqual(errs, []); console.log('Wydanie dla starszych Windows: OK'); app.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
