package com.aagstudios.symposium.ui.auth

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
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Palette
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.aagstudios.symposium.domain.GuestMode
import com.aagstudios.symposium.ui.RootScreen
import com.aagstudios.symposium.ui.SymposiumRootViewModel
import com.aagstudios.symposium.ui.collectAsStateSafe
import com.aagstudios.symposium.ui.components.GlassButton
import com.aagstudios.symposium.ui.components.GlassButtonVariant
import com.aagstudios.symposium.ui.components.GlassCard
import com.aagstudios.symposium.ui.components.GlassIconButton
import com.aagstudios.symposium.ui.components.GlassTile
import com.aagstudios.symposium.ui.components.rememberPageMetrics
import com.aagstudios.symposium.ui.theme.GlassRadii
import com.aagstudios.symposium.ui.theme.SymposiumTheme
import com.aagstudios.symposium.ui.theme.Type

@Composable
fun WelcomeScreen(vm: SymposiumRootViewModel) {
    val state by vm.state.collectAsStateSafe()
    val c = SymposiumTheme.colors
    val metrics = rememberPageMetrics()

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
                        { },
                        { vm.navigate(RootScreen.Workspace) },
                        { vm.navigate(RootScreen.Playground) },
                        { vm.navigate(RootScreen.Profile) },
                        { vm.navigate(RootScreen.Settings) },
                        { vm.navigate(RootScreen.Setup) },
                    )
                    topLabels.forEachIndexed { index, label ->
                        val selected = index == 0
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

            // Hero
            GlassCard(
                modifier = Modifier.fillMaxWidth(),
                shape = GlassRadii.card,
                strong = true,
                contentPadding = PaddingValues(horizontal = 20.dp, vertical = 24.dp),
            ) {
                Text("HOME", style = Type.label, color = c.mutedText)
                Spacer(Modifier.height(8.dp))
                Text("Sign in to open your home", style = Type.title, color = c.text)
                Spacer(Modifier.height(6.dp))
                Text("Your workspace, observations and focus sessions live here once you sign in.", style = Type.small, color = c.mutedText)
                Spacer(Modifier.height(14.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    GlassButton(
                        text = "Sign in",
                        onClick = { vm.openAccount() },
                        variant = GlassButtonVariant.PRIMARY,
                        modifier = Modifier.weight(1f),
                    )
                    GlassButton(
                        text = "Set up Supabase",
                        onClick = { vm.navigate(RootScreen.Setup) },
                        variant = GlassButtonVariant.SECONDARY,
                        modifier = Modifier.weight(1f),
                    )
                }
            }
            Spacer(Modifier.height(14.dp))

            // Helper block
            GlassTile(modifier = Modifier.fillMaxWidth(), elevated = true, contentPadding = PaddingValues(20.dp)) {
                Text("Symposium-AI", style = Type.bodyStrong, color = c.text)
                Spacer(Modifier.height(4.dp))
                Text("HELPER CHAT · ANONYMOUS", style = Type.label, color = c.accent)
                Spacer(Modifier.height(6.dp))
                Text("Message Symposium-AI", style = Type.small, color = c.mutedText)
            }
            Spacer(Modifier.height(14.dp))

            Column(modifier = Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
                Text("Symposium — Learning across dimensions", style = Type.small, color = c.mutedText)
                Text("AAG STUDIOS - AAG AI MANIAC BUILDER", style = Type.label, color = c.mutedText)
            }
            Spacer(Modifier.height(24.dp))
        }
    }
}
