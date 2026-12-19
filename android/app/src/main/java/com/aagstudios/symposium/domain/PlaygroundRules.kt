package com.aagstudios.symposium.domain

import com.aagstudios.symposium.core.Json
import org.json.JSONArray
import org.json.JSONObject
import kotlin.math.max
import kotlin.math.roundToInt

data class NotebookNote(val id: String, val text: String, val createdAt: String)

data class NotebookEquation(val id: String, val label: String, val body: String)

data class ChecklistItem(val id: String, val text: String, val done: Boolean)

data class PlaygroundBoard(
    val title: String = "",
    val researchNotes: String = "",
    val notes: List<NotebookNote> = emptyList(),
    val equations: List<NotebookEquation> = emptyList(),
    val checklist: List<ChecklistItem> = emptyList(),
    val focusSessions: Int = 0,
    val focusSeconds: Int = 0,
)

data class PlaygroundStats(val notes: Int, val equations: Int, val open: Int, val done: Int)

/**
 * Local playground board rules. Mirrors the website notebook ops and the guest
 * playground limits. Pure logic, no Android imports.
 */
object PlaygroundRules {
    const val MAX_TITLE = 160
    const val MAX_RESEARCH_NOTES = 20000
    const val MAX_NOTE_TEXT = 4000
    const val MAX_NOTES = 200
    const val MAX_EQUATION_LABEL = 120
    const val MAX_EQUATION_BODY = 2000
    const val MAX_EQUATIONS = 100
    const val MAX_CHECKLIST_TEXT = 500
    const val MAX_CHECKLIST = 200

    fun setTitle(board: PlaygroundBoard, title: String): PlaygroundBoard =
        board.copy(title = title.take(MAX_TITLE))

    fun addNote(board: PlaygroundBoard, rawText: String, id: String, nowIso: String): PlaygroundBoard? {
        val text = rawText.trim()
        if (text.isEmpty()) return null
        if (board.notes.size >= MAX_NOTES) return null
        return board.copy(
            notes = board.notes + NotebookNote(id = id, text = text.take(MAX_NOTE_TEXT), createdAt = nowIso),
        )
    }

    fun deleteNote(board: PlaygroundBoard, id: String): PlaygroundBoard =
        board.copy(notes = board.notes.filter { it.id != id })

    fun addEquation(board: PlaygroundBoard, rawLabel: String, rawText: String, id: String): PlaygroundBoard? {
        val body = rawText.trim()
        if (body.isEmpty()) return null
        if (board.equations.size >= MAX_EQUATIONS) return null
        return board.copy(
            equations = board.equations + NotebookEquation(
                id = id,
                label = rawLabel.trim().take(MAX_EQUATION_LABEL),
                body = body.take(MAX_EQUATION_BODY),
            ),
        )
    }

    fun deleteEquation(board: PlaygroundBoard, id: String): PlaygroundBoard =
        board.copy(equations = board.equations.filter { it.id != id })

    fun addChecklist(board: PlaygroundBoard, rawText: String, id: String): PlaygroundBoard? {
        val text = rawText.trim()
        if (text.isEmpty()) return null
        if (board.checklist.size >= MAX_CHECKLIST) return null
        return board.copy(
            checklist = board.checklist + ChecklistItem(id = id, text = text.take(MAX_CHECKLIST_TEXT), done = false),
        )
    }

    fun toggleChecklist(board: PlaygroundBoard, id: String): PlaygroundBoard =
        board.copy(
            checklist = board.checklist.map {
                if (it.id == id) it.copy(done = !it.done) else it
            },
        )

    fun deleteChecklist(board: PlaygroundBoard, id: String): PlaygroundBoard =
        board.copy(checklist = board.checklist.filter { it.id != id })

    fun logFocus(board: PlaygroundBoard, seconds: Double): PlaygroundBoard {
        val added = max(1, if (seconds.isFinite()) seconds.roundToInt() else 0)
        return board.copy(
            focusSessions = board.focusSessions + 1,
            focusSeconds = board.focusSeconds + added,
        )
    }

    fun clear(): PlaygroundBoard = PlaygroundBoard()

    fun stats(board: PlaygroundBoard): PlaygroundStats {
        val done = board.checklist.count { it.done }
        return PlaygroundStats(
            notes = board.notes.size,
            equations = board.equations.size,
            open = board.checklist.size - done,
            done = done,
        )
    }

    fun formatDuration(seconds: Int): String {
        val s = max(0, seconds)
        if (s < 60) return "${s}s"
        val totalMinutes = s / 60
        val hours = totalMinutes / 60
        val minutes = totalMinutes % 60
        return if (hours > 0) "${hours}h ${minutes}m" else "${minutes}m"
    }

    /** Input for one AI expansion: the typed text, else all playground notes. */
    fun expansionInput(typed: String, board: PlaygroundBoard): String {
        val clean = typed.trim()
        if (clean.isNotEmpty()) return clean
        return board.notes.joinToString("\n\n") { it.text }
    }

    fun toJson(board: PlaygroundBoard): String {
        val root = JSONObject()
        root.put("title", board.title.take(MAX_TITLE))
        root.put("researchNotes", board.researchNotes.take(MAX_RESEARCH_NOTES))
        val notes = JSONArray()
        for (note in board.notes) {
            notes.put(
                JSONObject()
                    .put("id", note.id)
                    .put("text", note.text)
                    .put("createdAt", note.createdAt),
            )
        }
        root.put("notes", notes)
        val equations = JSONArray()
        for (eq in board.equations) {
            equations.put(
                JSONObject()
                    .put("id", eq.id)
                    .put("label", eq.label)
                    .put("body", eq.body),
            )
        }
        root.put("equations", equations)
        val checklist = JSONArray()
        for (item in board.checklist) {
            checklist.put(
                JSONObject()
                    .put("id", item.id)
                    .put("text", item.text)
                    .put("done", item.done),
            )
        }
        root.put("checklist", checklist)
        root.put("focusSessions", max(0, board.focusSessions))
        root.put("focusSeconds", max(0, board.focusSeconds))
        return root.toString()
    }

    /** Reads a saved board. Bad or missing fields fall back to safe defaults. */
    fun parse(text: String?): PlaygroundBoard {
        val obj = Json.parseObject(text) ?: return PlaygroundBoard()
        val notes = ArrayList<NotebookNote>()
        obj.optJSONArray("notes")?.let { arr ->
            for (i in 0 until arr.length()) {
                if (notes.size >= MAX_NOTES) break
                val item = arr.optJSONObject(i) ?: continue
                val itemText = Json.optString(item, "text")?.trim().orEmpty()
                if (itemText.isEmpty()) continue
                notes.add(
                    NotebookNote(
                        id = Json.string(item, "id"),
                        text = itemText.take(MAX_NOTE_TEXT),
                        createdAt = Json.string(item, "createdAt"),
                    ),
                )
            }
        }
        val equations = ArrayList<NotebookEquation>()
        obj.optJSONArray("equations")?.let { arr ->
            for (i in 0 until arr.length()) {
                if (equations.size >= MAX_EQUATIONS) break
                val item = arr.optJSONObject(i) ?: continue
                val body = Json.optString(item, "body")?.trim().orEmpty()
                if (body.isEmpty()) continue
                equations.add(
                    NotebookEquation(
                        id = Json.string(item, "id"),
                        label = (Json.optString(item, "label") ?: "").trim().take(MAX_EQUATION_LABEL),
                        body = body.take(MAX_EQUATION_BODY),
                    ),
                )
            }
        }
        val checklist = ArrayList<ChecklistItem>()
        obj.optJSONArray("checklist")?.let { arr ->
            for (i in 0 until arr.length()) {
                if (checklist.size >= MAX_CHECKLIST) break
                val item = arr.optJSONObject(i) ?: continue
                val itemText = Json.optString(item, "text")?.trim().orEmpty()
                if (itemText.isEmpty()) continue
                checklist.add(
                    ChecklistItem(
                        id = Json.string(item, "id"),
                        text = itemText.take(MAX_CHECKLIST_TEXT),
                        done = item.optBoolean("done", false),
                    ),
                )
            }
        }
        return PlaygroundBoard(
            title = Json.string(obj, "title").take(MAX_TITLE),
            researchNotes = Json.string(obj, "researchNotes").take(MAX_RESEARCH_NOTES),
            notes = notes,
            equations = equations,
            checklist = checklist,
            focusSessions = max(0, obj.optInt("focusSessions", 0)),
            focusSeconds = max(0, obj.optInt("focusSeconds", 0)),
        )
    }
}
