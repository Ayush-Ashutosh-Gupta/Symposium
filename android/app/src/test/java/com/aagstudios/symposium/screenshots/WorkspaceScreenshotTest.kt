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
import com.aagstudios.symposium.data.EntitySummary
import com.aagstudios.symposium.ui.RootScreen
import com.aagstudios.symposium.ui.RootUiState
import com.aagstudios.symposium.ui.components.AmbientBackground
import com.aagstudios.symposium.ui.theme.SymposiumThemeHost
import com.aagstudios.symposium.ui.theme.ThemePresets
import com.aagstudios.symposium.ui.SymposiumRootViewModel
import com.aagstudios.symposium.ui.components.LocalReduceMotion
import com.aagstudios.symposium.ui.workspace.WorkspaceScreen
import kotlinx.coroutines.flow.MutableStateFlow
import org.junit.After
import org.junit.BeforeClass
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TestName
import java.io.File

class WorkspaceScreenshotTest {
    private val runStart = System.currentTimeMillis()
    @get:Rule val testName = TestName()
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

    private fun seed(): List<EntitySummary> = listOf(
        EntitySummary("1", "observation", "First entry", "A short summary", "2026-01-01", "2026-01-01", null, false),
        EntitySummary("2", "observation", "Second entry", "Another summary", "2026-01-02", "2026-01-02", null, false),
        EntitySummary("3", "observation", "Third entry", "Yet another summary", "2026-01-03", "2026-01-03", null, false),
    )

    @Test
    fun workspace_empty() {
        val vm = vm()
        val preset = ThemePresets.byId("graphite-dark")
        paparazzi.snapshot(name = "workspace_empty") {
            CompositionLocalProvider(LocalReduceMotion provides true) {
                SymposiumThemeHost(preset) {
                    Box(Modifier.fillMaxSize()) {
                        AmbientBackground(modifier = Modifier.fillMaxSize())
                        WorkspaceScreen(vm = vm)
                    }
                }
            }
        }
    }

    @Test
    fun workspace_seeded() {
        val vm = vm()
        val preset = ThemePresets.byId("graphite-dark")
        paparazzi.snapshot(name = "workspace_seeded") {
            CompositionLocalProvider(LocalReduceMotion provides true) {
                SymposiumThemeHost(preset) {
                    Box(Modifier.fillMaxSize()) {
                        AmbientBackground(modifier = Modifier.fillMaxSize())
                        WorkspaceScreen(vm = vm, seededEntities = seed())
                    }
                }
            }
        }
    }

    @Test
    fun workspace_empty_light() {
        val vm = vm("porcelain-light")
        val preset = ThemePresets.byId("porcelain-light")
        paparazzi.snapshot(name = "workspace_empty_light") {
            CompositionLocalProvider(LocalReduceMotion provides true) {
                SymposiumThemeHost(preset) {
                    Box(Modifier.fillMaxSize()) {
                        AmbientBackground(modifier = Modifier.fillMaxSize())
                        WorkspaceScreen(vm = vm)
                    }
                }
            }
        }
    }

    @Test
    fun workspace_seeded_light() {
        val vm = vm("porcelain-light")
        val preset = ThemePresets.byId("porcelain-light")
        paparazzi.snapshot(name = "workspace_seeded_light") {
            CompositionLocalProvider(LocalReduceMotion provides true) {
                SymposiumThemeHost(preset) {
                    Box(Modifier.fillMaxSize()) {
                        AmbientBackground(modifier = Modifier.fillMaxSize())
                        WorkspaceScreen(vm = vm, seededEntities = seed())
                    }
                }
            }
        }
    }

}
