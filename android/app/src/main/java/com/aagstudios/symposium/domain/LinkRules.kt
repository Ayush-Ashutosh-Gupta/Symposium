package com.aagstudios.symposium.domain

import com.aagstudios.symposium.data.EntityRecord
import com.aagstudios.symposium.data.EntityTypes
import com.aagstudios.symposium.core.Json
import org.json.JSONArray
import org.json.JSONObject
import java.util.Locale

/** Link target as stored in entity content. */
data class LinkTarget(val targetId: String, val targetType: String, val note: String)

/** Plain facts two entries can share. The AI never decides this. */
data class LinkSubject(
    val id: String,
    val entityType: String,
    val title: String,
    val note: String,
    val tags: List<String>,
    val sourceUrls: List<String>,
    val sourceLabels: List<String>,
    val memberIds: List<String>,
    val terms: Set<String>,
)

/** Port of the website link rules and shared-ground logic (src/lib/entities/domain.ts). */
object LinkRules {
    private val ALLOWED: Map<String, Set<String>> = mapOf(
        EntityTypes.SELF_OBSERVATION to setOf(
            EntityTypes.SELF_OBSERVATION,
            EntityTypes.OBSERVATION,
            EntityTypes.SELF_STRING,
        ),
        EntityTypes.SELF_STRING to setOf(
            EntityTypes.SELF_OBSERVATION,
            EntityTypes.OBSERVATION,
            EntityTypes.SELF_STRING,
            EntityTypes.CONNECTION,
        ),
        EntityTypes.OBSERVATION to setOf(EntityTypes.OBSERVATION, EntityTypes.CONNECTION),
        EntityTypes.CONNECTION to setOf(EntityTypes.OBSERVATION),
    )

    private val STOP_WORDS: Set<String> = hashSetOf(
        "that", "this", "with", "from", "have", "will", "your", "they", "them", "then",
        "than", "when", "what", "about", "into", "over", "under", "after", "before",
        "because", "through", "between", "without", "within", "there", "their", "which",
        "would", "could", "should", "these", "those", "being", "been", "were", "was", "are",
        "the", "and", "for", "not", "but", "all", "any", "can", "had", "her", "his", "its",
        "one", "our", "out", "you", "who", "how", "why", "more", "most", "other", "some",
        "such", "only", "also", "just", "like", "make", "made", "take", "takes",
    )

    private val TERM = Regex("[a-z0-9][a-z0-9'-]{2,}")
    private val QUOTED = Regex("\"([^\"]+)\"")

    fun allowedLinkTargets(sourceType: String): Set<String> = ALLOWED[sourceType].orEmpty()

    fun linkAllowed(sourceType: String, targetType: String): Boolean =
        targetType in allowedLinkTargets(sourceType)

    private fun collectStrings(value: Any?, out: MutableList<String>, depth: Int) {
        if (depth > 6 || out.size > 400) return
        when (value) {
            null, JSONObject.NULL -> return
            is String -> {
                out.add(value)
                return
            }
            is JSONArray -> {
                for (i in 0 until value.length()) collectStrings(value.opt(i), out, depth + 1)
                return
            }
            is JSONObject -> {
                val keys = value.keys()
                while (keys.hasNext()) {
                    val key = keys.next()
                    if (key == "links" || key == "memberIds" || key == "url" || key == "storagePath") {
                        continue
                    }
                    collectStrings(value.opt(key), out, depth + 1)
                }
                return
            }
            is Collection<*> -> {
                for (item in value) collectStrings(item, out, depth + 1)
                return
            }
            is Map<*, *> -> {
                for ((key, item) in value) {
                    if (key == "links" || key == "memberIds" || key == "url" || key == "storagePath") {
                        continue
                    }
                    collectStrings(item, out, depth + 1)
                }
            }
        }
    }

    fun termsOf(text: String): Set<String> {
        val terms = HashSet<String>()
        for (match in TERM.findAll(text.lowercase(Locale.ROOT))) {
            val term = match.value
            if (term.length >= 4 && term !in STOP_WORDS) terms.add(term)
        }
        return terms
    }

    fun attachmentTermsOf(content: JSONObject?): Set<String> {
        val arr = content?.optJSONArray("attachments") ?: return emptySet()
        val texts = ArrayList<String>()
        for (i in 0 until arr.length()) {
            val item = arr.optJSONObject(i) ?: continue
            texts.add(item.optString("name", ""))
            texts.add(item.optString("extractedText", ""))
            texts.add(item.optString("summary", ""))
        }
        return termsOf(texts.joinToString("\n"))
    }

    fun linkSubjectOf(
        id: String,
        entityType: String,
        title: String,
        note: String?,
        content: JSONObject?,
    ): LinkSubject {
        val c = content ?: JSONObject()
        val tags = ArrayList<String>()
        val tagArr = c.optJSONArray("tags")
        if (tagArr != null) {
            for (i in 0 until tagArr.length()) {
                val v = tagArr.opt(i)
                if (v is String) tags.add(v.lowercase(Locale.ROOT))
            }
        }
        val sourceUrls = ArrayList<String>()
        val sourceLabels = ArrayList<String>()
        val srcArr = c.optJSONArray("sources")
        if (srcArr != null) {
            for (i in 0 until srcArr.length()) {
                val o = srcArr.optJSONObject(i) ?: continue
                val url = Json.optString(o, "url")?.trim()?.lowercase(Locale.ROOT).orEmpty()
                if (url.isNotEmpty()) sourceUrls.add(url)
                val label = Json.optString(o, "label")?.trim()?.lowercase(Locale.ROOT).orEmpty()
                if (label.isNotEmpty()) sourceLabels.add(label)
            }
        }
        val memberIds = ArrayList<String>()
        val memberArr = c.optJSONArray("memberIds")
        if (memberArr != null) {
            for (i in 0 until memberArr.length()) {
                val v = memberArr.opt(i)
                if (v is String) memberIds.add(v)
            }
        }
        val texts = ArrayList<String>()
        texts.add(title)
        texts.add(note.orEmpty())
        collectStrings(c, texts, 0)
        val terms = HashSet<String>(termsOf(texts.joinToString("\n")))
        terms.addAll(attachmentTermsOf(c))
        return LinkSubject(
            id = id,
            entityType = entityType,
            title = title,
            note = note.orEmpty(),
            tags = tags,
            sourceUrls = sourceUrls,
            sourceLabels = sourceLabels,
            memberIds = memberIds,
            terms = terms.toSet(),
        )
    }

    fun linkSubjectOf(record: EntityRecord): LinkSubject =
        linkSubjectOf(
            record.id,
            record.entityType,
            record.title,
            record.summary,
            Json.parseObject(record.contentJson),
        )

    private fun quotedList(items: List<String>): String {
        val shown = items.take(3).map { "\"$it\"" }
        val tail = if (items.size > 3) " and ${items.size - 3} more" else ""
        return shown.joinToString(", ") + tail
    }

    fun explainSharedGround(a: LinkSubject, b: LinkSubject, all: List<LinkSubject>? = null): String? {
        val sharedTags = a.tags.filter { it in b.tags }
        if (sharedTags.isNotEmpty()) {
            val s = if (sharedTags.size == 1) "" else "s"
            return "Both entries use the tag$s ${quotedList(sharedTags)}."
        }
        val sharedUrls = a.sourceUrls.filter { it in b.sourceUrls }
        if (sharedUrls.isNotEmpty()) return "Both entries cite the same source."
        val sharedLabels = a.sourceLabels.filter { it in b.sourceLabels }
        if (sharedLabels.isNotEmpty()) {
            return "Both entries cite the source \u201C${sharedLabels[0]}\u201D."
        }
        if (a.entityType == EntityTypes.CONNECTION && b.id in a.memberIds) {
            return "\u201C${b.title}\u201D is a member of the Connection \u201C${a.title}\u201D."
        }
        if (b.entityType == EntityTypes.CONNECTION && a.id in b.memberIds) {
            return "\u201C${a.title}\u201D is a member of the Connection \u201C${b.title}\u201D."
        }
        if (all != null) {
            val holder = all.firstOrNull {
                it.entityType == EntityTypes.CONNECTION &&
                    a.id in it.memberIds && b.id in it.memberIds
            }
            if (holder != null) {
                return "Both entries are members of the Connection \u201C${holder.title}\u201D."
            }
        }
        val sharedTerms = a.terms.filter { it in b.terms }.sorted()
        if (sharedTerms.isNotEmpty()) {
            return "Both entries mention ${quotedList(sharedTerms)}."
        }
        return null
    }

    fun sharedMentionsGround(shared: String, ground: String): Boolean {
        val text = shared.lowercase(Locale.ROOT)
        if (text.isEmpty()) return false
        for (match in QUOTED.findAll(ground.lowercase(Locale.ROOT))) {
            if (text.contains(match.groupValues[1])) return true
        }
        return false
    }

    fun validateLinks(sourceType: String, links: List<LinkTarget>, ownIds: Map<String, String>): String? {
        for (link in links) {
            if (!linkAllowed(sourceType, link.targetType)) {
                return "A ${sourceType.replaceFirst("_", " ")} cannot link to that kind of entry."
            }
            val actual = ownIds[link.targetId]
                ?: return "A linked entry does not exist in your workspace."
            if (actual != link.targetType) {
                return "A linked entry changed type. Remove and link it again."
            }
            if (link.note.trim().isEmpty()) {
                return "Every link needs a short note that says what the two entries share."
            }
        }
        return null
    }

    fun matchRelatedTitles(
        entities: List<EntityRecord>,
        suggestions: List<RelatedSuggestion>,
        sourceId: String,
        sourceType: String,
        sourceSubject: LinkSubject? = null,
    ): List<LinkTarget> {
        val subjects = entities.map { linkSubjectOf(it) }
        val byTitle = HashMap<String, LinkSubject>()
        for (subject in subjects) {
            byTitle[subject.title.trim().lowercase(Locale.ROOT)] = subject
        }
        val source = sourceSubject ?: subjects.firstOrNull { it.id == sourceId } ?: return emptyList()
        val seen = HashSet<String>()
        val links = ArrayList<LinkTarget>()
        for (suggestion in suggestions) {
            val found = byTitle[suggestion.title.trim().lowercase(Locale.ROOT)] ?: continue
            if (found.id == sourceId || found.id in seen) continue
            if (!linkAllowed(sourceType, found.entityType)) continue
            val ground = explainSharedGround(source, found, subjects) ?: continue
            val shared = suggestion.shared
            if (shared.isNotEmpty() && !sharedMentionsGround(shared, ground)) continue
            seen.add(found.id)
            links.add(LinkTarget(found.id, found.entityType, ground))
        }
        return links
    }
}
