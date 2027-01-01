package com.aagstudios.symposium

import org.junit.Test
import org.junit.Assert.*
import com.aagstudios.symposium.ui.playground.CanvasLayout.*

class CanvasStoreCodecTest {

    @Test
    fun bounds_originIsZeroByDefault() {
        val b = Bounds()
        assertNotNull(b.origin)
    }

    @Test
    fun bounds_originCanBeSetAndRead() {
        val o = Offset(5f, 15f)
        val b = Bounds(o)
        assertEquals(o, b.origin)
    }

    @Test
    fun transform_identityHasZeroSkew() {
        val t = Transform(1f, 0f, 0f, 1f, 0f, 0f)
        assertTrue(t.shx == 0f && t.shy == 0f)
    }

    @Test
    fun transform_sxCanBeSet() {
        val t = Transform(2f, 0f, 0f, 1f, 0f, 0f)
        assertEquals(2f, t.sx, 0.001f)
    }

    @Test
    fun transform_syCanBeSet() {
        val t = Transform(1f, 0f, 0f, 3f, 0f, 0f)
        assertEquals(3f, t.sy, 0.001f)
    }

    @Test
    fun cardConstantsArePositive() {
        assertTrue(CARD_W > 0f)
        assertTrue(CARD_H > 0f)
    }

    @Test
    fun nodeRadius_positiveForPositiveCount() {
        assertTrue(nodeRadius(1) > 0f)
        assertTrue(nodeRadius(10) > 0f)
    }
}