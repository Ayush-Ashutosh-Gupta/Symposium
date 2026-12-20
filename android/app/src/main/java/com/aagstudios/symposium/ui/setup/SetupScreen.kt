package com.aagstudios.symposium.ui.setup

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.aagstudios.symposium.core.ConfigRules
import com.aagstudios.symposium.ui.SymposiumRootViewModel
import com.aagstudios.symposium.ui.collectAsStateSafe
import com.aagstudios.symposium.ui.components.GlassButton
import com.aagstudios.symposium.ui.components.GlassCard
import com.aagstudios.symposium.ui.components.GlassReveal
import com.aagstudios.symposium.ui.components.GlassSectionHeader
import com.aagstudios.symposium.ui.components.GlassTextField
import com.aagstudios.symposium.ui.components.GlassTopBar
import com.aagstudios.symposium.ui.components.MessageBanner
import com.aagstudios.symposium.ui.components.rememberPageMetrics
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
                // Let the saving state show before the local write and screen change.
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

    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.TopCenter) {
        Column(
            modifier = Modifier
                .widthIn(max = if (metrics.wide) 680.dp else 720.dp)
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = metrics.padding, vertical = 16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            GlassReveal(modifier = Modifier.fillMaxWidth()) {
                GlassTopBar(
                    eyebrow = "ACCOUNT SETUP",
                    title = "Connect Symposium",
                    subtitle = "Public client keys for this device",
                    onBack = if (canGoBack) ({ if (!saving) vm.back() }) else null,
                )
            }
            GlassReveal(modifier = Modifier.fillMaxWidth(), delayMillis = 60) {
                GlassCard(modifier = Modifier.fillMaxWidth(), strong = true) {
                    GlassSectionHeader(
                        eyebrow = "PUBLIC CONNECTION",
                        title = "Connect this device",
                        subtitle = "Symposium uses Supabase for accounts and entries, and the Symposium-AI route for generation. Add the public values here.",
                    )
                    Spacer(Modifier.height(16.dp))
                    GlassTextField(
                        label = "SUPABASE URL",
                        value = supabaseUrl,
                        onValueChange = {
                            supabaseUrl = it
                            urlError = null
                            formError = null
                        },
                        placeholder = "https://your-project.supabase.co",
                        helper = "Project URL from Supabase → Project Settings → API. It ends with supabase.co.",
                        error = urlError,
                        enabled = !saving,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri, imeAction = ImeAction.Next),
                    )
                    Spacer(Modifier.height(12.dp))
                    GlassTextField(
                        label = "SUPABASE ANON KEY",
                        value = anonKey,
                        onValueChange = {
                            anonKey = it
                            keyError = null
                            formError = null
                        },
                        placeholder = "Public anon or publishable key",
                        helper = "Use the public anon or publishable key, never the service role or secret key.",
                        error = keyError,
                        enabled = !saving,
                        singleLine = false,
                        minHeight = 72.dp,
                    )
                    Spacer(Modifier.height(12.dp))
                    GlassTextField(
                        label = "WEBSITE URL",
                        value = websiteUrl,
                        onValueChange = {
                            websiteUrl = it
                            siteError = null
                            formError = null
                        },
                        placeholder = "https://your-site.example",
                        error = siteError,
                        helper = "The deployed Symposium website. The app calls its AI route.",
                        enabled = !saving,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri, imeAction = ImeAction.Done),
                    )
                    Spacer(Modifier.height(12.dp))
                    Text(
                        "Use only the public anon key. Never paste a service role key or any private key.",
                        style = Type.small,
                        color = c.mutedText,
                    )
                }
            }
            GlassReveal(modifier = Modifier.fillMaxWidth(), delayMillis = 120) {
                Column(
                    modifier = Modifier.fillMaxWidth(),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    MessageBanner(message = formError, isError = true)
                    GlassButton(
                        text = if (saving) "Saving…" else "Save and continue",
                        onClick = { save() },
                        loading = saving,
                        enabled = !saving,
                        modifier = Modifier.fillMaxWidth(),
                    )
                    Text(
                        "You can still continue as guest from the welcome screen.",
                        style = Type.small,
                        color = c.mutedText,
                        textAlign = TextAlign.Center,
                        modifier = Modifier.fillMaxWidth(),
                    )
                }
            }
            Spacer(Modifier.height(8.dp))
        }
    }
}
