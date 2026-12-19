package com.aagstudios.symposium.ui.theme

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test

class ThemeTest {
    @Test
    fun twelveThemesWithUniqueIds() {
        assertEquals(12, ThemePresets.all.size)
        assertEquals(12, ThemePresets.all.map { it.id }.toSet().size)
        assertTrue(ThemePresets.all.all { it.name.isNotBlank() && it.tokens.background.startsWith("oklch(") })
    }

    @Test
    fun defaultThemeIsGraphiteDark() {
        assertEquals("graphite-dark", ThemePresets.DEFAULT_THEME)
        assertEquals("graphite-dark", ThemePresets.byId(null).id)
        assertEquals("graphite-dark", ThemePresets.byId("missing").id)
        assertEquals("graphite-dark", ThemePresets.byId(ThemePresets.DEFAULT_THEME).id)
        assertTrue(ThemePresets.isValid("graphite-dark"))
        assertFalse(ThemePresets.isValid("missing"))
        assertFalse(ThemePresets.isValid(null))
        assertTrue(ThemePresets.byId("graphite-dark").isDark)
    }

    @Test
    fun allThemeTokensParseAsOklch() {
        for (preset in ThemePresets.all) {
            val t = preset.tokens
            val values = listOf(
                t.background, t.surface, t.surfaceRaised, t.glassTint, t.glassHighlight,
                t.border, t.borderStrong, t.text, t.mutedText, t.accent, t.accentSoft,
                t.accentTrack, t.shadow, t.entityObservation, t.entitySelfObservation,
                t.entityConnection, t.entitySelfString, t.graphEdge, t.graphEdgeFaint,
                t.graphNodeFill, t.graphNodeStroke, t.graphNodeDot, t.graphLabel,
                t.chart1, t.chart2, t.chart3, t.chart4, t.chart5,
            )
            for (v in values) {
                assertNotNull("bad token in ${preset.id}: $v", Oklch.parse(v))
            }
        }
    }

    @Test
    fun oklchWhiteAndBlackAndTransparency() {
        assertEquals(0xFFFFFFFF.toInt(), Oklch.toArgb("oklch(1 0 0)"))
        assertEquals(0xFF000000.toInt(), Oklch.toArgb("oklch(0 0 0)"))
        val half = Oklch.toArgb("oklch(1 0 0 / 50%)")
        assertEquals(0x80FFFFFF.toInt(), half)
        val alpha = Oklch.toArgb("oklch(0 0 0 / 0.25)")
        assertEquals(0x40000000, alpha)
    }

    @Test
    fun oklchWhiteWithPercentAndFallback() {
        assertEquals(0xFFFFFFFF.toInt(), Oklch.toArgb("oklch(100% 0 0)"))
        assertEquals(0xFF123456.toInt(), Oklch.toArgb("not-a-color", 0xFF123456.toInt()))
        assertEquals(null, Oklch.parse("rgb(255 0 0)"))
    }

    @Test
    fun oklchProducesChromaticColorsInRange() {
        val red = Oklch.toArgb("oklch(0.63 0.26 29)")
        val r = (red shr 16) and 0xFF
        val g = (red shr 8) and 0xFF
        val b = red and 0xFF
        assertTrue("red channel should dominate", r > g && r > b)
        val green = Oklch.toArgb("oklch(0.87 0.29 142)")
        assertTrue(((green shr 8) and 0xFF) > (green shr 16) and 0xFF)
    }
}
