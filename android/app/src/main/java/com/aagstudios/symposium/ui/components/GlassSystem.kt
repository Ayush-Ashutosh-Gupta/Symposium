package com.aagstudios.symposium.ui.components

import android.os.Build

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.wrapContentHeight
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.relocation.BringIntoViewRequester
import androidx.compose.foundation.relocation.bringIntoViewRequester
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.material3.ripple
import androidx.compose.runtime.Composable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.zIndex
import androidx.compose.ui.draw.blur
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.RenderEffect
import androidx.compose.ui.graphics.TileMode
import androidx.compose.ui.graphics.layer.GraphicsLayer
import androidx.compose.ui.graphics.layer.drawLayer
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.aagstudios.symposium.ui.theme.GlassElevation
import com.aagstudios.symposium.ui.theme.GlassMotion
import com.aagstudios.symposium.ui.theme.GlassRadii
import com.aagstudios.symposium.ui.theme.GlassSizes
import com.aagstudios.symposium.ui.theme.SymposiumTheme
import com.aagstudios.symposium.ui.theme.Type
import kotlinx.coroutines.delay
import kotlin.math.min

enum class GlassButtonVariant { PRIMARY, SECONDARY, GHOST }

/**
 * Shared glass surface treatment from the website: translucent theme tint,
 * a diagonal light wash, a vertical highlight that fades by 58%, a lit rim
 * and a soft outer shadow.
 */
@Composable
private fun Modifier.glassSurface(
    shape: RoundedCornerShape,
    strong: Boolean,
    quiet: Boolean,
    elevated: Boolean,
    borderColor: Color? = null,
): Modifier {
    val c = SymposiumTheme.colors
    val top = when {
        strong -> c.glassHighlight.copy(alpha = min(1f, c.glassHighlight.alpha + 0.10f))
        quiet -> c.glassHighlight.copy(alpha = c.glassHighlight.alpha * 0.72f)
        else -> c.glassHighlight
    }
    val wash = c.text.copy(alpha = if (strong) 0.08f else if (quiet) 0.05f else 0.06f)
    val tint = when {
        strong -> c.glassTint.copy(alpha = 0.18f)
        quiet -> c.glassTint.copy(alpha = 0.12f)
        else -> c.glassTint.copy(alpha = 0.16f)
    }
    val edge = borderColor ?: when {
        strong -> c.borderStrong.copy(alpha = min(1f, c.borderStrong.alpha + 0.08f))
        quiet -> c.border.copy(alpha = c.border.alpha * 0.82f)
        else -> c.border
    }
    val elevation = when {
        !elevated -> 0.dp
        strong -> GlassElevation.raised
        else -> GlassElevation.card
    }
    // Thick rim: bright top-left edge, dark bottom-right edge.
    val rimBrush = Brush.linearGradient(
        colors = listOf(
            c.glassHighlight.copy(alpha = min(1f, c.glassHighlight.alpha + 0.22f)),
            c.glassHighlight.copy(alpha = c.glassHighlight.alpha * 0.35f),
            c.shadow.copy(alpha = 0.28f),
        ),
        start = Offset(0f, 0f),
        end = Offset(1000f, 1000f),
    )
    var base = this
    if (elevation > 0.dp) {
        base = base.shadow(
            elevation = elevation,
            shape = shape,
            clip = false,
            ambientColor = c.shadow.copy(alpha = 0.16f),
            spotColor = c.shadow.copy(alpha = 0.26f),
        )
    }
    return base
        .clip(shape)
        .background(tint, shape)
        .background(Brush.linearGradient(listOf(wash, Color.Transparent)), shape)
        .background(
            Brush.radialGradient(
                colors = listOf(c.accentSoft.copy(alpha = 0.08f), Color.Transparent),
                center = Offset(0f, 0f),
                radius = 520f,
            ),
            shape,
        )
        .background(
            Brush.verticalGradient(0f to top.copy(alpha = top.alpha * 0.45f), 0.32f to Color.Transparent, 1f to Color.Transparent),
            shape,
        )
        .background(
            Brush.verticalGradient(0.72f to Color.Transparent, 1f to c.shadow.copy(alpha = 0.18f)),
            shape,
        )
        .border(if (strong) 1.5.dp else 1.2.dp, rimBrush, shape)
}

@Composable
fun GlassCard(
    modifier: Modifier = Modifier,
    shape: RoundedCornerShape = GlassRadii.card,
    strong: Boolean = false,
    quiet: Boolean = false,
    contentPadding: PaddingValues = PaddingValues(24.dp),
    elevated: Boolean = true,
    edgeLine: Boolean = true,
    highlighted: Boolean = false,
    borderColor: Color? = null,
    shimmer: Boolean = false,
    onClick: (() -> Unit)? = null,
    enabled: Boolean = true,
    content: @Composable ColumnScope.() -> Unit,
) {
    val c = SymposiumTheme.colors
    val interaction = remember { MutableInteractionSource() }
    val pressed by interaction.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (pressed && onClick != null && enabled) 0.97f else 1f,
        animationSpec = spring(dampingRatio = 0.6f, stiffness = 500f),
        label = "cardPress",
    )
    val surface = Modifier
        .scale(scale)
        .glassSurface(
            shape = shape,
            strong = strong,
            quiet = quiet,
            elevated = elevated,
            borderColor = when {
                borderColor != null -> borderColor
                highlighted -> c.accent.copy(alpha = 0.55f)
                else -> null
            },
        )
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
    Box(modifier = modifier.height(IntrinsicSize.Min).then(surface).then(clickableModifier)) {
        Column(modifier = Modifier.padding(contentPadding), content = content)
        GlassBackdropBlur(Modifier.matchParentSize().zIndex(-1f), blurRadius = 28.dp)
        Box(
            modifier = Modifier
                .matchParentSize()
                .zIndex(-1f)
                .background(c.glassTint.copy(alpha = 0.16f), shape),
        )
        if (highlighted) {
            Box(
                modifier = Modifier
                    .matchParentSize()
                    .zIndex(-1f)
                    .background(c.accentSoft, shape),
            )
        }
        Box(
            modifier = Modifier
                .matchParentSize()
                .zIndex(-1f)
                .background(
                    Brush.verticalGradient(
                        0f to Color.White.copy(alpha = 0.12f),
                        0.18f to Color.Transparent,
                    ),
                    shape,
                ),
        )
        if (edgeLine && !quiet) {
            Box(
                modifier = Modifier
                    .align(Alignment.TopCenter)
                    .fillMaxWidth(0.72f)
                    .height(1.dp)
                    .background(
                        Brush.horizontalGradient(
                            listOf(
                                Color.Transparent,
                                c.glassHighlight.copy(alpha = min(1f, c.glassHighlight.alpha + 0.18f)),
                                Color.Transparent,
                            ),
                        ),
                    ),
            )
        }
        if (shimmer) {
            GlassShimmerOverlay(shape = shape, modifier = Modifier.matchParentSize())
        }
    }
}

@Composable
private fun GlassShimmerOverlay(shape: RoundedCornerShape, modifier: Modifier = Modifier) {
    val progress = remember { Animatable(0f) }
    val c = SymposiumTheme.colors
    LaunchedEffect(Unit) {
        kotlinx.coroutines.delay(GlassMotion.fastMillis.toLong())
        progress.animateTo(1f, animationSpec = tween(900, easing = GlassMotion.EaseOut))
    }
    if (progress.value < 1f) {
        Canvas(modifier = modifier) {
            val x = size.width * (progress.value * 1.6f - 0.3f)
            drawRect(
                brush = Brush.linearGradient(
                    colors = listOf(Color.Transparent, c.glassHighlight.copy(alpha = 0.10f), Color.Transparent),
                    start = Offset(x, 0f),
                    end = Offset(x + size.width * 0.3f, size.height),
                ),
            )
        }
    }
}

@Composable
fun GlassButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    variant: GlassButtonVariant = GlassButtonVariant.PRIMARY,
    enabled: Boolean = true,
    loading: Boolean = false,
    icon: ImageVector? = null,
    tint: Color? = null,
    compact: Boolean = false,
) {
    val c = SymposiumTheme.colors
    val interaction = remember { MutableInteractionSource() }
    val pressed by interaction.collectIsPressedAsState()
    val interactive = enabled && !loading
    val scale by animateFloatAsState(
        targetValue = if (pressed && interactive) 0.97f else 1f,
        animationSpec = spring(dampingRatio = 0.6f, stiffness = 500f),
        label = "buttonPress",
    )
    // Loading keeps the active look, so the spinner stays readable on the button.
    val active = enabled || loading
    val fg = when (variant) {
        GlassButtonVariant.PRIMARY -> if (active) c.background else c.mutedText
        GlassButtonVariant.SECONDARY -> if (active) c.text else c.mutedText.copy(alpha = 0.5f)
        GlassButtonVariant.GHOST -> (tint ?: c.text).let { if (active) it else it.copy(alpha = 0.42f) }
    }
    val shape = GlassRadii.control
    val minHeight = when {
        compact -> GlassSizes.buttonCompact
        variant == GlassButtonVariant.GHOST -> 46.dp
        else -> GlassSizes.button
    }
    val background = when (variant) {
        GlassButtonVariant.PRIMARY -> {
            if (active) {
                Modifier
                    .shadow(GlassElevation.raised, shape, ambientColor = c.accent.copy(alpha = 0.28f), spotColor = c.accent.copy(alpha = 0.42f))
                    .clip(shape)
                    .background(
                        Brush.verticalGradient(listOf(lerp(c.accent, c.text, 0.08f), c.accent)),
                        shape,
                    )
                    .border(1.2.dp, Brush.linearGradient(listOf(c.glassHighlight.copy(alpha = 0.7f), c.glassHighlight.copy(alpha = 0.2f))), shape)
            } else {
                Modifier.clip(shape).background(c.accentTrack, shape).border(1.dp, c.border, shape)
            }
        }
        GlassButtonVariant.SECONDARY -> Modifier.glassSurface(
            shape = shape,
            strong = true,
            quiet = false,
            elevated = true,
        )
        GlassButtonVariant.GHOST -> Modifier
            .clip(shape)
            .background(
                if (pressed && interactive) c.glassHighlight.copy(alpha = 0.55f) else Color.Transparent,
                shape,
            )
            .border(
                1.dp,
                if (enabled) c.border.copy(alpha = 0.7f) else c.border.copy(alpha = 0.3f),
                shape,
            )
    }
    val rippleColor = when (variant) {
        GlassButtonVariant.PRIMARY -> c.background.copy(alpha = 0.22f)
        else -> c.accent.copy(alpha = 0.16f)
    }
    Box(
        modifier = modifier
            .scale(scale)
            .heightIn(min = minHeight)
            .then(background),
        contentAlignment = Alignment.Center,
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clickable(
                    interactionSource = interaction,
                    indication = ripple(color = rippleColor),
                    enabled = interactive,
                    role = Role.Button,
                    onClick = onClick,
                )
                .padding(horizontal = if (compact) 16.dp else 20.dp, vertical = 11.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.Center,
        ) {
            if (loading) {
                LoadingIndicator(color = fg, size = 17.dp)
                Spacer(Modifier.width(10.dp))
            } else if (icon != null) {
                Icon(icon, contentDescription = null, tint = fg, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(8.dp))
            }
            Text(text, style = Type.button, color = fg, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
        GlassBackdropBlur(Modifier.matchParentSize().zIndex(-1f), blurRadius = 18.dp)
        if (variant == GlassButtonVariant.PRIMARY && active) {
            Box(
                modifier = Modifier
                    .matchParentSize()
                    .zIndex(-1f)
                    .background(c.accentSoft, shape),
            )
        }
        Box(
            modifier = Modifier
                .matchParentSize()
                .zIndex(-1f)
                .background(c.glassTint.copy(alpha = 0.12f), shape),
        )
    }
}

@Composable
fun GlassIconButton(
    icon: ImageVector,
    contentDescription: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    size: Dp = GlassSizes.iconButton,
    tint: Color? = null,
    enabled: Boolean = true,
) {
    val c = SymposiumTheme.colors
    val interaction = remember { MutableInteractionSource() }
    val pressed by interaction.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (pressed && enabled) 0.92f else 1f,
        animationSpec = tween(GlassMotion.pressMillis),
        label = "iconPress",
    )
    Box(
        modifier = modifier
            .scale(scale)
            .size(size)
            .glassSurface(
                shape = CircleShape,
                strong = false,
                quiet = true,
                elevated = false,
            )
            .clickable(
                interactionSource = interaction,
                indication = ripple(color = c.accent.copy(alpha = 0.16f), bounded = true),
                enabled = enabled,
                role = Role.Button,
                onClick = onClick,
            ),
        contentAlignment = Alignment.Center,
    ) {
        Icon(
            icon,
            contentDescription = contentDescription,
            tint = (tint ?: c.text).let { if (enabled) it else it.copy(alpha = 0.4f) },
            modifier = Modifier.size(size * 0.44f),
        )
        GlassBackdropBlur(Modifier.matchParentSize().zIndex(-1f), blurRadius = 12.dp)
        Box(Modifier.matchParentSize().zIndex(-1f).background(c.glassTint.copy(alpha = 0.10f), CircleShape))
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
    trailingIcon: ImageVector? = null,
    trailingContentDescription: String? = null,
    onTrailingClick: (() -> Unit)? = null,
    maxLines: Int = if (singleLine) 1 else Int.MAX_VALUE,
) {
    val c = SymposiumTheme.colors
    val interaction = remember { MutableInteractionSource() }
    val focused by interaction.collectIsFocusedAsState()
    val bringIntoView = remember { BringIntoViewRequester() }
    val trailingAction = onTrailingClick
    val trailingGlyph = trailingIcon
    val hasTrailing = trailingGlyph != null && trailingAction != null
    val tightVertical = hasTrailing && singleLine
    // Wait for the IME resize before scrolling the focused field into view.
    LaunchedEffect(focused) {
        if (focused) {
            delay(120)
            bringIntoView.bringIntoView()
        }
    }
    val shape = GlassRadii.field
    val borderColor by androidx.compose.animation.animateColorAsState(
        targetValue = when {
            error != null -> c.error.copy(alpha = 0.8f)
            focused -> c.accent.copy(alpha = 0.8f)
            else -> c.border
        },
        animationSpec = tween(GlassMotion.fastMillis),
        label = "fieldBorder",
    )
    Column(modifier = modifier.fillMaxWidth()) {
        if (label.isNotBlank()) {
            Text(label, style = Type.label, color = if (focused) c.accent else c.mutedText)
            Spacer(Modifier.height(6.dp))
        }
        BasicTextField(
            value = value,
            onValueChange = onValueChange,
            enabled = enabled,
            singleLine = singleLine,
            maxLines = maxLines,
            interactionSource = interaction,
            textStyle = Type.body.copy(color = if (enabled) c.text else c.mutedText.copy(alpha = 0.75f)),
            cursorBrush = SolidColor(c.accent),
            visualTransformation = visualTransformation,
            keyboardOptions = keyboardOptions,
            keyboardActions = keyboardActions,
            modifier = Modifier.fillMaxWidth().bringIntoViewRequester(bringIntoView),
            decorationBox = { inner ->
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = minHeight)
                        .glassSurface(
                            shape = shape,
                            strong = focused,
                            quiet = !focused,
                            elevated = false,
                            borderColor = borderColor,
                        )
                        .border(1.dp, borderColor, shape)
                        .padding(
                            start = 14.dp,
                            end = if (hasTrailing) 6.dp else 14.dp,
                            top = if (tightVertical) 5.dp else 12.dp,
                            bottom = if (tightVertical) 5.dp else 12.dp,
                        ),
                    verticalAlignment = if (singleLine) Alignment.CenterVertically else Alignment.Top,
                ) {
                    GlassBackdropBlur(Modifier.fillMaxSize(), blurRadius = 14.dp)
                    Box(Modifier.fillMaxSize().background(c.glassTint.copy(alpha = 0.12f), shape))
                    if (leadingIcon != null) {
                        Icon(leadingIcon, contentDescription = null, tint = c.mutedText, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(10.dp))
                    }
                    Box(modifier = Modifier.weight(1f)) {
                        inner()
                        if (value.isEmpty() && placeholder.isNotEmpty()) {
                            Text(
                                placeholder,
                                style = Type.body.copy(fontSize = 14.sp),
                                color = c.mutedText,
                                maxLines = if (singleLine) 1 else maxLines,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                    }
                    if (trailingGlyph != null && trailingAction != null) {
                        Spacer(Modifier.width(4.dp))
                        val trailingInteraction = remember { MutableInteractionSource() }
                        Box(
                            modifier = Modifier
                                .size(40.dp)
                                .clip(CircleShape)
                                .clickable(
                                    interactionSource = trailingInteraction,
                                    indication = ripple(color = c.accent.copy(alpha = 0.14f), bounded = true),
                                    enabled = enabled,
                                    role = Role.Button,
                                    onClick = trailingAction,
                                ),
                            contentAlignment = Alignment.Center,
                        ) {
                            Icon(
                                trailingGlyph,
                                contentDescription = trailingContentDescription,
                                tint = if (enabled) c.mutedText else c.mutedText.copy(alpha = 0.4f),
                                modifier = Modifier.size(19.dp),
                            )
                        }
                    }
                }
            },
        )
        if (error != null) {
            Spacer(Modifier.height(5.dp))
            Text(error, style = Type.small, color = c.errorText)
        } else if (helper != null) {
            Spacer(Modifier.height(5.dp))
            Text(helper, style = Type.small, color = c.mutedText)
        }
    }
}

/** Small fade-and-rise entrance used on welcome and setup screens. */
@Composable
fun GlassReveal(
    modifier: Modifier = Modifier,
    delayMillis: Int = 0,
    offsetDp: Dp = 16.dp,
    content: @Composable () -> Unit,
) {
    val context = androidx.compose.ui.platform.LocalContext.current
    val reduceMotion = LocalReduceMotion.current ||
        android.provider.Settings.Global.getFloat(context.contentResolver, android.provider.Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f
    var shown by remember { mutableStateOf(reduceMotion) }
    LaunchedEffect(Unit) { if (!reduceMotion) shown = true }
    val alpha by animateFloatAsState(
        targetValue = if (shown) 1f else 0f,
        animationSpec = tween(GlassMotion.slowMillis, delayMillis, easing = GlassMotion.EaseOut),
        label = "revealAlpha",
    )
    val offset by animateDpAsState(
        targetValue = if (shown) 0.dp else offsetDp,
        animationSpec = tween(GlassMotion.slowMillis + 40, delayMillis, easing = GlassMotion.EaseOut),
        label = "revealOffset",
    )
    Box(
        modifier = modifier.graphicsLayer {
            this.alpha = alpha
            translationY = offset.toPx()
        },
    ) {
        content()
    }
}

@Composable
fun GlassChip(
    text: String,
    modifier: Modifier = Modifier,
    selected: Boolean = false,
    onClick: (() -> Unit)? = null,
    icon: ImageVector? = null,
    iconAtEnd: Boolean = false,
    tint: Color? = null,
    enabled: Boolean = true,
    minHeight: Dp = 36.dp,
) {
    val c = SymposiumTheme.colors
    val interaction = remember { MutableInteractionSource() }
    val pressed by interaction.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (pressed && onClick != null && enabled) 0.96f else 1f,
        animationSpec = tween(GlassMotion.pressMillis),
        label = "chipPress",
    )
    val shape = GlassRadii.pill
    val fg = when {
        !enabled -> c.mutedText.copy(alpha = 0.45f)
        selected -> c.background
        else -> tint ?: c.mutedText
    }
    val surface = if (selected) {
        Modifier.clip(shape).background(c.accent, shape).border(1.dp, c.accent, shape)
    } else {
        Modifier.glassSurface(shape = shape, strong = false, quiet = true, elevated = false)
    }
    val clickableModifier = if (onClick != null) {
        Modifier.clickable(
            interactionSource = interaction,
            indication = ripple(color = if (selected) c.background.copy(alpha = 0.2f) else c.accent.copy(alpha = 0.16f)),
            enabled = enabled,
            role = Role.Button,
            onClick = onClick,
        )
    } else {
        Modifier
    }
    Row(
        modifier = modifier
            .scale(scale)
            .heightIn(min = minHeight)
            .then(surface)
            .then(clickableModifier)
            .padding(horizontal = 13.dp, vertical = 7.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.Center,
    ) {
        if (!selected) {
            GlassBackdropBlur(Modifier.fillMaxSize(), blurRadius = 12.dp)
            Box(Modifier.fillMaxSize().background(c.glassTint.copy(alpha = 0.10f), shape))
        }
        if (icon != null && !iconAtEnd) {
            Icon(icon, contentDescription = null, tint = fg, modifier = Modifier.size(14.dp))
            Spacer(Modifier.width(6.dp))
        }
        Text(
            text,
            style = Type.small.copy(fontWeight = androidx.compose.ui.text.font.FontWeight.Medium),
            color = fg,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
        if (icon != null && iconAtEnd) {
            Spacer(Modifier.width(6.dp))
            Icon(icon, contentDescription = null, tint = fg, modifier = Modifier.size(14.dp))
        }
    }
}

@Composable
fun GlassPill(
    text: String,
    modifier: Modifier = Modifier,
    color: Color? = null,
    filled: Boolean = false,
) {
    val c = SymposiumTheme.colors
    val fg = color ?: c.mutedText
    val shape = GlassRadii.pill
    Box(
        modifier = modifier
            .clip(shape)
            .background(if (filled) fg.copy(alpha = 0.15f) else Color.Transparent, shape)
            .border(1.dp, if (filled) fg.copy(alpha = 0.34f) else c.border, shape)
            .padding(horizontal = 10.dp, vertical = 5.dp),
    ) {
        Text(text, style = Type.small, color = fg, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}

@Composable
fun GlassSectionHeader(
    eyebrow: String? = null,
    title: String? = null,
    subtitle: String? = null,
    modifier: Modifier = Modifier,
    trailing: @Composable RowScope.() -> Unit = {},
) {
    val c = SymposiumTheme.colors
    Row(modifier = modifier.fillMaxWidth(), verticalAlignment = Alignment.Top) {
        Column(modifier = Modifier.weight(1f)) {
            if (!eyebrow.isNullOrBlank()) {
                Text(eyebrow, style = Type.label, color = c.accent)
            }
            if (!title.isNullOrBlank()) {
                if (!eyebrow.isNullOrBlank()) Spacer(Modifier.height(5.dp))
                Text(title, style = Type.title, color = c.text, maxLines = 3, overflow = TextOverflow.Ellipsis)
            }
            if (!subtitle.isNullOrBlank()) {
                if (!title.isNullOrBlank() || !eyebrow.isNullOrBlank()) Spacer(Modifier.height(4.dp))
                Text(subtitle, style = Type.small, color = c.mutedText)
            }
        }
        Row(verticalAlignment = Alignment.CenterVertically, content = trailing)
    }
}

@Composable
fun GlassTopBar(
    title: String,
    modifier: Modifier = Modifier,
    subtitle: String? = null,
    eyebrow: String? = null,
    onBack: (() -> Unit)? = null,
    trailing: @Composable RowScope.() -> Unit = {},
) {
    val c = SymposiumTheme.colors
    GlassCard(
        modifier = modifier.fillMaxWidth(),
        shape = GlassRadii.smallCard,
        strong = true,
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 10.dp),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            if (onBack != null) {
                GlassIconButton(
                    icon = Icons.Rounded.ArrowBack,
                    contentDescription = "Back",
                    onClick = onBack,
                    size = GlassSizes.topBarButton,
                )
                Spacer(Modifier.width(10.dp))
            }
            Column(modifier = Modifier.weight(1f)) {
                if (!eyebrow.isNullOrBlank()) {
                    Text(eyebrow, style = Type.label, color = c.accent, maxLines = 1)
                    Spacer(Modifier.height(2.dp))
                }
                Text(title, style = Type.title, color = c.text, maxLines = 2, overflow = TextOverflow.Ellipsis)
                if (!subtitle.isNullOrBlank()) {
                    Spacer(Modifier.height(1.dp))
                    Text(subtitle, style = Type.small, color = c.mutedText, maxLines = 2, overflow = TextOverflow.Ellipsis)
                }
            }
            Row(verticalAlignment = Alignment.CenterVertically, content = trailing)
        }
    }
}

@Composable
fun GlassTabBar(
    items: List<String>,
    selectedIndex: Int,
    onSelect: (Int) -> Unit,
    modifier: Modifier = Modifier,
) {
    val c = SymposiumTheme.colors
    val shape = GlassRadii.pill
    Row(
        modifier = modifier
            .glassSurface(shape = shape, strong = false, quiet = true, elevated = false)
            .padding(4.dp)
            .horizontalScroll(rememberScrollState()),
        horizontalArrangement = Arrangement.spacedBy(4.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        items.forEachIndexed { index, label ->
            val selected = index == selectedIndex
            val interaction = remember { MutableInteractionSource() }
            val pressed by interaction.collectIsPressedAsState()
            val scale by animateFloatAsState(
                targetValue = if (pressed) 0.96f else if (selected) 1.06f else 1f,
                animationSpec = spring(dampingRatio = 0.55f, stiffness = 520f),
                label = "tabPress",
            )
            val background by androidx.compose.animation.animateColorAsState(
                targetValue = if (selected) c.accent else Color.Transparent,
                animationSpec = tween(GlassMotion.mediumMillis),
                label = "tabBackground",
            )
            val foreground by androidx.compose.animation.animateColorAsState(
                targetValue = if (selected) c.background else c.mutedText,
                animationSpec = tween(GlassMotion.mediumMillis),
                label = "tabForeground",
            )
            Box(
                modifier = Modifier
                    .scale(scale)
                    .then(
                        if (selected) Modifier.shadow(
                            elevation = GlassElevation.card,
                            shape = shape,
                            ambientColor = c.accent.copy(alpha = 0.22f),
                            spotColor = c.accent.copy(alpha = 0.32f),
                        ) else Modifier,
                    )
                    .heightIn(min = 40.dp)
                    .clip(shape)
                    .background(background, shape)
                    .clickable(
                        interactionSource = interaction,
                        indication = ripple(color = if (selected) c.background.copy(alpha = 0.2f) else c.accent.copy(alpha = 0.14f)),
                        role = Role.Button,
                        onClick = { onSelect(index) },
                    )
                    .padding(horizontal = 15.dp, vertical = 8.dp),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    label,
                    style = Type.small.copy(fontWeight = androidx.compose.ui.text.font.FontWeight.Medium),
                    color = foreground,
                    maxLines = 1,
                )
            }
        }
    }
}

@Composable
fun GlassDialog(
    onDismissRequest: () -> Unit,
    modifier: Modifier = Modifier,
    maxWidth: Dp = 460.dp,
    content: @Composable ColumnScope.() -> Unit,
) {
    BackHandler(onBack = onDismissRequest)
    val reduceMotion = LocalReduceMotion.current
    var shown by remember { mutableStateOf(reduceMotion) }
    LaunchedEffect(Unit) { if (!reduceMotion) shown = true }
    AnimatedVisibility(
        visible = shown,
        enter = fadeIn(tween(180)) + scaleIn(initialScale = 0.96f, animationSpec = tween(200, easing = GlassMotion.EaseOut)),
        exit = fadeOut(tween(120)),
    ) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(Color.Black.copy(alpha = 0.55f))
                .clickable(
                    interactionSource = remember { MutableInteractionSource() },
                    indication = null,
                    onClick = onDismissRequest,
                ),
            contentAlignment = Alignment.Center,
        ) {
            Box(
                modifier = Modifier
                    .padding(horizontal = 20.dp, vertical = 24.dp)
                    .widthIn(max = maxWidth)
                    .fillMaxWidth()
                    .clickable(
                        interactionSource = remember { MutableInteractionSource() },
                        indication = null,
                        onClick = {},
                    ),
            ) {
                GlassCard(
                    modifier = modifier.fillMaxWidth(),
                    shape = GlassRadii.card,
                    strong = true,
                    contentPadding = PaddingValues(20.dp),
                    elevated = true,
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(max = 640.dp)
                            .verticalScroll(rememberScrollState()),
                        content = content,
                    )
                }
            }
        }
    }
}

@Composable
fun GlassSnackbar(
    message: String?,
    modifier: Modifier = Modifier,
    isError: Boolean = false,
    onDismiss: (() -> Unit)? = null,
    autoDismissMillis: Long = 4500L,
) {
    val c = SymposiumTheme.colors
    val visible = !message.isNullOrBlank()
    var lastMessage by remember { mutableStateOf(message.orEmpty()) }
    LaunchedEffect(message) {
        if (!message.isNullOrBlank()) lastMessage = message
    }
    LaunchedEffect(message, visible) {
        if (visible && autoDismissMillis > 0 && onDismiss != null) {
            delay(autoDismissMillis)
            onDismiss()
        }
    }
    AnimatedVisibility(
        visible = visible,
        modifier = modifier,
        enter = fadeIn(tween(180)) + slideInVertically(tween(240, easing = GlassMotion.EaseOut)) { it / 2 },
        exit = fadeOut(tween(140)) + slideOutVertically(tween(160)) { it / 2 },
    ) {
        GlassCard(
            modifier = Modifier.fillMaxWidth(),
            shape = GlassRadii.smallCard,
            strong = true,
            contentPadding = PaddingValues(horizontal = 14.dp, vertical = 11.dp),
            elevated = true,
            borderColor = if (isError) c.error.copy(alpha = 0.55f) else null,
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
                Box(
                    modifier = Modifier
                        .size(7.dp)
                        .clip(CircleShape)
                        .background(if (isError) c.error else c.accent),
                )
                Spacer(Modifier.width(10.dp))
                Text(
                    lastMessage,
                    style = Type.small,
                    color = if (isError) c.errorText else c.text,
                    modifier = Modifier.weight(1f),
                )
                if (onDismiss != null) {
                    Spacer(Modifier.width(8.dp))
                    GlassIconButton(
                        icon = Icons.Rounded.Close,
                        contentDescription = "Dismiss",
                        onClick = onDismiss,
                        size = 34.dp,
                        tint = c.mutedText,
                    )
                }
            }
        }
    }
}

@Composable
private fun rememberSkeletonPulse(): Float {
    val transition = rememberInfiniteTransition(label = "skeleton")
    val pulse by transition.animateFloat(
        initialValue = 0.32f,
        targetValue = 0.78f,
        animationSpec = infiniteRepeatable(
            animation = tween(900, easing = GlassMotion.EaseOut),
            repeatMode = RepeatMode.Reverse,
        ),
        label = "skeletonPulse",
    )
    return pulse
}

@Composable
private fun SkeletonBar(
    modifier: Modifier,
    shape: RoundedCornerShape,
    pulse: Float,
) {
    val c = SymposiumTheme.colors
    Box(
        modifier = modifier
            .clip(shape)
            .background(c.surfaceRaised.copy(alpha = 0.55f), shape)
            .background(c.mutedText.copy(alpha = pulse * 0.20f), shape),
    )
}

@Composable
fun GlassSkeleton(
    modifier: Modifier = Modifier,
    shape: RoundedCornerShape = GlassRadii.smallCard,
) {
    SkeletonBar(modifier = modifier, shape = shape, pulse = rememberSkeletonPulse())
}

@Composable
fun GlassSkeletonLine(
    modifier: Modifier = Modifier,
    height: Dp = 12.dp,
) {
    GlassSkeleton(modifier = modifier.height(height), shape = GlassRadii.pill)
}

@Composable
fun GlassSkeletonCard(
    modifier: Modifier = Modifier,
    lines: Int = 3,
) {
    val pulse = rememberSkeletonPulse()
    GlassCard(
        modifier = modifier,
        strong = false,
        quiet = true,
        contentPadding = PaddingValues(18.dp),
        elevated = false,
        edgeLine = false,
    ) {
        SkeletonBar(Modifier.fillMaxWidth(0.32f).height(10.dp), GlassRadii.pill, pulse)
        Spacer(Modifier.height(12.dp))
        SkeletonBar(Modifier.fillMaxWidth(0.72f).height(18.dp), GlassRadii.micro, pulse)
        repeat(lines.coerceAtLeast(1)) { index ->
            Spacer(Modifier.height(8.dp))
            val fraction = if (index == lines - 1) 0.56f else 1f
            SkeletonBar(Modifier.fillMaxWidth(fraction).height(12.dp), GlassRadii.pill, pulse)
        }
    }
}

@Composable
fun GlassProgressBar(
    percent: Int,
    modifier: Modifier = Modifier,
    height: Dp = 6.dp,
) {
    val c = SymposiumTheme.colors
    val animated by animateFloatAsState(
        targetValue = percent.coerceIn(0, 100) / 100f,
        animationSpec = tween(420, easing = GlassMotion.EaseOut),
        label = "progress",
    )
    val shape = RoundedCornerShape(100.dp)
    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(height)
            .clip(shape)
            .background(c.accentTrack, shape),
    ) {
        if (animated > 0.001f) {
            Box(
                modifier = Modifier
                    .fillMaxWidth(animated)
                    .fillMaxHeight()
                    .clip(shape)
                    .background(Brush.horizontalGradient(listOf(c.accent.copy(alpha = 0.65f), c.accent))),
            )
        }
    }
}

@Composable
fun GlassDivider(
    modifier: Modifier = Modifier,
    vertical: Boolean = false,
) {
    val c = SymposiumTheme.colors
    if (vertical) {
        Box(
            modifier = modifier
                .width(1.dp)
                .fillMaxHeight()
                .background(
                    Brush.verticalGradient(
                        listOf(Color.Transparent, c.border.copy(alpha = 0.45f), Color.Transparent),
                    ),
                ),
        )
    } else {
        Box(
            modifier = modifier
                .fillMaxWidth()
                .height(1.dp)
                .background(
                    Brush.horizontalGradient(
                        listOf(Color.Transparent, c.border.copy(alpha = 0.45f), Color.Transparent),
                    ),
                ),
        )
    }
}

@Composable
fun GlassEmptyState(
    title: String,
    body: String,
    modifier: Modifier = Modifier,
    icon: ImageVector? = null,
    actionLabel: String? = null,
    onAction: (() -> Unit)? = null,
    actionVariant: GlassButtonVariant = GlassButtonVariant.SECONDARY,
) {
    val c = SymposiumTheme.colors
    Column(
        modifier = modifier
            .fillMaxWidth()
            .padding(vertical = 16.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        if (icon != null) {
            Box(
                modifier = Modifier
                    .size(48.dp)
                    .clip(CircleShape)
                    .background(c.accentSoft, CircleShape)
                    .border(1.dp, c.borderStrong, CircleShape),
                contentAlignment = Alignment.Center,
            ) {
                Icon(icon, contentDescription = null, tint = c.accent, modifier = Modifier.size(22.dp))
            }
            Spacer(Modifier.height(12.dp))
        }
        Text(title, style = Type.title, color = c.text, textAlign = TextAlign.Center)
        Spacer(Modifier.height(6.dp))
        Text(
            body,
            style = Type.small,
            color = c.mutedText,
            textAlign = TextAlign.Center,
            modifier = Modifier.widthIn(max = 420.dp),
        )
        if (actionLabel != null && onAction != null) {
            Spacer(Modifier.height(14.dp))
            GlassButton(
                text = actionLabel,
                onClick = onAction,
                variant = actionVariant,
                compact = true,
            )
        }
    }
}

@Composable
fun GlassMessageBanner(
    message: String?,
    modifier: Modifier = Modifier,
    isError: Boolean = true,
    onRetry: (() -> Unit)? = null,
    retryLabel: String = "Try again",
) {
    AnimatedVisibility(visible = !message.isNullOrBlank(), modifier = modifier) {
        val c = SymposiumTheme.colors
        val tint = if (isError) c.error else c.accent
        GlassCard(
            modifier = Modifier.fillMaxWidth(),
            shape = GlassRadii.smallCard,
            strong = false,
            quiet = true,
            contentPadding = PaddingValues(horizontal = 14.dp, vertical = 11.dp),
            elevated = false,
            edgeLine = false,
            borderColor = if (isError) c.error.copy(alpha = 0.45f) else c.border,
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
                Box(
                    modifier = Modifier
                        .size(6.dp)
                        .clip(CircleShape)
                        .background(tint),
                )
                Spacer(Modifier.width(10.dp))
                Text(
                    text = message.orEmpty(),
                    style = Type.small,
                    color = if (isError) c.errorText else c.text,
                    modifier = Modifier.weight(1f),
                )
                if (onRetry != null) {
                    Spacer(Modifier.width(8.dp))
                    Text(
                        text = retryLabel,
                        style = Type.small.copy(fontWeight = androidx.compose.ui.text.font.FontWeight.Medium),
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
internal fun LoadingIndicator(color: Color, size: Dp) {
    val transition = rememberInfiniteTransition(label = "loading")
    val alpha by transition.animateFloat(
        initialValue = 0.35f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(650, easing = GlassMotion.EaseOut),
            repeatMode = RepeatMode.Reverse,
        ),
        label = "loadingAlpha",
    )
    Box(
        modifier = Modifier
            .size(size)
            .clip(CircleShape)
            .border(2.dp, color.copy(alpha = alpha), CircleShape),
    )
}

val LocalBackdropLayer = staticCompositionLocalOf<GraphicsLayer?> { null }
val LocalReduceMotion = staticCompositionLocalOf { false }
val LocalBackdropSize = staticCompositionLocalOf { IntSize.Zero }

@Composable
fun GlassBackdropBlur(
    modifier: Modifier = Modifier,
    blurRadius: Dp = 16.dp,
) {
    val backdropLayer = LocalBackdropLayer.current
    val backdropSize = LocalBackdropSize.current
    var position by remember { mutableStateOf(androidx.compose.ui.geometry.Offset.Zero) }
    if (backdropLayer != null) {
        Canvas(
            modifier = modifier
                .onGloballyPositioned { position = it.localToRoot(androidx.compose.ui.geometry.Offset.Zero) }
                .then(if (Build.VERSION.SDK_INT >= 31) Modifier.blur(blurRadius) else Modifier),
        ) {
            if (position != androidx.compose.ui.geometry.Offset.Zero && backdropSize != IntSize.Zero) {
                val canvas = drawContext.canvas
                canvas.save()
                canvas.translate(-position.x, -position.y)
                drawLayer(backdropLayer)
                canvas.restore()
            }
        }
    }
}

@Composable
fun StaggeredReveal(
    index: Int = 0,
    baseDelayMillis: Int = 0,
    stepMillis: Int = 40,
    content: @Composable () -> Unit,
) {
    val context = androidx.compose.ui.platform.LocalContext.current
    val reduceMotion = LocalReduceMotion.current || remember(context) {
        android.provider.Settings.Global.getFloat(context.contentResolver, android.provider.Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f
    }
    var shown by remember { mutableStateOf(reduceMotion) }
    LaunchedEffect(Unit) {
        if (!reduceMotion) {
            kotlinx.coroutines.delay((baseDelayMillis + index * stepMillis).toLong())
            shown = true
        }
    }
    val animatedAlpha by animateFloatAsState(
        targetValue = if (shown) 1f else 0f,
        animationSpec = tween(GlassMotion.slowMillis, easing = GlassMotion.EaseOut),
        label = "staggerAlpha",
    )
    val animatedOffset by animateDpAsState(
        targetValue = if (shown) 0.dp else 24.dp,
        animationSpec = spring(dampingRatio = 0.7f, stiffness = 320f),
        label = "staggerOffset",
    )
    val alpha = if (reduceMotion) 1f else animatedAlpha
    val offsetY = if (reduceMotion) 0.dp else animatedOffset
    Box(modifier = Modifier.graphicsLayer { this.alpha = alpha; translationY = offsetY.toPx() }) {
        content()
    }
}
