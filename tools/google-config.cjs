// Wpisuje dane logowania Google z sekretów repozytorium do kopii budowanej w GitHub Actions. Nigdy nie zapisuj ich w repozytorium.
const fs = require('fs'), path = require('path'), f = path.join(__dirname, '../shared/notes-config.js');
const id = (process.env.GOOGLE_CLIENT_ID || '').trim(), key = (process.env.GOOGLE_CLIENT_SECRET || '').trim();
if (!id || !key) { console.log('::notice::Brak GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET – wydanie bez synchronizacji.'); process.exit(0); }
if (!/^[\w.-]+$/.test(id + key)) throw new Error('Nieprawidłowe dane logowania');
fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace("{ id: '', key: '' }", JSON.stringify({ id, key }))); console.log('Synchronizacja włączona.');
