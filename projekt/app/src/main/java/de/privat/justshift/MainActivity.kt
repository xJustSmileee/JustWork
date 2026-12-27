package de.privat.justshift

import android.annotation.SuppressLint
import android.app.Activity
import android.content.ContentValues
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.ParcelFileDescriptor
import android.provider.MediaStore
import android.util.AtomicFile
import android.util.Base64
import android.util.Log
import android.view.View
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.core.content.FileProvider
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.File

private const val HOST = "appassets.androidplatform.net"
private const val START = "https://$HOST/index.html"
private const val TAG = "JustWork"

class MainActivity : Activity() {
    private lateinit var web: WebView
    private lateinit var root: FrameLayout
    private var files: ValueCallback<Array<Uri>>? = null
    private var foto: Uri? = null
    @Volatile private var paket: Update.Paket? = null
    @Volatile private var updateWartet = false
    private var bereit = false
    private val leser by lazy { TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS) }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(b: Bundle?) {
        super.onCreate(b)
        File(cacheDir, "plan.pdf").delete()
        root = FrameLayout(this)
        web = WebView(this)
        root.addView(web, FrameLayout.LayoutParams(-1, -1))
        setContentView(root)
        if (Build.VERSION.SDK_INT >= 30) {
            window.setDecorFitsSystemWindows(false)
            root.setOnApplyWindowInsetsListener { v, i ->
                val r = i.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.ime() or WindowInsets.Type.displayCutout())
                v.setPadding(r.left, r.top, r.right, r.bottom)
                WindowInsets.CONSUMED
            }
        }
        if (applicationInfo.flags and android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE != 0) WebView.setWebContentsDebuggingEnabled(true)
        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        web.settings.allowFileAccess = false
        web.settings.allowContentAccess = true
        web.settings.textZoom = 100
        web.settings.blockNetworkLoads = true // Die Oberfläche selbst darf nie ins Internet, nur Update.kt
        web.setBackgroundColor(Color.TRANSPARENT)
        web.overScrollMode = View.OVER_SCROLL_NEVER
        web.addJavascriptInterface(Bridge(), "JustWorkNative")
        web.webViewClient = object : WebViewClient() {
            // Nur die eingebauten Seiten laden, nichts aus dem Internet.
            override fun shouldInterceptRequest(v: WebView, r: WebResourceRequest): WebResourceResponse? {
                if (r.url.scheme != "https" && r.url.scheme != "http") return null
                val n = r.url.path?.removePrefix("/") ?: ""
                if (r.url.host == HOST && n.matches(ERLAUBT)) {
                    try {
                        val d = paket?.dateien?.get(n)?.let { ByteArrayInputStream(it) } ?: assets.open(n)
                        if (n.endsWith("webp")) return WebResourceResponse("image/webp", null, d)
                        return WebResourceResponse(if (n.endsWith("js")) "text/javascript" else "text/html", "utf-8", d)
                    } catch (e: Exception) { Log.w(TAG, "Fehlt: $n") }
                }
                return WebResourceResponse("text/plain", "utf-8", 404, "Not Found", emptyMap(), ByteArrayInputStream(ByteArray(0)))
            }
            override fun onPageFinished(v: WebView, url: String) {
                bereit = true
                // Startet ein Update nicht richtig, geht es mit der eingebauten Version weiter.
                val p = paket ?: return
                v.evaluateJavascript("window.justworkLaeuft===true") {
                    if (it != "true" && paket === p) { Update.verwerfen(this@MainActivity, p.version); seiteLaden() }
                }
            }
            override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest): Boolean = r.url.host != HOST
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(v: WebView, cb: ValueCallback<Array<Uri>>, p: FileChooserParams): Boolean {
                files?.onReceiveValue(null)
                files = cb
                foto = null
                val bild = p.acceptTypes.any { it.startsWith("image") }
                val i = if (p.isCaptureEnabled) kamera() else Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(if (bild) "image/*" else if (p.acceptTypes.any { it.contains("pdf") }) "application/pdf" else "*/*")
                return try { startActivityForResult(i, 1); true } catch (e: Exception) { files = null; false }
            }
        }
        seiteLaden()
    }

    private fun seiteLaden() {
        bereit = false
        updateWartet = false
        paket = Update.gespeichert(this)
        web.clearCache(true)
        web.loadUrl(START)
    }

    private fun updateSuchen(vonHand: Boolean) {
        Thread {
            val s = Update.suchen(applicationContext, vonHand)
            if (s == "neu") updateWartet = true
            runOnUiThread {
                if (isDestroyed) return@runOnUiThread
                if (vonHand && updateWartet) seiteLaden()
                else if (vonHand || s == "apk") web.evaluateJavascript("window.justworkUpdate&&justworkUpdate('$s',$vonHand)", null)
            }
        }.start()
    }

    override fun onResume() {
        super.onResume()
        updateSuchen(false)
    }

    /** Ein geladenes Update wird erst übernommen, wenn die App im Hintergrund und kein Fenster offen ist. */
    override fun onStop() {
        super.onStop()
        if (updateWartet && bereit) web.evaluateJavascript("justworkFrei()") { if (it == "true" && updateWartet) seiteLaden() }
    }

    private fun kamera(): Intent {
        val d = File(cacheDir, "foto")
        d.deleteRecursively()
        d.mkdirs()
        val u = FileProvider.getUriForFile(this, "de.privat.justshift.foto", File(d, "plan.jpg"))
        foto = u
        return Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, u)
            .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_READ_URI_PERMISSION)
    }

    @Deprecated("Einfacher Weg ohne Zusatzbibliothek")
    override fun onActivityResult(code: Int, result: Int, data: Intent?) {
        super.onActivityResult(code, result, data)
        if (code != 1) return
        val u = if (result == RESULT_OK) (foto ?: data?.data) else null
        files?.onReceiveValue(if (u != null) arrayOf(u) else null)
        files = null
        foto = null
    }

    @Deprecated("Einfacher Weg ohne Zusatzbibliothek")
    override fun onBackPressed() {
        web.evaluateJavascript("window.justshiftBack?justshiftBack():false") { if (it != "true") moveTaskToBack(true) }
    }

    override fun onDestroy() {
        root.removeAllViews()
        web.destroy()
        super.onDestroy()
    }

    inner class Bridge {
        private val main = AtomicFile(File(filesDir, "justshift.json"))
        private val old = AtomicFile(File(filesDir, "justshift-vorher.json"))
        private var copied = false

        private fun put(f: AtomicFile, b: ByteArray) {
            val o = f.startWrite()
            try { o.write(b); f.finishWrite(o) } catch (e: Exception) { f.failWrite(o) }
        }

        @JavascriptInterface
        fun save(json: String) {
            synchronized(this) {
                try {
                    if (!copied && main.baseFile.exists()) put(old, main.readFully())
                    copied = true
                    put(main, json.toByteArray())
                } catch (e: Exception) { Log.e(TAG, "Speichern", e) }
            }
        }

        @JavascriptInterface
        fun load(): String {
            for (f in listOf(main, old)) {
                try {
                    val t = String(f.readFully())
                    JSONObject(t)
                    return t
                } catch (e: Exception) { continue }
            }
            return ""
        }

        @JavascriptInterface
        fun updateSuchen() = this@MainActivity.updateSuchen(true)

        @JavascriptInterface
        fun apkHolen() = runOnUiThread {
            try { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(BuildConfig.APK_URL))) } catch (e: Exception) { Log.w(TAG, "Browser", e) }
        }

        private val pdf get() = File(cacheDir, "plan.pdf")

        // Legt die PDF kurz im privaten Zwischenspeicher ab. Ergebnis: Seitenzahl, -1 = Passwort, -2 = nicht lesbar.
        @JavascriptInterface
        fun pdfOeffnen(base64: String): Int {
            return try {
                pdf.writeBytes(Base64.decode(base64, Base64.DEFAULT))
                ParcelFileDescriptor.open(pdf, ParcelFileDescriptor.MODE_READ_ONLY).use { f -> PdfRenderer(f).use { it.pageCount } }
            } catch (e: SecurityException) { pdf.delete(); -1 } catch (e: Throwable) { Log.w(TAG, "PDF", e); pdf.delete(); -2 }
        }

        @JavascriptInterface
        fun pdfSeite(n: Int, kante: Int): String {
            return try {
                ParcelFileDescriptor.open(pdf, ParcelFileDescriptor.MODE_READ_ONLY).use { f ->
                    PdfRenderer(f).use { r ->
                        r.openPage(n).use { s ->
                            val k = kante.toFloat() / maxOf(s.width, s.height)
                            val b = Bitmap.createBitmap(maxOf(1, (s.width * k).toInt()), maxOf(1, (s.height * k).toInt()), Bitmap.Config.ARGB_8888)
                            b.eraseColor(Color.WHITE)
                            s.render(b, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
                            val o = ByteArrayOutputStream()
                            b.compress(Bitmap.CompressFormat.JPEG, if (kante > 1000) 95 else 80, o)
                            b.recycle()
                            Base64.encodeToString(o.toByteArray(), Base64.NO_WRAP)
                        }
                    }
                }
            } catch (e: Throwable) { Log.w(TAG, "PDF-Seite", e); "" }
        }

        // Lohnabrechnungen nach dem Lesen nicht im Zwischenspeicher liegen lassen
        @JavascriptInterface
        fun aufraeumen() { pdf.delete(); File(cacheDir, "foto").deleteRecursively() }

        private fun antwort(id: Int, json: String) = runOnUiThread { web.evaluateJavascript("ocrFertig($id,$json)", null) }

        // Liest den Text eines Bildes (Base64-JPEG) und meldet Woerter mit Position zurueck.
        @JavascriptInterface
        fun ocr(id: Int, base64: String) {
            try {
                val b = Base64.decode(base64, Base64.DEFAULT)
                val bild = BitmapFactory.decodeByteArray(b, 0, b.size)
                leser.process(InputImage.fromBitmap(bild, 0)).addOnSuccessListener { t ->
                    val a = JSONArray()
                    for (bl in t.textBlocks) for (l in bl.lines) for (e in l.elements) {
                        val r = e.boundingBox ?: continue
                        a.put(JSONObject().put("t", e.text).put("x", r.left).put("y", r.top).put("w", r.width()).put("h", r.height()))
                    }
                    antwort(id, a.toString())
                }.addOnFailureListener { e -> Log.e(TAG, "Texterkennung", e); antwort(id, "null") }
            } catch (e: Throwable) { Log.e(TAG, "Texterkennung", e); antwort(id, "null") }
        }

        @JavascriptInterface
        fun bars(dark: Boolean, oben: String, unten: String) = runOnUiThread {
            // Oben die Farbe der gemalten Szene, unten die der Menüleiste
            root.background = GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, intArrayOf(Color.parseColor(oben), Color.parseColor(oben), Color.parseColor(unten), Color.parseColor(unten)))
            if (Build.VERSION.SDK_INT >= 30) {
                val m = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS or WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS
                window.insetsController?.setSystemBarsAppearance(if (dark) 0 else m, m)
            }
        }

        @JavascriptInterface
        fun exportFile(name: String, text: String): Boolean {
            return try {
                val v = ContentValues()
                v.put(MediaStore.MediaColumns.DISPLAY_NAME, name)
                v.put(MediaStore.MediaColumns.MIME_TYPE, "application/json")
                v.put(MediaStore.MediaColumns.RELATIVE_PATH, "Documents/JustWork")
                val u = contentResolver.insert(MediaStore.Files.getContentUri("external"), v)!!
                contentResolver.openOutputStream(u)!!.use { it.write(text.toByteArray()) }
                true
            } catch (e: Exception) { Log.e(TAG, "Sicherung", e); false }
        }
    }
}
