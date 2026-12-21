package com.aagstudios.symposium.ui.components

import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Chat
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.zIndex
import com.aagstudios.symposium.ui.theme.GlassElevation
import com.aagstudios.symposium.ui.theme.GlassMotion
import com.aagstudios.symposium.ui.theme.GlassRadii
import com.aagstudios.symposium.ui.theme.SymposiumTheme
import com.aagstudios.symposium.ui.theme.Type
import kotlin.math.abs

data class BottomBarItem(val label: String, val icon: androidx.compose.ui.graphics.vector.ImageVector)

val DefaultBottomBarItems = listOf(
    BottomBarItem("Home", Icons.Rounded.Home),
    BottomBarItem("Playground", Icons.Rounded.AutoAwesome),
    BottomBarItem("Chat", Icons.Rounded.Chat),
    BottomBarItem("Profile", Icons.Rounded.Person),
)

@Composable
fun LiquidBottomBar(
    items: List<BottomBarItem> = DefaultBottomBarItems,
    selectedIndex: Int,
    onSelect: (Int) -> Unit,
    modifier: Modifier = Modifier,
) {
    val c = SymposiumTheme.colors
    val density = LocalDensity.current
    val shape = RoundedCornerShape(34.dp)

    // Track each item's x and width in the bar.
    val itemRoots = remember { mutableStateListOf<Pair<Float, Float>>() }
    var barRootX by remember { mutableStateOf(0f) }
    var ready by remember { mutableStateOf(false) }

    val targetX = (itemRoots.getOrNull(selectedIndex)?.first ?: 0f) - barRootX
    val targetW = itemRoots.getOrNull(selectedIndex)?.second ?: 0f
    val x by animateFloatAsState(targetX, spring(dampingRatio = 0.6f, stiffness = 420f), label = "bubbleX")
    val w by animateFloatAsState(targetW, spring(dampingRatio = 0.65f, stiffness = 380f), label = "bubbleW")
    val stretch = (abs(targetX - x) * 0.004f).coerceIn(0f, 0.22f)
    val squash = (stretch * 0.45f).coerceIn(0f, 0.12f)

    val highlightTransition = androidx.compose.animation.core.rememberInfiniteTransition(label = "bubbleHighlight")
    val highlightOffset by highlightTransition.animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = androidx.compose.animation.core.infiniteRepeatable(
            animation = androidx.compose.animation.core.tween(2600, easing = androidx.compose.animation.core.LinearEasing),
            repeatMode = androidx.compose.animation.core.RepeatMode.Reverse,
        ),
        label = "bubbleHighlightOffset",
    )

    Box(
        modifier = modifier
            .onGloballyPositioned { barRootX = it.localToRoot(androidx.compose.ui.geometry.Offset.Zero).x }
            .fillMaxWidth()
            .padding(horizontal = 14.dp, vertical = 16.dp)
            .navigationBarsPadding()
            .shadow(GlassElevation.raised, shape, ambientColor = c.shadow.copy(alpha = 0.2f), spotColor = c.shadow.copy(alpha = 0.3f))
            .clip(shape)
            .background(c.glassTint.copy(alpha = 0.35f), shape)
            .background(
                androidx.compose.ui.graphics.Brush.linearGradient(
                    listOf(c.glassHighlight.copy(alpha = 0.18f), Color.Transparent),
                ),
                shape,
            )
            .background(c.accentSoft.copy(alpha = 0.10f), shape),
    ) {
        GlassBackdropBlur(Modifier.matchParentSize().zIndex(-1f), blurRadius = 20.dp)
        // Liquid bubble indicator.
        if (ready && w > 0f) {
            Box(
                modifier = Modifier
                    .offset { IntOffset(x.toInt(), 0) }
                    .width(with(density) { w.toDp() })
                    .fillMaxHeight()
                    .padding(6.dp)
                    .graphicsLayer {
                        scaleX = 1f + stretch
                        scaleY = 1f - squash
                        transformOrigin = androidx.compose.ui.graphics.TransformOrigin.Center
                    }
                    .clip(CircleShape)
                    .background(c.accent, CircleShape)
                    .background(
                        androidx.compose.ui.graphics.Brush.radialGradient(
                            colors = listOf(c.glassHighlight.copy(alpha = 0.45f), Color.Transparent),
                            center = androidx.compose.ui.geometry.Offset(w * (0.2f + 0.6f * highlightOffset), w * 0.35f),
                            radius = w * 0.7f,
                        ),
                        CircleShape,
                    ),
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(
                            androidx.compose.ui.graphics.Brush.radialGradient(
                                colors = listOf(c.glassHighlight.copy(alpha = 0.25f), Color.Transparent),
                                center = androidx.compose.ui.geometry.Offset(w * (0.3f + 0.4f * highlightOffset), w * 0.25f),
                                radius = w * 0.45f,
                            ),
                        ),
                )
            }
        }

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(62.dp)
                .padding(horizontal = 6.dp, vertical = 6.dp),
            horizontalArrangement = Arrangement.SpaceEvenly,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            items.forEachIndexed { index, item ->
                val selected = index == selectedIndex
                val interaction = remember { MutableInteractionSource() }
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxHeight()
                        .onGloballyPositioned { coords ->
                            val pos = coords.localToRoot(androidx.compose.ui.geometry.Offset.Zero)
                            if (itemRoots.size <= index) {
                                while (itemRoots.size <= index) itemRoots.add(Pair(0f, 0f))
                            }
                            itemRoots[index] = Pair(pos.x, coords.size.width.toFloat())
                            ready = barRootX != 0f && itemRoots.size > selectedIndex
                        }
                        .clip(CircleShape)
                        .clickable(
                            interactionSource = interaction,
                            indication = androidx.compose.material3.ripple(color = if (selected) c.background.copy(alpha = 0.25f) else c.accent.copy(alpha = 0.18f)),
                            onClick = { onSelect(index) },
                        )
                        .padding(vertical = 4.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        val iconScale by androidx.compose.animation.core.animateFloatAsState(
                            targetValue = if (selected) 1.12f else 1f,
                            animationSpec = androidx.compose.animation.core.spring(dampingRatio = 0.5f, stiffness = 500f),
                            label = "iconBounce",
                        )
                        Icon(
                            imageVector = item.icon,
                            contentDescription = item.label,
                            tint = if (selected) c.background else c.mutedText,
                            modifier = Modifier.size(22.dp).graphicsLayer { scaleX = iconScale; scaleY = iconScale },
                        )
                        Text(
                            item.label,
                            style = Type.small.copy(fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Normal),
                            color = if (selected) c.background else c.mutedText,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                }
            }
        }
    }
}
