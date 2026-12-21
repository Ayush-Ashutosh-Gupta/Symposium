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

class TestApplication : Application() {
    fun attach(context: Context) = attachBaseContext(context)
}

class SymposiumScreenshotTest {
    @get:Rule
    val paparazzi = Paparazzi(
        deviceConfig = DeviceConfig(screenWidth = 720, screenHeight = 1600, density = Density.XHIGH),
    )

    private fun viewModel(screen: RootScreen, dark: Boolean): SymposiumRootViewModel {
        val app = TestApplication()
        app.attach(paparazzi.context)
        val vm = SymposiumRootViewModel(app)
        val stateField = SymposiumRootViewModel::class.java.getDeclaredField("_state")
        stateField.isAccessible = true
        @Suppress("UNCHECKED_CAST")
        val flow = stateField.get(vm) as MutableStateFlow<RootUiState>
        flow.value = flow.value.copy(
            guest = true,
            themeId = if (dark) "cobalt-dusk" else "frost-glass",
            stack = listOf(screen),
        )
        vm.screenshotOnboardingSeen = true
        return vm
    }

    private fun runScreen(name: String, screen: RootScreen, dark: Boolean, width: Int, height: Int) {
        paparazzi.unsafeUpdateConfig(
            DeviceConfig(screenWidth = width, screenHeight = height, density = Density.XHIGH),
        )
        val vm = viewModel(screen, dark)
        paparazzi.snapshot(name = name) {
            CompositionLocalProvider(LocalReduceMotion provides true) {
                SymposiumRoot(vm)
            }
        }
    }

    private val screens = listOf(
        "auth" to RootScreen.Auth,
        "workspace" to RootScreen.Workspace,
        "newobs" to RootScreen.NewObservation,
        "playground" to RootScreen.Playground,
        "guide" to RootScreen.Guide,
        "helper" to RootScreen.Helper,
        "detail" to RootScreen.Detail("missing"),
    )

    @Test
    fun phoneDark() {
        screens.forEach { (name, screen) ->
            runScreen("${name}_phone_dark", screen, true, 720, 1600)
        }
    }

    @Test
    fun phoneLight() {
        screens.forEach { (name, screen) ->
            runScreen("${name}_phone_light", screen, false, 720, 1600)
        }
    }

    @Test
    fun tabletDark() {
        screens.forEach { (name, screen) ->
            runScreen("${name}_tablet_dark", screen, true, 1600, 2560)
        }
    }

    @Test
    fun tabletLight() {
        screens.forEach { (name, screen) ->
            runScreen("${name}_tablet_light", screen, false, 1600, 2560)
        }
    }
}