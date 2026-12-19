package com.aagstudios.symposium.domain

import org.json.JSONArray
import org.json.JSONObject
import java.net.URL

data class Stage1Draft(
    val hook: String = "",
    val centralQuestion: String = "",
    val questions: List<String> = emptyList(),
    val initialUnderstanding: String = "",
    val reasonsToInvestigate: List<String> = emptyList(),
)

data class SourceDraft(val label: String, val url: String)

data class Stage2Draft(
    val explanation: String = "",
    val principles: List<String> = emptyList(),
    val mechanisms: String = "",
    val history: String = "",
    val mathematics: String = "",
    val applications: List<String> = emptyList(),
    val examples: List<String> = emptyList(),
    val relatedConcepts: List<String> = emptyList(),
    val furtherQuestions: List<String> = emptyList(),
    val sources: List<SourceDraft> = emptyList(),
)

data class SelfStringDraft(val title: String = "", val interpretation: String = "")

data class RelatedSuggestion(val title: String, val shared: String = "")

data class ObservationDraft(
    val stage1: Stage1Draft,
    val stage2: Stage2Draft,
    val tags: List<String>,
    val summary: String,
    val selfString: SelfStringDraft,
    val relatedTitles: List<RelatedSuggestion>,
)

data class ObservationExtras(
    val tags: List<String>,
    val summary: String,
    val selfString: SelfStringDraft,
    val relatedTitles: List<RelatedSuggestion>,
)

/**
 * Strict parser for AI draft shapes. Mirrors the website schemas: missing keys
 * take their defaults, wrong types fail the whole draft, list limits fail.
 */
object DraftParser {
    private fun objValue(obj: JSONObject, key: String): Any? =
        if (obj.has(key)) obj.get(key) else null

    private fun isAbsent(obj: JSONObject, key: String): Boolean = !obj.has(key)

    private fun flexibleText(obj: JSONObject, key: String, out: (String) -> Unit): Boolean {
        if (isAbsent(obj, key)) {
            out("")
            return true
        }
        return when (val v = obj.get(key)) {
            is String -> {
                out(v)
                true
            }
            is JSONArray -> {
                val parts = ArrayList<String>()
                for (i in 0 until v.length()) {
                    val item = v.get(i)
                    if (item !is String) return false
                    if (i < 40) parts.add(item)
                }
                out(parts.joinToString("\n"))
                true
            }
            else -> false
        }
    }

    private fun shortStringList(obj: JSONObject, key: String, max: Int): List<String>? {
        if (isAbsent(obj, key)) return emptyList()
        val v = obj.get(key)
        if (v !is JSONArray) return null
        if (v.length() > max) return null
        val out = ArrayList<String>(v.length())
        for (i in 0 until v.length()) {
            val item = v.get(i)
            if (item !is String) return null
            out.add(item)
        }
        return out
    }

    private fun stringArray(obj: JSONObject, key: String, max: Int): List<String>? {
        if (isAbsent(obj, key)) return emptyList()
        val v = obj.get(key)
        if (v !is JSONArray) return null
        if (v.length() > max) return null
        val out = ArrayList<String>(v.length())
        for (i in 0 until v.length()) {
            val item = v.get(i)
            if (item !is String) return null
            out.add(item)
        }
        return out
    }

    fun parseStage1(value: Any?): Stage1Draft? {
        val obj = value as? JSONObject ?: return null
        var hook = ""
        var central = ""
        var initial = ""
        if (!flexibleText(obj, "hook") { hook = it }) return null
        if (!flexibleText(obj, "centralQuestion") { central = it }) return null
        if (!flexibleText(obj, "initialUnderstanding") { initial = it }) return null
        val questions = shortStringList(obj, "questions", 10) ?: return null
        val reasons = shortStringList(obj, "reasonsToInvestigate", 10) ?: return null
        return Stage1Draft(hook, central, questions, initial, reasons)
    }

    fun parseStage2(value: Any?): Stage2Draft? {
        val obj = value as? JSONObject ?: return null
        var explanation = ""
        var mechanisms = ""
        var history = ""
        var mathematics = ""
        if (!flexibleText(obj, "explanation") { explanation = it }) return null
        if (!flexibleText(obj, "mechanisms") { mechanisms = it }) return null
        if (!flexibleText(obj, "history") { history = it }) return null
        if (!flexibleText(obj, "mathematics") { mathematics = it }) return null
        val principles = shortStringList(obj, "principles", 20) ?: return null
        val applications = shortStringList(obj, "applications", 20) ?: return null
        val examples = shortStringList(obj, "examples", 20) ?: return null
        val related = shortStringList(obj, "relatedConcepts", 20) ?: return null
        val further = shortStringList(obj, "furtherQuestions", 20) ?: return null
        val sources = parseSources(obj) ?: return null
        return Stage2Draft(
            explanation = explanation,
            principles = principles,
            mechanisms = mechanisms,
            history = history,
            mathematics = mathematics,
            applications = applications,
            examples = examples,
            relatedConcepts = related,
            furtherQuestions = further,
            sources = sources,
        )
    }

    private fun parseSources(obj: JSONObject): List<SourceDraft>? {
        if (isAbsent(obj, "sources")) return emptyList()
        val v = obj.get("sources")
        if (v !is JSONArray) return null
        if (v.length() > 20) return null
        val out = ArrayList<SourceDraft>(v.length())
        for (i in 0 until v.length()) {
            val item = v.get(i)
            if (item !is JSONObject) return null
            if (!item.has("label") || !item.has("url")) return null
            val label = item.get("label")
            val url = item.get("url")
            if (label !is String || url !is String) return null
            out.add(SourceDraft(label, url))
        }
        return out
    }

    private fun parseSelfString(obj: JSONObject): SelfStringDraft? {
        if (isAbsent(obj, "selfString")) return SelfStringDraft()
        return when (val v = obj.get("selfString")) {
            is String -> SelfStringDraft(v, "")
            is JSONObject -> {
                val title: String
                val interpretation: String
                if (isAbsent(v, "title")) title = "" else {
                    val t = v.get("title")
                    if (t !is String) return null
                    title = t
                }
                if (isAbsent(v, "interpretation")) interpretation = "" else {
                    val itp = v.get("interpretation")
                    if (itp !is String) return null
                    interpretation = itp
                }
                SelfStringDraft(title, interpretation)
            }
            org.json.JSONObject.NULL -> SelfStringDraft()
            else -> null
        }
    }

    private fun parseRelated(obj: JSONObject): List<RelatedSuggestion>? {
        if (isAbsent(obj, "relatedTitles")) return emptyList()
        val v = obj.get("relatedTitles")
        if (v !is JSONArray) return null
        if (v.length() > 8) return null
        val out = ArrayList<RelatedSuggestion>(v.length())
        for (i in 0 until v.length()) {
            val item = v.get(i)
            if (item !is JSONObject) return null
            if (!item.has("title")) return null
            val rawTitle = item.get("title")
            if (rawTitle !is String) return null
            val title = rawTitle.trim()
            if (title.length > 160) return null
            val shared: String
            if (!item.has("shared")) {
                shared = ""
            } else {
                val rawShared = item.get("shared")
                if (rawShared !is String) return null
                shared = rawShared.trim()
                if (shared.length > 300) return null
            }
            out.add(RelatedSuggestion(title, shared))
        }
        return out
    }

    /** Parses a whole Observation draft reply. Returns null when it fails the schema. */
    fun parseObservationDraft(data: JSONObject): ObservationDraft? {
        val stage1 = if (isAbsent(data, "stage1")) Stage1Draft() else parseStage1(data.get("stage1")) ?: return null
        val stage2 = if (isAbsent(data, "stage2")) Stage2Draft() else parseStage2(data.get("stage2")) ?: return null
        val tags = stringArray(data, "tags", 12) ?: return null
        var summary = ""
        if (!flexibleText(data, "summary") { summary = it }) return null
        val selfString = parseSelfString(data) ?: return null
        val related = parseRelated(data) ?: return null
        return ObservationDraft(stage1, stage2, tags, summary, selfString, related)
    }

    /** Parses an extras-only reply. Extras reuse the Observation draft schema. */
    fun parseExtras(data: JSONObject): ObservationExtras? {
        val draft = parseObservationDraft(data) ?: return null
        val self = if (draft.selfString.title.trim().isNotEmpty()) draft.selfString else SelfStringDraft()
        return ObservationExtras(
            tags = cleanDraftTags(draft.tags),
            summary = draft.summary,
            selfString = self,
            relatedTitles = cleanRelatedSuggestions(draft.relatedTitles),
        )
    }

    fun parseStage1Reply(data: JSONObject): Stage1Draft? = parseStage1(data)

    fun parseStage2Reply(data: JSONObject): Stage2Draft? = parseStage2(data)

    fun isStage1Complete(stage1: Stage1Draft): Boolean =
        stage1.hook.trim().isNotEmpty() ||
            stage1.centralQuestion.trim().isNotEmpty() ||
            stage1.initialUnderstanding.trim().isNotEmpty()

    fun isStage2Complete(stage2: Stage2Draft): Boolean = stage2.explanation.trim().length >= 40

    fun cleanSources(stage2: Stage2Draft): Stage2Draft {
        val kept = stage2.sources.filter { s ->
            try {
                val url = URL(s.url)
                val protocol = url.protocol.lowercase()
                protocol == "http" || protocol == "https"
            } catch (_: Throwable) {
                false
            }
        }
        return stage2.copy(sources = kept)
    }

    fun cleanDraftTags(tags: List<String>): List<String> {
        val out = LinkedHashSet<String>()
        for (raw in tags) {
            val tag = raw.trim().lowercase()
            if (tag.isEmpty()) continue
            if (tag.any { it.isWhitespace() }) continue
            if (tag.startsWith("#")) continue
            out.add(tag.take(40))
        }
        return out.toList().take(12)
    }

    fun cleanRelatedSuggestions(items: List<RelatedSuggestion>): List<RelatedSuggestion> =
        items.map { RelatedSuggestion(it.title.trim(), it.shared.trim()) }
            .filter { it.title.isNotEmpty() }
            .take(8)

    fun emptySelfString(): SelfStringDraft = SelfStringDraft()

    /** Reads the shared value as a string from loose JSON, used only for stored data. */
    fun looseString(obj: JSONObject, key: String): String {
        val v = objValue(obj, key)
        return if (v is String) v else ""
    }

    fun looseStringList(obj: JSONObject, key: String): List<String> {
        val v = objValue(obj, key)
        if (v !is JSONArray) return emptyList()
        val out = ArrayList<String>()
        for (i in 0 until v.length()) {
            val item = v.get(i)
            if (item is String) out.add(item)
        }
        return out
    }
}
