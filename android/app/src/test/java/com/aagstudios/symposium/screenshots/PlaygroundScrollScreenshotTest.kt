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
import com.aagstudios.symposium.ui.theme.SymposiumThemeHost
import com.aagstudios.symposium.ui.theme.ThemePresets
import com.aagstudios.symposium.ui.playground.PlaygroundScreen
import kotlinx.coroutines.flow.MutableStateFlow
import org.junit.After
import org.junit.Rule
import org.junit.Test
import java.io.File

class PlaygroundScrollScreenshotTest {
    private val runStart = System.currentTimeMillis()
    @get:Rule
    val paparazzi = Paparazzi(deviceConfig = DeviceConfig(screenWidth = 720, screenHeight = 1600, density = Density.XHIGH))

    @Test
    fun playgroundScrolledToBottom() {
        val app = TestApplication()
        app.attach(paparazzi.context)
        val vm = SymposiumRootViewModel(app)
        val field = SymposiumRootViewModel::class.java.getDeclaredField("_state")
        field.isAccessible = true
        @Suppress("UNCHECKED_CAST")
        val flow = field.get(vm) as MutableStateFlow<RootUiState>
        flow.value = flow.value.copy(guest = true, themeId = "cobalt-dusk", stack = listOf(RootScreen.Playground))
        vm.screenshotOnboardingSeen = true
        val preset = ThemePresets.byId("cobalt-dusk")
        paparazzi.snapshot(name = "playground_scrolled_bottom") {
            CompositionLocalProvider(LocalReduceMotion provides true) {
                SymposiumThemeHost(preset) {
                    Box(Modifier.fillMaxSize()) {
                        AmbientBackground(modifier = Modifier.fillMaxSize())
                        PlaygroundScreen(vm = vm, scrollToBottom = true)
                    }
                }
            }
        }
    }

    @After
    fun assertFreshRenders() {
        val dir = File("src/test/snapshots/images")
        val files = dir.listFiles()?.filter { it.name.startsWith("com.aagstudios.symposium.screenshots_PlaygroundScrollScreenshotTest") } ?: emptyList()
        org.junit.Assert.assertTrue("No screenshot files found", files.isNotEmpty())
        val isRecord = System.getProperty("paparazzi.record") == "true"
        if (isRecord) {
            val stale = files.filter { it.lastModified() < runStart }
            org.junit.Assert.assertTrue("Stale screenshot files: ${stale.map { it.name }}", stale.isEmpty())
        }
    }
}