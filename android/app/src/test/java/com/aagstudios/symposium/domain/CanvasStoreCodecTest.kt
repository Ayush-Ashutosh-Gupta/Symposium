package com.aagstudios.symposium.domain

import com.aagstudios.symposium.data.CanvasStoreCodec
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class CanvasStoreCodecTest {
    @Test
    fun roundTrip_keepsFinitePositions() {
        val positions = mapOf(
            "a" to CardPos(10.0, 20.0),
            "b" to CardPos(-300.5, 400.25),
        )
        val text = CanvasStoreCodec.encodePositions(positions)
        assertEquals(positions, CanvasStoreCodec.parsePositions(text))
    }

    @Test
    fun encode_skipsNonFiniteValues() {
        val positions = linkedMapOf(
            "ok" to CardPos(1.0, 2.0),
            "bad" to CardPos(Double.NaN, 2.0),
            "inf" to CardPos(1.0, Double.POSITIVE_INFINITY),
        )
        val parsed = CanvasStoreCodec.parsePositions(CanvasStoreCodec.encodePositions(positions))
        assertEquals(setOf("ok"), parsed.keys)
    }

    @Test
    fun parse_handlesMissingAndGarbageInput() {
        assertTrue(CanvasStoreCodec.parsePositions(null).isEmpty())
        assertTrue(CanvasStoreCodec.parsePositions("nope").isEmpty())
        assertTrue(CanvasStoreCodec.parsePositions("[1,2,3]").isEmpty())
        assertTrue(CanvasStoreCodec.parsePositions("""{"a":{"x":"abc","y":2}}""").isEmpty())
        assertTrue(CanvasStoreCodec.parsePositions("""{"a":{"x":1}}""").isEmpty())
    }

    @Test
    fun parse_skipsOutOfRangePositions() {
        val text = """{"far":{"x":-20000,"y":10},"huge":{"x":10,"y":200000},"ok":{"x":50,"y":60}}"""
        val parsed = CanvasStoreCodec.parsePositions(text)
        assertEquals(setOf("ok"), parsed.keys)
        assertEquals(CardPos(50.0, 60.0), parsed["ok"])
    }

    @Test
    fun snap_roundsToWholePixels() {
        assertEquals(CardPos(10.0, 21.0), CanvasStoreCodec.snap(CardPos(9.6, 20.5)))
        assertEquals(CardPos(-3.0, -4.0), CanvasStoreCodec.snap(CardPos(-3.4, -3.6)))
    }
}
