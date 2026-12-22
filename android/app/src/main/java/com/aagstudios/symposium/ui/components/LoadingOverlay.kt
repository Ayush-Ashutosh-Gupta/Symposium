package com.aagstudios.symposium.ui.components

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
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
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.aagstudios.symposium.ui.theme.SymposiumTheme
import com.aagstudios.symposium.ui.theme.Type
import kotlinx.coroutines.delay

@Composable
fun LoadingOverlay(
    visible: Boolean,
    onDone: () -> Unit = {},
    durationMs: Long = 1400L,
) {
    if (!visible) return
    val c = SymposiumTheme.colors
    val infinite = rememberInfiniteTransition(label = "loader")
    val pulse by infinite.animateFloat(
        initialValue = 0.6f,
        targetValue = 1.4f,
        animationSpec = infiniteRepeatable(
            animation = tween(900, easing = LinearEasing),
            repeatMode = RepeatMode.Reverse,
        ),
        label = "pulse",
    )
    val alpha by animateFloatAsState(targetValue = 1f, animationSpec = tween(300), label = "alpha")
    LaunchedEffect(visible) {
        delay(durationMs)
        onDone()
    }
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(c.background.copy(alpha = 0.92f)),
        contentAlignment = Alignment.Center,
    ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val center = androidx.compose.ui.geometry.Offset(size.width / 2f, size.height / 2f)
            val r = 40.dp.toPx() * pulse
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(c.accent.copy(alpha = 0.45f), c.accent.copy(alpha = 0.12f), Color.Transparent),
                    center = center,
                    radius = r * 2f,
                ),
                radius = r * 2f,
                center = center,
            )
            drawCircle(color = c.accent, radius = 6.dp.toPx(), center = center)
        }
        Text(
            "Symposium",
            style = Type.title,
            color = c.text,
            textAlign = TextAlign.Center,
            modifier = Modifier.align(Alignment.Center),
        )
    }
}
