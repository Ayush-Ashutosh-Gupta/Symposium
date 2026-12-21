package com.aagstudios.symposium.screenshots

import android.app.Application
import android.content.Context
import androidx.compose.runtime.CompositionLocalProvider
import app.cash.paparazzi.DeviceConfig
import app.cash.paparazzi.Paparazzi
import com.android.resources.Density
import com.aagstudios.symposium.ui.SymposiumRootViewModel
import com.aagstudios.symposium.ui.components.DesignSystemGallery
import com.aagstudios.symposium.ui.components.LocalReduceMotion
import com.aagstudios.symposium.ui.theme.SymposiumThemeHost
import com.aagstudios.symposium.ui.theme.ThemePresets
import org.junit.Rule
import org.junit.Test

class DesignSystemScreenshotTest {
    @get:Rule
    val paparazzi = Paparazzi(
        deviceConfig = DeviceConfig(screenWidth = 720, screenHeight = 1600, density = Density.XHIGH),
    )

    @Test
    fun dark() {
        val preset = ThemePresets.byId("cobalt-dusk")
        paparazzi.snapshot(name = "design_system_phone_dark") {
            CompositionLocalProvider(LocalReduceMotion provides true) {
                SymposiumThemeHost(preset = preset) {
                    DesignSystemGallery()
                }
            }
        }
    }

    @Test
    fun light() {
        val preset = ThemePresets.byId("frost-glass")
        paparazzi.snapshot(name = "design_system_phone_light") {
            CompositionLocalProvider(LocalReduceMotion provides true) {
                SymposiumThemeHost(preset = preset) {
                    DesignSystemGallery()
                }
            }
        }
    }
}
