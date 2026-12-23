#!/bin/sh
# Kopiuje pliki wspólne do web/, desktop/app/ i android/app/src/main/assets/
cd "$(dirname "$0")"
FILES="app.js bg.html bg.js core.js i18n.js index.html note.html notes-config.js notes-core.js notes-sync.js notes.js paker-ads.js paker-theme.js register-sw.js style.css voice-core.js voice-models.js voice.js icon.png"
for d in web desktop/app android/app/src/main/assets; do
  mkdir -p "$d"
  for f in $FILES; do cp shared/$f "$d/$f"; done
done
