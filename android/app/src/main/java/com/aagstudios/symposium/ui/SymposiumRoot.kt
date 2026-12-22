package com.aagstudios.symposium.ui

import android.app.Activity
import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.SizeTransform
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.State
import androidx.compose.runtime.getValue
import androidx.compose.runtime.setValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import android.os.Build
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.draw.blur
import androidx.compose.ui.graphics.layer.GraphicsLayer
import androidx.compose.ui.graphics.rememberGraphicsLayer
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.unit.dp
import androidx.core.view.WindowCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.aagstudios.symposium.domain.BackgroundStyles
import com.aagstudios.symposium.ui.auth.AuthScreen
import com.aagstudios.symposium.ui.chat.GuideChatScreen
import com.aagstudios.symposium.ui.chat.ChatScreen
import com.aagstudios.symposium.ui.chat.HelperChatScreen
import com.aagstudios.symposium.ui.components.AmbientBackground
import com.aagstudios.symposium.ui.components.LiquidBottomBar
import com.aagstudios.symposium.ui.components.LiquidBubbles
import com.aagstudios.symposium.ui.components.LocalBackdropLayer
import com.aagstudios.symposium.ui.components.LocalBackdropSize
import com.aagstudios.symposium.ui.components.LocalDeviceClass
import com.aagstudios.symposium.ui.components.rememberDeviceClass
import com.aagstudios.symposium.ui.detail.DetailScreen
import com.aagstudios.symposium.ui.newentry.NewObservationScreen
import com.aagstudios.symposium.ui.playground.PlaygroundScreen
import com.aagstudios.symposium.ui.profile.ProfileScreen
import com.aagstudios.symposium.ui.profile.SettingsScreen
import com.aagstudios.symposium.ui.profile.ThemePickerScreen
import com.aagstudios.symposium.ui.setup.SetupScreen
import com.aagstudios.symposium.ui.theme.GlassMotion
import com.aagstudios.symposium.ui.theme.SymposiumTheme
import com.aagstudios.symposium.ui.theme.SymposiumThemeHost
import com.aagstudios.symposium.ui.theme.ThemePresets
import com.aagstudios.symposium.ui.workspace.WorkspaceScreen
import kotlinx.coroutines.flow.StateFlow

/** Collects a StateFlow only while the screen is visible, so background work is not wasted. */
@Composable
fun <T> StateFlow<T>.collectAsStateSafe(): State<T> = collectAsStateWithLifecycle()

@Composable
fun SymposiumRoot(vm: SymposiumRootViewModel = viewModel()) {
    val state by vm.state.collectAsStateSafe()
    val preset = remember(state.themeId) { ThemePresets.byId(state.themeId) }
    val pattern = remember(state.patternId) { BackgroundStyles.byId(state.patternId) }
    val deviceClass = rememberDeviceClass()

    BackHandler(enabled = state.stack.size > 1) { vm.back() }

    // Status bar and navigation bar icons follow the theme, so light themes
    // never show white icons on a pale bar.
    val view = LocalView.current
    SideEffect {
        val window = (view.context as? Activity)?.window ?: return@SideEffect
        val controller = WindowCompat.getInsetsController(window, view)
        controller.isAppearanceLightStatusBars = !preset.isDark
        controller.isAppearanceLightNavigationBars = !preset.isDark
    }

    val backdropLayer = rememberGraphicsLayer()
    var backdropSize by remember { mutableStateOf(IntSize.Zero) }
    CompositionLocalProvider(
        LocalDeviceClass provides deviceClass,
        LocalBackdropLayer provides backdropLayer,
        LocalBackdropSize provides backdropSize,
    ) {
        SymposiumThemeHost(preset) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(SymposiumTheme.colors.background),
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .drawWithContent {
                            backdropLayer.record { this@drawWithContent.drawContent() }
                            this@drawWithContent.drawContent()
                        }
                        .then(if (Build.VERSION.SDK_INT >= 31) Modifier.blur(12.dp) else Modifier)
                        .onSizeChanged { backdropSize = it },
                ) {
                    AmbientBackground(
                        modifier = Modifier.fillMaxSize(),
                        deviceClass = deviceClass,
                        pattern = pattern,
                    )
                    LiquidBubbles(modifier = Modifier.fillMaxSize())
                }
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .safeDrawingPadding()
                        .imePadding(),
                ) {
                    AnimatedContent(
                        targetState = state.current,
                        transitionSpec = {
                            (
                                fadeIn(spring(dampingRatio = 0.8f, stiffness = 320f)) +
                                    slideInHorizontally(
                                        animationSpec = spring(dampingRatio = 0.8f, stiffness = 300f),
                                        initialOffsetX = { width -> width / 18 },
                                    )
                                ) togetherWith (
                                fadeOut(spring(dampingRatio = 0.8f, stiffness = 400f)) +
                                    slideOutHorizontally(
                                        animationSpec = spring(dampingRatio = 0.8f, stiffness = 400f),
                                        targetOffsetX = { width -> -width / 26 },
                                    )
                                ) using SizeTransform(clip = false)
                        },
                        label = "screen",
                    ) { screen ->
                        when (screen) {
                            is RootScreen.Setup -> SetupScreen(vm = vm, canGoBack = state.stack.size > 1)
                            is RootScreen.Auth -> AuthScreen(vm = vm)
                            is RootScreen.Workspace -> WorkspaceScreen(vm = vm)
                            is RootScreen.NewObservation -> NewObservationScreen(vm = vm)
                            is RootScreen.Playground -> PlaygroundScreen(vm = vm)
                            is RootScreen.Profile -> ProfileScreen(vm = vm)
                            is RootScreen.Settings -> SettingsScreen(vm = vm)
                            is RootScreen.ThemePicker -> ThemePickerScreen(vm = vm)
                            is RootScreen.Guide -> GuideChatScreen(vm = vm)
                            is RootScreen.Helper -> HelperChatScreen(vm = vm)
                            is RootScreen.Chat -> ChatScreen(vm = vm)
                            is RootScreen.Detail -> DetailScreen(vm = vm, entityId = screen.entityId)
                        }
                    }
                    val showBar = state.current is RootScreen.Playground
                    if (showBar) {
                        val selected = when (state.current) {
                            is RootScreen.Workspace -> 0
                            is RootScreen.Playground -> 1
                            is RootScreen.Guide -> 2
                            is RootScreen.Helper -> 2
                            else -> 0
                        }
                        LiquidBottomBar(
                            selectedIndex = selected,
                            onSelect = { index ->
                                when (index) {
                                    0 -> vm.navigate(RootScreen.Workspace)
                                    1 -> vm.navigate(RootScreen.Playground)
                                    2 -> vm.navigate(RootScreen.Guide)
                                    3 -> vm.navigate(RootScreen.Workspace)
                                }
                            },
                            modifier = Modifier.align(Alignment.BottomCenter),
                        )
                    }
                }
            }
        }
    }
}
