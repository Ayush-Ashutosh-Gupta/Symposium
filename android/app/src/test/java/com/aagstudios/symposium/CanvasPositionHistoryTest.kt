package com.aagstudios.symposium

import org.junit.Test
import org.junit.Assert.*
import com.aagstudios.symposium.ui.playground.CanvasLayout.*

class CanvasPositionHistoryTest {

    @Test
    fun history_undo_oneStep() {
        // Simulate a simple undo history
        var history = listOf<Offset>(Offset(10f, 20f), Offset(30f, 40f))
        assertEquals(2, history.size)
        history = history.dropLast(1)
        assertEquals(1, history.size)
        assertEquals(Offset(10f, 20f), history.first())
    }

    @Test
    fun history_redo_oneStep() {
        var history = listOf<Offset>(Offset(10f, 20f))
        assertEquals(1, history.size)
        history = history + Offset(30f, 40f)
        assertEquals(2, history.size)
    }

    @Test
    fun history_undo_emptyDoesNothing() {
        var history: List<Offset> = listOf()
        history = history.dropLast(1)
        assertTrue(history.isEmpty())
    }
}