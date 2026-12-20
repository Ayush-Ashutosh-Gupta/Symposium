package com.aagstudios.symposium.ui

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.State
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.aagstudios.symposium.ui.auth.AuthScreen
import com.aagstudios.symposium.ui.chat.GuideChatScreen
import com.aagstudios.symposium.ui.chat.HelperChatScreen
import com.aagstudios.symposium.ui.components.AmbientBackground
import com.aagstudios.symposium.ui.detail.DetailScreen
import com.aagstudios.symposium.ui.newentry.NewObservationScreen
import com.aagstudios.symposium.ui.playground.PlaygroundScreen
import com.aagstudios.symposium.ui.setup.SetupScreen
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

    BackHandler(enabled = state.stack.size > 1) { vm.back() }

    SymposiumThemeHost(preset) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(SymposiumTheme.colors.background),
        ) {
            AmbientBackground(modifier = Modifier.fillMaxSize())
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .safeDrawingPadding()
                    .imePadding(),
            ) {
                AnimatedContent(
                    targetState = state.current,
                    transitionSpec = {
                        fadeIn(tween(220)) togetherWith fadeOut(tween(140))
                    },
                    label = "screen",
                ) { screen ->
                    when (screen) {
                        is RootScreen.Setup -> SetupScreen(vm = vm, canGoBack = state.stack.size > 1)
                        is RootScreen.Auth -> AuthScreen(vm = vm)
                        is RootScreen.Workspace -> WorkspaceScreen(vm = vm)
                        is RootScreen.NewObservation -> NewObservationScreen(vm = vm)
                        is RootScreen.Playground -> PlaygroundScreen(vm = vm)
                        is RootScreen.Guide -> GuideChatScreen(vm = vm)
                        is RootScreen.Helper -> HelperChatScreen(vm = vm)
                        is RootScreen.Detail -> DetailScreen(vm = vm, entityId = screen.entityId)
                    }
                }
            }
        }
    }
}
