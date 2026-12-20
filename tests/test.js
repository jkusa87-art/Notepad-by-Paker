const assert = require('assert');
const N = require('../shared/core.js');
const I = require('../shared/i18n.js');

// kodowania
const utf8 = new TextEncoder().encode('Zażółć gęślą jaźń');
assert.strictEqual(N.detectEncoding(utf8), 'UTF-8');
assert.strictEqual(N.decode(utf8), 'Zażółć gęślą jaźń');
for (const enc of ['UTF-8', 'UTF-8 BOM', 'UTF-16 LE', 'UTF-16 BE', 'Windows-1250', 'ISO-8859-2']) {
  const b = N.encode('Zażółć gęślą jaźń 123', enc);
  const back = N.decode(b, enc === 'UTF-8' ? undefined : enc);
  assert.strictEqual(back, 'Zażółć gęślą jaźń 123', enc);
  if (enc !== 'Windows-1250' && enc !== 'ISO-8859-2' && enc !== 'UTF-8') assert.strictEqual(N.detectEncoding(b), enc, 'detect ' + enc);
}
assert.strictEqual(N.detectEncoding(N.encode('ąę', 'Windows-1250')), 'Windows-1250');
assert.strictEqual(N.encode('€ ą', 'Windows-1252').length, 3); // „ą” nie istnieje w 1252 → „?”
assert.strictEqual(N.decode(N.encode('€ ą', 'Windows-1252'), 'Windows-1252'), '€ ?');

// UTF-8 BOM: nie wolno obcinać tekstu bez pełnego znacznika EF BB BF.
assert.strictEqual(N.decode(new TextEncoder().encode('\uF000abc'), 'UTF-8 BOM'), '\uF000abc');
assert.strictEqual(N.decode(Uint8Array.of(0xEF, 0xBB, 0xBF, 0x61), 'UTF-8 BOM'), 'a');
assert.strictEqual(N.decode(Uint8Array.of(0xEF), 'UTF-8 BOM'), '\uFFFD');

// końce wierszy
assert.strictEqual(N.detectEol('a\r\nb\r\nc'), 'CRLF');
assert.strictEqual(N.detectEol('a\nb\nc'), 'LF');
assert.strictEqual(N.detectEol('a\rb\rc'), 'CR');
assert.strictEqual(N.detectEol('abc'), 'LF');
assert.strictEqual(N.detectEol('a\r\nb\nc\nd'), 'LF');
assert.strictEqual(N.normalizeEol('a\r\nb\rc\nd'), 'a\nb\nc\nd');
assert.strictEqual(N.withEol('a\nb', 'CRLF'), 'a\r\nb');
assert.strictEqual(N.withEol('a\nb', 'CR'), 'a\rb');

// szukanie
assert.deepStrictEqual(N.findAll('Ala ma kota, ala ma psa', 'ala', {}), [{ start: 0, end: 3 }, { start: 13, end: 16 }]);
assert.strictEqual(N.findAll('Ala ala', 'ala', { matchCase: true }).length, 1);
assert.strictEqual(N.findAll('kot kotek', 'kot', { wholeWord: true }).length, 1);
assert.strictEqual(N.findAll('a1 b22 c333', '\\d+', { regex: true }).length, 3);
assert.strictEqual(N.findAll('x', '(', { regex: true }).length, 0); // zły regex nie wyrzuca wyjątku
assert.strictEqual(N.findAll('x', 'a*', { regex: true }).length, 0); // puste trafienia pomijane
assert.strictEqual(N.findAll('a.b', '.', {}).length, 1); // bez regexu kropka jest zwykłym znakiem
assert.strictEqual(N.findAll('zażółć', 'ŻÓŁ', {}).length, 1);

// zamiana
assert.deepStrictEqual(N.replaceAll('a-b-c', '-', '+', {}), { text: 'a+b+c', count: 2 });
assert.deepStrictEqual(N.replaceAll('a$b', '$', '$&$&', {}), { text: 'a$&$&b', count: 1 }); // dosłownie
assert.deepStrictEqual(N.replaceAll('jan kowalski', '(\\w+) (\\w+)', '$2 $1', { regex: true }), { text: 'kowalski jan', count: 1 });
assert.deepStrictEqual(N.replaceAll('abc', '', 'x', {}), { text: 'abc', count: 0 });

// pozycje i statystyki
assert.deepStrictEqual(N.lineCol('ab\ncd', 4), { line: 2, col: 2 });
assert.deepStrictEqual(N.lineCol('ab\ncd', 0), { line: 1, col: 1 });
assert.strictEqual(N.lineStart('ab\ncd\nef', 3), 6);
assert.strictEqual(N.lineStart('ab', 9), 2);
assert.strictEqual(N.countLines('a\nb\n'), 3);
assert.deepStrictEqual(N.stats('To jest test.\nDrugi wiersz'), { chars: 26, words: 5, lines: 2 });

// nazwy plików
assert.strictEqual(N.safeFileName('a/b:c*.txt'), 'a_b_c_.txt');
assert.strictEqual(N.safeFileName('CON.txt'), '_CON.txt');
assert.strictEqual(N.safeFileName(''), 'document.txt');
assert.ok(N.isSafeSaveName('notatka.txt'));
assert.ok(!N.isSafeSaveName('x.exe'));
assert.ok(!N.isSafeSaveName('../x.txt'));
assert.ok(!N.isSafeSaveName('bez-rozszerzenia'));

// tłumaczenia: każdy klucz ma 13 przekładów i takie same zmienne {…} we wszystkich językach
for (const [k, v] of Object.entries(I.D)) {
  assert.strictEqual(v.length, 13, k);
  const vars = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
  for (const t of v) assert.strictEqual(vars(t), vars(k), 'zmienne w „' + k + '” → „' + t + '”');
}
const en = I.translator('en');
assert.strictEqual(en('Wiersz {l}, kolumna {c}', { l: 3, c: 7 }), 'Ln 3, Col 7');
assert.strictEqual(I.pick('', ['de-AT']), 'de');
assert.strictEqual(I.pick('', ['ja']), 'en');
assert.strictEqual(I.APP_NAMES.pl, 'Notatnik by Paker');
console.log('Notatnik: testy OK');

// Feedback link contains only known public context; desktop does not guess the OS.
assert.strictEqual(N.feedbackLink('pl','Android'),'https://pakersoft.com/feedback/index.html#app=notepad&lang=pl&platform=Android');
assert.strictEqual(N.feedbackLink('en','Web'),'https://pakersoft.com/feedback/index.html#app=notepad&lang=en&platform=Web');
assert.strictEqual(N.feedbackLink('secret&x','C:/Users/Example/private.txt'),'https://pakersoft.com/feedback/index.html#app=notepad&lang=en');
