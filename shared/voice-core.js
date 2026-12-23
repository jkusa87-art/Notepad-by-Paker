/* Głos: zamiana wypowiedzi na notatkę, listę do odhaczania albo przypomnienie. Bez sieci i bez zgadywania: czego nie rozpozna, zostawia jako zwykły tekst. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PakerVoice = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const DAY = 86400000;
  /* list: słowo „lista”, shop: „zakupy”, buy: „kupić”, rem: „przypomnij”, and: spójniki, t0/t1/t2: dziś, jutro, pojutrze, wd: dni od niedzieli,
     at: „o” przed godziną, am/noon/pm: pory dnia, inn: „za”, min/hour/day: jednostki, every: „co/codziennie”, fill: słowa pomijane na początku */
  const L = {
    pl: { list: 'list[ęaeyo]', shop: 'zakup\\S*', buy: 'kupi[ćc]|kup|dokupi[ćc]', rem: 'przypomni?j\\S*|przypomnienie', and: 'i|oraz|a także|także|plus|potem|następnie|przecinek|jeszcze', t0: 'dzisiaj|dziś|dzis', t1: 'jutro', t2: 'pojutrze', wd: ['niedziel[ęa]', 'poniedziałek', 'wtorek', 'środ[ęa]', 'czwartek', 'piątek', 'sobot[ęa]'], at: 'o(?: godzinie)?|na godzinę', am: 'rano|z rana', noon: 'w południe', pm: 'po południu|wieczorem|wieczór', eve: 'wieczorem|wieczór', inn: 'za', min: 'minut\\S*', hour: 'godzin\\S*', day: 'dni|dzień', every: ['codziennie|co dzień|każdego dnia', 'co tydzień|co tygodni\\S*', 'co miesiąc'], fill: 'proszę|mi|mnie|że|żeby|żebym|aby|abym|o tym|muszę|mam|musimy|trzeba|chcę|chciał\\S*|potrzebuję|zapisz|zanotuj|dodaj|na niej|na listę|do listy|to|jest|a|i|no|więc', make: 'stwórz|utwórz|zrób|nowa|nową|przygotuj|zapisz|dodaj|otwórz' },
    en: { list: 'list', shop: 'shopping|grocer\\S*', buy: 'buy|get|pick up', rem: 'remind(?: me)?|reminder', and: 'and|plus|also|then|comma', t0: 'today|tonight', t1: 'tomorrow', t2: 'day after tomorrow', wd: ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'], at: 'at', am: 'in the morning|a\\.?m\\.?', noon: 'at noon|noon', pm: 'in the afternoon|in the evening|tonight|p\\.?m\\.?', eve: 'in the evening|tonight', inn: 'in', min: 'minutes?', hour: 'hours?', day: 'days?', every: ['every day|daily', 'every week|weekly', 'every month|monthly'], fill: 'please|me|to|that|i|we|need|have|must|want|should|add|write down|note|on it|the|a|an|of|with|for|it|so|about', make: 'create|make|new|start|add|open' },
    de: { list: 'liste|einkaufsliste|einkaufszettel', shop: 'einkauf\\S*', buy: 'kaufen|einkaufen|besorgen', rem: 'erinner\\S*', and: 'und|sowie|plus|dann|komma', t0: 'heute', t1: 'morgen', t2: 'übermorgen', wd: ['sonntag', 'montag', 'dienstag', 'mittwoch', 'donnerstag', 'freitag', 'samstag'], at: 'um', am: 'morgens|vormittags|früh', noon: 'mittags', pm: 'nachmittags|abends|heute abend', eve: 'abends|abend', inn: 'in', min: 'minuten?', hour: 'stunden?', day: 'tagen?', every: ['jeden tag|täglich', 'jede woche|wöchentlich', 'jeden monat|monatlich'], fill: 'bitte|mich|mir|daran|dass|ich|wir|muss|müssen|möchte|brauche|soll|an|den|die|das|der|eine|für|zu|uhr|mit', make: 'erstelle?|mach\\S*|neue|schreib\\S*' },
    fr: { list: 'liste', shop: 'courses|achats', buy: 'acheter|prendre', rem: 'rappell?e\\S*|rappel', and: 'et|plus|puis|aussi|virgule', t0: 'aujourd[’\']hui|ce soir', t1: 'demain', t2: 'après[- ]demain', wd: ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'], at: 'à', am: 'du matin|le matin|matin', noon: 'à midi|midi', pm: 'de l[’\']après-midi|l[’\']après-midi|du soir|le soir|ce soir', eve: 'soir', inn: 'dans', min: 'minutes?', hour: 'heures?', day: 'jours?', every: ['tous les jours|chaque jour', 'chaque semaine|toutes les semaines', 'chaque mois|tous les mois'], fill: 'moi|de|d[’\']|que|je|dois|il faut|faut|veux|voudrais|s[’\']il te plaît|du|des|la|le|les|une?|pour|avec', make: 'crée[rz]?|fais|faire|nouvelle|ajoute' },
    es: { list: 'lista', shop: 'compras?', buy: 'comprar', rem: 'recu[eé]rda\\S*|recordar\\S*|recordatorio', and: 'y|e|más|también|luego|coma', t0: 'hoy|esta noche', t1: 'mañana', t2: 'pasado mañana', wd: ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'], at: 'a las?', am: 'de la mañana|por la mañana', noon: 'al mediodía|a mediodía', pm: 'de la tarde|por la tarde|de la noche|por la noche|esta noche', eve: 'noche', inn: 'en|dentro de', min: 'minutos?', hour: 'horas?', day: 'días?', every: ['todos los días|cada día', 'cada semana|todas las semanas', 'cada mes|todos los meses'], fill: 'por favor|me|que|tengo|hay|debo|necesito|quiero|de|la|el|los|las|una?|para|con', make: 'crea\\S*|haz|hacer|nueva|añade' },
    it: { list: 'lista|elenco', shop: 'spesa|acquisti', buy: 'comprare|prendere', rem: 'ricorda\\S*|promemoria', and: 'e|ed|più|anche|poi|virgola', t0: 'oggi|stasera', t1: 'domani', t2: 'dopodomani', wd: ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'], at: 'alle|all[’\']', am: 'di mattina|del mattino|la mattina', noon: 'a mezzogiorno', pm: 'di pomeriggio|del pomeriggio|di sera|la sera|stasera', eve: 'sera|stasera', inn: 'tra|fra', min: 'minut[oi]', hour: 'or[ae]', day: 'giorn[oi]', every: ['ogni giorno|tutti i giorni', 'ogni settimana', 'ogni mese'], fill: 'per favore|mi|che|devo|dobbiamo|bisogna|voglio|di|della|del|la|il|lo|una?|per|con', make: 'crea\\S*|fai|fare|nuov[ao]|aggiungi' },
    pt: { list: 'lista', shop: 'compras', buy: 'comprar', rem: 'lembr\\S*', and: 'e|mais|também|depois|vírgula', t0: 'hoje', t1: 'amanhã', t2: 'depois de amanhã', wd: ['domingo', 'segunda(?:-feira)?', 'terça(?:-feira)?', 'quarta(?:-feira)?', 'quinta(?:-feira)?', 'sexta(?:-feira)?', 'sábado'], at: 'às?', am: 'da manhã|de manhã', noon: 'ao meio-dia|meio-dia', pm: 'da tarde|à tarde|da noite|à noite', eve: 'noite', inn: 'em|daqui a', min: 'minutos?', hour: 'horas?', day: 'dias?', every: ['todos os dias|cada dia', 'cada semana|toda semana', 'cada mês|todo mês'], fill: 'por favor|me|que|tenho|preciso|devo|quero|de|a|o|os|as|uma?|para|com', make: 'cri[ae]\\S*|faz\\S*|faça|nova|adicion\\S*' },
    nl: { list: 'lijst(?:je)?|boodschappenlijst(?:je)?', shop: 'boodschappen', buy: 'kopen|halen', rem: 'herinner\\S*', and: 'en|plus|ook|dan|komma', t0: 'vandaag|vanavond', t1: 'morgen', t2: 'overmorgen', wd: ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag'], at: 'om', am: '[’\']s ochtends|[’\']s morgens', noon: 'om twaalf uur [’\']s middags', pm: '[’\']s middags|[’\']s avonds|vanavond', eve: 'avond', inn: 'over', min: 'minuten?|minuut', hour: 'uren|uur', day: 'dagen|dag', every: ['elke dag|dagelijks', 'elke week|wekelijks', 'elke maand|maandelijks'], fill: 'alsjeblieft|me|mij|eraan|dat|ik|we|moet|moeten|wil|nodig|aan|om|te|de|het|een|voor|met|uur', make: 'maak|nieuwe|voeg' },
    cs: { list: 'seznam\\S*', shop: 'nákup\\S*', buy: 'koupit|nakoupit', rem: 'připom\\S*', and: 'a|plus|také|taky|potom|čárka', t0: 'dnes', t1: 'zítra', t2: 'pozítří', wd: ['neděli', 'pondělí', 'úterý', 'středu', 'čtvrtek', 'pátek', 'sobotu'], at: 'v|ve', am: 'ráno|dopoledne', noon: 'v poledne', pm: 'odpoledne|večer', eve: 'večer', inn: 'za', min: 'minut\\S*', hour: 'hodin\\S*', day: 'dn\\S*|den', every: ['každý den|denně', 'každý týden|týdně', 'každý měsíc|měsíčně'], fill: 'prosím|mi|že|abych|musím|musíme|mám|chci|potřebuji|potřebuju|je|třeba|na|hodin\\S*', make: 'vytvoř|udělej|nový|přidej' },
    sk: { list: 'zoznam\\S*', shop: 'nákup\\S*', buy: 'kúpiť|nakúpiť', rem: 'pripom\\S*', and: 'a|plus|aj|tiež|potom|čiarka', t0: 'dnes', t1: 'zajtra', t2: 'pozajtra', wd: ['nedeľu', 'pondelok', 'utorok', 'stredu', 'štvrtok', 'piatok', 'sobotu'], at: 'o', am: 'ráno|doobeda|predpoludním', noon: 'na obed|napoludnie', pm: 'poobede|popoludní|večer', eve: 'večer', inn: 'o|za', min: 'minút\\S*', hour: 'hodin\\S*|hodín', day: 'dn\\S*|deň', every: ['každý deň|denne', 'každý týždeň|týždenne', 'každý mesiac|mesačne'], fill: 'prosím|mi|že|aby som|musím|musíme|mám|chcem|potrebujem|treba|na|hodin\\S*', make: 'vytvor|urob|nový|pridaj' },
    uk: { list: 'список\\S*', shop: 'покуп\\S*', buy: 'купити', rem: 'нагада\\S*', and: 'і|й|та|також|плюс|потім|кома', t0: 'сьогодні', t1: 'завтра', t2: 'післязавтра', wd: ['неділю', 'понеділок', 'вівторок', 'середу', 'четвер', 'п[’\']ятницю', 'суботу'], at: 'о|об', am: 'ранку|вранці|зранку', noon: 'опівдні', pm: 'дня|вечора|ввечері|увечері', eve: 'веч\\S*', inn: 'через|за', min: 'хвилин\\S*', hour: 'годин\\S*', day: 'дн\\S*|день', every: ['щодня|кожного дня', 'щотижня|кожного тижня', 'щомісяця'], fill: 'будь ласка|мені|що|щоб|треба|потрібно|маю|хочу|я|про', make: 'створи|зроби|новий|додай' },
    ru: { list: 'список\\S*', shop: 'покуп\\S*', buy: 'купить', rem: 'напомни\\S*', and: 'и|также|плюс|потом|запятая', t0: 'сегодня', t1: 'завтра', t2: 'послезавтра', wd: ['воскресенье', 'понедельник', 'вторник', 'среду', 'четверг', 'пятницу', 'субботу'], at: 'в|во', am: 'утра|утром', noon: 'в полдень', pm: 'дня|вечера|вечером', eve: 'вечер\\S*', inn: 'через', min: 'минут\\S*', hour: 'час\\S*', day: 'дн\\S*|день', every: ['каждый день|ежедневно', 'каждую неделю|еженедельно', 'каждый месяц|ежемесячно'], fill: 'пожалуйста|мне|что|чтобы|надо|нужно|должен|должна|хочу|я|о|часов', make: 'создай|сделай|новый|добавь' },
    tr: { list: 'liste\\S*', shop: 'alışveriş', buy: 'al|almam lazım|almalıyım', rem: 'hatırlat\\S*', and: 've|ile|ayrıca|sonra|virgül', t0: 'bugün', t1: 'yarın', t2: 'öbür gün', wd: ['pazar', 'pazartesi', 'salı', 'çarşamba', 'perşembe', 'cuma', 'cumartesi'], at: 'saat', am: 'sabah', noon: 'öğlen', pm: 'öğleden sonra|akşam', eve: 'akşam', inn: '', min: 'dakika', hour: 'saat', day: 'gün', every: ['her gün', 'her hafta', 'her ay'], fill: 'lütfen|bana|bir|lazım|gerekiyor', make: 'oluştur|yap|yeni|ekle' },
    zh: { list: '清单|列表|单子', shop: '购物', buy: '买', rem: '提醒我?', and: '和|还有|以及|然后|逗号', t0: '今天|今晚', t1: '明天', t2: '后天', wd: ['星期[日天]|周[日天]', '星期一|周一', '星期二|周二', '星期三|周三', '星期四|周四', '星期五|周五', '星期六|周六'], at: '', am: '早上|上午', noon: '中午', pm: '下午|晚上|今晚', eve: '晚上|今晚', inn: '', min: '分钟', hour: '(?:个)?小时', day: '天', every: ['每天', '每周|每星期', '每月|每个月'], fill: '请|我|要|需要|得|帮我|一个|一下|的', make: '创建|新建|做|写|添加|列' },
  };
  const S = '(^|[\\s,.;:!?„”"“()]+)', E = '(?=$|[\\s,.;:!?„”"“()])'; // granice słowa, które rozumieją też ąćę i cyrylicę
  const rx = (src, zh, flags) => new RegExp((zh ? '()' : S) + '(' + src + ')' + (zh ? '' : E), flags || 'i');
  const up = (s) => (s ? s[0].toLocaleUpperCase() + s.slice(1) : s);
  const tidy = (s) => s.replace(/\s+/g, ' ').replace(/^[\s,.;:!?–-]+|[\s,;:–-]+$/g, '').replace(/\s+([,.;:!?])/g, '$1').trim();

  /* ===== liczebniki i godziny po polsku („o siedemnastej trzydzieści”, „za dwadzieścia minut”) ===== */
  const HOURS = ['zerow', 'pierwsz', 'drugi', 'trzeci', 'czwart', 'piąt', 'szóst', 'siódm', 'ósm', 'dziewiąt', 'dziesiąt', 'jedenast', 'dwunast', 'trzynast', 'czternast', 'piętnast', 'szesnast', 'siedemnast', 'osiemnast', 'dziewiętnast', 'dwudziest'];
  const NUM = { jed: 1, 'jedną': 1, 'jeden': 1, dwa: 2, dwie: 2, trzy: 3, cztery: 4, 'pięć': 5, 'sześć': 6, siedem: 7, osiem: 8, 'dziewięć': 9, 'dziesięć': 10, 'jedenaście': 11, 'dwanaście': 12, 'trzynaście': 13, 'czternaście': 14, 'piętnaście': 15, 'szesnaście': 16, siedemnaście: 17, osiemnaście: 18, 'dziewiętnaście': 19, 'dwadzieścia': 20, 'trzydzieści': 30, 'czterdzieści': 40, 'pięćdziesiąt': 50, 'kwadrans': 15,
    one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, fifteen: 15, twenty: 20, thirty: 30, forty: 40 };
  function digits(t) { // liczby słowami → cyframi, tylko tam, gdzie chodzi o czas
    let s = ' ' + t + ' ';
    s = s.replace(/(\s)o (?:godzinie )?(w pół do )?([a-ząćęłńóśźż]+?)(?:ej|iej)(?: (pierwsz|drugi|trzeci)ej)?(?: ([a-ząćęłńóśźż]+)(?: ([a-ząćęłńóśźż]+))?)?(?=[\s,.;!?])/gi, (m, sp, half, h, h2, a, b) => {
      let v = HOURS.indexOf(h.toLowerCase()); if (v < 0) return m; if (v === 20 && h2) v += HOURS.indexOf(h2.toLowerCase());
      const n1 = a && NUM[a.toLowerCase()], n2 = b && NUM[b.toLowerCase()]; let mm = 0, tail = '';
      if (n1 >= 1 && n1 < 60) { mm = n1; if (n1 >= 20 && n2 && n2 < 10) mm += n2; else if (b) tail = ' ' + b; } else tail = (a ? ' ' + a : '') + (b ? ' ' + b : '');
      if (half) { v -= 1; mm = 30; } return sp + 'o ' + v + (mm ? ':' + String(mm).padStart(2, '0') : '') + tail;
    });
    return s.replace(/(\s(?:za|in) )([\p{L}]+)(?: ([\p{L}]+))?(?= (?:minut|minute|godzin|hour|dni|day))/giu, (m, p, a, b) => { const x = NUM[a.toLowerCase()], y = b ? NUM[b.toLowerCase()] : 0; return x == null || y == null ? m : p + (x + y); }).trim();
  }

  const MONTHS = /(\d{1,2})\.?\s+(stycznia|lutego|marca|kwietnia|maja|czerwca|lipca|sierpnia|września|października|listopada|grudnia|january|february|march|april|may|june|july|august|september|october|november|december)/i;
  const MON = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'], MON_EN = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

  /* termin z wypowiedzi: { due, rep, rest } – rest to tekst bez słów o czasie; due = 0, gdy nic o czasie nie było */
  function when(text, lang, now) {
    const w = L[lang] || L.en, zh = lang === 'zh'; let s = digits(text), rep = '', day = null, h = -1, mi = 0, found = false;
    const cut = (r) => { const m = r.exec(s); if (!m) return null; s = s.slice(0, m.index) + (m[1] ? ' ' : '') + ' ' + s.slice(m.index + m[0].length); found = true; return m; };
    const base = new Date(now), at = (add) => { const d = new Date(now); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + add); return d; };
    /* za 20 minut, za godzinę, za pół godziny */
    const inn = w.inn ? '(?:' + w.inn + ')\\s*' : '', tail = lang === 'tr' ? '\\s*sonra' : zh ? '\\s*(?:后|之后)' : '';
    let m;
    if (lang === 'pl' && cut(rx('za pół godziny'))) return { due: up5(now + 30 * 60000), rep, rest: tidy(s) };
    if (lang === 'en' && cut(rx('in half an hour'))) return { due: up5(now + 30 * 60000), rep, rest: tidy(s) };
    if ((m = cut(rx(inn + '(\\d+|(?:an?|une?|eine[rn]?|una?|uma?|een|bir)\\s)?\\s*(?:' + w.min + ')' + tail, zh)))) return { due: up5(now + (parseInt(m[3], 10) || 1) * 60000), rep, rest: tidy(s) };
    if ((w.inn || tail) && (m = cut(rx(inn + '(\\d+|(?:an?|une?|eine[rn]?|una?|uma?|een|bir)\\s)?\\s*(?:' + w.hour + ')' + tail, zh)))) return { due: up5(now + (parseInt(m[3], 10) || 1) * 3600000), rep, rest: tidy(s) };
    w.every.forEach((e, i) => { if (!rep && cut(rx(e, zh))) rep = ['day', 'week', 'month'][i]; });
    const pick = (i) => { const d = at(0); d.setDate(d.getDate() + ((i - d.getDay() + 7) % 7 || 7)); return d; };
    if (lang === 'pl' && !rep) w.wd.forEach((d, i) => { if (!rep && cut(rx('(?:co|każd\\S*) ' + d))) { rep = 'week'; day = pick(i); } });
    if (!day && (m = cut(rx(w.t2, zh)))) day = at(2); if (!day && (m = cut(rx(w.t1, zh)))) day = at(1);
    if (!day && (m = new RegExp((zh ? '' : S) + '(?:' + w.t0 + ')' + (zh ? '' : E), 'i').exec(s))) { day = at(0); if (new RegExp(w.eve, 'i').test(m[0])) h = 18; cut(rx(w.t0, zh)); }
    if (!day && (m = MONTHS.exec(s))) { const k = m[2].toLowerCase(), mo = Math.max(MON.indexOf(k), MON_EN.indexOf(k)), d = new Date(base.getFullYear(), mo, +m[1]); if (d.getDate() === +m[1]) { if (d < at(0)) d.setFullYear(d.getFullYear() + 1); day = d; s = s.replace(m[0], ' '); found = true; } }
    if (!day) for (let i = 0; i < 7 && !day; i++) if (cut(rx('(?:(?:w|we|on|am|le|el|il|op|v|ve|vo|в|во|у|na|a|sul|no|na próxima)\\s+)?(?:next\\s+)?(?:' + w.wd[i] + ')', zh))) day = pick(i);
    if (!day && w.inn && (m = cut(rx(inn + '(\\d+)\\s*(?:' + w.day + ')', zh)))) day = at(+m[3]);
    /* godzina: 17:30, 17.30, o 17, at 5 pm, 17h30, 17 Uhr, 下午5点半 */
    const pmHint = new RegExp('(?:' + w.pm + ')', 'i'), amHint = new RegExp((zh ? '' : S) + '(?:' + w.am + ')' + (zh ? '' : E), 'i');
    if (cut(rx(w.noon, zh))) h = 12;
    else if ((m = cut(new RegExp((zh ? '()' : S) + '((?:(?:' + (w.at || '@') + ')\\s*)?(\\d{1,2})\\s?(?:[:.]|h|時|点|點)\\s?(\\d{2}|半)?(?:分|\\s*uhr)?)' + (zh ? '' : E), 'i')) || (w.at && cut(new RegExp(S + '((?:' + w.at + ')\\s*(\\d{1,2})()(?:\\s*(?:uhr|uur|h|hodin\\S*|heures?|часов|годин\\S*))?)' + E, 'i'))) || (lang === 'en' && cut(/(^|\s)((\d{1,2})()(?=\s*[ap]\.?m))/i)))) {
      const H = +m[3], M = m[4] === '半' ? 30 : +(m[4] || 0);
      if (H < 25 && M < 60) { h = H % 24; mi = M; const pm = pmHint.test(s), am = amHint.test(s); if (h < 12 && (pm || (!am && h > 0 && h < 7 && !m[4]))) h += 12; }
    }
    const p = cut(rx(w.am, zh)); if (p && h < 0) h = 8; const q = cut(rx(w.pm, zh)); if (q && h < 0) h = new RegExp(w.eve, 'i').test(q[0]) ? 18 : 15;
    if (!found || (!day && h < 0 && !rep)) return { due: 0, rep: '', rest: tidy(text) };
    const d = day || at(0); d.setHours(h < 0 ? 9 : h, mi, 0, 0); if (d.getTime() <= now) { if (!day || rep === 'day') d.setDate(d.getDate() + 1); else if (h < 0) return { due: up5(now + 3600000), rep, rest: tidy(s) }; }
    return { due: d.getTime(), rep, rest: tidy(s) };
  }
  const up5 = (t) => Math.ceil(t / 60000) * 60000;

  /* ===== lista ===== */
  /* Rozpoznawanie w telefonie często nie stawia przecinków („mleko chleb masło”), więc znane produkty zaczynają nową pozycję. */
  const GOODS = { pl: 'mleko|chleb|bułk[iaę]|masło|ser|serek|twaróg|jogurt\\S*|śmietan[aęy]|kefir|jajk[ao]|jaja|szynk[aęi]|kiełbas[aęy]|parówki|mięso|kurczak[a]?|ryb[aęy]|łosoś|łososia|makaron|ryż|kasz[aęe]|mąk[aęi]|cukier|sól|pieprz|olej|oliw[aęy]|ocet|ketchup|musztard[aęy]|majonez|dżem|miód|herbat[aęy]|kaw[aęy]|kakao|wod[aęy]|sok|soki|piwo|wino|ziemniaki|kartofle|marchew\\S*|cebul[aęi]|czosnek|pomidory|pomidor[a]?|ogórki|ogórek|ogórka|sałat[aęy]|kapust[aęy]|papryk[aęi]|jabłk[ao]|banany|cytryn[aęy]|pomarańcz[eęa]|winogrona|gruszki|truskawki|czekolad[aęy]|ciastk[ao]|chipsy|lody|płatki|orzechy|papier|mydło|szampon|pasta|pastę|proszek|płyn|gąbk[aęi]|worki|ręcznik[i]?|chusteczki|baterie|żarówk[aęi]|karm[aęy]|żwirek|drożdże|pieczywo|warzywa|owoce|mleka|chleba|masła|sera|jajek|ziemniaków|kartofli|cukru|mąki|jabłek|bananów|pomidorów|ogórków|cebuli|wody|piwa|soku|szynki|mięsa|kurczaka|ryżu|makaronu|marchwi|cytryn|pomarańczy|bułek|jogurtów',
    en: 'milk|bread|butter|cheese|eggs?|yogh?urt|cream|ham|chicken|beef|fish|salmon|pasta|rice|flour|sugar|salt|pepper|oil|vinegar|ketchup|mustard|jam|honey|tea|coffee|water|juice|beer|wine|potatoes|carrots|onions?|garlic|tomatoes|cucumbers?|lettuce|cabbage|apples|bananas|lemons?|oranges|grapes|chocolate|cookies|cereal|soap|shampoo|toothpaste|batteries|napkins|tissues' };
  const QTY = /^(?:\d+([.,]\d+)?|pół|półtora|kilka|parę|jeden|jedną|jedno|dwa|dwie|trzy|cztery|pięć|sześć|siedem|osiem|dziewięć|dziesięć|karton|paczkę|paczka|butelkę|butelka|kilo|kilogram|litr|half|one|two|three|four|five|six|ten|a|some|bottle|pack)$/i;
  function splitItems(text, lang) {
    const w = L[lang] || L.en, zh = lang === 'zh', known = GOODS[lang] ? new RegExp('^(?:' + GOODS[lang] + ')$', 'i') : null, out = [];
    let s = text.replace(/(\d)[.,](\d)/g, '$1\u0001$2'); s = s.replace(new RegExp((zh ? '' : '(^|[\\s,.;])') + '(?:' + w.and + ')' + (zh ? '' : '(?=[\\s,.;])'), 'gi'), zh ? ',' : '$1, ');
    for (const part of s.split(/[,.;:!?\n、，。；]+/)) {
      let cur = [], has = false; const flush = () => { if (cur.length) out.push(cur.join(' ')); cur = []; has = false; };
      for (const x of part.trim().split(/\s+/).filter(Boolean)) {
        const g = !!known && known.test(x), n = QTY.test(x);
        if (known && has && (g || n)) flush(); cur.push(x); if (g) has = true;
      }
      flush();
    }
    const lead = new RegExp('^(?:(?:' + w.fill + '|' + w.buy + ')' + (zh ? '' : '\\s+') + ')+', 'i'), whole = new RegExp('^(?:' + w.fill + '|' + w.buy + '|' + w.and + ')$', 'i');
    return out.map((x) => tidy(x.replace(/\u0001/g, ',').replace(lead, ''))).filter((x) => x && !whole.test(x)).map((x) => x.slice(0, 500));
  }

  /* wynik: { kind: 'note' | 'list' | 'reminder', title, body, items, due, rep } */
  function parse(text, lang, now, names) {
    now = now || Date.now(); names = names || {}; const w = L[lang] || L.en, zh = lang === 'zh', t = tidy(String(text || '')); const out = { kind: 'note', title: '', body: t, items: [], due: 0, rep: '' };
    if (!t) return out;
    const words = zh ? null : t.split(/\s+/), head = zh ? t.slice(0, 14) : words.slice(0, 6).join(' ');
    /* przypomnienie: „przypomnij mi jutro o 17, żeby zadzwonić do mamy” */
    const r = rx(w.rem, zh).exec(t), l = rx(w.list, zh).exec(head);
    if (r && (!l || r.index <= l.index) && (r.index < 25 || zh)) {
      const x = when(tidy(t.slice(0, r.index) + ' ' + t.slice(r.index + r[0].length)), lang, now), lead = new RegExp('^(?:(?:' + w.fill + ')' + (zh ? '' : '(?:\\s+|[,.]\\s*)') + ')+', 'i');
      const what = up(tidy(x.rest.replace(lead, '')).replace(/[.]$/, '')); return Object.assign(out, { kind: 'reminder', title: what.length <= 90 ? what : '', body: what.length <= 90 ? '' : what, due: x.due || up5(now + 3600000), rep: x.rep, guess: !x.due });
    }
    /* lista: „stwórz listę zakupów, muszę kupić…” albo samo „muszę kupić mleko i chleb” */
    const b = rx(w.buy, zh).exec(zh ? t : words.slice(0, 5).join(' '));
    if (l || b) {
      let rest = t, title = '', shop = !!b;
      if (l) {
        rest = t.slice(l.index + l[0].length); const k = new RegExp('^[\\s,.:]*(?:(?:de|of|the|per|for|para|pour|na|voor|für|la|les|della|del|do|di)\\s+)*(' + w.shop + ')' + (zh ? '' : E), 'i').exec(rest);
        if (k) { rest = rest.slice(k[0].length); shop = true; } else if (new RegExp(w.shop, 'i').test(t.slice(0, l.index + l[0].length))) shop = true;
        else { const k2 = lang === 'pl' && /^\s*(?:(rzeczy|spraw|zadań|gości|książek|filmów|prezentów|pytań)(?: do [\p{L}]+)?)(?=[\s,.:]|$)/iu.exec(rest); if (k2) { title = up(tidy(l[2] + k2[0]).replace(/^list[ęe]/i, 'Lista')); rest = rest.slice(k2[0].length); shop = false; } }
      }
      const items = splitItems(rest, lang); if (items.length || l) return Object.assign(out, { kind: 'list', title: title || (shop ? names.shop || '' : names.list || ''), body: '', items: items.map(up) });
    }
    const line = t.split(/(?<=[.!?。])\s/)[0]; if (line.length <= 60 && line.length < t.length) { out.title = line.replace(/[.。]$/, ''); out.body = tidy(t.slice(line.length)); }
    return out;
  }

  /* ===== wywiad: fragmenty z podziałem na osoby → tekst ===== */
  function dialogue(parts, name) { // parts: [{ who, text }]
    const order = [], out = [];
    for (const p of parts) { const t = tidy(p.text || ''); if (!t) continue; let i = order.indexOf(p.who); if (i < 0) i = order.push(p.who) - 1; const last = out[out.length - 1]; if (last && last.i === i) last.t += ' ' + t; else out.push({ i, t }); }
    return out.map((x) => name(x.i + 1) + ': ' + x.t).join('\n\n');
  }
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const speakers = (body, name) => { const out = []; for (let i = 1; i <= 12; i++) if (new RegExp('^' + esc(name(i)) + ':', 'm').test(body)) out.push(name(i)); return out; };
  const rename = (body, from, to) => { const t = tidy(String(to)).replace(/:/g, '').slice(0, 60); return t ? body.replace(new RegExp('^' + esc(from) + ':', 'gm'), () => t + ':') : body; };

  /* ===== WAV 16 kHz, mono, 16 bitów – ten sam zapis na każdym urządzeniu ===== */
  const RATE = 16000;
  function wavHead(bytes) {
    const b = new ArrayBuffer(44), v = new DataView(b), s = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
    s(0, 'RIFF'); v.setUint32(4, 36 + bytes, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, RATE, true); v.setUint32(28, RATE * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, bytes, true); return b;
  }
  const clock = (sec) => { sec = Math.max(0, Math.round(sec)); const h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60, s = String(sec % 60).padStart(2, '0'); return h ? h + ':' + String(m).padStart(2, '0') + ':' + s : m + ':' + s; };
  return { LANGS: Object.keys(L), DAY, parse, when, splitItems, dialogue, speakers, rename, wavHead, RATE, clock };
});
