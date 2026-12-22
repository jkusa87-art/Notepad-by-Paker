# Notatnik by Paker / Notepad by Paker — zapisze każdą myśl

[English](README.en.md)

Szybki edytor tekstu z rodziny Paker w trzech wersjach, ze wspólnym kodem (`shared/`).

| Wersja | Folder | Co robi |
|---|---|---|
| Komputer (Windows, Linux) | `desktop/` | Otwiera i zapisuje pliki w ich miejscu |
| Android | `android/` | WebView ze wspólnym kodem, zapis do Pobranych |
| Strona | `web/` | PWA, działa offline po pierwszym wejściu; w Chrome/Edge zapisuje w miejscu pliku |

## Funkcje
- notatki: karteczki, listy do odhaczania, przypomnienia (także powtarzane), przypinanie do pulpitu na komputerze
- karty, numery wierszy, zawijanie wierszy, rozmiar czcionki, wcięcie (tabulator lub spacje), automatyczne wcięcie po Enter
- szukanie i zamiana: wielkość liter, całe słowa, wyrażenia regularne (`$1`, `$&`, `$<nazwa>`)
- rozpoznawanie kodowania przy otwieraniu (UTF-8, UTF-8 z BOM, UTF-16, Windows-1250/1252, ISO-8859-2) i wybór przy zapisie
- koniec wiersza LF / CRLF / CR zachowywany albo zmieniany jednym kliknięciem
- bieżąca kopia robocza (do ok. 3 MB), więc po zamknięciu okna praca wraca
- 14 języków, motyw jasny/ciemny; konto nie jest potrzebne

Brak podświetlania składni — to zwykły edytor tekstu, nie IDE.

## Uruchomienie
- Komputer: `cd desktop && npm install && npm run sync && npm start`
- Strona: `./sync.sh` i otwórz `web/index.html`
- Android: `./sync.sh && cd android && gradle assembleDebug` (JDK 17 + Android SDK)
- Testy: `node tests/test.js`

Po zmianie czegokolwiek w `shared/` uruchom `./sync.sh`.

## Wydanie
Wypchnij tag `vX.Y.Z` — workflow `Release` zbuduje APK, instalator Windows (`Notepad-Windows.exe`) i AppImage i dołączy je do wydania.

## Menedżer Paker
Gotowy wpis do katalogu: `wpis-do-apps.json`. Dodaj go do `apps.json` na stronie (i do kopii w repo Paker-Menedzer) **dopiero po pierwszym wydaniu**. Ikonę `ikona-dla-strony.png` wgraj na stronę jako `img/<id>.png`.

Licencja programu: GPL v3.
