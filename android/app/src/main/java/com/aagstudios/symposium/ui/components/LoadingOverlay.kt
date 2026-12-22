package com.aagstudios.symposium.ui.components

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.aagstudios.symposium.ui.theme.SymposiumTheme
import com.aagstudios.symposium.ui.theme.Type
import kotlinx.coroutines.delay
import kotlin.math.cos
import kotlin.math.sin

@Composable
fun LoadingOverlay(
    visible: Boolean,
    onDone: () -> Unit = {},
    durationMs: Long = 1600L,
    freezeProgress: Float? = null,
) {
    if (!visible) return
    val c = SymposiumTheme.colors
    val infinite = rememberInfiniteTransition(label = "loader")
    val pulse by infinite.animateFloat(
        initialValue = 0.7f,
        targetValue = 1.3f,
        animationSpec = infiniteRepeatable(
            animation = tween(900, easing = LinearEasing),
            repeatMode = androidx.compose.animation.core.RepeatMode.Reverse,
        ),
        label = "pulse",
    )
    var progress by remember { mutableFloatStateOf(freezeProgress ?: 0f) }
    if (freezeProgress == null) {
        LaunchedEffect(visible) {
            val start = System.currentTimeMillis()
            while (progress < 1f) {
                val elapsed = System.currentTimeMillis() - start
                progress = (elapsed / durationMs.toFloat()).coerceAtMost(1f)
                delay(16)
            }
            onDone()
        }
    }
    val wordAlpha by animateFloatAsState(
        targetValue = if (progress > 0.75f) 1f else 0f,
        animationSpec = tween(400),
        label = "wordAlpha",
    )
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(c.background.copy(alpha = 0.94f)),
        contentAlignment = Alignment.Center,
    ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val cx = size.width / 2f
            val cy = size.height / 2f
            val scale = (size.width / 1000f).coerceAtMost(size.height / 460f)
            // Rings
            for (ring in 1..3) {
                val ringProgress = ((progress * 3f + 0.3f) - (ring - 1)).coerceIn(0f, 1f)
                val radius = (60f + ring * 50f) * scale * ringProgress
                val count = 6 + ring * 4
                for (i in 0 until count) {
                    val angle = (i.toFloat() / count) * 2f * Math.PI.toFloat() + ring * 0.3f
                    val x = cx + cos(angle) * radius * pulse * 0.95f
                    val y = cy + sin(angle) * radius * 0.7f
                    // string from center
                    if (ringProgress > 0.3f) {
                        drawLine(
                            color = c.accent.copy(alpha = 0.25f * ringProgress),
                            start = Offset(cx, cy),
                            end = Offset(x, y),
                            strokeWidth = 1.dp.toPx(),
                        )
                    }
                    drawCircle(
                        color = c.accent.copy(alpha = 0.6f * ringProgress),
                        radius = (4f + (3 - ring)) * scale.coerceAtLeast(0.6f),
                        center = Offset(x, y),
                    )
                }
            }
            // Center orb
            val centerR = 12.dp.toPx() * (1f + 0.3f * (1f - progress))
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(c.accent, c.accent.copy(alpha = 0.3f), Color.Transparent),
                    center = Offset(cx, cy),
                    radius = centerR * 3f,
                ),
                radius = centerR * 3f,
                center = Offset(cx, cy),
            )
            drawCircle(color = c.accent, radius = centerR, center = Offset(cx, cy))
        }
        if (progress > 0.7f) {
            Text(
                "Symposium",
                style = Type.title,
                color = c.text.copy(alpha = wordAlpha),
                textAlign = TextAlign.Center,
                modifier = Modifier.align(Alignment.Center),
            )
        }
    }
}
