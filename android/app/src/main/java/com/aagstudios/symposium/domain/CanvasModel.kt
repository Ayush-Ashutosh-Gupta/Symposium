package com.aagstudios.symposium.domain

import java.util.UUID

/** Represents a record/entity used in the canvas model. */
data class EntityRecord(
    val id: String = UUID.randomUUID().toString(),
    val title: String = "New Entity",
    val description: String = "",
    val x: Long = 0L,
    val y: Long = 0L
)

/** The canvas model holds cards (EntityRecords) and links between them.
 *  Persists entire board to local storage as JSON and restores on launch.
 *  This is a data class so `copy()` works for persistence operations.
 */
data class CanvasModel(
    val entities: List<EntityRecord> = emptyList(),
    val links: List<EntityRecord> = emptyList()
) {
    /** Cards are the EntityRecords displayed on the canvas */
    val cards: List<EntityRecord> = entities

    /** Links between cards */
    val linkEntities: List<EntityRecord> = links

    /** Add a new entity to the model */
    fun addEntity(entity: EntityRecord): CanvasModel = copy(entities = entities + entity)

    /** Remove an entity by ID */
    fun removeEntity(entityId: String): CanvasModel {
        val remainingEntities = entities.filter { it.id != entityId }
        val remainingLinks = links.filter { le -> le.id != entityId }
        return copy(entities = remainingEntities, links = remainingLinks)
    }

    /** Get an entity by ID */
    fun getEntity(entityId: String): EntityRecord? = entities.firstOrNull { it.id == entityId }

    /** Toggle a link between two entities */
    fun toggleLink(fromId: String, toId: String): CanvasModel {
        val fromExists = entities.any { it.id == fromId }
        val toExists = entities.any { it.id == toId }
        if (fromExists && toExists) {
            return copy(links = links + EntityRecord(id = "link_${fromId}_${toId}"))
        }
        return this
    }
}