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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Palette
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import android.content.ContentValues
import android.os.Environment
import android.provider.MediaStore
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.aagstudios.symposium.domain.BackgroundStyles
import com.aagstudios.symposium.domain.GuestMode
import com.aagstudios.symposium.ui.RootScreen
import com.aagstudios.symposium.ui.SymposiumRootViewModel
import com.aagstudios.symposium.ui.collectAsStateSafe
import com.aagstudios.symposium.ui.components.GlassCard
import com.aagstudios.symposium.ui.components.GlassIconButton
import com.aagstudios.symposium.ui.components.GlassSectionHeader
import com.aagstudios.symposium.ui.components.GlassTextField
import com.aagstudios.symposium.ui.components.GlassTile
import com.aagstudios.symposium.ui.components.PrimaryButton
import com.aagstudios.symposium.ui.components.SecondaryButton
import com.aagstudios.symposium.ui.components.rememberPageMetrics
import com.aagstudios.symposium.ui.theme.GlassRadii
import com.aagstudios.symposium.ui.theme.SymposiumTheme
import com.aagstudios.symposium.ui.theme.Type
import com.aagstudios.symposium.ui.theme.ThemePresets

@Composable
fun ProfileScreen(vm: SymposiumRootViewModel) {
    val state by vm.state.collectAsStateSafe()
    val c = SymposiumTheme.colors
    val context = LocalContext.current
    val metrics = rememberPageMetrics()
    val guest = state.guest
    val session = state.session
    val preset = ThemePresets.byId(state.themeId)
    val name0 = if (guest) GuestMode.DISPLAY_NAME else session?.user?.displayName.orEmpty()
    val email = if (guest) GuestMode.EMAIL_LABEL else session?.user?.email.orEmpty()
    var name by remember { mutableStateOf(name0) }
    var wsName by remember { mutableStateOf("") }
    var consent by remember { mutableStateOf(false) }
    var saved by remember { mutableStateOf(false) }
    var actionNote by remember { mutableStateOf<String?>(null) }
    val initials = remember(name, email) {
        val source = if (name.isNotEmpty()) name else email
        source.split(" ", "@", ".", "_", "-").filter { it.isNotBlank() }.take(2)
            .map { it.first().uppercaseChar() }.joinToString("").ifEmpty { "S" }
    }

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
                        { },
                        { vm.navigate(RootScreen.Settings) },
                        { vm.navigate(RootScreen.Setup) },
                    )
                    topLabels.forEachIndexed { index, label ->
                        val selected = index == 3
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

            // Profile header panel
            GlassCard(
                modifier = Modifier.fillMaxWidth(),
                shape = GlassRadii.card,
                strong = true,
                contentPadding = PaddingValues(horizontal = 20.dp, vertical = 20.dp),
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Box(
                        modifier = Modifier
                            .size(56.dp)
                            .clip(CircleShape)
                            .background(Brush.linearGradient(listOf(c.accent.copy(alpha = 0.85f), c.accent.copy(alpha = 0.4f))))
                            .border(1.dp, c.borderStrong, CircleShape),
                        contentAlignment = Alignment.Center,
                    ) {
                        Text(initials, style = Type.title, color = c.background)
                    }
                    Spacer(Modifier.width(14.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Text(if (guest) "PROFILE · GUEST" else "PROFILE · ACCOUNT", style = Type.label, color = c.accent)
                        Spacer(Modifier.height(4.dp))
                        Text(if (name.isNotEmpty()) name else "Your profile", style = Type.title, color = c.text)
                        if (email.isNotEmpty()) {
                            Spacer(Modifier.height(2.dp))
                            Text(email, style = Type.small, color = c.mutedText)
                        }
                    }
                }
                Spacer(Modifier.height(10.dp))
                if (guest) {
                    Box(
                        modifier = Modifier
                            .clip(GlassRadii.pill)
                            .background(c.glassTint.copy(alpha = 0.4f), GlassRadii.pill)
                            .border(1.dp, c.border, GlassRadii.pill)
                            .padding(horizontal = 10.dp, vertical = 4.dp),
                    ) {
                        Text("Demo data · Sample Student", style = Type.label, color = c.accent)
                    }
                }
                Spacer(Modifier.height(10.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    GlassTile(modifier = Modifier.weight(1f), quiet = true, contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp)) {
                        Text("THEME", style = Type.label, color = c.mutedText)
                        Text(preset.name, style = Type.small, color = c.text)
                    }
                    GlassTile(modifier = Modifier.weight(1f), quiet = true, contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp)) {
                        Text("GENERATION", style = Type.label, color = c.mutedText)
                        Text("Symposium-AI", style = Type.small, color = c.text)
                    }
                }
                Spacer(Modifier.height(8.dp))
                GlassTile(modifier = Modifier.fillMaxWidth(), quiet = true, contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp)) {
                    Text("BACKGROUND", style = Type.label, color = c.mutedText)
                    Text(com.aagstudios.symposium.domain.BackgroundStyles.byId(state.patternId).label, style = Type.small, color = c.text)
                }
                if (guest) {
                    Spacer(Modifier.height(10.dp))
                    Text(GuestMode.WORKSPACE_NOTE, style = Type.small, color = c.mutedText)
                }
            }
            Spacer(Modifier.height(14.dp))

            // Form panel
            GlassTile(modifier = Modifier.fillMaxWidth(), strong = true, contentPadding = PaddingValues(20.dp)) {
                GlassSectionHeader(eyebrow = "PROFILE", title = "Your profile")
                Spacer(Modifier.height(12.dp))
                Text("Display name", style = Type.label, color = c.mutedText)
                Spacer(Modifier.height(6.dp))
                GlassTextField(label = "", value = name, onValueChange = { name = it; saved = false }, placeholder = "How should Symposium greet you?")
                Spacer(Modifier.height(12.dp))
                Text("Workspace name", style = Type.label, color = c.mutedText)
                Spacer(Modifier.height(6.dp))
                GlassTextField(label = "", value = wsName, onValueChange = { wsName = it; saved = false }, placeholder = "Personal workspace")
                Spacer(Modifier.height(12.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("AI consent for personal entries", style = Type.body, color = c.text)
                        Text("Off by default. Self-Observations and Self-Strings are never sent to AI without this.", style = Type.small, color = c.mutedText)
                    }
                    Switch(checked = consent, onCheckedChange = { consent = it; saved = false })
                }
                Spacer(Modifier.height(14.dp))
                PrimaryButton(text = if (saved) "Saved" else "Save profile", onClick = { saved = true }, modifier = Modifier.fillMaxWidth())
            }
            Spacer(Modifier.height(14.dp))

            // Guest data (guest only)
            if (guest) {
                GlassTile(modifier = Modifier.fillMaxWidth(), contentPadding = PaddingValues(20.dp)) {
                    GlassSectionHeader(eyebrow = "GUEST DATA", title = "In this browser")
                    Spacer(Modifier.height(8.dp))
                    Text("Guest entries, notes and profile stay in this browser cache under symposium:guest:v1.", style = Type.small, color = c.mutedText)
                    Spacer(Modifier.height(12.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        SecondaryButton(text = "Show storage used", onClick = { actionNote = "Guest data uses ${vm.guestStorageBytes()} bytes on this device." }, modifier = Modifier.weight(1f))
                        SecondaryButton(text = "Download guest JSON", onClick = {
                            val json = vm.exportGuestJson()
                            val values = ContentValues().apply {
                                put(MediaStore.Downloads.DISPLAY_NAME, "symposium-guest-export.json")
                                put(MediaStore.Downloads.MIME_TYPE, "application/json")
                                put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
                            }
                            val uri = context.contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
                            if (uri != null) {
                                context.contentResolver.openOutputStream(uri)?.use { it.write(json.toByteArray()) }
                                actionNote = "Saved symposium-guest-export.json to Downloads."
                            } else {
                                actionNote = "Could not save the file."
                            }
                        }, modifier = Modifier.weight(1f))
                    }
                    Spacer(Modifier.height(10.dp))
                    if (actionNote != null) {
                        Spacer(Modifier.height(8.dp))
                        Text(actionNote!!, style = Type.small, color = c.mutedText)
                    }
                    SecondaryButton(text = "Clear all guest data", onClick = { vm.clearGuestData() }, modifier = Modifier.fillMaxWidth())
                }
                Spacer(Modifier.height(14.dp))

                // Demo data (guest)
                GlassTile(modifier = Modifier.fillMaxWidth(), contentPadding = PaddingValues(20.dp)) {
                    GlassSectionHeader(eyebrow = "DEMO DATA", title = "Sample project")
                    Spacer(Modifier.height(8.dp))
                    Text("This sample project lives only in this browser. Starting fresh removes it.", style = Type.small, color = c.mutedText)
                    Spacer(Modifier.height(12.dp))
                    SecondaryButton(text = "Start fresh with empty data", onClick = { vm.clearGuestData() }, modifier = Modifier.fillMaxWidth())
                }
                Spacer(Modifier.height(14.dp))
            }

            // Account actions
            GlassTile(modifier = Modifier.fillMaxWidth(), contentPadding = PaddingValues(20.dp)) {
                if (guest) {
                    PrimaryButton(text = "Sign in or create account", onClick = { vm.openAccount() }, modifier = Modifier.fillMaxWidth())
                    Spacer(Modifier.height(10.dp))
                    SecondaryButton(text = "Setup keys", onClick = { vm.navigate(RootScreen.Setup) }, modifier = Modifier.fillMaxWidth())
                    Spacer(Modifier.height(10.dp))
                    SecondaryButton(text = "Settings", onClick = { vm.navigate(RootScreen.Settings) }, modifier = Modifier.fillMaxWidth())
                } else {
                    SecondaryButton(text = "Setup keys", onClick = { vm.navigate(RootScreen.Setup) }, modifier = Modifier.fillMaxWidth())
                    Spacer(Modifier.height(10.dp))
                    SecondaryButton(text = "Settings", onClick = { vm.navigate(RootScreen.Settings) }, modifier = Modifier.fillMaxWidth())
                    Spacer(Modifier.height(10.dp))
                    PrimaryButton(text = "Sign out", onClick = { vm.signOut() }, modifier = Modifier.fillMaxWidth())
                }
            }
            Spacer(Modifier.height(14.dp))

            // Activity
            GlassTile(modifier = Modifier.fillMaxWidth(), contentPadding = PaddingValues(20.dp)) {
                GlassSectionHeader(eyebrow = "ACTIVITY", title = "")
                Spacer(Modifier.height(8.dp))
                Text("Nothing yet. Saves appear here.", style = Type.small, color = c.mutedText)
            }
            Spacer(Modifier.height(14.dp))

            // Footer
            Column(modifier = Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
                Text("Symposium — Learning across dimensions", style = Type.small, color = c.mutedText)
                Text(CREDIT_LINE, style = Type.label, color = c.mutedText)
            }
            Spacer(Modifier.height(24.dp))
        }
    }
}
