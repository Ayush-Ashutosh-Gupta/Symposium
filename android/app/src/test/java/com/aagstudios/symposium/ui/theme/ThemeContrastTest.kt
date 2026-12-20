package com.aagstudios.symposium.ui.theme

import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.pow

/** Checks that all 12 themes stay readable, using the WCAG contrast ratio. */
class ThemeContrastTest {
    private fun luminance(argb: Int): Double {
        fun channel(value: Int): Double {
            val s = value / 255.0
            return if (s <= 0.03928) s / 12.92 else ((s + 0.055) / 1.055).pow(2.4)
        }
        val r = channel((argb shr 16) and 0xFF)
        val g = channel((argb shr 8) and 0xFF)
        val b = channel(argb and 0xFF)
        return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }

    private fun contrast(a: String, b: String): Double {
        val la = luminance(Oklch.toArgb(a))
        val lb = luminance(Oklch.toArgb(b))
        val light = maxOf(la, lb)
        val dark = minOf(la, lb)
        return (light + 0.05) / (dark + 0.05)
    }

    @Test
    fun everyThemeHasReadableTextOnBackgroundAndSurface() {
        for (preset in ThemePresets.all) {
            val t = preset.tokens
            val body = contrast(t.text, t.background)
            val muted = contrast(t.mutedText, t.background)
            val onSurface = contrast(t.text, t.surface)
            val mutedOnSurface = contrast(t.mutedText, t.surface)
            val accentButton = contrast(t.background, t.accent)
            assertTrue("${preset.id} body text contrast $body", body >= 7.0)
            assertTrue("${preset.id} muted text contrast $muted", muted >= 4.5)
            assertTrue("${preset.id} surface text contrast $onSurface", onSurface >= 7.0)
            assertTrue("${preset.id} muted surface text contrast $mutedOnSurface", mutedOnSurface >= 4.5)
            assertTrue("${preset.id} accent button contrast $accentButton", accentButton >= 4.5)
        }
    }

    @Test
    fun darkAndLightThemesAreBalanced() {
        val dark = ThemePresets.all.count { it.isDark }
        val light = ThemePresets.all.count { !it.isDark }
        assertTrue(dark in 6..6)
        assertTrue(light in 6..6)
    }
}
