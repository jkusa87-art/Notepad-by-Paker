/* Głos w programie na komputer: nagrania w folderze danych programu, pobieranie składników i rozpoznawanie w osobnym procesie.
   Dźwięk nigdy nie wychodzi z komputera; z internetu pobierane są tylko składniki, po zgodzie użytkownika, i sprawdzane sumą SHA-256. */
const { app, dialog, ipcMain, net, utilityProcess } = require('electron');
const path = require('path'), fs = require('fs'), crypto = require('crypto'), zlib = require('zlib');
const { pathToFileURL } = require('url'), { Readable, Transform } = require('stream'), { pipeline } = require('stream/promises');
const M = require('./app/voice-models.js'), V = require('./app/voice-core.js');

module.exports = function start(trusted, getMain) {
  const base = app.getPath('userData'), recDir = path.join(base, 'recordings'), modDir = path.join(base, 'voice', M.TAG);
  const okId = (v) => typeof v === 'string' && /^[a-z0-9-]{1,40}$/i.test(v), file = (id) => path.join(recDir, id + '.wav');
  const send = (e) => { const w = getMain(); if (w && !w.isDestroyed()) w.webContents.send('voice:event', e); };
  const size = (f) => { try { return fs.statSync(f).size; } catch (e) { return 0; } };

  /* ===== nagrania ===== */
  const head = (f, bytes) => { const fd = fs.openSync(f, 'r+'); try { fs.writeSync(fd, Buffer.from(V.wavHead(bytes)), 0, 44, 0); } finally { fs.closeSync(fd); } };
  let current = '';
  const begin = (id) => { fs.mkdirSync(recDir, { recursive: true }); fs.writeFileSync(file(id), Buffer.from(V.wavHead(0))); current = id; };
  const append = (id, data) => { if (id !== current || !(data instanceof Uint8Array) || data.length > 4e6) return false; try { fs.appendFileSync(file(id), data); return true; } catch (e) { return false; } };
  const end = (id) => { if (current === id) current = ''; const n = size(file(id)); if (n >= 44) head(file(id), n - 44); };
  const length = (id) => Math.max(0, size(file(id)) - 44) / 2 / V.RATE;
  const remove = (id) => { fs.rmSync(file(id), { force: true }); };
  /* tylko pliki, do których nie ma już notatki; świeże zostawiamy, bo „Cofnij” może ją przywrócić */
  const sweep = (ids) => { const keep = new Set(ids); let l = []; try { l = fs.readdirSync(recDir); } catch (e) { return; } for (const f of l) { const id = f.replace(/\.wav$/, ''); if (/\.wav$/.test(f) && okId(id) && !keep.has(id) && id !== current && Date.now() - fs.statSync(path.join(recDir, f)).mtimeMs > 60000) remove(id); } };

  /* ===== składniki ===== */
  const total = M.FILES.reduce((a, f) => a + f.size, 0), have = () => M.FILES.every((f) => size(path.join(modDir, f.name)) === f.size);
  let dl = null, err = '';
  const state = () => ({ ready: !dl && have(), busy: !!dl, got: dl ? dl.got : 0, total, err });
  async function download() {
    if (dl || have()) return; err = ''; const me = (dl = { got: 0, stop: new AbortController() }); let told = 0; const step = () => { if (Date.now() - told > 300) { told = Date.now(); send({ type: 'model' }); } }; send({ type: 'model' });
    try {
      fs.mkdirSync(modDir, { recursive: true }); const disk = fs.statfsSync(modDir); if (disk.bavail * disk.bsize < 1.3e9) throw new Error('space');
      for (const f of M.FILES) {
        const to = path.join(modDir, f.name); if (size(to) === f.size) { me.got += f.size; step(); continue; }
        const r = await net.fetch(M.URL + f.name + '.gz', { signal: me.stop.signal, cache: 'no-store' }); if (!r.ok || !r.body) throw new Error('http ' + r.status);
        const sum = crypto.createHash('sha256'); let n = 0;
        const check = new Transform({ transform(c, e, cb) { n += c.length; if (n > f.size) return cb(new Error('size')); sum.update(c); me.got += c.length; step(); cb(null, c); } });
        await pipeline(Readable.fromWeb(r.body), zlib.createGunzip(), check, fs.createWriteStream(to + '.part'), { signal: me.stop.signal });
        if (n !== f.size || sum.digest('hex') !== f.sha) throw new Error('checksum'); fs.renameSync(to + '.part', to);
      }
    } catch (e) { if (!me.stop.signal.aborted) err = e.message === 'space' ? 'space' : 'net'; }
    try { for (const f of fs.readdirSync(modDir)) if (f.endsWith('.part')) fs.rmSync(path.join(modDir, f), { force: true }); } catch (e) { /* nie ma folderu */ }
    dl = null; send({ type: 'model' });
  }
  const drop = () => { if (dl || child) return; fs.rmSync(modDir, { recursive: true, force: true }); send({ type: 'model' }); };

  /* ===== rozpoznawanie: jedno na raz, w osobnym procesie, który potem oddaje pamięć ===== */
  let child = null; const queue = [];
  function run(id, people) { queue.push({ id, people }); if (!child) next(); }
  function next() {
    const j = queue.shift(); if (!j) return; const fail = (m) => { send({ type: 'text', id: j.id, err: m }); setImmediate(next); };
    if (!have()) return fail('model'); if (length(j.id) < 0.3) { send({ type: 'text', id: j.id, parts: [] }); setImmediate(next); return; }
    let done = false; const unpacked = (p) => p.replace(/app\.asar(?=[\\/])/, 'app.asar.unpacked'), env = Object.assign({}, process.env);
    if (process.platform === 'linux') env.LD_LIBRARY_PATH = [unpacked(path.join(__dirname, 'node_modules', 'sherpa-onnx-linux-' + process.arch)), env.LD_LIBRARY_PATH].filter(Boolean).join(':');
    const c = (child = utilityProcess.fork(unpacked(path.join(__dirname, 'voice-worker.js')), [], { env, serviceName: 'Notepad speech' }));
    const finish = (e) => { if (done) return; done = true; child = null; send(Object.assign({ type: 'text', id: j.id }, e)); try { c.kill(); } catch (x) { /* już zakończony */ } setImmediate(next); };
    c.on('message', (m) => { if (m.progress != null) send({ type: 'progress', id: j.id, part: m.progress }); else finish(m.err ? { err: m.err } : { parts: m.parts }); });
    c.on('exit', () => finish({ err: 'engine' })); c.postMessage({ wav: file(j.id), models: modDir, people: j.people });
  }

  const on = (name, fn) => ipcMain.handle('voice:' + name, (e, ...a) => (trusted(e) ? fn(...a) : null)), withId = (fn) => (id, ...a) => (okId(id) ? fn(id, ...a) : null);
  on('state', state); on('download', () => { download(); }); on('cancel', () => { if (dl) dl.stop.abort(); }); on('drop', drop);
  on('begin', withId(begin)); on('append', withId(append)); on('end', withId(end)); on('length', withId(length)); on('remove', withId(remove)); on('url', withId((id) => pathToFileURL(file(id)).href + '?' + Date.now()));
  on('sweep', (ids) => { if (Array.isArray(ids)) sweep(ids.filter(okId)); });
  on('save', withId(async (id, name) => {
    if (typeof name !== 'string' || !/^[^\\/:*?"<>|\u0000-\u001f]{1,80}\.wav$/.test(name) || !size(file(id))) return false;
    const r = await dialog.showSaveDialog(getMain(), { defaultPath: path.join(app.getPath('documents'), name), filters: [{ name: 'WAV', extensions: ['wav'] }] }); if (r.canceled || !r.filePath) return false;
    await fs.promises.copyFile(file(id), /\.wav$/i.test(r.filePath) ? r.filePath : r.filePath + '.wav'); return true;
  }));
  on('run', withId((id, people) => { if ([-1, 0, 2, 3, 4].includes(people)) run(id, people); }));
  app.on('before-quit', () => { if (dl) dl.stop.abort(); if (current) end(current); if (child) child.kill(); });
  return { state, run, begin, append, end, length, sweep, modDir, recDir };
};
