/* Notatnik by Paker — interfejs (komputer: Electron, Android: WebView, strona: przeglądarka) */
(function () {
  const N = window.PakerNotepad;
  const desktop = !!window.paker, android = !!window.PakerAndroid;
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem('paker-notepad-' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('paker-notepad-' + k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  };

  /* ====================== język ====================== */
  const I = window.PakerI18n;
  const LANG = I.pick(store.get('lang', ''), navigator.languages && navigator.languages.length ? navigator.languages : navigator.language);
  const T = I.translator(LANG);
  const NAME = I.APP_NAMES[LANG] || I.APP_NAMES.en;
  document.documentElement.lang = LANG;
  document.title = NAME;
  if (android && window.PakerAndroid.setLang) window.PakerAndroid.setLang(LANG);

  /* ====================== ustawienia i dokumenty ====================== */
  const S = Object.assign({ wrap: false, nums: true, size: 15, indent: 'tab' }, store.get('settings', {}));
  let docs = [], cur = 0, seq = 1;

  function newDoc(o) {
    return Object.assign({ id: seq++, name: '', text: '', enc: 'UTF-8', eol: /Windows/.test(navigator.userAgent) ? 'CRLF' : 'LF', dirty: false, handle: null, sel: 0 }, o);
  }
  function restore() {
    const saved = store.get('session', null);
    if (saved && Array.isArray(saved.docs) && saved.docs.length) {
      docs = saved.docs.slice(0, 30).map((d) => newDoc({ name: String(d.name || ''), text: String(d.text || ''), enc: N.ENCODINGS.includes(d.enc) ? d.enc : 'UTF-8', eol: ['LF', 'CRLF', 'CR'].includes(d.eol) ? d.eol : 'LF', dirty: !!d.dirty, sel: +d.sel || 0 }));
      cur = Math.min(Math.max(0, saved.cur | 0), docs.length - 1);
    }
    if (!docs.length) docs = [newDoc()];
  }
  let saveTimer = 0;
  function persistNow() {
    // zapisujemy kopię roboczą (do ok. 3 MB), żeby nic nie zginęło po zamknięciu okna
    let budget = 3e6;
    const list = docs.map((d) => { const keep = d.text.length <= budget; if (keep) budget -= d.text.length; return { name: d.name, text: keep ? d.text : '', enc: d.enc, eol: d.eol, dirty: d.dirty && keep, sel: d.sel }; });
    return store.set('session', { docs: list, cur });
  }
  function persist() { clearTimeout(saveTimer); saveTimer = setTimeout(persistNow, 600); }

  /* ====================== układ ====================== */
  $('#app').innerHTML = `
  <header>
    <img class="logo" src="icon.png" alt="">
    <div><h1>${esc(NAME)}</h1><small>${T(I.TAGLINE_KEY)}</small></div>
    <div class="sp"></div>
    <select id="lang" style="width:auto" aria-label="${T('Język')}">${Object.keys(I.NAMES).map((c) => `<option value="${c}"${c === LANG ? ' selected' : ''}>${I.NAMES[c]}</option>`).join('')}</select>
  </header>
  <div class="tabsbar" role="tablist"><button class="mtab" id="mNotes" role="tab">${T('Notatki')}</button><button class="mtab" id="mText" role="tab">${T('Edytor tekstu')}</button><button class="mtab" id="howTo" type="button">${T('Jak to działa')}</button></div>
  <section id="pNotes" class="pnotes" role="tabpanel"></section>
  <section id="pText" class="ptext" role="tabpanel">
  <div class="bar" role="toolbar">
    <button class="btn" id="bNew" title="Ctrl+N">${T('Nowy')}</button>
    <button class="btn" id="bOpen" title="Ctrl+O">${T('Otwórz…')}</button>
    <button class="btn pri" id="bSave" title="Ctrl+S">${T('Zapisz')}</button>
    <button class="btn" id="bSaveAs" title="Ctrl+Shift+S">${T('Zapisz jako…')}</button>
    <span class="vsep"></span>
    <button class="btn" id="bFind" title="Ctrl+F">${T('Szukaj i zamień')}</button>
    <button class="btn" id="bGoto" title="Ctrl+G">${T('Przejdź do wiersza')}</button>
    <span class="vsep"></span>
    <label class="chk"><input type="checkbox" id="oWrap"> ${T('Zawijanie wierszy')}</label>
    <label class="chk"><input type="checkbox" id="oNums"> ${T('Numery wierszy')}</label>
    <label class="chk">${T('Rozmiar czcionki')} <select id="oSize" style="width:auto">${[11, 12, 13, 14, 15, 16, 18, 20, 24, 28].map((n) => `<option>${n}</option>`).join('')}</select></label>
    <label class="chk">${T('Wcięcie')} <select id="oIndent" style="width:auto"><option value="tab">${T('Tabulator')}</option>${[2, 4, 8].map((n) => `<option value="${n}">${T('Spacje: {n}', { n })}</option>`).join('')}</select></label>
  </div>
  <div class="tabs" id="tabs" role="tablist"></div>
  <div class="find" id="find" hidden>
    <div class="row">
      <input type="text" id="fQ" placeholder="${T('Szukaj…')}" aria-label="${T('Szukaj')}">
      <button class="btn sm" id="fPrev">${T('Poprzedni')}</button><button class="btn sm" id="fNext">${T('Następny')}</button>
      <span class="chk" id="fInfo" aria-live="polite"></span><span class="sp"></span>
      <button class="btn sm" id="fClose" aria-label="${T('Zamknij')}">✕</button>
    </div>
    <div class="row">
      <input type="text" id="fR" placeholder="${T('Zamień na…')}" aria-label="${T('Zamień')}">
      <button class="btn sm" id="fRep">${T('Zamień')}</button><button class="btn sm" id="fRepAll">${T('Zamień wszystko')}</button>
      <label class="chk"><input type="checkbox" id="fCase"> ${T('Wielkość liter')}</label>
      <label class="chk"><input type="checkbox" id="fWord"> ${T('Całe słowa')}</label>
      <label class="chk"><input type="checkbox" id="fRe"> ${T('Wyrażenie regularne')}</label>
    </div>
  </div>
  <div class="edwrap"><pre id="gutter" aria-hidden="true"></pre><textarea id="ed" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" aria-label="${T('Edytor tekstu')}"></textarea></div>
  <div class="status">
    <span id="sPos"></span><span id="sStat"></span><span class="sp"></span>
    <label>${T('Kodowanie')} <select id="sEnc" style="width:auto">${N.ENCODINGS.map((e) => `<option>${e}</option>`).join('')}</select></label>
    <label>${T('Koniec wiersza')} <select id="sEol" style="width:auto"><option>LF</option><option>CRLF</option><option>CR</option></select></label>
  </div>
  </section>`;

  const ed = $('#ed'), gutter = $('#gutter');
  let toastTimer = 0;
  function toast(msg) {
    let t = $('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 2600);
  }

  /* ====================== notatki / edytor ====================== */
  let mode = '';
  function setMode(m) {
    if (mode === m) return; mode = m; store.set('mode', m);
    $('#pNotes').hidden = m !== 'notes'; $('#pText').hidden = m !== 'text';
    for (const [id, k] of [['#mNotes', 'notes'], ['#mText', 'text']]) { $(id).classList.toggle('on', k === m); $(id).setAttribute('aria-selected', String(k === m)); }
    if (m === 'text') { gutterLines = 0; renderGutter(); renderTabs(); ed.focus(); } else document.title = NAME;
  }
  window.pakerMode = setMode;
  $('#mNotes').onclick = () => setMode('notes'); $('#mText').onclick = () => setMode('text');
  const V = window.PakerNotesView; let boardReady = false;
  V.ready.then(() => { if (!boardReady) { boardReady = true; V.board($('#pNotes')); } }, () => {});
  window.pakerBack = () => { if (V.modals.length) { V.modals[V.modals.length - 1].close(); return true; } return false; };
  if (desktop || (android && window.PakerSync.ready)) window.PakerProgramSettings = { mount(root) {
    root.classList.add('nset'); const h = V.el('b', '', T('Synchronizacja')), p = V.el('div'); if (window.PakerSync.ready && (desktop || android)) root.append(h, p); const stopSync = V.syncPanel(p), stopVoice = V.voice ? V.voice.settings(root) : () => {}, stop = () => { stopSync(); stopVoice(); };
    if (desktop && window.paker.notes) window.paker.notes.options().then((o) => {
      const box = V.el('div'); for (const [k, text] of [['startup', 'Uruchamiaj z systemem, żeby działały karteczki i przypomnienia'], ['tray', 'Po zamknięciu okna działaj dalej przy zegarze']]) {
        const l = V.el('label', 'chk'), c = V.el('input'); c.type = 'checkbox'; c.checked = !!o[k]; c.onchange = () => window.paker.notes.options({ [k]: c.checked }); l.append(c, ' ' + T(text)); box.append(l);
      } root.append(V.el('b', '', T('Program')), box);
    });
    return stop;
  } };

  /* ====================== widok edytora ====================== */
  const doc = () => docs[cur];
  function applySettings() {
    $('#oWrap').checked = S.wrap; $('#oNums').checked = S.nums; $('#oSize').value = String(S.size); $('#oIndent').value = String(S.indent);
    ed.style.fontSize = gutter.style.fontSize = S.size + 'px';
    ed.wrap = S.wrap ? 'soft' : 'off'; ed.style.whiteSpace = S.wrap ? 'pre-wrap' : 'pre';
    const tab = S.indent === 'tab' ? 4 : +S.indent;
    ed.style.tabSize = tab; ed.style.MozTabSize = tab;
    gutter.hidden = !S.nums || S.wrap;
    store.set('settings', S);
    renderGutter();
  }
  let gutterLines = 0;
  function renderGutter() {
    if (gutter.hidden) return;
    const n = N.countLines(ed.value);
    if (n !== gutterLines) {
      gutterLines = n;
      let s = '1'; for (let i = 2; i <= n; i++) s += '\n' + i;
      gutter.textContent = s;
      gutter.style.width = (String(n).length + 2) + 'ch';
    }
    gutter.scrollTop = ed.scrollTop;
  }
  function renderTabs() {
    $('#tabs').innerHTML = docs.map((d, i) => `<div class="tab${i === cur ? ' on' : ''}" role="tab" aria-selected="${i === cur}" data-i="${i}"><span class="tn">${d.dirty ? '● ' : ''}${esc(d.name || T('Bez tytułu'))}</span><button class="x" data-x="${i}" title="${T('Zamknij')}" aria-label="${T('Zamknij')}">✕</button></div>`).join('') + '<button class="btn sm" id="tabNew" aria-label="' + T('Nowy') + '">+</button>';
    if (mode === 'text') document.title = (doc().dirty ? '● ' : '') + (doc().name || T('Bez tytułu')) + ' – ' + NAME;
  }
  function renderStatus() {
    const d = doc(), pos = ed.selectionStart, lc = N.lineCol(ed.value, pos);
    const sel = ed.selectionEnd - ed.selectionStart;
    $('#sPos').textContent = T('Wiersz {l}, kolumna {c}', { l: lc.line, c: lc.col }) + (sel ? ' (' + T('zaznaczono: {n}', { n: sel }) + ')' : '');
    if (ed.value.length < 2e6) { const st = N.stats(ed.value); $('#sStat').textContent = T('{c} znaków · {w} słów · {l} wierszy', { c: st.chars, w: st.words, l: st.lines }); }
    $('#sEnc').value = d.enc; $('#sEol').value = d.eol;
  }
  function syncCur() { if (docs[cur]) { docs[cur].text = ed.value; docs[cur].sel = ed.selectionStart; } }
  function show(i) {
    cur = Math.max(0, Math.min(i, docs.length - 1));
    const d = doc();
    ed.value = d.text; gutterLines = 0;
    ed.setSelectionRange(Math.min(d.sel, d.text.length), Math.min(d.sel, d.text.length));
    renderTabs(); renderGutter(); renderStatus(); updateFindInfo(); persist();
    ed.focus();
  }
  function markDirty() { const d = doc(); if (!d.dirty) { d.dirty = true; renderTabs(); } }

  ed.addEventListener('input', () => { doc().text = ed.value; markDirty(); renderGutter(); renderStatus(); persist(); matchesStale = true; });
  ed.addEventListener('scroll', () => { gutter.scrollTop = ed.scrollTop; });
  for (const ev of ['keyup', 'click', 'select', 'focus']) ed.addEventListener(ev, renderStatus);

  /* ====================== wstawianie z zachowaniem cofania (Ctrl+Z) ====================== */
  function replaceRange(start, end, str, selStart, selEnd) {
    ed.focus(); ed.setSelectionRange(start, end);
    let ok = false;
    try { ok = document.execCommand('insertText', false, str); } catch (e) { ok = false; }
    if (!ok || ed.value.slice(start, start + str.length) !== str) { ed.setRangeText(str, start, end, 'end'); ed.dispatchEvent(new Event('input', { bubbles: true })); }
    ed.setSelectionRange(selStart === undefined ? start + str.length : selStart, selEnd === undefined ? start + str.length : selEnd);
  }
  let tabEscape = false;
  ed.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { tabEscape = true; return; }
    if (e.key !== 'Tab' || e.ctrlKey || e.altKey || e.metaKey) { tabEscape = false; return; }
    if (tabEscape) { tabEscape = false; return; } // Esc, potem Tab = wyjście z pola (dostępność)
    e.preventDefault();
    const unit = S.indent === 'tab' ? '\t' : ' '.repeat(+S.indent), v = ed.value, a = ed.selectionStart, b = ed.selectionEnd;
    const ls = v.lastIndexOf('\n', a - 1) + 1;
    if (a === b && !e.shiftKey) { replaceRange(a, b, unit); return; }
    let le = v.indexOf('\n', b > a && v[b - 1] === '\n' ? b - 1 : b); if (le === -1) le = v.length;
    const lines = v.slice(ls, le).split('\n');
    const out = lines.map((l) => e.shiftKey ? (l.startsWith('\t') ? l.slice(1) : l.replace(new RegExp('^ {1,' + (unit === '\t' ? 4 : unit.length) + '}'), '')) : unit + l).join('\n');
    replaceRange(ls, le, out, ls, ls + out.length);
  });
  ed.addEventListener('keydown', (e) => { // automatyczne wcięcie po Enter
    if (e.key !== 'Enter' || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || ed.selectionStart !== ed.selectionEnd) return;
    const v = ed.value, a = ed.selectionStart, ls = v.lastIndexOf('\n', a - 1) + 1, m = /^[ \t]*/.exec(v.slice(ls, a))[0];
    if (!m) return;
    e.preventDefault(); replaceRange(a, a, '\n' + m);
  });

  /* ====================== pliki ====================== */
  const mimeOf = (n) => /\.html?$/i.test(n) ? 'text/html' : /\.json$/i.test(n) ? 'application/json' : /\.css$/i.test(n) ? 'text/css' : /\.csv$/i.test(n) ? 'text/csv' : 'text/plain';
  const b64 = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = (s) => { const bin = atob(s), o = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) o[i] = bin.charCodeAt(i); return o; };
  const hasFsa = !desktop && !android && typeof window.showOpenFilePicker === 'function' && window.isSecureContext;

  function addFromBytes(name, bytes, handle) {
    if (bytes.length > N.MAX_BYTES) { toast(T('Plik „{n}” jest za duży (maks. 20 MB)', { n: name })); return; }
    const enc = N.detectEncoding(bytes), raw = N.decode(bytes, enc), eol = N.detectEol(raw);
    const d = newDoc({ name, text: N.normalizeEol(raw), enc, eol, handle });
    syncCur();
    const first = docs.length === 1 && !docs[0].name && !docs[0].dirty && !docs[0].text;
    if (first) docs[0] = d; else docs.push(d);
    show(docs.indexOf(d));
  }
  async function openFiles() {
    try {
      if (desktop) {
        const r = await window.paker.open();
        for (const f of r || []) addFromBytes(f.name, unb64(f.data), f.token);
      } else if (hasFsa) {
        const hs = await window.showOpenFilePicker({ multiple: true });
        for (const h of hs) { const f = await h.getFile(); addFromBytes(f.name, new Uint8Array(await f.arrayBuffer()), h); }
      } else {
        $('#file').click();
      }
    } catch (e) { if (e && e.name !== 'AbortError') toast(T('Nie udało się odczytać pliku')); }
  }
  const fileInput = document.createElement('input');
  fileInput.type = 'file'; fileInput.id = 'file'; fileInput.multiple = true; fileInput.hidden = true;
  document.body.appendChild(fileInput);
  fileInput.addEventListener('change', async () => {
    for (const f of fileInput.files) {
      try { addFromBytes(f.name, new Uint8Array(await f.arrayBuffer()), null); } catch (e) { toast(T('Nie udało się odczytać pliku')); }
    }
    fileInput.value = '';
  });

  async function save(asNew) {
    const d = doc(); d.text = ed.value;
    const bytes = N.encode(N.withEol(d.text, d.eol), d.enc);
    const name = N.safeFileName(d.name, 'notatka.txt');
    try {
      if (desktop) {
        const r = asNew || !d.handle ? await window.paker.saveAs(name, b64(bytes)) : await window.paker.write(d.handle, b64(bytes));
        if (!r) return false;
        if (r.token) { d.handle = r.token; d.name = r.name; }
      } else if (hasFsa) {
        let h = d.handle;
        if (asNew || !h) h = await window.showSaveFilePicker({ suggestedName: name });
        const w = await h.createWritable(); await w.write(bytes); await w.close();
        d.handle = h; d.name = h.name;
      } else if (android) {
        const fn0 = name.replace(/[^\p{L}\p{N}_ ().-]/gu, '_'), fn = N.isSafeSaveName(fn0) ? fn0 : 'notatka.txt';
        if (!window.PakerAndroid.saveFile(b64(bytes), fn, mimeOf(fn))) return false;
        d.name = fn;
      } else {
        const fn = N.safeFileName(asNew || !d.name ? (prompt(T('Nazwa pliku'), name) || '') : d.name);
        if (!fn) return false;
        const a = document.createElement('a'), url = URL.createObjectURL(new Blob([bytes], { type: mimeOf(fn) + ';charset=' + (d.enc.startsWith('UTF-8') ? 'utf-8' : 'x-user-defined') }));
        a.href = url; a.download = fn; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
        d.name = fn;
      }
      d.dirty = false; renderTabs(); persist(); toast(T('Zapisano'));
      return true;
    } catch (e) {
      if (e && e.name === 'AbortError') return false;
      toast(T('Nie udało się zapisać pliku')); return false;
    }
  }

  async function closeTab(i) {
    syncCur();
    const d = docs[i];
    if (d.dirty && (d.text || d.name) && !confirm(T('Dokument „{n}” ma niezapisane zmiany. Zamknąć bez zapisywania?', { n: d.name || T('Bez tytułu') }))) return;
    docs.splice(i, 1);
    if (!docs.length) docs.push(newDoc());
    cur = Math.min(i < cur ? cur - 1 : cur, docs.length - 1);
    ed.value = docs[cur].text; const p = Math.min(docs[cur].sel || 0, ed.value.length); ed.setSelectionRange(p, p);
    gutterLines = 0; renderTabs(); renderGutter(); renderStatus(); persist(); ed.focus();
  }

  /* ====================== szukanie i zamiana ====================== */
  const fq = $('#fQ'), fr = $('#fR');
  const fopts = () => ({ matchCase: $('#fCase').checked, wholeWord: $('#fWord').checked, regex: $('#fRe').checked });
  let matches = [], matchesStale = true, mIdx = -1;
  function collect() {
    if (!matchesStale && matches.__q === fq.value) return matches;
    const o = fopts();
    if (o.regex && fq.value && !N.makeRegex(fq.value, o)) { matches = []; matches.__bad = true; }
    else { matches = N.findAll(ed.value, fq.value, o, 50000); }
    matches.__q = fq.value; matchesStale = false; return matches;
  }
  function updateFindInfo() {
    if ($('#find').hidden) return;
    matchesStale = true;
    const m = collect();
    $('#fInfo').textContent = !fq.value ? '' : m.__bad ? T('Nieprawidłowe wyrażenie regularne') : m.length ? T('Trafień: {n}', { n: m.length }) : T('Brak wyników');
  }
  function jump(dir) {
    const m = collect(); if (!m.length) { updateFindInfo(); return; }
    const pos = dir > 0 ? ed.selectionEnd : ed.selectionStart;
    let i = dir > 0 ? m.findIndex((x) => x.start >= pos) : -1;
    if (dir > 0 && i === -1) i = 0;
    if (dir < 0) { for (let k = m.length - 1; k >= 0; k--) if (m[k].end <= pos) { i = k; break; } if (i === -1) i = m.length - 1; }
    mIdx = i;
    ed.focus(); ed.setSelectionRange(m[i].start, m[i].end); fq.focus();
    $('#fInfo').textContent = T('{i} z {n}', { i: i + 1, n: m.length });
    renderStatus();
  }
  function openFind() {
    $('#find').hidden = false;
    const sel = ed.value.slice(ed.selectionStart, ed.selectionEnd);
    if (sel && !sel.includes('\n')) fq.value = sel;
    fq.focus(); fq.select(); updateFindInfo();
  }
  function replaceOne() {
    const m = collect(), a = ed.selectionStart, b = ed.selectionEnd;
    const hit = m.find((x) => x.start === a && x.end === b);
    if (!hit) { jump(1); return; }
    const o = fopts(), cur_ = ed.value.slice(a, b);
    const repl = o.regex ? cur_.replace(N.makeRegex(fq.value, Object.assign({}, o)) , fr.value) : fr.value;
    replaceRange(a, b, repl, a, a + repl.length);
    matchesStale = true; jump(1);
  }
  function replaceEverything() {
    if (!fq.value) return;
    const r = N.replaceAll(ed.value, fq.value, fr.value, fopts());
    if (!r.count) { updateFindInfo(); return; }
    replaceRange(0, ed.value.length, r.text, 0, 0);
    matchesStale = true; updateFindInfo(); toast(T('Zamieniono: {n}', { n: r.count }));
  }
  $('#bFind').onclick = openFind;
  $('#fClose').onclick = () => { $('#find').hidden = true; ed.focus(); };
  $('#fNext').onclick = () => jump(1); $('#fPrev').onclick = () => jump(-1);
  $('#fRep').onclick = replaceOne; $('#fRepAll').onclick = replaceEverything;
  fq.addEventListener('input', () => { matchesStale = true; updateFindInfo(); });
  for (const id of ['#fCase', '#fWord', '#fRe']) $(id).addEventListener('change', () => { matchesStale = true; updateFindInfo(); });
  $('#find').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target === fq) { e.preventDefault(); jump(e.shiftKey ? -1 : 1); }
    else if (e.key === 'Enter' && e.target === fr) { e.preventDefault(); replaceOne(); }
    else if (e.key === 'Escape') { $('#find').hidden = true; ed.focus(); }
  });

  function gotoLine() {
    const total = N.countLines(ed.value);
    const v = prompt(T('Numer wiersza (1–{n})', { n: total }), String(N.lineCol(ed.value, ed.selectionStart).line));
    const n = parseInt(v, 10); if (!(n >= 1)) return;
    const p = N.lineStart(ed.value, Math.min(n, total));
    ed.focus(); ed.setSelectionRange(p, p); renderStatus();
  }

  /* ====================== zdarzenia ====================== */
  $('#bNew').onclick = () => { syncCur(); docs.push(newDoc()); show(docs.length - 1); };
  $('#bOpen').onclick = openFiles; $('#bSave').onclick = () => save(false); $('#bSaveAs').onclick = () => save(true); $('#bGoto').onclick = gotoLine;
  $('#tabs').addEventListener('click', (e) => {
    const x = e.target.closest('[data-x]');
    if (x) { closeTab(+x.dataset.x); return; }
    if (e.target.id === 'tabNew') { $('#bNew').click(); return; }
    const t = e.target.closest('[data-i]'); if (t && +t.dataset.i !== cur) { syncCur(); show(+t.dataset.i); }
  });
  $('#tabs').addEventListener('auxclick', (e) => { const t = e.target.closest('[data-i]'); if (t && e.button === 1) closeTab(+t.dataset.i); });
  $('#oWrap').onchange = (e) => { S.wrap = e.target.checked; applySettings(); };
  $('#oNums').onchange = (e) => { S.nums = e.target.checked; gutterLines = 0; applySettings(); };
  $('#oSize').onchange = (e) => { S.size = +e.target.value; applySettings(); };
  $('#oIndent').onchange = (e) => { S.indent = e.target.value; applySettings(); };
  $('#sEnc').onchange = (e) => { doc().enc = e.target.value; markDirty(); persist(); };
  $('#sEol').onchange = (e) => { doc().eol = e.target.value; markDirty(); persist(); };
  $('#lang').onchange = (e) => { store.set('lang', e.target.value); location.reload(); };

  document.addEventListener('keydown', (e) => {
    if (mode !== 'text') return;
    const k = e.key.toLowerCase();
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    if (k === 's') { e.preventDefault(); save(e.shiftKey); }
    else if (k === 'o') { e.preventDefault(); openFiles(); }
    else if (k === 'n') { e.preventDefault(); $('#bNew').click(); }
    else if (k === 'f' || k === 'h') { e.preventDefault(); openFind(); }
    else if (k === 'g') { e.preventDefault(); gotoLine(); }
    else if (k === 'w') { e.preventDefault(); closeTab(cur); }
    else if (e.key === 'Tab') { e.preventDefault(); syncCur(); show((cur + (e.shiftKey ? docs.length - 1 : 1)) % docs.length); }
  });
  // przeciąganie plików do okna
  window.addEventListener('dragover', (e) => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
  window.addEventListener('drop', async (e) => {
    if (!e.dataTransfer || !e.dataTransfer.files.length) return;
    e.preventDefault(); setMode('text');
    for (const f of e.dataTransfer.files) { try { addFromBytes(f.name, new Uint8Array(await f.arrayBuffer()), null); } catch (err) { toast(T('Nie udało się odczytać pliku')); } }
  });
  window.addEventListener('beforeunload', () => { syncCur(); clearTimeout(saveTimer); persistNow(); });
  // aktualizacja otwartego programu (desktop/wznowienie.js): false, gdy trwa nagranie albo tekst nie zmieścił się w kopii roboczej
  window.pakerZapiszPrace = () => { if (window.pakerNagrywa) return false; if (document.activeElement) document.activeElement.blur(); syncCur(); clearTimeout(saveTimer); return persistNow() && docs.reduce((n, d) => n + d.text.length, 0) <= 3e6; };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { syncCur(); clearTimeout(saveTimer); persistNow(); } });

  window.pakerPause = () => { syncCur(); clearTimeout(saveTimer); persistNow(); };
  restore(); applySettings(); show(cur);
  // pierwsze uruchomienie: telefon zaczyna od notatek, komputer od edytora, chyba że nic w nim nie ma
  setMode(['notes', 'text'].includes(store.get('mode', '')) ? store.get('mode', '') : android ? 'notes' : 'text');

  /* ====================== instrukcja „Jak to działa” (wspólna: pakersoft.com/pomoc) ====================== */
  $('#howTo').onclick = () => {
    const title = T('Jak to działa');
    if (!navigator.onLine) { toast(T('Do obejrzenia instrukcji potrzebny jest internet.')); return; }
    const g = mode === 'text' ? 4 : 0;
    const d = document.createElement('div'); d.className = 'guide'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', title);
    d.innerHTML = `<div class="gbox"><div class="ghead"><h2>${title}</h2><button class="btn sm" aria-label="${T('Zamknij')}">✕</button></div><iframe title="${title}" src="https://pakersoft.com/pomoc/?app=notepad&amp;embed=1&amp;g=${g}&amp;lang=${LANG}&amp;theme=${document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'}"></iframe></div>`;
    const key = (e) => { if (e.key === 'Escape') close(); }, close = () => { d.remove(); document.removeEventListener('keydown', key); $('#howTo').focus(); };
    document.addEventListener('keydown', key); d.onclick = (e) => { if (e.target === d || e.target.closest('.ghead .btn')) close(); };
    document.body.appendChild(d); $('.ghead .btn', d).focus();
  };
})();
