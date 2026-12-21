package com.aagstudios.symposium.ui.profile

import android.content.Context
import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.aagstudios.symposium.BuildConfig
import com.aagstudios.symposium.domain.BackgroundStyles
import com.aagstudios.symposium.ui.SymposiumRootViewModel
import com.aagstudios.symposium.ui.collectAsStateSafe
import com.aagstudios.symposium.ui.components.GlassCard
import com.aagstudios.symposium.ui.components.GlassTile
import com.aagstudios.symposium.ui.components.GlassChip
import com.aagstudios.symposium.ui.components.GlassChip
import com.aagstudios.symposium.ui.components.GlassDialog
import com.aagstudios.symposium.ui.components.GlassSectionHeader
import com.aagstudios.symposium.ui.components.RoundIconButton
import com.aagstudios.symposium.ui.theme.GlassRadii
import com.aagstudios.symposium.ui.theme.Oklch
import com.aagstudios.symposium.ui.theme.SymposiumTheme
import com.aagstudios.symposium.ui.theme.ThemePresets
import com.aagstudios.symposium.ui.theme.Type

@Composable
fun SettingsOverlay(
    vm: SymposiumRootViewModel,
    currentThemeId: String,
    currentPattern: String,
    onPickTheme: (String) -> Unit,
    onPickPattern: (String) -> Unit,
    onClose: () -> Unit,
) {
    val c = SymposiumTheme.colors
    val state by vm.state.collectAsStateSafe()
    val context = LocalContext.current
    var notifications by remember { mutableStateOf(vm.notificationsEnabled()) }
    val licenseText = remember(context) { readLicense(context) }

    GlassDialog(onDismissRequest = onClose, maxWidth = 520.dp) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            GlassSectionHeader(
                eyebrow = "SETTINGS",
                title = "Settings",
                subtitle = "Appearance, notifications and about",
                modifier = Modifier.weight(1f),
            )
            Spacer(Modifier.width(8.dp))
            RoundIconButton(
                icon = Icons.Rounded.Close,
                contentDescription = "Close settings",
                onClick = onClose,
                size = 38.dp,
            )
        }
        Spacer(Modifier.height(14.dp))

        GlassSectionHeader(eyebrow = "NOTIFICATIONS")
        Spacer(Modifier.height(8.dp))
        GlassTile(modifier = Modifier.fillMaxWidth(), shape = GlassRadii.smallCard, quiet = true, contentPadding = PaddingValues(12.dp), elevated = false, edgeLine = false) {
            Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.weight(1f)) {
                    Text("Notifications", style = Type.bodyStrong, color = c.text)
                    Text("Keep quiet reminders on this device.", style = Type.small, color = c.mutedText)
                }
                Switch(
                    checked = notifications,
                    onCheckedChange = {
                        notifications = it
                        vm.setNotificationsEnabled(it)
                    },
                )
            }
        }

        Spacer(Modifier.height(16.dp))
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
                val selected = preset.id == currentThemeId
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
                    onClick = { onPickTheme(preset.id) },
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Box(
                            modifier = Modifier
                                .size(42.dp)
                                .background(bg)
                                .padding(6.dp),
                        ) {
                            Box(Modifier.size(20.dp).background(accent))
                        }
                        Spacer(Modifier.width(12.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(preset.name, style = Type.bodyStrong, color = c.text)
                            Text(if (preset.isDark) "Dark" else "Light", style = Type.small, color = c.mutedText)
                        }
                        if (selected) {
                            androidx.compose.material3.Icon(
                                Icons.Rounded.Check,
                                contentDescription = "Selected",
                                tint = c.accent,
                                modifier = Modifier.size(20.dp),
                            )
                        }
                    }
                }
            }
        }
        Spacer(Modifier.height(10.dp))
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            for (pattern in BackgroundStyles.all) {
                GlassChip(
                    text = pattern.label,
                    selected = pattern.id == currentPattern,
                    onClick = { onPickPattern(pattern.id) },
                )
            }
        }

        Spacer(Modifier.height(16.dp))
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
        GlassSectionHeader(eyebrow = "LICENCE")
        Spacer(Modifier.height(8.dp))
        GlassTile(modifier = Modifier.fillMaxWidth(), shape = GlassRadii.smallCard, quiet = true, contentPadding = PaddingValues(12.dp), elevated = false, edgeLine = false) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(max = 180.dp)
                    .verticalScroll(rememberScrollState()),
            ) {
                Text(licenseText, style = Type.small, color = c.mutedText)
            }
        }
    }
}

private fun readLicense(context: Context): String {
    return try {
        context.resources.openRawResource(com.aagstudios.symposium.R.raw.license)
            .bufferedReader()
            .use { it.readText() }
    } catch (_: Throwable) {
        ""
    }
}
