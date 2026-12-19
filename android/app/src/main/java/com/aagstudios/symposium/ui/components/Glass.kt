package com.aagstudios.symposium.ui.components

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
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
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ArrowBack
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.aagstudios.symposium.ui.theme.SymposiumTheme
import com.aagstudios.symposium.ui.theme.Type

val GlassShape = RoundedCornerShape(20.dp)
val GlassShapeSmall = RoundedCornerShape(14.dp)

@Composable
fun GlassSurface(
    modifier: Modifier = Modifier,
    shape: RoundedCornerShape = GlassShape,
    strong: Boolean = false,
    contentPadding: PaddingValues = PaddingValues(18.dp),
    content: @Composable ColumnScope.() -> Unit,
) {
    val c = SymposiumTheme.colors
    val top = if (strong) c.glassHighlight.copy(alpha = minOf(1f, c.glassHighlight.alpha + 0.12f)) else c.glassHighlight
    val bottom = if (strong) c.surfaceRaised.copy(alpha = minOf(1f, c.glassTint.alpha + 0.2f)) else c.glassTint
    Column(
        modifier = modifier
            .clip(shape)
            .background(Brush.verticalGradient(listOf(top, bottom)))
            .border(1.dp, c.border, shape)
            .padding(contentPadding),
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
    val c = SymposiumTheme.colors
    val interaction = remember { MutableInteractionSource() }
    val pressed by interaction.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (pressed && enabled) 0.975f else 1f,
        animationSpec = tween(110),
        label = "press",
    )
    val active = enabled && !loading
    val shape = RoundedCornerShape(14.dp)
    val bg = if (active) c.accent else c.accentTrack
    val fg = if (active) c.background else c.mutedText
    Row(
        modifier = modifier
            .scale(scale)
            .heightIn(min = 50.dp)
            .clip(shape)
            .background(bg, shape)
            .clickable(
                interactionSource = interaction,
                indication = null,
                enabled = active,
                onClick = onClick,
            )
            .padding(horizontal = 20.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.Center,
    ) {
        if (loading) {
            CircularProgressIndicator(
                modifier = Modifier.size(18.dp),
                color = fg,
                strokeWidth = 2.dp,
            )
            Spacer(Modifier.width(10.dp))
        } else if (icon != null) {
            Icon(icon, contentDescription = null, tint = fg, modifier = Modifier.size(18.dp))
            Spacer(Modifier.width(8.dp))
        }
        Text(text, style = Type.bodyStrong, color = fg, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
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
    val c = SymposiumTheme.colors
    val interaction = remember { MutableInteractionSource() }
    val pressed by interaction.collectIsPressedAsState()
    val scale by animateFloatAsState(if (pressed && enabled) 0.975f else 1f, tween(110), label = "press")
    val fg = (tint ?: c.text).let { if (enabled) it else it.copy(alpha = 0.45f) }
    val shape = RoundedCornerShape(14.dp)
    Row(
        modifier = modifier
            .scale(scale)
            .heightIn(min = 46.dp)
            .clip(shape)
            .background(c.glassHighlight.copy(alpha = 0.55f * c.glassHighlight.alpha + 0.05f), shape)
            .border(1.dp, c.border, shape)
            .clickable(interactionSource = interaction, indication = null, enabled = enabled, onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.Center,
    ) {
        if (icon != null) {
            Icon(icon, contentDescription = null, tint = fg, modifier = Modifier.size(18.dp))
            Spacer(Modifier.width(8.dp))
        }
        Text(text, style = Type.bodyStrong, color = fg, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}

@Composable
fun RoundIconButton(
    icon: ImageVector,
    contentDescription: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    size: Dp = 44.dp,
    tint: Color? = null,
) {
    val c = SymposiumTheme.colors
    val interaction = remember { MutableInteractionSource() }
    val pressed by interaction.collectIsPressedAsState()
    val scale by animateFloatAsState(if (pressed) 0.92f else 1f, tween(110), label = "press")
    Box(
        modifier = modifier
            .scale(scale)
            .size(size)
            .clip(CircleShape)
            .background(c.glassHighlight.copy(alpha = 0.5f * c.glassHighlight.alpha + 0.06f), CircleShape)
            .border(1.dp, c.border, CircleShape)
            .clickable(interactionSource = interaction, indication = null, onClick = onClick),
        contentAlignment = Alignment.Center,
    ) {
        Icon(icon, contentDescription = contentDescription, tint = tint ?: c.text, modifier = Modifier.size(size * 0.45f))
    }
}

@Composable
fun GlassTextField(
    label: String,
    value: String,
    onValueChange: (String) -> Unit,
    modifier: Modifier = Modifier,
    placeholder: String = "",
    error: String? = null,
    singleLine: Boolean = true,
    minHeight: Dp = 50.dp,
    helper: String? = null,
    visualTransformation: VisualTransformation = VisualTransformation.None,
    keyboardOptions: KeyboardOptions = KeyboardOptions.Default,
    keyboardActions: KeyboardActions = KeyboardActions.Default,
    enabled: Boolean = true,
    leadingIcon: ImageVector? = null,
) {
    val c = SymposiumTheme.colors
    Column(modifier = modifier.fillMaxWidth()) {
        Text(label, style = Type.label, color = c.mutedText)
        Spacer(Modifier.height(6.dp))
        val shape = RoundedCornerShape(14.dp)
        BasicTextField(
            value = value,
            onValueChange = onValueChange,
            enabled = enabled,
            singleLine = singleLine,
            textStyle = Type.body.copy(color = if (enabled) c.text else c.mutedText),
            cursorBrush = SolidColor(c.accent),
            visualTransformation = visualTransformation,
            keyboardOptions = keyboardOptions,
            keyboardActions = keyboardActions,
            modifier = Modifier.fillMaxWidth(),
            decorationBox = { inner ->
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = minHeight)
                        .clip(shape)
                        .background(c.glassHighlight.copy(alpha = 0.4f * c.glassHighlight.alpha + 0.04f), shape)
                        .border(1.dp, if (error != null) Color(0xFFE06A6A).copy(alpha = 0.75f) else c.border, shape)
                        .padding(horizontal = 14.dp, vertical = 12.dp),
                    verticalAlignment = if (singleLine) Alignment.CenterVertically else Alignment.Top,
                ) {
                    if (leadingIcon != null) {
                        Icon(leadingIcon, contentDescription = null, tint = c.mutedText, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(10.dp))
                    }
                    Box(modifier = Modifier.weight(1f)) {
                        if (value.isEmpty() && placeholder.isNotEmpty()) {
                            Text(placeholder, style = Type.body, color = c.mutedText.copy(alpha = 0.7f))
                        }
                        inner()
                    }
                }
            },
        )
        if (error != null) {
            Spacer(Modifier.height(5.dp))
            Text(error, style = Type.small, color = Color(0xFFE06A6A))
        } else if (helper != null) {
            Spacer(Modifier.height(5.dp))
            Text(helper, style = Type.small, color = c.mutedText)
        }
    }
}

@Composable
fun Pill(
    text: String,
    modifier: Modifier = Modifier,
    color: Color? = null,
    filled: Boolean = false,
) {
    val c = SymposiumTheme.colors
    val fg = color ?: c.mutedText
    val shape = RoundedCornerShape(100.dp)
    Box(
        modifier = modifier
            .clip(shape)
            .background(if (filled) fg.copy(alpha = 0.16f) else Color.Transparent, shape)
            .border(1.dp, if (filled) fg.copy(alpha = 0.35f) else c.border, shape)
            .padding(horizontal = 10.dp, vertical = 5.dp),
    ) {
        Text(text, style = Type.small, color = fg, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}

@Composable
fun MessageBanner(
    message: String?,
    modifier: Modifier = Modifier,
    isError: Boolean = true,
    onRetry: (() -> Unit)? = null,
    retryLabel: String = "Try again",
) {
    AnimatedVisibility(visible = !message.isNullOrBlank(), modifier = modifier) {
        val c = SymposiumTheme.colors
        val tint = if (isError) Color(0xFFE06A6A) else c.accent
        GlassSurface(
            modifier = Modifier.fillMaxWidth(),
            shape = GlassShapeSmall,
            contentPadding = PaddingValues(horizontal = 14.dp, vertical = 12.dp),
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
                Text(
                    text = message.orEmpty(),
                    style = Type.small,
                    color = if (isError) Color(0xFFF0A0A0) else c.text,
                    modifier = Modifier.weight(1f),
                )
                if (onRetry != null) {
                    Spacer(Modifier.width(8.dp))
                    Text(
                        text = retryLabel,
                        style = Type.small.copy(fontWeight = androidx.compose.ui.text.font.FontWeight.SemiBold),
                        color = tint,
                        modifier = Modifier
                            .clip(RoundedCornerShape(8.dp))
                            .clickable(onClick = onRetry)
                            .padding(horizontal = 8.dp, vertical = 6.dp),
                    )
                }
            }
        }
    }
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
    val c = SymposiumTheme.colors
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (onBack != null) {
            RoundIconButton(
                icon = Icons.Rounded.ArrowBack,
                contentDescription = "Back",
                onClick = onBack,
            )
            Spacer(Modifier.width(12.dp))
        }
        Column(modifier = Modifier.weight(1f)) {
            Text(title, style = Type.title, color = c.text, maxLines = 2, overflow = TextOverflow.Ellipsis)
            if (!subtitle.isNullOrBlank()) {
                Text(subtitle, style = Type.small, color = c.mutedText)
            }
        }
        Row(verticalAlignment = Alignment.CenterVertically, content = trailing)
    }
}

@Composable
fun ProgressBar(percent: Int, modifier: Modifier = Modifier) {
    val c = SymposiumTheme.colors
    val animated by animateFloatAsState(
        targetValue = (percent.coerceIn(0, 100)) / 100f,
        animationSpec = tween(350),
        label = "progress",
    )
    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(8.dp)
            .clip(RoundedCornerShape(100.dp))
            .background(c.accentTrack, RoundedCornerShape(100.dp)),
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth(animated)
                .height(8.dp)
                .clip(RoundedCornerShape(100.dp))
                .background(Brush.horizontalGradient(listOf(c.accent.copy(alpha = 0.7f), c.accent))),
        )
    }
}
