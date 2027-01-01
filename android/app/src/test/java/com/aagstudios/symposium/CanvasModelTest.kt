package com.aagstudios.symposium

import org.junit.Test
import org.junit.Assert.*

class CanvasModelTest {

    @Test
    fun model_emptyByDefault() {
        val model = CanvasModel(emptyList(), emptyList())
        assertTrue(model.cards.isEmpty())
        assertTrue(model.links.isEmpty())
    }

    @Test
    fun model_canHoldEntities() {
        val record = EntityRecord("id1", "Title", "Desc", 1L, 2L)
        val model = CanvasModel(listOf(record), emptyList())
        assertEquals(1, model.cards.size)
        assertEquals("Title", model.cards[0].title)
    }

    @Test
    fun model_linksAreIndependent() {
        val r1 = EntityRecord("1", "A", "", 10L, 20L)
        val r2 = EntityRecord("2", "B", "", 30L, 40L)
        val model = CanvasModel(listOf(r1), listOf(r2))
        assertEquals(1, model.cards.size)
        assertEquals(1, model.links.size)
    }

    @Test
    fun model_multipleCardsAndLinks() {
        val r1 = EntityRecord("1", "A", "Desc1", 1L, 2L)
        val r2 = EntityRecord("2", "B", "Desc2", 3L, 4L)
        val model = CanvasModel(listOf(r1, r2), listOf(r1))
        assertEquals(2, model.cards.size)
        assertEquals(1, model.links.size)
    }

    @Test
    fun model_cardsHaveNonNullDescription() {
        val record = EntityRecord("id3", "Title", "", 1L, 1L)
        val model = CanvasModel(listOf(record), emptyList())
        assertNotNull(model.cards[0].description)
        assertEquals("", model.cards[0].description)
    }
}