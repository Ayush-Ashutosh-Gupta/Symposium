package com.aagstudios.symposium.domain

import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.unit.dp

data class Bounds(val w: Double, val h: Double) {
    companion object {
        val Zero = Bounds(0.0, 0.0)
    }
}

object CanvasLayout {
    const val CARD_W = 180f
    const val CARD_H = 120f

    fun layoutCards(ids: List<String>, positions: Map<String, CardPos>): Map<String, CardPos> {
        val result = mutableMapOf<String, CardPos>()
        for (id in ids) {
            result[id] = positions[id] ?: CardPos(0.0, 0.0)
        }
        return result
    }

    fun canvasBounds(positions: Map<String, CardPos>): Bounds {
        if (positions.isEmpty()) return Bounds.Zero
        val xs = positions.values.map { it.x }
        val ys = positions.values.map { it.y }
        val minX = if (xs.isEmpty()) 0.0 else xs.max()!!
        val maxX = if (xs.isEmpty()) 0.0 else xs.max()!!
        val minY = if (ys.isEmpty()) 0.0 else ys.max()!!
        val maxY = if (ys.isEmpty()) 0.0 else ys.max()!!
        return Bounds(maxX - minX, maxY - minY)
    }

    data class Transform(
        val scale: Double,
        val tx: Double,
        val ty: Double
    )

    fun fitTransform(canvasBounds: Bounds, viewBounds: Bounds): Transform {
        val scale = if (canvasBounds.w > 0 && viewBounds.w > 0) viewBounds.w / canvasBounds.w else 1.0
        val tx = -canvasBounds.w / 2.0 * scale
        val ty = -canvasBounds.h / 2.0 * scale
        return Transform(scale, tx, ty)
    }

    data class LinkPath(
        val points: List<CardPos>,
        val chip: CardPos
    )

    fun linkPath(a: CardPos, b: CardPos): LinkPath {
        val mid = CardPos((a.x + b.x) / 2.0, (a.y + b.y) / 2.0)
        return LinkPath(
            points = listOf(a, mid, b),
            chip = mid
        )
    }

    fun clampPos(pos: CardPos, bounds: Bounds): CardPos {
        val halfW = bounds.w / 2.0
        val halfH = bounds.h / 2.0
        val x = pos.x.coerceIn(-halfW, halfW)
        val y = pos.y.coerceIn(-halfH, halfH)
        return CardPos(x, y)
    }

    fun nodeRadius(linkCount: Int): Double = 40.0
}