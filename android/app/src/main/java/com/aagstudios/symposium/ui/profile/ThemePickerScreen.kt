package com.aagstudios.symposium.ui.profile

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.grid.rememberLazyGridState
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.Palette
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.material3.ripple
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.aagstudios.symposium.ui.RootScreen
import com.aagstudios.symposium.ui.SymposiumRootViewModel
import com.aagstudios.symposium.ui.collectAsStateSafe
import com.aagstudios.symposium.ui.components.GlassCard
import com.aagstudios.symposium.ui.components.GlassIconButton
import com.aagstudios.symposium.ui.components.GlassSectionHeader
import com.aagstudios.symposium.ui.components.rememberPageMetrics
import com.aagstudios.symposium.ui.theme.GlassRadii
import com.aagstudios.symposium.ui.theme.Oklch
import com.aagstudios.symposium.ui.theme.SymposiumTheme
import com.aagstudios.symposium.ui.theme.ThemePresets
import com.aagstudios.symposium.ui.theme.Type

@Composable
fun ThemePickerScreen(vm: SymposiumRootViewModel) {
    val state by vm.state.collectAsStateSafe()
    val c = SymposiumTheme.colors
    val metrics = rememberPageMetrics()
    val currentId = state.themeId
    val gridState = rememberLazyGridState()
    val selectedIndex = ThemePresets.all.indexOfFirst { it.id == currentId }.coerceAtLeast(0)
    androidx.compose.runtime.LaunchedEffect(selectedIndex) {
        gridState.animateScrollToItem(selectedIndex)
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = metrics.padding, vertical = 14.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Column(modifier = Modifier.widthIn(max = if (metrics.wide) 840.dp else 720.dp).fillMaxWidth()) {
            GlassCard(
                modifier = Modifier.fillMaxWidth(),
                shape = GlassRadii.smallCard,
                strong = true,
                contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
            ) {
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text("Symposium", style = Type.title, color = c.text)
                    GlassIconButton(icon = Icons.Rounded.Palette, contentDescription = "Theme", onClick = { })
                    val topLabels = listOf("Home", "Workspace", "Playground", "Profile", "Settings", "Setup")
                    val topActions = listOf<() -> Unit>(
                        { vm.navigate(RootScreen.Auth) },
                        { vm.navigate(RootScreen.Workspace) },
                        { vm.navigate(RootScreen.Playground) },
                        { vm.navigate(RootScreen.Profile) },
                        { vm.navigate(RootScreen.Settings) },
                        { vm.navigate(RootScreen.Setup) },
                    )
                    topLabels.forEachIndexed { index, label ->
                        Box(
                            modifier = Modifier
                                .clip(GlassRadii.pill)
                                .background(c.glassTint.copy(alpha = 0.4f), GlassRadii.pill)
                                .border(1.dp, c.border, GlassRadii.pill)
                                .clickable { topActions[index]() }
                                .padding(horizontal = 8.dp, vertical = 4.dp),
                        ) {
                            Text(label, style = Type.small, color = c.text.copy(alpha = 0.78f))
                        }
                    }
                }
            }
            Spacer(Modifier.height(14.dp))

            GlassSectionHeader(eyebrow = "APPEARANCE", title = "Theme", subtitle = "Pick a look. It applies at once.")
            Spacer(Modifier.height(12.dp))

            LazyVerticalGrid(
                state = gridState,
                columns = GridCells.Fixed(2),
                verticalArrangement = Arrangement.spacedBy(10.dp),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
                modifier = Modifier.fillMaxWidth().weight(1f),
            ) {
                items(ThemePresets.all) { preset ->
                    val interaction = remember { MutableInteractionSource() }
                    val pressed by interaction.collectIsPressedAsState()
                    val scale by animateFloatAsState(if (pressed) 0.96f else 1f, animationSpec = spring(dampingRatio = 0.55f, stiffness = 520f), label = "tilePress")
                    val active = preset.id == currentId
                    val bg = Color(Oklch.toArgb(preset.tokens.background))
                    val surface = Color(Oklch.toArgb(preset.tokens.surface))
                    val border = Color(Oklch.toArgb(preset.tokens.border))
                    val text = Color(Oklch.toArgb(preset.tokens.text))
                    val muted = Color(Oklch.toArgb(preset.tokens.mutedText))
                    val accent = Color(Oklch.toArgb(preset.tokens.accent))
                    val accentSoft = Color(Oklch.toArgb(preset.tokens.accentSoft))
                    val borderStrong = Color(Oklch.toArgb(preset.tokens.borderStrong))
                    Box(
                        modifier = Modifier
                            .scale(scale)
                            .clip(GlassRadii.card)
                            .background(if (active) c.glassHighlight.copy(alpha = 0.3f) else c.glassTint.copy(alpha = 0.3f), GlassRadii.card)
                            .border(1.dp, if (active) c.borderStrong else c.border, GlassRadii.card)
                            .clickable(
                                interactionSource = interaction,
                                indication = ripple(color = c.accent.copy(alpha = 0.16f)),
                                onClick = {
                                    vm.setTheme(preset.id)
                                    vm.back()
                                },
                            )
                            .padding(10.dp),
                    ) {
                        Column {
                            // Swatch
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(72.dp)
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(bg)
                                    .border(1.dp, borderStrong, RoundedCornerShape(12.dp)),
                            ) {
                                Box(
                                    modifier = Modifier
                                        .align(Alignment.TopStart)
                                        .padding(start = 10.dp, top = 10.dp)
                                        .size(width = 60.dp, height = 24.dp)
                                        .clip(RoundedCornerShape(8.dp))
                                        .background(surface)
                                        .border(1.dp, border, RoundedCornerShape(8.dp)),
                                )
                                Box(
                                    modifier = Modifier
                                        .align(Alignment.TopStart)
                                        .padding(start = 14.dp, top = 14.dp)
                                        .size(6.dp)
                                        .clip(CircleShape)
                                        .background(text),
                                )
                                Box(
                                    modifier = Modifier
                                        .align(Alignment.TopStart)
                                        .padding(start = 24.dp, top = 16.dp)
                                        .size(width = 40.dp, height = 6.dp)
                                        .clip(RoundedCornerShape(100.dp))
                                        .background(muted),
                                )
                                Box(
                                    modifier = Modifier
                                        .align(Alignment.BottomStart)
                                        .padding(start = 10.dp, bottom = 10.dp)
                                        .size(8.dp)
                                        .clip(CircleShape)
                                        .background(accent),
                                )
                                Box(
                                    modifier = Modifier
                                        .align(Alignment.BottomStart)
                                        .padding(start = 22.dp, bottom = 11.dp)
                                        .size(width = 50.dp, height = 6.dp)
                                        .clip(RoundedCornerShape(100.dp))
                                        .background(borderStrong),
                                )
                                Box(
                                    modifier = Modifier
                                        .align(Alignment.BottomEnd)
                                        .padding(end = 10.dp, bottom = 10.dp)
                                        .size(10.dp)
                                        .clip(CircleShape)
                                        .background(accentSoft)
                                        .border(1.dp, accent, CircleShape),
                                )
                            }
                            Spacer(Modifier.height(8.dp))
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Text(preset.name, style = Type.bodyStrong, color = c.text)
                                if (active) {
                                    Box(
                                        modifier = Modifier
                                            .size(20.dp)
                                            .clip(CircleShape)
                                            .background(c.accent),
                                        contentAlignment = Alignment.Center,
                                    ) {
                                        Icon(Icons.Rounded.Check, contentDescription = "Selected", tint = c.background, modifier = Modifier.size(14.dp))
                                    }
                                }
                            }
                            Text(preset.description, style = Type.small, color = c.mutedText, maxLines = 2)
                        }
                    }
                }
            }
            Spacer(Modifier.height(14.dp))
            Column(modifier = Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
                Text("Symposium — Learning across dimensions", style = Type.small, color = c.mutedText)
                Text("AAG STUDIOS - AAG AI MANIAC BUILDER", style = Type.label, color = c.mutedText)
            }
        }
    }
}
