package com.aagstudios.symposium.domain

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class EntityContentTest {
    private val stage1 = Stage1Draft(
        hook = "Hook text",
        centralQuestion = "Why?",
        questions = listOf("Q1", "Q2"),
        initialUnderstanding = "Start here",
        reasonsToInvestigate = listOf("R1"),
    )

    private val stage2 = Stage2Draft(
        explanation = "A long enough explanation of the idea and its parts.",
        principles = listOf("P1"),
        mechanisms = "Mechanism text",
        history = "History text",
        mathematics = "Math text",
        applications = listOf("A1"),
        examples = listOf("E1"),
        relatedConcepts = listOf("C1"),
        furtherQuestions = listOf("F1"),
        sources = listOf(SourceDraft("NASA", "https://nasa.gov")),
    )

    @Test
    fun emptyObservation_matchesWebsiteShape() {
        val content = EntityContent.emptyObservation()
        assertTrue(content.has("notebook"))
        assertTrue(content.getJSONObject("notebook").has("researchNotes"))
        assertTrue(content.has("stage1"))
        assertEquals(0, content.getJSONArray("tags").length())
        assertNotNull(EntityContent.parseStage1FromContent(content))
        assertFalse(EntityContent.parseStage1FromContent(content)!!.hasAnyContent())
    }

    @Test
    fun observationWithStage1_roundTripsThroughReader() {
        val content = EntityContent.observationWithStage1(stage1, listOf(SourceDraft("NASA", "https://nasa.gov")))
        val parsed = EntityContent.parseStage1FromContent(content)
        assertEquals(stage1, parsed)
        assertEquals(listOf("NASA"), EntityContent.sourcesFromContent(content).map { it.label })
        assertEquals("Hook text", content.getJSONObject("stage1").getString("hook"))
    }

    @Test
    fun stage2Json_roundTripsThroughReader() {
        val json = EntityContent.stage2Json(stage2)
        val parsed = EntityContent.parseStage2FromJson(json.toString())
        assertEquals(stage2, parsed)
        assertTrue(parsed!!.hasAnyContent())
        assertNull(EntityContent.parseStage2FromJson("{not json"))
        assertNull(EntityContent.parseStage2FromJson(null))
        assertNull(EntityContent.parseStage1FromContent(null))
    }

    @Test
    fun sourcesFromContent_keepsOnlyWebLinks() {
        val content = JSONObject()
            .put(
                "sources",
                org.json.JSONArray()
                    .put(JSONObject().put("label", "ok").put("url", "https://a.test"))
                    .put(JSONObject().put("label", "bad").put("url", "javascript:alert(1)"))
                    .put("plain string"),
            )
        val sources = EntityContent.sourcesFromContent(content)
        assertEquals(listOf("ok"), sources.map { it.label })
    }

    @Test
    fun tagsFromContent_skipsBlankAndNonStrings() {
        val content = JSONObject()
            .put("tags", org.json.JSONArray().put("sky").put("").put("  ").put(7).put("light"))
        assertEquals(listOf("sky", "light"), EntityContent.tagsFromContent(content))
        assertTrue(EntityContent.tagsFromContent(null).isEmpty())
    }

    @Test
    fun selfStringContent_linksBackToObservation() {
        val content = EntityContent.selfStringContent("My reading", listOf("sky"), "obs-1", "Blue Sky")
        assertEquals("", content.getString("body"))
        assertEquals("My reading", content.getString("interpretation"))
        val link = content.getJSONArray("links").getJSONObject(0)
        assertEquals("obs-1", link.getString("targetId"))
        assertEquals("observation", link.getString("targetType"))
        assertTrue(link.getString("note").contains("Blue Sky"))
        assertEquals(listOf("sky"), EntityContent.tagsFromContent(content))
    }
}
