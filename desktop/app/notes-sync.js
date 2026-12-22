/* Synchronizacja notatek przez Dysk Google użytkownika (ukryty folder programu, zakres drive.appdata – program nie widzi innych plików).
   Każde urządzenie zapisuje wyłącznie własny plik i czyta pliki pozostałych, więc dwa urządzenia nie nadpiszą sobie zmian. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./notes-core.js'), require('./notes-config.js'));
  else root.PakerSync = factory(root.PakerNotes, root.PAKER_GOOGLE);
})(typeof self !== 'undefined' ? self : this, function (P, G) {
  const CLIENT = G && G.id || '', KEY = G && G.key || '', ready = !!(CLIENT && KEY);
  const SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
  const OAUTH = 'https://oauth2.googleapis.com/', API = 'https://www.googleapis.com/';
  const form = (o) => new URLSearchParams(o).toString();
  class AuthError extends Error {}

  /* io: { http(method, url, headers, body) -> {status, text}, load() -> stan, save(stan), notes() -> [], put([]) } */
  function make(io) {
    let running = null, again = false, login = null, access = null;
    const st = () => { const s = io.load() || {}; if (!s.dev) { s.dev = P.uid(); io.save(s); } return s; };
    const json = (r) => { try { return JSON.parse(r.text); } catch (e) { return {}; } };
    const post = async (path, o) => { const r = await io.http('POST', OAUTH + path, { 'Content-Type': 'application/x-www-form-urlencoded' }, form(o)); return { status: r.status, j: json(r) }; };

    async function start(show) {
      const mine = login = {};
      const r = await post('device/code', { client_id: CLIENT, scope: SCOPE });
      if (!r.j.device_code) throw new Error('device');
      show({ url: r.j.verification_url || 'https://www.google.com/device', code: r.j.user_code });
      const end = Date.now() + (r.j.expires_in || 1800) * 1000; let wait = (r.j.interval || 5) * 1000;
      while (login === mine && Date.now() < end) {
        await new Promise((ok) => setTimeout(ok, wait));
        if (login !== mine) return false;
        const t = await post('token', { client_id: CLIENT, client_secret: KEY, device_code: r.j.device_code, grant_type: 'urn:ietf:params:oauth:grant-type:device_code' }).catch(() => null);
        if (login !== mine) return false;
        if (t && t.j.refresh_token) { const s = st(); io.save({ dev: s.dev, rt: t.j.refresh_token }); access = { t: t.j.access_token, exp: Date.now() + (t.j.expires_in || 3600) * 1000 }; login = null; return true; }
        if (t && t.j.error === 'slow_down') wait += 5000;
        else if (t && t.j.error && t.j.error !== 'authorization_pending') { login = null; throw new Error(t.j.error); }
      }
      if (login === mine) login = null;
      return false;
    }
    const cancel = () => { login = null; };
    async function logout() {
      login = null; const s = st(); access = null; io.save({ dev: s.dev });
      if (s.rt) await post('revoke', { token: s.rt }).catch(() => {});
    }
    async function token(force) {
      if (!force && access && access.exp > Date.now() + 60000) return access.t;
      const s = st(); if (!s.rt) throw new AuthError('none');
      const r = await post('token', { client_id: CLIENT, client_secret: KEY, refresh_token: s.rt, grant_type: 'refresh_token' });
      if (r.j.access_token) { access = { t: r.j.access_token, exp: Date.now() + (r.j.expires_in || 3600) * 1000 }; return access.t; }
      if (r.j.error === 'invalid_grant') { io.save({ dev: s.dev, expired: true }); throw new AuthError('expired'); }
      throw new Error('token ' + r.status);
    }
    async function call(method, path, type, body) {
      for (let k = 0; ; k++) {
        const h = { Authorization: 'Bearer ' + await token(k > 0) }; if (type) h['Content-Type'] = type;
        const r = await io.http(method, API + path, h, body || '');
        if (r.status === 401 && !k) continue;
        if (r.status < 200 || r.status > 299) { const e = new Error('Drive ' + r.status + ' ' + String(r.text).slice(0, 300)); e.status = r.status; throw e; }
        return r;
      }
    }
    async function once() {
      const s = st(); const seen = s.seen || {}, name = 'notatki-' + s.dev + '.json';
      const files = []; let page = '';
      do { const j = json(await call('GET', 'drive/v3/files?spaces=appDataFolder&pageSize=100&fields=nextPageToken,files(id,name,md5Checksum,modifiedTime)' + (page ? '&pageToken=' + encodeURIComponent(page) : ''))); files.push(...(j.files || [])); page = j.nextPageToken || ''; } while (page && files.length < 1000);
      let incoming = []; const fresh = {}; const old = [];
      for (const f of files) {
        if (!/^notatki-[a-z0-9]+\.json$/.test(f.name) || f.name === name) continue;
        if (seen[f.id] !== f.md5Checksum) { const d = json(await call('GET', 'drive/v3/files/' + encodeURIComponent(f.id) + '?alt=media')); if (!d || !Array.isArray(d.notes)) continue; incoming = P.merge(incoming, d.notes); }
        fresh[f.id] = f.md5Checksum;
        if (Date.parse(f.modifiedTime) < Date.now() - 120 * P.DAY) old.push(f.id);
      }
      if (incoming.length) await io.put(incoming); // put łączy z bieżącym stanem, więc zmiany z chwili pobierania nie giną
      const body = JSON.stringify({ v: 1, notes: P.merge(await io.notes(), []) }), own = files.filter((f) => f.name === name);
      if (!own.length || s.sent !== body.length + ':' + hash(body)) {
        if (own.length) await call('PATCH', 'upload/drive/v3/files/' + encodeURIComponent(own[0].id) + '?uploadType=media', 'application/json; charset=UTF-8', body);
        else { const b = 'paker' + P.uid(); await call('POST', 'upload/drive/v3/files?uploadType=multipart', 'multipart/related; boundary=' + b, `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name, parents: ['appDataFolder'] })}\r\n--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${body}\r\n--${b}--`); }
      }
      for (const id of old) await call('DELETE', 'drive/v3/files/' + encodeURIComponent(id)).catch(() => {}); // treść dawno nieużywanego urządzenia jest już w naszym pliku
      const now = st(); if (now.rt !== s.rt) return; // w trakcie wylogowano
      io.save(Object.assign({}, now, { seen: fresh, sent: body.length + ':' + hash(body), at: Date.now(), err: '' }));
    }
    function hash(t) { let a = 5381, b = 52711; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = (a * 33) ^ c; b = (b * 31) ^ c; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); }
    function sync() {
      if (!st().rt) return Promise.resolve(false);
      if (running) { again = true; return running; }
      running = (async () => {
        try { do { again = false; await once(); } while (again); return true; }
        catch (e) { const s = st(); io.save(Object.assign({}, s, { err: e instanceof AuthError ? 'auth' : e.status === 403 ? 'denied' : 'net', why: String(e && e.message || e).slice(0, 300) })); return false; }
        finally { running = null; }
      })();
      return running;
    }
    const state = () => { const s = st(); return { ready, on: !!s.rt, expired: !!s.expired, at: s.at || 0, err: s.err || '', busy: !!running, login: !!login }; };
    return { start, cancel, logout, sync, state };
  }
  return { make, ready, OAUTH, API, SCOPE };
});
