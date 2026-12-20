package com.aagstudios.symposium.ui.auth

import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ArrowForward
import androidx.compose.material.icons.rounded.PersonOutline
import androidx.compose.material3.Text
import androidx.compose.material3.ripple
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
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import com.aagstudios.symposium.data.MSG_CONFIRM_EMAIL
import com.aagstudios.symposium.data.MSG_SUPABASE_NOT_CONFIGURED
import com.aagstudios.symposium.domain.FlowResult
import com.aagstudios.symposium.domain.GuestMode
import com.aagstudios.symposium.domain.Validation
import com.aagstudios.symposium.ui.RootScreen
import com.aagstudios.symposium.ui.SymposiumRootViewModel
import com.aagstudios.symposium.ui.collectAsStateSafe
import com.aagstudios.symposium.ui.components.GlassButton
import com.aagstudios.symposium.ui.components.GlassButtonVariant
import com.aagstudios.symposium.ui.components.GlassCard
import com.aagstudios.symposium.ui.components.GlassSectionHeader
import com.aagstudios.symposium.ui.components.GlassTextField
import com.aagstudios.symposium.ui.components.MessageBanner
import com.aagstudios.symposium.ui.components.rememberPageMetrics
import com.aagstudios.symposium.ui.theme.GlassRadii
import com.aagstudios.symposium.ui.theme.SymposiumTheme
import com.aagstudios.symposium.ui.theme.Type
import kotlinx.coroutines.launch

@Composable
fun AuthScreen(vm: SymposiumRootViewModel) {
    val state by vm.state.collectAsStateSafe()
    val c = SymposiumTheme.colors
    val metrics = rememberPageMetrics()
    val scope = rememberCoroutineScope()
    var creating by remember { mutableStateOf(false) }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var displayName by remember { mutableStateOf("") }
    var emailError by remember { mutableStateOf<String?>(null) }
    var passwordError by remember { mutableStateOf<String?>(null) }
    var nameError by remember { mutableStateOf<String?>(null) }
    var error by remember { mutableStateOf<String?>(null) }
    var notice by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }

    fun submit() {
        if (busy) return
        emailError = Validation.email(email)
        passwordError = Validation.password(password)
        nameError = if (creating) Validation.displayName(displayName) else null
        error = null
        if (emailError != null || passwordError != null || nameError != null) return
        busy = true
        notice = null
        scope.launch {
            val client = vm.supabase()
            if (creating) {
                when (val result = client.signUp(email.trim(), password, displayName.trim())) {
                    is FlowResult.Ok -> {
                        val session = result.data
                        if (session == null) {
                            notice = MSG_CONFIRM_EMAIL
                            creating = false
                            password = ""
                            displayName = ""
                        } else {
                            vm.onSignedIn(session)
                        }
                    }
                    is FlowResult.Fail -> error = result.message
                }
            } else {
                when (val result = client.signIn(email.trim(), password)) {
                    is FlowResult.Ok -> vm.onSignedIn(result.data)
                    is FlowResult.Fail -> error = result.message
                }
            }
            busy = false
        }
    }

    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.TopCenter) {
        Column(
            modifier = Modifier
                .widthIn(max = if (metrics.wide) 500.dp else 460.dp)
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .imePadding()
                .padding(horizontal = 22.dp, vertical = 28.dp),
            verticalArrangement = Arrangement.Center,
        ) {
            Text("PERSONAL THINKING · KNOWLEDGE", style = Type.label, color = c.accent)
            Spacer(Modifier.height(8.dp))
            Text("Symposium", style = Type.display, color = c.text)
            Spacer(Modifier.height(6.dp))
            Text(
                "Write observations. Research them. Have them reviewed against real history.",
                style = Type.body,
                color = c.mutedText,
            )
            Spacer(Modifier.height(20.dp))

            // Guest mode comes first, so anyone can try the workspace at once.
            GlassCard(modifier = Modifier.fillMaxWidth(), strong = true) {
                GlassSectionHeader(
                    eyebrow = "NO ACCOUNT NEEDED",
                    title = "Try it without an account",
                )
                Spacer(Modifier.height(6.dp))
                Text(GuestMode.AUTH_NOTE, style = Type.small, color = c.mutedText)
                Spacer(Modifier.height(14.dp))
                GlassButton(
                    text = if (state.guest) "Back to guest workspace" else "Continue as guest",
                    icon = Icons.Rounded.PersonOutline,
                    onClick = { vm.continueAsGuest() },
                    enabled = !busy,
                    variant = GlassButtonVariant.PRIMARY,
                    modifier = Modifier.fillMaxWidth(),
                )
            }

            Spacer(Modifier.height(14.dp))

            if (!state.config.hasSupabase) {
                MessageBanner(message = MSG_SUPABASE_NOT_CONFIGURED, isError = false)
                Spacer(Modifier.height(10.dp))
            }

            GlassCard(modifier = Modifier.fillMaxWidth(), strong = true) {
                GlassSectionHeader(
                    eyebrow = if (creating) "CREATE ACCOUNT" else "WELCOME BACK",
                    title = if (creating) "Create account" else "Welcome back",
                    subtitle = "An account keeps your entries in your Supabase workspace on every device.",
                )
                Spacer(Modifier.height(14.dp))
                if (creating) {
                    GlassTextField(
                        label = "DISPLAY NAME",
                        value = displayName,
                        onValueChange = { displayName = it; nameError = null },
                        placeholder = "How the workspace greets you",
                        error = nameError,
                        enabled = !busy,
                    )
                    Spacer(Modifier.height(12.dp))
                }
                GlassTextField(
                    label = "EMAIL",
                    value = email,
                    onValueChange = { email = it; emailError = null },
                    placeholder = "you@example.com",
                    error = emailError,
                    enabled = !busy,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email, imeAction = ImeAction.Next),
                )
                Spacer(Modifier.height(12.dp))
                GlassTextField(
                    label = "PASSWORD",
                    value = password,
                    onValueChange = { password = it; passwordError = null },
                    placeholder = if (creating) "At least 8 characters" else "Your password",
                    error = passwordError,
                    enabled = !busy,
                    visualTransformation = PasswordVisualTransformation(),
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password, imeAction = ImeAction.Done),
                )
                Spacer(Modifier.height(16.dp))
                MessageBanner(message = notice, isError = false)
                if (notice != null) Spacer(Modifier.height(10.dp))
                MessageBanner(message = error)
                if (error != null) Spacer(Modifier.height(10.dp))
                GlassButton(
                    text = when {
                        busy && creating -> "Creating account…"
                        busy -> "Signing in…"
                        creating -> "Create account"
                        else -> "Sign in"
                    },
                    onClick = { submit() },
                    loading = busy,
                    enabled = !busy,
                    variant = GlassButtonVariant.PRIMARY,
                    modifier = Modifier.fillMaxWidth(),
                )
                Spacer(Modifier.height(10.dp))
                val switchInteraction = remember { MutableInteractionSource() }
                Text(
                    text = if (creating) "Already have an account? Sign in" else "No account yet? Create one",
                    style = Type.small,
                    color = c.accent,
                    modifier = Modifier
                        .align(Alignment.CenterHorizontally)
                        .clip(GlassRadii.pill)
                        .clickable(
                            interactionSource = switchInteraction,
                            indication = ripple(color = c.accent.copy(alpha = 0.14f)),
                            enabled = !busy,
                        ) {
                            creating = !creating
                            error = null
                            notice = null
                            emailError = null
                            passwordError = null
                            nameError = null
                        }
                        .padding(horizontal = 14.dp, vertical = 10.dp),
                )
            }
            Spacer(Modifier.height(12.dp))
            GlassButton(
                text = if (state.config.hasSupabase) "Account setup" else "Set up account sign-in",
                icon = Icons.Rounded.ArrowForward,
                onClick = { vm.navigate(RootScreen.Setup) },
                enabled = !busy,
                variant = GlassButtonVariant.SECONDARY,
                modifier = Modifier.fillMaxWidth(),
            )
        }
    }
}
