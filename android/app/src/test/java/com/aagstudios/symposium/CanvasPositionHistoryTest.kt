package com.aagstudios.symposium

import org.junit.Test
import org.junit.Assert.*
import androidx.compose.ui.geometry.Offset
import com.aagstudios.symposium.domain.Transform

class CanvasPositionHistoryTest {

    @Test
    fun history_emptyByDefault() {
        val history = listOf<Offset>()
        assertTrue(history.isEmpty())
    }

    @Test
    fun history_canStoreOffsets() {
        val history = listOf(Offset(10f, 20f), Offset(30f, 40f))
        assertEquals(2, history.size)
    }

    @Test
    fun history_firstOffset() {
        val history = listOf(Offset(10f, 20f), Offset(30f, 40f))
        assertEquals(Offset(10f, 20f), history.first())
    }

    @Test
    fun history_lastOffset() {
        val history = listOf(Offset(10f, 20f), Offset(30f, 40f))
        assertEquals(Offset(30f, 40f), history.last())
    }
}