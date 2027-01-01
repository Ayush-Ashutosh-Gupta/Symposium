package com.aagstudios.symposium.ui.theme

import androidx.compose.ui.graphics.Color

/** Returns a Color for an entity given its string ID.
 *  Maps IDs to a deterministic color in the ARGB 0xAARRGGBB range.
 */
fun entityColorFor(id: String): Color {
    // Deterministic hash based on ID to produce consistent colors
    val h = id.hashCode()
    val r = (h and 0xFF).toInt()
    val g = ((h shr 8) and 0xFF).toInt()
    val b = ((h shr 16) and 0xFF).toInt()
    return Color(r, g, b, 0xFF)
}