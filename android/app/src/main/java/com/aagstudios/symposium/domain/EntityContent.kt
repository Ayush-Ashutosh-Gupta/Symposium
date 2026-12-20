package com.aagstudios.symposium.domain

import org.json.JSONArray
import org.json.JSONObject

/** Builders and readers for the stored entity JSON, matching the website shape. */
object EntityContent {
    private fun notebook(): JSONObject = JSONObject()
        .put("researchNotes", "")
        .put("notes", JSONArray())
        .put("equations", JSONArray())
        .put("checklist", JSONArray())

    private fun stringArray(items: List<String>): JSONArray {
        val arr = JSONArray()
        for (item in items) arr.put(item)
        return arr
    }

    fun emptyObservation(): JSONObject = JSONObject()
        .put("notebook", notebook())
        .put("tags", JSONArray())
        .put("links", JSONArray())
        .put("attachments", JSONArray())
        .put(
            "stage1",
            JSONObject()
                .put("hook", "")
                .put("centralQuestion", "")
                .put("questions", JSONArray())
                .put("initialUnderstanding", "")
                .put("reasonsToInvestigate", JSONArray()),
        )
        .put("sources", JSONArray())

    /** A simple observation that a guest writes on this device without AI. */
    fun localObservation(note: String): JSONObject {
        val content = emptyObservation()
        val clean = note.trim()
        if (clean.isNotEmpty()) {
            content.put(
                "stage1",
                JSONObject()
                    .put("hook", "")
                    .put("centralQuestion", "")
                    .put("questions", JSONArray())
                    .put("initialUnderstanding", clean)
                    .put("reasonsToInvestigate", JSONArray()),
            )
        }
        return content
    }

    /** Observation content after Stage 1 is merged into the empty record. */
    fun observationWithStage1(stage1: Stage1Draft, sources: List<SourceDraft>): JSONObject {
        val content = emptyObservation()
        content.put(
            "stage1",
            JSONObject()
                .put("hook", stage1.hook)
                .put("centralQuestion", stage1.centralQuestion)
                .put("questions", stringArray(stage1.questions))
                .put("initialUnderstanding", stage1.initialUnderstanding)
                .put("reasonsToInvestigate", stringArray(stage1.reasonsToInvestigate)),
        )
        val src = JSONArray()
        for (s in sources) src.put(JSONObject().put("label", s.label).put("url", s.url))
        content.put("sources", src)
        return content
    }

    fun stage2Json(stage2: Stage2Draft): JSONObject {
        val src = JSONArray()
        for (s in stage2.sources) src.put(JSONObject().put("label", s.label).put("url", s.url))
        return JSONObject()
            .put("explanation", stage2.explanation)
            .put("principles", stringArray(stage2.principles))
            .put("mechanisms", stage2.mechanisms)
            .put("history", stage2.history)
            .put("mathematics", stage2.mathematics)
            .put("applications", stringArray(stage2.applications))
            .put("examples", stringArray(stage2.examples))
            .put("relatedConcepts", stringArray(stage2.relatedConcepts))
            .put("furtherQuestions", stringArray(stage2.furtherQuestions))
            .put("sources", src)
    }

    /** Self-string content as the website creates it from an Observation. */
    fun selfStringContent(interpretation: String, tags: List<String>, observationId: String, observationTitle: String): JSONObject {
        val links = JSONArray().put(
            JSONObject()
                .put("targetId", observationId)
                .put("targetType", "observation")
                .put("note", "Created from \u201C$observationTitle\u201D. You can edit or remove this link."),
        )
        return JSONObject()
            .put("notebook", notebook())
            .put("body", "")
            .put("interpretation", interpretation)
            .put("tags", stringArray(tags))
            .put("links", links)
            .put("attachments", JSONArray())
    }

    fun parseStage1FromContent(content: JSONObject?): Stage1Draft? {
        if (content == null) return null
        val stage1 = content.optJSONObject("stage1") ?: return null
        return DraftParser.parseStage1(stage1)
    }

    fun parseStage2FromJson(raw: String?): Stage2Draft? {
        val obj = com.aagstudios.symposium.core.Json.parseObject(raw) ?: return null
        return DraftParser.parseStage2(obj)
    }

    fun sourcesFromContent(content: JSONObject?): List<SourceDraft> {
        val arr = content?.optJSONArray("sources") ?: return emptyList()
        val out = ArrayList<SourceDraft>()
        for (i in 0 until arr.length()) {
            val o = arr.optJSONObject(i) ?: continue
            val label = o.optString("label", "")
            val url = o.optString("url", "")
            if (url.startsWith("http://") || url.startsWith("https://")) {
                out.add(SourceDraft(label, url))
            }
        }
        return out
    }

    fun tagsFromContent(content: JSONObject?): List<String> {
        val arr = content?.optJSONArray("tags") ?: return emptyList()
        val out = ArrayList<String>()
        for (i in 0 until arr.length()) {
            val v = arr.opt(i)
            if (v is String && v.isNotBlank()) out.add(v)
        }
        return out
    }
}

/** Counts the visible Stage 1 sections for display checks. */
fun Stage1Draft.hasAnyContent(): Boolean =
    hook.isNotBlank() || centralQuestion.isNotBlank() || initialUnderstanding.isNotBlank() ||
        questions.isNotEmpty() || reasonsToInvestigate.isNotEmpty()

fun Stage2Draft.hasAnyContent(): Boolean =
    explanation.isNotBlank() || mechanisms.isNotBlank() || mathematics.isNotBlank() ||
        principles.isNotEmpty() || history.isNotBlank() ||
        applications.isNotEmpty() || examples.isNotEmpty() || relatedConcepts.isNotEmpty() ||
        furtherQuestions.isNotEmpty()
