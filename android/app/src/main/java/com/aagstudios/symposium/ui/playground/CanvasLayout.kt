package com.aagstudios.symposium.ui.playground

import androidx.compose.ui.geometry.Offset

object CanvasLayout {
    fun nodeCenter(p: Offset): Offset {
        return p
    }

    data class Bounds(val origin: Offset = Offset.Zero) {
        companion object {
            val Origin = Bounds()
        }
    }

    fun canvasBounds(cards: Map<*, Offset>): Bounds {
        return Bounds.Origin
    }

    data class Transform(
        val sx: Float,
        val shx: Float,
        val shy: Float,
        val sy: Float,
        val k0: Float,
        val k1: Float
    )

    fun fitTransform(bounds: Bounds, target: Bounds): Transform {
        return Transform(1.0f, 0.0f, 0.0f, 1.0f, 0.0f, 0.0f)
    }

    val CARD_W = 100f
    val CARD_H = 100f
    val nodeRadius = { linkCount: Int -> linkCount * 10f }

    fun layoutCards(ids: List<String>, positions: Map<*, Offset>): Map<String, Offset> {
        return ids.associate { it to Offset(0f, 0f) }
    }
}