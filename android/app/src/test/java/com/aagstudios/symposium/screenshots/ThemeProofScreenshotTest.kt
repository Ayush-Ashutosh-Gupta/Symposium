package com.aagstudios.symposium.screenshots

import android.app.Application
import android.content.Context
import androidx.compose.runtime.CompositionLocalProvider
import com.android.resources.Density
import app.cash.paparazzi.DeviceConfig
import app.cash.paparazzi.Paparazzi
import com.aagstudios.symposium.ui.RootScreen
import com.aagstudios.symposium.ui.RootUiState
import com.aagstudios.symposium.ui.SymposiumRoot
import com.aagstudios.symposium.ui.SymposiumRootViewModel
import com.aagstudios.symposium.ui.components.LocalReduceMotion
import kotlinx.coroutines.flow.MutableStateFlow
import org.junit.Rule
import org.junit.Test

class ThemeProofScreenshotTest {
    @get:Rule
    val paparazzi = Paparazzi(deviceConfig = DeviceConfig(screenWidth = 720, screenHeight = 1600, density = Density.XHIGH))

    private fun vm(themeId: String): SymposiumRootViewModel {
        val app = TestApplication()
        app.attach(paparazzi.context)
        val vm = SymposiumRootViewModel(app)
        val field = SymposiumRootViewModel::class.java.getDeclaredField("_state")
        field.isAccessible = true
        @Suppress("UNCHECKED_CAST")
        val flow = field.get(vm) as MutableStateFlow<RootUiState>
        flow.value = flow.value.copy(guest = true, themeId = themeId, stack = listOf(RootScreen.Workspace))
        vm.screenshotOnboardingSeen = true
        return vm
    }

    private fun shot(name: String, themeId: String) {
        paparazzi.snapshot(name = name) {
            CompositionLocalProvider(LocalReduceMotion provides true) {
                SymposiumRoot(vm(themeId))
            }
        }
    }

    @Test
    fun workspaceCobalt() = shot("workspace_theme_cobalt", "cobalt-dusk")

    @Test
    fun workspaceSlate() = shot("workspace_theme_slate", "slate-teal")

    @Test
    fun workspaceRose() = shot("workspace_theme_rose", "rose-quartz")
}