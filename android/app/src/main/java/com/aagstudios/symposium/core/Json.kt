package com.aagstudios.symposium.core

import org.json.JSONObject

/** Small JSON helpers that never throw on missing or null values. */
object Json {
    fun parseObject(text: String?): JSONObject? {
        if (text.isNullOrBlank()) return null
        return try {
            JSONObject(text)
        } catch (_: Throwable) {
            null
        }
    }

    /** Reads a string field. Returns null for missing fields and JSON null. */
    fun optString(obj: JSONObject?, key: String): String? {
        if (obj == null || !obj.has(key)) return null
        val value = obj.opt(key) ?: return null
        return if (value is String) value else null
    }

    /** Reads a string field, or an empty string. */
    fun string(obj: JSONObject?, key: String): String = optString(obj, key).orEmpty()

    fun obj(obj: JSONObject?, key: String): JSONObject? = obj?.optJSONObject(key)

    fun parseArray(text: String?): org.json.JSONArray? {
        if (text.isNullOrBlank()) return null
        return try {
            org.json.JSONArray(text)
        } catch (_: Throwable) {
            null
        }
    }
}
