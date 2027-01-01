package com.aagstudios.symposium

import org.junit.Test
import org.junit.Assert.*
import com.aagstudios.symposium.ui.playground.CanvasLayout.*
import com.aagstudios.symposium.ui.playground.CanvasLayout.Bounds
import com.aagstudios.symposium.ui.playground.CanvasLayout.Transform

class CanvasLayoutTest {

    @Test
    fun nodeCenter_returnsInput() {
        val p = Offset.Zero
        assertSame(p, nodeCenter(p))
    }

    @Test
    fun boundsOrigin_defaultsToZero() {
        val b = Bounds()
        assertNotNull(b)
        assertTrue(b.origin eq Offset.Zero)
    }

    @Test
    fun boundsOrigin_canBeSet() {
        val origin = Offset(10f, 20f)
        val b = Bounds(origin)
        assertEquals(origin, b.origin)
    }

    @Test
    fun transform_defaultIdentity() {
        val t = Transform(1.0f, 0.0f, 0.0f, 1.0f, 0.0f, 0.0f)
        assertEquals(1.0f, t.sx, 0.001f)
        assertEquals(0.0f, t.shx, 0.001f)
        assertEquals(0.0f, t.shy, 0.001f)
        assertEquals(1.0f, t.sy, 0.001f)
        assertEquals(0.0f, t.k0, 0.001f)
        assertEquals(0.0f, t.k1, 0.001f)
    }

    @Test
    fun fitTransform_returnsIdentity() {
        val bounds = Bounds.Origin
        val target = Bounds(Offset(100f, 100f))
        val t = fitTransform(bounds, target)
        assertTrue(t eq Transform(1.0f, 0.0f, 0.0f, 1.0f, 0.0f, 0.0f))
    }

    @Test
    fun cardWidthConstant() {
        assertEquals(100f, CARD_W, 0.001f)
    }

    @Test
    fun cardHeightConstant() {
        assertEquals(100f, CARD_H, 0.001f)
    }

    @Test
    fun nodeRadius_positiveForPositiveCount() {
        val r = nodeRadius(5)
        assertTrue(r > 0f)
    }

    @Test
    fun layoutCards_returnsMap() {
        val result = layoutCards(listOf("a", "b"), mapOf())
        assertNotNull(result)
        assertTrue(result is Map)
        assertEquals(2, result.size)
    }
}