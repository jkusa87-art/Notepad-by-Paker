'use strict';
const fs = require('node:fs');
const path = require('node:path');

// Tokens must never fall back to plaintext on disk. A temporary failure of
// the OS credential store leaves new credentials usable only for this session.
function canEncrypt(storage) {
  try {
    return storage.isEncryptionAvailable() &&
      (typeof storage.getSelectedStorageBackend !== 'function' ||
        storage.getSelectedStorageBackend() !== 'basic_text');
  } catch { return false; }
}
function metadata(state) {
  const d = { ...state };
  delete d.rt; delete d.enc; delete d.why;
  return d;
}
function encode(state, storage) {
  const d = metadata(state);
  if (typeof state.rt === 'string' && state.rt && canEncrypt(storage)) {
    try { d.enc = storage.encryptString(state.rt).toString('base64'); } catch { /* session only */ }
  }
  return d;
}
function decode(raw, storage) {
  const d = metadata(raw);
  if (typeof raw.enc === 'string' && raw.enc && canEncrypt(storage)) {
    try { d.rt = storage.decryptString(Buffer.from(raw.enc, 'base64')); } catch { /* no token */ }
  } else if (!raw.enc && typeof raw.rt === 'string') d.rt = raw.rt;
  return d;
}
function read(file) {
  try {
    const d = JSON.parse(fs.readFileSync(file, 'utf8'));
    return d && typeof d === 'object' && !Array.isArray(d) ? d : null;
  } catch { return null; }
}
function openAuthStore(file, storage) {
  const backup = file + '.bak';
  const temp = file + '.tmp';
  const backupTemp = backup + '.tmp';
  const primary = read(file), secondary = read(backup);
  const raw = primary || secondary || {};
  let state = decode(raw, storage);
  function persist(d) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const data = JSON.stringify(d);
    // Unlike the general notes backup, never copy an old token-bearing
    // file into a backup. Both files receive only the newly encoded state.
    fs.writeFileSync(temp, data, { mode: 0o600 });
    fs.writeFileSync(backupTemp, data, { mode: 0o600 });
    fs.renameSync(backupTemp, backup);
    fs.renameSync(temp, file);
  }
  const legacy = d => d && (Object.hasOwn(d, 'rt') || Object.hasOwn(d, 'why'));
  if ([primary, secondary, read(temp), read(backupTemp)].some(legacy)) {
    const clean = encode(state, storage);
    // If a valid existing ciphertext cannot be opened this session, do
    // not destroy it merely to clean up a legacy plaintext backup.
    if (!clean.enc && typeof raw.enc === 'string' && raw.enc) clean.enc = raw.enc;
    persist(clean);
  }
  return {
    load: () => ({ ...state }),
    save: s => {
      const next = { ...s }; delete next.enc; delete next.why;
      const clean = encode(next, storage);
      // Explicit logout (no rt) clears both copies.
      persist(clean);
      state = next;
    },
  };
}
module.exports = { openAuthStore };
