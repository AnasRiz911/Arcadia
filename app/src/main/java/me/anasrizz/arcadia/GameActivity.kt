package me.anasrizz.arcadia

import android.annotation.SuppressLint
import android.graphics.Color
import android.os.Bundle
import android.view.Gravity
import android.view.ViewGroup
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.ImageButton
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat

/** Plays one game full screen. A plain WebView in a plain layout, so it always gets the whole screen. */
class GameActivity : ComponentActivity() {
    private var web: WebView? = null

    /** Ask the system for the display's fastest mode (90, 120, 144 Hz...) so the game is not held to 60 Hz. */
    @Suppress("DEPRECATION")
    private fun useFastestDisplayMode() {
        try {
            val d = (if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.R) display else windowManager.defaultDisplay) ?: return
            val cur = d.mode
            val best = d.supportedModes
                .filter { it.physicalWidth == cur.physicalWidth && it.physicalHeight == cur.physicalHeight }
                .maxByOrNull { it.refreshRate } ?: return
            val lp = window.attributes
            lp.preferredDisplayModeId = best.modeId
            lp.preferredRefreshRate = best.refreshRate
            window.attributes = lp
        } catch (e: Exception) {
            // keep the default mode if the device refuses
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        Prefs.load(this)
        val id = intent.getStringExtra("id") ?: return finish()
        WindowCompat.setDecorFitsSystemWindows(window, false)
        useFastestDisplayMode()
        window.statusBarColor = Color.TRANSPARENT
        window.navigationBarColor = Color.TRANSPARENT
        WindowCompat.getInsetsController(window, window.decorView).apply { isAppearanceLightStatusBars = false; isAppearanceLightNavigationBars = false }

        if (id == "openworld") {
            requestedOrientation = android.content.pm.ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
            WindowCompat.getInsetsController(window, window.decorView).apply { systemBarsBehavior = androidx.core.view.WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE; hide(WindowInsetsCompat.Type.systemBars()) }
        }
        val root = FrameLayout(this).apply { setBackgroundColor(0xFF141318.toInt()) }
        val accent = ACCENTS[Prefs.accent.coerceIn(0, ACCENTS.lastIndex)].hex
        val w = WebView(this).apply {
            setBackgroundColor(0xFF141318.toInt())
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.useWideViewPort = true
            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest): Boolean {
                    if (r.url.scheme == "arcadia") finish()   // "Exit to games" in a game's own menu
                    return !r.url.toString().startsWith("file:///android_asset/")
                }
            }
            loadUrl("file:///android_asset/games/$id.html?accent=$accent&sound=${if (Prefs.sound) 1 else 0}&haptic=${if (Prefs.haptic) 1 else 0}")
        }
        web = w
        root.addView(w, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        val d = resources.displayMetrics.density
        val back = ImageButton(this).apply {
            setImageResource(R.drawable.ic_back); setBackgroundResource(R.drawable.bg_round); contentDescription = "Back to games"
            setOnClickListener { finish() }
        }
        if (id != "openworld") root.addView(back, FrameLayout.LayoutParams((44 * d).toInt(), (44 * d).toInt(), Gravity.TOP or Gravity.START).apply { setMargins((12 * d).toInt(), (12 * d).toInt(), 0, 0) })
        ViewCompat.setOnApplyWindowInsetsListener(root) { v, i ->
            val b = i.getInsets(WindowInsetsCompat.Type.systemBars())
            v.setPadding(b.left, b.top, b.right, b.bottom)
            WindowInsetsCompat.CONSUMED
        }
        setContentView(root)
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) { override fun handleOnBackPressed() {
            // A game with a pause menu handles Back itself; otherwise leave the game.
            w.evaluateJavascript("window.arcadiaBack ? window.arcadiaBack() : false") { if (it != "true") finish() }
        } })
    }

    override fun onPause() { super.onPause(); web?.onPause() }
    override fun onResume() { super.onResume(); web?.onResume() }
    override fun onDestroy() { web?.destroy(); web = null; super.onDestroy() }
}
