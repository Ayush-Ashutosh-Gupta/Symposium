package com.aagstudios.symposium.domain

/** Layout class for the current device, in line with the website device classes. */
enum class DeviceClass { PHONE, TABLET, DESKTOP }

/**
 * Pure sizing rules, so they can be tested without Android.
 *
 * Phones use one column. Tablets use wide layouts with more padding. Laptop
 * and PC windows (desktop UI mode, a fine pointer, or a large smallest width)
 * use the widest layout and the full patterned background.
 */
object DeviceRules {
    const val TABLET_MIN_WIDTH_DP = 600
    const val DESKTOP_MIN_WIDTH_DP = 840

    fun classify(
        widthDp: Int,
        smallestWidthDp: Int,
        isDeskUi: Boolean,
        hasPointer: Boolean,
    ): DeviceClass {
        if (isDeskUi || smallestWidthDp >= DESKTOP_MIN_WIDTH_DP) return DeviceClass.DESKTOP
        if (hasPointer && smallestWidthDp >= TABLET_MIN_WIDTH_DP) return DeviceClass.DESKTOP
        if (smallestWidthDp >= TABLET_MIN_WIDTH_DP) return DeviceClass.TABLET
        return DeviceClass.PHONE
    }

    fun horizontalPaddingDp(device: DeviceClass): Int = when (device) {
        DeviceClass.PHONE -> 18
        DeviceClass.TABLET -> 28
        DeviceClass.DESKTOP -> 40
    }

    fun maxContentWidthDp(device: DeviceClass): Int = when (device) {
        DeviceClass.PHONE -> 720
        DeviceClass.TABLET -> 900
        DeviceClass.DESKTOP -> 1152
    }

    fun isWide(device: DeviceClass): Boolean = device != DeviceClass.PHONE
}
