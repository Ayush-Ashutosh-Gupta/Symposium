package com.aagstudios.symposium.ui.components

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.material3.ripple
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import android.os.Build
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.blur
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.layer.drawLayer
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import com.aagstudios.symposium.ui.theme.GlassElevation
import com.aagstudios.symposium.ui.theme.GlassMotion
import com.aagstudios.symposium.ui.theme.GlassRadii
import com.aagstudios.symposium.ui.components.LocalBackdropLayer
import com.aagstudios.symposium.ui.components.LocalBackdropSize
import com.aagstudios.symposium.ui.theme.SymposiumTheme
import com.aagstudios.symposium.ui.theme.Type
import kotlinx.coroutines.delay

/**
 * A glass tile with depth, a light top edge, an inner shadow and a soft
 * outer shadow. Use it for stat tiles, quick actions and cards on phone.
 */
@Composable
fun GlassTile(
    modifier: Modifier = Modifier,
    shape: RoundedCornerShape = GlassRadii.smallCard,
    strong: Boolean = false,
    quiet: Boolean = false,
    contentPadding: PaddingValues = PaddingValues(16.dp),
    elevated: Boolean = true,
    edgeLine: Boolean = true,
    highlighted: Boolean = false,
    borderColor: Color? = null,
    noise: Boolean = true,
    shimmer: Boolean = true,
    onClick: (() -> Unit)? = null,
    enabled: Boolean = true,
    content: @Composable ColumnScope.() -> Unit,
) {
    val c = SymposiumTheme.colors
    val interaction = remember { MutableInteractionSource() }
    val pressed by interaction.collectIsPressedAsState()
    val scale by androidx.compose.animation.core.animateFloatAsState(
        targetValue = if (pressed && onClick != null && enabled) 0.97f else 1f,
        animationSpec = tween(GlassMotion.pressMillis),
        label = "tilePress",
    )
    val elevation = if (elevated) GlassElevation.card else 0.dp

    val base = Modifier
        .scale(scale)
        .then(if (elevation > 0.dp) Modifier.shadow(elevation, shape, ambientColor = c.shadow.copy(alpha = 0.16f), spotColor = c.shadow.copy(alpha = 0.26f)) else Modifier)
        .clip(shape)
        .background(c.glassTint, shape)
        .background(Brush.linearGradient(listOf(c.text.copy(alpha = 0.05f), Color.Transparent)), shape)
        .background(
            Brush.radialGradient(
                colors = listOf(c.accentSoft.copy(alpha = 0.14f), Color.Transparent),
                center = Offset(0f, 0f),
                radius = 360f,
            ),
            shape,
        )
        .background(Brush.verticalGradient(0f to c.glassHighlight, 0.45f to Color.Transparent, 1f to Color.Transparent), shape)
        .border(1.dp, c.border.copy(alpha = c.border.alpha * 0.9f), shape)

    val clickableModifier = if (onClick != null) {
        Modifier.clickable(
            interactionSource = interaction,
            indication = ripple(color = c.accent.copy(alpha = 0.16f)),
            enabled = enabled,
            role = Role.Button,
            onClick = onClick,
        )
    } else {
        Modifier
    }

    val backdropLayer = LocalBackdropLayer.current
    val backdropSize = LocalBackdropSize.current
    var tilePosition by remember { mutableStateOf(androidx.compose.ui.geometry.Offset.Zero) }
    Box(modifier = modifier.then(base).then(clickableModifier)) {
        if (backdropLayer != null) {
            Canvas(
                modifier = Modifier
                    .fillMaxSize()
                    .onGloballyPositioned { tilePosition = it.localToRoot(androidx.compose.ui.geometry.Offset.Zero) }
                    .then(if (Build.VERSION.SDK_INT >= 31) Modifier.blur(16.dp) else Modifier),
            ) {
                if (tilePosition != androidx.compose.ui.geometry.Offset.Zero && backdropSize != IntSize.Zero) {
                    val canvas = drawContext.canvas
                    canvas.save()
                    canvas.translate(-tilePosition.x, -tilePosition.y)
                    drawLayer(backdropLayer)
                    canvas.restore()
                }
            }
        }
        if (noise) {
            Canvas(modifier = Modifier.fillMaxSize()) {
                val dot = c.mutedText.copy(alpha = 0.05f)
                var i = 0
                while (i < 18) {
                    val x = (pseudo(i * 17) * size.width)
                    val y = (pseudo(i * 41) * size.height)
                    drawCircle(color = dot, radius = 0.8f, center = Offset(x, y))
                    i++
                }
            }
        }
        // Inner shadow along the bottom edge, cheap and static.
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(
                    Brush.verticalGradient(
                        0.72f to Color.Transparent,
                        1f to c.background.copy(alpha = 0.18f),
                    ),
                    shape,
                ),
        )
        // Top light edge.
        Box(
            modifier = Modifier
                .align(Alignment.TopCenter)
                .fillMaxWidth(0.78f)
                .padding(top = 1.dp)
                .height(1.dp)
                .background(
                    Brush.horizontalGradient(
                        listOf(Color.Transparent, c.glassHighlight, Color.Transparent),
                    ),
                ),
        )
        Column(modifier = Modifier.padding(contentPadding), content = content)
        if (shimmer) {
            GlassShimmerOverlay(shape = shape)
        }
    }
}

@Composable
private fun GlassShimmerOverlay(shape: RoundedCornerShape) {
    val c = SymposiumTheme.colors
    val progress = remember { Animatable(0f) }
    LaunchedEffect(Unit) {
        delay(GlassMotion.fastMillis.toLong())
        progress.animateTo(1f, animationSpec = tween(850, easing = GlassMotion.EaseOut))
    }
    if (progress.value < 1f) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val x = size.width * (progress.value * 1.6f - 0.3f)
            drawRect(
                brush = Brush.linearGradient(
                    colors = listOf(Color.Transparent, c.glassHighlight.copy(alpha = 0.10f), Color.Transparent),
                    start = Offset(x, 0f),
                    end = Offset(x + size.width * 0.28f, size.height),
                ),
            )
        }
    }
}

private fun pseudo(index: Int): Float {
    val value = kotlin.math.sin(index * 12.9898f) * 43758.5453f
    return value - kotlin.math.floor(value)
}
