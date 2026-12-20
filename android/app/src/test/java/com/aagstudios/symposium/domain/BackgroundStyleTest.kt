package com.aagstudios.symposium.domain

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.abs

class BackgroundStyleTest {
    @Test
    fun threePatternsWithLabels() {
        assertEquals(listOf("grid", "dots", "strings"), BackgroundStyles.all.map { it.id })
        assertEquals("Grid", BackgroundStyles.byId("grid").label)
        assertEquals("Dotted", BackgroundStyles.byId("dots").label)
        assertEquals("Strings", BackgroundStyles.byId("strings").label)
        assertEquals(BackgroundPattern.GRID, BackgroundStyles.byId("missing"))
        assertEquals(BackgroundPattern.GRID, BackgroundStyles.byId(null))
        assertEquals(BackgroundPattern.DOTS, BackgroundStyles.parse("dots"))
        assertEquals(null, BackgroundStyles.parse("other"))
    }

    @Test
    fun gridLensIsZeroAtThePointerAndOutsideTheRadius() {
        val atPointer = BackgroundStyles.gridBend(50f, 50f, 50f, 50f)
        assertEquals(0f, atPointer.dx)
        assertEquals(0f, atPointer.dy)
        val outside = BackgroundStyles.gridBend(500f, 500f, 50f, 50f)
        assertEquals(0f, outside.dx)
        assertEquals(0f, outside.dy)
    }

    @Test
    fun gridLensPullsTowardThePointer() {
        val bend = BackgroundStyles.gridBend(100f, 50f, 50f, 50f)
        // Point is to the right of the pointer, so it moves left.
        assertTrue(bend.dx < 0f)
        assertTrue(abs(bend.dy) < 0.0001f)
    }

    @Test
    fun floatDotsAreDeterministicAndBounded() {
        val a = BackgroundStyles.buildFloatDots(300f, 200f)
        val b = BackgroundStyles.buildFloatDots(300f, 200f)
        assertEquals(a, b)
        assertTrue(a.isNotEmpty())
        assertTrue(a.size <= 6000)
        assertTrue(BackgroundStyles.buildFloatDots(0f, 200f).isEmpty())
        assertTrue(BackgroundStyles.buildFloatDots(-5f, -5f).isEmpty())
    }

    @Test
    fun stringsConnectOnlyDotsInsideTheRadius() {
        val points = listOf(
            BackgroundStyles.Point(10f, 10f),
            BackgroundStyles.Point(100f, 100f),
            BackgroundStyles.Point(500f, 500f),
        )
        val threads = BackgroundStyles.selectStringThreads(points, 20f, 20f, radius = 60f, maxCount = 10)
        assertEquals(1, threads.size)
        assertEquals(0, threads[0].index)
        assertTrue(threads[0].falloff > 0.5f)
        assertTrue(BackgroundStyles.selectStringThreads(points, 20f, 20f, radius = 0f).isEmpty())
    }

    @Test
    fun stringFalloffFadesAtTheEdge() {
        assertEquals(1f, BackgroundStyles.stringFalloff(0f), 0.0001f)
        assertEquals(0f, BackgroundStyles.stringFalloff(BackgroundStyles.STRING_RADIUS), 0.0001f)
        assertEquals(0f, BackgroundStyles.stringFalloff(BackgroundStyles.STRING_RADIUS + 5f), 0.0001f)
        val mid = BackgroundStyles.stringFalloff(BackgroundStyles.STRING_RADIUS / 2f)
        assertTrue(mid > 0f && mid < 1f)
        val dot = BackgroundStyles.FloatDot(100f, 100f, 1f, 0.2f, 8f, 1.5f)
        assertNotNull(BackgroundStyles.floatDotPosition(dot, 0f))
        assertNotNull(BackgroundStyles.floatDotPosition(dot, 12.5f))
    }
}
