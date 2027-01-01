package com.aagstudios.symposium.domain

import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min

/** Transform state: scale (zoom level) and translation (pan offset). */
data class Transform(
    val scale: Double = 1.0,
    val tx: Double = 0.0,
    val ty: Double = 0.0
) {

    /** Pan the transform by delta amounts */
    fun pan(dx: Double, dy: Double): Transform =
        copy(tx = tx + dx, ty = ty + dy)

    /** Zoom the transform by a factor, centered at the given point */
    fun zoom(factor: Double, centerX: Double = 0.0, centerY: Double = 0.0): Transform {
        val newScale = min(max(scale * factor, 0.5), 3.0)
        val scaleRatio = newScale / scale
        val newTx = tx - (centerX * (scaleRatio - 1.0))
        val newTy = ty - (centerY * (scaleRatio - 1.0))
        return copy(scale = newScale, tx = newTx, ty = newTy)
    }

    /** Clamp the transform within given width/height bounds */
    fun clamp(width: Double, height: Double): Transform {
        // Calculate the bounds of the content at current scale
        val contentWidth = width / scale
        val contentHeight = height / scale

        // Calculate the pan bounds so content doesn't go completely off-screen
        val maxTx = contentWidth - width
        val maxTy = contentHeight - height

        return copy(
            tx = tx.coerceIn(0.0, maxTx.coerceAtMost(0.0)),
            ty = ty.coerceIn(0.0, maxTy.coerceAtMost(0.0))
        )
    }

    /** Scale the transform by a factor */
    fun scaleBy(factor: Double): Transform {
        val newScale = min(max(scale * factor, 0.5), 3.0)
        return copy(scale = newScale)
    }

    /** Transform a point from canvas space to screen space */
    fun transformPoint(x: Double, y: Double): Pair<Double, Double> {
        return Pair(
            x * scale + tx,
            y * scale + ty
        )
    }

    /** Transform a point from screen space to canvas space */
    fun inverseTransformPoint(x: Double, y: Double): Pair<Double, Double> {
        return Pair(
            (x - tx) / scale,
            (y - ty) / scale
        )
    }
}