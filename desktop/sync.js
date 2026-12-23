// Kopiuje wspólne pliki (../shared) do app/, żeby trafiły do paczki.
const fs = require('fs'), path = require('path');
const src = path.join(__dirname, '..', 'shared'), dst = path.join(__dirname, 'app');
fs.mkdirSync(dst, { recursive: true });
for (const f of ["app.js", "bg.html", "bg.js", "core.js", "i18n.js", "index.html", "note.html", "notes-config.js", "notes-core.js", "notes-sync.js", "notes.js", "paker-ads.js", "paker-theme.js", "register-sw.js", "style.css", "voice-core.js", "voice-models.js", "voice.js", "icon.png"]) fs.copyFileSync(path.join(src, f), path.join(dst, f));
console.log('Zsynchronizowano pliki wspólne.');
