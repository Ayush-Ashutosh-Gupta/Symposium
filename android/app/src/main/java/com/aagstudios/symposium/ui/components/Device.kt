package com.aagstudios.symposium.ui.components

import android.content.Context
import android.content.res.Configuration
import android.hardware.input.InputManager
import android.view.InputDevice
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.aagstudios.symposium.domain.DeviceClass
import com.aagstudios.symposium.domain.DeviceRules

/** Provided at the root so every screen can size itself for the device. */
val LocalDeviceClass = staticCompositionLocalOf { DeviceClass.PHONE }

data class PageMetrics(
    val device: DeviceClass,
    val padding: Dp,
    val maxWidth: Dp,
) {
    val wide: Boolean get() = DeviceRules.isWide(device)
}

@Composable
fun rememberPageMetrics(): PageMetrics {
    val device = LocalDeviceClass.current
    return remember(device) {
        PageMetrics(
            device = device,
            padding = DeviceRules.horizontalPaddingDp(device).dp,
            maxWidth = DeviceRules.maxContentWidthDp(device).dp,
        )
    }
}

/** Reads the Android configuration once per change and maps it to a device class. */
@Composable
fun rememberDeviceClass(): DeviceClass {
    val context = LocalContext.current
    val config = LocalConfiguration.current
    val hasPointer = remember(context) { hasFinePointer(context) }
    val isDeskUi = (config.uiMode and Configuration.UI_MODE_TYPE_MASK) == Configuration.UI_MODE_TYPE_DESK
    return remember(config.screenWidthDp, config.smallestScreenWidthDp, isDeskUi, hasPointer) {
        DeviceRules.classify(
            widthDp = config.screenWidthDp,
            smallestWidthDp = config.smallestScreenWidthDp,
            isDeskUi = isDeskUi,
            hasPointer = hasPointer,
        )
    }
}

private fun hasFinePointer(context: Context): Boolean = try {
    val input = context.getSystemService(Context.INPUT_SERVICE) as? InputManager
    input?.inputDeviceIds?.any { id ->
        val device = input.getInputDevice(id)
        ((device?.sources ?: 0) and InputDevice.SOURCE_MOUSE) == InputDevice.SOURCE_MOUSE
    } == true
} catch (_: Throwable) {
    false
}
