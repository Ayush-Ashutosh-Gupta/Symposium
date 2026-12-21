package com.aagstudios.symposium.screenshots

import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import com.android.resources.Density
import app.cash.paparazzi.DeviceConfig
import app.cash.paparazzi.Paparazzi
import com.aagstudios.symposium.data.EntityRecord
import com.aagstudios.symposium.ui.RootScreen
import com.aagstudios.symposium.ui.RootUiState
import com.aagstudios.symposium.ui.components.AmbientBackground
import com.aagstudios.symposium.ui.theme.SymposiumThemeHost
import com.aagstudios.symposium.ui.theme.ThemePresets
import com.aagstudios.symposium.ui.SymposiumRootViewModel
import com.aagstudios.symposium.ui.components.LocalReduceMotion
import com.aagstudios.symposium.ui.detail.DetailScreen
import kotlinx.coroutines.flow.MutableStateFlow
import org.junit.Rule
import org.junit.Test

class DetailScreenshotTest {
    @get:Rule
    val paparazzi = Paparazzi(deviceConfig = DeviceConfig(screenWidth = 720, screenHeight = 1600, density = Density.XHIGH))

    private fun vm(theme: String = "graphite-dark"): SymposiumRootViewModel {
        val app = TestApplication()
        app.attach(paparazzi.context)
        val vm = SymposiumRootViewModel(app)
        val field = SymposiumRootViewModel::class.java.getDeclaredField("_state")
        field.isAccessible = true
        @Suppress("UNCHECKED_CAST")
        val flow = field.get(vm) as MutableStateFlow<RootUiState>
        flow.value = flow.value.copy(guest = true, themeId = theme, stack = listOf(RootScreen.Workspace))
        vm.screenshotOnboardingSeen = true
        return vm
    }

    private fun record() = EntityRecord(
        id = "1",
        entityType = "observation",
        title = "Pneumatic tyres: Dunlop's air-filled answer, 1888",
        summary = "John Boyd Dunlop wrapped an air tube in canvas.",
        contentJson = "{\"stage1\":{\"hook\":\"John Boyd Dunlop wrapped an air tube in canvas and cloth for his son's tricycle.\",\"centralQuestion\":\"How did air-filled tyres change cycling?\",\"questions\":[\"What was the problem?\"],\"initialUnderstanding\":\"Filled tyres soaked up bumps.\",\"reasonsToInvestigate\":[\"Racing performance\"]},\"stage2\":null}",
        createdAt = "2026-01-01",
        updatedAt = "2026-01-01",
        revealedAt = null,
        hasStage2 = true,
    )

    @Test
    fun detail_dark() {
        val vm = vm()
        val preset = ThemePresets.byId("graphite-dark")
        paparazzi.snapshot(name = "detail_dark") {
            CompositionLocalProvider(LocalReduceMotion provides true) {
                SymposiumThemeHost(preset) {
                    Box(Modifier.fillMaxSize()) {
                        AmbientBackground(modifier = Modifier.fillMaxSize())
                        DetailScreen(vm = vm, entityId = "1", seededRecord = record())
                    }
                }
            }
        }
    }

    @Test
    fun detail_light() {
        val vm = vm("porcelain-light")
        val preset = ThemePresets.byId("porcelain-light")
        paparazzi.snapshot(name = "detail_light") {
            CompositionLocalProvider(LocalReduceMotion provides true) {
                SymposiumThemeHost(preset) {
                    Box(Modifier.fillMaxSize()) {
                        AmbientBackground(modifier = Modifier.fillMaxSize())
                        DetailScreen(vm = vm, entityId = "1", seededRecord = record())
                    }
                }
            }
        }
    }
}
