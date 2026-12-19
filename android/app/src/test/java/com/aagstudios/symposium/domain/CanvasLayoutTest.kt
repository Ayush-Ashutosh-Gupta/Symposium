package com.aagstudios.symposium.domain

import com.aagstudios.symposium.data.EntityTypes
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class CanvasLayoutTest {
    private fun overlapsAny(pos: Map<String, CardPos>): Boolean {
        val items = pos.entries.toList()
        for (i in items.indices) {
            for (j in i + 1 until items.size) {
                if (CanvasLayout.rectsOverlap(
                        items[i].value, CanvasLayout.CARD_W, CanvasLayout.CARD_H,
                        items[j].value, CanvasLayout.CARD_W, CanvasLayout.CARD_H,
                    )
                ) return true
            }
        }
        return false
    }

    @Test
    fun layoutCards_placesFourAcrossWithoutOverlap() {
        val ids = (1..10).map { "c$it" }
        val pos = CanvasLayout.layoutCards(ids, emptyMap())
        assertEquals(10, pos.size)
        assertFalse(overlapsAny(pos))
        assertEquals(CanvasLayout.slotPosition(0, 0), pos["c1"])
        assertEquals(CanvasLayout.slotPosition(3, 0), pos["c4"])
        assertEquals(CanvasLayout.slotPosition(0, 1), pos["c5"])
    }

    @Test
    fun layoutCards_keepsSavedPositions() {
        val saved = mapOf("c1" to CardPos(700.0, 400.0))
        val pos = CanvasLayout.layoutCards(listOf("c1", "c2"), saved)
        assertEquals(CardPos(700.0, 400.0), pos["c1"])
        assertTrue(pos["c2"] != null)
    }

    @Test
    fun layoutCards_wideSavedCardPushesNextCard() {
        val saved = mapOf("wide" to CanvasLayout.slotPosition(0, 0))
        val pos = CanvasLayout.layoutCards(listOf("wide", "next"), saved, w = 600.0)
        assertEquals(CanvasLayout.slotPosition(2, 0), pos["next"])
    }

    @Test
    fun layoutCards_skipsCellsTakenBySavedCards() {
        val saved = mapOf("saved" to CanvasLayout.slotPosition(0, 0))
        val pos = CanvasLayout.layoutCards(listOf("saved", "new"), saved)
        assertEquals(CanvasLayout.slotPosition(1, 0), pos["new"])
    }

    @Test
    fun fitTransform_scalesDownLargeBounds() {
        val t = CanvasLayout.fitTransform(Bounds(2000.0, 1000.0), Bounds(400.0, 800.0))
        assertTrue(t.scale < 1.0)
        assertTrue(t.tx >= 0.0)
        assertTrue(t.ty >= 0.0)
    }

    @Test
    fun fitTransform_neverScalesUp() {
        val t = CanvasLayout.fitTransform(Bounds(100.0, 100.0), Bounds(1000.0, 1000.0))
        assertEquals(1.0, t.scale, 0.0001)
    }

    @Test
    fun clampPos_keepsCardsInBounds() {
        val bounds = Bounds(1000.0, 600.0)
        val clamped = CanvasLayout.clampPos(CardPos(-99999.0, 99999.0), bounds)
        assertTrue(clamped.x > -1000.0)
        assertTrue(clamped.y <= 600.0 - CanvasLayout.CARD_H)
        val inside = CardPos(100.0, 100.0)
        assertEquals(inside, CanvasLayout.clampPos(inside, bounds))
    }

    @Test
    fun numberLinks_labelsSeparateSeriesAndDropsSelfAndDuplicates() {
        val ordered = listOf(
            LinkSpec("a", "b", EntityTypes.SELF_OBSERVATION, EntityTypes.OBSERVATION),
            LinkSpec("x", "y", EntityTypes.OBSERVATION, EntityTypes.CONNECTION),
            LinkSpec("a", "a", EntityTypes.SELF_OBSERVATION, EntityTypes.SELF_OBSERVATION),
            LinkSpec("b", "a", EntityTypes.OBSERVATION, EntityTypes.SELF_OBSERVATION),
            LinkSpec("d", "e", EntityTypes.SELF_OBSERVATION, EntityTypes.SELF_STRING),
            LinkSpec("f", "g", EntityTypes.OBSERVATION, EntityTypes.CONNECTION),
        )
        val links = CanvasLayout.numberLinks(ordered)
        assertEquals(listOf("SS-01", "CN-01", "SS-02", "CN-02"), links.map { it.label })

        val single = CanvasLayout.numberLinks(
            listOf(
                LinkSpec("a", "b", EntityTypes.SELF_STRING, EntityTypes.CONNECTION),
                LinkSpec("b", "a", EntityTypes.CONNECTION, EntityTypes.SELF_STRING),
                LinkSpec("a", "a", EntityTypes.SELF_STRING, EntityTypes.SELF_STRING),
            ),
        )
        assertEquals(1, single.size)
        assertEquals("CN-01", single[0].label)
        assertEquals("cn", single[0].kind)
    }

    @Test
    fun linkKind_ssWhenEitherSideIsSelfObservation() {
        assertEquals("ss", CanvasLayout.linkKind(EntityTypes.SELF_OBSERVATION, EntityTypes.OBSERVATION))
        assertEquals("ss", CanvasLayout.linkKind(EntityTypes.OBSERVATION, EntityTypes.SELF_OBSERVATION))
        assertEquals("cn", CanvasLayout.linkKind(EntityTypes.OBSERVATION, EntityTypes.CONNECTION))
        assertEquals("cn", CanvasLayout.linkKind(EntityTypes.SELF_STRING, EntityTypes.CONNECTION))
        assertEquals("SS-01", CanvasLayout.linkLabel("ss", 1))
        assertEquals("CN-12", CanvasLayout.linkLabel("cn", 12))
    }

    @Test
    fun linkPath_sameRowUsesSideAnchors() {
        val path = CanvasLayout.linkPath(CardPos(0.0, 0.0), CardPos(400.0, 0.0))
        assertEquals("M 240 66 L 400 66", path.d)
        assertEquals(2, path.points.size)
        assertEquals(320.0, path.chip.x, 0.001)
        assertEquals(66.0, path.chip.y, 0.001)
    }

    @Test
    fun linkPath_diagonalRouteUsesMidYAndChipBetween() {
        val a = CardPos(24.0, 24.0)
        val b = CanvasLayout.slotPosition(1, 1)
        val path = CanvasLayout.linkPath(a, b)
        assertTrue(path.d.contains("L 144 180"))
        val anchors = CanvasLayout.linkAnchors(a, b)
        assertEquals(180.0, anchors.midY, 0.001)
        assertEquals(180.0, path.chip.y, 0.001)
        assertTrue(path.chip.x > 24.0 && path.chip.x < CanvasLayout.slotPosition(1, 1).x + CanvasLayout.CARD_W)
        assertEquals(306.0, path.chip.x, 0.001)
        assertEquals(anchors.from.y, anchors.from.y, 0.001)
        assertEquals(156.0, anchors.from.y, 0.001)
        assertEquals(228.0, anchors.to.y, 0.001)
    }

    @Test
    fun canvasBounds_coversAllCards() {
        val positions = listOf(CanvasLayout.slotPosition(0, 0), CanvasLayout.slotPosition(3, 2))
        val bounds = CanvasLayout.canvasBounds(positions)
        assertTrue(bounds.w >= CanvasLayout.slotPosition(3, 2).x + CanvasLayout.CARD_W + CanvasLayout.ORIGIN_X)
        assertTrue(bounds.h >= CanvasLayout.slotPosition(3, 2).y + CanvasLayout.CARD_H + CanvasLayout.ORIGIN_Y)
    }

    @Test
    fun cellsOf_wideCardCoversSeveralColumns() {
        val cells = CanvasLayout.cellsOf(CanvasLayout.slotPosition(0, 0), w = 600.0)
        assertTrue("0:0" in cells)
        assertTrue("1:0" in cells)
        assertFalse("2:0" in cells)
    }
}
