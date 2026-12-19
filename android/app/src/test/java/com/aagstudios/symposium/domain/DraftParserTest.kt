package com.aagstudios.symposium.domain

import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class DraftParserTest {
    private fun jsonArray(vararg values: String) = JSONArray().apply { values.forEach { put(it) } }

    @Test
    fun parseStage1_acceptsStringsAndStringArrays() {
        val raw = JSONObject()
            .put("hook", "Light bends")
            .put("centralQuestion", "Why is the sky blue?")
            .put("questions", jsonArray("What scatters?", "Which color most?"))
            .put("initialUnderstanding", JSONArray().put("First line").put("Second line"))
            .put("reasonsToInvestigate", jsonArray("Everyday sight"))
        val parsed = DraftParser.parseStage1(raw)
        assertNotNull(parsed)
        parsed!!
        assertEquals("Light bends", parsed.hook)
        assertEquals("First line\nSecond line", parsed.initialUnderstanding)
        assertEquals(listOf("What scatters?", "Which color most?"), parsed.questions)
        assertTrue(DraftParser.isStage1Complete(parsed))
    }

    @Test
    fun parseStage1_missingKeysTakeDefaults() {
        val parsed = DraftParser.parseStage1(JSONObject())
        assertNotNull(parsed)
        assertEquals("", parsed!!.hook)
        assertTrue(parsed.questions.isEmpty())
        assertFalse(DraftParser.isStage1Complete(parsed))
    }

    @Test
    fun parseStage1_rejectsWrongTypesAndOversizedLists() {
        assertNull(DraftParser.parseStage1("text"))
        assertNull(DraftParser.parseStage1(JSONObject().put("hook", 5)))
        assertNull(DraftParser.parseStage1(JSONObject().put("hook", JSONObject.NULL)))
        assertNull(DraftParser.parseStage1(JSONObject().put("questions", jsonArray("1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11"))))
        assertNull(DraftParser.parseStage1(JSONObject().put("questions", JSONArray().put(1))))
    }

    @Test
    fun parseStage2_requiresFullExplanationForCompleteness() {
        val short = DraftParser.parseStage2(JSONObject().put("explanation", "Too short."))
        assertNotNull(short)
        assertFalse(DraftParser.isStage2Complete(short!!))
        val full = DraftParser.parseStage2(JSONObject().put("explanation", "A".repeat(40)))
        assertTrue(DraftParser.isStage2Complete(full!!))
        val spaces = DraftParser.parseStage2(JSONObject().put("explanation", "   " + "A".repeat(38) + "   "))
        assertFalse(DraftParser.isStage2Complete(spaces!!))
    }

    @Test
    fun parseStage2_readsSourcesAndDefaults() {
        val raw = JSONObject()
            .put("explanation", "E".repeat(60))
            .put("mechanisms", jsonArray("M one", "M two"))
            .put("principles", jsonArray("P"))
            .put("sources", JSONArray().put(JSONObject().put("label", "NASA").put("url", "https://nasa.gov")))
        val parsed = DraftParser.parseStage2(raw)!!
        assertEquals("M one\nM two", parsed.mechanisms)
        assertEquals(listOf("P"), parsed.principles)
        assertEquals(1, parsed.sources.size)
        assertTrue(parsed.history.isEmpty())
        assertTrue(parsed.furtherQuestions.isEmpty())
    }

    @Test
    fun parseStage2_rejectsBadSources() {
        assertNull(DraftParser.parseStage2(JSONObject().put("sources", JSONObject())))
        assertNull(DraftParser.parseStage2(JSONObject().put("sources", JSONArray().put("https://x.test"))))
        assertNull(
            DraftParser.parseStage2(
                JSONObject().put("sources", JSONArray().put(JSONObject().put("label", "only label"))),
            ),
        )
    }

    @Test
    fun cleanSources_keepsOnlyHttpAndHttps() {
        val draft = Stage2Draft(
            explanation = "E".repeat(50),
            sources = listOf(
                SourceDraft("good", "https://example.com/a"),
                SourceDraft("plain", "http://example.com"),
                SourceDraft("bad", "javascript:alert(1)"),
                SourceDraft("broken", "not a url"),
                SourceDraft("ftp", "ftp://example.com/file"),
            ),
        )
        val cleaned = DraftParser.cleanSources(draft)
        assertEquals(listOf("good", "plain"), cleaned.sources.map { it.label })
    }

    @Test
    fun cleanDraftTags_trimsLowercasesDropsBadEntriesAndDedupes() {
        val tags = listOf(" Sky ", "SKY", "blue-sky", "#hashed", "two words", "", "Light")
        assertEquals(listOf("sky", "blue-sky", "light"), DraftParser.cleanDraftTags(tags))
        assertEquals(12, DraftParser.cleanDraftTags((1..20).map { "t$it" }).size)
        assertEquals(40, DraftParser.cleanDraftTags(listOf("x".repeat(60)))[0].length)
    }

    @Test
    fun parseObservationDraft_readsWholeShape() {
        val data = JSONObject()
            .put("stage1", JSONObject().put("hook", "A hook"))
            .put("stage2", JSONObject().put("explanation", "E".repeat(50)))
            .put("tags", jsonArray("sky", "light"))
            .put("summary", "A short summary.")
            .put("selfString", JSONObject().put("title", "My view").put("interpretation", "I see it."))
            .put("relatedTitles", JSONArray().put(JSONObject().put("title", " Rainbows ").put("shared", " light ")))
        val draft = DraftParser.parseObservationDraft(data)
        assertNotNull(draft)
        draft!!
        assertEquals("A hook", draft.stage1.hook)
        assertEquals(listOf("sky", "light"), draft.tags)
        assertEquals("A short summary.", draft.summary)
        assertEquals("My view", draft.selfString.title)
        assertEquals("Rainbows", draft.relatedTitles[0].title)
        assertEquals("light", draft.relatedTitles[0].shared)
    }

    @Test
    fun parseObservationDraft_handlesSelfStringVariants() {
        val asString = DraftParser.parseSelfStringForTest(JSONObject().put("selfString", "A sentence"))
        assertEquals(SelfStringDraft("A sentence", ""), asString)
        val asNull = DraftParser.parseSelfStringForTest(JSONObject().put("selfString", JSONObject.NULL))
        assertEquals(SelfStringDraft(), asNull)
        val missing = DraftParser.parseSelfStringForTest(JSONObject())
        assertEquals(SelfStringDraft(), missing)
        assertNull(DraftParser.parseObservationDraft(JSONObject().put("selfString", JSONObject().put("title", 3))))
        assertNull(DraftParser.parseObservationDraft(JSONObject().put("relatedTitles", jsonArray("plain"))))
        assertNull(DraftParser.parseObservationDraft(JSONObject().put("tags", jsonArray("1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "13"))))
        assertNull(DraftParser.parseObservationDraft(JSONObject().put("summary", true)))
    }

    @Test
    fun cleanRelatedSuggestions_trimsDropsEmptyAndLimits() {
        val items = listOf(RelatedSuggestion("  A  ", " x "), RelatedSuggestion("   ", "y")) +
            (1..9).map { RelatedSuggestion("T$it", "") }
        val cleaned = DraftParser.cleanRelatedSuggestions(items)
        assertEquals(8, cleaned.size)
        assertEquals("A", cleaned[0].title)
        assertEquals("x", cleaned[0].shared)
    }

    @Test
    fun cleanRelatedInput_trimsAndLimits() {
        assertEquals(listOf("A", "B"), AiPrompts.cleanRelatedInput(listOf(" A ", "", "B", "  ")))
        assertEquals(40, AiPrompts.cleanRelatedInput((1..50).map { "T$it" }).size)
        assertEquals(emptyList<String>(), AiPrompts.cleanRelatedInput(null))
    }
}

private fun DraftParser.parseSelfStringForTest(obj: JSONObject): SelfStringDraft? =
    parseObservationDraft(obj)?.selfString
