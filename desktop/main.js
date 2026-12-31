const { app, BrowserWindow, ipcMain, Menu, shell, dialog, session } = require('electron');
require('./starsze.js'); // Electron 22 w wydaniu dla starszych Windows
require('./menu-pol.js'); // Wklej pod prawym przyciskiem
const path = require('path');
const saveDir = require('./paker-folder')('Notatnik', 'Notepad'); // Pulpit/Paker/<nazwa>, do zmiany w ustawieniach
const fs = require('fs');
const crypto = require('crypto');
const { pathToFileURL } = require('url');

const APP_URL = pathToFileURL(path.join(__dirname, 'app', 'index.html')).href;
let win = null, notes = null, voice = null;
const trusted = e => win && !win.isDestroyed() && e.sender === win.webContents && e.senderFrame === win.webContents.mainFrame && e.senderFrame.url === APP_URL;
const trustedWC = wc => win && !win.isDestroyed() && wc === win.webContents && wc.getURL() === APP_URL;

/* Pliki wybrane przez użytkownika w oknach dialogowych dostają krótkotrwały żeton; zapis „w to samo miejsce”
   jest możliwy wyłącznie dla żetonów, które wydał program (strona nigdy nie podaje ścieżki). */
const tokens = new Map();
function grant(p) { const t = crypto.randomBytes(12).toString('hex'); tokens.set(t, p); if (tokens.size > 200) tokens.delete(tokens.keys().next().value); return t; }
const BAD_EXT = /\.(exe|bat|cmd|com|msi|scr|ps1|vbs|lnk|dll|reg|jar|pif|hta|cpl)$/i;
const okName = n => typeof n === 'string' && n.length > 0 && n.length <= 100 && !/[\\/:*?"<>|\u0000-\u001f]/.test(n) && !/^[. ]|[. ]$/.test(n) && /\.[A-Za-z0-9]{1,8}$/.test(n) && !BAD_EXT.test(n);
function decodeB64(data, max) {
  if (typeof data !== 'string' || data.length > max * 1.4 + 8) return null;
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(data)) return null;
  const bytes = Buffer.from(data, 'base64');
  return bytes.length <= max ? bytes : null;
}
const MAX_SAVE = 64 * 1024 * 1024;

/* tytuł okna w języku systemu (14 języków, inaczej angielski) – strona i tak ustawia go po wybraniu języka */
function appTitle() {
  try { const I = require(path.join(__dirname, 'app', 'i18n.js')); return I.APP_NAMES[I.pick('', [app.getLocale()])]; }
  catch { return 'Notepad by Paker'; }
}

function openMain(then) {
  if (!win || win.isDestroyed()) { createWindow(); if (then) win.webContents.once('did-finish-load', () => setTimeout(() => then(win), 400)); return; }
  if (win.isMinimized()) win.restore(); win.show(); win.focus(); if (then) then(win);
}

function createWindow() {
  win = new BrowserWindow({
    width: 1180, height: 780, minWidth: 700, minHeight: 520, backgroundColor: '#0f1420',
    title: appTitle(), icon: path.join(__dirname, 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.loadFile(path.join(__dirname, 'app', 'index.html'));
  win.on('closed', () => { win = null; if (notes && !notes.staying()) app.quit(); });
  win.webContents.setWindowOpenHandler(({ url }) => { try { const u = new URL(url); if (['http:', 'https:'].includes(u.protocol) && u.hostname && !u.username && !u.password) shell.openExternal(u.href).catch(() => {}); } catch (e) { /* zły adres */ } return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (url !== APP_URL) e.preventDefault(); });
}

/* aktualizacja otwartego programu: karty i notatki są już w pamięci programu, trzeba je tylko od razu zapisać na dysku */
const reopenFile = () => path.join(app.getPath('userData'), 'wznow.json');
const reopen = () => { try { const at = JSON.parse(fs.readFileSync(reopenFile(), 'utf8')).at; fs.unlinkSync(reopenFile()); return Date.now() - at < 86400000; } catch (e) { return false; } };
async function saveWork() {
  const open = win && !win.isDestroyed();
  if (open && (await win.webContents.executeJavaScript('window.pakerZapiszPrace ? window.pakerZapiszPrace() : false')) !== true) return false;
  session.defaultSession.flushStorageData(); await new Promise((r) => setTimeout(r, 1000));
  if (open) fs.writeFileSync(reopenFile(), JSON.stringify({ at: Date.now() }));
  return true;
}

Menu.setApplicationMenu(null);
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => openMain());

  /* open({ filters:[{name,extensions}], multi, maxMB }) -> [{ name, token, data }] */
  ipcMain.handle('open', async (e, o) => {
    if (!trusted(e)) return [];
    o = o && typeof o === 'object' ? o : {};
    const filters = (Array.isArray(o.filters) ? o.filters : []).slice(0, 8).map(f => ({ name: String(f && f.name || '').slice(0, 60), extensions: (Array.isArray(f && f.extensions) ? f.extensions : []).filter(x => typeof x === 'string' && /^[A-Za-z0-9*]{1,10}$/.test(x)).slice(0, 40) })).filter(f => f.extensions.length);
    const max = Math.min(Math.max(+o.maxMB || 20, 1), 400) * 1024 * 1024;
    const r = await dialog.showOpenDialog(win, { properties: ['openFile'].concat(o.multi ? ['multiSelections'] : []), filters });
    if (r.canceled) return [];
    const out = [];
    for (const p of r.filePaths.slice(0, 50)) {
      try {
        const st = await fs.promises.stat(p);
        if (!st.isFile() || st.size > max) { out.push({ name: path.basename(p), tooBig: true }); continue; }
        out.push({ name: path.basename(p), token: grant(p), data: (await fs.promises.readFile(p)).toString('base64') });
      } catch (err) { out.push({ name: path.basename(p), error: true }); }
    }
    return out;
  });

  ipcMain.handle('saveAs', async (e, name, data) => {
    if (!trusted(e) || !okName(name)) return null;
    const bytes = decodeB64(data, MAX_SAVE); if (!bytes) return null;
    const ext = path.extname(name).slice(1);
    const r = await dialog.showSaveDialog(win, { defaultPath: path.join(saveDir(), name), filters: [{ name: ext.toUpperCase(), extensions: [ext] }, { name: '*', extensions: ['*'] }] });
    if (r.canceled || !r.filePath || BAD_EXT.test(r.filePath)) return null;
    await fs.promises.writeFile(r.filePath, bytes);
    return { token: grant(r.filePath), name: path.basename(r.filePath) };
  });

  ipcMain.handle('write', async (e, token, data) => {
    if (!trusted(e) || typeof token !== 'string' || !tokens.has(token)) return null;
    const bytes = decodeB64(data, MAX_SAVE); if (!bytes) return null;
    const p = tokens.get(token);
    await fs.promises.writeFile(p, bytes);
    return { name: path.basename(p) };
  });

  app.whenReady().then(() => {
    // tylko mikrofon i tylko dla głównego okna programu
    const mic = (wc, permission, d) => trustedWC(wc) && permission === 'media' && (d.mediaTypes ? d.mediaTypes.every(t => t === 'audio') && d.mediaTypes.length > 0 : d.mediaType === 'audio');
    session.defaultSession.setPermissionRequestHandler((wc, permission, cb, details) => cb(mic(wc, permission, details || {})));
    session.defaultSession.setPermissionCheckHandler((wc, permission, origin, details) => mic(wc, permission, details || {}));
    voice = require('./voice.js')(trusted, () => win, saveDir);
    notes = require('./notes.js')(() => win, openMain);
    // start razem z systemem: tylko karteczki, przypomnienia i ikona przy zegarze
    if (!(process.argv.includes('--tray') && notes.staying() && !reopen())) createWindow();
    require('./wznowienie.js')(app, saveWork);
  });
  app.on('window-all-closed', () => { if (!notes || !notes.staying()) app.quit(); });
}

module.exports = { voice: () => voice, notes: () => notes, win: () => win, openMain }; // dla testów
