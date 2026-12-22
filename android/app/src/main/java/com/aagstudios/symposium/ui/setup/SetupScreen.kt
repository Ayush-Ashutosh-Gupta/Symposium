package com.aagstudios.symposium.ui.setup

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
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Palette
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.aagstudios.symposium.core.ConfigRules
import com.aagstudios.symposium.ui.RootScreen
import com.aagstudios.symposium.ui.SymposiumRootViewModel
import com.aagstudios.symposium.ui.collectAsStateSafe
import com.aagstudios.symposium.ui.components.GlassButton
import com.aagstudios.symposium.ui.components.GlassCard
import com.aagstudios.symposium.ui.components.GlassIconButton
import com.aagstudios.symposium.ui.components.GlassSectionHeader
import com.aagstudios.symposium.ui.components.GlassTextField
import com.aagstudios.symposium.ui.components.MessageBanner
import com.aagstudios.symposium.ui.components.rememberPageMetrics
import com.aagstudios.symposium.ui.theme.GlassRadii
import com.aagstudios.symposium.ui.theme.SymposiumTheme
import com.aagstudios.symposium.ui.theme.Type
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

@Composable
fun SetupScreen(vm: SymposiumRootViewModel, canGoBack: Boolean) {
    val state by vm.state.collectAsStateSafe()
    val c = SymposiumTheme.colors
    val metrics = rememberPageMetrics()
    val scope = rememberCoroutineScope()
    var supabaseUrl by remember(state.config.supabaseUrl) { mutableStateOf(state.config.supabaseUrl) }
    var anonKey by remember(state.config.supabaseAnonKey) { mutableStateOf(state.config.supabaseAnonKey) }
    var websiteUrl by remember(state.config.websiteUrl) { mutableStateOf(state.config.websiteUrl) }
    var urlError by remember { mutableStateOf<String?>(null) }
    var keyError by remember { mutableStateOf<String?>(null) }
    var siteError by remember { mutableStateOf<String?>(null) }
    var formError by remember { mutableStateOf<String?>(null) }
    var saving by remember { mutableStateOf(false) }

    fun save() {
        if (saving) return
        val cleanUrl = ConfigRules.cleanSupabaseUrl(supabaseUrl)
        val cleanKey = ConfigRules.cleanKey(anonKey)
        val cleanSite = ConfigRules.cleanBaseUrl(websiteUrl)
        urlError = ConfigRules.supabaseUrlProblem(supabaseUrl)
        keyError = ConfigRules.anonKeyProblem(anonKey)
        siteError = if (cleanSite.isEmpty()) "Enter the full website URL starting with https://" else null
        if (urlError == null && keyError == null && siteError == null) {
            formError = null
            saving = true
            scope.launch {
                delay(180)
                supabaseUrl = cleanUrl
                vm.saveConfig(cleanUrl, cleanKey, cleanSite)
                vm.finishSetup(
                    notice = "Connection saved. You can sign in or create an account now.",
                )
                saving = false
            }
        } else {
            formError = "Check the fields above and try again."
        }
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
                        { vm.navigate(RootScreen.Profile) },
                        { vm.navigate(RootScreen.Settings) },
                        { vm.navigate(RootScreen.Setup) },
                    )
                    topLabels.forEachIndexed { index, label ->
                        val selected = index == 5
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

            Text("SETUP", style = Type.label, color = c.mutedText)
            Spacer(Modifier.height(4.dp))
            Text("Your data lives in your own database.", style = Type.title, color = c.text)
            Spacer(Modifier.height(4.dp))
            Text("Connect your Supabase project. Until you do, the app runs in guest mode on this device.", style = Type.small, color = c.mutedText)
            Spacer(Modifier.height(14.dp))

            // Steps
            val steps = listOf(
                "Create a Supabase project and copy the project URL.",
                "Copy the publishable (anon) key from Project Settings, then API.",
                "Run the three migrations in supabase/migrations in order.",
                "Turn email sign-in on in Authentication, then Providers.",
                "Paste the values below and save.",
            )
            GlassCard(modifier = Modifier.fillMaxWidth(), shape = GlassRadii.card, quiet = true, contentPadding = PaddingValues(16.dp)) {
                Text("Steps", style = Type.bodyStrong, color = c.text)
                Spacer(Modifier.height(8.dp))
                steps.forEachIndexed { i, s ->
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.Top) {
                        Text("${i + 1}.", style = Type.small, color = c.accent)
                        Text(s, style = Type.small, color = c.mutedText)
                    }
                    Spacer(Modifier.height(4.dp))
                }
            }
            Spacer(Modifier.height(14.dp))

            // Inputs
            GlassCard(modifier = Modifier.fillMaxWidth(), strong = true, contentPadding = PaddingValues(16.dp)) {
                GlassSectionHeader(eyebrow = "PUBLIC CONNECTION", title = "Connect this device", subtitle = "Symposium uses Supabase for accounts and entries. Add the public values here.")
                Spacer(Modifier.height(12.dp))
                GlassTextField(
                    label = "SUPABASE URL",
                    value = supabaseUrl,
                    onValueChange = { supabaseUrl = it; urlError = null; formError = null },
                    placeholder = "https://your-project.supabase.co",
                    helper = "Project URL from Supabase → Project Settings → API. Ends with supabase.co.",
                    error = urlError,
                    enabled = !saving,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri, imeAction = ImeAction.Next),
                )
                Spacer(Modifier.height(10.dp))
                GlassTextField(
                    label = "SUPABASE ANON KEY",
                    value = anonKey,
                    onValueChange = { anonKey = it; keyError = null; formError = null },
                    placeholder = "Public anon or publishable key",
                    helper = "Use the public anon or publishable key, never the service role key.",
                    error = keyError,
                    enabled = !saving,
                    singleLine = false,
                    minHeight = 72.dp,
                )
                Spacer(Modifier.height(10.dp))
                GlassTextField(
                    label = "WEBSITE URL",
                    value = websiteUrl,
                    onValueChange = { websiteUrl = it; siteError = null; formError = null },
                    placeholder = "https://your-site.example",
                    error = siteError,
                    helper = "The deployed Symposium website. The app calls its AI route.",
                    enabled = !saving,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri, imeAction = ImeAction.Done),
                )
                Spacer(Modifier.height(10.dp))
                Text("Use only the public anon key. Never paste a service role key.", style = Type.small, color = c.mutedText)
            }
            Spacer(Modifier.height(14.dp))

            MessageBanner(message = formError, isError = true)
            GlassButton(
                text = if (saving) "Saving…" else "Save and continue",
                onClick = { save() },
                loading = saving,
                enabled = !saving,
                modifier = Modifier.fillMaxWidth(),
            )
            Spacer(Modifier.height(6.dp))
            Text("You can still continue as guest from the welcome screen.", style = Type.small, color = c.mutedText, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth())
            Spacer(Modifier.height(24.dp))
        }
    }
}
