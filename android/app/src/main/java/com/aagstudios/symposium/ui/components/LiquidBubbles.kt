package com.aagstudios.symposium.ui.components

import android.provider.Settings
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.setValue
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLifecycleOwner
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import com.aagstudios.symposium.domain.DeviceClass
import com.aagstudios.symposium.ui.components.LocalDeviceClass
import com.aagstudios.symposium.ui.theme.SymposiumTheme
import kotlin.math.cos
import kotlin.math.min
import kotlin.math.sin

/**
 * Soft glass bubbles that drift behind a screen.
 *
 * They use a small count and cheap circle layers, so they stay light on
 * phones. Motion pauses when the screen is not visible and stops when the
 * system asks to reduce motion.
 */
@Composable
fun LiquidBubbles(
    modifier: Modifier = Modifier,
    count: Int = -1,
    enabled: Boolean = true,
    visible: Boolean = true,
    scrollOffset: Float = 0f,
) {
    val c = SymposiumTheme.colors
    val deviceClass = LocalDeviceClass.current
    val resolvedCount = if (count > 0) count else when (deviceClass) {
        DeviceClass.PHONE -> 4
        DeviceClass.TABLET -> 6
        DeviceClass.DESKTOP -> 8
    }

    val context = LocalContext.current
    val reduceMotion = remember(context) {
        Settings.Global.getFloat(context.contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f
    }

    val lifecycleOwner = LocalLifecycleOwner.current
    var lifecycleVisible by remember { androidx.compose.runtime.mutableStateOf(true) }
    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, event ->
            lifecycleVisible = when (event) {
                Lifecycle.Event.ON_CREATE,
                Lifecycle.Event.ON_START,
                Lifecycle.Event.ON_RESUME -> true
                Lifecycle.Event.ON_PAUSE,
                Lifecycle.Event.ON_STOP,
                Lifecycle.Event.ON_DESTROY -> false
                else -> lifecycleVisible
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }

    val dark = SymposiumTheme.isDark
    val active = enabled && visible && lifecycleVisible
    val transition = rememberInfiniteTransition(label = "liquidBubbles")
    val phase by transition.animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(if (active && !reduceMotion) 24000 else 1000000, easing = LinearEasing),
            repeatMode = RepeatMode.Restart,
        ),
        label = "liquidBubblesPhase",
    )

    val bubbleSpecs = remember(resolvedCount) {
        List(resolvedCount) { i ->
            val seed = (i + 1) * 127
            floatArrayOf(
                pseudo(seed),
                pseudo(seed + 31),
                0.55f + pseudo(seed + 71) * 0.95f,
                0.65f + pseudo(seed + 101) * 0.85f,
                0.7f + pseudo(seed + 131) * 0.6f,
            )
        }
    }

    Canvas(modifier = modifier.fillMaxSize()) {
        if (!active || reduceMotion) return@Canvas
        val w = size.width
        val h = size.height
        val baseRadius = min(w, h) * 0.11f
        bubbleSpecs.forEachIndexed { i, spec ->
            val rx = spec[0]
            val ry = spec[1]
            val rScale = spec[2]
            val speed = spec[3]
            val parallaxFactor = spec[4]
            val radius = baseRadius * rScale
            val driftX = sin(phase * 2f * Math.PI.toFloat() * speed + i * 1.7f) * (radius * 0.42f)
            val driftY = cos(phase * 2f * Math.PI.toFloat() * speed * 0.73f + i * 2.1f) * (radius * 0.34f)
            val parallaxY = scrollOffset * 0.06f * parallaxFactor
            val center = Offset(
                w * (0.1f + rx * 0.8f) + driftX,
                h * (0.1f + ry * 0.8f) + driftY + parallaxY,
            )
            val tint = c.accent.copy(alpha = if (dark) 0.16f else 0.10f)
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(tint, tint.copy(alpha = tint.alpha * 0.35f), Color.Transparent),
                    center = center,
                    radius = radius,
                ),
                radius = radius,
                center = center,
            )
            val highlightDriftX = if (reduceMotion) 0f else sin(phase * 2f * Math.PI.toFloat() * speed * 1.2f + i) * (radius * 0.12f)
            val highlightDriftY = if (reduceMotion) 0f else cos(phase * 2f * Math.PI.toFloat() * speed * 0.9f + i * 1.4f) * (radius * 0.1f)
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(c.glassHighlight.copy(alpha = 0.24f), Color.Transparent),
                    center = Offset(center.x - radius * 0.22f + highlightDriftX, center.y - radius * 0.28f + highlightDriftY),
                    radius = radius * 0.58f,
                ),
                radius = radius * 0.58f,
                center = Offset(center.x - radius * 0.22f + highlightDriftX, center.y - radius * 0.28f + highlightDriftY),
            )
            drawCircle(
                color = c.glassHighlight.copy(alpha = 0.28f),
                radius = radius,
                center = center,
                style = androidx.compose.ui.graphics.drawscope.Stroke(width = 1.2f),
            )
        }
    }
}

private fun pseudo(index: Int): Float {
    val value = kotlin.math.sin(index * 12.9898f) * 43758.5453f
    return value - kotlin.math.floor(value)
}
