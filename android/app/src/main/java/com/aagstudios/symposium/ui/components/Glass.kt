package com.aagstudios.symposium.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.aagstudios.symposium.ui.theme.GlassRadii
import com.aagstudios.symposium.ui.theme.SymposiumTheme
import com.aagstudios.symposium.ui.theme.Type

/** Compatibility aliases used by older screens. */
val GlassShape = GlassRadii.card
val GlassShapeSmall = GlassRadii.smallCard

@Composable
fun GlassSurface(
    modifier: Modifier = Modifier,
    shape: RoundedCornerShape = GlassShape,
    strong: Boolean = false,
    contentPadding: PaddingValues = PaddingValues(20.dp),
    content: @Composable ColumnScope.() -> Unit,
) {
    GlassCard(
        modifier = modifier,
        shape = shape,
        strong = strong,
        contentPadding = contentPadding,
        content = content,
    )
}

@Composable
fun PrimaryButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    loading: Boolean = false,
    icon: ImageVector? = null,
) {
    GlassButton(
        text = text,
        onClick = onClick,
        modifier = modifier,
        variant = GlassButtonVariant.PRIMARY,
        enabled = enabled,
        loading = loading,
        icon = icon,
    )
}

@Composable
fun SecondaryButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    loading: Boolean = false,
    icon: ImageVector? = null,
) {
    GlassButton(
        text = text,
        onClick = onClick,
        modifier = modifier,
        variant = GlassButtonVariant.SECONDARY,
        enabled = enabled,
        loading = loading,
        icon = icon,
    )
}

@Composable
fun GhostButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    icon: ImageVector? = null,
    tint: Color? = null,
) {
    GlassButton(
        text = text,
        onClick = onClick,
        modifier = modifier,
        variant = GlassButtonVariant.GHOST,
        enabled = enabled,
        icon = icon,
        tint = tint,
    )
}

@Composable
fun RoundIconButton(
    icon: ImageVector,
    contentDescription: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    size: Dp = 44.dp,
    tint: Color? = null,
    enabled: Boolean = true,
) {
    GlassIconButton(
        icon = icon,
        contentDescription = contentDescription,
        onClick = onClick,
        modifier = modifier,
        size = size,
        tint = tint,
        enabled = enabled,
    )
}

@Composable
fun Pill(
    text: String,
    modifier: Modifier = Modifier,
    color: Color? = null,
    filled: Boolean = false,
) {
    GlassPill(text = text, modifier = modifier, color = color, filled = filled)
}

@Composable
fun MessageBanner(
    message: String?,
    modifier: Modifier = Modifier,
    isError: Boolean = true,
    onRetry: (() -> Unit)? = null,
    retryLabel: String = "Try again",
) {
    GlassMessageBanner(
        message = message,
        modifier = modifier,
        isError = isError,
        onRetry = onRetry,
        retryLabel = retryLabel,
    )
}

@Composable
fun LabelValue(label: String, value: String, modifier: Modifier = Modifier, valueStyle: TextStyle = Type.body) {
    val c = SymposiumTheme.colors
    Column(modifier = modifier) {
        Text(label, style = Type.label, color = c.mutedText)
        Spacer(Modifier.height(4.dp))
        Text(value, style = valueStyle, color = c.text)
    }
}

@Composable
fun BulletList(items: List<String>, modifier: Modifier = Modifier) {
    val c = SymposiumTheme.colors
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(8.dp)) {
        for (item in items) {
            Row(verticalAlignment = Alignment.Top) {
                Box(
                    modifier = Modifier
                        .padding(top = 8.dp)
                        .size(5.dp)
                        .clip(CircleShape)
                        .background(c.accent),
                )
                Spacer(Modifier.width(10.dp))
                Text(item, style = Type.body, color = c.text, modifier = Modifier.weight(1f))
            }
        }
    }
}

@Composable
fun RowScope.SpacerWeight() {
    Spacer(Modifier.weight(1f))
}

@Composable
fun ScreenHeader(
    title: String,
    subtitle: String? = null,
    onBack: (() -> Unit)? = null,
    trailing: @Composable RowScope.() -> Unit = {},
) {
    GlassTopBar(
        title = title,
        subtitle = subtitle,
        onBack = onBack,
        trailing = trailing,
    )
}

@Composable
fun ProgressBar(percent: Int, modifier: Modifier = Modifier) {
    GlassProgressBar(percent = percent, modifier = modifier)
}
