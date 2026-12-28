/* Notatki w programie na komputer: jeden magazyn dla wszystkich okien, karteczki na pulpicie, przypomnienia, zasobnik i synchronizacja. */
const { app, BrowserWindow, Menu, Tray, ipcMain, safeStorage, screen, shell, nativeImage } = require('electron');
const path = require('path'), fs = require('fs');
const { pathToFileURL } = require('url');
const P = require('./app/notes-core.js'), Sync = require('./app/notes-sync.js'), I = require('./app/i18n.js'), desk = require('./desk.js'), fetchNet = require('./starsze.js');

const NOTE_URL = pathToFileURL(path.join(__dirname, 'app', 'note.html')).href;
const LOGIN_NAME = 'NotepadByPaker';

module.exports = function start(getMain, openMain) {
  const dir = app.getPath('userData'), file = (n) => path.join(dir, n);
  function load(n, d) { for (const f of [file(n), file(n) + '.bak']) { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { /* następny */ } } return d; }
  function save(n, v) { // zapis przez plik tymczasowy, żeby zanik prądu nie zostawił połowy notatek
    fs.mkdirSync(dir, { recursive: true }); const f = file(n); fs.writeFileSync(f + '.tmp', JSON.stringify(v));
    try { fs.copyFileSync(f, f + '.bak'); } catch (e) { /* pierwszy zapis */ } fs.renameSync(f + '.tmp', f);
  }
  let notes = P.merge(load('notes.json', []), []), cfg = Object.assign({ pins: {}, fired: {}, snooze: {}, startup: null, tray: false, lang: '' }, load('notes-settings.json', {}));
  const saveCfg = () => save('notes-settings.json', cfg);
  const stickies = new Map(), rings = new Map(); let tray = null, quitting = false, saveTimer = null;
  const byId = (id) => notes.find((n) => n.id === id && !n.del);
  const T = (k) => I.translator(I.pick(cfg.lang, [app.getLocale()]))(k);

  function flush() { if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; save('notes.json', notes); } }
  const windows = () => [getMain(), ...stickies.values(), ...rings.values()].filter((w) => w && !w.isDestroyed());
  const snapshot = () => ({ notes, pins: Object.fromEntries(Object.keys(cfg.pins).map((k) => [k, true])), sync: sync.state() });
  function tell(except) { const s = snapshot(); for (const w of windows()) if (w.webContents !== except) w.webContents.send('notes:changed', s); }
  function put(list, from) {
    const m = P.merge(notes, list); if (JSON.stringify(m) === JSON.stringify(notes)) return;
    notes = m; clearTimeout(saveTimer); saveTimer = setTimeout(() => { saveTimer = null; save('notes.json', notes); }, 400);
    for (const id of Object.keys(cfg.pins)) if (!byId(id)) unpin(id);
    tell(from); plan(); clearTimeout(syncTimer); if (from !== undefined) syncTimer = setTimeout(syncNow, 2500);
  }

  /* ===== synchronizacja ===== */
  let syncTimer = null;
  const authFile = 'notes-sync.json';
  let syncData = (() => { const d = load(authFile, {}); try { if (d.enc) d.rt = safeStorage.decryptString(Buffer.from(d.enc, 'base64')); } catch (e) { d.rt = ''; } delete d.enc; return d; })();
  const sync = Sync.make({
    http: async (method, url, headers, body) => { const r = await fetchNet(url, { method, headers, body: body || undefined, redirect: 'error', signal: AbortSignal.timeout(40000) }); return { status: r.status, text: await r.text() }; },
    load: () => Object.assign({}, syncData),
    save: (s) => { syncData = Object.assign({}, s); const d = Object.assign({}, s); if (d.rt) { if (!safeStorage.isEncryptionAvailable()) d.rt = s.rt; else { d.enc = safeStorage.encryptString(s.rt).toString('base64'); delete d.rt; } } save(authFile, d); },
    notes: () => notes, put: async (l) => put(l) });
  async function syncNow() { if (!sync.state().on) return; const p = sync.sync(); tell(); await p; tell(); }
  setInterval(syncNow, 60000);

  /* ===== karteczki ===== */
  function spot(id) { // nowa karteczka: po prawej stronie pulpitu, jedna pod drugą
    const a = screen.getPrimaryDisplay().workArea, w = 270, h = 250, gap = 14, n = [...stickies.keys()].filter((k) => k !== id).length, rows = Math.max(1, Math.floor((a.height - gap) / (h + gap)));
    return { x: a.x + a.width - (w + gap) * (Math.floor(n / rows) % 3 + 1), y: a.y + gap + (n % rows) * (h + gap), width: w, height: h };
  }
  function visible(b) { return screen.getAllDisplays().some(({ workArea: a }) => b.x + b.width > a.x + 40 && b.x < a.x + a.width - 40 && b.y >= a.y - 10 && b.y < a.y + a.height - 40); }
  function guard(w) { w.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; }); w.webContents.on('will-navigate', (e) => e.preventDefault()); }
  function base(o) { return new BrowserWindow(Object.assign({ frame: false, skipTaskbar: true, show: false, maximizable: false, fullscreenable: false, icon: path.join(__dirname, 'icon.png'), webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true } }, o)); }
  function showSticky(id) {
    if (stickies.has(id) || !byId(id)) return;
    const c = cfg.pins[id], b = c.b && visible(c.b) ? c.b : spot(id), w = base(Object.assign({ minWidth: 180, minHeight: 120, minimizable: false, title: P.label(byId(id)) || T('Notatka') }, b)); stickies.set(id, w); guard(w);
    const level = () => { if (w.isDestroyed()) return; desk.attach(w, !c.top); w.setAlwaysOnTop(!!c.top); if (!c.top) desk.sink(w); };
    const keep = () => { if (!w.isDestroyed()) { c.b = w.getBounds(); saveCfg(); } };
    w.on('moved', keep); w.on('resized', keep); w.on('blur', () => { if (!c.top) desk.sink(w); });
    w.on('minimize', () => setImmediate(() => { if (!w.isDestroyed()) { w.restore(); level(); } }));
    w.on('closed', () => { stickies.delete(id); });
    w.loadFile(path.join(__dirname, 'app', 'note.html'), { query: { note: id, top: c.top ? '1' : '0' } });
    w.once('ready-to-show', () => { w.showInactive(); level(); }); w.levels = level;
  }
  function pin(id) { if (!byId(id)) return; if (!cfg.pins[id]) cfg.pins[id] = {}; saveCfg(); background(); showSticky(id); tell(); }
  function unpin(id) { delete cfg.pins[id]; saveCfg(); const w = stickies.get(id); if (w && !w.isDestroyed()) w.close(); tray_(); }

  /* ===== praca w tle ===== */
  const autostartFile = () => path.join(app.getPath('appData'), 'autostart', 'notepad-by-paker.desktop');
  function startup(on) {
    cfg.startup = on; saveCfg();
    if (process.platform === 'win32') app.setLoginItemSettings({ openAtLogin: on, name: LOGIN_NAME, args: ['--tray'] });
    else if (process.platform === 'linux') { try { const f = autostartFile(); if (on) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, `[Desktop Entry]\nType=Application\nName=Notepad by Paker\nExec="${process.env.APPIMAGE || process.execPath}" --tray\nTerminal=false\n`); } else fs.rmSync(f, { force: true }); } catch (e) { /* brak dostępu */ } }
  }
  function background() { if (cfg.startup === null) startup(true); if (!cfg.tray) { cfg.tray = true; saveCfg(); } tray_(); }
  const staying = () => cfg.tray;
  function tray_() {
    if (!staying()) { if (tray) { tray.destroy(); tray = null; } return; }
    if (!tray) { try { tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'icon.png')).resize({ width: 16, height: 16 })); tray.on('click', () => openMain()); } catch (e) { tray = null; return; } }
    tray.setToolTip(I.APP_NAMES[I.pick(cfg.lang, [app.getLocale()])]);
    tray.setContextMenu(Menu.buildFromTemplate([{ label: T('Otwórz…'), click: () => openMain() }, { label: T('Nowa notatka'), click: () => create({}) }, { label: T('Nowa lista'), click: () => create({ list: true }) }, { type: 'separator' }, { label: T('Zakończ'), click: () => { quitting = true; app.quit(); } }]));
  }
  function create(o) { const n = P.create(o); put([n], null); show(n.id); }
  function show(id) { openMain((w) => w.webContents.send('notes:open', id)); }

  /* ===== przypomnienia ===== */
  let alarm = null;
  function plan() { clearTimeout(alarm); alarm = setTimeout(check, 15000); } // co 15 s: działa też po uśpieniu i zmianie zegara
  function check() {
    const now = Date.now(), ringing = [], moved = []; let dirty = false;
    for (const n of P.alive(notes)) {
      if (cfg.snooze[n.id] && cfg.snooze[n.id] <= now) { delete cfg.snooze[n.id]; dirty = true; ringing.push(n.id); }
      if (!n.due || n.due > now) continue;
      if (cfg.fired[n.id] !== n.due) { cfg.fired[n.id] = n.due; dirty = true; ringing.push(n.id); }
      if (n.rep) moved.push(Object.assign({}, n, { due: P.nextAfter(n, now), u: Math.max(now, n.u + 1) }));
    }
    for (const id of Object.keys(cfg.fired)) if (!byId(id)) { delete cfg.fired[id]; dirty = true; }
    if (dirty) saveCfg(); if (moved.length) put(moved, null); for (const id of new Set(ringing)) ring(id); plan();
  }
  function ring(id) { // własne okienko nad zegarem – powiadomienia Windows bywają wyciszone
    const old = rings.get(id); if (old && !old.isDestroyed()) { old.show(); return; }
    const a = screen.getPrimaryDisplay().workArea, w = base({ width: 380, height: 220, x: a.x + a.width - 394, y: a.y + a.height - 234 * (rings.size % 3 + 1), resizable: false, alwaysOnTop: true, title: T('Przypomnienie') }); rings.set(id, w); guard(w);
    w.on('closed', () => rings.delete(id)); w.loadFile(path.join(__dirname, 'app', 'note.html'), { query: { ring: id } }); w.once('ready-to-show', () => { w.showInactive(); w.setAlwaysOnTop(true, 'pop-up-menu'); shell.beep(); });
  }

  /* ===== most dla okien programu ===== */
  const ours = (e) => { const w = windows().find((x) => x.webContents === e.sender); return !!w && e.senderFrame === e.sender.mainFrame && (w === getMain() || e.senderFrame.url.split('?')[0] === NOTE_URL); };
  const id_ = (v) => typeof v === 'string' && /^[a-z0-9-]{1,40}$/i.test(v);
  const on = (name, fn) => ipcMain.handle('notes:' + name, (e, ...a) => (ours(e) ? fn(e, ...a) : null));
  on('all', (e, lang) => { if (typeof lang === 'string' && I.NAMES[lang] && lang !== cfg.lang && e.sender === (getMain() || {}).webContents) { cfg.lang = lang; saveCfg(); tray_(); } return snapshot(); });
  on('put', (e, list) => { if (Array.isArray(list) && list.length <= 5000) put(list, e.sender); });
  on('pin', (e, id, v) => { if (id_(id)) { if (v) pin(id); else { unpin(id); tell(); } } return snapshot().pins; });
  on('top', (e, id, v) => { const c = id_(id) && cfg.pins[id]; if (!c) return; c.top = !!v; saveCfg(); const w = stickies.get(id); if (w) w.levels(); });
  on('show', (e, id) => { if (id_(id)) show(id); });
  on('snooze', (e, id, at) => { if (id_(id) && Number.isFinite(at)) { cfg.snooze[id] = at; saveCfg(); } });
  on('background', () => background());
  on('options', (e, o) => { if (o && typeof o.startup === 'boolean') startup(o.startup); if (o && typeof o.tray === 'boolean') { cfg.tray = o.tray; saveCfg(); tray_(); } return { startup: !!cfg.startup, tray: !!cfg.tray }; });
  let login = null;
  on('sync', async (e, what) => {
    if (what === 'state') return sync.state(); if (what === 'now') { await syncNow(); return true; } if (what === 'cancel') { sync.cancel(); return true; }
    if (what === 'logout') { await sync.logout(); tell(); return true; }
    if (what === 'login') return new Promise((ok) => { login = sync.start(ok).catch(() => { ok(null); return false; }); });
    if (what === 'wait') { const r = await (login || false); login = null; if (r) { background(); syncNow(); } return r; }
    return null;
  });

  /* przejęcie sterowania zamykaniem: okno znika, a karteczki i przypomnienia działają dalej */
  app.on('before-quit', () => { quitting = true; flush(); });
  for (const id of Object.keys(cfg.pins)) if (byId(id)) showSticky(id); else delete cfg.pins[id];
  if (process.platform === 'win32' && cfg.startup) startup(true); // po aktualizacji program może mieć inną ścieżkę
  tray_(); check(); syncNow();
  return { staying: () => staying() && !quitting, stickies, desk, pin, put, byId, all: () => notes };
};
