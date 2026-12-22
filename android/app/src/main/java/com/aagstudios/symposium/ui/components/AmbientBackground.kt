package com.aagstudios.symposium.ui.components

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalDensity
import android.provider.Settings
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.compose.ui.platform.LocalLifecycleOwner
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import com.aagstudios.symposium.domain.BackgroundPattern
import com.aagstudios.symposium.domain.BackgroundStyles
import com.aagstudios.symposium.domain.DeviceClass
import com.aagstudios.symposium.ui.theme.SymposiumColors
import com.aagstudios.symposium.ui.theme.SymposiumTheme
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.sin

/**
 * App backdrop, matched to the website.
 *
 * Laptop and PC windows get the website patterns (grid, dotted, strings) with
 * a pointer lens or threads. Phones and tablets get a lighter backdrop with a
 * slow, soft glow and very faint static dots, so low-end phones stay smooth.
 */
@Composable
fun AmbientBackground(
    modifier: Modifier = Modifier,
    deviceClass: DeviceClass = LocalDeviceClass.current,
    pattern: BackgroundPattern = BackgroundPattern.GRID,
) {
    val c = SymposiumTheme.colors
    val dark = SymposiumTheme.isDark
    Box(modifier = modifier.fillMaxSize()) {
        when (deviceClass) {
            DeviceClass.PHONE -> LightBackdrop(c, dark, spacingDp = 30, dotAlpha = 0.10f, modifier = Modifier.fillMaxSize())
            DeviceClass.TABLET -> LightBackdrop(c, dark, spacingDp = 36, dotAlpha = 0.16f, modifier = Modifier.fillMaxSize())
            DeviceClass.DESKTOP -> DesktopBackdrop(c, dark, pattern, modifier = Modifier.fillMaxSize())
        }
    }
}

private fun DrawScope.drawGlow(c: SymposiumColors, dark: Boolean) {
    val w = size.width
    val h = size.height
    drawRect(c.background)
    val glow = if (dark) c.glassHighlight.copy(alpha = 0.14f) else c.glassHighlight.copy(alpha = 0.07f)
    val bigR = max(w, h) * 0.55f
    val top = Offset(w * 0.15f, h * 0.05f)
    drawCircle(
        brush = Brush.radialGradient(
            colors = listOf(glow, glow.copy(alpha = 0.04f), Color.Transparent),
            center = top,
            radius = bigR,
        ),
        radius = bigR,
        center = top,
    )
    val r2 = max(w, h) * 0.5f
    val bottom = Offset(w * 0.9f, h * 0.75f)
    drawCircle(
        brush = Brush.radialGradient(
            colors = listOf(glow.copy(alpha = glow.alpha * 0.7f), Color.Transparent),
            center = bottom,
            radius = r2,
        ),
        radius = r2,
        center = bottom,
    )
}

/** Lighter background for phones and tablets. Glow plus a sparse dot grid that pushes away from touch. */
@Composable
private fun LightBackdrop(
    c: SymposiumColors,
    dark: Boolean,
    spacingDp: Int,
    dotAlpha: Float,
    modifier: Modifier = Modifier,
) {
    var touch by remember { mutableStateOf<Offset?>(null) }
    Box(
        modifier = modifier.pointerInput(Unit) {
            awaitPointerEventScope {
                while (true) {
                    val event = awaitPointerEvent()
                    val change = event.changes.firstOrNull()
                    if (change != null) {
                        touch = if (change.pressed) change.position else null
                    }
                }
            }
        },
    ) {
        PhoneGlow(c, dark, Modifier.fillMaxSize())
        Canvas(modifier = Modifier.fillMaxSize()) {
            drawPushDots(c, dark, spacingDp, dotAlpha, touch)
        }
    }
}

/** Cheap drifting glow layer: four soft colour blobs on a deep navy base. */
@Composable
private fun PhoneGlow(
    c: SymposiumColors,
    dark: Boolean,
    modifier: Modifier = Modifier,
) {
    val context = androidx.compose.ui.platform.LocalContext.current
    val lifecycleOwner = androidx.compose.ui.platform.LocalLifecycleOwner.current
    val reduceMotion = remember(context) {
        android.provider.Settings.Global.getFloat(context.contentResolver, android.provider.Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f
    } || com.aagstudios.symposium.ui.components.LocalReduceMotion.current
    var lifecycleVisible by remember { mutableStateOf(true) }
    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, event ->
            lifecycleVisible = when (event) {
                Lifecycle.Event.ON_CREATE, Lifecycle.Event.ON_START, Lifecycle.Event.ON_RESUME -> true
                Lifecycle.Event.ON_PAUSE, Lifecycle.Event.ON_STOP, Lifecycle.Event.ON_DESTROY -> false
                else -> lifecycleVisible
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }
    val active = lifecycleVisible && !reduceMotion
    val transition = rememberInfiniteTransition(label = "phoneGlow")
    val phase by transition.animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(if (active) 24000 else 1000000, easing = LinearEasing),
        ),
        label = "phoneGlowPhase",
    )
    Canvas(modifier = modifier) {
        val w = size.width
        val h = size.height
        val baseTop = if (dark) Color(0xFF1D1D1D) else Color(0xFFF4F4F4)
        val baseBottom = if (dark) Color(0xFF0F0F0F) else Color(0xFFEAEAEA)
        drawRect(Brush.verticalGradient(listOf(baseTop, baseBottom)))

        val period = if (active) phase * (2f * PI.toFloat()) else 0f
        val blobAlpha = if (dark) 0.34f else 0.20f
        val accentBlob = c.accentSoft
        val glassBlob = c.glassHighlight
        val blobs = listOf(
            Triple(accentBlob.copy(alpha = blobAlpha), Offset(w * (0.20f + 0.06f * sin(period)), h * (0.20f + 0.04f * cos(period))), max(w, h) * 0.62f),
            Triple(glassBlob.copy(alpha = blobAlpha * 0.85f), Offset(w * (0.80f + 0.05f * sin(period + 1.7f)), h * (0.80f + 0.03f * cos(period * 0.9f))), max(w, h) * 0.58f),
            Triple(accentBlob.copy(alpha = blobAlpha * 0.6f), Offset(w * (0.52f + 0.07f * cos(period + 0.9f)), h * (0.46f + 0.05f * sin(period * 1.1f))), max(w, h) * 0.52f),
            Triple(glassBlob.copy(alpha = blobAlpha * 0.4f), Offset(w * (0.36f + 0.04f * sin(period + 2.4f)), h * (0.62f + 0.03f * cos(period * 0.8f))), max(w, h) * 0.40f),
        )
        blobs.forEach { (color, center, radius) ->
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(color, color.copy(alpha = color.alpha * 0.25f), Color.Transparent),
                    center = center,
                    radius = radius,
                ),
                radius = radius,
                center = center,
            )
        }

        // Faint dot texture.
        val dotColor = c.mutedText.copy(alpha = if (dark) 0.18f else 0.12f)
        val spacing = 26.dp.toPx()
        var x = spacing * 0.5f
        var col = 0
        while (x < w) {
            var y = spacing * 0.5f
            while (y < h) {
                drawCircle(color = dotColor, radius = 1.dp.toPx(), center = Offset(x, y))
                y += spacing
            }
            x += spacing
            col++
        }

        // Soft vignette for depth.
        drawRect(
            brush = Brush.radialGradient(
                colors = listOf(Color.Transparent, (if (dark) Color.Black else Color.White).copy(alpha = 0.30f)),
                center = Offset(w * 0.5f, h * 0.5f),
                radius = max(w, h) * 0.82f,
            ),
        )
    }
}

private fun DrawScope.drawStaticDots(
    c: SymposiumColors,
    dark: Boolean,
    spacingDp: Int,
    dotAlpha: Float,
) {
    val spacing = spacingDp.dp.toPx()
    val dotColor = c.mutedText.copy(alpha = (if (dark) 0.22f else 0.14f) * dotAlpha * 6f)
    val radius = 1.1.dp.toPx()
    var x = spacing * 0.5f
    var col = 0
    while (x < size.width) {
        var y = spacing * 0.5f
        while (y < size.height) {
            val tint = if ((col + dotIndex(y, spacing)) % 5 == 0) c.accent.copy(alpha = dotColor.alpha) else dotColor
            drawCircle(color = tint, radius = radius, center = Offset(x, y))
            y += spacing
        }
        x += spacing
        col++
    }
}

private fun dotIndex(y: Float, spacing: Float): Int = (y / spacing).toInt()

private fun DrawScope.drawPushDots(
    c: SymposiumColors,
    dark: Boolean,
    spacingDp: Int,
    dotAlpha: Float,
    touch: Offset?,
) {
    val spacing = spacingDp.dp.toPx()
    val baseRadius = 1.1.dp.toPx()
    val influence = 120.dp.toPx()
    val dotColor = c.mutedText.copy(alpha = (if (dark) 0.22f else 0.14f) * dotAlpha * 6f)
    val accent = c.accent.copy(alpha = dotColor.alpha)
    var row = 0
    var y = spacing * 0.5f
    while (y < size.height + spacing) {
        var col = 0
        var x = spacing * 0.5f
        while (x < size.width + spacing) {
            var px = x
            var py = y
            var radius = baseRadius
            if (touch != null) {
                val dx = x - touch.x
                val dy = y - touch.y
                val d = hypot(dx, dy)
                if (d < influence && d > 0.001f) {
                    val progress = 1f - d / influence
                    radius = baseRadius * (1f + progress * 1.8f)
                    val push = progress * 10.dp.toPx()
                    px = x + (dx / d) * push
                    py = y + (dy / d) * push
                }
            }
            val color = if ((row * 31 + col) % 5 == 0) accent else dotColor
            drawCircle(color = color, radius = radius, center = Offset(px, py))
            x += spacing
            col++
        }
        y += spacing
        row++
    }
}

/** Desktop background: the website's grid, dots and strings patterns. */
@Composable
private fun DesktopBackdrop(
    c: SymposiumColors,
    dark: Boolean,
    pattern: BackgroundPattern,
    modifier: Modifier = Modifier,
) {
    var pointer by remember { mutableStateOf<Offset?>(null) }
    var time by remember { mutableFloatStateOf(0f) }
    val density = LocalDensity.current
    val stringSpacing = with(density) { BackgroundStyles.FLOAT_DOT_SPACING.dp.toPx() }
    var dots by remember { mutableStateOf<List<BackgroundStyles.FloatDot>>(emptyList()) }
    var sized by remember { mutableStateOf(IntSize.Zero) }

    // Only the strings pattern needs a frame loop. Grid and dots repaint on move.
    LaunchedEffect(pattern) {
        if (pattern != BackgroundPattern.STRINGS) return@LaunchedEffect
        while (true) {
            withFrameNanos { frame -> time = frame / 1_000_000_000f }
        }
    }

    Canvas(
        modifier = modifier
            .onSizeChanged { size ->
                if (size != sized) {
                    sized = size
                    dots = BackgroundStyles.buildFloatDots(size.width.toFloat(), size.height.toFloat(), stringSpacing)
                }
            }
            .pointerInput(Unit) {
                awaitPointerEventScope {
                    while (true) {
                        val event = awaitPointerEvent()
                        val change = event.changes.firstOrNull() ?: continue
                        pointer = change.position
                    }
                }
            },
    ) {
        drawGlow(c, dark)
        when (pattern) {
            BackgroundPattern.GRID -> drawGrid(c, dark, pointer)
            BackgroundPattern.DOTS -> drawDots(c, dark, pointer)
            BackgroundPattern.STRINGS -> drawStrings(c, dark, pointer, time, dots)
        }
    }
}

private fun DrawScope.drawGrid(c: SymposiumColors, dark: Boolean, pointer: Offset?) {
    val spacing = 88.dp.toPx()
    val lineColor = c.borderStrong.copy(alpha = if (dark) 0.42f else 0.35f)
    val lensRadius = BackgroundStyles.GRID_LENS_RADIUS * density
    val step = 6.dp.toPx()

    fun clampedPointer(): Offset = pointer ?: Offset(-10000f, -10000f)

    val p = clampedPointer()
    // Vertical lines, bent inside the lens circle.
    var i = 0
    var baseX = 0f
    while (baseX <= size.width + spacing) {
        val color = if (i % 4 == 0) c.accent.copy(alpha = lineColor.alpha * 0.9f) else lineColor
        val dx = p.x - baseX
        if (dx * dx < lensRadius * lensRadius) {
            val half = kotlin.math.sqrt(lensRadius * lensRadius - dx * dx)
            val yStart = max(0f, p.y - half)
            val yEnd = minOf(size.height, p.y + half)
            val path = Path()
            path.moveTo(baseX, 0f)
            var y = yStart
            while (y <= yEnd) {
                val b = BackgroundStyles.gridBend(baseX, y, p.x, p.y, lensRadius, BackgroundStyles.GRID_LENS_STRENGTH)
                path.lineTo(baseX + b.dx, y + b.dy)
                y += step
            }
            path.lineTo(baseX, size.height)
            drawPath(path, color, style = Stroke(width = 1.dp.toPx()))
        } else {
            drawLine(color, Offset(baseX, 0f), Offset(baseX, size.height), strokeWidth = 1.dp.toPx())
        }
        baseX += spacing
        i++
    }
    // Horizontal lines.
    var j = 0
    var baseY = 0f
    while (baseY <= size.height + spacing) {
        val color = if (j % 5 == 0) c.accent.copy(alpha = lineColor.alpha * 0.9f) else lineColor
        val dy = p.y - baseY
        if (dy * dy < lensRadius * lensRadius) {
            val half = kotlin.math.sqrt(lensRadius * lensRadius - dy * dy)
            val xStart = max(0f, p.x - half)
            val xEnd = minOf(size.width, p.x + half)
            val path = Path()
            path.moveTo(0f, baseY)
            var x = xStart
            while (x <= xEnd) {
                val b = BackgroundStyles.gridBend(x, baseY, p.x, p.y, lensRadius, BackgroundStyles.GRID_LENS_STRENGTH)
                path.lineTo(x + b.dx, baseY + b.dy)
                x += step
            }
            path.lineTo(size.width, baseY)
            drawPath(path, color, style = Stroke(width = 1.dp.toPx()))
        } else {
            drawLine(color, Offset(0f, baseY), Offset(size.width, baseY), strokeWidth = 1.dp.toPx())
        }
        baseY += spacing
        j++
    }
}

private fun DrawScope.drawDots(c: SymposiumColors, dark: Boolean, pointer: Offset?) {
    val spacing = 24.dp.toPx()
    val baseRadius = 1.25.dp.toPx()
    val influence = 150.dp.toPx()
    val dot = c.mutedText.copy(alpha = if (dark) 0.38f else 0.32f)
    val accent = c.mutedText.copy(alpha = if (dark) 0.42f else 0.4f)
    var row = 0
    var y = 0f
    while (y <= size.height + spacing) {
        var col = 0
        var x = 0f
        while (x <= size.width + spacing) {
            var px = x
            var py = y
            var radius = baseRadius
            if (pointer != null) {
                val dx = x - pointer.x
                val dy = y - pointer.y
                val d = hypot(dx, dy)
                if (d < influence && d > 0.001f) {
                    val progress = 1f - d / influence
                    radius = baseRadius * (1f + progress * 2.1f)
                    val push = progress * 12.dp.toPx()
                    px = x + (dx / d) * push
                    py = y + (dy / d) * push
                }
            }
            val color = if ((row * 31 + col) % 5 == 0) accent else dot
            drawCircle(color = color, radius = radius, center = Offset(px, py))
            x += spacing
            col++
        }
        y += spacing
        row++
    }
}

private fun DrawScope.drawStrings(
    c: SymposiumColors,
    dark: Boolean,
    pointer: Offset?,
    time: Float,
    dots: List<BackgroundStyles.FloatDot>,
) {
    if (dots.isEmpty()) return
    val points = ArrayList<BackgroundStyles.Point>(dots.size)
    val dotColor = c.mutedText.copy(alpha = if (dark) 0.55f else 0.45f)
    val accent = c.mutedText
    for (dot in dots) {
        val p = BackgroundStyles.floatDotPosition(dot, time)
        points.add(p)
        drawCircle(color = dotColor, radius = dot.size * density, center = Offset(p.x, p.y))
    }
    val cursor = pointer ?: return
    val radius = BackgroundStyles.STRING_RADIUS * density
    val threads = BackgroundStyles.selectStringThreads(points, cursor.x, cursor.y, radius, BackgroundStyles.MAX_STRING_THREADS)
    if (threads.isEmpty()) return
    drawCircle(
        brush = Brush.radialGradient(listOf(accent.copy(alpha = 0.16f), Color.Transparent), center = cursor, radius = radius),
        radius = radius,
        center = cursor,
    )
    for (t in threads) {
        val from = Offset(t.x, t.y)
        val glow = if (dark) 0.18f else 0.14f
        drawLine(accent.copy(alpha = glow * t.falloff), from, cursor, strokeWidth = 2.2.dp.toPx())
        drawLine(c.accent.copy(alpha = 0.65f * t.falloff), from, cursor, strokeWidth = 0.9.dp.toPx())
        drawCircle(accent.copy(alpha = 0.45f * t.falloff), radius = 2.dp.toPx(), center = from)
    }
}
