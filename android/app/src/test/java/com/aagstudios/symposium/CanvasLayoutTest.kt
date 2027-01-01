package com.aagstudios.symposium

import org.junit.Test
import org.junit.Assert.*

class CanvasLayoutTest {

    @Test
    fun layoutCards_emptyList_returnsEmpty() {
        val result = com.aagstudios.symposium.ui.playground.layoutCards(
            emptyList<com.aagstudios.symposium.domain.EntityRecord>(),
            emptyMap<String, Pair<Float, Float>>(),
            com.aagstudios.symposium.ui.playground.Transform()
        )
        assertTrue(result.isEmpty())
    }

    @Test
    fun layoutCards_withEntity_returnsOffset() {
        val entity = com.aagstudios.symposium.domain.EntityRecord("id1", "Title", "Desc", 1L, 1L)
        val positions = mapOf("id1" to Pair(50.0f, 60.0f))
        val transform = com.aagstudios.symposium.ui.playground.Transform(1f, 0f, 0f, 1f, 0f, 0f)
        val result = com.aagstudios.symposium.ui.playground.layoutCards(
            listOf(entity), positions, transform
        )
        assertTrue(result.isNotEmpty())
        assertEquals("id1", result[0].first.id)
    }
}