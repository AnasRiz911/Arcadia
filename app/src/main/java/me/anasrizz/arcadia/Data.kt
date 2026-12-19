package me.anasrizz.arcadia

import android.content.Context
import android.os.Build
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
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
)

class Accent(val name: String, val primary: Color, val container: Color) {
    val hex get() = "%23%06X".format(primary.value.shr(32).toInt() and 0xFFFFFF)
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

class Latest(val tag: String, val apkUrl: String, val pageUrl: String)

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
        Latest(o.getString("tag_name"), if (a.length() > 0) a.getJSONObject(0).getString("browser_download_url") else o.getString("html_url"), o.getString("html_url"))
    } finally { c.disconnect() }
}

fun deviceInfo(c: Context) = "App: Arcadia ${currentVersion(c)}\nAndroid: ${Build.VERSION.RELEASE} (SDK ${Build.VERSION.SDK_INT})\nDevice: ${Build.MANUFACTURER} ${Build.MODEL}"
