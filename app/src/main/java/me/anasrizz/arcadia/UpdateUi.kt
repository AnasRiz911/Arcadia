package me.anasrizz.arcadia

import android.text.format.Formatter
import androidx.compose.animation.core.*
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import kotlin.math.PI
import kotlin.math.sin

/** Download bar whose finished part ripples while the rest stays a flat track. Not interactive. */
@Composable
fun WavyProgress(progress: Float, modifier: Modifier = Modifier) {
    val primary = MaterialTheme.colorScheme.primary
    val track = MaterialTheme.colorScheme.surfaceVariant
    val phase by rememberInfiniteTransition(label = "wave").animateFloat(0f, (2 * PI).toFloat(),
        infiniteRepeatable(tween(1400, easing = LinearEasing)), label = "phase")
    Canvas(modifier.fillMaxWidth().height(24.dp)) {
        val w = size.width; val mid = size.height / 2; val stroke = 5.dp.toPx(); val amp = 5.dp.toPx(); val len = 28.dp.toPx()
        val x = (w * progress.coerceIn(0f, 1f))
        drawLine(track, Offset(x, mid), Offset(w, mid), strokeWidth = stroke, cap = StrokeCap.Round)
        if (x > 0f) {
            val path = Path(); path.moveTo(0f, mid)
            var px = 0f
            while (px <= x) { path.lineTo(px, mid + amp * sin(px / len * 2f * PI.toFloat() - phase)); px += 3f }
            path.lineTo(x, mid + amp * sin(x / len * 2f * PI.toFloat() - phase))
            drawPath(path, primary, style = Stroke(stroke, cap = StrokeCap.Round))
        }
    }
}

private fun clock(sec: Long): String { val s = sec.coerceAtLeast(0); return if (s >= 3600) "%d:%02d:%02d".format(s / 3600, s % 3600 / 60, s % 60) else "%d:%02d".format(s / 60, s % 60) }

/** Update card: version, size, release notes, then a wavy download bar with live stats. */
@Composable
fun UpdateCard(latest: Latest, onLater: () -> Unit, onDownload: () -> Unit) {
    val ctx = LocalContext.current
    val u = Updater
    val size = if (u.total > 0) u.total else latest.size
    Card(Modifier.fillMaxWidth().padding(top = 10.dp), shape = RoundedCornerShape(28.dp)) {
        Column(Modifier.padding(18.dp)) {
            Text("Update available", style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.primary)
            Text("Arcadia ${latest.tag.removePrefix("v")}", style = MaterialTheme.typography.headlineSmall)
            if (size > 0) Text("${Formatter.formatShortFileSize(ctx, size)} download", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            if (latest.notes.isNotBlank()) {
                Spacer(Modifier.height(10.dp))
                Text("What's new", style = MaterialTheme.typography.titleSmall)
                Column(Modifier.heightIn(max = 180.dp).verticalScroll(rememberScrollState()).padding(top = 4.dp)) {
                    Text(latest.notes, style = MaterialTheme.typography.bodySmall)
                }
            }
            val downloading = u.running || u.file != null || u.failed
            if (downloading) {
                Spacer(Modifier.height(14.dp))
                WavyProgress(if (u.file != null) 1f else u.progress.coerceAtLeast(0f))
                val pct = if (size > 0) "${(u.done * 100 / size).coerceIn(0, 100)}%" else ""
                val eta = if (u.speed > 1 && size > u.done) clock((size - u.done) / u.speed) + " left" else null
                Text(listOfNotNull(pct.ifEmpty { null },
                    Formatter.formatShortFileSize(ctx, u.done) + if (size > 0) " of ${Formatter.formatShortFileSize(ctx, size)}" else "",
                    if (u.running) Formatter.formatShortFileSize(ctx, u.speed) + "/s" else null, eta,
                    "${clock(u.elapsedSec)} elapsed").joinToString("  ·  "), style = MaterialTheme.typography.bodySmall, modifier = Modifier.padding(top = 6.dp))
                if (u.failed) Text(u.status ?: "Download failed", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.error, modifier = Modifier.padding(top = 4.dp))
            }
            Row(Modifier.padding(top = 14.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                when {
                    u.file != null -> Button({ u.install(ctx) }) { Text("Install") }
                    u.failed -> Button({ onDownload() }) { Text("Retry") }
                    else -> Button({ onDownload() }, enabled = !u.running) { Text(if (u.running) "Downloading…" else "Update now") }
                }
                if (!u.running) TextButton(onLater) { Text("Later") }
            }
        }
    }
}
