/* Osobne wydanie 32-bitowe dla starszych Windows: Electron 22 to ostatni, który działa na Windows 7 i 8.1.
   Bez silnika mowy (potrzebuje Windows 10 i 64 bitów); dyktafon zostaje. Użycie: electron-builder --win dir --ia32 -c win7.cjs */
const b = require('./package.json').build;
module.exports = Object.assign({}, b, {
  electronVersion: '22.3.27', directories: { output: 'dist-win7' },
  files: b.files.filter((f) => !f.includes('koffi/build')).concat('!node_modules/koffi/build/koffi/!(win32_ia32)/**', '!node_modules/sherpa-onnx-*/**', '!voice-worker.js'),
  asarUnpack: ['node_modules/koffi/**'],
});
