package com.aagstudios.symposium.data

import android.content.Context
import com.aagstudios.symposium.core.Json
import com.aagstudios.symposium.domain.CardPos
import com.aagstudios.symposium.domain.PlaygroundBoard
import com.aagstudios.symposium.domain.PlaygroundRules
import org.json.JSONObject
import kotlin.math.roundToLong

/** JSON for canvas card positions, shared by the local store and its tests. */
object CanvasStoreCodec {
    fun parsePositions(text: String?): Map<String, CardPos> {
        val obj = Json.parseObject(text) ?: return emptyMap()
        val out = LinkedHashMap<String, CardPos>()
        val keys = obj.keys()
        while (keys.hasNext()) {
            val id = keys.next()
            val item = obj.optJSONObject(id) ?: continue
            val x = finiteOrNull(item, "x") ?: continue
            val y = finiteOrNull(item, "y") ?: continue
            out[id] = CardPos(x, y)
        }
        return out
    }

    fun encodePositions(positions: Map<String, CardPos>): String {
        val root = JSONObject()
        for ((id, pos) in positions) {
            if (!pos.x.isFinite() || !pos.y.isFinite()) continue
            root.put(id, JSONObject().put("x", pos.x).put("y", pos.y))
        }
        return root.toString()
    }

    fun snap(pos: CardPos): CardPos =
        CardPos(pos.x.roundToLong().toDouble(), pos.y.roundToLong().toDouble())

    private fun finiteOrNull(obj: JSONObject, key: String): Double? {
        if (!obj.has(key)) return null
        val value = obj.opt(key)
        val number = when (value) {
            is Number -> value.toDouble()
            else -> return null
        }
        if (!number.isFinite()) return null
        if (number < -10000.0 || number > 100000.0) return null
        return number
    }
}

/** Card positions and the chosen canvas view for one user on this phone. */
class CanvasStore(context: Context, userId: String) {
    private val prefs = context.applicationContext
        .getSharedPreferences("symposium:canvas:$userId", Context.MODE_PRIVATE)

    fun positions(): Map<String, CardPos> =
        CanvasStoreCodec.parsePositions(prefs.getString(KEY_POSITIONS, null))

    fun savePositions(positions: Map<String, CardPos>) {
        prefs.edit().putString(KEY_POSITIONS, CanvasStoreCodec.encodePositions(positions)).apply()
    }

    /** "normal" or "web". */
    fun viewMode(): String = prefs.getString(KEY_VIEW, VIEW_NORMAL) ?: VIEW_NORMAL

    fun setViewMode(mode: String) {
        val clean = if (mode == VIEW_WEB) VIEW_WEB else VIEW_NORMAL
        prefs.edit().putString(KEY_VIEW, clean).apply()
    }

    companion object {
        const val VIEW_NORMAL = "normal"
        const val VIEW_WEB = "web"
        private const val KEY_POSITIONS = "positions"
        private const val KEY_VIEW = "view"
    }
}

/** The playground board for one user on this phone. Local only. */
class PlaygroundStore(context: Context, userId: String) {
    private val prefs = context.applicationContext
        .getSharedPreferences("symposium:playground:$userId", Context.MODE_PRIVATE)

    fun load(): PlaygroundBoard = PlaygroundRules.parse(prefs.getString(KEY_BOARD, null))

    fun save(board: PlaygroundBoard): Boolean =
        prefs.edit().putString(KEY_BOARD, PlaygroundRules.toJson(board)).commit()

    companion object {
        private const val KEY_BOARD = "board"
    }
}
