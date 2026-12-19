package com.aagstudios.symposium.domain

import kotlinx.coroutines.test.runTest
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class ObservationAiTest {
    private val explanation = "Photosynthesis turns light into chemical energy inside chloroplasts."

    private fun stage1Json() = JSONObject()
        .put("hook", "Light becomes food")
        .put("centralQuestion", "How do plants use light?")
        .put("questions", JSONArray().put("What captures light?"))
        .put("initialUnderstanding", "Plants convert light to sugar.")
        .put("reasonsToInvestigate", JSONArray().put("It feeds the food chain"))

    private fun stage2Json(explanationText: String = explanation) = JSONObject()
        .put("explanation", explanationText)
        .put("principles", JSONArray().put("Energy is conserved"))
        .put("mechanisms", "Light splits water")
        .put("history", "Studied since the 1700s")
        .put("mathematics", "6CO2 + 6H2O -> C6H12O6 + 6O2")
        .put("applications", JSONArray().put("Crop science"))
        .put("examples", JSONArray().put("A leaf in sunlight"))
        .put("relatedConcepts", JSONArray().put("Chlorophyll"))
        .put("furtherQuestions", JSONArray().put("Why are leaves green?"))
        .put(
            "sources",
            JSONArray()
                .put(JSONObject().put("label", "Good").put("url", "https://example.com"))
                .put(JSONObject().put("label", "Bad").put("url", "javascript:alert(1)")),
        )

    private fun wholeDraftJson() = JSONObject()
        .put("stage1", stage1Json())
        .put("stage2", stage2Json())
        .put("tags", JSONArray().put(" Biology ").put("plants"))
        .put("summary", "How plants turn light into food.")
        .put("selfString", JSONObject().put("title", "My green window").put("interpretation", "I notice it daily."))
        .put("relatedTitles", JSONArray().put(JSONObject().put("title", "Chlorophyll").put("shared", "light")))

    private val noSleep: suspend (Long) -> Unit = { }
    private val fixedNow: () -> Long = { 1_000L }

    @Test
    fun draftObservation_wholeDraftSucceedsInOneCall() = runTest {
        val prompts = ArrayList<String>()
        val progress = ArrayList<Double>()
        var calls = 0
        val ask: AskJson = { system, _ ->
            calls++
            prompts.add(system)
            AiReply.Ok(wholeDraftJson())
        }
        val result = draftObservation(
            ask = ask,
            title = "Photosynthesis",
            note = "  My note  ",
            relatedTitles = listOf("Chlorophyll", " "),
            sleep = noSleep,
            now = fixedNow,
            onProgress = { progress.add(it) },
        )
        assertTrue(result is FlowResult.Ok)
        val draft = (result as FlowResult.Ok).data
        assertEquals(1, calls)
        assertEquals("Light becomes food", draft.stage1.hook)
        assertEquals(listOf("biology", "plants"), draft.tags)
        assertEquals("My green window", draft.selfString.title)
        assertEquals(listOf("Good"), draft.stage2.sources.map { it.label })
        assertTrue(prompts[0].contains("Make one whole Observation"))
        assertEquals(listOf(5.0, 15.0, 50.0, 100.0, 100.0), progress)
    }

    @Test
    fun draftObservation_wholeDraftUserTextIncludesNoteAndRelated() = runTest {
        var seenUser = ""
        val ask: AskJson = { _, user ->
            seenUser = user
            AiReply.Ok(wholeDraftJson())
        }
        draftObservation(
            ask = ask,
            title = "Photosynthesis",
            note = "  My note  ",
            relatedTitles = listOf("Chlorophyll", " "),
            sleep = noSleep,
            now = fixedNow,
        )
        assertTrue(seenUser.contains("Topic: Photosynthesis"))
        assertTrue(seenUser.contains("Note: My note"))
        assertTrue(seenUser.contains("Chlorophyll"))
        assertTrue(!seenUser.contains(" |  "))
    }

    @Test
    fun draftObservation_fallsBackToStepsWhenWholeDraftIncomplete() = runTest {
        val systems = ArrayList<String>()
        val ask: AskJson = { system, _ ->
            systems.add(system)
            when {
                system.contains("Make one whole Observation") ->
                    AiReply.Ok(JSONObject().put("stage1", stage1Json()).put("stage2", JSONObject()))
                system.contains("heuristic introductions") -> AiReply.Ok(stage1Json())
                system.contains("Suggest tags") -> AiReply.Ok(
                    JSONObject()
                        .put("tags", JSONArray().put("biology"))
                        .put("summary", "Summary")
                        .put("selfString", JSONObject())
                        .put("relatedTitles", JSONArray()),
                )
                system.contains("deep explanations") -> AiReply.Ok(stage2Json())
                else -> AiReply.Fail(code = "bad_request", message = "unexpected prompt")
            }
        }
        val result = draftObservation(
            ask = ask,
            title = "Photosynthesis",
            sleep = noSleep,
            now = fixedNow,
        )
        assertTrue(result is FlowResult.Ok)
        val draft = (result as FlowResult.Ok).data
        assertEquals("Light becomes food", draft.stage1.hook)
        assertEquals(explanation, draft.stage2.explanation)
        assertEquals(listOf("biology"), draft.tags)
        assertEquals("Summary", draft.summary)
        assertEquals(4, systems.size)
        assertEquals(1, systems.count { it.contains("Make one whole Observation") })
        assertEquals(1, systems.count { it.contains("deep explanations") })
    }

    @Test
    fun draftObservation_stopsOnPermanentAiError() = runTest {
        var calls = 0
        val ask: AskJson = { _, _ ->
            calls++
            AiReply.Fail(code = "bad_request", message = "bad request")
        }
        val result = draftObservation(ask = ask, title = "T", sleep = noSleep, now = fixedNow)
        assertTrue(result is FlowResult.Fail)
        assertEquals("bad_request", (result as FlowResult.Fail).code)
        assertEquals(1, calls)
    }

    @Test
    fun draftObservation_retriesStalledWholeDraft() = runTest {
        val delays = ArrayList<Long>()
        var calls = 0
        val ask: AskJson = { _, _ ->
            calls++
            if (calls < 3) AiReply.Fail(code = "timeout", message = "timeout") else AiReply.Ok(wholeDraftJson())
        }
        val result = draftObservation(
            ask = ask,
            title = "T",
            sleep = { delays.add(it) },
            now = fixedNow,
        )
        assertTrue(result is FlowResult.Ok)
        assertEquals(3, calls)
        assertEquals(listOf(700L, 1_400L), delays)
    }

    @Test
    fun draftStage2_retriesOnceWhenExplanationTooShort() = runTest {
        var calls = 0
        val ask: AskJson = { _, _ ->
            calls++
            if (calls == 1) AiReply.Ok(stage2Json("too short")) else AiReply.Ok(stage2Json())
        }
        val result = draftStage2(ask = ask, title = "T", sleep = noSleep)
        assertTrue(result is FlowResult.Ok)
        assertEquals(explanation, (result as FlowResult.Ok).data.explanation)
        assertEquals(2, calls)
    }

    @Test
    fun draftStage2_failsAfterTwoEmptyTries() = runTest {
        var calls = 0
        val ask: AskJson = { _, _ ->
            calls++
            AiReply.Ok(stage2Json(""))
        }
        val result = draftStage2(ask = ask, title = "T", sleep = noSleep)
        assertTrue(result is FlowResult.Fail)
        assertEquals(AiPrompts.MSG_STAGE2_EMPTY_TWICE, (result as FlowResult.Fail).message)
        assertEquals(2, calls)
    }

    @Test
    fun draftStage1_cleansAndParses() = runTest {
        val ask: AskJson = { _, _ -> AiReply.Ok(stage1Json()) }
        val result = draftStage1(ask = ask, title = "T", context = "Attachment text", sleep = noSleep)
        assertTrue(result is FlowResult.Ok)
        assertEquals("How do plants use light?", (result as FlowResult.Ok).data.centralQuestion)
    }

    @Test
    fun draftStage1_badShapeFails() = runTest {
        val ask: AskJson = { _, _ -> AiReply.Ok(JSONObject().put("hook", 12)) }
        val result = draftStage1(ask = ask, title = "T", sleep = noSleep)
        assertTrue(result is FlowResult.Fail)
        assertEquals("The AI draft did not match the expected fields. Nothing was saved.", (result as FlowResult.Fail).message)
    }

    @Test
    fun draftObservationExtras_parsesTagsAndSelfString() = runTest {
        var seenUser = ""
        val ask: AskJson = { _, user ->
            seenUser = user
            AiReply.Ok(
                JSONObject()
                    .put("tags", JSONArray().put("Sky").put("light"))
                    .put("summary", "One line")
                    .put("selfString", JSONObject().put("title", "New self").put("interpretation", "Maybe"))
                    .put("relatedTitles", JSONArray().put(JSONObject().put("title", "Rainbow").put("shared", "light"))),
            )
        }
        val result = draftObservationExtras(
            ask = ask,
            title = "Sky",
            note = "Blue",
            context = "clipboard notes",
            relatedTitles = listOf("Rainbow"),
            sleep = noSleep,
        )
        assertTrue(result is FlowResult.Ok)
        val extras = (result as FlowResult.Ok).data
        assertEquals(listOf("sky", "light"), extras.tags)
        assertEquals("New self", extras.selfString.title)
        assertEquals("Rainbow", extras.relatedTitles[0].title)
        assertTrue(seenUser.contains("Note: Blue"))
        assertTrue(seenUser.contains("Existing entries: Rainbow"))
        assertTrue(seenUser.contains("Attachment notes"))
    }

    @Test
    fun aiPrompts_neverMentionProviderOrModelNames() {
        val text = listOf(
            AiPrompts.JSON_RULES,
            AiPrompts.CONTEXT_RULE,
            AiPrompts.SYSTEM_EXTRAS,
            AiPrompts.SYSTEM_STAGE1,
            AiPrompts.SYSTEM_STAGE2,
            AiPrompts.systemPromptForObservation(),
        ).joinToString(" ").lowercase()
        for (name in listOf("openrouter", "litrouter", "openai", "gpt", "anthropic", "claude", "gemini", "llama", "mistral")) {
            assertTrue("prompt should not name $name", !text.contains(name))
        }
        assertTrue(AiPrompts.systemPromptForObservation().contains("one whole Observation"))
    }

    @Test
    fun aiErrorMessages_mapEveryKnownCode() {
        assertEquals(AI_BAD_REQUEST_MESSAGE, aiErrorMessage("bad_request"))
        assertEquals(AI_LIMIT_MESSAGE, aiErrorMessage("rate_limited"))
        assertEquals(AI_BUSY_MESSAGE, aiErrorMessage("busy"))
        assertEquals(AI_TIMEOUT_MESSAGE, aiErrorMessage("timeout"))
        assertEquals(AI_BAD_REPLY_MESSAGE, aiErrorMessage("bad_reply"))
        assertEquals(AI_UNAVAILABLE_MESSAGE, aiErrorMessage("upstream_error"))
        assertEquals(AI_UNAVAILABLE_MESSAGE, aiErrorMessage("not_configured"))
        assertEquals(AI_UNAVAILABLE_MESSAGE, aiErrorMessage("internal_error"))
        assertEquals(AI_BUSY_MESSAGE, aiErrorMessage("something_new"))
        for (code in AI_ERROR_CODES) {
            assertTrue(aiErrorMessage(code).contains("Symposium-AI") || code == "bad_request" || code == "bad_reply")
        }
        assertTrue(isTerminalFailureCode("rate_limited"))
        assertTrue(isTerminalFailureCode("timeout"))
        assertTrue(!isTerminalFailureCode("upstream_error"))
        assertTrue(!isTerminalFailureCode("bad_reply"))
    }
}
