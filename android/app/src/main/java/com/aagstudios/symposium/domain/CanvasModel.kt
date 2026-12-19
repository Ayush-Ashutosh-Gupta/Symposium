package com.aagstudios.symposium.domain

import com.aagstudios.symposium.data.EntityRecord
import com.aagstudios.symposium.data.EntityTypes
import com.aagstudios.symposium.core.Json
import java.util.Locale

enum class CanvasOrigin { SELF, AI, MANUAL }

data class CanvasCard(
    val id: String,
    val entityType: String,
    val typeLabel: String,
    val origin: CanvasOrigin,
    val title: String,
    val subject: String,
    val linkCount: Int,
    val createdAt: String,
)

data class CanvasModel(
    val cards: List<CanvasCard>,
    val links: List<CanvasLink>,
)

/** Port of src/lib/canvas/model.ts. */
object CanvasModelRules {
    private val SUBJECT_WORDS = listOf(
        "physics", "mathematics", "maths", "biology", "chemistry", "computing",
        "computer", "arts", "art", "history", "geography", "economics",
        "literature", "psychology", "astronomy", "music", "design",
    )

    fun typeLabelFor(type: String): String = when (type) {
        EntityTypes.SELF_OBSERVATION -> "SELF-OBSERVATION"
        EntityTypes.OBSERVATION -> "OBSERVATION"
        EntityTypes.CONNECTION -> "CONNECTION"
        EntityTypes.SELF_STRING -> "SELF-STRING"
        else -> EntityTypes.label(type).uppercase(Locale.ROOT)
    }

    fun subjectOf(title: String, contentJson: String?): String {
        val tags = EntityContent.tagsFromContent(Json.parseObject(contentJson))
            .filter { it.trim().isNotEmpty() }
        if (tags.isNotEmpty()) return tags[0].trim().uppercase(Locale.ROOT)
        val lower = " ${title.lowercase(Locale.ROOT)} "
        for (word in SUBJECT_WORDS) {
            if (lower.contains(" $word") || lower.contains("$word ")) {
                return word.uppercase(Locale.ROOT)
            }
        }
        return "GENERAL"
    }

    fun originOf(entityType: String, storedOrigin: String?): CanvasOrigin {
        if (entityType == EntityTypes.SELF_OBSERVATION) return CanvasOrigin.SELF
        if (storedOrigin == "ai") return CanvasOrigin.AI
        if (storedOrigin == "self") return CanvasOrigin.SELF
        return CanvasOrigin.MANUAL
    }

    fun buildCanvasModel(entities: List<EntityRecord>, origins: Map<String, String>? = null): CanvasModel {
        val typeById = entities.associate { it.id to it.entityType }
        val graph = GraphRules.buildGraph(entities)
        val oldestFirst = entities.sortedBy { it.createdAt }
        val ordered = ArrayList<LinkSpec>()
        for (entity in oldestFirst) {
            for (edge in graph.edges) {
                if (edge.sourceId != entity.id) continue
                ordered.add(
                    LinkSpec(
                        sourceId = edge.sourceId,
                        targetId = edge.targetId,
                        sourceType = typeById[edge.sourceId] ?: entity.entityType,
                        targetType = typeById[edge.targetId] ?: "observation",
                        shared = edge.shared,
                    ),
                )
            }
        }
        val links = CanvasLayout.numberLinks(ordered)
        val degree = HashMap<String, Int>()
        for (link in links) {
            degree[link.sourceId] = (degree[link.sourceId] ?: 0) + 1
            degree[link.targetId] = (degree[link.targetId] ?: 0) + 1
        }
        val cards = entities.map { entity ->
            CanvasCard(
                id = entity.id,
                entityType = entity.entityType,
                typeLabel = typeLabelFor(entity.entityType),
                origin = originOf(entity.entityType, origins?.get(entity.id)),
                title = entity.title,
                subject = subjectOf(entity.title, entity.contentJson),
                linkCount = degree[entity.id] ?: 0,
                createdAt = entity.createdAt,
            )
        }
        return CanvasModel(cards, links)
    }
}
