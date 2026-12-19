package com.aagstudios.symposium.domain

import com.aagstudios.symposium.data.EntityRecord
import com.aagstudios.symposium.data.EntityTypes
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class LinkRulesTest {
    private fun entity(
        id: String,
        type: String,
        title: String,
        summary: String? = null,
        content: JSONObject? = JSONObject(),
    ) = EntityRecord(
        id = id,
        entityType = type,
        title = title,
        summary = summary,
        contentJson = (content ?: JSONObject()).toString(),
        createdAt = "2026-01-01T00:00:00Z",
        updatedAt = "2026-01-01T00:00:00Z",
        revealedAt = null,
        hasStage2 = false,
    )

    @Test
    fun allowedLinkTargets_matchWebsiteRules() {
        assertTrue(LinkRules.linkAllowed(EntityTypes.SELF_STRING, EntityTypes.CONNECTION))
        assertFalse(LinkRules.linkAllowed(EntityTypes.OBSERVATION, EntityTypes.SELF_OBSERVATION))
        assertTrue(LinkRules.linkAllowed(EntityTypes.CONNECTION, EntityTypes.OBSERVATION))
        assertFalse(LinkRules.linkAllowed(EntityTypes.CONNECTION, EntityTypes.SELF_STRING))
        assertTrue(LinkRules.linkAllowed(EntityTypes.SELF_OBSERVATION, EntityTypes.SELF_STRING))
        assertTrue(LinkRules.linkAllowed(EntityTypes.OBSERVATION, EntityTypes.OBSERVATION))
        assertTrue(LinkRules.allowedLinkTargets("unknown").isEmpty())
    }

    @Test
    fun validateLinks_acceptsKnownTargetWithNote() {
        val links = listOf(LinkTarget("t1", EntityTypes.OBSERVATION, "Both mention light."))
        assertNull(
            LinkRules.validateLinks(
                EntityTypes.OBSERVATION,
                links,
                mapOf("t1" to EntityTypes.OBSERVATION),
            ),
        )
    }

    @Test
    fun validateLinks_rejectsEmptyNoteUnknownTargetAndWrongType() {
        val own = mapOf("t1" to EntityTypes.OBSERVATION)
        assertNotNull(
            LinkRules.validateLinks(
                EntityTypes.OBSERVATION,
                listOf(LinkTarget("t1", EntityTypes.OBSERVATION, "   ")),
                own,
            ),
        )
        assertNotNull(
            LinkRules.validateLinks(
                EntityTypes.OBSERVATION,
                listOf(LinkTarget("missing", EntityTypes.OBSERVATION, "Both mention light.")),
                own,
            ),
        )
        assertNotNull(
            LinkRules.validateLinks(
                EntityTypes.OBSERVATION,
                listOf(LinkTarget("t1", EntityTypes.CONNECTION, "Both mention light.")),
                own,
            ),
        )
        assertNotNull(
            LinkRules.validateLinks(
                EntityTypes.CONNECTION,
                listOf(LinkTarget("t1", EntityTypes.OBSERVATION, "Both mention light.")),
                mapOf("t1" to EntityTypes.SELF_STRING),
            ),
        )
    }

    @Test
    fun explainSharedGround_usesTagsSourcesMembersAndTerms() {
        val a = LinkRules.linkSubjectOf("a", EntityTypes.OBSERVATION, "Light", null, JSONObject().put("tags", JSONArray().put("optics")))
        val b = LinkRules.linkSubjectOf("b", EntityTypes.OBSERVATION, "Lenses", null, JSONObject().put("tags", JSONArray().put("Optics")))
        assertEquals("Both entries use the tag \"optics\".", LinkRules.explainSharedGround(a, b))

        val srcA = LinkRules.linkSubjectOf(
            "c", EntityTypes.OBSERVATION, "A", null,
            JSONObject().put("sources", JSONArray().put(JSONObject().put("label", "NASA").put("url", "https://nasa.gov"))),
        )
        val srcB = LinkRules.linkSubjectOf(
            "d", EntityTypes.OBSERVATION, "B", null,
            JSONObject().put("sources", JSONArray().put(JSONObject().put("label", "NASA").put("url", "https://nasa.gov"))),
        )
        assertEquals("Both entries cite the same source.", LinkRules.explainSharedGround(srcA, srcB))

        val obs = LinkRules.linkSubjectOf("o", EntityTypes.OBSERVATION, "Waves", "Ocean waves and tides", JSONObject())
        val conn = LinkRules.linkSubjectOf(
            "k", EntityTypes.CONNECTION, "Water",
            null,
            JSONObject().put("memberIds", JSONArray().put("o")),
        )
        assertEquals(
            "\u201CWaves\u201D is a member of the Connection \u201CWater\u201D.",
            LinkRules.explainSharedGround(conn, obs),
        )
        assertEquals(
            "\u201CWaves\u201D is a member of the Connection \u201CWater\u201D.",
            LinkRules.explainSharedGround(obs, conn),
        )

        val plain = LinkRules.linkSubjectOf("x", EntityTypes.OBSERVATION, "Quiet", null, JSONObject())
        assertNull(LinkRules.explainSharedGround(plain, LinkRules.linkSubjectOf("y", EntityTypes.OBSERVATION, "Calm", null, JSONObject())))
    }

    @Test
    fun explainSharedGround_findsConnectionHoldingBoth() {
        val a = LinkRules.linkSubjectOf("a", EntityTypes.OBSERVATION, "Waves", "Ocean tides", JSONObject())
        val b = LinkRules.linkSubjectOf("b", EntityTypes.OBSERVATION, "Currents", "Deep sea flow", JSONObject())
        val holder = LinkRules.linkSubjectOf(
            "k", EntityTypes.CONNECTION, "Water",
            null,
            JSONObject().put("memberIds", JSONArray().put("a").put("b")),
        )
        val all = listOf(a, b, holder)
        assertEquals(
            "Both entries are members of the Connection \u201CWater\u201D.",
            LinkRules.explainSharedGround(a, b, all),
        )
    }

    @Test
    fun sharedMentionsGround_checksQuotedWords() {
        val ground = "Both entries mention \"ocean\"."
        assertTrue(LinkRules.sharedMentionsGround("Both mention ocean waves.", ground))
        assertTrue(LinkRules.sharedMentionsGround("Both mention OCEAN.", ground))
        assertFalse(LinkRules.sharedMentionsGround("Both mention light.", ground))
        assertFalse(LinkRules.sharedMentionsGround("", ground))
    }

    @Test
    fun matchRelatedTitles_dropsUnknownSelfAndWrongClaims() {
        val s1 = entity(
            "s1", EntityTypes.SELF_OBSERVATION, "My lens note", "Light bends in glass.",
            JSONObject().put("tags", JSONArray().put("optics")),
        )
        val o1 = entity(
            "o1", EntityTypes.OBSERVATION, "Light and glass", "Light bends in glass.",
            JSONObject().put("tags", JSONArray().put("optics")),
        )
        val s2 = entity(
            "s2", EntityTypes.SELF_OBSERVATION, "My other note", "Some unrelated diary text.",
            JSONObject().put("tags", JSONArray().put("grammar")),
        )
        val all = listOf(s1, o1, s2)

        val links = LinkRules.matchRelatedTitles(
            entities = all,
            suggestions = listOf(
                RelatedSuggestion("Ghost entry", "Both mention optics."),
                RelatedSuggestion("My lens note", "Both mention optics."),
                RelatedSuggestion("My other note", "Both mention optics."),
                RelatedSuggestion("Light and glass", "Both entries mention \"ocean\"."),
            ),
            sourceId = "s1",
            sourceType = EntityTypes.SELF_OBSERVATION,
        )
        assertTrue(links.isEmpty())
    }

    @Test
    fun matchRelatedTitles_keepsValidObservationLink() {
        val s1 = entity(
            "s1", EntityTypes.SELF_OBSERVATION, "My lens note", "Light bends in glass.",
            JSONObject().put("tags", JSONArray().put("optics")),
        )
        val o1 = entity(
            "o1", EntityTypes.OBSERVATION, "Light and glass", "Light bends in glass.",
            JSONObject().put("tags", JSONArray().put("optics")),
        )
        val links = LinkRules.matchRelatedTitles(
            entities = listOf(s1, o1),
            suggestions = listOf(
                RelatedSuggestion("Light and glass", "Both entries mention \"optics\"."),
            ),
            sourceId = "s1",
            sourceType = EntityTypes.SELF_OBSERVATION,
        )
        assertEquals(1, links.size)
        assertEquals("o1", links[0].targetId)
        assertEquals(EntityTypes.OBSERVATION, links[0].targetType)
        assertEquals("Both entries use the tag \"optics\".", links[0].note)
    }

    @Test
    fun matchRelatedTitles_dropsTargetTypeNotAllowedForSource() {
        val s1 = entity(
            "s1", EntityTypes.SELF_OBSERVATION, "My lens note", "Light bends in glass.",
            JSONObject().put("tags", JSONArray().put("optics")),
        )
        val o1 = entity(
            "o1", EntityTypes.OBSERVATION, "Light and glass", "Light bends in glass.",
            JSONObject().put("tags", JSONArray().put("optics")),
        )
        val links = LinkRules.matchRelatedTitles(
            entities = listOf(s1, o1),
            suggestions = listOf(RelatedSuggestion("My lens note", "Both mentions optics.")),
            sourceId = "o1",
            sourceType = EntityTypes.OBSERVATION,
        )
        assertTrue(links.isEmpty())
    }
}
