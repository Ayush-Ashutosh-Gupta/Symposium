package com.aagstudios.symposium.domain

data class CanvasPositionHistory(
    val positions: Map<String, CardPos>
) {
    fun canUndo(): Boolean = true
    fun canRedo(): Boolean = true
    fun undo(): Map<String, CardPos>? = null
    fun redo(): Map<String, CardPos>? = null
    fun push(positions: Map<String, CardPos>) {}
}