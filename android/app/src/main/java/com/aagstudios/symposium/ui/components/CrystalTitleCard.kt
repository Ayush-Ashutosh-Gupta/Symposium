package com.aagstudios.symposium.ui.components

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.wrapContentHeight
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.material3.ripple
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.zIndex
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.aagstudios.symposium.ui.theme.GlassElevation
import com.aagstudios.symposium.ui.theme.GlassMotion
import com.aagstudios.symposium.ui.theme.GlassRadii
import com.aagstudios.symposium.ui.theme.SymposiumTheme
import com.aagstudios.symposium.ui.theme.Type

/**
 * A crystal glass hero card with a moving diagonal light streak.
 * Put the title and a short line inside.
 */
@Composable
fun CrystalTitleCard(
    title: String,
    subtitle: String? = null,
    eyebrow: String? = null,
    modifier: Modifier = Modifier,
    shape: RoundedCornerShape = GlassRadii.card,
    contentPadding: PaddingValues = PaddingValues(24.dp),
    onClick: (() -> Unit)? = null,
    content: (@Composable ColumnScope.() -> Unit)? = null,
) {
    val c = SymposiumTheme.colors
    val transition = rememberInfiniteTransition(label = "crystalStreak")
    val streak by transition.animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(7000, easing = LinearEasing),
            repeatMode = RepeatMode.Restart,
        ),
        label = "crystalStreakPhase",
    )

    val base = Modifier
        .shadow(GlassElevation.raised, shape, ambientColor = c.shadow.copy(alpha = 0.16f), spotColor = c.shadow.copy(alpha = 0.26f))
        .clip(shape)
        .background(c.glassTint.copy(alpha = 0.06f), shape)
        .background(Brush.linearGradient(listOf(c.text.copy(alpha = 0.07f), Color.Transparent)), shape)
        .background(
            Brush.radialGradient(
                colors = listOf(c.accentSoft.copy(alpha = 0.32f), Color.Transparent),
                center = Offset(0f, 0f),
                radius = 420f,
            ),
            shape,
        )
        .background(Brush.verticalGradient(0f to c.glassHighlight.copy(alpha = 0.9f), 0.55f to Color.Transparent, 1f to Color.Transparent), shape)
        .border(1.5.dp, c.glassHighlight.copy(alpha = (c.glassHighlight.alpha + 0.32f).coerceAtMost(1f)), shape)

    val clickableModifier = if (onClick != null) {
        Modifier.clickable(
            interactionSource = remember { MutableInteractionSource() },
            indication = ripple(color = c.accent.copy(alpha = 0.16f)),
            role = Role.Button,
            onClick = onClick,
        )
    } else {
        Modifier
    }

    Box(modifier = modifier.height(IntrinsicSize.Min).then(base).then(clickableModifier)) {
        // Bright rim highlight.
        Box(
            modifier = Modifier
                .align(Alignment.TopCenter)
                .fillMaxWidth(0.82f)
                .height(1.5.dp)
                .background(
                    Brush.horizontalGradient(
                        listOf(Color.Transparent, c.glassHighlight, c.glassHighlight.copy(alpha = 0.9f), Color.Transparent),
                    ),
                ),
        )
        Column(modifier = Modifier.padding(contentPadding), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            if (eyebrow != null) {
                Text(eyebrow, style = Type.label, color = c.accent, maxLines = 2, overflow = TextOverflow.Ellipsis)
                Spacer(Modifier.height(2.dp))
            }
            Text(title, style = Type.display, color = c.text, maxLines = 3, overflow = TextOverflow.Visible, softWrap = true)
            if (subtitle != null) {
                Text(subtitle, style = Type.body, color = c.mutedText, maxLines = 3, overflow = TextOverflow.Ellipsis)
            }
            content?.invoke(this)
        }
        GlassBackdropBlur(Modifier.matchParentSize().zIndex(-1f), blurRadius = 24.dp)
        Canvas(modifier = Modifier.matchParentSize().zIndex(-1f)) {
            val x = size.width * (streak * 1.35f - 0.18f)
            drawRect(
                brush = Brush.linearGradient(
                    colors = listOf(
                        Color.Transparent,
                        c.glassHighlight.copy(alpha = 0.04f),
                        c.glassHighlight.copy(alpha = 0.18f),
                        c.glassHighlight.copy(alpha = 0.05f),
                        Color.Transparent,
                    ),
                    start = Offset(x, 0f),
                    end = Offset(x + size.width * 0.34f, size.height),
                ),
            )
        }
        Box(
            modifier = Modifier
                .align(Alignment.TopCenter)
                .fillMaxWidth(0.82f)
                .height(1.5.dp)
                .zIndex(-1f)
                .background(
                    Brush.horizontalGradient(
                        listOf(Color.Transparent, c.glassHighlight, c.glassHighlight.copy(alpha = 0.9f), Color.Transparent),
                    ),
                ),
        )
    }
}
