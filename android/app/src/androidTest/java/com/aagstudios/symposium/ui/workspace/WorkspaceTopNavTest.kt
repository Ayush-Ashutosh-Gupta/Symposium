package com.aagstudios.symposium.ui.workspace

import androidx.compose.foundation.layout.Box
import androidx.compose.ui.Modifier
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.test.core.app.ApplicationProvider
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsNotDisplayed
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.runtime.CompositionLocalProvider
import com.aagstudios.symposium.ui.RootScreen
import com.aagstudios.symposium.ui.RootUiState
import com.aagstudios.symposium.ui.SymposiumRootViewModel
import com.aagstudios.symposium.ui.components.AmbientBackground
import com.aagstudios.symposium.ui.components.LocalReduceMotion
import com.aagstudios.symposium.ui.theme.SymposiumThemeHost
import com.aagstudios.symposium.ui.theme.ThemePresets
import kotlinx.coroutines.flow.MutableStateFlow
import org.junit.Rule
import org.junit.Test

class WorkspaceTopNavTest {
    @get:Rule
    val composeTestRule = createComposeRule()

    @Test
    fun topNavChipsExistAndBottomBarGone() {
        val app = ApplicationProvider.getApplicationContext<android.app.Application>() as TestApplication? ?: TestApplication().also { }
        val vm = SymposiumRootViewModel(ApplicationProvider.getApplicationContext())
        val field = SymposiumRootViewModel::class.java.getDeclaredField("_state")
        field.isAccessible = true
        @Suppress("UNCHECKED_CAST")
        val flow = field.get(vm) as MutableStateFlow<RootUiState>
        flow.value = flow.value.copy(guest = true, themeId = "graphite-dark", stack = listOf(RootScreen.Workspace))
        vm.screenshotOnboardingSeen = true

        val preset = ThemePresets.byId("graphite-dark")
        composeTestRule.setContent {
            CompositionLocalProvider(LocalReduceMotion provides true) {
                SymposiumThemeHost(preset) {
                    Box(Modifier.fillMaxSize()) {
                        AmbientBackground(modifier = Modifier.fillMaxSize())
                        WorkspaceScreen(vm = vm)
                    }
                }
            }
        }

        listOf("Home", "Workspace", "Playground", "Profile", "Settings", "Setup").forEach { label ->
            composeTestRule.onNodeWithText(label).assertIsDisplayed()
        }
        composeTestRule.onNodeWithText("Chat").assertIsNotDisplayed()
    }
}