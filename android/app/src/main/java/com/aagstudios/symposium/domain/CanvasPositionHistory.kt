package com.aagstudios.symposium.domain

import com.aagstudios.symposium.domain.CardPos

/** Small undo and redo stack for canvas card positions. */
class CanvasPositionHistory(initial: Map<String, CardPos>) {
    private val undoStack = ArrayDeque<Map<String, CardPos>>()
    private val redoStack = ArrayDeque<Map<String, CardPos>>()
    private var current: Map<String, CardPos> = LinkedHashMap(initial)

    fun current(): Map<String, CardPos> = LinkedHashMap(current)

    fun canUndo(): Boolean = undoStack.isNotEmpty()

    fun canRedo(): Boolean = redoStack.isNotEmpty()

    /** Stores [next] as the new current state and clears redo. Returns true when it changed. */
    fun push(next: Map<String, CardPos>): Boolean {
        if (next == current) return false
        undoStack.addLast(LinkedHashMap(current))
        current = LinkedHashMap(next)
        redoStack.clear()
        return true
    }

    /** Moves to the previous state. Returns null when there is nothing to undo. */
    fun undo(): Map<String, CardPos>? {
        if (undoStack.isEmpty()) return null
        redoStack.addLast(LinkedHashMap(current))
        current = undoStack.removeLast()
        return LinkedHashMap(current)
    }

    /** Moves to the next state. Returns null when there is nothing to redo. */
    fun redo(): Map<String, CardPos>? {
        if (redoStack.isEmpty()) return null
        undoStack.addLast(LinkedHashMap(current))
        current = redoStack.removeLast()
        return LinkedHashMap(current)
    }
}