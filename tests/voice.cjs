/* Układanie wypowiedzi w listy i przypomnienia. */
const assert = require('assert'), V = require('../shared/voice-core.js');
const now = new Date(2026, 11, 23, 10, 0).getTime(), D = (d, h, m) => new Date(2026, 11, d, h, m || 0).getTime(), N = { shop: 'Lista zakupów', list: 'Lista' };
const list = (t, l, want, title) => { const r = V.parse(t, l, now, N); assert.equal(r.kind, 'list', t + ' → ' + r.kind); assert.deepEqual(r.items, want, t); if (title) assert.equal(r.title, title, t); };
const rem = (t, l, due, title, rep) => { const r = V.parse(t, l, now, N); assert.equal(r.kind, 'reminder', t); assert.equal(new Date(r.due).toString(), new Date(due).toString(), t); if (title) assert.equal(r.title, title, t); assert.equal(r.rep, rep || '', t); };
list('Stwórz listę zakupów. Muszę kupić mleko, chleb, 2 kilo ziemniaków i masło.', 'pl', ['Mleko', 'Chleb', '2 kilo ziemniaków', 'Masło'], 'Lista zakupów');
list('Czwórz listę zakupów. Muszę kupić mleko, chleb, 2 kilo ziemniaków i masło.', 'pl', ['Mleko', 'Chleb', '2 kilo ziemniaków', 'Masło'], 'Lista zakupów'); // tak przesłyszał się prawdziwy silnik
list('stwórz listę zakupów muszę kupić mleko chleb dwa kilo ziemniaków masło i ser żółty', 'pl', ['Mleko', 'Chleb', 'Dwa kilo ziemniaków', 'Masło', 'Ser żółty']);
list('muszę kupić jajka, śmietanę 18% oraz papier toaletowy', 'pl', ['Jajka', 'Śmietanę 18%', 'Papier toaletowy'], 'Lista zakupów');
list('Zrób listę rzeczy do spakowania: paszport, ładowarka, 1,5 litra wody', 'pl', ['Paszport', 'Ładowarka', '1,5 litra wody'], 'Lista rzeczy do spakowania');
list('Create a shopping list. I need to buy milk, bread and two apples.', 'en', ['Milk', 'Bread', 'Two apples'], 'Lista zakupów');
list('Erstelle eine Einkaufsliste: Milch, Brot und Butter', 'de', ['Milch', 'Brot', 'Butter'], 'Lista zakupów');
list('Fais une liste de courses : lait, pain et beurre', 'fr', ['Lait', 'Pain', 'Beurre'], 'Lista zakupów');
list('Haz una lista de la compra: leche, pan y huevos', 'es', ['Leche', 'Pan', 'Huevos'], 'Lista zakupów');
list('Создай список покупок: молоко, хлеб и масло', 'ru', ['Молоко', 'Хлеб', 'Масло'], 'Lista zakupów');
list('创建购物清单，牛奶，面包和鸡蛋', 'zh', ['牛奶', '面包', '鸡蛋'], 'Lista zakupów');
rem('Przypomnij mi jutro o 17.30, żeby zadzwonić do mamy.', 'pl', D(24, 17, 30), 'Zadzwonić do mamy');
rem('Przypomnij mi jutro o siedemnastej trzydzieści, żeby zadzwonić do mamy', 'pl', D(24, 17, 30), 'Zadzwonić do mamy');
rem('przypomnij mi o piątej kupić kwiaty', 'pl', D(23, 17), 'Kupić kwiaty');
rem('przypomnij mi o ósmej rano o lekach', 'pl', D(24, 8));
rem('Przypomnij mi za dwadzieścia minut wyjąć pranie', 'pl', now + 20 * 60000, 'Wyjąć pranie');
rem('Przypomnij mi za godzinę wyłączyć piekarnik', 'pl', now + 3600000, 'Wyłączyć piekarnik');
rem('Przypomnij mi za pół godziny o obiedzie', 'pl', now + 1800000);
rem('Przypomnij mi w piątek o 12 wizyta u dentysty', 'pl', D(25, 12), 'Wizyta u dentysty');
rem('Przypomnij mi 30 grudnia o 9:15 zapłacić za prąd', 'pl', D(30, 9, 15), 'Zapłacić za prąd');
rem('Przypomnij mi codziennie o 20 wziąć witaminy', 'pl', D(23, 20), 'Wziąć witaminy', 'day');
rem('przypomnij mi co poniedziałek o 7:30 wystawić śmieci', 'pl', D(28, 7, 30), 'Wystawić śmieci', 'week');
rem('Przypomnij mi pojutrze wieczorem podlać kwiaty', 'pl', D(25, 18), 'Podlać kwiaty');
rem('Remind me tomorrow at 5 pm to call mom', 'en', D(24, 17), 'Call mom');
rem('Remind me in 20 minutes to check the oven', 'en', now + 20 * 60000, 'Check the oven');
rem('Erinnere mich morgen um 17 Uhr an den Arzt', 'de', D(24, 17), 'Arzt');
rem('Напомни мне завтра в 17:30 позвонить маме', 'ru', D(24, 17, 30), 'Позвонить маме');
rem('明天下午5点提醒我开会', 'zh', D(24, 17), '开会');
{ const r = V.parse('Przypomnij mi o rachunku', 'pl', now, N); assert.equal(r.kind, 'reminder'); assert(r.guess); }
{ const r = V.parse('Pomysł na prezent. Małgosia wspominała o nowej książce kucharskiej.', 'pl', now, N); assert.equal(r.kind, 'note'); assert.equal(r.title, 'Pomysł na prezent'); assert.equal(r.body, 'Małgosia wspominała o nowej książce kucharskiej.'); }
{ const r = V.parse('Dzisiaj rozmawiałem z szefem i ustaliliśmy termin', 'pl', now, N); assert.equal(r.kind, 'note'); assert.equal(r.due, 0); }
const who = (i) => 'Osoba ' + i, d = V.dialogue([{ who: 1, text: 'Dzień dobry.' }, { who: 1, text: 'Jak się pan nazywa?' }, { who: 0, text: 'Marek.' }, { who: 1, text: '' }, { who: 0, text: 'Kowalski.' }], who);
assert.equal(d, 'Osoba 1: Dzień dobry. Jak się pan nazywa?\n\nOsoba 2: Marek. Kowalski.'); assert.deepEqual(V.speakers(d, who), ['Osoba 1', 'Osoba 2']);
assert.equal(V.rename(d, 'Osoba 2', 'Marek $& :'), 'Osoba 1: Dzień dobry. Jak się pan nazywa?\n\nMarek $&: Marek. Kowalski.');
assert.equal(new DataView(V.wavHead(32000)).getUint32(40, true), 32000); assert.equal(V.clock(3725), '1:02:05'); assert.equal(V.clock(65), '1:05');
for (const l of V.LANGS) for (const t of ['', '   ', '!!!', 'a', '12', 'lista']) V.parse(t, l, now, N);
console.log('OK – układanie wypowiedzi (' + V.LANGS.length + ' języków)');
