package com.aagstudios.symposium.domain

import com.aagstudios.symposium.data.EntityRecord
import com.aagstudios.symposium.data.EntityTypes
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class CanvasModelTest {
    private fun entity(
        id: String,
        type: String,
        title: String,
        createdAt: String = "2026-01-01T00:00:00Z",
        content: JSONObject = JSONObject(),
    ) = EntityRecord(
        id = id,
        entityType = type,
        title = title,
        summary = null,
        contentJson = content.toString(),
        createdAt = createdAt,
        updatedAt = createdAt,
        revealedAt = null,
        hasStage2 = false,
    )

    @Test
    fun typeLabelFor_matchesWebsite() {
        assertEquals("SELF-OBSERVATION", CanvasModelRules.typeLabelFor(EntityTypes.SELF_OBSERVATION))
        assertEquals("OBSERVATION", CanvasModelRules.typeLabelFor(EntityTypes.OBSERVATION))
        assertEquals("CONNECTION", CanvasModelRules.typeLabelFor(EntityTypes.CONNECTION))
        assertEquals("SELF-STRING", CanvasModelRules.typeLabelFor(EntityTypes.SELF_STRING))
        assertEquals("ENTRY", CanvasModelRules.typeLabelFor("other"))
    }

    @Test
    fun originOf_selfObservationIsAlwaysSelf() {
        assertEquals(CanvasOrigin.SELF, CanvasModelRules.originOf(EntityTypes.SELF_OBSERVATION, "ai"))
        assertEquals(CanvasOrigin.SELF, CanvasModelRules.originOf(EntityTypes.SELF_OBSERVATION, null))
        assertEquals(CanvasOrigin.AI, CanvasModelRules.originOf(EntityTypes.OBSERVATION, "ai"))
        assertEquals(CanvasOrigin.MANUAL, CanvasModelRules.originOf(EntityTypes.OBSERVATION, "manual"))
        assertEquals(CanvasOrigin.MANUAL, CanvasModelRules.originOf(EntityTypes.OBSERVATION, null))
        assertEquals(CanvasOrigin.SELF, CanvasModelRules.originOf(EntityTypes.OBSERVATION, "self"))
    }

    @Test
    fun subjectOf_prefersFirstTagThenTitleWordThenGeneral() {
        assertEquals("OPTICS", CanvasModelRules.subjectOf("Anything", JSONObject().put("tags", JSONArray().put("optics")).toString()))
        assertEquals("BIOLOGY", CanvasModelRules.subjectOf("Why biology matters in art", "{}"))
        assertEquals("GENERAL", CanvasModelRules.subjectOf("A quiet walk", "{}"))
        assertEquals("GENERAL", CanvasModelRules.subjectOf("A quiet walk", null))
    }

    @Test
    fun buildCanvasModel_buildsCardsAndNumberedLink() {
        val s1 = entity(
            "s1", EntityTypes.SELF_OBSERVATION, "My lens note",
            createdAt = "2026-01-02T00:00:00Z",
            content = JSONObject().put("tags", JSONArray().put("optics")),
        )
        val o1 = entity(
            "o1", EntityTypes.OBSERVATION, "Light and glass",
            createdAt = "2026-01-01T00:00:00Z",
            content = JSONObject().put(
                "links",
                JSONArray().put(
                    JSONObject().put("targetId", "s1").put("targetType", EntityTypes.SELF_OBSERVATION).put("note", "Both entries mention light."),
                ),
            ).put("origin", "ai"),
        )
        val model = CanvasModelRules.buildCanvasModel(listOf(s1, o1), mapOf("o1" to "ai"))
        assertEquals(2, model.cards.size)

        val sCard = model.cards.first { it.id == "s1" }
        assertEquals("SELF-OBSERVATION", sCard.typeLabel)
        assertEquals(CanvasOrigin.SELF, sCard.origin)
        assertEquals("OPTICS", sCard.subject)
        assertEquals(1, sCard.linkCount)

        val oCard = model.cards.first { it.id == "o1" }
        assertEquals("OBSERVATION", oCard.typeLabel)
        assertEquals(CanvasOrigin.AI, oCard.origin)
        assertEquals(1, oCard.linkCount)

        assertEquals(1, model.links.size)
        assertEquals("SS-01", model.links[0].label)
        assertEquals("o1", model.links[0].sourceId)
        assertEquals("s1", model.links[0].targetId)
        assertEquals("Both entries mention light.", model.links[0].shared)
    }

    @Test
    fun buildCanvasModel_ordersLinksOldestFirstAndSeparatesKinds() {
        val a = entity(
            "a", EntityTypes.OBSERVATION, "A", createdAt = "2026-01-03T00:00:00Z",
            content = JSONObject().put(
                "links",
                JSONArray().put(
                    JSONObject().put("targetId", "b").put("targetType", EntityTypes.OBSERVATION).put("note", "Both mention light."),
                ),
            ),
        )
        val b = entity("b", EntityTypes.OBSERVATION, "B", createdAt = "2026-01-02T00:00:00Z")
        val c = entity(
            "c", EntityTypes.SELF_OBSERVATION, "C", createdAt = "2026-01-01T00:00:00Z",
            content = JSONObject().put(
                "links",
                JSONArray().put(
                    JSONObject().put("targetId", "b").put("targetType", EntityTypes.OBSERVATION).put("note", "Both mention light."),
                ),
            ),
        )
        val model = CanvasModelRules.buildCanvasModel(listOf(c, b, a))
        assertEquals(setOf("CN-01", "SS-01"), model.links.map { it.label }.toSet())
        val cn = model.links.first { it.label == "CN-01" }
        assertEquals("a", cn.sourceId)
        assertEquals("b", cn.targetId)
        val ss = model.links.first { it.label == "SS-01" }
        assertEquals("c", ss.sourceId)
        assertEquals("b", ss.targetId)
    }

    @Test
    fun buildCanvasModel_connectionMembersCountAsLinks() {
        val a = entity("a", EntityTypes.OBSERVATION, "A")
        val b = entity("b", EntityTypes.OBSERVATION, "B")
        val k = entity(
            "k", EntityTypes.CONNECTION, "Water",
            content = JSONObject().put("memberIds", JSONArray().put("a").put("b")),
        )
        val model = CanvasModelRules.buildCanvasModel(listOf(a, b, k))
        assertEquals(listOf("CN-01", "CN-02"), model.links.map { it.label })
        assertEquals(2, model.cards.first { it.id == "k" }.linkCount)
        assertEquals(1, model.cards.first { it.id == "a" }.linkCount)
        assertEquals(1, model.cards.first { it.id == "b" }.linkCount)
    }

    @Test
    fun buildCanvasModel_unlinkedCardHasZeroLinks() {
        val model = CanvasModelRules.buildCanvasModel(listOf(entity("a", EntityTypes.OBSERVATION, "Alone")))
        assertTrue(model.links.isEmpty())
        assertEquals(0, model.cards[0].linkCount)
        assertEquals(1, model.cards.size)
    }

    @Test
    fun buildCanvasModel_emptyList() {
        val model = CanvasModelRules.buildCanvasModel(emptyList())
        assertTrue(model.cards.isEmpty())
        assertTrue(model.links.isEmpty())
    }

    @Test
    fun buildCanvasModel_handlesMalformedContent() {
        val bad = EntityRecord(
            id = "bad",
            entityType = EntityTypes.OBSERVATION,
            title = "Bad",
            summary = null,
            contentJson = "{not json",
            createdAt = "2026-01-01T00:00:00Z",
            updatedAt = "2026-01-01T00:00:00Z",
            revealedAt = null,
            hasStage2 = false,
        )
        val model = CanvasModelRules.buildCanvasModel(listOf(bad))
        assertEquals(1, model.cards.size)
        assertEquals("GENERAL", model.cards[0].subject)
        assertTrue(model.links.isEmpty())
    }

    @Test
    fun buildCanvasModel_handlesManySelfStrings() {
        for (n in listOf(1, 2, 5, 10)) {
            val list = (1..n).map { entity("s$it", EntityTypes.SELF_STRING, "String $it") }
            val model = CanvasModelRules.buildCanvasModel(list)
            assertEquals(n, model.cards.size)
            assertTrue(model.links.isEmpty())
        }
    }
}
