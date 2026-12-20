/* Notatnik by Paker — logika wspólna (kodowania, końce wierszy, szukanie i zamiana, statystyki).
   Działa w przeglądarce, w Electronie, w WebView na Androidzie i w Node (testy). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PakerNotepad = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const MAX_BYTES = 20 * 1024 * 1024;
  const ENCODINGS = ['UTF-8', 'UTF-8 BOM', 'UTF-16 LE', 'UTF-16 BE', 'Windows-1250', 'Windows-1252', 'ISO-8859-2'];

  function validUtf8(b) {
    try { new TextDecoder('utf-8', { fatal: true }).decode(b); return true; } catch (e) { return false; }
  }

  /* Rozpoznaje kodowanie po BOM, a bez niego: poprawny UTF-8, w innym razie Windows-1250. */
  function detectEncoding(b) {
    if (b.length >= 3 && b[0] === 0xEF && b[1] === 0xBB && b[2] === 0xBF) return 'UTF-8 BOM';
    if (b.length >= 2 && b[0] === 0xFF && b[1] === 0xFE) return 'UTF-16 LE';
    if (b.length >= 2 && b[0] === 0xFE && b[1] === 0xFF) return 'UTF-16 BE';
    if (validUtf8(b)) return 'UTF-8';
    return 'Windows-1250';
  }

  function decode(b, enc) {
    enc = enc || detectEncoding(b);
    let start = 0;
    if (enc === 'UTF-8 BOM' && b.length >= 3 && b[0] === 0xEF && b[1] === 0xBB && b[2] === 0xBF) start = 3;
    if ((enc === 'UTF-16 LE' && b[0] === 0xFF && b[1] === 0xFE) || (enc === 'UTF-16 BE' && b[0] === 0xFE && b[1] === 0xFF)) start = 2;
    const label = enc === 'UTF-8 BOM' ? 'utf-8' : enc.toLowerCase().replace(' le', 'le').replace(' be', 'be').replace(/\s/g, '');
    return new TextDecoder(label).decode(b.subarray(start));
  }

  const CP1250 = 'ŚŤŹŁ¤Ą¦§¨©Ş«¬­®Ż°±˛ł´µ¶·¸ąş»Ľ˝ľż';
  /* Kodowanie jednobajtowe: tylko to, co da się odwzorować; reszta zamieniana na „?”. */
  function encode(text, enc) {
    if (enc === 'UTF-8' || !enc) return new TextEncoder().encode(text);
    if (enc === 'UTF-8 BOM') {
      const t = new TextEncoder().encode(text), o = new Uint8Array(t.length + 3);
      o.set([0xEF, 0xBB, 0xBF]); o.set(t, 3); return o;
    }
    if (enc === 'UTF-16 LE' || enc === 'UTF-16 BE') {
      const le = enc === 'UTF-16 LE', o = new Uint8Array(2 + text.length * 2);
      o[0] = le ? 0xFF : 0xFE; o[1] = le ? 0xFE : 0xFF;
      for (let i = 0; i < text.length; i++) {
        const c = text.charCodeAt(i);
        o[2 + i * 2 + (le ? 0 : 1)] = c & 255; o[2 + i * 2 + (le ? 1 : 0)] = c >> 8;
      }
      return o;
    }
    const table = singleByteTable(enc), out = new Uint8Array(text.length * 2); let n = 0;
    for (const ch of text) {
      const cp = ch.codePointAt(0);
      if (cp < 0x80) out[n++] = cp;
      else { const v = table.get(ch); out[n++] = v === undefined ? 63 : v; }
    }
    return out.slice(0, n);
  }

  const tableCache = {};
  function singleByteTable(enc) {
    if (tableCache[enc]) return tableCache[enc];
    const label = enc.toLowerCase(), dec = new TextDecoder(label), m = new Map();
    for (let i = 0x80; i < 256; i++) {
      const ch = dec.decode(Uint8Array.of(i));
      if (ch !== '\uFFFD' && !m.has(ch)) m.set(ch, i);
    }
    return (tableCache[enc] = m);
  }

  /* Koniec wiersza: dominujący w tekście (CRLF / LF / CR); mieszany liczy się jako najczęstszy. */
  function detectEol(text) {
    let crlf = 0, lf = 0, cr = 0;
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i);
      if (c === 13) { if (text.charCodeAt(i + 1) === 10) { crlf++; i++; } else cr++; }
      else if (c === 10) lf++;
    }
    if (!crlf && !lf && !cr) return 'LF';
    return crlf >= lf && crlf >= cr ? 'CRLF' : lf >= cr ? 'LF' : 'CR';
  }
  const normalizeEol = (t) => t.replace(/\r\n?/g, '\n');
  const withEol = (t, eol) => eol === 'CRLF' ? t.replace(/\n/g, '\r\n') : eol === 'CR' ? t.replace(/\n/g, '\r') : t;

  /* ---------- szukanie i zamiana ---------- */
  function escapeRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function makeRegex(query, o) {
    o = o || {};
    if (!query) return null;
    let flags = 'g' + (o.matchCase ? '' : 'i') + 'u';
    let src = o.regex ? query : escapeRe(query);
    if (o.wholeWord) src = '\\b(?:' + src + ')\\b';
    try { return new RegExp(src, flags); } catch (e) { return null; }
  }
  /* Zwraca listę trafień [{start, end}], z limitem; puste trafienia regexu są pomijane. */
  function findAll(text, query, o, limit) {
    const re = makeRegex(query, o);
    if (!re) return [];
    const out = [], max = limit || 100000;
    let m;
    while ((m = re.exec(text)) && out.length < max) {
      if (m[0] === '') { re.lastIndex++; continue; }
      out.push({ start: m.index, end: m.index + m[0].length });
    }
    return out;
  }
  function replaceAll(text, query, repl, o) {
    const re = makeRegex(query, o);
    if (!re) return { text, count: 0 };
    const count = findAll(text, query, o).length;
    const out = o && o.regex ? text.replace(re, repl) : text.replace(re, () => repl);
    return { text: out, count };
  }

  /* ---------- statystyki i pozycje ---------- */
  function lineCol(text, pos) {
    let line = 1, last = -1;
    for (let i = text.indexOf('\n'); i !== -1 && i < pos; i = text.indexOf('\n', i + 1)) { line++; last = i; }
    return { line, col: pos - last };
  }
  function lineStart(text, line) {
    if (line <= 1) return 0;
    let pos = 0;
    for (let n = 1; n < line; n++) { const i = text.indexOf('\n', pos); if (i === -1) return text.length; pos = i + 1; }
    return pos;
  }
  const countLines = (t) => { let n = 1; for (let i = t.indexOf('\n'); i !== -1; i = t.indexOf('\n', i + 1)) n++; return n; };
  function stats(text) {
    const words = (text.match(/[\p{L}\p{N}_'’-]+/gu) || []).length;
    return { chars: [...text].length, words, lines: countLines(text) };
  }
  function baseName(p) { return String(p || '').split(/[\\/]/).pop(); }
  function safeFileName(n, fallback) {
    n = String(n || '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').replace(/^[. ]+|[. ]+$/g, '').slice(0, 100);
    if (/^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i.test(n)) n = '_' + n;
    return n || fallback || 'document.txt';
  }
  const BAD_EXT = /\.(exe|bat|cmd|com|msi|scr|ps1|vbs|lnk|dll|reg|jar|pif|hta|cpl)$/i;
  const isSafeSaveName = (n) => typeof n === 'string' && n.length <= 100 && n === safeFileName(n) && /\.[A-Za-z0-9]{1,8}$/.test(n) && !BAD_EXT.test(n);

  // Only public application context. Never include a document name or text.
  function feedbackLink(lang, platform) {
    const params = new URLSearchParams({app:'notepad',lang:lang==='pl'?'pl':'en'});
    if (platform==='Android'||platform==='Web') params.set('platform',platform);
    return 'https://pakersoft.com/feedback/index.html#'+params.toString();
  }

  return { feedbackLink, MAX_BYTES, ENCODINGS, detectEncoding, decode, encode, detectEol, normalizeEol, withEol, makeRegex, findAll, replaceAll, lineCol, lineStart, countLines, stats, baseName, safeFileName, isSafeSaveName };
});
