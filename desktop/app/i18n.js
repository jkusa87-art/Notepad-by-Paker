/* Tłumaczenia interfejsu. Kluczem jest tekst polski; kolejność w tablicy jak w CODES (bez „pl”).
   Język: wybrany ręcznie, inaczej systemowy, a gdy go nie ma na liście – angielski. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PakerI18n = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const NAMES = {"pl": "Polski", "en": "English", "de": "Deutsch", "fr": "Français", "es": "Español", "it": "Italiano", "pt": "Português", "nl": "Nederlands", "cs": "Čeština", "sk": "Slovenčina", "uk": "Українська", "ru": "Русский", "tr": "Türkçe", "zh": "中文"};
  const APP_NAMES = {"pl": "Notatnik by Paker", "en": "Notepad by Paker", "de": "Editor by Paker", "fr": "Bloc-notes by Paker", "es": "Bloc de notas by Paker", "it": "Blocco note by Paker", "pt": "Bloco de notas by Paker", "nl": "Kladblok by Paker", "cs": "Poznámkový blok by Paker", "sk": "Poznámkový blok by Paker", "uk": "Блокнот by Paker", "ru": "Блокнот by Paker", "tr": "Not Defteri by Paker", "zh": "记事本 by Paker"};
  const CODES = ["en", "de", "fr", "es", "it", "pt", "nl", "cs", "sk", "uk", "ru", "tr", "zh"];
  const TAGLINE_KEY = "zapisze każdą myśl";
  const D = {
    "Język": ["Language", "Sprache", "Langue", "Idioma", "Lingua", "Idioma", "Taal", "Jazyk", "Jazyk", "Мова", "Язык", "Dil", "语言"],
    "Zapisz": ["Save", "Speichern", "Enregistrer", "Guardar", "Salva", "Salvar", "Opslaan", "Uložit", "Uložiť", "Зберегти", "Сохранить", "Kaydet", "保存"],
    "Otwórz…": ["Open…", "Öffnen…", "Ouvrir…", "Abrir…", "Apri…", "Abrir…", "Openen…", "Otevřít…", "Otvoriť…", "Відкрити…", "Открыть…", "Aç…", "打开…"],
    "Anuluj": ["Cancel", "Abbrechen", "Annuler", "Cancelar", "Annulla", "Cancelar", "Annuleren", "Zrušit", "Zrušiť", "Скасувати", "Отмена", "İptal", "取消"],
    "Zamknij": ["Close", "Schließen", "Fermer", "Cerrar", "Chiudi", "Fechar", "Sluiten", "Zavřít", "Zavrieť", "Закрити", "Закрыть", "Kapat", "关闭"],
    "Kopiuj": ["Copy", "Kopieren", "Copier", "Copiar", "Copia", "Copiar", "Kopiëren", "Kopírovat", "Kopírovať", "Копіювати", "Копировать", "Kopyala", "复制"],
    "Skopiowano": ["Copied", "Kopiert", "Copié", "Copiado", "Copiato", "Copiado", "Gekopieerd", "Zkopírováno", "Skopírované", "Скопійовано", "Скопировано", "Kopyalandı", "已复制"],
    "Usuń": ["Delete", "Löschen", "Supprimer", "Eliminar", "Elimina", "Excluir", "Verwijderen", "Smazat", "Zmazať", "Видалити", "Удалить", "Sil", "删除"],
    "Start": ["Start", "Start", "Démarrer", "Iniciar", "Avvia", "Iniciar", "Start", "Start", "Štart", "Старт", "Старт", "Başlat", "开始"],
    "Stop": ["Stop", "Stopp", "Arrêter", "Detener", "Ferma", "Parar", "Stop", "Stop", "Stop", "Стоп", "Стоп", "Durdur", "停止"],
    "Błąd": ["Error", "Fehler", "Erreur", "Error", "Errore", "Erro", "Fout", "Chyba", "Chyba", "Помилка", "Ошибка", "Hata", "错误"],
    "Wszystko dzieje się lokalnie – nic nie jest wysyłane.": ["Everything happens locally – nothing is uploaded.", "Alles geschieht lokal – nichts wird hochgeladen.", "Tout se passe en local – rien n’est envoyé.", "Todo ocurre en local: no se envía nada.", "Tutto avviene in locale: non viene inviato nulla.", "Tudo acontece localmente – nada é enviado.", "Alles gebeurt lokaal – er wordt niets verzonden.", "Vše probíhá lokálně – nic se neodesílá.", "Všetko prebieha lokálne – nič sa neodosiela.", "Усе відбувається локально – нічого не надсилається.", "Всё происходит локально – ничего не отправляется.", "Her şey yerelde olur – hiçbir şey gönderilmez.", "一切都在本地完成——不会上传任何内容。"],
    "Program z rodziny Paker": ["A program from the Paker family", "Ein Programm aus der Paker-Familie", "Un programme de la famille Paker", "Un programa de la familia Paker", "Un programma della famiglia Paker", "Um programa da família Paker", "Een programma uit de Paker-familie", "Program z rodiny Paker", "Program z rodiny Paker", "Програма з родини Paker", "Программа из семейства Paker", "Paker ailesinden bir program", "Paker 家族程序"],
    "Nowy": ["New", "Neu", "Nouveau", "Nuevo", "Nuovo", "Novo", "Nieuw", "Nový", "Nový", "Новий", "Новый", "Yeni", "新建"],
    "Zapisz jako…": ["Save as…", "Speichern unter…", "Enregistrer sous…", "Guardar como…", "Salva come…", "Salvar como…", "Opslaan als…", "Uložit jako…", "Uložiť ako…", "Зберегти як…", "Сохранить как…", "Farklı kaydet…", "另存为…"],
    "Szukaj i zamień": ["Find and replace", "Suchen und ersetzen", "Rechercher et remplacer", "Buscar y reemplazar", "Trova e sostituisci", "Localizar e substituir", "Zoeken en vervangen", "Hledat a nahradit", "Hľadať a nahradiť", "Знайти й замінити", "Найти и заменить", "Bul ve değiştir", "查找和替换"],
    "Szukaj": ["Find", "Suchen", "Rechercher", "Buscar", "Trova", "Localizar", "Zoeken", "Hledat", "Hľadať", "Знайти", "Найти", "Bul", "查找"],
    "Szukaj…": ["Find…", "Suchen…", "Rechercher…", "Buscar…", "Trova…", "Localizar…", "Zoeken…", "Hledat…", "Hľadať…", "Знайти…", "Найти…", "Bul…", "查找…"],
    "Zamień": ["Replace", "Ersetzen", "Remplacer", "Reemplazar", "Sostituisci", "Substituir", "Vervangen", "Nahradit", "Nahradiť", "Замінити", "Заменить", "Değiştir", "替换"],
    "Zamień na…": ["Replace with…", "Ersetzen durch…", "Remplacer par…", "Reemplazar con…", "Sostituisci con…", "Substituir por…", "Vervangen door…", "Nahradit čím…", "Nahradiť čím…", "Замінити на…", "Заменить на…", "Şununla değiştir…", "替换为…"],
    "Zamień wszystko": ["Replace all", "Alle ersetzen", "Tout remplacer", "Reemplazar todo", "Sostituisci tutto", "Substituir tudo", "Alles vervangen", "Nahradit vše", "Nahradiť všetko", "Замінити все", "Заменить все", "Tümünü değiştir", "全部替换"],
    "Następny": ["Next", "Weiter", "Suivant", "Siguiente", "Successivo", "Próximo", "Volgende", "Další", "Ďalší", "Далі", "Далее", "Sonraki", "下一个"],
    "Poprzedni": ["Previous", "Zurück", "Précédent", "Anterior", "Precedente", "Anterior", "Vorige", "Předchozí", "Predchádzajúci", "Назад", "Назад", "Önceki", "上一个"],
    "Wielkość liter": ["Match case", "Groß-/Kleinschreibung", "Respecter la casse", "Distinguir mayúsculas", "Maiuscole/minuscole", "Diferenciar maiúsculas", "Hoofdlettergevoelig", "Rozlišovat velikost", "Rozlišovať veľkosť", "Враховувати регістр", "Учитывать регистр", "Büyük/küçük harf", "区分大小写"],
    "Całe słowa": ["Whole words", "Ganze Wörter", "Mots entiers", "Palabras completas", "Parole intere", "Palavras inteiras", "Hele woorden", "Celá slova", "Celé slová", "Цілі слова", "Целые слова", "Tam sözcükler", "全字匹配"],
    "Wyrażenie regularne": ["Regular expression", "Regulärer Ausdruck", "Expression régulière", "Expresión regular", "Espressione regolare", "Expressão regular", "Reguliere expressie", "Regulární výraz", "Regulárny výraz", "Регулярний вираз", "Регулярное выражение", "Düzenli ifade", "正则表达式"],
    "Zawijanie wierszy": ["Word wrap", "Zeilenumbruch", "Retour à la ligne", "Ajuste de línea", "A capo automatico", "Quebra de linha", "Regelafbreking", "Zalamování řádků", "Zalamovanie riadkov", "Перенос рядків", "Перенос строк", "Sözcük kaydır", "自动换行"],
    "Numery wierszy": ["Line numbers", "Zeilennummern", "Numéros de ligne", "Números de línea", "Numeri di riga", "Números de linha", "Regelnummers", "Čísla řádků", "Čísla riadkov", "Номери рядків", "Номера строк", "Satır numaraları", "行号"],
    "Rozmiar czcionki": ["Font size", "Schriftgröße", "Taille de police", "Tamaño de fuente", "Dimensione carattere", "Tamanho da fonte", "Lettergrootte", "Velikost písma", "Veľkosť písma", "Розмір шрифту", "Размер шрифта", "Yazı boyutu", "字号"],
    "Wcięcie": ["Indent", "Einzug", "Retrait", "Sangría", "Rientro", "Recuo", "Inspringing", "Odsazení", "Odsadenie", "Відступ", "Отступ", "Girinti", "缩进"],
    "Tabulator": ["Tab", "Tabulator", "Tabulation", "Tabulador", "Tabulazione", "Tabulação", "Tab", "Tabulátor", "Tabulátor", "Табуляція", "Табуляция", "Sekme", "制表符"],
    "Spacje: {n}": ["Spaces: {n}", "Leerzeichen: {n}", "Espaces : {n}", "Espacios: {n}", "Spazi: {n}", "Espaços: {n}", "Spaties: {n}", "Mezery: {n}", "Medzery: {n}", "Пробіли: {n}", "Пробелы: {n}", "Boşluk: {n}", "空格：{n}"],
    "Wiersz {l}, kolumna {c}": ["Ln {l}, Col {c}", "Z. {l}, Sp. {c}", "Ln {l}, col {c}", "Ln {l}, col. {c}", "Ln {l}, col {c}", "Ln {l}, col {c}", "Rg {l}, kol {c}", "Řád. {l}, sl. {c}", "Riad. {l}, st. {c}", "Рядок {l}, стовпець {c}", "Строка {l}, столбец {c}", "Sat {l}, sütun {c}", "第 {l} 行，第 {c} 列"],
    "zaznaczono: {n}": ["selected: {n}", "markiert: {n}", "sélection : {n}", "seleccionado: {n}", "selezionati: {n}", "selecionado: {n}", "geselecteerd: {n}", "vybráno: {n}", "vybrané: {n}", "виділено: {n}", "выделено: {n}", "seçili: {n}", "已选择：{n}"],
    "{c} znaków · {w} słów · {l} wierszy": ["{c} characters · {w} words · {l} lines", "{c} Zeichen · {w} Wörter · {l} Zeilen", "{c} caractères · {w} mots · {l} lignes", "{c} caracteres · {w} palabras · {l} líneas", "{c} caratteri · {w} parole · {l} righe", "{c} caracteres · {w} palavras · {l} linhas", "{c} tekens · {w} woorden · {l} regels", "{c} znaků · {w} slov · {l} řádků", "{c} znakov · {w} slov · {l} riadkov", "{c} символів · {w} слів · {l} рядків", "{c} символов · {w} слов · {l} строк", "{c} karakter · {w} sözcük · {l} satır", "{c} 字符 · {w} 词 · {l} 行"],
    "Bez tytułu": ["Untitled", "Unbenannt", "Sans titre", "Sin título", "Senza titolo", "Sem título", "Naamloos", "Bez názvu", "Bez názvu", "Без назви", "Без названия", "Adsız", "无标题"],
    "Dokument „{n}” ma niezapisane zmiany. Zamknąć bez zapisywania?": ["Document “{n}” has unsaved changes. Close without saving?", "Dokument „{n}“ hat ungespeicherte Änderungen. Ohne Speichern schließen?", "Le document « {n} » a des modifications non enregistrées. Fermer sans enregistrer ?", "El documento «{n}» tiene cambios sin guardar. ¿Cerrar sin guardar?", "Il documento “{n}” ha modifiche non salvate. Chiudere senza salvare?", "O documento “{n}” tem alterações não salvas. Fechar sem salvar?", "Document ‘{n}’ heeft niet-opgeslagen wijzigingen. Sluiten zonder op te slaan?", "Dokument „{n}“ má neuložené změny. Zavřít bez uložení?", "Dokument „{n}“ má neuložené zmeny. Zavrieť bez uloženia?", "Документ «{n}» має незбережені зміни. Закрити без збереження?", "В документе «{n}» есть несохранённые изменения. Закрыть без сохранения?", "“{n}” belgesinde kaydedilmemiş değişiklikler var. Kaydetmeden kapatılsın mı?", "文档“{n}”有未保存的更改。不保存就关闭吗？"],
    "Przejdź do wiersza": ["Go to line", "Gehe zu Zeile", "Aller à la ligne", "Ir a la línea", "Vai alla riga", "Ir para a linha", "Ga naar regel", "Přejít na řádek", "Prejsť na riadok", "Перейти до рядка", "Перейти к строке", "Satıra git", "转到行"],
    "Numer wiersza (1–{n})": ["Line number (1–{n})", "Zeilennummer (1–{n})", "Numéro de ligne (1–{n})", "Número de línea (1–{n})", "Numero di riga (1–{n})", "Número da linha (1–{n})", "Regelnummer (1–{n})", "Číslo řádku (1–{n})", "Číslo riadka (1–{n})", "Номер рядка (1–{n})", "Номер строки (1–{n})", "Satır numarası (1–{n})", "行号 (1–{n})"],
    "Brak wyników": ["No results", "Keine Treffer", "Aucun résultat", "Sin resultados", "Nessun risultato", "Sem resultados", "Geen resultaten", "Žádné výsledky", "Žiadne výsledky", "Немає результатів", "Нет результатов", "Sonuç yok", "无结果"],
    "Trafień: {n}": ["Matches: {n}", "Treffer: {n}", "Résultats : {n}", "Coincidencias: {n}", "Corrispondenze: {n}", "Correspondências: {n}", "Treffers: {n}", "Shod: {n}", "Zhôd: {n}", "Збігів: {n}", "Совпадений: {n}", "Eşleşme: {n}", "匹配：{n}"],
    "{i} z {n}": ["{i} of {n}", "{i} von {n}", "{i} sur {n}", "{i} de {n}", "{i} di {n}", "{i} de {n}", "{i} van {n}", "{i} z {n}", "{i} z {n}", "{i} з {n}", "{i} из {n}", "{i} / {n}", "第 {i} 个，共 {n} 个"],
    "Zamieniono: {n}": ["Replaced: {n}", "Ersetzt: {n}", "Remplacé : {n}", "Reemplazado: {n}", "Sostituiti: {n}", "Substituído: {n}", "Vervangen: {n}", "Nahrazeno: {n}", "Nahradené: {n}", "Замінено: {n}", "Заменено: {n}", "Değiştirildi: {n}", "已替换：{n}"],
    "Nieprawidłowe wyrażenie regularne": ["Invalid regular expression", "Ungültiger regulärer Ausdruck", "Expression régulière non valide", "Expresión regular no válida", "Espressione regolare non valida", "Expressão regular inválida", "Ongeldige reguliere expressie", "Neplatný regulární výraz", "Neplatný regulárny výraz", "Недійсний регулярний вираз", "Недопустимое регулярное выражение", "Geçersiz düzenli ifade", "无效的正则表达式"],
    "Kodowanie": ["Encoding", "Kodierung", "Encodage", "Codificación", "Codifica", "Codificação", "Codering", "Kódování", "Kódovanie", "Кодування", "Кодировка", "Kodlama", "编码"],
    "Koniec wiersza": ["Line ending", "Zeilenende", "Fin de ligne", "Fin de línea", "Fine riga", "Fim de linha", "Regeleinde", "Konec řádku", "Koniec riadka", "Кінець рядка", "Конец строки", "Satır sonu", "行尾"],
    "Nie udało się odczytać pliku": ["Could not read the file", "Datei konnte nicht gelesen werden", "Impossible de lire le fichier", "No se pudo leer el archivo", "Impossibile leggere il file", "Não foi possível ler o arquivo", "Bestand lezen mislukt", "Soubor se nepodařilo načíst", "Súbor sa nepodarilo načítať", "Не вдалося прочитати файл", "Не удалось прочитать файл", "Dosya okunamadı", "无法读取文件"],
    "Plik „{n}” jest za duży (maks. 20 MB)": ["File “{n}” is too large (max. 20 MB)", "Datei „{n}“ ist zu groß (max. 20 MB)", "Le fichier « {n} » est trop volumineux (max. 20 Mo)", "El archivo «{n}» es demasiado grande (máx. 20 MB)", "Il file “{n}” è troppo grande (max 20 MB)", "O arquivo “{n}” é grande demais (máx. 20 MB)", "Bestand ‘{n}’ is te groot (max. 20 MB)", "Soubor „{n}“ je příliš velký (max. 20 MB)", "Súbor „{n}“ je príliš veľký (max. 20 MB)", "Файл «{n}» завеликий (макс. 20 МБ)", "Файл «{n}» слишком большой (макс. 20 МБ)", "“{n}” dosyası çok büyük (en çok 20 MB)", "文件“{n}”太大（最大 20 MB）"],
    "Zapisano": ["Saved", "Gespeichert", "Enregistré", "Guardado", "Salvato", "Salvo", "Opgeslagen", "Uloženo", "Uložené", "Збережено", "Сохранено", "Kaydedildi", "已保存"],
    "Nie udało się zapisać pliku": ["Could not save the file", "Datei konnte nicht gespeichert werden", "Impossible d’enregistrer le fichier", "No se pudo guardar el archivo", "Impossibile salvare il file", "Não foi possível salvar o arquivo", "Bestand opslaan mislukt", "Soubor se nepodařilo uložit", "Súbor sa nepodarilo uložiť", "Не вдалося зберегти файл", "Не удалось сохранить файл", "Dosya kaydedilemedi", "无法保存文件"],
    "Nazwa pliku": ["File name", "Dateiname", "Nom du fichier", "Nombre del archivo", "Nome del file", "Nome do arquivo", "Bestandsnaam", "Název souboru", "Názov súboru", "Назва файлу", "Имя файла", "Dosya adı", "文件名"],
    "Edytor tekstu": ["Text editor", "Texteditor", "Éditeur de texte", "Editor de texto", "Editor di testo", "Editor de texto", "Teksteditor", "Textový editor", "Textový editor", "Текстовий редактор", "Текстовый редактор", "Metin düzenleyici", "文本编辑器"],
    "zapisze każdą myśl": ["writes down every thought", "hält jeden Gedanken fest", "note chaque idée", "anota cada idea", "annota ogni idea", "anota cada ideia", "schrijft elke gedachte op", "zapíše každou myšlenku", "zapíše každú myšlienku", "запише кожну думку", "запишет любую мысль", "her fikri not eder", "记下每个想法"]
  };
  function pick(saved, system) {
    if (NAMES[saved]) return saved;
    for (const tag of [].concat(system || [])) {
      const c = String(tag).toLowerCase().split(/[-_]/)[0];
      if (NAMES[c]) return c;
    }
    return 'en';
  }
  function translator(lang) {
    const i = CODES.indexOf(lang);
    return function (key, vars) {
      let s = i < 0 || !D[key] ? key : (D[key][i] || D[key][0] || key);
      if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
      return s;
    };
  }
  return { NAMES, CODES, D, APP_NAMES, TAGLINE_KEY, pick, translator };
});
