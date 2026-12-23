/* Składniki rozpoznawania mowy pobierane na życzenie (raz, potem działają bez internetu). Suma dotyczy pliku po rozpakowaniu. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PakerVoiceModels = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const TAG = 'glos-1', FILES = [
    { name: 'encoder.int8.onnx', size: 653312901, sha: '269c3819b33395c9a85b68afa6378d76cb52ccb2f38cb9e657285c23e0a1ebe8' },
    { name: 'speaker.onnx', size: 40257283, sha: 'ad4a1802485d8b34c722d2a9d04249662f2ece5d28a7a039063ca22f515a789e' },
    { name: 'decoder.int8.onnx', size: 11845274, sha: '0222a86147299d4dee90edf95b6d13827edb42ad8b7c9cf0b2582f030937c0b5' },
    { name: 'joiner.int8.onnx', size: 6355277, sha: 'cbd02f3696e9944970111fb439d9c3fd365a80374565f13f2b9c7007d253fc98' },
    { name: 'segmentation.int8.onnx', size: 1540506, sha: 'd582f4b4c6b48205de7e0643c57df0df5615a3c176189be3fc461e9d18827b5d' },
    { name: 'tokens.txt', size: 93939, sha: 'd58544679ea4bc6ac563d1f545eb7d474bd6cfa467f0a6e2c1dc1c7d37e3c35d' },
  ];
  const LANGS = ['pl', 'en', 'de', 'fr', 'es', 'it', 'pt', 'nl', 'cs', 'sk', 'uk', 'ru']; // tureckiego i chińskiego te modele nie znają
  return { TAG, FILES, LANGS, URL: 'https://github.com/jkusa87-art/Notepad-by-Paker/releases/download/' + TAG + '/' };
});
