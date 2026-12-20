package com.aagstudios.symposium.domain

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class CanvasPositionHistoryTest {
    private val a = mapOf("c1" to CardPos(10.0, 20.0))
    private val b = mapOf("c1" to CardPos(30.0, 40.0))
    private val c = mapOf("c1" to CardPos(50.0, 60.0))

    @Test
    fun pushAndUndoRedo() {
        val history = CanvasPositionHistory(a)
        assertFalse(history.canUndo())
        assertFalse(history.canRedo())

        assertTrue(history.push(b))
        assertTrue(history.canUndo())
        assertFalse(history.canRedo())
        assertEquals(b, history.current())

        assertEquals(a, history.undo())
        assertFalse(history.canUndo())
        assertTrue(history.canRedo())
        assertEquals(a, history.current())

        assertEquals(b, history.redo())
        assertTrue(history.canUndo())
        assertFalse(history.canRedo())
    }

    @Test
    fun pushClearsRedoAndIgnoresSameState() {
        val history = CanvasPositionHistory(a)
        history.push(b)
        history.undo()
        assertTrue(history.push(b))
        assertFalse(history.canRedo())

        val history2 = CanvasPositionHistory(a)
        assertFalse(history2.push(a))
        assertEquals(a, history2.current())
    }

    @Test
    fun multipleSteps() {
        val history = CanvasPositionHistory(a)
        history.push(b)
        history.push(c)
        assertEquals(c, history.current())
        assertEquals(b, history.undo())
        assertEquals(a, history.undo())
        assertNullUndo(history)
        assertEquals(a, history.current())
        assertEquals(b, history.redo())
        assertEquals(c, history.redo())
    }

    private fun assertNullUndo(history: CanvasPositionHistory) {
        assertEquals(null, history.undo())
    }
}