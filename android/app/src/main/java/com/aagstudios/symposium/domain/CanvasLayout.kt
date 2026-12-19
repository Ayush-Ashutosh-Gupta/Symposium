package com.aagstudios.symposium.domain

import kotlin.math.abs
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min

data class CardPos(val x: Double, val y: Double)

data class CardSize(val w: Double, val h: Double)

data class Bounds(val w: Double, val h: Double)

data class Transform(val scale: Double, val tx: Double, val ty: Double)

data class CanvasLink(
    override val sourceId: String,
    override val targetId: String,
    val kind: String,
    val order: Int,
    override val label: String,
    val shared: String,
) : WebLinkLike

data class LinkSpec(
    val sourceId: String,
    val targetId: String,
    val sourceType: String,
    val targetType: String,
    val shared: String = "",
)

data class Anchor(val x: Double, val y: Double, val side: String)

data class LinkAnchors(val from: Anchor, val to: Anchor, val midY: Double)

data class LinkPath(val d: String, val points: List<CardPos>, val chip: CardPos)

/** Port of src/lib/canvas/layout.ts. Pure rules, no Android imports. */
object CanvasLayout {
    const val CARD_W = 240.0
    const val CARD_H = 132.0
    const val GRID_GAP_X = 84.0
    const val GRID_GAP_Y = 72.0
    const val STEP_X = CARD_W + GRID_GAP_X
    const val STEP_Y = CARD_H + GRID_GAP_Y
    const val GRID_COLS = 4
    const val ORIGIN_X = 24.0
    const val ORIGIN_Y = 24.0
    val CARD_SIZE = CardSize(CARD_W, CARD_H)

    fun slotPosition(col: Int, row: Int): CardPos =
        CardPos(ORIGIN_X + col * STEP_X, ORIGIN_Y + row * STEP_Y)

    fun cellsOf(pos: CardPos, w: Double = CARD_W, h: Double = CARD_H): List<String> {
        val col0 = max(0.0, floor((pos.x - ORIGIN_X) / STEP_X)).toInt()
        val row0 = max(0.0, floor((pos.y - ORIGIN_Y) / STEP_Y)).toInt()
        val col1 = max(col0.toDouble(), floor((pos.x + w - ORIGIN_X - 1) / STEP_X)).toInt()
        val row1 = max(row0.toDouble(), floor((pos.y + h - ORIGIN_Y - 1) / STEP_Y)).toInt()
        val cells = ArrayList<String>()
        for (r in row0..row1) {
            for (c in col0..col1) cells.add("$c:$r")
        }
        return cells
    }

    fun rectsOverlap(a: CardPos, aw: Double, ah: Double, b: CardPos, bw: Double, bh: Double): Boolean =
        a.x < b.x + bw && b.x < a.x + aw && a.y < b.y + bh && b.y < a.y + ah

    fun layoutCards(
        ids: List<String>,
        saved: Map<String, CardPos>,
        w: Double = CARD_W,
        h: Double = CARD_H,
    ): Map<String, CardPos> {
        val placed = LinkedHashMap<String, CardPos>()
        val taken = HashSet<String>()
        for (id in ids) {
            val pos = saved[id]
            if (pos != null && pos.x.isFinite() && pos.y.isFinite()) {
                placed[id] = CardPos(pos.x, pos.y)
                taken.addAll(cellsOf(pos, w, h))
            }
        }
        for (id in ids) {
            if (placed.containsKey(id)) continue
            var row = 0
            while (true) {
                var done = false
                for (col in 0 until GRID_COLS) {
                    if ("$col:$row" in taken) continue
                    placed[id] = slotPosition(col, row)
                    taken.add("$col:$row")
                    done = true
                    break
                }
                if (done) break
                if (row > 10000) break
                row++
            }
        }
        return placed
    }

    fun canvasBounds(positions: Collection<CardPos>, w: Double = CARD_W, h: Double = CARD_H): Bounds {
        var bw = ORIGIN_X * 2
        var bh = ORIGIN_Y * 2
        for (pos in positions) {
            bw = max(bw, pos.x + w + ORIGIN_X)
            bh = max(bh, pos.y + h + ORIGIN_Y)
        }
        return Bounds(bw, bh)
    }

    fun fitTransform(bounds: Bounds, viewport: Bounds, pad: Double = 16.0): Transform {
        val scale = min(
            min(
                (viewport.w - pad * 2) / max(bounds.w, 1.0),
                (viewport.h - pad * 2) / max(bounds.h, 1.0),
            ),
            1.0,
        )
        val s = max(scale, 0.05)
        return Transform(
            scale = s,
            tx = (viewport.w - bounds.w * s) / 2,
            ty = (viewport.h - bounds.h * s) / 2,
        )
    }

    fun clampPos(pos: CardPos, bounds: Bounds, w: Double = CARD_W, h: Double = CARD_H): CardPos {
        val slack = 240.0
        return CardPos(
            x = min(max(pos.x, -slack), max(bounds.w - w, -slack)),
            y = min(max(pos.y, -slack), max(bounds.h - h, -slack)),
        )
    }

    fun linkKind(sourceType: String, targetType: String): String =
        if (sourceType == "self_observation" || targetType == "self_observation") "ss" else "cn"

    fun linkLabel(kind: String, order: Int): String {
        val prefix = if (kind == "ss") "SS" else "CN"
        return prefix + "-" + order.toString().padStart(2, '0')
    }

    fun numberLinks(ordered: List<LinkSpec>): List<CanvasLink> {
        val seen = HashSet<String>()
        val counts = HashMap<String, Int>()
        val out = ArrayList<CanvasLink>()
        for (link in ordered) {
            if (link.sourceId == link.targetId) continue
            val key = if (link.sourceId < link.targetId) {
                "${link.sourceId}|${link.targetId}"
            } else {
                "${link.targetId}|${link.sourceId}"
            }
            if (!seen.add(key)) continue
            val kind = linkKind(link.sourceType, link.targetType)
            val next = (counts[kind] ?: 0) + 1
            counts[kind] = next
            out.add(
                CanvasLink(
                    sourceId = link.sourceId,
                    targetId = link.targetId,
                    kind = kind,
                    order = next,
                    label = linkLabel(kind, next),
                    shared = link.shared,
                ),
            )
        }
        return out
    }

    private fun rect(pos: CardPos, w: Double, h: Double): AnchorRect =
        AnchorRect(pos.x, pos.y, w, h)

    private data class AnchorRect(val x: Double, val y: Double, val w: Double, val h: Double)

    fun linkAnchors(aPos: CardPos, bPos: CardPos, aw: Double = CARD_W, ah: Double = CARD_H, bw: Double = CARD_W, bh: Double = CARD_H): LinkAnchors {
        val a = rect(aPos, aw, ah)
        val b = rect(bPos, bw, bh)
        val aCx = a.x + a.w / 2
        val bCx = b.x + b.w / 2
        val rowGap = 48.0
        val sameRow = abs(a.y - b.y) < a.h * 0.6
        val sameCol = abs(aCx - bCx) < a.w * 0.5 && !sameRow
        if (sameRow) {
            val left = if (a.x <= b.x) a else b
            val right = if (a.x <= b.x) b else a
            val midY = (a.y + a.h / 2 + (b.y + b.h / 2)) / 2
            return LinkAnchors(
                from = Anchor(left.x + left.w, midY, "right"),
                to = Anchor(right.x, midY, "left"),
                midY = midY,
            )
        }
        if (sameCol) {
            val top = if (a.y <= b.y) a else b
            val bottom = if (a.y <= b.y) b else a
            val cx = (aCx + bCx) / 2
            return LinkAnchors(
                from = Anchor(cx, top.y + top.h, "bottom"),
                to = Anchor(cx, bottom.y, "top"),
                midY = (top.y + top.h + bottom.y) / 2,
            )
        }
        val topCard = if (a.y <= b.y) a else b
        val midY = topCard.y + topCard.h + rowGap / 2
        return LinkAnchors(
            from = Anchor(aCx, a.y + a.h, "bottom"),
            to = Anchor(bCx, b.y, "top"),
            midY = midY,
        )
    }

    fun linkPath(a: CardPos, b: CardPos, aw: Double = CARD_W, ah: Double = CARD_H, bw: Double = CARD_W, bh: Double = CARD_H): LinkPath {
        val anchors = linkAnchors(a, b, aw, ah, bw, bh)
        val from = anchors.from
        val to = anchors.to
        val midY = anchors.midY
        val raw = if (from.x == to.x) {
            listOf(CardPos(from.x, from.y), CardPos(to.x, to.y))
        } else {
            listOf(
                CardPos(from.x, from.y),
                CardPos(from.x, midY),
                CardPos(to.x, midY),
                CardPos(to.x, to.y),
            )
        }
        val clean = ArrayList<CardPos>()
        for (i in raw.indices) {
            val p = raw[i]
            if (i == 0 || p.x != raw[i - 1].x || p.y != raw[i - 1].y) clean.add(p)
        }
        val sb = StringBuilder()
        for (i in clean.indices) {
            if (i > 0) sb.append(" ")
            sb.append(if (i == 0) "M" else "L").append(" ").append(num(clean[i].x)).append(" ").append(num(clean[i].y))
        }
        val chip = CardPos(
            x = (from.x + to.x) / 2,
            y = if (from.x != to.x && from.y != to.y) midY else (from.y + to.y) / 2,
        )
        return LinkPath(sb.toString(), clean, chip)
    }

    private fun num(v: Double): String {
        if (v == v.toLong().toDouble()) return v.toLong().toString()
        val rounded = Math.round(v * 1e6) / 1e6
        if (rounded == rounded.toLong().toDouble()) return rounded.toLong().toString()
        return rounded.toString()
    }
}
