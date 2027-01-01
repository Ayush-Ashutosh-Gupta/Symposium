package com.aagstudios.symposium

import org.junit.Test
import org.junit.Assert.*
import androidx.compose.ui.geometry.Offset
import com.aagstudios.symposium.domain.BoardData
import com.aagstudios.symposium.domain.Bounds
import com.aagstudios.symposium.domain.Transform

import com.aagstudios.symposium.domain.LinkData

class CanvasStoreCodecTest {

    @Test
    fun bounds_defaultZero() {
        val b = Bounds(0.0, 0.0)
        assertEquals(0.0, b.w, 0.001)
        assertEquals(0.0, b.h, 0.001)
    }

    @Test
    fun bounds_customWidthAndHeight() {
        val b = Bounds(100.0, 200.0)
        assertEquals(100.0, b.w, 0.001)
        assertEquals(200.0, b.h, 0.001)
    }

    @Test
    fun transform_identityHasZeroTxTy() {
        val t = Transform(1.0, 0.0, 0.0)
        assertTrue(t.tx == 0.0 && t.ty == 0.0)
    }

    @Test
    fun transform_scaleCanBeSet() {
        val t = Transform(2.0, 1.0, 0.0)
        assertEquals(2.0, t.scale, 0.001)
    }

    @Test
    fun transform_txCanBeSet() {
        val t = Transform(1.0, 5.0, 0.0)
        assertEquals(5.0, t.tx, 0.001)
    }

    @Test
    fun transform_tyCanBeSet() {
        val t = Transform(1.0, 0.0, 3.0)
        assertEquals(3.0, t.ty, 0.001)
    }

    @Test
    fun boardData_defaultValues() {
        val board = BoardData()
        assertNotNull(board.id)
        assertTrue(board.entities.isEmpty())
        assertTrue(board.links.isEmpty())
        assertEquals("grid", board.background)
        assertEquals("dark_monochrome", board.themeKey)
    }

    @Test
    fun boardData_withCustomValues() {
        val board = BoardData(
            id = "test-board",
            entities = emptyList(),
            links = emptyList(),
            background = "light",
            themeKey = "custom_theme"
        )
        assertEquals("test-board", board.id)
        assertEquals("light", board.background)
        assertEquals("custom_theme", board.themeKey)
    }
}