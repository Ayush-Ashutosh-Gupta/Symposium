package com.aagstudios.symposium.ui.profile

import android.content.Context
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
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.Palette
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.aagstudios.symposium.BuildConfig
import com.aagstudios.symposium.domain.BackgroundStyles
import com.aagstudios.symposium.ui.RootScreen
import com.aagstudios.symposium.ui.SymposiumRootViewModel
import com.aagstudios.symposium.ui.collectAsStateSafe
import com.aagstudios.symposium.ui.components.GlassCard
import com.aagstudios.symposium.ui.components.GlassChip
import com.aagstudios.symposium.ui.components.GlassIconButton
import com.aagstudios.symposium.ui.components.GlassSectionHeader
import com.aagstudios.symposium.ui.components.GlassTile
import com.aagstudios.symposium.ui.components.rememberPageMetrics
import com.aagstudios.symposium.ui.theme.GlassRadii
import com.aagstudios.symposium.ui.theme.Oklch
import com.aagstudios.symposium.ui.theme.SymposiumTheme
import com.aagstudios.symposium.ui.theme.ThemePresets
import com.aagstudios.symposium.ui.theme.Type

@Composable
fun SettingsScreen(vm: SymposiumRootViewModel) {
    val state by vm.state.collectAsStateSafe()
    val c = SymposiumTheme.colors
    val metrics = rememberPageMetrics()
    val context = LocalContext.current
    var notifications by remember { mutableStateOf(vm.notificationsEnabled()) }
    val licenseText = remember(context) { readLicense(context) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = metrics.padding, vertical = 14.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Column(modifier = Modifier.widthIn(max = if (metrics.wide) 840.dp else 720.dp).fillMaxWidth()) {
            // Top bar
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
                    GlassIconButton(icon = Icons.Rounded.Palette, contentDescription = "Theme", onClick = { vm.navigate(RootScreen.ThemePicker) })
                    val topLabels = listOf("Home", "Workspace", "Playground", "Profile", "Settings", "Setup")
                    val topActions = listOf<() -> Unit>(
                        { vm.navigate(RootScreen.Auth) },
                        { vm.navigate(RootScreen.Workspace) },
                        { vm.navigate(RootScreen.Playground) },
                        { vm.navigate(RootScreen.Profile) },
                        { },
                        { vm.navigate(RootScreen.Setup) },
                    )
                    topLabels.forEachIndexed { index, label ->
                        val selected = index == 4
                        Box(
                            modifier = Modifier
                                .clip(GlassRadii.pill)
                                .background(if (selected) c.glassHighlight.copy(alpha = (c.glassHighlight.alpha + 0.18f).coerceAtMost(1f)) else c.glassTint.copy(alpha = 0.4f), GlassRadii.pill)
                                .border(1.dp, if (selected) c.borderStrong else c.border, GlassRadii.pill)
                                .clickable { topActions[index]() }
                                .padding(horizontal = 8.dp, vertical = 4.dp),
                        ) {
                            Text(label, style = Type.small, color = if (selected) c.text else c.text.copy(alpha = 0.78f))
                        }
                    }
                }
            }
            Spacer(Modifier.height(14.dp))

            GlassSectionHeader(eyebrow = "SETTINGS", title = "Settings", subtitle = "Appearance, notifications and about")
            Spacer(Modifier.height(14.dp))

            // Notifications
            GlassSectionHeader(eyebrow = "NOTIFICATIONS")
            Spacer(Modifier.height(8.dp))
            GlassTile(modifier = Modifier.fillMaxWidth(), shape = GlassRadii.smallCard, quiet = true, contentPadding = PaddingValues(12.dp), elevated = false, edgeLine = false) {
                Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("Notifications", style = Type.bodyStrong, color = c.text)
                        Text("Keep quiet reminders on this device.", style = Type.small, color = c.mutedText)
                    }
                    Switch(checked = notifications, onCheckedChange = { notifications = it; vm.setNotificationsEnabled(it) })
                }
            }
            Spacer(Modifier.height(16.dp))

            // Appearance
            GlassSectionHeader(eyebrow = "APPEARANCE")
            Spacer(Modifier.height(8.dp))
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(max = 260.dp)
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                for (preset in ThemePresets.all) {
                    val selected = preset.id == state.themeId
                    val bg = Color(Oklch.toArgb(preset.tokens.background))
                    val accent = Color(Oklch.toArgb(preset.tokens.accent))
                    val text = Color(Oklch.toArgb(preset.tokens.text))
                    val surface = Color(Oklch.toArgb(preset.tokens.surfaceRaised))
                    GlassTile(
                        modifier = Modifier.fillMaxWidth(),
                        shape = GlassRadii.smallCard,
                        strong = selected,
                        quiet = !selected,
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 10.dp),
                        elevated = false,
                        edgeLine = false,
                        highlighted = selected,
                        onClick = { vm.setTheme(preset.id) },
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Box(
                                modifier = Modifier
                                    .size(42.dp)
                                    .clip(GlassRadii.smallCard)
                                    .background(bg)
                                    .border(1.dp, text.copy(alpha = 0.18f), GlassRadii.smallCard),
                                contentAlignment = Alignment.Center,
                            ) {
                                Box(modifier = Modifier.size(20.dp).clip(androidx.compose.foundation.shape.CircleShape).background(accent))
                                Box(modifier = Modifier.align(Alignment.BottomCenter).padding(bottom = 5.dp).size(width = 22.dp, height = 4.dp).clip(androidx.compose.foundation.shape.RoundedCornerShape(100.dp)).background(surface))
                            }
                            Spacer(Modifier.width(12.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(preset.name, style = Type.bodyStrong, color = c.text)
                                Text(if (preset.isDark) "Dark" else "Light", style = Type.small, color = c.mutedText)
                            }
                            if (selected) {
                                androidx.compose.material3.Icon(androidx.compose.material.icons.Icons.Rounded.Check, contentDescription = "Selected", tint = c.accent, modifier = Modifier.size(20.dp))
                            }
                        }
                    }
                }
            }
            Spacer(Modifier.height(10.dp))
            Row(
                modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                for (pattern in BackgroundStyles.all) {
                    GlassChip(
                        text = pattern.label,
                        selected = pattern.id == state.patternId,
                        onClick = { vm.setBackgroundPattern(pattern.id) },
                    )
                }
            }
            Spacer(Modifier.height(16.dp))

            // About
            GlassSectionHeader(eyebrow = "ABOUT")
            Spacer(Modifier.height(8.dp))
            GlassTile(modifier = Modifier.fillMaxWidth(), shape = GlassRadii.smallCard, quiet = true, contentPadding = PaddingValues(12.dp), elevated = false, edgeLine = false) {
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text("Symposium", style = Type.bodyStrong, color = c.text)
                    Text("Version ${BuildConfig.VERSION_NAME} (${BuildConfig.VERSION_CODE})", style = Type.small, color = c.mutedText)
                    Text(CREDIT_LINE, style = Type.small, color = c.mutedText)
                }
            }
            Spacer(Modifier.height(16.dp))

            // Licence
            GlassSectionHeader(eyebrow = "LICENCE")
            Spacer(Modifier.height(8.dp))
            GlassTile(modifier = Modifier.fillMaxWidth(), shape = GlassRadii.smallCard, quiet = true, contentPadding = PaddingValues(12.dp), elevated = false, edgeLine = false) {
                Column(
                    modifier = Modifier.fillMaxWidth().heightIn(max = 180.dp).verticalScroll(rememberScrollState()),
                ) {
                    Text(licenseText, style = Type.small, color = c.mutedText)
                }
            }
            Spacer(Modifier.height(14.dp))

            Column(modifier = Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
                Text("Symposium — Learning across dimensions", style = Type.small, color = c.mutedText)
                Text(CREDIT_LINE, style = Type.label, color = c.mutedText)
            }
            Spacer(Modifier.height(24.dp))
        }
    }
}

private fun readLicense(context: Context): String {
    return try {
        context.resources.openRawResource(com.aagstudios.symposium.R.raw.license).bufferedReader().use { it.readText() }
    } catch (_: Throwable) { "" }
}
