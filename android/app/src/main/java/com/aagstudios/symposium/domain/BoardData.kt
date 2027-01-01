package com.aagstudios.symposium.domain

import java.util.UUID

/** Data class representing a link between two entities. */
data class LinkData(
    val fromEntityId: String = "",
    val toEntityId: String = "",
    val id: String = UUID.randomUUID().toString()
)

/** Holds all board state: entities (cards) and links between them.
 *  Persists to/from JSON via BoardCodec.
 */
data class BoardData(
    val id: String = UUID.randomUUID().toString(),
    val entities: List<EntityRecord> = emptyList(),
    val links: List<LinkData> = emptyList(),
    val background: String = "grid",
    val themeKey: String = "dark_monochrome",
    val created: Long = System.currentTimeMillis(),
    val modified: Long = System.currentTimeMillis()
) {

    /** Add a new entity to the board. */
    fun addEntity(entity: EntityRecord): BoardData = copy(entities = entities + entity, modified = System.currentTimeMillis())

    /** Remove an entity by its ID, also removing any links involving it. */
    fun removeEntity(id: String): BoardData {
        val newEntities = entities.filter { it.id != id }
        val newLinks = links.filter { link -> link.fromEntityId != id && link.toEntityId != id }
        return copy(entities = newEntities, links = newLinks, modified = System.currentTimeMillis())
    }

    /** Toggle a link between two entity IDs. */
    fun toggleLink(fromId: String, toId: String): BoardData {
        val existing = links.find { link -> (link.fromEntityId == fromId && link.toEntityId == toId) || (link.fromEntityId == toId && link.toEntityId == fromId) }
        return if (existing != null) {
            removeLink(existing.id)
        } else {
            addLink(fromId, toId)
        }
    }

    /** Add a new link. */
    private fun addLink(fromId: String, toId: String): BoardData {
        val newLink = LinkData(fromEntityId = fromId, toEntityId = toId)
        return copy(links = links + newLink, modified = System.currentTimeMillis())
    }

    /** Remove a link by its ID. */
    private fun removeLink(id: String): BoardData {
        val newLinks = links.filter { link -> link.id != id }
        return copy(links = newLinks, modified = System.currentTimeMillis())
    }
}