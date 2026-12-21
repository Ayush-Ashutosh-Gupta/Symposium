package com.aagstudios.symposium.ui.playground

import android.graphics.Paint
import android.graphics.Typeface
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Redo
import androidx.compose.material.icons.automirrored.rounded.Undo
import androidx.compose.material3.Icon
import com.aagstudios.symposium.ui.components.RoundIconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import com.aagstudios.symposium.data.CanvasStore
import com.aagstudios.symposium.data.CanvasStoreCodec
import com.aagstudios.symposium.domain.Bounds
import com.aagstudios.symposium.domain.CanvasLayout
import com.aagstudios.symposium.domain.CanvasModel
import com.aagstudios.symposium.domain.CanvasPositionHistory
import com.aagstudios.symposium.domain.CardPos
import com.aagstudios.symposium.domain.Transform
import com.aagstudios.symposium.domain.WebView
import com.aagstudios.symposium.ui.components.GlassCard
import com.aagstudios.symposium.ui.theme.GlassRadii
import com.aagstudios.symposium.ui.theme.Type
import com.aagstudios.symposium.ui.theme.SymposiumColors
import com.aagstudios.symposium.ui.theme.SymposiumTheme
import com.aagstudios.symposium.ui.theme.entityColorFor
import java.util.Locale
import kotlin.math.abs
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

private const val MIN_SCALE = 0.12
private const val MAX_SCALE = 2.5
private const val PAN_MARGIN = 48.0
private const val DOUBLE_TAP_MS = 350L

fun linkKey(a: String, b: String): String =
    if (a <= b) "$a|$b" else "$b|$a"

/** Native Compose canvas. World unit is dp. Draws normal and web view, handles pan, zoom, drag, tap. */
@Composable
fun CanvasStage(
    model: CanvasModel,
    store: CanvasStore?,
    webMode: Boolean,
    selectedId: String?,
    selectedLinkKey: String?,
    fitTick: Int,
    focusCardId: String?,
    focusTick: Int,
    onSelectCard: (String) -> Unit,
    onSelectLink: (String) -> Unit,
    onClearSelection: () -> Unit,
    onFocusCard: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    val c = SymposiumTheme.colors
    val dpScale = LocalDensity.current.density
    val shape = GlassRadii.smallCard
    val paints = remember { StagePaints() }

    val ids = remember(model.cards) { model.cards.map { it.id } }
    val positionsState = remember(ids) {
        mutableStateOf(CanvasLayout.layoutCards(ids, store?.positions() ?: emptyMap()))
    }
    val history = remember<CanvasPositionHistory>(ids) { CanvasPositionHistory(positionsState.value) }
    var historyRevision by remember { mutableStateOf(0) }
    val transformState = remember { mutableStateOf(Transform(1.0, 0.0, 0.0)) }
    var viewport by remember { mutableStateOf(IntSize.Zero) }
    var lastTapId by remember { mutableStateOf<String?>(null) }
    var lastTapTime by remember { mutableStateOf(0L) }

    LaunchedEffect(viewport, ids, fitTick) {
        val vw = viewport.width / dpScale
        val vh = viewport.height / dpScale
        if (vw <= 0.0 || vh <= 0.0 || ids.isEmpty()) return@LaunchedEffect
        val bounds = CanvasLayout.canvasBounds(positionsState.value.values)
        transformState.value = CanvasLayout.fitTransform(bounds, Bounds(vw.toDouble(), vh.toDouble()))
    }

    LaunchedEffect(focusTick) {
        if (focusTick == 0) return@LaunchedEffect
        val id = focusCardId ?: return@LaunchedEffect
        val pos = positionsState.value[id] ?: return@LaunchedEffect
        val vw = viewport.width / dpScale
        val vh = viewport.height / dpScale
        if (vw <= 0.0 || vh <= 0.0) return@LaunchedEffect
        val cur = transformState.value
        val fitScale = (vw - 48.0) / (CanvasLayout.CARD_W + 120.0)
        var s = minOf(1.15, maxOf(0.8, fitScale, cur.scale * 1.6))
        s = s.coerceIn(MIN_SCALE, MAX_SCALE)
        val tx = vw / 2.0 - (pos.x + CanvasLayout.CARD_W / 2.0) * s
        val ty = vh / 2.0 - (pos.y + CanvasLayout.CARD_H / 2.0) * s
        transformState.value = Transform(s, tx, ty)
    }

    Box(
        modifier = modifier
            .clip(shape)
            .background(c.background.copy(alpha = 0.30f))
            .border(1.dp, c.border, shape)
            .onSizeChanged { viewport = it }
            .pointerInput(ids, webMode, store) {
                val d = dpScale
                fun viewportDpW(): Double = viewport.width / d.toDouble()
                fun viewportDpH(): Double = viewport.height / d.toDouble()
                fun liveBounds(): Bounds = CanvasLayout.canvasBounds(positionsState.value.values)
                fun clampT(t: Transform): Transform {
                    val vw = viewportDpW()
                    val vh = viewportDpH()
                    val b = liveBounds()
                    val s = t.scale.coerceIn(MIN_SCALE, MAX_SCALE)
                    val minTx = PAN_MARGIN - b.w * s
                    val maxTx = vw - PAN_MARGIN
                    val minTy = PAN_MARGIN - b.h * s
                    val maxTy = vh - PAN_MARGIN
                    val tx = if (minTx <= maxTx) t.tx.coerceIn(minTx, maxTx) else t.tx
                    val ty = if (minTy <= maxTy) t.ty.coerceIn(minTy, maxTy) else t.ty
                    return Transform(s, tx, ty)
                }
                fun worldPoint(p: Offset, s: Transform): CardPos {
                    val vxDp = p.x / d
                    val vyDp = p.y / d
                    return CardPos((vxDp - s.tx) / s.scale, (vyDp - s.ty) / s.scale)
                }
                fun hitCard(world: CardPos, s: Transform): String? {
                    val posMap = positionsState.value
                    val tol = 4.0 / s.scale
                    for (card in model.cards.asReversed()) {
                        val p = posMap[card.id] ?: continue
                        if (webMode) {
                            val center = WebView.webNodeCenter(p)
                            val r = WebView.webNodeSize(card.linkCount) / 2.0
                            if (hypot(world.x - center.x, world.y - center.y) <= r + 12.0 + tol) return card.id
                            val pillTop = center.y + r + 4.0
                            val pillBottom = center.y + r + 34.0
                            if (abs(world.x - center.x) <= 80.0 + tol && world.y >= pillTop - tol && world.y <= pillBottom + tol) {
                                return card.id
                            }
                        } else {
                            if (world.x >= p.x - tol && world.x <= p.x + CanvasLayout.CARD_W + tol &&
                                world.y >= p.y - tol && world.y <= p.y + CanvasLayout.CARD_H + tol
                            ) {
                                return card.id
                            }
                        }
                    }
                    return null
                }
                fun hitChip(world: CardPos, s: Transform): String? {
                    val posMap = positionsState.value
                    val tol = 4.0 / s.scale
                    if (webMode) {
                        val radiusById = model.cards.associate { it.id to WebView.webNodeSize(it.linkCount) / 2.0 }
                        val threads = WebView.webThreadsForLinks(model.links, posMap, radiusById)
                        for (item in threads.asReversed()) {
                            val lbl = item.thread.label
                            if (abs(world.x - lbl.x) <= 30.0 + tol && abs(world.y - lbl.y) <= 16.0 + tol) {
                                return linkKey(item.link.sourceId, item.link.targetId)
                            }
                        }
                        return null
                    }
                    for (link in model.links.asReversed()) {
                        val a = posMap[link.sourceId] ?: continue
                        val b = posMap[link.targetId] ?: continue
                        val chip = CanvasLayout.linkPath(a, b).chip
                        if (abs(world.x - chip.x) <= 26.0 + tol && abs(world.y - chip.y) <= 11.0 + tol) {
                            return linkKey(link.sourceId, link.targetId)
                        }
                    }
                    return null
                }
                fun persistPositions() {
                    val snapped = positionsState.value.mapValues { CanvasStoreCodec.snap(it.value) }
                    positionsState.value = snapped
                    store?.savePositions(snapped)
                }

                awaitEachGesture {
                    val down = awaitFirstDown(requireUnconsumed = false)
                    val startWorld = worldPoint(down.position, transformState.value)
                    val cardId = hitCard(startWorld, transformState.value)
                    val chipKey = if (cardId == null) hitChip(startWorld, transformState.value) else null

                    if (cardId != null) {
                        down.consume()
                        val slop = max(viewConfiguration.touchSlop, 4f * d)
                        var dragging = false
                        var moved = false
                        var lastPos = down.position
                        try {
                            while (true) {
                                val event = awaitPointerEvent()
                                val change = event.changes.firstOrNull { it.id == down.id } ?: break
                                if (!change.pressed) {
                                    change.consume()
                                    break
                                }
                                val total = change.position - down.position
                                if (!dragging && total.getDistance() > slop) dragging = true
                                if (dragging) {
                                    val delta = if (!moved) change.position - down.position else change.position - lastPos
                                    val s = transformState.value
                                    val cur = positionsState.value[cardId]
                                    if (cur != null) {
                                        val nx = cur.x + (delta.x / d / s.scale).toDouble()
                                        val ny = cur.y + (delta.y / d / s.scale).toDouble()
                                        val clamped = CanvasLayout.clampPos(CardPos(nx, ny), liveBounds())
                                        positionsState.value = positionsState.value + (cardId to clamped)
                                        moved = true
                                    }
                                }
                                lastPos = change.position
                                change.consume()
                            }
                        } finally {
                            if (moved) {
                                persistPositions()
                                if (history.push(positionsState.value)) historyRevision++
                            }
                        }
                        if (!moved) {
                            val now = down.uptimeMillis
                            val wasDouble = lastTapId == cardId && now - lastTapTime <= DOUBLE_TAP_MS
                            onSelectCard(cardId)
                            if (wasDouble) {
                                lastTapId = null
                                onFocusCard(cardId)
                            } else {
                                lastTapId = cardId
                                lastTapTime = now
                            }
                        }
                        return@awaitEachGesture
                    }

                    if (chipKey != null) {
                        down.consume()
                        val slop = max(viewConfiguration.touchSlop, 4f * d)
                        var dragged = false
                        while (true) {
                            val event = awaitPointerEvent()
                            val change = event.changes.firstOrNull { it.id == down.id } ?: break
                            if (!change.pressed) {
                                change.consume()
                                break
                            }
                            if ((change.position - down.position).getDistance() > slop) dragged = true
                            change.consume()
                        }
                        if (!dragged) onSelectLink(chipKey)
                        return@awaitEachGesture
                    }

                    // Background: pan, pinch zoom, or tap to clear.
                    var movedBg = false
                    var pinching = false
                    var sawMulti = false
                    var prevPinchDist = 0f
                    val slop = viewConfiguration.touchSlop
                    while (true) {
                        val event = awaitPointerEvent()
                        val pressed = event.changes.filter { it.pressed }
                        if (pressed.isEmpty()) break
                        if (pressed.size >= 2) {
                            if (!pinching) {
                                pinching = true
                                sawMulti = true
                                prevPinchDist = 0f
                            }
                            val c0 = pressed[0].position
                            val c1 = pressed[1].position
                            val centroid = (c0 + c1) / 2f
                            val dist = (c0 - c1).getDistance()
                            if (prevPinchDist > 0f && dist > 0f) {
                                val s = transformState.value
                                val cxDp = centroid.x / d
                                val cyDp = centroid.y / d
                                val newScale = (s.scale * (dist / prevPinchDist)).coerceIn(MIN_SCALE, MAX_SCALE)
                                val wx = (cxDp - s.tx) / s.scale
                                val wy = (cyDp - s.ty) / s.scale
                                val next = Transform(newScale, cxDp - wx * newScale, cyDp - wy * newScale)
                                transformState.value = clampT(next)
                                movedBg = true
                            }
                            prevPinchDist = dist
                            event.changes.forEach { it.consume() }
                        } else {
                            val change = pressed[0]
                            if (!pinching) {
                                val total = change.position - down.position
                                if (!movedBg && total.getDistance() > slop) movedBg = true
                                if (movedBg) {
                                    val s = transformState.value
                                    val dxDp = (change.position.x - change.previousPosition.x) / d
                                    val dyDp = (change.position.y - change.previousPosition.y) / d
                                    transformState.value = clampT(Transform(s.scale, s.tx + dxDp, s.ty + dyDp))
                                }
                            }
                            change.consume()
                        }
                    }
                    if (!movedBg && !sawMulti) onClearSelection()
                }
            }
    ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val positions = positionsState.value
            val t = transformState.value
            val px = density
            withTransform({
                translate(t.tx.toFloat() * px, t.ty.toFloat() * px)
                scale(t.scale.toFloat(), t.scale.toFloat(), pivot = Offset.Zero)
            }) {
                if (webMode) {
                    drawWebView(model, positions, selectedId, selectedLinkKey, c, paints)
                } else {
                    drawNormalView(model, positions, selectedId, selectedLinkKey, c, paints)
                }
            }
        }
        GlassCard(
            modifier = Modifier
                .align(Alignment.BottomEnd)
                .padding(10.dp),
            shape = GlassRadii.pill,
            quiet = true,
            contentPadding = androidx.compose.foundation.layout.PaddingValues(horizontal = 10.dp, vertical = 4.dp),
            elevated = false,
            edgeLine = false,
        ) {
            Text(
                text = "${(transformState.value.scale * 100.0).roundToInt()}%",
                style = Type.label,
                color = c.mutedText,
            )
        }
        Row(
            modifier = Modifier
                .align(Alignment.TopStart)
                .padding(8.dp),
            horizontalArrangement = Arrangement.spacedBy(2.dp),
        ) {
            RoundIconButton(
                icon = Icons.AutoMirrored.Rounded.Undo,
                contentDescription = "Undo canvas move",
                enabled = history.canUndo() && historyRevision >= 0,
                onClick = {
                    history.undo()?.let {
                        positionsState.value = it
                        store?.savePositions(it.mapValues { CanvasStoreCodec.snap(it.value) })
                        historyRevision++
                    }
                },
                size = 36.dp,
            )
            RoundIconButton(
                icon = Icons.AutoMirrored.Rounded.Redo,
                contentDescription = "Redo canvas move",
                enabled = history.canRedo() && historyRevision >= 0,
                onClick = {
                    history.redo()?.let {
                        positionsState.value = it
                        store?.savePositions(it.mapValues { CanvasStoreCodec.snap(it.value) })
                        historyRevision++
                    }
                },
                size = 36.dp,
            )
        }
    }
}

private class StagePaints {
    val title = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
        textSize = 15f
    }
    val body = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.NORMAL)
        textSize = 12f
    }
    val mono = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        typeface = Typeface.MONOSPACE
        textSize = 11f
    }
    val monoSmall = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        typeface = Typeface.MONOSPACE
        textSize = 10f
    }
}

private fun cardFillOf(c: SymposiumColors): Color = lerp(c.surface, c.background, 0.18f)

private fun ellipsize(paint: Paint, text: String, maxWidth: Float): String {
    if (paint.measureText(text) <= maxWidth) return text
    var end = text.length
    while (end > 0 && paint.measureText(text.substring(0, end) + "…") > maxWidth) end--
    if (end <= 0) return "…"
    return text.substring(0, end).trimEnd() + "…"
}

private fun wrapText(paint: Paint, text: String, maxWidth: Float, maxLines: Int): List<String> {
    val clean = text.replace(Regex("\\s+"), " ").trim()
    if (clean.isEmpty()) return emptyList()
    val lines = ArrayList<String>()
    var rest = clean
    while (rest.isNotEmpty() && lines.size < maxLines) {
        if (paint.measureText(rest) <= maxWidth) {
            lines.add(rest)
            break
        }
        val isLast = lines.size == maxLines - 1
        if (isLast) {
            lines.add(ellipsize(paint, rest, maxWidth))
            break
        }
        var cut = rest.length
        while (cut > 0 && paint.measureText(rest.substring(0, cut)) > maxWidth) cut--
        val space = if (cut > 0) rest.lastIndexOf(' ', startIndex = min(cut, rest.length - 1)) else -1
        if (space > 0) {
            lines.add(rest.substring(0, space))
            rest = rest.substring(space + 1).trimStart()
        } else {
            val hard = cut.coerceAtLeast(1)
            lines.add(rest.substring(0, hard))
            rest = rest.substring(hard).trimStart()
        }
    }
    return lines
}

private fun linkCountText(n: Int): String = if (n == 1) "1 link" else "$n links"

private fun DrawScope.drawChipAt(
    cx: Double,
    cy: Double,
    label: String,
    active: Boolean,
    minWidth: Float,
    height: Float,
    c: SymposiumColors,
    paints: StagePaints,
) {
    val text = label.ifBlank { "LINK" }
    paints.mono.textSize = 11f
    val textW = paints.mono.measureText(text)
    val w = max(minWidth, textW + 18f)
    val fill = cardFillOf(c)
    val topLeft = Offset((cx - w / 2.0).toFloat(), (cy - height / 2.0).toFloat())
    val corner = CornerRadius(height / 2f, height / 2f)
    val size = Size(w, height)
    drawRoundRect(color = fill, topLeft = topLeft, size = size, cornerRadius = corner)
    drawRoundRect(
        color = if (active) c.accent else c.borderStrong,
        topLeft = topLeft,
        size = size,
        cornerRadius = corner,
        style = Stroke(width = 1f),
    )
    paints.mono.color = (if (active) c.accent else c.mutedText).toArgb()
    paints.mono.textAlign = Paint.Align.CENTER
    paints.mono.textSize = if (height > 21f) 10f else 11f
    drawContext.canvas.nativeCanvas.drawText(text, cx.toFloat(), (cy + paints.mono.textSize * 0.36f).toFloat(), paints.mono)
    paints.mono.textAlign = Paint.Align.LEFT
}

private fun DrawScope.drawNormalView(
    model: CanvasModel,
    positions: Map<String, CardPos>,
    selectedId: String?,
    selectedLinkKey: String?,
    c: SymposiumColors,
    paints: StagePaints,
) {
    val canvas = drawContext.canvas.nativeCanvas
    for (link in model.links) {
        val a = positions[link.sourceId] ?: continue
        val b = positions[link.targetId] ?: continue
        val lp = CanvasLayout.linkPath(a, b)
        val key = linkKey(link.sourceId, link.targetId)
        val active = selectedLinkKey == key || selectedId == link.sourceId || selectedId == link.targetId
        val pts = lp.points
        if (pts.isNotEmpty()) {
            val path = Path()
            path.moveTo(pts[0].x.toFloat(), pts[0].y.toFloat())
            for (i in 1 until pts.size) path.lineTo(pts[i].x.toFloat(), pts[i].y.toFloat())
            val dash = if (link.kind == "ss") floatArrayOf(5f, 4f) else floatArrayOf(1.5f, 4f)
            drawPath(
                path = path,
                color = if (active) c.accent else c.borderStrong.copy(alpha = 0.65f),
                style = Stroke(
                    width = if (active) 1.6f else 1.1f,
                    cap = StrokeCap.Round,
                    join = StrokeJoin.Round,
                    pathEffect = PathEffect.dashPathEffect(dash, 0f),
                ),
            )
        }
        drawChipAt(lp.chip.x, lp.chip.y, link.label, active, 40f, 20f, c, paints)
    }
    for (card in model.cards) {
        val p = positions[card.id] ?: continue
        val selected = card.id == selectedId
        val topLeft = Offset(p.x.toFloat(), p.y.toFloat())
        val size = Size(CanvasLayout.CARD_W.toFloat(), CanvasLayout.CARD_H.toFloat())
        val corner = CornerRadius(16f, 16f)
        val fill = cardFillOf(c)
        drawRoundRect(color = fill, topLeft = topLeft, size = size, cornerRadius = corner)
        drawRoundRect(
            color = if (selected) c.accent else c.border,
            topLeft = topLeft,
            size = size,
            cornerRadius = corner,
            style = Stroke(width = if (selected) 1.8f else 1f),
        )
        val typeColor = entityColorFor(c, card.entityType)
        drawCircle(typeColor, radius = 3.5f, center = Offset(p.x.toFloat() + 18f, p.y.toFloat() + 20f))

        paints.monoSmall.textSize = 10f
        paints.monoSmall.color = c.mutedText.toArgb()
        val metaBaseline = p.y.toFloat() + 24f
        paints.monoSmall.textAlign = Paint.Align.LEFT
        canvas.drawText(card.typeLabel.uppercase(Locale.ROOT), p.x.toFloat() + 27f, metaBaseline, paints.monoSmall)
        paints.monoSmall.textAlign = Paint.Align.RIGHT
        canvas.drawText(card.origin.name, p.x.toFloat() + CanvasLayout.CARD_W.toFloat() - 12f, metaBaseline, paints.monoSmall)
        paints.monoSmall.textAlign = Paint.Align.LEFT

        paints.title.textSize = 15f
        paints.title.color = c.text.toArgb()
        val lines = wrapText(paints.title, card.title, 212f, 2)
        var baseline = p.y.toFloat() + 49f
        for (line in lines) {
            canvas.drawText(line, p.x.toFloat() + 14f, baseline, paints.title)
            baseline += 19f
        }

        // Subject pill bottom-left.
        paints.monoSmall.textSize = 10f
        val subjectLabel = ellipsize(paints.monoSmall, card.subject.ifBlank { "GENERAL" }, 96f)
        val sw = paints.monoSmall.measureText(subjectLabel) + 16f
        val pillLeft = p.x.toFloat() + 12f
        val pillTop = p.y.toFloat() + CanvasLayout.CARD_H.toFloat() - 34f
        val pillCorner = CornerRadius(10.5f, 10.5f)
        drawRoundRect(
            color = c.surfaceRaised.copy(alpha = 0.55f),
            topLeft = Offset(pillLeft, pillTop),
            size = Size(sw, 21f),
            cornerRadius = pillCorner,
        )
        drawRoundRect(
            color = c.borderStrong.copy(alpha = 0.55f),
            topLeft = Offset(pillLeft, pillTop),
            size = Size(sw, 21f),
            cornerRadius = pillCorner,
            style = Stroke(width = 1f),
        )
        paints.monoSmall.color = c.mutedText.toArgb()
        paints.monoSmall.textAlign = Paint.Align.LEFT
        canvas.drawText(subjectLabel, pillLeft + 8f, pillTop + 14f, paints.monoSmall)

        // Links count bottom-right.
        paints.mono.textSize = 11f
        paints.mono.color = c.mutedText.toArgb()
        paints.mono.textAlign = Paint.Align.RIGHT
        canvas.drawText(
            linkCountText(card.linkCount),
            p.x.toFloat() + CanvasLayout.CARD_W.toFloat() - 12f,
            p.y.toFloat() + CanvasLayout.CARD_H.toFloat() - 13f,
            paints.mono,
        )
        paints.mono.textAlign = Paint.Align.LEFT
    }
}

private fun DrawScope.drawWebView(
    model: CanvasModel,
    positions: Map<String, CardPos>,
    selectedId: String?,
    selectedLinkKey: String?,
    c: SymposiumColors,
    paints: StagePaints,
) {
    val canvas = drawContext.canvas.nativeCanvas
    val radiusById = model.cards.associate { it.id to WebView.webNodeSize(it.linkCount) / 2.0 }
    val threads = WebView.webThreadsForLinks(model.links, positions, radiusById)
    val under = lerp(c.accent, c.text, 0.5f)
    val glow = lerp(c.accent, c.text, 0.38f)
    val inactiveMain = lerp(c.borderStrong, c.text, 0.42f)

    // Threads.
    threads.forEachIndexed { index, item ->
        val thread = item.thread
        val link = item.link
        val key = linkKey(link.sourceId, link.targetId)
        val active = selectedLinkKey == key || selectedId == link.sourceId || selectedId == link.targetId
        val path = Path()
        path.moveTo(thread.start.x.toFloat(), thread.start.y.toFloat())
        path.quadraticBezierTo(
            thread.control.x.toFloat(),
            thread.control.y.toFloat(),
            thread.end.x.toFloat(),
            thread.end.y.toFloat(),
        )
        drawPath(
            path = path,
            color = under.copy(alpha = if (active) 0.24f else 0.14f),
            style = Stroke(width = 10f, cap = StrokeCap.Round),
        )
        drawPath(
            path = path,
            color = glow.copy(alpha = if (active) 0.36f else 0.22f),
            style = Stroke(width = 4.5f, cap = StrokeCap.Round),
        )
        drawPath(
            path = path,
            color = (if (active) c.accent else inactiveMain).copy(alpha = if (active) 1f else 0.72f),
            style = Stroke(width = if (active) 2.2f else 1.25f, cap = StrokeCap.Round),
        )
        drawPath(
            path = path,
            color = c.accent.copy(alpha = if (active) 0.55f else 0.26f),
            style = Stroke(
                width = 1f,
                cap = StrokeCap.Round,
                pathEffect = PathEffect.dashPathEffect(floatArrayOf(10f, 46f), index * 13f),
            ),
        )
    }

    // Link chips between threads and nodes.
    threads.forEach { item ->
        val link = item.link
        val key = linkKey(link.sourceId, link.targetId)
        val active = selectedLinkKey == key || selectedId == link.sourceId || selectedId == link.targetId
        val lbl = item.thread.label
        drawChipAt(lbl.x, lbl.y, link.label, active, 52f, 22f, c, paints)
    }

    // Nodes.
    for (card in model.cards) {
        val p = positions[card.id] ?: continue
        val center = WebView.webNodeCenter(p)
        val r = radiusById[card.id] ?: (WebView.webNodeSize(card.linkCount) / 2.0)
        val active = selectedId == card.id
        val cx = center.x.toFloat()
        val cy = center.y.toFloat()
        val rf = r.toFloat()
        drawCircle(c.accent.copy(alpha = 0.10f), radius = rf * 1.55f, center = Offset(cx, cy))
        drawCircle(c.accent.copy(alpha = 0.14f), radius = rf * 1.2f, center = Offset(cx, cy))
        val coreR = if (active) rf * 1.08f else rf
        val brush = Brush.radialGradient(
            colors = listOf(
                lerp(c.text, Color.White, 0.62f),
                lerp(c.accent, c.text, 0.22f),
                c.accent,
                lerp(c.accent, c.background, 0.45f),
            ),
            center = Offset(cx - coreR * 0.32f, cy - coreR * 0.36f),
            radius = coreR * 1.9f,
        )
        drawCircle(brush = brush, radius = coreR, center = Offset(cx, cy))
        drawCircle(
            color = c.text.copy(alpha = 0.4f),
            radius = coreR,
            center = Offset(cx, cy),
            style = Stroke(width = 1.5f),
        )

        // Label pill at top.
        val raw = card.title.trim().ifEmpty { "Entry" }
        val label = if (raw.length > 20) raw.take(20) + "…" else raw
        paints.monoSmall.textSize = 10f
        val tw = paints.monoSmall.measureText(label)
        val pw = min(tw + 18f, 150f)
        val top = cy + rf + 7f
        val left = cx - pw / 2f
        val pillCorner = CornerRadius(10f, 10f)
        val fill = cardFillOf(c)
        drawRoundRect(
            color = fill.copy(alpha = 0.92f),
            topLeft = Offset(left, top),
            size = Size(pw, 20f),
            cornerRadius = pillCorner,
        )
        drawRoundRect(
            color = if (active) c.accent else c.borderStrong,
            topLeft = Offset(left, top),
            size = Size(pw, 20f),
            cornerRadius = pillCorner,
            style = Stroke(width = 1f),
        )
        paints.monoSmall.color = (if (active) c.accent else c.mutedText).toArgb()
        paints.monoSmall.textAlign = Paint.Align.CENTER
        canvas.drawText(ellipsize(paints.monoSmall, label, 132f), cx, top + 14f, paints.monoSmall)
        paints.monoSmall.textAlign = Paint.Align.LEFT
    }
}
