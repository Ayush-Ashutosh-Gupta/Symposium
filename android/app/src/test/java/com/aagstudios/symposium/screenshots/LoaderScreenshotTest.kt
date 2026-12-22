package com.aagstudios.symposium.screenshots

import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import com.android.resources.Density
import app.cash.paparazzi.DeviceConfig
import app.cash.paparazzi.Paparazzi
import com.aagstudios.symposium.ui.components.AmbientBackground
import com.aagstudios.symposium.ui.components.LoadingOverlay
import com.aagstudios.symposium.ui.components.LocalReduceMotion
import com.aagstudios.symposium.ui.theme.SymposiumThemeHost
import com.aagstudios.symposium.ui.theme.ThemePresets
import org.junit.Rule
import org.junit.Test

class LoaderScreenshotTest {
    @get:Rule
    val paparazzi = Paparazzi(deviceConfig = DeviceConfig(screenWidth = 780, screenHeight = 1600, density = Density.XHIGH))

    @Test
    fun loaderDark() {
        val preset = ThemePresets.byId("graphite-dark")
        paparazzi.snapshot(name = "loader_dark") {
            CompositionLocalProvider(LocalReduceMotion provides true) {
                SymposiumThemeHost(preset) {
                    Box(Modifier.fillMaxSize()) {
                        AmbientBackground(modifier = Modifier.fillMaxSize())
                        LoadingOverlay(visible = true, freezeProgress = 0.8f)
                    }
                }
            }
        }
    }

    @Test
    fun loaderLight() {
        val preset = ThemePresets.byId("porcelain-light")
        paparazzi.snapshot(name = "loader_light") {
            CompositionLocalProvider(LocalReduceMotion provides true) {
                SymposiumThemeHost(preset) {
                    Box(Modifier.fillMaxSize()) {
                        AmbientBackground(modifier = Modifier.fillMaxSize())
                        LoadingOverlay(visible = true, freezeProgress = 0.8f)
                    }
                }
            }
        }
    }
}
