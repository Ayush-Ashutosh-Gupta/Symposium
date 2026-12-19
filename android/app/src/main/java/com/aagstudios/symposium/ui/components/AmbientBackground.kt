package com.aagstudios.symposium.ui.components

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.dp
import com.aagstudios.symposium.ui.theme.SymposiumTheme
import kotlin.math.hypot
import kotlin.math.max

/**
 * App backdrop. Phones get a light static glow with no animation loop.
 * Wider screens (600dp and up) get the desktop style grid with a cursor lens.
 */
@Composable
fun AmbientBackground(modifier: Modifier = Modifier) {
    val c = SymposiumTheme.colors
    val dark = SymposiumTheme.isDark
    val wide = LocalConfiguration.current.screenWidthDp >= 600
    Box(modifier = modifier.fillMaxSize()) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val w = size.width
            val h = size.height
            drawRect(c.background)

            val glow = if (dark) c.accent.copy(alpha = 0.14f) else c.accent.copy(alpha = 0.07f)
            val bigR = max(w, h) * 0.55f
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(glow, glow.copy(alpha = 0.04f), Color.Transparent),
                    center = Offset(w * 0.15f, h * 0.05f),
                    radius = bigR,
                ),
                radius = bigR,
                center = Offset(w * 0.15f, h * 0.05f),
            )
            val r2 = max(w, h) * 0.5f
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(glow.copy(alpha = glow.alpha * 0.7f), Color.Transparent),
                    center = Offset(w * 0.9f, h * 0.75f),
                    radius = r2,
                ),
                radius = r2,
                center = Offset(w * 0.9f, h * 0.75f),
            )

            if (!wide) return@Canvas
            val step = 44.dp.toPx()
            val line = c.border.copy(alpha = c.border.alpha * 0.55f)
            var x = step
            while (x < w) {
                drawLine(line, Offset(x, 0f), Offset(x, h), strokeWidth = 1f)
                x += step
            }
            var y = step
            while (y < h) {
                drawLine(line, Offset(0f, y), Offset(w, y), strokeWidth = 1f)
                y += step
            }
        }
        if (wide) {
            CursorLens(modifier = Modifier.fillMaxSize())
        }
    }
}

@Composable
private fun CursorLens(modifier: Modifier = Modifier) {
    val c = SymposiumTheme.colors
    val dark = SymposiumTheme.isDark
    val density = LocalDensity.current
    var pointer by remember { mutableStateOf<Offset?>(null) }
    Box(
        modifier = modifier.pointerInput(Unit) {
            awaitPointerEventScope {
                while (true) {
                    val event = awaitPointerEvent()
                    val change = event.changes.firstOrNull() ?: continue
                    pointer = change.position
                }
            }
        },
    ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val p = pointer ?: return@Canvas
            val radius = 190.dp.toPx()
            val accent = c.accent.copy(alpha = if (dark) 0.16f else 0.10f)
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(accent, accent.copy(alpha = 0.04f), Color.Transparent),
                    center = p,
                    radius = radius,
                ),
                radius = radius,
                center = p,
            )
            val step = 44.dp.toPx()
            val reach = 150.dp.toPx()
            val threadColor = c.accent.copy(alpha = 0.35f)
            var gx = step
            while (gx < size.width) {
                var gy = step
                while (gy < size.height) {
                    val d = hypot(gx - p.x, gy - p.y)
                    if (d < reach) {
                        val fade = 1f - d / reach
                        drawLine(
                            threadColor.copy(alpha = threadColor.alpha * fade),
                            Offset(gx, gy),
                            p,
                            strokeWidth = 1.2f * density.density,
                        )
                    }
                    gy += step
                }
                gx += step
            }
            drawCircle(
                color = c.accent.copy(alpha = 0.55f),
                radius = 5.dp.toPx(),
                center = p,
                style = Stroke(width = 1.5.dp.toPx()),
            )
        }
    }
}
