/* Osobny proces: nagranie WAV 16 kHz → fragmenty tekstu z numerem osoby. people: -1 bez podziału, 0 liczba nieznana, 2–4 podana. */
const path = require('path'), fs = require('fs'), os = require('os');
const port = process.parentPort || null, say = (m) => (port ? port.postMessage(m) : process.send(m));

function readWav(f) { const b = fs.readFileSync(f), n = (b.length - 44) >> 1, s = new Float32Array(n); for (let i = 0; i < n; i++) s[i] = b.readInt16LE(44 + i * 2) / 32768; return s; }
/* cięcie długiej wypowiedzi w najcichszym miejscu, żeby nie przeciąć słowa */
function pieces(s, rate, from, to, max) {
  const out = [], win = Math.round(rate * 0.1); let a = Math.round(from * rate); const z = Math.min(s.length, Math.round(to * rate));
  while (z - a > max * rate) { const lo = a + Math.round(max * 0.6 * rate), hi = a + Math.round(max * rate); let best = hi, min = Infinity; for (let p = lo; p + win < hi; p += win >> 1) { let e = 0; for (let i = p; i < p + win; i += 4) e += s[i] * s[i]; if (e < min) { min = e; best = p + (win >> 1); } } out.push([a, best]); a = best; }
  if (z > a) out.push([a, z]); return out;
}
/* sąsiednie fragmenty tej samej osoby razem; bardzo krótkie „mhm” dostają trochę zapasu, żeby silnik je usłyszał */
function join(seg) { const out = []; for (const x of seg.slice().sort((a, b) => a.start - b.start)) { const l = out[out.length - 1]; if (l && l.speaker === x.speaker && x.start - l.end < 1) l.end = Math.max(l.end, x.end); else out.push({ start: x.start, end: x.end, speaker: x.speaker }); } return out; }

function recognize({ wav, models, people }, progress) {
  const S = require('sherpa-onnx-node'), m = (n) => path.join(models, n), threads = Math.max(1, Math.min(4, os.cpus().length - 1)), s = readWav(wav), rate = 16000, len = s.length / rate;
  let seg = [{ start: 0, end: len, speaker: 0 }];
  if (people !== -1) {
    const d = new S.OfflineSpeakerDiarization({ segmentation: { pyannote: { model: m('segmentation.int8.onnx') }, numThreads: threads }, embedding: { model: m('speaker.onnx'), numThreads: threads }, clustering: people > 1 ? { numClusters: people } : { numClusters: -1, threshold: 0.7 }, minDurationOn: 0.2, minDurationOff: 0.4 });
    seg = join(d.process(s)); progress(0.4);
  }
  const r = new S.OfflineRecognizer({ featConfig: { sampleRate: rate, featureDim: 80 }, modelConfig: { transducer: { encoder: m('encoder.int8.onnx'), decoder: m('decoder.int8.onnx'), joiner: m('joiner.int8.onnx') }, tokens: m('tokens.txt'), modelType: 'nemo_transducer', numThreads: threads, provider: 'cpu', debug: 0 } });
  const parts = [], base = people === -1 ? 0 : 0.4; let done = 0; const all = seg.reduce((a, x) => a + x.end - x.start, 0) || 1;
  for (const x of seg) for (const [a, b] of pieces(s, rate, Math.max(0, x.start - 0.1), Math.min(len, x.end + 0.15), 24)) {
    let q = s.slice(a, b), max = 0; for (let i = 0; i < q.length; i += 3) { const v = Math.abs(q[i]); if (v > max) max = v; } if (max < 0.003) { done += (b - a) / rate; continue; }
    if (q.length < rate) { const pad = new Float32Array(rate); pad.set(q, (rate - q.length) >> 1); q = pad; }
    const t = r.createStream(); t.acceptWaveform({ samples: q, sampleRate: rate }); r.decode(t); const text = r.getResult(t).text.trim(); if (text) parts.push({ who: x.speaker, text }); done += (b - a) / rate; progress(base + (1 - base) * Math.min(1, done / all));
  }
  return parts;
}
if (port) port.on('message', (e) => { try { say({ parts: recognize(e.data, (p) => say({ progress: p })) }); } catch (x) { say({ err: String((x && x.message) || x).slice(0, 300) }); } });
module.exports = { recognize, pieces, join };
