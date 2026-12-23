/* starszy WebView (przed 86) nie zna replaceChildren */
if (!Element.prototype.replaceChildren) Element.prototype.replaceChildren = function () { while (this.lastChild) this.removeChild(this.lastChild); this.append.apply(this, arguments); };
/* Notatki – interfejs: karteczki, listy do odhaczania, przypomnienia i synchronizacja (ten sam kod w głównym oknie i w karteczce na pulpicie). */
(function () {
  const P = window.PakerNotes, I = window.PakerI18n, desktop = window.paker && window.paker.notes ? window.paker.notes : null, android = window.PakerAndroid || null;
  const read = (k, d) => { try { const v = localStorage.getItem('paker-notepad-' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  const write = (k, v) => { try { localStorage.setItem('paker-notepad-' + k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  const LANG = I.pick(read('lang', ''), navigator.languages && navigator.languages.length ? navigator.languages : navigator.language), T = I.translator(LANG);
  const params = new URLSearchParams(location.search), sticky = params.get('note'), ring = params.get('ring'), background = !!window.PAKER_BACKGROUND;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const ICON = { mic: 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7', play: 'M8 5l11 7-11 7z', save: 'M12 4v11M7 11l5 5 5-5M5 20h14', pin: 'M9 3h6l-1 6 4 4H6l4-4-1-6zM12 13v8', top: 'M12 3l2.7 5.8 6.3.8-4.6 4.3 1.2 6.3L12 17.1 6.4 20.2l1.2-6.3L3 9.6l6.3-.8z', del: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13', bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4', share: 'M12 15V3M8 7l4-4 4 4M5 12v8h14v-8', sync: 'M20 11a8 8 0 0 0-14.3-4L4 9M4 4v5h5M4 13a8 8 0 0 0 14.3 4L20 15M20 20v-5h-5', x: 'M6 6l12 12M18 6L6 18', open: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6', up: 'M6 15l6-6 6 6M6 4h12' };
  function btn(icon, title, fn, cls) {
    const b = el('button', 'ib' + (cls ? ' ' + cls : '')); b.type = 'button'; b.title = title; b.setAttribute('aria-label', title);
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICON[icon] + '"/></svg>'; b.onclick = (e) => { e.stopPropagation(); fn(b); }; return b;
  }
  const word = (text, fn, cls) => { const b = el('button', 'btn ' + (cls || ''), text); b.type = 'button'; b.onclick = fn; return b; };

  /* ====================== dane ====================== */
  let notes = [], pins = {}, listeners = [];
  const byId = (id) => notes.find((n) => n.id === id && !n.del);
  const tell = () => listeners.forEach((f) => f());
  function merged(list) { // zmiana z innego okna lub urządzenia
    const m = P.merge(notes, list), changed = JSON.stringify(m) !== JSON.stringify(notes); notes = m; return changed;
  }
  async function put(list, quiet) {
    if (desktop) { merged(list); await desktop.put(list); } else { merged(read('notes', [])); merged(list); if (!write('notes', notes)) toast(T('Nie udało się zapisać pliku')); alarms(); }
    if (!quiet) tell(); soon();
  }
  function change(n, patch, quiet) { const u = Math.max(Date.now(), n.u + 1), v = Object.assign({}, n, patch, { u }); put([v], quiet); return byId(n.id) || v; }
  const setItem = (n, id, patch) => { const now = Date.now(); return change(n, { items: n.items.map((i) => (i.id === id ? Object.assign({}, i, patch, { u: Math.max(now, i.u + 1) }) : i)) }); };
  const dropItems = (n, ids) => { const now = Date.now(); return change(n, { items: n.items.map((i) => (ids.includes(i.id) ? { id: i.id, u: Math.max(now, i.u + 1), del: 1 } : i)) }); };

  /* ====================== przypomnienia ====================== */
  const fmt = new Intl.DateTimeFormat(LANG, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const REP = { '': 'nie powtarzaj', day: 'codziennie', week: 'co tydzień', month: 'co miesiąc' };
  const dueText = (n) => fmt.format(n.due) + (n.rep ? ' · ' + T(REP[n.rep]) : '');
  function alarms() { // Android: system dzwoni sam, także przy zamkniętym programie
    if (!android || !android.setReminders) return;
    const now = Date.now(), out = [], snooze = read('snooze', {});
    for (const n of P.alive(notes)) {
      const at = n.due ? P.upcoming(n, now, 40) : []; if (snooze[n.id] > now) at.push(snooze[n.id]);
      for (const t of at) out.push({ id: n.id, at: t, title: P.label(n) || T('Przypomnienie'), text: P.summary(n) });
    }
    out.sort((a, b) => a.at - b.at); android.setReminders(JSON.stringify(out.slice(0, 400)));
  }
  function tick() { // przeglądarka i otwarty program: przesuń terminy powtarzane; w przeglądarce pokaż też okienko
    if (desktop) return;
    const now = Date.now(), fired = read('fired', {}), snooze = read('snooze', {}); let touched = false; const show = [];
    for (const n of P.alive(notes)) {
      if (snooze[n.id] && snooze[n.id] <= now) { delete snooze[n.id]; touched = true; show.push(n.id); }
      if (!n.due || n.due > now) continue;
      if (fired[n.id] !== n.due) { fired[n.id] = n.due; touched = true; show.push(n.id); }
      if (n.rep) change(n, { due: P.nextAfter(n, now) });
    }
    if (touched) { write('fired', fired); write('snooze', snooze); }
    if (!android) for (const id of new Set(show)) ringBox(id);
  }
  function ringBox(id) {
    const n = byId(id); if (!n) return;
    const m = modal(null, 'small'), b = m.box; b.append(ringView(n, m.close));
  }
  function ringView(n, close) {
    const f = document.createDocumentFragment(), h = el('div', 'nh'); h.append(el('b', '', '⏰ ' + (P.label(n) || T('Przypomnienie')))); f.append(h);
    const s = P.summary(n); if (s && s !== P.label(n)) f.append(el('pre', 'nsum', s));
    const r = el('div', 'nrow end');
    r.append(word(T('Za 10 minut'), () => { snoozeFor(n.id, 10); close(); }), word(T('Otwórz notatkę'), () => { if (desktop) desktop.show(n.id); else edit(n.id); close(); }),
      word(T('Gotowe'), () => { const x = byId(n.id); if (x && x.due && !x.rep) change(x, { due: 0 }); close(); }, 'pri')); f.append(r); return f;
  }
  function snoozeFor(id, min) { const at = Date.now() + min * 60000; if (desktop) desktop.snooze(id, at); else { const s = read('snooze', {}); s[id] = at; write('snooze', s); alarms(); } }

  /* ====================== synchronizacja ====================== */
  let sync = null, syncState = { on: false, at: 0, err: '' }, timer = 0;
  const http = {};
  window.pakerHttp = (id, status, b64) => { const f = http[id]; delete http[id]; if (f) f({ status, text: new TextDecoder().decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))) }); };
  if (android && android.http && window.PakerSync.ready) sync = window.PakerSync.make({
    http: (method, url, headers, body) => new Promise((ok, no) => { const id = P.uid(), t = setTimeout(() => { delete http[id]; no(new Error('timeout')); }, 45000); http[id] = (r) => { clearTimeout(t); r.status ? ok(r) : no(new Error('network')); }; android.http(id, method, url, JSON.stringify(headers), body || ''); }),
    load: () => read('sync', {}), save: (s) => write('sync', s), notes: () => { merged(read('notes', [])); return notes; }, put: async (l) => { merged(read('notes', [])); if (merged(l)) { write('notes', notes); alarms(); tell(); } } });
  const canSync = !!(desktop || sync) && window.PakerSync.ready;
  async function refreshState() { syncState = desktop ? await desktop.sync('state') : sync ? sync.state() : syncState; tell(); }
  async function syncNow() { if (desktop) await desktop.sync('now'); else if (sync) { const p = sync.sync(); refreshState(); await p; } await refreshState(); }
  function soon() { if (!sync || !syncState.on) return; clearTimeout(timer); timer = setTimeout(syncNow, 2500); }
  function syncLine() {
    const s = syncState;
    if (s.expired) return T('Logowanie wygasło. Zaloguj się ponownie.');
    if (!s.on) return T('Notatki zostają na tym urządzeniu, dopóki nie włączysz synchronizacji.');
    if (s.busy) return T('Synchronizuję…');
    if (s.err) return T('Synchronizacja nie powiodła się. Notatki są bezpieczne na tym urządzeniu.');
    return s.at ? T('Zsynchronizowano: {t}', { t: new Intl.DateTimeFormat(LANG, { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' }).format(s.at) }) : T('Synchronizuję…');
  }
  /* to samo pole w „Ustawieniach programu” i w okienku otwieranym ikoną synchronizacji */
  function syncPanel(root) {
    let alive = true, waiting = null;
    async function draw() {
      if (!alive) return; root.replaceChildren();
      if (!canSync) return;
      root.append(el('p', 'nhint', T('Notatki zapisują się na Twoim Dysku Google, w ukrytym folderze programu. Innych plików program nie widzi. Zaloguj się tym samym kontem na komputerze i telefonie.')));
      if (waiting) {
        root.append(el('p', '', T('Na stronie {u} wpisz ten kod:', { u: waiting.url.replace(/^https:\/\/(www\.)?/, '') })));
        const c = el('div', 'ncode', waiting.code), r = el('div', 'nrow');
        r.append(word(T('Skopiuj kod i otwórz stronę'), () => { copy(waiting.code); openUrl(waiting.url); }, 'pri'), word(T('Anuluj'), async () => { waiting = null; if (desktop) await desktop.sync('cancel'); else sync.cancel(); draw(); })); root.append(c, r); return;
      }
      root.append(el('p', syncState.err || syncState.expired ? 'nbad' : '', syncLine()));
      const r = el('div', 'nrow');
      if (!syncState.on) r.append(word(T('Zaloguj przez Google'), async (e) => {
        e.target.disabled = true; let ok = false, failed = false; const show = (w) => { waiting = w; draw(); };
        try { if (desktop) { const w = await desktop.sync('login'); if (w) { show(w); ok = await desktop.sync('wait'); } else failed = true; } else ok = await sync.start(show); } catch (x) { failed = true; }
        const cancelled = !waiting && !failed; waiting = null;
        if (ok) syncNow(); else if (!cancelled || failed) toast(T('Nie udało się zalogować. Spróbuj ponownie.'));
        await refreshState(); draw();
      }, 'pri'));
      else r.append(word(T('Synchronizuj teraz'), async () => { await syncNow(); draw(); }, 'pri'), word(T('Wyloguj'), async () => { if (desktop) await desktop.sync('logout'); else await sync.logout(); await refreshState(); draw(); }));
      root.append(r);
    }
    const l = () => { if (!waiting) draw(); }; listeners.push(l); draw();
    return () => { alive = false; listeners = listeners.filter((f) => f !== l); };
  }
  function openUrl(u) { if (android) android.openUrl(u); else window.open(u, '_blank', 'noopener'); }
  function copy(t) { if (android) android.copyText(t); else navigator.clipboard.writeText(t).catch(() => { const a = el('textarea'); a.value = t; document.body.append(a); a.select(); document.execCommand('copy'); a.remove(); }); }

  /* ====================== okienka ====================== */
  let toastTimer = 0;
  function toast(msg, action, fn) {
    let t = document.querySelector('.toast'); if (!t) { t = el('div', 'toast'); t.setAttribute('role', 'status'); document.body.append(t); }
    t.textContent = msg; if (action) t.append(' ', word(action, () => { t.hidden = true; fn(); }, 'sm')); t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, action ? 7000 : 2600);
  }
  const open = [];
  function modal(onClose, cls) {
    const w = el('div', 'nmodal'), box = el('div', 'nbox ' + (cls || '')); box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); w.append(box); document.body.append(w);
    const back = document.activeElement; let down = null;
    const m = { box, close() { const i = open.indexOf(m); if (i < 0) return; open.splice(i, 1); w.remove(); if (onClose) onClose(); if (back && back.isConnected) back.focus(); } };
    w.addEventListener('mousedown', (e) => { down = e.target; }); w.addEventListener('click', (e) => { if (e.target === w && down === w) m.close(); }); open.push(m); return m;
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && open.length && !document.getElementById('paker-set')) { e.stopPropagation(); open[open.length - 1].close(); } }, true);

  /* ====================== lista do odhaczania ====================== */
  function checklist(get, o) {
    const root = el('div', 'nlist');
    function line(i) {
      const r = el('div', 'nitem' + (i.done ? ' done' : '')); r.dataset.id = i.id; const c = el('input'); c.type = 'checkbox'; c.checked = i.done; c.setAttribute('aria-label', i.t || T('Dodaj pozycję…'));
      c.onclick = (e) => e.stopPropagation(); c.onchange = () => { setItem(get(), i.id, { done: c.checked }); draw(); };
      let t;
      if (o.edit) {
        t = el('input'); t.type = 'text'; t.value = i.t; t.maxLength = 500;
        t.oninput = () => setItem(get(), i.id, { t: t.value });
        t.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); add.focus(); } else if (e.key === 'Backspace' && !t.value) { e.preventDefault(); dropItems(get(), [i.id]); draw(); add.focus(); } };
      } else t = el('span', '', i.t);
      r.append(c, t); if (o.edit) r.append(btn('x', T('Usuń'), () => { dropItems(get(), [i.id]); draw(); })); return r;
    }
    const add = el('input', 'nadd'); add.type = 'text'; add.placeholder = T('Dodaj pozycję…'); add.maxLength = 500; add.setAttribute('aria-label', T('Dodaj pozycję…'));
    const push = (lines) => { const n = get(), l = lines.map((s) => s.trim()).filter(Boolean); add.value = ''; if (l.length) { change(n, { items: n.items.concat(l.map((s) => P.item(s))) }); draw(); add.focus(); } }; // pole puste przed odrysowaniem, inaczej „blur” dopisałby pozycję drugi raz
    add.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); push([add.value]); } };
    add.onblur = () => { if (add.value.trim()) { const v = add.value; add.value = ''; const n = get(); if (n) { change(n, { items: n.items.concat(P.item(v.trim())) }); draw(); } } };
    add.onpaste = (e) => { const t = e.clipboardData.getData('text'); if (/\n/.test(t)) { e.preventDefault(); push(t.split('\n')); } };
    let shape = '';
    function draw() {
      const n = get(); if (!n) return;
      const now = P.items(n).map((i) => i.id + (i.done ? 1 : 0) + (o.edit ? '' : i.t)).join();
      if (now === shape && root.childNodes.length) { // ten sam układ: nie wymieniamy pól, bo klawiatura telefonu gubiłaby pisane słowo
        if (o.edit) for (const i of P.items(n)) { const x = root.querySelector('[data-id="' + i.id + '"] input[type=text]'); if (x && x !== document.activeElement && x.value !== i.t) x.value = i.t; } return;
      }
      shape = now; const f = document.activeElement, id = f && f.closest && root.contains(f) && f.type === 'text' && f !== add ? f.closest('.nitem').dataset.id : null, at = id ? f.selectionStart : 0, inAdd = f === add;
      const all = P.items(n), todo = all.filter((i) => !i.done), done = all.filter((i) => i.done), max = o.max || 1e9;
      root.replaceChildren(...todo.slice(0, max).map(line)); if (o.add) root.append(add);
      if (done.length) {
        const h = el('div', 'ndone', T('Odhaczone ({n})', { n: done.length }));
        if (o.edit) h.append(word(T('Odznacz wszystkie'), () => { const now = Date.now(), x = get(); change(x, { items: x.items.map((i) => (i.done ? Object.assign({}, i, { done: false, u: Math.max(now, i.u + 1) }) : i)) }); draw(); }, 'sm'), word(T('Usuń odhaczone'), () => { dropItems(get(), P.items(get()).filter((i) => i.done).map((i) => i.id)); draw(); }, 'sm'));
        root.append(h, ...done.slice(0, Math.max(0, max - todo.length)).map(line));
      }
      if (inAdd) add.focus(); else if (id) { const b = root.querySelector('[data-id="' + id + '"] input[type=text]'); if (b) { b.focus(); b.setSelectionRange(at, at); } }
    }
    draw(); return { root, draw, add };
  }
  function due(n) { const d = el('span', 'ndue' + (n.due && n.due < Date.now() ? ' late' : '')); d.textContent = '⏰ ' + dueText(n); return d; }

  /* ====================== edycja ====================== */
  const local = (t) => { const d = new Date(t - new Date(t).getTimezoneOffset() * 60000); return d.toISOString().slice(0, 16); };
  let voice = null;
  function edit(id, fresh) {
    const get = () => byId(id); if (!get()) return;
    const m = modal(() => { listeners = listeners.filter((f) => f !== outside); if (recs) recs.stop(); const n = get(); if (n && !n.title && !n.body && !P.items(n).length && !P.recs(n).length && !n.due) put([{ id: n.id, u: Date.now() + 1, del: 1 }]); tell(); });
    const b = m.box, paint = () => { const n = get(); if (n) b.dataset.color = n.color; };
    const head = el('div', 'nh'), title = el('input', 'ntitle'); title.type = 'text'; title.maxLength = 200; title.placeholder = T('Tytuł'); title.setAttribute('aria-label', T('Tytuł')); title.value = get().title; title.oninput = () => change(get(), { title: title.value });
    head.append(title, btn('x', T('Zamknij'), m.close)); b.append(head);
    const recs = voice ? voice.block(get, () => { if (area && get()) { area.value = get().body; area.scrollTop = area.scrollHeight; } }) : null; if (recs) b.append(recs.root);
    const mid = el('div', 'nmid'); b.append(mid); let list = null, area = null;
    function body() {
      mid.replaceChildren(); list = area = null;
      if (get().list) { list = checklist(get, { edit: true, add: true }); mid.append(list.root); }
      else { area = el('textarea', 'narea'); area.placeholder = T('Treść notatki…'); area.setAttribute('aria-label', T('Treść notatki…')); area.value = get().body; area.oninput = () => change(get(), { body: area.value }); mid.append(area); }
    }
    const rem = el('div', 'nrem');
    function reminder() {
      rem.replaceChildren(); const n = get(), l = el('label', '', T('Przypomnij') + ' '), i = el('input'); i.type = 'datetime-local'; if (n.due) i.value = local(n.due);
      const set = (t) => { change(get(), { due: t, dom: t ? new Date(t).getDate() : 0, rep: t ? get().rep : '' }); if (t) { if (desktop) desktop.background(); if (android && android.askNotifications) android.askNotifications(); } reminder(); };
      i.onchange = () => { const t = new Date(i.value).getTime(); set(Number.isFinite(t) ? t : 0); }; l.append(i); rem.append(l);
      if (n.due) {
        const s = el('select'); s.setAttribute('aria-label', T('Powtarzaj')); for (const r of P.REPEATS) { const x = el('option', '', T(REP[r])); x.value = r; s.append(x); } s.value = n.rep; s.onchange = () => { change(get(), { rep: s.value }); }; rem.append(s, word(T('Usuń przypomnienie'), () => set(0), 'sm'));
      } else {
        const at = (days, h) => { const d = new Date(); d.setDate(d.getDate() + days); d.setHours(h, 0, 0, 0); return d.getTime(); };
        rem.append(word(T('Za godzinę'), () => set(Math.ceil((Date.now() + 3600000) / 60000) * 60000), 'sm')); if (new Date().getHours() < 18) rem.append(word(T('Dziś wieczorem'), () => set(at(0, 18)), 'sm')); rem.append(word(T('Jutro rano'), () => set(at(1, 8)), 'sm'));
      }
    }
    const foot = el('div', 'nrow nfoot'), kind = word('', () => { const n = get(); change(n, n.list ? P.toText(n, Date.now()) : P.toList(n)); body(); label(); });
    const label = () => { kind.textContent = get().list ? T('Zmień na tekst') : T('Zmień na listę'); };
    const colors = el('div', 'ncolors'); P.COLORS.forEach((c, k) => { const x = el('button', 'ncol'); x.type = 'button'; x.dataset.color = c; x.title = T('Kolor {n}', { n: k + 1 }); x.setAttribute('aria-label', x.title); x.onclick = () => { change(get(), { color: c }); paint(); mark(); }; colors.append(x); });
    const mark = () => colors.childNodes.forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.color === get().color)));
    foot.append(kind, colors, el('span', 'sp'), ...(voice && voice.canAdd ? [btn('mic', T('Dopisz głosem'), () => voice.add(get, () => outside()))] : []), btn('share', T('Kopiuj'), () => { copy(P.asText(get())); toast(T('Skopiowano')); }), btn('del', T('Usuń'), () => { const n = get(); m.close(); if (byId(n.id)) remove(n); }));
    if (desktop) foot.append(word(pins[id] ? T('Odepnij od pulpitu') : T('Przypnij do pulpitu'), (e) => { pin(id, !pins[id]).then(() => { e.target.textContent = pins[id] ? T('Odepnij od pulpitu') : T('Przypnij do pulpitu'); }); }, 'pri'));
    b.append(rem, foot); body(); reminder(); label(); paint(); mark();
    const outside = () => { const n = get(); if (!n) { m.close(); return; } if (recs) recs.draw(); if (document.activeElement !== title) title.value = n.title; if (!!list !== n.list) body(); else if (list) list.draw(); else if (document.activeElement !== area) area.value = n.body; paint(); };
    listeners.push(outside);
    (fresh ? title : list ? list.add : area).focus();
  }
  function remove(n) { put([{ id: n.id, u: Date.now(), del: 1 }]); if (desktop && pins[n.id]) pin(n.id, false); toast(T('Usunięto notatkę'), T('Cofnij'), () => put([Object.assign({}, n, { u: Date.now() + 1 })])); }
  async function pin(id, on) { pins = await desktop.pin(id, on); tell(); if (on) toast(T('Karteczka jest na pulpicie. Program działa dalej przy zegarze i uruchamia się z systemem.')); }

  /* ====================== lista karteczek ====================== */
  function board(root) {
    let q = '', kind = 'all';
    const bar = el('div', 'nbar'), search = el('input'); search.type = 'search'; search.placeholder = T('Szukaj…'); search.setAttribute('aria-label', T('Szukaj')); search.oninput = () => { q = search.value; draw(); };
    const make = (o) => { const n = P.create(Object.assign({ color: P.COLORS[P.alive(notes).length % P.COLORS.length] }, o)); put([n]); edit(n.id, true); };
    const chips = el('div', 'chips'); for (const [k, t] of [['all', 'Wszystkie'], ['list', 'Listy'], ['due', 'Przypomnienia']]) { const c = el('button', 'chip', T(t)); c.type = 'button'; c.onclick = () => { kind = k; draw(); }; c.dataset.k = k; chips.append(c); }
    const sb = btn('sync', T('Synchronizacja'), () => { const m = modal(() => stop()); const h = el('div', 'nh'); h.append(el('b', '', T('Synchronizacja')), btn('x', T('Zamknij'), () => m.close())); const p = el('div'); m.box.append(h, p); const stop = syncPanel(p); });
    if (voice && voice.any) { const v = word('', () => voice.talk(), 'pri vsay'); v.append(btn('mic', '', () => voice.talk()).firstChild, T('Powiedz')); bar.append(v); }
    bar.append(word('+ ' + T('Nowa notatka'), () => make({}), 'pri'), word('+ ' + T('Nowa lista'), () => make({ list: true })), search, chips); if (canSync) bar.append(sb);
    const grid = el('div', 'ngrid'), line = el('div', 'nstate'); root.append(bar, grid, line);
    function card(n) {
      const c = el('article', 'ncard'); c.dataset.color = n.color; c.tabIndex = 0; c.setAttribute('role', 'button'); c.setAttribute('aria-label', P.label(n) || T('Bez tytułu')); c.onclick = () => edit(n.id); c.onkeydown = (e) => { if (e.target === c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); edit(n.id); } };
      if (n.title) c.append(el('b', 'nt', n.title)); if (n.list) c.append(checklist(() => byId(n.id), { max: 8 }).root); else if (n.body) c.append(el('div', 'nb', n.body.slice(0, 600))); if (n.due) c.append(due(n)); if (P.recs(n).length) c.append(el('span', 'ndue', '🎤 ' + window.PakerVoice.clock(P.recs(n).reduce((s, r) => s + r.d, 0))));
      const a = el('div', 'nact'); a.append(btn('top', T('Trzymaj na górze listy'), () => change(n, { top: !n.top }), n.top ? 'on' : '')); if (desktop) a.append(btn('pin', pins[n.id] ? T('Odepnij od pulpitu') : T('Przypnij do pulpitu'), () => pin(n.id, !pins[n.id]), pins[n.id] ? 'on' : '')); a.append(btn('del', T('Usuń'), () => remove(n))); c.append(a); return c;
    }
    let last = '';
    function draw() {
      const l = P.sorted(notes).filter((n) => P.matches(n, q, kind, LANG)), sig = JSON.stringify([l, pins, Math.floor(Date.now() / 60000)]);
      chips.childNodes.forEach((c) => { c.classList.toggle('on', c.dataset.k === kind); c.setAttribute('aria-pressed', String(c.dataset.k === kind)); });
      sb.classList.toggle('on', syncState.on && !syncState.err); sb.classList.toggle('bad', !!syncState.err || !!syncState.expired); line.hidden = !canSync; line.textContent = canSync ? syncLine() : '';
      if (sig === last) return; last = sig; const f = document.activeElement, i = f ? [...grid.children].findIndex((c) => c === f) : -1;
      grid.replaceChildren(...(l.length ? l.map(card) : [el('div', 'empty', P.alive(notes).length ? T('Brak wyników') : T('Zapisz tu listę zakupów, pomysł albo przypomnienie.'))])); if (i >= 0 && grid.children[i]) grid.children[i].focus();
    }
    listeners.push(draw); draw();
  }

  /* ====================== karteczka na pulpicie ====================== */
  function stickyView() {
    document.body.className = 'sticky'; const get = () => byId(sticky), box = el('div', 'nstick'), head = el('div', 'nsh'), title = el('span', 'nst'); document.body.append(box);
    let on = params.get('top') === '1'; const up = btn('up', T('Zawsze na wierzchu'), () => { on = !on; desktop.onTop(sticky, on); up.classList.toggle('on', on); }, on ? 'on' : '');
    head.append(title, up, btn('open', T('Otwórz notatkę'), () => desktop.show(sticky)), btn('x', T('Odepnij od pulpitu'), () => desktop.pin(sticky, false))); box.append(head);
    const mid = el('div', 'nmid'); box.append(mid); const foot = el('div'); box.append(foot); let list = null, area = null;
    function draw() {
      const n = get(); if (!n) return; box.dataset.color = n.color; title.textContent = n.title || (n.list ? T('Lista') : T('Notatka'));
      if (n.list && !list) { area = null; list = checklist(get, { add: true }); mid.replaceChildren(list.root); } else if (n.list) list.draw();
      else { if (!area) { list = null; area = el('textarea', 'narea'); area.setAttribute('aria-label', T('Treść notatki…')); area.oninput = () => change(get(), { body: area.value }); mid.replaceChildren(area); } if (document.activeElement !== area) area.value = n.body; }
      foot.replaceChildren(); if (n.due) foot.append(due(n));
    }
    listeners.push(draw); draw();
  }

  if (window.PakerVoiceUI && !sticky && !ring) voice = window.PakerVoiceUI({ el, btn, word, modal, toast, T, LANG, P, change, byId, put, edit, read, write, notes: () => notes });
  window.pakerSpeak = () => { if (window.pakerMode) window.pakerMode('notes'); if (voice && !open.length) voice.talk('note'); }; // skrót „Powiedz notatkę” pod ikoną programu
  window.PakerNotesView = { voice, modals: open, board, edit, syncPanel, T, el, word };
  window.pakerOpenNote = (id) => { if (window.pakerMode) window.pakerMode('notes'); if (byId(id) && !open.length) edit(id); };
  async function init() {
    document.documentElement.lang = LANG;
    if (desktop) {
      const s = await desktop.all(); notes = P.merge(s.notes, []); pins = s.pins; syncState = s.sync;
      desktop.onChange((s2) => { merged(s2.notes); pins = s2.pins; syncState = s2.sync; tell(); }); desktop.onOpen((id) => window.pakerOpenNote(id));
    } else {
      notes = P.merge(read('notes', []), []); if (sync) syncState = sync.state();
      window.addEventListener('storage', (e) => { if (e.key === 'paker-notepad-notes' && merged(read('notes', []))) tell(); });
      setInterval(() => { tick(); tell(); }, 15000); setInterval(() => { if (!document.hidden && syncState.on) syncNow(); }, 60000);
      document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (merged(read('notes', []))) tell(); tick(); if (syncState.on) syncNow(); } });
    }
    if (background) { tick(); if (sync && syncState.on) await sync.sync(); alarms(); android.bgDone(); return; }
    if (sticky) { stickyView(); return; }
    if (ring) { document.body.className = 'sticky ring'; const b = el('div', 'nstick'); document.body.append(b); const n = byId(ring); if (n) { b.dataset.color = n.color; b.append(ringView(n, () => window.close())); } return; }
    alarms(); tick(); if (sync && syncState.on) syncNow();
    if (window.pakerReady) window.pakerReady(); if (voice) voice.sweep(); if (android && android.startVoice && android.startVoice()) window.pakerSpeak(); if (android && android.startNote) { const id = android.startNote(); if (id) window.pakerOpenNote(id); }
  }
  window.PakerNotesView.ready = init();
})();
