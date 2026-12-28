/* Karteczka na pulpicie Windows. Właścicielem okna robimy okno pulpitu (Progman), więc „Pokaż pulpit” (Win+D) i minimalizowanie
   wszystkich okien jej nie chowają. Okno nadal należy do programu i niczego w Windows nie zmienia. */
let api = null;
if (process.platform === 'win32') {
  try {
    const k = require('koffi'), u = k.load('user32.dll');
    api = {
      find: u.func('intptr_t __stdcall FindWindowW(str16 cls, str16 name)'),
      own: u.func('intptr_t __stdcall ' + (process.arch === 'ia32' ? 'SetWindowLongW' : 'SetWindowLongPtrW') + '(intptr_t hwnd, int index, intptr_t value)'),
      place: u.func('bool __stdcall SetWindowPos(intptr_t hwnd, intptr_t after, int x, int y, int w, int h, uint flags)'),
    };
  } catch (e) { api = null; }
}
const handle = (win) => { const b = win.getNativeWindowHandle(); return b.length === 8 ? Number(b.readBigInt64LE()) : b.readInt32LE(); };
/* on: przypnij do pulpitu; off: zwykłe okno (np. „zawsze na wierzchu”) */
function attach(win, on) {
  if (!api || win.isDestroyed()) return false;
  const desk = on ? api.find('Progman', null) : 0; if (on && !desk) return false;
  api.own(handle(win), -8, desk); return true;
}
/* na spód, pod okna innych programów – bez przejmowania aktywności */
function sink(win) { if (api && !win.isDestroyed()) api.place(handle(win), 1, 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0010); }
module.exports = { attach, sink, native: () => !!api };
