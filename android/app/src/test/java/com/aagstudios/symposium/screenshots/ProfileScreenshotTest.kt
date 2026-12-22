package com.aagstudios.symposium.screenshots

import android.app.Application
import android.content.Context
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import com.android.resources.Density
import app.cash.paparazzi.DeviceConfig
import app.cash.paparazzi.Paparazzi
import com.aagstudios.symposium.ui.RootScreen
import com.aagstudios.symposium.ui.RootUiState
import com.aagstudios.symposium.ui.SymposiumRootViewModel
import com.aagstudios.symposium.ui.components.AmbientBackground
import com.aagstudios.symposium.ui.components.LocalReduceMotion
import com.aagstudios.symposium.ui.profile.ProfileOverlay
import com.aagstudios.symposium.ui.theme.SymposiumThemeHost
import com.aagstudios.symposium.ui.theme.ThemePresets
import kotlinx.coroutines.flow.MutableStateFlow
import org.junit.Rule
import org.junit.Test

class ProfileScreenshotTest {
    @get:Rule
    val paparazzi = Paparazzi(deviceConfig = DeviceConfig(screenWidth = 780, screenHeight = 1600, density = Density.XHIGH))

    private fun viewModel(dark: Boolean): SymposiumRootViewModel {
        val app = TestApplication2()
        app.attach(paparazzi.context)
        val vm = SymposiumRootViewModel(app)
        val stateField = SymposiumRootViewModel::class.java.getDeclaredField("_state")
        stateField.isAccessible = true
        @Suppress("UNCHECKED_CAST")
        val flow = stateField.get(vm) as MutableStateFlow<RootUiState>
        flow.value = flow.value.copy(guest = true, themeId = if (dark) "graphite-dark" else "porcelain-light", stack = listOf(RootScreen.Workspace))
        vm.screenshotOnboardingSeen = true
        return vm
    }

    @Test
    fun profileDark() {
        val vm = viewModel(true)
        val preset = ThemePresets.byId("graphite-dark")
        paparazzi.snapshot(name = "profile_dark") {
            CompositionLocalProvider(LocalReduceMotion provides true) {
                SymposiumThemeHost(preset) {
                    Box(Modifier.fillMaxSize()) {
                        AmbientBackground(modifier = Modifier.fillMaxSize())
                        ProfileOverlay(vm, onClose = {}, onOpenSetup = {}, onOpenAuth = {}, onOpenSettings = {}, displayName = "Ayush")
                    }
                }
            }
        }
    }

    @Test
    fun profileLight() {
        val vm = viewModel(false)
        val preset = ThemePresets.byId("porcelain-light")
        paparazzi.snapshot(name = "profile_light") {
            CompositionLocalProvider(LocalReduceMotion provides true) {
                SymposiumThemeHost(preset) {
                    Box(Modifier.fillMaxSize()) {
                        AmbientBackground(modifier = Modifier.fillMaxSize())
                        ProfileOverlay(vm, onClose = {}, onOpenSetup = {}, onOpenAuth = {}, onOpenSettings = {}, displayName = "Ayush")
                    }
                }
            }
        }
    }
}
