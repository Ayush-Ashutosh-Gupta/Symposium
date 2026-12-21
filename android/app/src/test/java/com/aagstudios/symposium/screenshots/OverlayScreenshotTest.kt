package com.aagstudios.symposium.screenshots

import android.app.Application
import android.content.Context
import androidx.compose.foundation.layout.Box
import androidx.compose.runtime.Composable
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import com.android.resources.Density
import app.cash.paparazzi.DeviceConfig
import app.cash.paparazzi.Paparazzi
import com.aagstudios.symposium.ui.RootScreen
import com.aagstudios.symposium.ui.RootUiState
import com.aagstudios.symposium.ui.SymposiumRootViewModel
import com.aagstudios.symposium.ui.auth.AuthMode
import com.aagstudios.symposium.ui.auth.AuthScreen
import com.aagstudios.symposium.ui.profile.OnboardingOverlay
import com.aagstudios.symposium.ui.profile.ProfileOverlay
import com.aagstudios.symposium.ui.profile.SettingsOverlay
import com.aagstudios.symposium.ui.profile.ThemePickerOverlay
import com.aagstudios.symposium.ui.theme.SymposiumThemeHost
import com.aagstudios.symposium.ui.theme.ThemePresets
import com.aagstudios.symposium.ui.components.AmbientBackground
import com.aagstudios.symposium.ui.components.LocalReduceMotion
import kotlinx.coroutines.flow.MutableStateFlow
import org.junit.Rule
import org.junit.Test

class TestApplication2 : Application() {
    fun attach(context: Context) = attachBaseContext(context)
}

class OverlayScreenshotTest {
    @get:Rule
    val paparazzi = Paparazzi(
        deviceConfig = DeviceConfig(screenWidth = 720, screenHeight = 1600, density = Density.XHIGH),
    )

    private fun viewModel(dark: Boolean): SymposiumRootViewModel {
        val app = TestApplication2()
        app.attach(paparazzi.context)
        val vm = SymposiumRootViewModel(app)
        val stateField = SymposiumRootViewModel::class.java.getDeclaredField("_state")
        stateField.isAccessible = true
        @Suppress("UNCHECKED_CAST")
        val flow = stateField.get(vm) as MutableStateFlow<RootUiState>
        flow.value = flow.value.copy(
            guest = true,
            themeId = if (dark) "cobalt-dusk" else "frost-glass",
            stack = listOf(RootScreen.Workspace),
        )
        vm.screenshotOnboardingSeen = true
        return vm
    }

    private fun run(name: String, dark: Boolean, content: @Composable (SymposiumRootViewModel) -> Unit) {
        paparazzi.unsafeUpdateConfig(DeviceConfig(screenWidth = 720, screenHeight = 1600, density = Density.XHIGH))
        val vm = viewModel(dark)
        val preset = ThemePresets.byId(if (dark) "cobalt-dusk" else "frost-glass")
        paparazzi.snapshot(name = name) {
            CompositionLocalProvider(LocalReduceMotion provides true) {
                SymposiumThemeHost(preset) {
                    Box(Modifier.fillMaxSize()) {
                        AmbientBackground(modifier = Modifier.fillMaxSize())
                        content(vm)
                    }
                }
            }
        }
    }

    @Test
    fun profilePhoneDark() = run("profile_phone_dark", true) { vm ->
        ProfileOverlay(vm, onClose = {}, onOpenSetup = {}, onOpenAuth = {}, onOpenSettings = {}, displayName = "Ayush")
    }

    @Test
    fun settingsPhoneDark() = run("settings_phone_dark", true) { vm ->
        SettingsOverlay(vm, currentThemeId = vm.state.value.themeId, currentPattern = vm.state.value.patternId, onPickTheme = {}, onPickPattern = {}, onClose = {})
    }

    @Test
    fun themePickerPhoneDark() = run("theme_picker_phone_dark", true) { vm ->
        ThemePickerOverlay(currentId = vm.state.value.themeId, currentPattern = vm.state.value.patternId, onPick = {}, onPickPattern = {}, onClose = {})
    }

    @Test
    fun onboardingPhoneDark() = run("onboarding_phone_dark", true) { vm ->
        OnboardingOverlay(vm, onFinish = {})
    }

    @Test
    fun welcomePhoneDark() = run("welcome_phone_dark", true) { vm ->
        AuthScreen(vm, initialMode = AuthMode.WELCOME)
    }

    @Test
    fun forgotPasswordPhoneDark() = run("forgot_password_phone_dark", true) { vm ->
        AuthScreen(vm, initialMode = AuthMode.FORGOT)
    }

    @Test
    fun profilePhoneLight() = run("profile_phone_light", false) { vm ->
        ProfileOverlay(vm, onClose = {}, onOpenSetup = {}, onOpenAuth = {}, onOpenSettings = {}, displayName = "Ayush")
    }

    @Test
    fun settingsPhoneLight() = run("settings_phone_light", false) { vm ->
        SettingsOverlay(vm, currentThemeId = vm.state.value.themeId, currentPattern = vm.state.value.patternId, onPickTheme = {}, onPickPattern = {}, onClose = {})
    }

    @Test
    fun themePickerPhoneLight() = run("theme_picker_phone_light", false) { vm ->
        ThemePickerOverlay(currentId = vm.state.value.themeId, currentPattern = vm.state.value.patternId, onPick = {}, onPickPattern = {}, onClose = {})
    }

    @Test
    fun onboardingPhoneLight() = run("onboarding_phone_light", false) { vm ->
        OnboardingOverlay(vm, onFinish = {})
    }

    @Test
    fun forgotPasswordPhoneLight() = run("forgot_password_phone_light", false) { vm ->
        AuthScreen(vm, initialMode = AuthMode.FORGOT)
    }
}