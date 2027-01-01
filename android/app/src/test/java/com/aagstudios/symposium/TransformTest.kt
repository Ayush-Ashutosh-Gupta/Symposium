package com.aagstudios.symposium

import org.junit.Test
import org.junit.Assert.*
import com.aagstudios.symposium.ui.playground.CanvasLayout.Transform

class TransformTest {

    @Test
    fun transformSx_positive() {
        val t = Transform(2.0f, 0.0f, 0.0f, 1.0f, 0.0f, 0.0f)
        assertTrue(t.sx > 0f)
    }

    @Test
    fun transformSy_positive() {
        val t = Transform(1.0f, 0.0f, 0.0f, 2.0f, 0.0f, 0.0f)
        assertTrue(t.sy > 0f)
    }

    @Test
    fun transformShx_zeroByDefault() {
        val t = Transform(1.0f, 0.0f, 0.0f, 1.0f, 0.0f, 0.0f)
        assertEquals(0.0f, t.shx, 0.001f)
    }

    @Test
    fun transformShy_zeroByDefault() {
        val t = Transform(1.0f, 0.0f, 0.0f, 1.0f, 0.0f, 0.0f)
        assertEquals(0.0f, t.shy, 0.001f)
    }

    @Test
    fun transformK0_zeroByDefault() {
        val t = Transform(1.0f, 0.0f, 0.0f, 1.0f, 0.0f, 0.0f)
        assertEquals(0.0f, t.k0, 0.001f)
    }

    @Test
    fun transformK1_zeroByDefault() {
        val t = Transform(1.0f, 0.0f, 0.0f, 1.0f, 0.0f, 0.0f)
        assertEquals(0.0f, t.k1, 0.001f)
    }

    @Test
    fun transformAllValues_settable() {
        val t = Transform(3.0f, 1.0f, 2.0f, 4.0f, 5.0f, 6.0f)
        assertEquals(3.0f, t.sx, 0.001f)
        assertEquals(1.0f, t.shx, 0.001f)
        assertEquals(2.0f, t.shy, 0.001f)
        assertEquals(4.0f, t.sy, 0.001f)
        assertEquals(5.0f, t.k0, 0.001f)
        assertEquals(6.0f, t.k1, 0.001f)
    }
}