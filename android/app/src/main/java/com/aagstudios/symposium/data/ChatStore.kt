package com.aagstudios.symposium.data

import android.content.Context
import com.aagstudios.symposium.core.Json
import com.aagstudios.symposium.domain.CHAT_MAX_CONTENT
import com.aagstudios.symposium.domain.CHAT_MAX_MESSAGES
import com.aagstudios.symposium.domain.ChatMessage
import com.aagstudios.symposium.domain.ChatRole
import org.json.JSONArray
import org.json.JSONObject

/** JSON for chat history, shared by the local store and its tests. */
object ChatStoreCodec {
    fun parse(text: String?): List<ChatMessage> {
        val array = Json.parseArray(text) ?: return emptyList()
        val pairs = ArrayList<Pair<String, String>>()
        for (i in 0 until array.length()) {
            val obj = array.optJSONObject(i) ?: continue
            val role = Json.optString(obj, "role")
            val content = Json.optString(obj, "content")?.trim()
            if (role != ChatRole.USER && role != ChatRole.ASSISTANT) continue
            if (content.isNullOrEmpty()) continue
            pairs.add(role to content.take(CHAT_MAX_CONTENT))
        }
        return pairs.takeLast(CHAT_MAX_MESSAGES).mapIndexed { index, (role, content) ->
            ChatMessage(id = index + 1L, role = role, content = content)
        }
    }

    fun encode(messages: List<ChatMessage>): String {
        val array = JSONArray()
        for (message in messages.takeLast(CHAT_MAX_MESSAGES)) {
            if (message.role != ChatRole.USER && message.role != ChatRole.ASSISTANT) continue
            val content = message.content.trim().take(CHAT_MAX_CONTENT)
            if (content.isEmpty()) continue
            array.put(JSONObject().put("role", message.role).put("content", content))
        }
        return array.toString()
    }
}

/** Helper chat history for one user on this phone. Local only. */
class HelperChatStore(context: Context, userId: String) {
    private val prefs = context.applicationContext
        .getSharedPreferences("symposium:helper:${userId.ifBlank { "local" }}", Context.MODE_PRIVATE)

    fun load(): List<ChatMessage> = ChatStoreCodec.parse(prefs.getString(KEY_HISTORY, null))

    fun save(messages: List<ChatMessage>) {
        prefs.edit().putString(KEY_HISTORY, ChatStoreCodec.encode(messages)).apply()
    }

    fun clear() {
        prefs.edit().remove(KEY_HISTORY).apply()
    }

    companion object {
        private const val KEY_HISTORY = "history"
    }
}
