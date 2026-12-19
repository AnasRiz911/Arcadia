@file:OptIn(ExperimentalMaterial3Api::class, ExperimentalMaterial3ExpressiveApi::class, ExperimentalLayoutApi::class)

package me.anasrizz.arcadia

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.compose.animation.*
import androidx.compose.animation.core.*
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        Prefs.load(this)
        setContent {
            val acc = ACCENTS[Prefs.accent.coerceIn(0, ACCENTS.lastIndex)]
            MaterialExpressiveTheme(
                colorScheme = darkColorScheme(
                    primary = acc.primary, onPrimary = Color(0xFF1F1F1F),
                    primaryContainer = acc.container, onPrimaryContainer = acc.primary,
                    secondaryContainer = Color(0xFF2B2830), onSecondaryContainer = Color.White,
                    background = Color(0xFF141318), onBackground = Color.White,
                    surface = Color(0xFF141318), onSurface = Color.White,
                    surfaceVariant = Color(0xFF2B2830), onSurfaceVariant = Color(0xFFCAC4D0),
                    surfaceContainer = Color(0xFF1F1D24), surfaceContainerHigh = Color(0xFF2B2830), surfaceContainerHighest = Color(0xFF35323B),
                ),
                motionScheme = MotionScheme.expressive(),
            ) { Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) { App() } }
        }
    }
}

fun open(ctx: Context, url: String) { runCatching { ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } }

enum class Tab(val label: String, val icon: ImageVector) { Games("Games", Icons.Default.SportsEsports), Favourites("Favourites", Icons.Default.Favorite), Settings("Settings", Icons.Default.Settings) }

@Composable
fun App() {
    var tab by remember { mutableStateOf(Tab.Games) }
    var playing by remember { mutableStateOf<Game?>(null) }
    val p = playing
    if (p != null) { BackHandler { playing = null }; GameScreen(p) { playing = null }; return }
    Box(Modifier.fillMaxSize()) {
        AnimatedContent(tab, transitionSpec = { (fadeIn(spring()) + scaleIn(initialScale = 0.94f, animationSpec = spring())) togetherWith fadeOut(spring()) }, label = "tab") { t ->
            when (t) {
                Tab.Games -> GamesGrid("Arcadia", "Pick a game", GAMES) { playing = it }
                Tab.Favourites -> GamesGrid("Favourites", "Tap the heart on a game to add it here", GAMES.filter { it.id in Prefs.favourites }) { playing = it }
                Tab.Settings -> SettingsScreen()
            }
        }
        Dock(tab, { tab = it }, Modifier.align(Alignment.BottomCenter).navigationBarsPadding().padding(bottom = 16.dp))
    }
}

@Composable
fun Dock(selected: Tab, onSelect: (Tab) -> Unit, modifier: Modifier = Modifier) {
    Surface(modifier.shadow(24.dp, CircleShape), shape = CircleShape, color = MaterialTheme.colorScheme.surfaceContainerHigh) {
        Row(Modifier.padding(6.dp), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
            Tab.entries.forEach { t ->
                val on = t == selected
                val bg by animateColorAsState(if (on) MaterialTheme.colorScheme.primary else Color.Transparent, spring(), label = "bg")
                val fg by animateColorAsState(if (on) Color(0xFF1F1F1F) else MaterialTheme.colorScheme.onSurfaceVariant, spring(), label = "fg")
                val src = remember { MutableInteractionSource() }
                val pressed by src.collectIsPressedAsState()
                val sc by animateFloatAsState(if (pressed) 0.9f else 1f, spring(0.5f, 600f), label = "sc")
                Row(Modifier.scale(sc).clip(CircleShape).background(bg).clickable(src, null) { onSelect(t) }.padding(horizontal = 16.dp, vertical = 12.dp).animateContentSize(spring(0.7f, 500f)),
                    verticalAlignment = Alignment.CenterVertically) {
                    Icon(t.icon, t.label, tint = fg)
                    if (on) { Spacer(Modifier.width(8.dp)); Text(t.label, color = fg, fontWeight = androidx.compose.ui.text.font.FontWeight.Bold) }
                }
            }
        }
    }
}

@Composable
fun GamesGrid(title: String, subtitle: String, list: List<Game>, onPlay: (Game) -> Unit) {
    Column(Modifier.fillMaxSize().statusBarsPadding().padding(horizontal = 16.dp)) {
        Text(title, style = MaterialTheme.typography.displaySmall, color = MaterialTheme.colorScheme.primary, modifier = Modifier.padding(top = 24.dp))
        Text(subtitle, style = MaterialTheme.typography.bodyLarge, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(bottom = 16.dp))
        if (list.isEmpty()) Box(Modifier.fillMaxSize(), Alignment.Center) { Text("Nothing here yet", color = MaterialTheme.colorScheme.onSurfaceVariant) }
        LazyVerticalGrid(GridCells.Fixed(2), horizontalArrangement = Arrangement.spacedBy(12.dp), verticalArrangement = Arrangement.spacedBy(12.dp), contentPadding = PaddingValues(bottom = 120.dp)) {
            itemsIndexed(list, key = { _, g -> g.id }) { i, g -> GameCard(g, i, onPlay) }
        }
    }
}

@Composable
fun GameCard(g: Game, index: Int, onPlay: (Game) -> Unit) {
    val ctx = LocalContext.current
    var shown by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) { delay(index * 70L); shown = true }
    val enter by animateFloatAsState(if (shown) 1f else 0f, spring(0.6f, 300f), label = "enter")
    val src = remember { MutableInteractionSource() }
    val pressed by src.collectIsPressedAsState()
    val press by animateFloatAsState(if (pressed) 0.94f else 1f, spring(0.5f, 600f), label = "press")
    val fav = g.id in Prefs.favourites
    Card(onClick = { onPlay(g) }, interactionSource = src, shape = RoundedCornerShape(32.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceContainer),
        modifier = Modifier.fillMaxWidth().graphicsLayer { alpha = enter; scaleX = (0.85f + 0.15f * enter) * press; scaleY = (0.85f + 0.15f * enter) * press; translationY = (1f - enter) * 60f }) {
        Box {
            Column(Modifier.padding(18.dp)) {
                Box(Modifier.size(64.dp).clip(RoundedCornerShape(22.dp)).background(g.tint.copy(alpha = 0.22f)), Alignment.Center) { Text(g.emoji, fontSize = 32.sp) }
                Spacer(Modifier.height(12.dp))
                Text(g.title, style = MaterialTheme.typography.titleMedium)
                Text(g.blurb, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            IconButton(onClick = { Prefs.favourites = if (fav) Prefs.favourites - g.id else Prefs.favourites + g.id; Prefs.save(ctx) }, modifier = Modifier.align(Alignment.TopEnd)) {
                val s by animateFloatAsState(if (fav) 1.15f else 1f, spring(0.3f, 500f), label = "heart")
                Icon(if (fav) Icons.Default.Favorite else Icons.Default.FavoriteBorder, "Favourite", tint = if (fav) g.tint else MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.scale(s))
            }
        }
    }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
fun GameScreen(g: Game, onBack: () -> Unit) {
    val url = "file:///android_asset/games/${g.id}.html?accent=${ACCENTS[Prefs.accent.coerceIn(0, ACCENTS.lastIndex)].hex}&sound=${if (Prefs.sound) 1 else 0}&haptic=${if (Prefs.haptic) 1 else 0}"
    Box(Modifier.fillMaxSize().background(Color(0xFF141318))) {
        AndroidView(factory = { c ->
            WebView(c).apply {
                setBackgroundColor(0xFF141318.toInt())
                settings.javaScriptEnabled = true
                settings.domStorageEnabled = true
                settings.allowFileAccess = true
                webViewClient = object : WebViewClient() {
                    override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest) = !r.url.toString().startsWith("file:///android_asset/")
                }
                loadUrl(url)
            }
        }, modifier = Modifier.fillMaxSize().statusBarsPadding().navigationBarsPadding(), onRelease = { it.destroy() })
        FilledTonalIconButton(onClick = onBack, modifier = Modifier.statusBarsPadding().padding(12.dp).size(44.dp)) { Icon(Icons.AutoMirrored.Filled.ArrowBack, "Back to games") }
    }
}

@Composable
fun SectionTitle(t: String) { Text(t, style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.primary, modifier = Modifier.padding(top = 20.dp, bottom = 4.dp)) }

@Composable
fun SwitchRow(title: String, sub: String, on: Boolean, onChange: (Boolean) -> Unit) {
    Row(Modifier.fillMaxWidth().padding(vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) { Text(title); Text(sub, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant) }
        Switch(on, onChange)
    }
}

@Composable
fun SettingsScreen() {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var msg by remember { mutableStateOf<String?>(null) }
    var url by remember { mutableStateOf<String?>(null) }
    var checking by remember { mutableStateOf(false) }
    var bug by remember { mutableStateOf(false) }
    fun check() { checking = true; msg = null; url = null
        scope.launch { runCatching { latestRelease() }
            .onSuccess { if (isNewer(it.tag, ctx)) { msg = "Version ${it.tag} is available"; url = it.apkUrl } else msg = "You are up to date" }
            .onFailure { msg = "Could not check: ${it.message}" }
            checking = false } }
    Column(Modifier.fillMaxSize().statusBarsPadding().padding(horizontal = 16.dp).verticalScroll(rememberScrollState())) {
        Text("Settings", style = MaterialTheme.typography.displaySmall, color = MaterialTheme.colorScheme.primary, modifier = Modifier.padding(top = 24.dp))
        SectionTitle("Appearance")
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            ACCENTS.forEachIndexed { i, a ->
                val s by animateFloatAsState(if (Prefs.accent == i) 1.15f else 1f, spring(0.4f, 500f), label = "acc")
                Box(Modifier.size(44.dp).scale(s).clip(CircleShape).background(a.primary).clickable { Prefs.accent = i; Prefs.save(ctx) }, Alignment.Center) {
                    if (Prefs.accent == i) Icon(Icons.Default.Check, a.name, tint = Color(0xFF1F1F1F))
                }
            }
        }
        SectionTitle("Games")
        SwitchRow("Sound", "Beeps and effects inside games", Prefs.sound) { Prefs.sound = it; Prefs.save(ctx) }
        SwitchRow("Vibration", "Haptic feedback on taps and wins", Prefs.haptic) { Prefs.haptic = it; Prefs.save(ctx) }
        SectionTitle("Updates")
        Text("Arcadia ${currentVersion(ctx)}")
        msg?.let { Text(it, color = MaterialTheme.colorScheme.primary, modifier = Modifier.padding(top = 4.dp)) }
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp), modifier = Modifier.padding(top = 8.dp)) {
            Button(enabled = !checking, onClick = { check() }) { Text(if (checking) "Checking…" else "Check for updates") }
            url?.let { u -> FilledTonalButton(onClick = { open(ctx, u) }) { Text("Download") } }
        }
        SectionTitle("Help")
        Button(onClick = { bug = true }, colors = ButtonDefaults.filledTonalButtonColors()) { Icon(Icons.Default.BugReport, null); Spacer(Modifier.width(8.dp)); Text("Report a bug") }
        SectionTitle("About")
        Text("Made by Anas Rizwan", style = MaterialTheme.typography.bodyLarge)
        Text(EMAIL, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Row { TextButton({ open(ctx, "https://github.com/$REPO") }) { Text("Source code") }; TextButton({ open(ctx, "https://anasriz911.github.io/Arcadia/") }) { Text("Play on web") }; TextButton({ open(ctx, "https://github.com/$REPO/blob/main/PRIVACY.md") }) { Text("Privacy") } }
        Text("MIT licence. No ads, no tracking: scores stay on this phone.", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Spacer(Modifier.height(140.dp))
    }
    if (bug) BugDialog { bug = false }
}

@Composable
fun BugDialog(onClose: () -> Unit) {
    val ctx = LocalContext.current
    var text by remember { mutableStateOf("") }
    val body get() = "What happened:\n$text\n\n---\n${deviceInfo(ctx)}"
    AlertDialog(onDismissRequest = onClose, title = { Text("Report a bug") },
        text = { Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("Describe what went wrong. Your device model and Android version are added so it is easier to fix.", style = MaterialTheme.typography.bodySmall)
            OutlinedTextField(text, { text = it }, label = { Text("What happened?") }, minLines = 3, modifier = Modifier.fillMaxWidth())
        } },
        confirmButton = { Row {
            TextButton(onClick = { open(ctx, "mailto:$EMAIL?subject=" + Uri.encode("Arcadia bug report") + "&body=" + Uri.encode(body)); onClose() }) { Text("Email") }
            TextButton(onClick = { open(ctx, "https://github.com/$REPO/issues/new?title=" + Uri.encode("Bug: ") + "&body=" + Uri.encode(body)); onClose() }) { Text("GitHub issue") }
        } },
        dismissButton = { TextButton(onClose) { Text("Cancel") } })
}
