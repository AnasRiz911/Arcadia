package me.anasrizz.arcadia

import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.compose.runtime.mutableFloatStateOf
import androidx.core.content.FileProvider
import java.io.File
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.graphics.Color
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

const val REPO = "AnasRiz911/Arcadia"
const val EMAIL = "anasrizz@proton.me"

class Game(val id: String, val emoji: String, val title: String, val blurb: String, val tint: Color)

val GAMES = listOf(
    Game("2048", "🔢", "2048", "Slide and merge tiles", Color(0xFFFFB4AB)),
    Game("snake", "🐍", "Snake", "Eat, grow, survive", Color(0xFF7BD88F)),
    Game("memory", "🧠", "Memory Match", "Find all the pairs", Color(0xFFD0BCFF)),
    Game("tictactoe", "⭕", "Tic Tac Toe", "Try to beat the AI", Color(0xFF9ECAFF)),
    Game("whack", "🐹", "Whack-a-Mole", "30 seconds, go fast", Color(0xFFFFD966)),
    Game("flap", "🐦", "Flap", "Tap to dodge the pipes", Color(0xFF9ECAFF)),
    Game("mines", "💣", "Minesweeper", "Clear the field", Color(0xFFFFB4AB)),
    Game("connect4", "🔴", "Connect Four", "Four in a row vs AI", Color(0xFFFFD966)),
    Game("breakout", "🧱", "Breakout", "Smash all the bricks", Color(0xFF7BD88F)),
    Game("simon", "🎵", "Simon", "Repeat the pattern", Color(0xFFD0BCFF)),
    Game("blocks", "🧩", "Blocks", "Stack and clear lines", Color(0xFF9ECAFF)),
    Game("openworld", "🌄", "Arcadia Wilds", "Open-world 3D adventure", Color(0xFF7BD88F)),
)

class Accent(val name: String, val primary: Color, val container: Color) {
    val hex get() = "%%23%06X".format(primary.value.shr(32).toInt() and 0xFFFFFF)
}
val ACCENTS = listOf(
    Accent("Coral", Color(0xFFFFB4AB), Color(0xFF3B2B2D)), Accent("Sky", Color(0xFF9ECAFF), Color(0xFF1F2F3F)),
    Accent("Mint", Color(0xFF7BD88F), Color(0xFF1F3325)), Accent("Lilac", Color(0xFFD0BCFF), Color(0xFF2E2A3F)),
    Accent("Amber", Color(0xFFFFD966), Color(0xFF3A3220)),
)

/** Settings and favourites, kept on the device. */
object Prefs {
    var accent by mutableIntStateOf(0)
    var sound by mutableStateOf(true)
    var haptic by mutableStateOf(true)
    var favourites by mutableStateOf(setOf<String>())
    private fun p(c: Context) = c.getSharedPreferences("arcadia", Context.MODE_PRIVATE)
    fun load(c: Context) { val s = p(c); accent = s.getInt("accent", 0); sound = s.getBoolean("sound", true); haptic = s.getBoolean("haptic", true); favourites = s.getStringSet("fav", emptySet())!!.toSet() }
    fun save(c: Context) { p(c).edit().putInt("accent", accent).putBoolean("sound", sound).putBoolean("haptic", haptic).putStringSet("fav", favourites).apply() }
}

fun currentVersion(c: Context): String = runCatching { c.packageManager.getPackageInfo(c.packageName, 0).versionName }.getOrNull() ?: "0"

fun isNewer(tag: String, c: Context): Boolean {
    fun parts(s: String) = s.trim().removePrefix("v").split('.').map { it.toIntOrNull() ?: 0 }
    val cur = parts(currentVersion(c)); val new = parts(tag)
    for (i in 0 until maxOf(cur.size, new.size)) { val a = cur.getOrElse(i) { 0 }; val b = new.getOrElse(i) { 0 }; if (b != a) return b > a }
    return false
}

class Latest(val tag: String, val apkUrl: String, val pageUrl: String, val notes: String = "", val size: Long = 0L)

/** Reads the newest public release of this app. */
suspend fun latestRelease(): Latest = withContext(Dispatchers.IO) {
    val c = URL("https://api.github.com/repos/$REPO/releases/latest").openConnection() as HttpURLConnection
    try {
        c.connectTimeout = 15000; c.readTimeout = 20000
        c.setRequestProperty("Accept", "application/vnd.github+json")
        if (c.responseCode == 404) throw Exception("No release published yet")
        if (c.responseCode !in 200..299) throw Exception("GitHub answered ${c.responseCode}")
        val o = JSONObject(c.inputStream.bufferedReader().readText())
        val a = o.getJSONArray("assets")
        Latest(o.getString("tag_name"), if (a.length() > 0) a.getJSONObject(0).getString("browser_download_url") else o.getString("html_url"), o.getString("html_url"),
            o.optString("body").replace("\r", "").trim(), if (a.length() > 0) a.getJSONObject(0).optLong("size") else 0L)
    } finally { c.disconnect() }
}

fun deviceInfo(c: Context) = "App: Arcadia ${currentVersion(c)}\nAndroid: ${Build.VERSION.RELEASE} (SDK ${Build.VERSION.SDK_INT})\nDevice: ${Build.MANUFACTURER} ${Build.MODEL}"

/** Downloads the new APK inside the app and hands it to Android's installer. */
object Updater {
    var progress by mutableFloatStateOf(-1f)
    var status by mutableStateOf<String?>(null)
    var file by mutableStateOf<File?>(null)
    var done by mutableLongStateOf(0L)
    var total by mutableLongStateOf(0L)
    var speed by mutableLongStateOf(0L)
    var elapsedSec by mutableLongStateOf(0L)
    var failed by mutableStateOf(false)
    var running by mutableStateOf(false)

    suspend fun download(ctx: Context, url: String, tag: String, expected: Long = 0L) = withContext(Dispatchers.IO) {
        if (running) return@withContext
        running = true; failed = false
        progress = 0f; status = "Downloading $tag…"; file = null; done = 0; total = expected; speed = 0; elapsedSec = 0
        try {
            val dir = File(ctx.cacheDir, "updates").apply { mkdirs(); listFiles()?.forEach { it.delete() } }
            val out = File(dir, "update-$tag.apk")
            val c = URL(url).openConnection() as HttpURLConnection
            c.connectTimeout = 15000; c.readTimeout = 30000
            if (c.contentLengthLong > 0) total = c.contentLengthLong
            val t0 = System.nanoTime(); var lastT = t0; var lastB = 0L; var sp = 0.0
            c.inputStream.use { i -> out.outputStream().use { o ->
                val buf = ByteArray(16384); var got = 0L
                while (true) {
                    val n = i.read(buf); if (n < 0) break
                    o.write(buf, 0, n); got += n
                    val now = System.nanoTime()
                    if (now - lastT >= 300_000_000L) {
                        val inst = (got - lastB) * 1e9 / (now - lastT)
                        sp = if (sp == 0.0) inst else sp * 0.7 + inst * 0.3
                        lastT = now; lastB = got
                        done = got; speed = sp.toLong(); elapsedSec = (now - t0) / 1_000_000_000L
                        if (total > 0) progress = (got.toFloat() / total).coerceIn(0f, 1f)
                    }
                }
                done = got
            } }
            file = out; progress = 1f; speed = 0; status = "Downloaded. Tap Install."
        } catch (e: Exception) { progress = -1f; failed = true; status = "Download failed: ${e.message}" }
        finally { running = false }
    }

    fun install(ctx: Context) {
        val f = file ?: return
        if (!ctx.packageManager.canRequestPackageInstalls()) {
            status = "Allow installs from this app, then tap Install again."
            ctx.startActivity(Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, android.net.Uri.parse("package:${ctx.packageName}")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            return
        }
        val uri = FileProvider.getUriForFile(ctx, "${ctx.packageName}.files", f)
        ctx.startActivity(Intent(Intent.ACTION_VIEW).setDataAndType(uri, "application/vnd.android.package-archive")
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK))
    }
}
