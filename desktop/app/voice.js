/* Notatki głosowe: dyktowanie, dyktafon i wywiad z podziałem na osoby. Ten sam wygląd wszędzie; różni się tylko to, co umie urządzenie:
   Android – rozpoznawanie mowy systemu i własny silnik, komputer – własny silnik, przeglądarka – jej rozpoznawanie mowy i dyktafon. */
(function () {
  const V = window.PakerVoice, M = window.PakerVoiceModels, desk = window.paker && window.paker.voice ? window.paker.voice : null, A = window.PakerAndroid && window.PakerAndroid.voice ? window.PakerAndroid : null;
  if (window.PAKER_BACKGROUND) return;
  const ID = /^[a-z0-9-]{1,40}$/i;

  /* ====================== urządzenie ====================== */
  let events = []; const emit = (e) => events.slice().forEach((f) => f(e));
  const on = (f) => { events.push(f); return () => { events = events.filter((x) => x !== f); }; };
  if (A) window.pakerVoice = (json) => { try { emit(JSON.parse(json)); } catch (e) { /* uszkodzona wiadomość */ } };
  if (desk) desk.onEvent(emit);
  const until = (type, match) => new Promise((ok) => { const off = on((e) => { if (e.type === type && (!match || match(e))) { off(); ok(e); } }); });

  /* nagrania w przeglądarce: IndexedDB */
  let dbp = null;
  const db = () => dbp || (dbp = new Promise((ok, no) => { const r = indexedDB.open('paker-notepad-voice', 1); r.onupgradeneeded = () => { r.result.createObjectStore('chunks', { autoIncrement: true }).createIndex('id', 'id'); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }));
  const tx = async (mode, fn) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('chunks', mode), q = fn(t.objectStore('chunks')); t.oncomplete = () => ok(q && q.result); t.onerror = () => no(t.error); }); };
  const webRec = {
    begin: async (id) => { await webRec.remove(id); }, append: (id, bytes) => tx('readwrite', (s) => s.add({ id, bytes })), end: async () => {},
    all: (id) => tx('readonly', (s) => s.index('id').getAll(id)),
    length: async (id) => (await webRec.all(id)).reduce((a, c) => a + c.bytes.byteLength, 0) / 2 / V.RATE,
    blob: async (id) => { const c = await webRec.all(id); return new Blob([V.wavHead(c.reduce((a, x) => a + x.bytes.byteLength, 0))].concat(c.map((x) => x.bytes)), { type: 'audio/wav' }); },
    remove: async (id) => { const keys = await tx('readonly', (s) => s.index('id').getAllKeys(id)); if (keys.length) await tx('readwrite', (s) => { keys.forEach((k) => s.delete(k)); }); },
    sweep: async (ids) => { const have = await tx('readonly', (s) => s.getAll()); for (const id of new Set(have.map((c) => c.id))) if (!ids.includes(id)) await webRec.remove(id); },
  };
  const files = desk || webRec;

  /* mikrofon w komputerze i przeglądarce: 16 kHz, zapis co dwie sekundy, więc nagła awaria zabiera najwyżej końcówkę */
  let live = null;
  async function micStart(id, level) {
    const media = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: true, autoGainControl: true } });
    try {
      await files.begin(id); const ctx = new AudioContext({ sampleRate: V.RATE }), src = ctx.createMediaStreamSource(media), node = ctx.createScriptProcessor(4096, 1, 1), me = { id, n: 0, buf: [], wait: Promise.resolve(), failed: false, paused: false };
      const flush = () => { if (!me.buf.length) return; const len = me.buf.reduce((a, b) => a + b.length, 0), out = new Int16Array(len); let o = 0; for (const b of me.buf) { out.set(b, o); o += b.length; } me.buf = []; me.wait = me.wait.then(() => files.append(id, out.buffer)).then((r) => { if (r === false) me.failed = true; }, () => { me.failed = true; }); };
      node.onaudioprocess = (e) => {
        const x = e.inputBuffer.getChannelData(0), y = new Int16Array(x.length); let max = 0;
        for (let i = 0; i < x.length; i++) { const v = Math.max(-1, Math.min(1, x[i])); y[i] = v * 32767; if (v > max) max = v; else if (-v > max) max = -v; }
        me.buf.push(y); me.n += y.length; if (me.buf.length >= 8) flush(); level(max, me.n / V.RATE);
      };
      src.connect(node); node.connect(ctx.destination); if (ctx.state === 'suspended') await ctx.resume();
      live = Object.assign(me, { async stop() { live = null; node.onaudioprocess = null; src.disconnect(); node.disconnect(); media.getTracks().forEach((t) => t.stop()); flush(); await me.wait; await files.end(id); ctx.close(); if (me.failed) throw new Error('write'); return me.n / V.RATE; } });
    } catch (e) { media.getTracks().forEach((t) => t.stop()); throw e; }
  }
  const rec = {
    async start(id, level) {
      if (!A) return micStart(id, level);
      const r = until('rec', (e) => e.id === id && (e.on || e.err)), off = on((e) => { if (e.type === 'level') level(e.v, e.sec); if (e.type === 'rec' && !e.on) off(); }); A.recStart(id); const e = await r; if (e.err) throw new Error(e.err);
    },
    async stop(id) { if (!A) return live ? live.stop() : 0; const r = until('rec', (e) => e.id === id && !e.on); A.recStop(); const e = await r; if (e.err) throw new Error(e.err); return e.sec; },
    length: async (id) => (A ? A.recLength(id) : files.length(id)),
    remove: async (id) => (A ? A.recRemove(id) : files.remove(id)),
    sweep: async (ids) => (A ? A.recSweep(JSON.stringify(ids)) : files.sweep(ids)),
    async save(id, name) { if (A) A.recShare(id, name); else if (desk) return desk.save(id, name); else { const u = URL.createObjectURL(await webRec.blob(id)), a = document.createElement('a'); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000); } return true; },
  };
  /* odtwarzanie: jedno na raz */
  const player = (() => {
    let now = null, audio = null, url = '', timer = 0; const tell = (p) => { if (now) now.fn(p); };
    function halt() { clearInterval(timer); if (A) A.recPause(); if (audio) audio.pause(); if (now) { const n = now; now = null; n.fn({ playing: false }); } }
    return { halt, id: () => now && now.id,
      async play(id, at, fn) {
        halt(); now = { id, fn };
        if (A) { A.recPlay(id, Math.round(at * 1000)); timer = setInterval(() => { const s = JSON.parse(A.recPos()); if (!now) return; if (s.playing) tell({ playing: true, pos: s.pos / 1000 }); else { const n = now; now = null; clearInterval(timer); n.fn({ playing: false, end: true }); } }, 250); return; }
        if (!audio) audio = new Audio(); if (url) URL.revokeObjectURL(url); url = ''; const src = desk ? await desk.url(id) : (url = URL.createObjectURL(await webRec.blob(id)));
        audio.src = src; audio.onended = () => { const n = now; now = null; if (n) n.fn({ playing: false, end: true }); }; audio.ontimeupdate = () => tell({ playing: true, pos: audio.currentTime }); await audio.play(); if (at) audio.currentTime = at;
      },
      seek(s) { if (!now) return; if (A) A.recSeek(Math.round(s * 1000)); else audio.currentTime = s; } };
  })();

  /* rozpoznawanie „na żywo”: systemowe w Androidzie albo wbudowane w przeglądarkę */
  const Web = !desk && !A && (window.SpeechRecognition || window.webkitSpeechRecognition);
  function listen(lang, fn) { // fn({ partial } | { final } | { err }); zwraca funkcję kończącą
    if (A) { const off = on((e) => { if (e.type === 'speech') fn(e); }); A.speechStart(lang); return () => { A.speechStop(); setTimeout(off, 4000); }; }
    let alive = true, r = null; const tags = { en: 'en-US', pt: 'pt-PT', cs: 'cs-CZ', uk: 'uk-UA', zh: 'zh-CN' };
    const run = () => { r = new Web(); r.lang = tags[lang] || lang + '-' + lang.toUpperCase(); r.continuous = true; r.interimResults = true;
      r.onresult = (e) => { let p = ''; for (let i = e.resultIndex; i < e.results.length; i++) { if (e.results[i].isFinal) fn({ final: e.results[i][0].transcript }); else p += e.results[i][0].transcript; } fn({ partial: p }); };
      r.onerror = (e) => { if (e.error !== 'no-speech' && e.error !== 'aborted') { alive = false; fn({ err: e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'permission' : e.error }); } }; r.onend = () => { if (alive) run(); }; r.start(); };
    run(); return () => { alive = false; r.stop(); };
  }

  /* silnik na urządzeniu */
  const engine = {
    any: !!((desk && desk.engine) || (A && A.engine())),
    state: async () => (desk ? desk.state() : JSON.parse(A.modelState())),
    download: () => (desk ? desk.download() : A.modelDownload()), cancel: () => (desk ? desk.cancel() : A.modelCancel()), drop: () => (desk ? desk.drop() : A.modelDrop()),
    async run(id, people) { const r = until('text', (e) => e.id === id); if (desk) desk.run(id, people); else A.voiceRun(id, people); const e = await r; if (e.err) throw new Error(e.err); return e.parts; },
  };

  /* ====================== interfejs (dostaje narzędzia z notes.js) ====================== */
  window.PakerVoiceUI = function (k) {
    const { el, btn, word, modal, toast, T, LANG, P, change, byId, put, edit, read, write } = k;
    const person = (i) => T('Osoba {n}', { n: i }), names = { shop: T('Lista zakupów'), list: T('Lista') }, fits = M.LANGS.includes(LANG), smart = engine.any && fits, liveOk = !!(A && A.speech()) || !!Web;
    const fail = (e) => toast(/permission|NotAllowed|denied/i.test(String((e && e.name) || '') + (e && e.message)) ? T('Zezwól programowi na używanie mikrofonu.') : /NotFound|nomic/i.test(String((e && e.name) || '') + (e && e.message)) ? T('Nie znaleziono mikrofonu.') : /network/i.test(String(e && e.message)) ? T('Do rozpoznawania mowy potrzebny jest teraz internet.') : T('Nie udało się. Spróbuj ponownie.'));
    const jobs = new Map(), opened = new Map(); let watchers = []; const fresh = (nid) => { const f = opened.get(nid); if (f) f(); };
    const tellJobs = () => watchers.slice().forEach((f) => f());
    on((e) => { if (e.type === 'progress' && jobs.has(e.id)) { Object.assign(jobs.get(e.id), { part: e.part }); tellJobs(); } });

    /* pobranie składników: wyjaśnienie, przycisk, postęp */
    function modelPanel(ready) {
      const box = el('div', 'vmodel'); let alive = true;
      async function draw() {
        const s = await engine.state(); if (!alive) return; if (s.ready) { alive = false; off(); ready(); return; }
        box.replaceChildren();
        if (s.busy) { const p = el('progress'); p.max = 1; p.value = s.total ? s.got / s.total : 0; box.append(el('p', '', T('Pobieram rozpoznawanie mowy: {p}%', { p: Math.floor(p.value * 100) })), p, word(T('Anuluj'), () => engine.cancel())); return; }
        box.append(el('p', '', T('Żeby program zamieniał mowę na tekst, pobierz raz składniki (ok. 520 MB). Potem działa bez internetu, a nagrania nie opuszczają urządzenia.')));
        if (s.err) box.append(el('p', 'nbad', s.err === 'space' ? T('Za mało wolnego miejsca. Potrzeba 1,3 GB.') : T('Pobieranie nie powiodło się. Sprawdź internet i spróbuj ponownie.')));
        box.append(word(T('Pobierz'), () => engine.download(), 'pri'));
      }
      const off = on((e) => { if (e.type === 'model') draw(); }); draw(); box.stop = () => { alive = false; off(); }; return box;
    }

    /* duży przycisk mikrofonu z poziomem głosu */
    function micButton(fn) { const b = el('button', 'vmic'); b.type = 'button'; b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="m" d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/><rect class="s" x="7" y="7" width="10" height="10" rx="2"/></svg>'; b.onclick = fn; b.state = (onNow, label) => { b.classList.toggle('on', onNow); b.setAttribute('aria-label', label); b.title = label; }; b.level = (v) => b.style.setProperty('--v', Math.min(1, v * 1.6).toFixed(2)); return b; }

    /* mówienie → tekst. root: gdzie rysować, done(text) */
    function dictation(root, done, hint) {
      let stop = null, id = '', text = '', busy = false, dead = false, panel = null; const view = el('div', 'vlive', hint), mic = micButton(() => (busy ? 0 : stop ? finish() : begin())), state = el('p', 'vstate'), idle = () => { mic.state(false, T('Mów')); mic.level(0); state.textContent = T('Naciśnij mikrofon i mów'); };
      const show = (p) => { view.textContent = (text + ' ' + (p || '')).trim() || hint; view.classList.toggle('has', !!(text || p)); };
      async function begin() {
        busy = true; text = ''; show();
        try {
          if (liveOk) stop = listen(LANG, (e) => { if (dead) return; if (e.final) { text = (text + ' ' + e.final).trim(); show(); } else if (e.partial != null) show(e.partial); if (e.v != null) mic.level(e.v); if (e.err) { stop = null; idle(); if (text) finish(); else fail(new Error(e.err)); } });
          else { id = P.uid(); await rec.start(id, (v, s) => { mic.level(v); state.textContent = T('Słucham…') + ' ' + V.clock(s); }); stop = () => rec.stop(id); }
          mic.state(true, T('Gotowe')); state.textContent = T('Słucham… Naciśnij, gdy skończysz.');
        } catch (e) { idle(); fail(e); } busy = false;
      }
      async function finish() {
        const s = stop; stop = null; busy = true; mic.state(false, T('Mów')); mic.level(0); state.textContent = T('Zapisuję…');
        try { if (liveOk) { const last = A ? Promise.race([until('speech', (e) => e.done), new Promise((r) => setTimeout(r, 3500))]) : new Promise((r) => setTimeout(r, 500)); if (s) s(); await last; } else { await s(); state.textContent = T('Zamieniam na tekst…'); text = (await engine.run(id, -1)).map((p) => p.text).join(' '); rec.remove(id); } } catch (e) { if (!dead) fail(e); }
        busy = false; if (dead) return; if (text.trim()) done(text.trim()); else { idle(); toast(T('Nic nie usłyszałem. Spróbuj jeszcze raz.')); }
      }
      const ui = () => { if (dead) return; root.replaceChildren(view, mic, state); idle(); };
      if (liveOk) { ui(); begin(); } else if (smart) engine.state().then((s) => { if (dead) return; if (s.ready) { ui(); begin(); } else { panel = modelPanel(() => { ui(); }); root.replaceChildren(panel); } });
      else root.replaceChildren(el('p', '', T('To urządzenie nie ma rozpoznawania mowy. Możesz użyć dyktafonu.')));
      return () => { dead = true; if (panel) panel.stop(); if (stop) { const s = stop; stop = null; Promise.resolve(s()).then(() => { if (id) rec.remove(id); }).catch(() => {}); } };
    }

    /* okno „Powiedz”: notatka, dyktafon albo wywiad */
    function talk(auto) {
      let mode = auto || read('voice-mode', 'note'), clean = () => {}, busyRec = null; const m = modal(() => { clean(); if (busyRec) busyRec(); }, 'small'), b = m.box; b.classList.add('vbox');
      const head = el('div', 'nh'); head.append(el('b', '', T('Powiedz')), btn('x', T('Zamknij'), m.close)); const tabs = el('div', 'chips vtabs'), body = el('div', 'vbody'); b.append(head, tabs, body);
      for (const [key, t] of [['note', 'Notatka lub lista'], ['rec', 'Dyktafon'], ['talk', 'Wywiad']]) { const c = el('button', 'chip', T(t)); c.type = 'button'; c.dataset.k = key; c.onclick = () => { if (busyRec) return; mode = key; write('voice-mode', key); draw(); }; tabs.append(c); }
      function draw() {
        clean(); clean = () => {}; tabs.childNodes.forEach((c) => { c.classList.toggle('on', c.dataset.k === mode); c.setAttribute('aria-pressed', String(c.dataset.k === mode)); }); body.replaceChildren();
        if (mode === 'note') { clean = dictation(body, (t) => { const n = P.create(from(t)); put([n]); m.close(); edit(n.id); }, T('Na przykład: „stwórz listę zakupów, muszę kupić mleko, chleb i masło” albo „przypomnij mi jutro o 17 zadzwonić do mamy”.')); return; }
        let id = '', nid = '', people = 2, wait = false; const time = el('div', 'vtime', '0:00'), state = el('p', 'vstate', mode === 'rec' ? T('Nagranie zostanie w notatce na tym urządzeniu.') : T('Program nagra rozmowę i rozdzieli, kto co mówi.')), row = el('div', 'nrow vpeople'), mic = micButton(() => (wait ? 0 : id ? end() : start()));
        const idle = () => { mic.state(false, T('Nagraj')); mic.level(0); }; idle();
        if (mode === 'talk') { if (!smart) state.textContent = fits ? T('Rozdzielanie osób działa w programie na Windows, Linux i Androida. Tu nagrasz samą rozmowę.') : T('Rozdzielanie osób nie zna jeszcze tego języka. Nagrasz samą rozmowę.'); else { row.append(el('span', '', T('Ile osób mówi?'))); for (const x of [2, 3, 4, 0]) { const c = el('button', 'chip' + (x === people ? ' on' : ''), x ? String(x) : T('nie wiem')); c.type = 'button'; c.onclick = () => { people = x; row.querySelectorAll('.chip').forEach((y) => y.classList.toggle('on', y === c)); }; row.append(c); } } }
        async function start() {
          wait = true; const r = P.uid();
          try {
            player.halt(); await rec.start(r, (v, s) => { mic.level(v); time.textContent = V.clock(s); }); id = r;
            const n = P.create({ title: (mode === 'rec' ? T('Nagranie') : T('Wywiad')) + ', ' + new Intl.DateTimeFormat(LANG, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(Date.now()), recs: [{ id: r, d: 0, u: Date.now() }] }); nid = n.id; put([n]); // notatka od razu, żeby awaria nie zgubiła nagrania
            busyRec = () => end(true); window.pakerNagrywa = true; mic.state(true, T('Zatrzymaj')); state.textContent = T('Nagrywam… Naciśnij, żeby zakończyć.'); row.hidden = true; tabs.hidden = true;
          } catch (e) { idle(); fail(e); } wait = false;
        }
        async function end(closing) {
          const r = id; id = ''; busyRec = null; window.pakerNagrywa = false; wait = true; let sec = 0; try { sec = await rec.stop(r); } catch (e) { fail(e); sec = await rec.length(r); }
          const n = byId(nid); if (n) change(n, { recs: P.recs(n).map((x) => (x.id === r ? { id: r, d: Math.round(sec * 10) / 10, u: Date.now() } : x)) });
          if (mode === 'talk' && smart) engine.state().then((s) => { if (s.ready) toText(nid, r, people); else write('voice-people', people); }); if (!closing) { m.close(); edit(nid); } else toast(T('Nagranie jest zapisane w notatkach.'));
        }
        body.append(time, mic, state, row);
      }
      draw();
    }
    const from = (t) => { const r = V.parse(t, LANG, Date.now(), names); return { title: r.title, body: r.body, list: r.kind === 'list', items: r.items.map((x) => P.item(x)), due: r.due, rep: r.rep, dom: r.due ? new Date(r.due).getDate() : 0, color: P.COLORS[P.alive(k.notes()).length % P.COLORS.length] }; };

    async function toText(nid, id, people) {
      if (jobs.has(id)) return; jobs.set(id, { part: 0 }); tellJobs();
      try {
        const parts = await engine.run(id, people), n = byId(nid), t = people === -1 ? parts.map((p) => p.text).join(' ').trim() : V.dialogue(parts, person); jobs.delete(id);
        if (!t) toast(T('W nagraniu nie słychać mowy.')); else if (n) { change(n, n.list ? { items: n.items.concat(V.splitItems(t, LANG).map((x) => P.item(x))) } : { body: (n.body ? n.body + '\n\n' : '') + t }); fresh(nid); toast(T('Tekst jest gotowy.')); }
      } catch (e) { jobs.delete(id); fail(e); } tellJobs();
    }

    /* nagrania w otwartej notatce */
    function block(get, show) {
      const nid = get().id; opened.set(nid, show);
      const root = el('div', 'vrecs'), lens = {}; let shape = '', at = {}, panel = null;
      function row(r) {
        const w = el('div', 'vrec'), have = lens[r.id] > 0, dur = lens[r.id] || r.d, line = el('div', 'nrow'), t = el('span', 'vt'), bar = el('input'); bar.type = 'range'; bar.min = 0; bar.max = Math.max(1, dur); bar.step = 0.1; bar.value = at[r.id] || 0; bar.setAttribute('aria-label', T('Miejsce w nagraniu')); const clock = () => { t.textContent = V.clock(+bar.value) + ' / ' + V.clock(dur); }; clock();
        if (!have) { w.append(el('p', 'nhint', '🎤 ' + V.clock(r.d) + ' · ' + T('Nagranie jest na innym urządzeniu.'))); return w; }
        const play = btn('play', T('Odtwórz'), async () => { if (player.id() === r.id) { player.halt(); return; } try { await player.play(r.id, +bar.value >= dur - 0.3 ? 0 : +bar.value, (p) => { play.classList.toggle('go', p.playing); if (p.pos != null) { bar.value = p.pos; at[r.id] = p.pos; clock(); } if (p.end) { bar.value = 0; at[r.id] = 0; clock(); } }); play.classList.add('go'); } catch (e) { fail(e); } }); play.classList.toggle('go', player.id() === r.id);
        bar.oninput = () => { at[r.id] = +bar.value; clock(); player.seek(+bar.value); };
        line.append(play, bar, t, btn('save', T('Zapisz nagranie do pliku'), () => rec.save(r.id, (get().title || T('Nagranie')).replace(/[\\/:*?"<>|,.\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) + '.wav')), btn('del', T('Usuń nagranie'), () => { if (!confirm(T('Usunąć nagranie? Tekst notatki zostanie.'))) return; if (player.id() === r.id) player.halt(); change(get(), { recs: P.recs(get()).map((x) => (x.id === r.id ? { id: r.id, u: Date.now(), del: 1 } : x)) }); rec.remove(r.id); draw(); })); w.append(line);
        if (smart) {
          const job = jobs.get(r.id), more = el('div', 'nrow');
          if (job) { const p = el('progress'); p.max = 1; if (job.part) p.value = job.part; more.append(el('span', '', T('Zamieniam na tekst…')), p); }
          else { more.append(word(T('Zamień na tekst'), () => go(r.id, -1), 'sm'), word(T('Rozdziel osoby'), () => ask(r.id), 'sm')); }
          w.append(more);
        }
        return w;
      }
      const go = (id, people) => engine.state().then((s) => { if (s.ready) { toText(get().id, id, people); return; } if (panel) return; panel = modelPanel(() => { panel.remove(); panel = null; toText(get().id, id, people); }); root.append(panel); });
      function ask(id) { const m = modal(null, 'small'), h = el('div', 'nh'), r = el('div', 'nrow'); h.append(el('b', '', T('Ile osób mówi?')), btn('x', T('Zamknij'), m.close)); for (const x of [2, 3, 4, 0]) r.append(word(x ? String(x) : T('nie wiem'), () => { m.close(); go(id, x); })); m.box.append(h, r); }
      function nameThem() {
        const list = V.speakers(get().body, person), m = modal(null, 'small'), h = el('div', 'nh'), f = el('div', 'vnames'); h.append(el('b', '', T('Nazwij osoby')), btn('x', T('Zamknij'), m.close)); const inputs = list.map((s) => { const l = el('label', '', s), i = el('input', 'nadd'); i.type = 'text'; i.maxLength = 60; l.append(i); f.append(l); return [s, i]; });
        const r = el('div', 'nrow end'); r.append(word(T('Gotowe'), () => { let t = get().body; for (const [s, i] of inputs) if (i.value.trim()) t = V.rename(t, s, i.value); change(get(), { body: t }); fresh(nid); m.close(); }, 'pri')); m.box.append(h, f, r); if (inputs[0]) inputs[0][1].focus();
      }
      function draw() {
        const n = get(); if (!n) return; const list = P.recs(n), who = list.length && !n.list ? V.speakers(n.body, person) : [], s = JSON.stringify([list, lens, [...jobs].filter(([id]) => list.some((r) => r.id === id)), who.length]); if (s === shape) return; shape = s;
        root.hidden = !list.length; root.replaceChildren(...list.map(row)); if (who.length > 1) root.append(word(T('Nazwij osoby'), nameThem, 'sm')); if (panel) root.append(panel);
        for (const r of list) if (!(r.id in lens)) { lens[r.id] = 0; rec.length(r.id).then((x) => { lens[r.id] = x || 0; draw(); }).catch(() => {}); }
      }
      watchers.push(draw); draw();
      return { root, draw, stop() { watchers = watchers.filter((f) => f !== draw); opened.delete(nid); if (panel) panel.stop(); if (P.recs(get() || { recs: [] }).some((r) => r.id === player.id())) player.halt(); } };
    }
    /* mikrofon w otwartej notatce: dopisuje pozycje albo tekst */
    function add(get, after) {
      const m = modal(() => stop(), 'small'), h = el('div', 'nh'), body = el('div', 'vbody'); m.box.classList.add('vbox'); h.append(el('b', '', get().list ? T('Dopisz do listy') : T('Dopisz do notatki')), btn('x', T('Zamknij'), m.close)); m.box.append(h, body);
      const stop = dictation(body, (t) => { const n = get(); if (n) { const r = V.parse(t, LANG, Date.now(), names); change(n, n.list ? { items: n.items.concat((r.kind === 'list' ? r.items : V.splitItems(t, LANG)).map((x) => P.item(x[0].toLocaleUpperCase() + x.slice(1)))) } : { body: (n.body ? n.body.replace(/\s+$/, '') + '\n' : '') + t }); fresh(n.id); } m.close(); after(); }, get().list ? T('Wymień, co dopisać, na przykład: „jajka, ser i pomidory”.') : T('Powiedz, co dopisać.'));
    }
    const any = liveOk || smart || !!(navigator.mediaDevices && window.isSecureContext) || !!A;
    return { any, canAdd: liveOk || smart, talk, add, block, sweep: () => rec.sweep(k.notes().filter((n) => !n.del).flatMap((n) => P.recs(n).map((r) => r.id)).filter((x) => ID.test(x))).catch(() => {}),
      settings(root) { if (!smart) return () => {}; const box = el('div'); root.append(box); const draw = async () => { const s = await engine.state(); box.replaceChildren(); if (s.ready) box.append(el('p', '', T('Rozpoznawanie mowy na urządzeniu jest pobrane.')), word(T('Usuń składniki (zwolni 710 MB)'), () => engine.drop())); }; const off = on((e) => { if (e.type === 'model') draw(); }); draw(); return off; } };
  };
})();
