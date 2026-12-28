/* Prawdziwy program: karteczka na pulpicie, odhaczanie, przypomnienie i „Pokaż pulpit”. Uruchamianie: cd desktop && npx electron ../tests/pulpit.cjs */
const { app, BrowserWindow, screen } = require('electron'), fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert');
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'notatnik-')));
const main = require('../desktop/main.js'), P = require('../desktop/app/notes-core.js');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, what) => { for (let i = 0; i < 100; i++) { if (await f()) return; await wait(300); } throw new Error('Brak: ' + what); };
setTimeout(() => { console.error('Za długo'); process.exit(1); }, 120000);
(async () => {
  await app.whenReady(); await until(() => main.notes() && main.win() && !main.win().webContents.isLoading(), 'okno'); await wait(1500);
  const n = main.notes(), now = Date.now();
  const list = P.create({ title: 'Zakupy', list: true, items: [P.item('masło'), P.item('czosnek')], color: 'yellow' }), rem = P.create({ title: 'Lekarz', body: 'zabrać wyniki', due: now + 500, rep: 'day', color: 'blue' });
  n.put([list, rem], null); n.pin(list.id); await until(() => n.stickies.get(list.id) && n.stickies.get(list.id).isVisible(), 'karteczka'); await wait(1000);
  const s = n.stickies.get(list.id), a = screen.getPrimaryDisplay().workArea, b = s.getBounds(); assert(b.x > a.x + a.width / 2, 'karteczka ma być po prawej');
  await s.webContents.executeJavaScript("document.querySelector('.nitem input').click()"); await until(() => n.byId(list.id).items[0].done, 'odhaczenie');
  await until(() => BrowserWindow.getAllWindows().length === 3, 'przypomnienie'); assert(n.byId(rem.id).due > now + 80000000, 'termin ma przejść na jutro');
  const ring = BrowserWindow.getAllWindows().find((w) => w !== main.win() && w !== s); ring.close();
  if (process.platform === 'win32') {
    const { execFileSync } = require('child_process'), k = require('../desktop/node_modules/koffi'), u = k.load('user32.dll');
    assert(n.desk.native(), 'brak modułu koffi');
    const POINT = k.struct('POINT', { x: 'long', y: 'long' }), at = u.func('intptr_t __stdcall WindowFromPoint(POINT p)'), root = u.func('intptr_t __stdcall GetAncestor(intptr_t h, uint f)');
    const seen = () => { const c = screen.dipToScreenPoint({ x: b.x + b.width / 2 | 0, y: b.y + b.height - 30 }), h = s.getNativeWindowHandle(); return Number(root(at(c), 2)) === (h.length === 8 ? Number(h.readBigInt64LE()) : h.readInt32LE()); };
    const ps = (c) => execFileSync('powershell', ['-NoProfile', '-Command', c]);
    const shot = (name) => { const o = ps(`Add-Type -AssemblyName System.Drawing,System.Windows.Forms; $b=[System.Windows.Forms.SystemInformation]::VirtualScreen; $m=New-Object System.Drawing.Bitmap $b.Width,$b.Height; [System.Drawing.Graphics]::FromImage($m).CopyFromScreen(0,0,0,0,$m.Size); $k=New-Object System.Drawing.Bitmap $m,800,([int](800*$b.Height/$b.Width)); $s=New-Object System.IO.MemoryStream; $k.Save($s,[System.Drawing.Imaging.ImageFormat]::Jpeg); [Convert]::ToBase64String($s.ToArray())`).toString().trim(); for (let i = 0; i < o.length; i += 3000) console.log('IMG:' + name + ':' + o.slice(i, i + 3000)); };
    shot('przed');
    ps('(New-Object -ComObject Shell.Application).ToggleDesktop()'); await wait(2500); shot('pokaz-pulpit'); assert(s.isVisible() && !s.isMinimized() && seen(), 'po „Pokaż pulpit” karteczka ma być widoczna');
    ps('(New-Object -ComObject Shell.Application).ToggleDesktop()'); await wait(1500);
    ps('(New-Object -ComObject Shell.Application).MinimizeAll()'); await wait(2500); shot('minimalizuj'); assert(s.isVisible() && !s.isMinimized() && seen(), 'po zminimalizowaniu wszystkiego karteczka ma być widoczna');
  }
  main.openMain(); await wait(500); main.win().close(); await until(() => !main.win(), 'zamknięcie okna'); assert(s.isVisible(), 'karteczka działa dalej po zamknięciu okna');
  console.log('Karteczki i przypomnienia: OK'); app.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
