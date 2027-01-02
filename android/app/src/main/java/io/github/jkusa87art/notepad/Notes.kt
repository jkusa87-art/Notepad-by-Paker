package io.github.jkusa87art.notepad

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.util.Base64
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.webkit.WebViewAssetLoader
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

/** Przypomnienia: lista terminów z interfejsu, a w systemie zawsze jeden alarm – najbliższy. Dzwonią też przy zamkniętym programie. */
object Reminders {
    private const val CHANNEL = "reminders"
    private fun prefs(c: Context) = c.getSharedPreferences("reminders", Context.MODE_PRIVATE)
    private fun list(c: Context): JSONArray = try { JSONArray(prefs(c).getString("list", "[]")) } catch (e: Exception) { JSONArray() }

    @Synchronized fun set(c: Context, json: String) {
        val src = JSONArray(json); val out = JSONArray()
        for (i in 0 until minOf(src.length(), 400)) {
            val o = src.getJSONObject(i); val id = o.getString("id")
            if (!id.matches(Regex("[A-Za-z0-9-]{1,40}"))) continue
            out.put(JSONObject().put("id", id).put("at", o.getLong("at")).put("title", o.optString("title").take(200)).put("text", o.optString("text").take(400)))
        }
        prefs(c).edit().putString("list", out.toString()).commit()
        schedule(c)
    }

    private fun alarm(c: Context): PendingIntent = PendingIntent.getBroadcast(c, 1, Intent(c, ReminderReceiver::class.java), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)

    fun schedule(c: Context) {
        val l = list(c); val am = c.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        var next = Long.MAX_VALUE
        for (i in 0 until l.length()) next = minOf(next, l.getJSONObject(i).getLong("at"))
        am.cancel(alarm(c)); if (next == Long.MAX_VALUE) return
        try {
            if (Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms()) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, alarm(c))
            else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, alarm(c))
        } catch (e: SecurityException) { am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, alarm(c)) }
    }

    @Synchronized fun fire(c: Context) {
        val l = list(c); val rest = JSONArray(); val now = System.currentTimeMillis() + 1000; val due = LinkedHashMap<String, JSONObject>()
        for (i in 0 until l.length()) { val o = l.getJSONObject(i); if (o.getLong("at") <= now) due[o.getString("id")] = o else rest.put(o) }
        prefs(c).edit().putString("list", rest.toString()).commit()
        for (o in due.values) show(c, o)
        schedule(c)
    }

    private fun show(c: Context, o: JSONObject) {
        val nm = c.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (Build.VERSION.SDK_INT >= 26) nm.createNotificationChannel(NotificationChannel(CHANNEL, c.getString(R.string.reminders), NotificationManager.IMPORTANCE_HIGH))
        val id = o.getString("id")
        val open = Intent(c, MainActivity::class.java).setAction("note.$id").putExtra("note", id).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        @Suppress("DEPRECATION") val b = if (Build.VERSION.SDK_INT >= 26) Notification.Builder(c, CHANNEL) else Notification.Builder(c).setPriority(Notification.PRIORITY_HIGH).setDefaults(Notification.DEFAULT_ALL)
        val text = o.optString("text")
        b.setSmallIcon(R.drawable.ic_reminder).setContentTitle(o.optString("title")).setContentText(text).setStyle(Notification.BigTextStyle().bigText(text))
            .setAutoCancel(true).setShowWhen(true).setWhen(o.getLong("at")).setCategory(Notification.CATEGORY_REMINDER)
            .setContentIntent(PendingIntent.getActivity(c, id.hashCode(), open, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE))
        nm.notify(id.hashCode(), b.build())
    }

    fun ask(a: Activity) { if (Build.VERSION.SDK_INT >= 33 && a.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) a.requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 31) }
}

class ReminderReceiver : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) { try { Reminders.fire(c) } catch (e: Exception) { /* uszkodzona lista – program ustawi ją od nowa */ } }
}

/** Wspólna część mostu notatek: używa jej ekran programu i cicha synchronizacja w tle. */
open class NotesBridge(private val c: Context, private val web: () -> WebView?) {
    private val pool = Executors.newFixedThreadPool(2)

    /** Tylko logowanie Google i Dysk Google – strona nie poprosi o żaden inny adres. */
    @JavascriptInterface
    fun http(id: String, method: String, url: String, headers: String, body: String) {
        if (!id.matches(Regex("[a-f0-9]{1,40}"))) return
        BackgroundSync.plan(c) // synchronizacja jest włączona
        pool.execute {
            var code = 0; var out = ByteArray(0)
            try {
                val u = Uri.parse(url)
                require(u.scheme == "https" && u.userInfo == null && u.port == -1)
                require(u.host == "oauth2.googleapis.com" || (u.host == "www.googleapis.com" && (u.path!!.startsWith("/drive/v3/files") || u.path!!.startsWith("/upload/drive/v3/files"))))
                require(method in setOf("GET", "POST", "PATCH", "DELETE") && body.length <= 20_000_000)
                val h = URL(url).openConnection() as HttpURLConnection
                try {
                    h.connectTimeout = 20000; h.readTimeout = 25000; h.instanceFollowRedirects = false
                    if (method == "PATCH") { h.requestMethod = "POST"; h.setRequestProperty("X-HTTP-Method-Override", "PATCH") } else h.requestMethod = method
                    val o = JSONObject(headers)
                    for (k in o.keys()) if (k == "Authorization" || k == "Content-Type") h.setRequestProperty(k, o.getString(k))
                    if (method == "POST" || method == "PATCH") { h.doOutput = true; h.outputStream.use { it.write(body.toByteArray()) } }
                    code = h.responseCode
                    out = (if (code < 400) h.inputStream else h.errorStream)?.use { it.readBytes() } ?: out
                } finally { h.disconnect() }
            } catch (e: Exception) { code = 0; out = ByteArray(0) }
            val js = "window.pakerHttp&&pakerHttp('$id',$code,'${Base64.encodeToString(out, Base64.NO_WRAP)}')"
            Handler(Looper.getMainLooper()).post { web()?.evaluateJavascript(js, null) }
        }
    }

    @JavascriptInterface
    fun setReminders(json: String) { try { Reminders.set(c.applicationContext, json) } catch (e: Exception) { /* zła lista */ } }

    fun stop() { pool.shutdown() }
}

/** Co jakiś czas pobiera notatki z Dysku Google, żeby przypomnienie ustawione na komputerze zadzwoniło też w zamkniętym telefonie. */
class BackgroundSync : JobService() {
    private var web: WebView? = null
    private var bridge: NotesBridge? = null
    private val main = Handler(Looper.getMainLooper())

    companion object {
        var screenOpen = false
        fun plan(c: Context) {
            val js = c.getSystemService(Context.JOB_SCHEDULER_SERVICE) as JobScheduler
            if (js.allPendingJobs.any { it.id == 7 }) return
            js.schedule(JobInfo.Builder(7, ComponentName(c, BackgroundSync::class.java)).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPeriodic(30 * 60 * 1000L).setPersisted(true).build())
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onStartJob(p: JobParameters): Boolean {
        if (screenOpen) return false // otwarty program synchronizuje się sam
        return try {
            val w = WebView(this); web = w
            val loader = WebViewAssetLoader.Builder().addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this)).build()
            w.settings.javaScriptEnabled = true; w.settings.domStorageEnabled = true; w.settings.allowFileAccess = false; w.settings.allowContentAccess = false
            w.settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            w.webViewClient = object : WebViewClient() {
                // brak pamięci: ta synchronizacja przepada, program zostaje, następna ruszy według planu
                override fun onRenderProcessGone(view: WebView, detail: android.webkit.RenderProcessGoneDetail): Boolean { main.post { if (web === view) finish(p) }; return true }
                override fun shouldInterceptRequest(v: WebView, r: WebResourceRequest): WebResourceResponse? =
                    if (r.url.host == "appassets.androidplatform.net") loader.shouldInterceptRequest(r.url) else WebResourceResponse("text/plain", "UTF-8", 403, "Blocked", emptyMap(), null)
                override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest) = true
            }
            val b = object : NotesBridge(this, { web }) { @JavascriptInterface fun bgDone() { main.post { finish(p) } } }
            bridge = b; w.addJavascriptInterface(b, "PakerAndroid")
            w.loadUrl("https://appassets.androidplatform.net/assets/bg.html")
            main.postDelayed({ finish(p) }, 90_000)
            true
        } catch (e: Exception) { clear(); false }
    }

    private fun clear() { main.removeCallbacksAndMessages(null); bridge?.stop(); bridge = null; web?.destroy(); web = null }
    private fun finish(p: JobParameters) { if (web == null) return; clear(); jobFinished(p, false) }
    override fun onStopJob(p: JobParameters): Boolean { clear(); return true }
}
