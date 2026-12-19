package com.aagstudios.symposium.domain

import kotlin.math.abs
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min

data class WebPoint(val x: Double, val y: Double)

data class WebThread(
    val start: WebPoint,
    val end: WebPoint,
    val control: WebPoint,
    val label: WebPoint,
)

interface WebLinkLike {
    val sourceId: String
    val targetId: String
    val label: String
}

data class WebNodeCircle(val x: Double, val y: Double, val radius: Double)

data class WebThreadLink<T>(val link: T, val thread: WebThread)

/** Port of src/lib/canvas/web-view.ts. Pure math, no Android imports. */
object WebView {
    fun webNodeSize(linkCount: Int): Double =
        32.0 + min(max(0, linkCount), 7) * 4.5

    fun webNodeCenter(pos: CardPos): WebPoint =
        WebPoint(pos.x + CanvasLayout.CARD_W / 2, pos.y + CanvasLayout.CARD_H / 2)

    fun pointOnWebThread(thread: WebThread, t: Double): WebPoint {
        val u = 1 - t
        return WebPoint(
            x = u * u * thread.start.x + 2 * u * t * thread.control.x + t * t * thread.end.x,
            y = u * u * thread.start.y + 2 * u * t * thread.control.y + t * t * thread.end.y,
        )
    }

    fun webThread(a: WebNodeCircle, b: WebNodeCircle): WebThread? {
        val dx = b.x - a.x
        val dy = b.y - a.y
        val len = hypot(dx, dy)
        if (len < 0.001) return null
        val ux = dx / len
        val uy = dy / len
        val gap = len - a.radius - b.radius
        val aEdge = if (gap >= 0) a.radius else max(0.0, len / 2)
        val bEdge = if (gap >= 0) b.radius else max(0.0, len / 2)
        val start = WebPoint(a.x + ux * aEdge, a.y + uy * aEdge)
        val end = WebPoint(b.x - ux * bEdge, b.y - uy * bEdge)
        val sag = if (gap > 0) min(76.0, len * 0.14) else 0.0
        var nx = -uy
        var ny = ux
        if (ny < -1e-9 || (abs(ny) <= 1e-9 && nx < 0)) {
            nx = -nx
            ny = -ny
        }
        val control = WebPoint(
            x = (start.x + end.x) / 2 + nx * sag,
            y = (start.y + end.y) / 2 + ny * sag,
        )
        val label = pointOnWebThread(WebThread(start, end, control, start), 0.5)
        return WebThread(start, end, control, label)
    }

    fun <T : WebLinkLike> webThreadsForLinks(
        links: List<T>,
        positions: Map<String, CardPos>,
        radiusById: Map<String, Double>,
    ): List<WebThreadLink<T>> {
        val result = ArrayList<WebThreadLink<T>>()
        for (link in links) {
            val aPos = positions[link.sourceId] ?: continue
            val bPos = positions[link.targetId] ?: continue
            val ac = webNodeCenter(aPos)
            val bc = webNodeCenter(bPos)
            val thread = webThread(
                WebNodeCircle(ac.x, ac.y, radiusById[link.sourceId] ?: 16.0),
                WebNodeCircle(bc.x, bc.y, radiusById[link.targetId] ?: 16.0),
            ) ?: continue
            result.add(WebThreadLink(link, thread))
        }
        return result
    }
}
