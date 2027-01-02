package io.github.jkusa87art.notepad

import android.app.Activity
import android.app.AlertDialog
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.util.Base64
import android.webkit.JavascriptInterface
import android.webkit.JsResult
import android.webkit.JsPromptResult
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.EditText
import android.widget.Toast
import androidx.core.content.FileProvider
import androidx.webkit.WebViewAssetLoader
import java.io.File
import java.util.Locale

/** Notepad by Paker — interfejs to wspólny kod z folderu shared/ (WebView). */
class MainActivity : Activity() {

    private lateinit var web: WebView
    // napisy w języku wybranym w interfejsie (do tego czasu: systemowym)
    private var texts: Context? = null
    private var fileCb: ValueCallback<Array<Uri>>? = null
    private var noteToOpen: String? = null
    private lateinit var bridge: Bridge
    private lateinit var voice: Voice
    private var speakNow = false

    private companion object {
        private var goneAt = -60_000L
        const val REQ_FILE = 12
        const val SPEAK = "io.github.jkusa87art.notepad.SPEAK"
        const val HOST = "appassets.androidplatform.net"
        const val APP_URL = "https://$HOST/assets/index.html"
        const val MAX_BASE64 = 45 * 1024 * 1024
        val ALLOWED_HOSTS = setOf<String>()
        val NAME_RE = Regex("[\\p{L}\\p{N}_ ().-]{1,100}\\.[A-Za-z0-9]{1,8}")
        val BAD_EXT = Regex(".*\\.(exe|bat|cmd|com|msi|scr|ps1|vbs|lnk|dll|reg|jar|pif|hta|cpl|apk)", RegexOption.IGNORE_CASE)
        val MIME_RE = Regex("(text/[a-z.+-]+|application/json|application/xml)")
    }

    private fun localOrigin(u: Uri) = u.scheme == "https" && u.host == HOST && u.userInfo == null && (u.port == -1 || u.port == 443)
    private fun allowedNet(u: Uri) = u.scheme == "https" && u.host != null && u.host in ALLOWED_HOSTS && u.userInfo == null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = Color.parseColor("#0B101B")
        window.navigationBarColor = Color.parseColor("#0B101B")

        web = WebView(this)
        web.setBackgroundColor(Color.parseColor("#0B101B"))
        setContentView(PakerEdge.wrap(this, web))

        val loader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        val s = web.settings
        s.javaScriptEnabled = true
        s.domStorageEnabled = true
        s.allowFileAccess = false
        s.allowContentAccess = false
        s.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW

        web.webViewClient = object : WebViewClient() {
            /* Gdy systemowi zabraknie pamięci, zamyka proces strony. Bez tej obsługi Android zamykał wtedy cały program. */
            override fun onRenderProcessGone(view: WebView, detail: android.webkit.RenderProcessGoneDetail): Boolean {
                android.util.Log.w("PakerNotepad", "WebView renderer gone, crash=" + detail.didCrash())
                (view.parent as? android.view.ViewGroup)?.removeView(view)
                gone = true; if (shown) window.decorView.post { revive() }
                return true
            }
            // pliki programu + (tylko jeśli program tego wymaga) wskazane serwery; reszta jest blokowana
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                if (localOrigin(request.url) && request.url.path?.startsWith("/assets/") == true) loader.shouldInterceptRequest(request.url)
                else if (allowedNet(request.url)) null
                else WebResourceResponse("text/plain", "UTF-8", 403, "Blocked", emptyMap(), null)

            // wszystko spoza aplikacji blokujemy (linki otwiera most openUrl)
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean =
                request.url.toString() != APP_URL &&
                    !(!request.isForMainFrame && request.url.scheme == "https" && request.url.host == "pakersoft.com") // instrukcja w ramce
        }

        web.webChromeClient = object : WebChromeClient() {
            override fun onJsConfirm(view: WebView, url: String, message: String, result: JsResult): Boolean {
                if (url != APP_URL) { result.cancel(); return true }
                AlertDialog.Builder(this@MainActivity).setMessage(message)
                    .setPositiveButton(android.R.string.ok) { _, _ -> result.confirm() }
                    .setNegativeButton(android.R.string.cancel) { _, _ -> result.cancel() }
                    .setOnCancelListener { result.cancel() }.show()
                return true
            }

            override fun onJsPrompt(view: WebView, url: String, message: String, defaultValue: String?, result: JsPromptResult): Boolean {
                if (url != APP_URL) { result.cancel(); return true }
                val input = EditText(this@MainActivity)
                input.setText(defaultValue ?: "")
                AlertDialog.Builder(this@MainActivity).setMessage(message).setView(input)
                    .setPositiveButton(android.R.string.ok) { _, _ -> result.confirm(input.text.toString()) }
                    .setNegativeButton(android.R.string.cancel) { _, _ -> result.cancel() }
                    .setOnCancelListener { result.cancel() }.show()
                return true
            }

            override fun onShowFileChooser(
                webView: WebView, callback: ValueCallback<Array<Uri>>, params: FileChooserParams,
            ): Boolean {
                fileCb?.onReceiveValue(null)
                fileCb = callback
                return try {
                    startActivityForResult(params.createIntent(), REQ_FILE)
                    true
                } catch (e: Exception) {
                    fileCb = null
                    false
                }
            }
        }

        noteToOpen = noteOf(intent)
        speakNow = savedInstanceState == null && intent?.action == SPEAK
        voice = Voice(this) { js -> if (!isDestroyed) web.evaluateJavascript(js, null) }
        bridge = Bridge()
        web.addJavascriptInterface(bridge, "PakerAndroid")
        web.addJavascriptInterface(PakerFolder.Js(this), "PakerFolderAndroid")
        web.loadUrl(APP_URL)
    }

    private var gone = false
    /** Okno od nowa: od razu, gdy je widać, a w tle dopiero po powrocie. */
    private fun revive() {
        if (!gone || isFinishing || isDestroyed) return
        gone = false; val now = android.os.SystemClock.elapsedRealtime(); val again = now - goneAt < 10_000; goneAt = now
        if (again) finish() else recreate() // pada raz za razem: nie kręcimy się w kółko
    }
    private var shown = false

    private fun noteOf(i: Intent?): String? = i?.getStringExtra("note")?.takeIf { it.matches(Regex("[A-Za-z0-9-]{1,40}")) }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        if (intent.action == SPEAK) { web.evaluateJavascript("window.pakerSpeak && window.pakerSpeak()", null); return }
        val id = noteOf(intent) ?: return
        web.evaluateJavascript("window.pakerOpenNote && window.pakerOpenNote('$id')", null)
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == Voice.REQ_MIC) voice.permission()
    }

    override fun onStart() { super.onStart(); BackgroundSync.screenOpen = true; shown = true; if (gone) window.decorView.post { revive() } }
    override fun onStop() { shown = false; BackgroundSync.screenOpen = false; super.onStop() }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        web.saveState(outState)
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == REQ_FILE) {
            fileCb?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data))
            fileCb = null
        }
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        // „wstecz” nie zamyka od razu programu z niezapisaną pracą: przekazujemy je stronie
        web.evaluateJavascript("(window.pakerBack && window.pakerBack()) || false") { r ->
            if (r != "true") { @Suppress("DEPRECATION") super.onBackPressed() }
        }
    }

    override fun onPause() {
        web.evaluateJavascript("window.pakerPause && window.pakerPause()", null)
        super.onPause()
    }

    override fun onDestroy() {
        fileCb?.onReceiveValue(null)
        fileCb = null
        voice.destroy()
        bridge.stop()
        web.removeJavascriptInterface("PakerAndroid")
        web.destroy()
        super.onDestroy()
    }

    private fun tr(id: Int): String = (texts ?: this).getString(id)

    private fun toast(msg: String) = runOnUiThread { Toast.makeText(this, msg, Toast.LENGTH_SHORT).show() }

    private fun validExport(name: String, mime: String, b64: String): ByteArray {
        require(b64.length <= MAX_BASE64)
        require(NAME_RE.matches(name) && !BAD_EXT.matches(name) && !name.startsWith(".") && !name.endsWith("."))
        require(MIME_RE.matches(mime))
        val bytes = Base64.decode(b64, Base64.DEFAULT)
        require(bytes.size <= 34 * 1024 * 1024)
        return bytes
    }

    private fun shareBytes(bytes: ByteArray, name: String, mime: String) {
        val dir = File(cacheDir, "share")
        dir.mkdirs()
        dir.listFiles()?.filter { it.lastModified() < System.currentTimeMillis() - 86400000 }?.forEach { it.delete() }
        val f = File(dir, java.util.UUID.randomUUID().toString() + "-" + name)
        f.writeBytes(bytes)
        val uri = FileProvider.getUriForFile(this, "$packageName.files", f)
        val i = Intent(Intent.ACTION_SEND).apply {
            type = mime
            putExtra(Intent.EXTRA_STREAM, uri)
            clipData = ClipData.newRawUri(name, uri)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        runOnUiThread { startActivity(Intent.createChooser(i, tr(R.string.share_title))) }
    }

    /** Most JS → Android (wywoływany ze strony jako window.PakerAndroid). */
    inner class Bridge : NotesBridge(this@MainActivity, { if (isDestroyed) null else web }) {
        @JavascriptInterface fun version(): String = try { packageManager.getPackageInfo(packageName, 0).versionName ?: "" } catch (e: Exception) { "" }
        /** „Aktualizuj” przy nowej wersji: Menedżer aplikacji Paker instaluje sam; bez niego program otwiera plik z wydania. */
        @JavascriptInterface fun openManager(): Boolean {
            val p = "io.github.jkusa87art.pakermenedzer"; val i = packageManager.getLaunchIntentForPackage(p) ?: packageManager.getLeanbackLaunchIntentForPackage(p) ?: return false
            runOnUiThread { try { startActivity(i) } catch (e: android.content.ActivityNotFoundException) { } }; return true
        }
        @JavascriptInterface
        fun askNotifications() { runOnUiThread { Reminders.ask(this@MainActivity) } }

        /* Notatki głosowe – działa tylko w oknie programu, nie w cichej synchronizacji. */
        @JavascriptInterface fun voice() = true
        @JavascriptInterface fun startVoice(): Boolean { val v = speakNow; speakNow = false; return v }
        @JavascriptInterface fun engine() = voice.engineOk()
        @JavascriptInterface fun speech() = voice.speechOk()
        @JavascriptInterface fun speechStart(lang: String) = voice.speechStart(lang)
        @JavascriptInterface fun speechStop() = voice.speechStop()
        @JavascriptInterface fun recStart(id: String) = voice.recStart(id)
        @JavascriptInterface fun recStop() = voice.recStop()
        @JavascriptInterface fun recLength(id: String) = voice.recLength(id)
        @JavascriptInterface fun recRemove(id: String) = voice.recRemove(id)
        @JavascriptInterface fun recSweep(ids: String) = voice.recSweep(ids)
        @JavascriptInterface fun recPlay(id: String, at: Int) = voice.recPlay(id, at)
        @JavascriptInterface fun recPause() = voice.recPause()
        @JavascriptInterface fun recSeek(ms: Int) = voice.recSeek(ms)
        @JavascriptInterface fun recPos() = voice.recPos()
        @JavascriptInterface fun modelState() = voice.modelState()
        @JavascriptInterface fun modelDownload() = voice.modelDownload()
        @JavascriptInterface fun modelCancel() = Models.cancel()
        @JavascriptInterface fun modelDrop() = voice.modelDrop()
        @JavascriptInterface fun voiceRun(id: String, people: Int) = voice.run(id, people)
        @JavascriptInterface
        fun recShare(id: String, name: String) {
            if (!id.matches(Regex("[A-Za-z0-9-]{1,40}")) || !name.matches(Regex("[^\\\\/:*?\"<>|\\x00-\\x1f]{1,80}\\.wav"))) return
            Thread {
                try {
                    val dir = File(cacheDir, "share"); dir.mkdirs(); dir.listFiles()?.filter { it.lastModified() < System.currentTimeMillis() - 86400000 }?.forEach { it.delete() }
                    val f = File(dir, name); Wav.file(this@MainActivity, id).copyTo(f, true)
                    val uri = FileProvider.getUriForFile(this@MainActivity, "$packageName.files", f)
                    val i = Intent(Intent.ACTION_SEND).apply { type = "audio/wav"; putExtra(Intent.EXTRA_STREAM, uri); clipData = ClipData.newRawUri(name, uri); addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION) }
                    runOnUiThread { startActivity(Intent.createChooser(i, tr(R.string.share_title))) }
                } catch (e: Exception) { toast(tr(R.string.share_failed)) }
            }.start()
        }

        /** Notatka, z której powiadomienia otwarto program (raz). */
        @JavascriptInterface
        fun startNote(): String { val n = noteToOpen ?: ""; noteToOpen = null; return n }

        @JavascriptInterface
        fun saveFile(b64: String, name: String, mime: String): Boolean {
            return try {
                val bytes = validExport(name, mime, b64)
                if (PakerFolder.save(this@MainActivity, name, mime) { it.write(bytes) } != null) toast(tr(R.string.saved).format(PakerFolder.label(this@MainActivity)))
                else if (Build.VERSION.SDK_INT >= 29) { toast(tr(R.string.save_failed)); return false }
                else {
                    // Android 7–9: bez uprawnień do pamięci – pokazujemy menu udostępniania (można zapisać na dysku)
                    shareBytes(bytes, name, mime)
                }
                true
            } catch (e: Exception) {
                toast(tr(R.string.save_failed))
                false
            }
        }

        @JavascriptInterface
        fun shareFile(b64: String, name: String, mime: String) {
            try {
                shareBytes(validExport(name, mime, b64), name, mime)
            } catch (e: Exception) {
                toast(tr(R.string.share_failed))
            }
        }

        @JavascriptInterface
        fun openUrl(url: String) {
            if (url.length > 8192 || url.any { it.isWhitespace() || it.isISOControl() || it == '\\' }) return
            val uri = Uri.parse(url)
            if (!(uri.scheme.equals("https", true) || uri.scheme.equals("http", true)) || uri.host.isNullOrEmpty() || uri.userInfo != null) return
            runOnUiThread {
                try {
                    startActivity(Intent(Intent.ACTION_VIEW, uri))
                } catch (e: ActivityNotFoundException) {
                    toast(tr(R.string.no_app))
                }
            }
        }

        @JavascriptInterface
        fun setLang(code: String) {
            val cfg = Configuration(resources.configuration)
            cfg.setLocale(Locale.forLanguageTag(code))
            texts = createConfigurationContext(cfg)
        }

        @JavascriptInterface
        fun copyText(text: String) {
            runOnUiThread {
                val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                cm.setPrimaryClip(ClipData.newPlainText("Notepad by Paker", text))
            }
        }
    }
}
