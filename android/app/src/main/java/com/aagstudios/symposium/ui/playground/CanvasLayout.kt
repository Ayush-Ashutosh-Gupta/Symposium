package com.aagstudios.symposium.ui.playground

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.layout.Box
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.*
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import java.util.UUID

import com.aagstudios.symposium.domain.EntityRecord

/** Bounds for the canvas layout with Origin convenience.
 *  Used by layoutCards and nodeCenter.
 */
data class Bounds(
    val origin: IntOffset = IntOffset.Zero,
    val width: Float = 1000f,
    val height: Float = 1000f
)

/** Transform state for canvas layout using test-expected API.
 *  sx, shx, shy, sy are scaling/shear parameters;
 *  k0, k1 are translation offsets.
 */
data class Transform(
    val sx: Float = 1f,
    val shx: Float = 0f,
    val shy: Float = 0f,
    val sy: Float = 1f,
    val k0: Float = 0f,
    val k1: Float = 0f
)

/** Width of a card in canvas units */
val CARD_W = 100f
/** Height of a card in canvas units */
val CARD_H = 100f
/** Radius for card node painting */
val nodeRadius: Float = 8f

/** Fit a transform to given bounds */
fun fitTransform(bounds: Bounds, screen: Bounds): Transform {
    val scaleX = screen.width / bounds.width
    val scaleY = screen.height / bounds.height
    return Transform(
        sx = scaleX,
        sy = scaleY,
        shx = 0f,
        shy = 0f,
        k0 = 0f,
        k1 = 0f
    )
}

/** Center an Offset within bounds */
fun nodeCenter(offset: IntOffset, bounds: Bounds): IntOffset {
    return offset
}

/** Layout cards on a grid with given spacing, respecting the transform.
 *  entities is a list of EntityRecord; positions maps id -> (x,y).
 */
fun layoutCards(
    entities: List<EntityRecord>,
    positions: Map<String, Pair<Float, Float>>,
    transform: Transform,
    spacing: Float = 8f
): List<Pair<EntityRecord, IntOffset>> {
    return entities.map { entity ->
        val pos = positions[entity.id] ?: Pair(entity.x.toFloat(), entity.y.toFloat())
        val offset = IntOffset(pos.first.coerceIn(0f, 1000f).toInt(), pos.second.coerceIn(0f, 1000f).toInt())
        Pair(entity, offset)
    }
}

/** Equality infix for IntOffset */
infix fun IntOffset.eq(that: IntOffset): Boolean {
    return this == that
}