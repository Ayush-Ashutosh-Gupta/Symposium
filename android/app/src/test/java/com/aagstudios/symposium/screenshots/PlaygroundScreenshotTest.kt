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
import com.aagstudios.symposium.ui.playground.PlaygroundScreen
import com.aagstudios.symposium.ui.theme.SymposiumThemeHost
import com.aagstudios.symposium.ui.theme.ThemePresets
import kotlinx.coroutines.flow.MutableStateFlow
import org.junit.Rule
import org.junit.Test

class PlaygroundScreenshotTest {
    @get:Rule
    val paparazzi = Paparazzi(deviceConfig = DeviceConfig(screenWidth = 780, screenHeight = 1600, density = Density.XHIGH))

    private fun vm(theme: String): SymposiumRootViewModel {
        val app = TestApplication()
        app.attach(paparazzi.context)
        val vm = SymposiumRootViewModel(app)
        val field = SymposiumRootViewModel::class.java.getDeclaredField("_state")
        field.isAccessible = true
        @Suppress("UNCHECKED_CAST")
        val flow = field.get(vm) as MutableStateFlow<RootUiState>
        flow.value = flow.value.copy(guest = true, themeId = theme, stack = listOf(RootScreen.Playground))
        vm.screenshotOnboardingSeen = true
        return vm
    }

    @Test
    fun playgroundDark() {
        val vm = vm("graphite-dark")
        val preset = ThemePresets.byId("graphite-dark")
        paparazzi.snapshot(name = "playground_dark") {
            CompositionLocalProvider(LocalReduceMotion provides true) {
                SymposiumThemeHost(preset) {
                    Box(Modifier.fillMaxSize()) {
                        AmbientBackground(modifier = Modifier.fillMaxSize())
                        PlaygroundScreen(vm = vm)
                    }
                }
            }
        }
    }

    @Test
    fun playgroundLight() {
        val vm = vm("porcelain-light")
        val preset = ThemePresets.byId("porcelain-light")
        paparazzi.snapshot(name = "playground_light") {
            CompositionLocalProvider(LocalReduceMotion provides true) {
                SymposiumThemeHost(preset) {
                    Box(Modifier.fillMaxSize()) {
                        AmbientBackground(modifier = Modifier.fillMaxSize())
                        PlaygroundScreen(vm = vm)
                    }
                }
            }
        }
    }
}
