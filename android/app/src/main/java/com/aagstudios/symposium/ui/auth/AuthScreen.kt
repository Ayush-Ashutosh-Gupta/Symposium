package com.aagstudios.symposium.ui.auth

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowForward
import androidx.compose.material.icons.rounded.PersonOutline
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.VisibilityOff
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
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.aagstudios.symposium.data.MSG_CONFIRM_EMAIL
import com.aagstudios.symposium.data.MSG_RESET_SENT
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
import com.aagstudios.symposium.ui.components.GlassReveal
import com.aagstudios.symposium.ui.components.GlassSectionHeader
import com.aagstudios.symposium.ui.components.GlassTextField
import com.aagstudios.symposium.ui.components.GlassTopBar
import com.aagstudios.symposium.ui.components.MessageBanner
import com.aagstudios.symposium.ui.components.rememberPageMetrics
import com.aagstudios.symposium.ui.theme.GlassMotion
import com.aagstudios.symposium.ui.theme.GlassRadii
import com.aagstudios.symposium.ui.theme.SymposiumTheme
import com.aagstudios.symposium.ui.theme.Type
import kotlinx.coroutines.launch

private enum class AuthMode { WELCOME, SIGN_IN, SIGN_UP, FORGOT }

@Composable
fun AuthScreen(vm: SymposiumRootViewModel) {
    val state by vm.state.collectAsStateSafe()
    val c = SymposiumTheme.colors
    val metrics = rememberPageMetrics()
    val scope = rememberCoroutineScope()
    val maxWidth = if (metrics.wide) 480.dp else 460.dp
    var mode by remember { mutableStateOf(AuthMode.WELCOME) }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var displayName by remember { mutableStateOf("") }
    var showPassword by remember { mutableStateOf(false) }
    var emailError by remember { mutableStateOf<String?>(null) }
    var passwordError by remember { mutableStateOf<String?>(null) }
    var nameError by remember { mutableStateOf<String?>(null) }
    var error by remember { mutableStateOf<String?>(null) }
    var notice by remember { mutableStateOf<String?>(null) }
    var busyMode by remember { mutableStateOf<AuthMode?>(null) }
    val busy = busyMode != null

    fun setMode(next: AuthMode) {
        if (busy || next == mode) return
        mode = next
        emailError = null
        passwordError = null
        nameError = null
        error = null
        notice = null
        password = ""
        showPassword = false
        if (next != AuthMode.WELCOME) vm.dismissNotice()
    }

    fun submitAuth() {
        if (busy) return
        val target = mode
        if (target != AuthMode.SIGN_IN && target != AuthMode.SIGN_UP) return
        emailError = Validation.email(email)
        passwordError = Validation.password(password)
        nameError = if (target == AuthMode.SIGN_UP) Validation.displayName(displayName) else null
        error = null
        if (emailError != null || passwordError != null || nameError != null) return
        notice = null
        busyMode = target
        scope.launch {
            val client = vm.supabase()
            if (target == AuthMode.SIGN_UP) {
                when (val result = client.signUp(email.trim(), password, displayName.trim())) {
                    is FlowResult.Ok -> {
                        val session = result.data
                        if (session == null) {
                            mode = AuthMode.SIGN_IN
                            emailError = null
                            passwordError = null
                            nameError = null
                            error = null
                            notice = MSG_CONFIRM_EMAIL
                            password = ""
                            displayName = ""
                            showPassword = false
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
            busyMode = null
        }
    }

    fun submitReset() {
        if (busy) return
        emailError = Validation.email(email)
        error = null
        if (emailError != null) return
        notice = null
        busyMode = AuthMode.FORGOT
        scope.launch {
            when (val result = vm.supabase().requestPasswordReset(email.trim())) {
                is FlowResult.Ok -> notice = MSG_RESET_SENT
                is FlowResult.Fail -> error = result.message
            }
            busyMode = null
        }
    }

    BackHandler(enabled = mode != AuthMode.WELCOME) {
        if (!busy) setMode(AuthMode.WELCOME)
    }

    @Composable
    fun WelcomeContent() {
        Column(
            modifier = Modifier
                .widthIn(max = maxWidth)
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 22.dp, vertical = 26.dp),
            verticalArrangement = Arrangement.Center,
        ) {
            GlassReveal(modifier = Modifier.fillMaxWidth()) {
                Column {
                    Box(
                        modifier = Modifier
                            .size(44.dp)
                            .clip(CircleShape)
                            .background(c.accentSoft, CircleShape)
                            .border(1.dp, c.borderStrong, CircleShape),
                        contentAlignment = Alignment.Center,
                    ) {
                        Box(
                            modifier = Modifier
                                .size(9.dp)
                                .clip(CircleShape)
                                .background(c.accent),
                        )
                    }
                    Spacer(Modifier.height(16.dp))
                    Text("SYMPOSIUM · PERSONAL THINKING", style = Type.label, color = c.accent)
                    Spacer(Modifier.height(8.dp))
                    Text("Think clearly.\nKeep what you notice.", style = Type.display, color = c.text)
                    Spacer(Modifier.height(8.dp))
                    Text(
                        "A calm workspace for observations, questions and the ideas that connect them.",
                        style = Type.body,
                        color = c.mutedText,
                    )
                }
            }
            Spacer(Modifier.height(22.dp))
            GlassReveal(modifier = Modifier.fillMaxWidth(), delayMillis = 70) {
                GlassCard(modifier = Modifier.fillMaxWidth(), strong = true) {
                    Text("NO ACCOUNT NEEDED", style = Type.label, color = c.accent)
                    Spacer(Modifier.height(6.dp))
                    Text("Start in guest mode", style = Type.title, color = c.text)
                    Spacer(Modifier.height(6.dp))
                    Text(GuestMode.AUTH_NOTE, style = Type.small, color = c.mutedText)
                    Spacer(Modifier.height(14.dp))
                    GlassButton(
                        text = if (state.guest) "Back to guest workspace" else "Continue as guest",
                        icon = Icons.Rounded.PersonOutline,
                        onClick = { vm.continueAsGuest() },
                        variant = GlassButtonVariant.PRIMARY,
                        modifier = Modifier.fillMaxWidth(),
                    )
                    Spacer(Modifier.height(10.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        GlassButton(
                            text = "Sign in",
                            onClick = { setMode(AuthMode.SIGN_IN) },
                            variant = GlassButtonVariant.SECONDARY,
                            compact = true,
                            modifier = Modifier.weight(1f),
                        )
                        GlassButton(
                            text = "Create account",
                            onClick = { setMode(AuthMode.SIGN_UP) },
                            variant = GlassButtonVariant.SECONDARY,
                            compact = true,
                            modifier = Modifier.weight(1f),
                        )
                    }
                }
            }
            Spacer(Modifier.height(12.dp))
            if (state.notice != null) {
                GlassReveal(modifier = Modifier.fillMaxWidth(), delayMillis = 110) {
                    MessageBanner(
                        message = state.notice,
                        isError = false,
                        onRetry = { vm.dismissNotice() },
                        retryLabel = "Dismiss",
                    )
                }
                Spacer(Modifier.height(10.dp))
            }
            if (!state.config.hasSupabase) {
                GlassReveal(modifier = Modifier.fillMaxWidth(), delayMillis = 120) {
                    MessageBanner(
                        message = MSG_SUPABASE_NOT_CONFIGURED,
                        isError = false,
                        onRetry = { vm.navigate(RootScreen.Setup) },
                        retryLabel = "Open Setup",
                    )
                }
                Spacer(Modifier.height(10.dp))
            }
            GlassReveal(modifier = Modifier.fillMaxWidth(), delayMillis = 140) {
                GlassButton(
                    text = if (state.config.hasSupabase) "Account setup" else "Set up account sign-in",
                    icon = Icons.AutoMirrored.Rounded.ArrowForward,
                    onClick = { vm.navigate(RootScreen.Setup) },
                    variant = GlassButtonVariant.GHOST,
                    compact = true,
                    modifier = Modifier.fillMaxWidth(),
                )
            }
            Spacer(Modifier.height(14.dp))
            Text(
                "AAG Studios - AAG AI Maniac Builder",
                style = Type.label,
                color = c.mutedText.copy(alpha = 0.7f),
                textAlign = TextAlign.Center,
                modifier = Modifier.fillMaxWidth(),
            )
        }
    }

    @Composable
    fun FormContent(current: AuthMode) {
        val isSignUp = current == AuthMode.SIGN_UP
        val isForgot = current == AuthMode.FORGOT
        val actionBusy = busyMode == current
        val topEyebrow = when (current) {
            AuthMode.SIGN_IN -> "WELCOME BACK"
            AuthMode.SIGN_UP -> "NEW ACCOUNT"
            else -> "PASSWORD RESET"
        }
        val topTitle = when (current) {
            AuthMode.SIGN_IN -> "Sign in"
            AuthMode.SIGN_UP -> "Create account"
            else -> "Forgot password?"
        }
        val topSubtitle = when (current) {
            AuthMode.SIGN_IN -> "Your workspace follows your account"
            AuthMode.SIGN_UP -> "Keep your entries on every device"
            else -> "Get a secure reset link by email"
        }
        val cardTitle = when (current) {
            AuthMode.SIGN_IN -> "Sign in to Symposium"
            AuthMode.SIGN_UP -> "Start with an account"
            else -> "Send a reset link"
        }
        val cardSubtitle = when (current) {
            AuthMode.SIGN_IN -> "Use the email and password for your workspace."
            AuthMode.SIGN_UP -> "An account keeps your entries in your Supabase workspace on every device."
            else -> "Enter your account email. If it exists, Supabase sends a link to set a new password."
        }
        val retry = if (error != null && !busy) {
            { if (current == AuthMode.FORGOT) submitReset() else submitAuth() }
        } else {
            null
        }

        Column(
            modifier = Modifier
                .widthIn(max = maxWidth)
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 22.dp, vertical = 16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            GlassTopBar(
                eyebrow = topEyebrow,
                title = topTitle,
                subtitle = topSubtitle,
                onBack = { if (!busy) setMode(AuthMode.WELCOME) },
            )
            GlassCard(modifier = Modifier.fillMaxWidth(), strong = true) {
                GlassSectionHeader(
                    eyebrow = if (current == AuthMode.FORGOT) "ACCOUNT EMAIL" else "ACCOUNT",
                    title = cardTitle,
                    subtitle = cardSubtitle,
                )
                Spacer(Modifier.height(16.dp))
                if (isSignUp) {
                    GlassTextField(
                        label = "DISPLAY NAME",
                        value = displayName,
                        onValueChange = {
                            displayName = it
                            nameError = null
                            error = null
                        },
                        placeholder = "How the workspace greets you",
                        error = nameError,
                        enabled = !busy,
                        keyboardOptions = KeyboardOptions(imeAction = ImeAction.Next),
                    )
                    Spacer(Modifier.height(12.dp))
                }
                GlassTextField(
                    label = "EMAIL",
                    value = email,
                    onValueChange = {
                        email = it
                        emailError = null
                        error = null
                    },
                    placeholder = "you@example.com",
                    error = emailError,
                    enabled = !busy,
                    keyboardOptions = KeyboardOptions(
                        keyboardType = KeyboardType.Email,
                        imeAction = if (isForgot) ImeAction.Done else ImeAction.Next,
                    ),
                    keyboardActions = if (isForgot) {
                        KeyboardActions(onDone = { submitReset() })
                    } else {
                        KeyboardActions.Default
                    },
                )
                if (!isForgot) {
                    Spacer(Modifier.height(12.dp))
                    GlassTextField(
                        label = "PASSWORD",
                        value = password,
                        onValueChange = {
                            password = it
                            passwordError = null
                            error = null
                        },
                        placeholder = if (isSignUp) "At least 8 characters" else "Your password",
                        error = passwordError,
                        helper = if (isSignUp) "Use at least 8 characters." else null,
                        enabled = !busy,
                        visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
                        trailingIcon = if (showPassword) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility,
                        trailingContentDescription = if (showPassword) "Hide password" else "Show password",
                        onTrailingClick = { showPassword = !showPassword },
                        keyboardOptions = KeyboardOptions(
                            keyboardType = KeyboardType.Password,
                            imeAction = ImeAction.Done,
                        ),
                        keyboardActions = KeyboardActions(onDone = { submitAuth() }),
                    )
                    if (current == AuthMode.SIGN_IN) {
                        AuthTextLink(
                            text = "Forgot password?",
                            onClick = { setMode(AuthMode.FORGOT) },
                            enabled = !busy,
                            modifier = Modifier.align(Alignment.End),
                        )
                    }
                }
                Spacer(Modifier.height(16.dp))
                MessageBanner(message = notice, isError = false)
                if (notice != null) Spacer(Modifier.height(10.dp))
                MessageBanner(
                    message = error,
                    isError = true,
                    onRetry = retry,
                    retryLabel = "Try again",
                )
                if (error != null) Spacer(Modifier.height(10.dp))
                GlassButton(
                    text = when {
                        isForgot && actionBusy -> "Sending reset link…"
                        isForgot && notice != null -> "Send another link"
                        isForgot -> "Send reset link"
                        isSignUp && actionBusy -> "Creating account…"
                        isSignUp -> "Create account"
                        actionBusy -> "Signing in…"
                        else -> "Sign in"
                    },
                    onClick = { if (current == AuthMode.FORGOT) submitReset() else submitAuth() },
                    loading = actionBusy,
                    enabled = !busy,
                    variant = GlassButtonVariant.PRIMARY,
                    modifier = Modifier.fillMaxWidth(),
                )
                Spacer(Modifier.height(6.dp))
                when (current) {
                    AuthMode.SIGN_IN -> AuthTextLink(
                        text = "New here? Create account",
                        onClick = { setMode(AuthMode.SIGN_UP) },
                        enabled = !busy,
                        modifier = Modifier.align(Alignment.CenterHorizontally),
                    )
                    AuthMode.SIGN_UP -> AuthTextLink(
                        text = "Already have an account? Sign in",
                        onClick = { setMode(AuthMode.SIGN_IN) },
                        enabled = !busy,
                        modifier = Modifier.align(Alignment.CenterHorizontally),
                    )
                    AuthMode.FORGOT -> AuthTextLink(
                        text = "Back to sign in",
                        onClick = { setMode(AuthMode.SIGN_IN) },
                        enabled = !busy,
                        modifier = Modifier.align(Alignment.CenterHorizontally),
                    )
                    AuthMode.WELCOME -> Unit
                }
            }
            if (!isForgot) {
                AuthTextLink(
                    text = "Continue as guest instead",
                    onClick = { vm.continueAsGuest() },
                    enabled = !busy,
                    modifier = Modifier.align(Alignment.CenterHorizontally),
                )
            } else {
                Text(
                    "Guest mode needs no account and no network.",
                    style = Type.small,
                    color = c.mutedText,
                    textAlign = TextAlign.Center,
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 8.dp),
                )
            }
        }
    }

    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.TopCenter) {
        AnimatedContent(
            targetState = mode,
            transitionSpec = {
                val direction = if (targetState.ordinal > initialState.ordinal) 1 else -1
                (
                    slideInHorizontally(tween(320, easing = GlassMotion.EaseOut)) { width -> direction * (width / 10) } +
                        fadeIn(tween(240))
                    ).togetherWith(
                    slideOutHorizontally(tween(240)) { width -> -direction * (width / 12) } +
                        fadeOut(tween(180)),
                )
            },
            contentAlignment = Alignment.TopCenter,
            label = "authMode",
            modifier = Modifier.fillMaxSize(),
        ) { current ->
            when (current) {
                AuthMode.WELCOME -> WelcomeContent()
                else -> FormContent(current)
            }
        }
    }
}

@Composable
private fun AuthTextLink(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
) {
    val c = SymposiumTheme.colors
    val interaction = remember { MutableInteractionSource() }
    Text(
        text = text,
        style = Type.small.copy(fontWeight = FontWeight.Medium),
        color = if (enabled) c.accent else c.mutedText.copy(alpha = 0.5f),
        textAlign = TextAlign.Center,
        modifier = modifier
            .clip(GlassRadii.pill)
            .clickable(
                interactionSource = interaction,
                indication = ripple(color = c.accent.copy(alpha = 0.14f), bounded = true),
                enabled = enabled,
                role = Role.Button,
                onClick = onClick,
            )
            .padding(horizontal = 14.dp, vertical = 10.dp),
    )
}
