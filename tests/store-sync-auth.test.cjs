'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { openAuthStore } = require('../desktop/sync-auth-store.cjs');
const token = 'synthetic-refresh-token';
const storage = {
  isEncryptionAvailable: () => true,
  encryptString: x => Buffer.from(x).map(b => b ^ 0xab),
  decryptString: x => Buffer.from(x).map(b => b ^ 0xab).toString()
};
function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'paker-auth-test-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return path.join(root, 'notes-sync.json');
}
function inspect(file) {
  return [file, file + '.bak'].map(f => {
    const text = fs.readFileSync(f, 'utf8');
    assert.ok(!text.includes(token));
    const d = JSON.parse(text);
    assert.ok(!Object.hasOwn(d, 'rt'));
    assert.ok(!Object.hasOwn(d, 'why'));
    return d;
  });
}
test('encrypts tokens and restores them on restart', t => {
  const file = fixture(t), a = openAuthStore(file, storage);
  a.save({ dev: 'device1', rt: token, why: token });
  assert.ok(inspect(file).every(d => d.enc && d.dev === 'device1'));
  assert.equal(openAuthStore(file, storage).load().rt, token);
});
test('unavailable encryption: session only, no disk token', t => {
  const file = fixture(t), unavailable = { isEncryptionAvailable: () => false };
  const a = openAuthStore(file, unavailable);
  a.save({ dev: 'device1', rt: token });
  assert.equal(a.load().rt, token);
  assert.ok(inspect(file).every(d => !d.enc));
  assert.equal(openAuthStore(file, unavailable).load().rt, undefined);
});
test('encryption exception: no plaintext fallback', t => {
  const file = fixture(t), broken = { ...storage, encryptString: () => { throw Error('unavailable'); } };
  const a = openAuthStore(file, broken);
  a.save({ rt: token });
  assert.equal(a.load().rt, token);
  assert.ok(inspect(file).every(d => !d.enc));
});
test('weak basic_text backend is not accepted', t => {
  const file = fixture(t), weak = { ...storage, getSelectedStorageBackend: () => 'basic_text' };
  const a = openAuthStore(file, weak);
  a.save({ rt: token });
  assert.ok(inspect(file).every(d => !d.enc));
});
test('migrates plaintext primary and backup, including interrupted temp', t => {
  const file = fixture(t);
  for (const f of [file, file + '.bak', file + '.tmp']) fs.writeFileSync(f, JSON.stringify({ dev: 'd', rt: token }));
  const a = openAuthStore(file, storage);
  assert.equal(a.load().rt, token);
  assert.ok(inspect(file).every(d => d.enc));
  assert.equal(fs.existsSync(file + '.tmp'), false);
  assert.equal(fs.existsSync(file + '.bak.tmp'), false);
});
test('logout removes encrypted token from both files', t => {
  const file = fixture(t), a = openAuthStore(file, storage);
  a.save({ dev: 'd', rt: token });
  a.save({ dev: 'd' });
  assert.ok(inspect(file).every(d => !d.enc && d.dev === 'd'));
  assert.equal(openAuthStore(file, storage).load().rt, undefined);
});
test('corrupt ciphertext is not converted into plaintext', t => {
  const file = fixture(t), broken = { ...storage, decryptString: () => { throw Error('invalid'); } };
  fs.writeFileSync(file, JSON.stringify({ dev: 'd', enc: 'YQ==' }));
  assert.equal(openAuthStore(file, broken).load().rt, undefined);
});
