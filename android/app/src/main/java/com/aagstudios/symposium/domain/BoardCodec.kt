package com.aagstudios.symposium.domain

import org.json.JSONArray
import org.json.JSONObject

import com.aagstudios.symposium.domain.LinkData

/** Codec for serializing/deserializing BoardData to/from JSON strings.
 *  Used by BoardStorage to persist the board to local storage.
 */
object BoardCodec {

    /** Encode a BoardData instance into a JSON string */
    fun encode(board: BoardData): String {
        val json = JSONObject()
        json.put("id", board.id)
        json.put("background", board.background)
        json.put("themeKey", board.themeKey)
        json.put("created", board.created)
        json.put("modified", board.modified)

        val entitiesJson = JSONArray()
        for (entity in board.entities) {
            val entityJson = JSONObject()
            entityJson.put("id", entity.id)
            entityJson.put("title", entity.title)
            entityJson.put("description", entity.description)
            entityJson.put("x", entity.x)
            entityJson.put("y", entity.y)
            entitiesJson.put(entityJson)
        }
        json.put("entities", entitiesJson)

        val linksJson = JSONArray()
        for (link in board.links) {
            val linkJson = JSONObject()
            linkJson.put("id", link.id)
            linkJson.put("fromEntityId", link.fromEntityId)
            linkJson.put("toEntityId", link.toEntityId)
            linksJson.put(linkJson)
        }
        json.put("links", linksJson)

        return json.toString()
    }

    /** Decode a JSON string into a BoardData instance */
    fun decode(json: String): BoardData {
        val jsonObject = JSONObject(json)

        val id = jsonObject.optString("id")
        val background = jsonObject.optString("background", "grid")
        val themeKey = jsonObject.optString("themeKey", "dark_monochrome")
        val created = jsonObject.optLong("created", System.currentTimeMillis())
        val modified = jsonObject.optLong("modified", System.currentTimeMillis())

        val entities = mutableListOf<EntityRecord>()
        val entitiesArray = jsonObject.getJSONArray("entities")
        for (i in 0 until entitiesArray.length()) {
            val entityJson = entitiesArray.getJSONObject(i)
            val entity = EntityRecord(
                id = entityJson.optString("id"),
                title = entityJson.optString("title", "New Entity"),
                description = entityJson.optString("description", ""),
                x = entityJson.optLong("x", 0L),
                y = entityJson.optLong("y", 0L)
            )
            entities.add(entity)
        }

        val links = mutableListOf<LinkData>()
        val linksArray = jsonObject.optJSONArray("links")
        if (linksArray != null) {
            for (i in 0 until linksArray.length()) {
                val linkJson = linksArray.getJSONObject(i)
                val link = LinkData(
                    id = linkJson.optString("id"),
                    fromEntityId = linkJson.optString("fromEntityId", ""),
                    toEntityId = linkJson.optString("toEntityId", "")
                )
                links.add(link)
            }
        }

        return BoardData(
            id = id,
            entities = entities,
            links = links,
            background = background,
            themeKey = themeKey,
            created = created,
            modified = modified
        )
    }
}