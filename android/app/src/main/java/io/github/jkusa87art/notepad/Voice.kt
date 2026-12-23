package io.github.jkusa87art.notepad

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.ActivityManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaPlayer
import android.media.MediaRecorder
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import com.k2fsa.sherpa.onnx.FastClusteringConfig
import com.k2fsa.sherpa.onnx.FeatureConfig
import com.k2fsa.sherpa.onnx.OfflineModelConfig
import com.k2fsa.sherpa.onnx.OfflineRecognizer
import com.k2fsa.sherpa.onnx.OfflineRecognizerConfig
import com.k2fsa.sherpa.onnx.OfflineSpeakerDiarization
import com.k2fsa.sherpa.onnx.OfflineSpeakerDiarizationConfig
import com.k2fsa.sherpa.onnx.OfflineSpeakerSegmentationModelConfig
import com.k2fsa.sherpa.onnx.OfflineSpeakerSegmentationPyannoteModelConfig
import com.k2fsa.sherpa.onnx.OfflineTransducerModelConfig
import com.k2fsa.sherpa.onnx.SpeakerEmbeddingExtractorConfig
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.io.RandomAccessFile
import java.net.HttpURLConnection
import java.net.URL
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.security.MessageDigest
import java.util.concurrent.Executors
import java.util.zip.GZIPInputStream
import kotlin.math.abs

/** Usługa z powiadomieniem: nagranie, pobieranie i zamiana na tekst trwają też przy zgaszonym ekranie. */
class WorkService : Service() {
    companion object {
        private val active = LinkedHashMap<String, String>()
        private var up = false
        fun begin(c: Context, kind: String, text: String) {
            synchronized(active) { active[kind] = text }
            val i = Intent(c, WorkService::class.java)
            try { if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i) else c.startService(i) } catch (e: Exception) { /* praca trwa bez powiadomienia, dopóki program jest otwarty */ }
        }
        fun end(c: Context, kind: String) { synchronized(active) { active.remove(kind); if (active.isEmpty() && up) c.stopService(Intent(c, WorkService::class.java)) } }
    }

    override fun onBind(i: Intent?): IBinder? = null

    override fun onStartCommand(i: Intent?, flags: Int, startId: Int): Int {
        val kinds = synchronized(active) { LinkedHashMap(active) }
        val nm = getSystemService(NOTIFICATION_SERVICE) as NotificationManager
        if (Build.VERSION.SDK_INT >= 26) nm.createNotificationChannel(NotificationChannel("voice", getString(R.string.voice), NotificationManager.IMPORTANCE_LOW))
        @Suppress("DEPRECATION") val b = if (Build.VERSION.SDK_INT >= 26) Notification.Builder(this, "voice") else Notification.Builder(this)
        val open = PendingIntent.getActivity(this, 3, Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val n = b.setSmallIcon(R.drawable.ic_mic).setContentTitle(kinds.values.lastOrNull() ?: getString(R.string.voice)).setOngoing(true).setContentIntent(open).build()
        try {
            if (Build.VERSION.SDK_INT >= 29) {
                var type = if (kinds.keys.any { it != "rec" } || kinds.isEmpty()) ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC else 0
                if (Build.VERSION.SDK_INT >= 30 && "rec" in kinds) type = type or ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
                if (type == 0) type = ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC
                startForeground(41, n, type)
            } else startForeground(41, n)
        } catch (e: Exception) { stopSelf(); return START_NOT_STICKY }
        synchronized(active) { up = true; if (active.isEmpty()) stopSelf() }
        return START_NOT_STICKY
    }

    override fun onDestroy() { synchronized(active) { up = false }; super.onDestroy() }
}

/** Nagranie WAV 16 kHz mono – ten sam zapis co na komputerze. Dopisywane na bieżąco, więc awaria zabiera najwyżej ułamek sekundy. */
object Wav {
    const val RATE = 16000
    fun dir(c: Context) = File(c.filesDir, "recordings")
    fun file(c: Context, id: String) = File(dir(c), "$id.wav")
    fun head(bytes: Long): ByteArray = ByteBuffer.allocate(44).order(ByteOrder.LITTLE_ENDIAN).apply {
        put("RIFF".toByteArray()); putInt((36 + bytes).toInt()); put("WAVEfmt ".toByteArray()); putInt(16); putShort(1); putShort(1); putInt(RATE); putInt(RATE * 2); putShort(2); putShort(16); put("data".toByteArray()); putInt(bytes.toInt())
    }.array()
    /** Uzupełnia nagłówek, także po awarii w trakcie nagrywania. */
    fun close(f: File) { if (f.length() >= 44) RandomAccessFile(f, "rw").use { it.seek(0); it.write(head(f.length() - 44)) } }
    fun seconds(f: File): Double = maxOf(0L, f.length() - 44) / 2.0 / RATE
    fun read(f: RandomAccessFile, from: Long, count: Int): FloatArray {
        val b = ByteArray(count * 2); f.seek(44 + from * 2); f.readFully(b); val s = ByteBuffer.wrap(b).order(ByteOrder.LITTLE_ENDIAN).asShortBuffer()
        return FloatArray(count) { s.get(it) / 32768f }
    }
}

object Recorder {
    @Volatile private var on = false
    @Volatile var id = ""; private set
    private var thread: Thread? = null

    @SuppressLint("MissingPermission")
    fun start(c: Context, newId: String, level: (Float, Double) -> Unit): Boolean {
        if (on) return false
        val min = AudioRecord.getMinBufferSize(Wav.RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT); if (min <= 0) return false
        val r = AudioRecord(MediaRecorder.AudioSource.VOICE_RECOGNITION, Wav.RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, maxOf(min, Wav.RATE * 2))
        if (r.state != AudioRecord.STATE_INITIALIZED) { r.release(); return false }
        Wav.dir(c).mkdirs(); val f = Wav.file(c, newId); val out = FileOutputStream(f); out.write(Wav.head(0)); r.startRecording()
        if (r.recordingState != AudioRecord.RECORDSTATE_RECORDING) { r.release(); out.close(); f.delete(); return false }
        on = true; id = newId
        thread = Thread {
            val buf = ShortArray(1600); val bytes = ByteBuffer.allocate(3200).order(ByteOrder.LITTLE_ENDIAN); var total = 0L
            try {
                while (on) {
                    val n = r.read(buf, 0, buf.size); if (n <= 0) { if (n < 0) break else continue }
                    bytes.clear(); var max = 0; for (i in 0 until n) { bytes.putShort(buf[i]); max = maxOf(max, abs(buf[i].toInt())) }
                    out.write(bytes.array(), 0, n * 2); total += n; level(max / 32768f, total.toDouble() / Wav.RATE)
                }
            } catch (e: Exception) { /* brak miejsca – zostaje to, co już zapisane */ } finally { try { r.stop() } catch (e: Exception) { }; r.release(); out.close(); Wav.close(f) }
        }.apply { priority = Thread.MAX_PRIORITY; start() }
        return true
    }

    fun stop(c: Context): Double { if (!on && thread == null) return 0.0; on = false; thread?.join(3000); thread = null; val s = Wav.seconds(Wav.file(c, id)); id = ""; return s }
}

/** Składniki rozpoznawania mowy: pobierane raz, po zgodzie, sprawdzane sumą SHA-256. */
object Models {
    private class Part(val name: String, val size: Long, val sha: String)
    private const val TAG = "glos-1"
    private const val URL_ = "https://github.com/jkusa87-art/Notepad-by-Paker/releases/download/$TAG/"
    private val parts = listOf(
        Part("encoder.int8.onnx", 653312901L, "269c3819b33395c9a85b68afa6378d76cb52ccb2f38cb9e657285c23e0a1ebe8"),
        Part("speaker.onnx", 40257283L, "ad4a1802485d8b34c722d2a9d04249662f2ece5d28a7a039063ca22f515a789e"),
        Part("decoder.int8.onnx", 11845274L, "0222a86147299d4dee90edf95b6d13827edb42ad8b7c9cf0b2582f030937c0b5"),
        Part("joiner.int8.onnx", 6355277L, "cbd02f3696e9944970111fb439d9c3fd365a80374565f13f2b9c7007d253fc98"),
        Part("segmentation.int8.onnx", 1540506L, "d582f4b4c6b48205de7e0643c57df0df5615a3c176189be3fc461e9d18827b5d"),
        Part("tokens.txt", 93939L, "d58544679ea4bc6ac563d1f545eb7d474bd6cfa467f0a6e2c1dc1c7d37e3c35d"),
    )
    private val total = parts.sumOf { it.size }
    @Volatile private var got = -1L
    @Volatile private var stop = false
    @Volatile private var err = ""
    fun dir(c: Context) = File(File(c.filesDir, "voice"), TAG)
    fun ready(c: Context) = got < 0 && parts.all { File(dir(c), it.name).length() == it.size }
    fun state(c: Context): String = JSONObject().put("ready", ready(c)).put("busy", got >= 0).put("got", maxOf(0, got)).put("total", total).put("err", err).toString()
    fun cancel() { stop = true }
    fun drop(c: Context) { if (got < 0) dir(c).deleteRecursively() }

    fun download(c: Context, tell: () -> Unit) {
        synchronized(this) { if (got >= 0) return; got = 0 }
        stop = false; err = ""; tell(); WorkService.begin(c, "model", c.getString(R.string.voice_download))
        Thread {
            var told = 0L; val step = { val t = System.currentTimeMillis(); if (t - told > 300) { told = t; tell() } }
            val d = dir(c)
            try {
                d.mkdirs(); if (d.usableSpace < 1_300_000_000L) throw IllegalStateException("space")
                for (p in parts) {
                    val to = File(d, p.name); if (to.length() == p.size) { got += p.size; step(); continue }
                    val part = File(d, p.name + ".part"); val sum = MessageDigest.getInstance("SHA-256"); var n = 0L
                    val h = URL(URL_ + p.name + ".gz").openConnection() as HttpURLConnection; h.connectTimeout = 20000; h.readTimeout = 30000; h.setRequestProperty("Accept-Encoding", "identity")
                    try {
                        check(h.responseCode == 200)
                        GZIPInputStream(h.inputStream, 65536).use { i -> FileOutputStream(part).use { o ->
                            val b = ByteArray(65536)
                            while (true) { if (stop) throw InterruptedException(); val k = i.read(b); if (k < 0) break; n += k; check(n <= p.size); sum.update(b, 0, k); o.write(b, 0, k); got += k; step() }
                        } }
                    } finally { h.disconnect() }
                    check(n == p.size && sum.digest().joinToString("") { "%02x".format(it) } == p.sha); check(part.renameTo(to))
                }
            } catch (e: InterruptedException) { /* przerwane przez użytkownika */ } catch (e: Exception) { err = if (e.message == "space") "space" else "net" }
            d.listFiles()?.filter { it.name.endsWith(".part") }?.forEach { it.delete() }
            got = -1; WorkService.end(c, "model"); tell()
        }.start()
    }
}

/** Mowa na tekst i podział na osoby, w całości na telefonie. */
object Engine {
    private class Seg(val start: Double, var end: Double, val who: Int)

    fun available(c: Context): Boolean {
        val m = ActivityManager.MemoryInfo(); (c.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager).getMemoryInfo(m)
        return "arm64-v8a" in Build.SUPPORTED_ABIS && m.totalMem > 3_300_000_000L
    }

    private fun join(l: List<Seg>): List<Seg> {
        val out = ArrayList<Seg>()
        for (x in l.sortedBy { it.start }) { val p = out.lastOrNull(); if (p != null && p.who == x.who && x.start - p.end < 1) p.end = maxOf(p.end, x.end) else out.add(x) }
        return out
    }

    /** Cięcie długiej wypowiedzi w najcichszym miejscu, żeby nie przeciąć słowa. */
    private fun pieces(f: RandomAccessFile, count: Long, from: Double, to: Double, max: Int): List<Pair<Long, Long>> {
        val r = Wav.RATE; val out = ArrayList<Pair<Long, Long>>(); var a = (from * r).toLong(); val z = minOf(count, (to * r).toLong()); val win = r / 10
        while (z - a > max * r) {
            val lo = a + max * r * 6 / 10; val s = Wav.read(f, lo, max * r * 4 / 10); var best = s.size; var min = Float.MAX_VALUE; var p = 0
            while (p + win < s.size) { var e = 0f; var i = p; while (i < p + win) { e += s[i] * s[i]; i += 4 }; if (e < min) { min = e; best = p + win / 2 }; p += win / 2 }
            out.add(a to lo + best); a = lo + best
        }
        if (z > a) out.add(a to z)
        return out
    }

    fun run(c: Context, wav: File, people: Int, progress: (Double) -> Unit): JSONArray {
        val m = { n: String -> File(Models.dir(c), n).path }; val threads = (Runtime.getRuntime().availableProcessors() / 2).coerceIn(2, 4); val parts = JSONArray()
        RandomAccessFile(wav, "r").use { f ->
            val count = (f.length() - 44) / 2; val len = count.toDouble() / Wav.RATE; if (len < 0.3) return parts
            var seg = listOf(Seg(0.0, len, 0))
            if (people != -1) {
                val d = OfflineSpeakerDiarization(config = OfflineSpeakerDiarizationConfig(
                    segmentation = OfflineSpeakerSegmentationModelConfig(pyannote = OfflineSpeakerSegmentationPyannoteModelConfig(model = m("segmentation.int8.onnx")), numThreads = threads),
                    embedding = SpeakerEmbeddingExtractorConfig(model = m("speaker.onnx"), numThreads = threads),
                    clustering = if (people > 1) FastClusteringConfig(numClusters = people) else FastClusteringConfig(numClusters = -1, threshold = 0.7f), minDurationOn = 0.2f, minDurationOff = 0.4f))
                try { seg = join(d.process(Wav.read(f, 0, count.toInt())).map { Seg(it.start.toDouble(), it.end.toDouble(), it.speaker) }) } finally { d.release() }
                progress(0.4)
            }
            val rec = OfflineRecognizer(config = OfflineRecognizerConfig(featConfig = FeatureConfig(sampleRate = Wav.RATE, featureDim = 80),
                modelConfig = OfflineModelConfig(transducer = OfflineTransducerModelConfig(encoder = m("encoder.int8.onnx"), decoder = m("decoder.int8.onnx"), joiner = m("joiner.int8.onnx")), tokens = m("tokens.txt"), modelType = "nemo_transducer", numThreads = threads)))
            try {
                val all = seg.sumOf { it.end - it.start }.coerceAtLeast(0.1); val base = if (people == -1) 0.0 else 0.4; var done = 0.0
                for (x in seg) for ((a, b) in pieces(f, count, maxOf(0.0, x.start - 0.1), minOf(len, x.end + 0.15), 24)) {
                    var q = Wav.read(f, a, (b - a).toInt()); done += q.size.toDouble() / Wav.RATE
                    if (q.all { abs(it) < 0.003f }) continue
                    if (q.size < Wav.RATE) q = FloatArray(Wav.RATE).also { p -> q.copyInto(p, (Wav.RATE - q.size) / 2) }
                    val s = rec.createStream(); try { s.acceptWaveform(q, Wav.RATE); rec.decode(s); val t = rec.getResult(s).text.trim(); if (t.isNotEmpty()) parts.put(JSONObject().put("who", x.who).put("text", t)) } finally { s.release() }
                    progress(base + (1 - base) * minOf(1.0, done / all))
                }
            } finally { rec.release() }
        }
        return parts
    }
}

/** Łączy ekran programu z mikrofonem, rozpoznawaniem mowy systemu, odtwarzaczem i silnikiem na telefonie. */
class Voice(private val a: Activity, private val js: (String) -> Unit) {
    private val c: Context = a.applicationContext
    private val main = Handler(Looper.getMainLooper())
    private val pool = Executors.newSingleThreadExecutor()
    private val idOk = Regex("[A-Za-z0-9-]{1,40}")
    private var afterPermission: ((Boolean) -> Unit)? = null
    private var player: MediaPlayer? = null
    private var speech: SpeechRecognizer? = null
    private var listening = false
    private var partial = ""
    private var empty = 0

    companion object { const val REQ_MIC = 21 }

    private fun send(o: JSONObject) { val s = JSONObject.quote(o.toString()).replace("\u2028", "\\u2028").replace("\u2029", "\\u2029"); main.post { js("window.pakerVoice&&pakerVoice($s)") } }
    private fun ev(type: String) = JSONObject().put("type", type)

    private fun withMic(fn: (Boolean) -> Unit) {
        if (a.checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) { fn(true); return }
        afterPermission?.invoke(false); afterPermission = fn
        a.requestPermissions(if (Build.VERSION.SDK_INT >= 33) arrayOf(Manifest.permission.RECORD_AUDIO, Manifest.permission.POST_NOTIFICATIONS) else arrayOf(Manifest.permission.RECORD_AUDIO), REQ_MIC)
    }
    fun permission() { val f = afterPermission; afterPermission = null; f?.invoke(a.checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) }

    /* ===== nagrania ===== */
    fun recStart(id: String) { if (idOk.matches(id)) main.post { withMic { ok ->
        pause()
        if (!ok) { send(ev("rec").put("id", id).put("err", "permission")); return@withMic }
        WorkService.begin(c, "rec", c.getString(R.string.voice_recording))
        val on = try { Recorder.start(c, id) { v, sec -> send(ev("level").put("v", v.toDouble()).put("sec", sec)) } } catch (e: Exception) { false }
        if (!on) WorkService.end(c, "rec"); send(ev("rec").put("id", id).put("on", on).apply { if (!on) put("err", "mic") })
    } } }
    fun recStop() { pool.execute { val id = Recorder.id; val s = Recorder.stop(c); WorkService.end(c, "rec"); send(ev("rec").put("id", id).put("on", false).put("sec", s)) } }
    fun recLength(id: String): Double = if (idOk.matches(id)) Wav.seconds(Wav.file(c, id)) else 0.0
    fun recRemove(id: String) { if (idOk.matches(id) && id != Recorder.id) Wav.file(c, id).delete() }
    fun recSweep(json: String) {
        val keep = HashSet<String>(); val l = JSONArray(json); for (i in 0 until l.length()) keep.add(l.getString(i))
        Wav.dir(c).listFiles()?.forEach { f -> val id = f.name.removeSuffix(".wav"); if (id != Recorder.id) { if (id !in keep && System.currentTimeMillis() - f.lastModified() > 60000) f.delete() } }
    }

    /* ===== odtwarzanie ===== */
    fun recPlay(id: String, at: Int) { if (idOk.matches(id)) main.post {
        pause()
        try { Wav.close(Wav.file(c, id)); player = MediaPlayer().apply { setDataSource(Wav.file(c, id).path); setOnCompletionListener { pause() }; prepare(); if (at > 0) seekTo(at); start() } } catch (e: Exception) { pause() }
    } ; starting = System.currentTimeMillis() }
    @Volatile private var starting = 0L
    private fun pause() { player?.let { try { it.release() } catch (e: Exception) { } }; player = null }
    fun recPause() { main.post { pause() } }
    fun recSeek(ms: Int) { main.post { try { player?.seekTo(ms) } catch (e: Exception) { } } }
    fun recPos(): String { val p = player; val o = JSONObject(); try { o.put("playing", p != null || System.currentTimeMillis() - starting < 600).put("pos", p?.currentPosition ?: 0) } catch (e: Exception) { o.put("playing", false).put("pos", 0) }; return o.toString() }

    /* ===== rozpoznawanie mowy systemu (dyktowanie) ===== */
    fun speechOk() = SpeechRecognizer.isRecognitionAvailable(c)
    fun speechStart(lang: String) { if (Regex("[a-z]{2}").matches(lang)) main.post { withMic { ok ->
        if (!ok) { send(ev("speech").put("err", "permission")); return@withMic }
        endSpeech(); pause(); listening = true; partial = ""; empty = 0
        speech = SpeechRecognizer.createSpeechRecognizer(a).apply { setRecognitionListener(Listener(lang)) }; listen(lang)
    } } }
    private fun listen(lang: String) {
        val tag = when (lang) { "en" -> "en-US"; "pt" -> "pt-PT"; "cs" -> "cs-CZ"; "uk" -> "uk-UA"; "zh" -> "zh-CN"; else -> lang + "-" + lang.uppercase() }
        try {
            speech?.startListening(Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM).putExtra(RecognizerIntent.EXTRA_LANGUAGE, tag)
                .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true).putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, c.packageName).putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 3000L))
        } catch (e: Exception) { listening = false; send(ev("speech").put("err", "start").put("done", true)) }
    }
    private fun endSpeech() { speech?.let { try { it.destroy() } catch (e: Exception) { } }; speech = null }
    /** Koniec mówienia: czekamy jeszcze na ostatnie słowa, najwyżej 2,5 s. */
    fun speechStop() { main.post { listening = false; try { speech?.stopListening() } catch (e: Exception) { }; val mine = speech; if (mine == null) close() else main.postDelayed({ if (speech === mine) close() }, 2500) } }
    private fun close() { if (partial.isNotBlank()) send(ev("speech").put("final", partial)); partial = ""; endSpeech(); send(ev("speech").put("done", true)) }

    private inner class Listener(val lang: String) : RecognitionListener {
        private fun best(b: Bundle?) = b?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull() ?: ""
        private fun again() { if (listening) main.postDelayed({ if (listening) listen(lang) }, 120) else close() }
        override fun onPartialResults(b: Bundle?) { val t = best(b); if (t.isNotBlank()) { partial = t; send(ev("speech").put("partial", t)) } }
        override fun onResults(b: Bundle?) { val t = best(b).ifBlank { partial }; partial = ""; if (t.isNotBlank()) { empty = 0; send(ev("speech").put("final", t)) }; again() }
        override fun onError(e: Int) {
            val quiet = e == SpeechRecognizer.ERROR_NO_MATCH || e == SpeechRecognizer.ERROR_SPEECH_TIMEOUT || e == SpeechRecognizer.ERROR_CLIENT || e == SpeechRecognizer.ERROR_RECOGNIZER_BUSY
            if (partial.isNotBlank()) { send(ev("speech").put("final", partial)); partial = "" }
            if (!listening) { close(); return }
            if (quiet && ++empty < 6) { again(); return }
            listening = false; endSpeech()
            send(ev("speech").put("err", when { e == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "permission"; e == SpeechRecognizer.ERROR_NETWORK || e == SpeechRecognizer.ERROR_NETWORK_TIMEOUT || e == SpeechRecognizer.ERROR_SERVER -> "network"; else -> "speech $e" }).put("done", true))
        }
        override fun onRmsChanged(v: Float) { send(ev("speech").put("v", ((v + 2) / 12).coerceIn(0f, 1f).toDouble())) }
        override fun onReadyForSpeech(b: Bundle?) {}
        override fun onBeginningOfSpeech() {}
        override fun onBufferReceived(b: ByteArray?) {}
        override fun onEndOfSpeech() {}
        override fun onEvent(t: Int, b: Bundle?) {}
    }

    /* ===== silnik na telefonie ===== */
    fun engineOk() = Engine.available(c)
    fun modelState() = Models.state(c)
    fun modelDownload() = Models.download(c) { send(ev("model")) }
    fun modelDrop() { Models.drop(c); send(ev("model")) }
    fun run(id: String, people: Int) {
        if (!idOk.matches(id) || people !in setOf(-1, 0, 2, 3, 4)) return
        WorkService.begin(c, "text", c.getString(R.string.voice_text))
        pool.execute {
            val o = ev("text").put("id", id)
            try { check(Models.ready(c)); o.put("parts", Engine.run(c, Wav.file(c, id), people) { p -> send(ev("progress").put("id", id).put("part", p)) }) }
            catch (e: Throwable) { o.put("err", if (e is OutOfMemoryError) "memory" else "engine") } // także brak biblioteki na nietypowym procesorze
            WorkService.end(c, "text"); send(o)
        }
    }

    fun destroy() { listening = false; endSpeech(); pause(); if (Recorder.id.isNotEmpty()) pool.execute { Recorder.stop(c); WorkService.end(c, "rec") }; pool.shutdown() }
}
