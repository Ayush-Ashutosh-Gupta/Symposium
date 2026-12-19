package com.aagstudios.symposium.domain

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.hypot

class WebViewTest {
    private fun dist(a: WebPoint, b: WebPoint): Double = hypot(a.x - b.x, a.y - b.y)

    @Test
    fun webNodeSize_growsWithLinksAndCaps() {
        assertEquals(32.0, WebView.webNodeSize(0), 0.0001)
        assertEquals(32.0, WebView.webNodeSize(-3), 0.0001)
        assertEquals(32.0 + 4.5 * 3, WebView.webNodeSize(3), 0.0001)
        assertEquals(32.0 + 4.5 * 7, WebView.webNodeSize(7), 0.0001)
        assertEquals(32.0 + 4.5 * 7, WebView.webNodeSize(50), 0.0001)
    }

    @Test
    fun webNodeCenter_isCardCenter() {
        val c = WebView.webNodeCenter(CardPos(100.0, 50.0))
        assertEquals(100.0 + CanvasLayout.CARD_W / 2, c.x, 0.0001)
        assertEquals(50.0 + CanvasLayout.CARD_H / 2, c.y, 0.0001)
    }

    @Test
    fun webThread_startsAndEndsOnCircleEdges() {
        val a = WebNodeCircle(0.0, 0.0, 20.0)
        val b = WebNodeCircle(200.0, 0.0, 30.0)
        val t = WebView.webThread(a, b)
        assertNotNull(t)
        t!!
        assertEquals(20.0, t.start.x, 0.0001)
        assertEquals(0.0, t.start.y, 0.0001)
        assertEquals(170.0, t.end.x, 0.0001)
        assertEquals(0.0, t.end.y, 0.0001)
        assertEquals(a.radius, dist(t.start, WebPoint(a.x, a.y)), 0.0001)
        assertEquals(b.radius, dist(t.end, WebPoint(b.x, b.y)), 0.0001)
        assertTrue(t.label.x in t.start.x..t.end.x)
    }

    @Test
    fun pointOnWebThread_hitsEndsAndMidLabel() {
        val a = WebNodeCircle(0.0, 0.0, 20.0)
        val b = WebNodeCircle(200.0, 100.0, 20.0)
        val t = WebView.webThread(a, b)!!
        val p0 = WebView.pointOnWebThread(t, 0.0)
        val p1 = WebView.pointOnWebThread(t, 1.0)
        val mid = WebView.pointOnWebThread(t, 0.5)
        assertEquals(t.start.x, p0.x, 0.0001)
        assertEquals(t.start.y, p0.y, 0.0001)
        assertEquals(t.end.x, p1.x, 0.0001)
        assertEquals(t.end.y, p1.y, 0.0001)
        assertEquals(t.label.x, mid.x, 0.0001)
        assertEquals(t.label.y, mid.y, 0.0001)
    }

    @Test
    fun webThread_swappedDirectionGivesSameControl() {
        val a = WebNodeCircle(0.0, 0.0, 20.0)
        val b = WebNodeCircle(200.0, 100.0, 20.0)
        val fwd = WebView.webThread(a, b)!!
        val rev = WebView.webThread(b, a)!!
        assertEquals(fwd.control.x, rev.control.x, 0.0001)
        assertEquals(fwd.control.y, rev.control.y, 0.0001)
        assertEquals(fwd.label.x, rev.label.x, 0.0001)
        assertEquals(fwd.label.y, rev.label.y, 0.0001)
        assertEquals(fwd.start.x, rev.end.x, 0.0001)
        assertEquals(fwd.start.y, rev.end.y, 0.0001)
    }

    @Test
    fun webThread_overlappingNodesStayFinite() {
        val t = WebView.webThread(WebNodeCircle(0.0, 0.0, 50.0), WebNodeCircle(10.0, 0.0, 50.0))
        assertNotNull(t)
        t!!
        assertTrue(t.start.x.isFinite() && t.start.y.isFinite())
        assertTrue(t.end.x.isFinite() && t.end.y.isFinite())
        assertTrue(t.control.x.isFinite() && t.control.y.isFinite())
        assertTrue(t.label.x.isFinite() && t.label.y.isFinite())
    }

    @Test
    fun webThread_sameCenterIsNull() {
        assertNull(WebView.webThread(WebNodeCircle(5.0, 5.0, 10.0), WebNodeCircle(5.0, 5.0, 10.0)))
    }

    private data class FakeLink(
        override val sourceId: String,
        override val targetId: String,
        override val label: String,
    ) : WebLinkLike

    @Test
    fun webThreadsForLinks_skipsMissingPositions() {
        val links = listOf(
            FakeLink("a", "b", "SS-01"),
            FakeLink("a", "gone", "SS-02"),
        )
        val positions = mapOf("a" to CardPos(0.0, 0.0), "b" to CardPos(500.0, 0.0))
        val out = WebView.webThreadsForLinks(links, positions, emptyMap())
        assertEquals(1, out.size)
        assertEquals("SS-01", out[0].link.label)
    }

    @Test
    fun webThreadsForLinks_usesRadiusMapAndDefaults() {
        val links = listOf(FakeLink("a", "b", "SS-01"))
        val far = mapOf("a" to CardPos(0.0, 0.0), "b" to CardPos(600.0, 0.0))
        val defaultOut = WebView.webThreadsForLinks(links, far, emptyMap())
        val bigOut = WebView.webThreadsForLinks(links, far, mapOf("a" to 60.0, "b" to 60.0))
        assertEquals(1, defaultOut.size)
        assertEquals(1, bigOut.size)
        assertTrue(bigOut[0].thread.start.x > defaultOut[0].thread.start.x)
        assertTrue(bigOut[0].thread.end.x < defaultOut[0].thread.end.x)
    }
}
