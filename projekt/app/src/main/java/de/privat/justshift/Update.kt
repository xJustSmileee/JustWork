package de.privat.justshift

import android.content.Context
import android.content.pm.PackageManager
import android.util.Base64
import android.util.Log
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.InputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.PublicKey
import java.security.Signature
import java.security.cert.CertificateFactory
import java.util.zip.ZipInputStream

/** Welche Dateien die Oberfläche haben darf, in der APK und im Update. */
val ERLAUBT = Regex("[a-z]+\\.(html|js)|img/[a-z-]+\\.webp")

/**
 * Holt neue Oberflächen von GitHub. Aufbau der Datei: 1. Zeile Unterschrift (Base64), danach ein ZIP mit den Dateien aus assets.
 * Angenommen wird nur, was mit demselben Schlüssel unterschrieben ist wie die installierte APK.
 */
object Update {
    /** Erhöhen, wenn eine Oberfläche neue Android-Funktionen braucht (dazu app-native in index.html). */
    private const val NATIV = 1
    private const val STUNDE = 3600000L
    private const val MAX = 30000000

    class Paket(val dateien: Map<String, ByteArray>, val version: String, val nativ: Int)

    private fun datei(c: Context) = File(c.filesDir, "oberflaeche.update")
    private fun prefs(c: Context) = c.getSharedPreferences("update", Context.MODE_PRIVATE)
    private fun meta(html: String, name: String) = Regex("<meta name=\"$name\" content=\"([0-9.]+)\">").find(html)?.groupValues?.get(1)

    private fun neuer(a: String, b: String): Boolean {
        val x = a.split(".").map { it.toIntOrNull() ?: 0 }
        val y = b.split(".").map { it.toIntOrNull() ?: 0 }
        for (i in 0 until maxOf(x.size, y.size)) {
            val d = x.getOrElse(i) { 0 } - y.getOrElse(i) { 0 }
            if (d != 0) return d > 0
        }
        return false
    }

    private fun schluessel(c: Context): PublicKey {
        val info = c.packageManager.getPackageInfo(c.packageName, PackageManager.GET_SIGNING_CERTIFICATES)
        val roh = info.signingInfo!!.apkContentsSigners[0].toByteArray()
        return CertificateFactory.getInstance("X.509").generateCertificate(ByteArrayInputStream(roh)).publicKey
    }

    /** Liest höchstens MAX Bytes, sonst null. */
    private fun lies(ein: InputStream, frei: Int = MAX): ByteArray? {
        val aus = ByteArrayOutputStream()
        val b = ByteArray(16384)
        while (true) {
            val n = ein.read(b)
            if (n < 0) return aus.toByteArray()
            aus.write(b, 0, n)
            if (aus.size() > frei) return null
        }
    }

    /** Liefert den Inhalt, wenn die Unterschrift stimmt, sonst null. */
    private fun geprueft(c: Context, roh: ByteArray): Paket? {
        val ende = roh.indexOf(10)
        if (ende <= 0 || ende > 2000) return null
        val s = Signature.getInstance("SHA256withRSA")
        s.initVerify(schluessel(c))
        s.update(roh, ende + 1, roh.size - ende - 1)
        if (!s.verify(Base64.decode(String(roh, 0, ende, Charsets.US_ASCII).trim(), Base64.DEFAULT))) return null
        val d = HashMap<String, ByteArray>()
        var summe = 0
        ZipInputStream(ByteArrayInputStream(roh, ende + 1, roh.size - ende - 1)).use { z ->
            while (true) {
                val e = z.nextEntry ?: break
                if (!e.name.matches(ERLAUBT)) continue
                val inhalt = lies(z, MAX - summe) ?: return null
                summe += inhalt.size
                d[e.name] = inhalt
            }
        }
        val html = String(d["index.html"] ?: return null, Charsets.UTF_8)
        return Paket(d, meta(html, "app-version") ?: return null, meta(html, "app-native")?.toIntOrNull() ?: return null)
    }

    private fun eingebaut(c: Context): String = c.packageManager.getPackageInfo(c.packageName, 0).versionName ?: "0"

    fun gespeichert(c: Context): Paket? = synchronized(this) {
        try {
            val f = datei(c)
            val p = if (f.exists()) geprueft(c, f.readBytes()) else null
            if (p != null && p.nativ <= NATIV && neuer(p.version, eingebaut(c))) p else { f.delete(); null }
        } catch (e: Exception) { Log.w("JustWork", "Update", e); null }
    }

    /** Diese Version startet nicht richtig: löschen und nicht noch einmal laden. */
    fun verwerfen(c: Context, version: String) {
        prefs(c).edit().putString("kaputt", version).commit()
        datei(c).delete()
    }

    private fun ohneNeues(c: Context) = if (neuer(prefs(c).getString("apk", "0")!!, eingebaut(c))) "apk" else "aktuell"

    /** Antwort: "neu", "aktuell", "apk" (neue APK nötig) oder "fehler". Von selbst höchstens einmal pro Stunde. */
    fun suchen(c: Context, vonHand: Boolean): String {
        val p = prefs(c)
        val jetzt = System.currentTimeMillis()
        if (!vonHand && jetzt - p.getLong("zuletzt", 0L) in 0 until STUNDE) return ohneNeues(c)
        try {
            val v = URL(BuildConfig.UPDATE_URL).openConnection() as HttpURLConnection
            v.connectTimeout = 10000
            v.readTimeout = 20000
            v.useCaches = false
            // Kennung des letzten Standes mitschicken: Ist nichts neu, wird auch nichts geladen.
            p.getString("kennung", null)?.let { v.setRequestProperty("If-None-Match", it) }
            val roh = try {
                if (v.responseCode == 304) { p.edit().putLong("zuletzt", jetzt).apply(); return ohneNeues(c) }
                if (v.responseCode != 200) return "fehler"
                v.inputStream.use { lies(it) } ?: return "fehler"
            } finally { v.disconnect() }
            val kennung = v.getHeaderField("ETag")
            val neu = geprueft(c, roh) ?: return "fehler"
            p.edit().putLong("zuletzt", jetzt).putString("apk", if (neu.nativ > NATIV) neu.version else "0").apply()
            if (neu.nativ > NATIV) { p.edit().putString("kennung", kennung).apply(); return ohneNeues(c) }
            if (!neuer(neu.version, gespeichert(c)?.version ?: eingebaut(c)) || neu.version == p.getString("kaputt", "")) { p.edit().putString("kennung", kennung).apply(); return "aktuell" }
            synchronized(this) {
                val t = File(c.filesDir, "oberflaeche.neu")
                t.writeBytes(roh)
                if (!t.renameTo(datei(c))) return "fehler"
            }
            p.edit().putString("kennung", kennung).apply()
            return "neu"
        } catch (e: Exception) { Log.w("JustWork", "Update", e); return "fehler" }
    }
}
