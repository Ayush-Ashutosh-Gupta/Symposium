package com.aagstudios.symposium.work

import android.content.Context
import com.aagstudios.symposium.core.Json
import kotlinx.coroutines.flow.MutableStateFlow
import org.json.JSONArray
import org.json.JSONObject

enum class JobStatus { RUNNING, SUCCEEDED, FAILED }

data class ObservationJob(
    val id: String,
    val title: String,
    val note: String,
    val relatedTitles: List<String>,
    val status: JobStatus,
    val percent: Int,
    val label: String,
    val error: String?,
    val entityId: String?,
    val retryMessage: String?,
    val createdAt: Long,
    val updatedAt: Long,
)

/**
 * Persists the one active Observation generation job so the screen and the
 * background worker see the same state, even after the app is closed.
 */
class ObservationJobStore(context: Context) {
    private val prefs = context.applicationContext
        .getSharedPreferences("symposium:jobs", Context.MODE_PRIVATE)

    fun load(): ObservationJob? {
        val json = Json.parseObject(prefs.getString(KEY_CURRENT, null)) ?: return null
        return decode(json)
    }

    /** Loads the persisted job into the shared state flow, for app start. */
    fun publishSaved() {
        val job = load()
        if (job != null) state.value = job
    }

    fun save(job: ObservationJob) {
        prefs.edit().putString(KEY_CURRENT, encode(job).toString()).apply()
        state.value = job
    }

    /** Saves only when the stored job still has the same id. */
    fun saveIfCurrent(jobId: String, transform: (ObservationJob) -> ObservationJob): ObservationJob? {
        val current = load() ?: return null
        if (current.id != jobId) return null
        val next = transform(current)
        save(next)
        return next
    }

    fun clear() {
        prefs.edit().remove(KEY_CURRENT).apply()
        state.value = null
    }

    fun clearIf(jobId: String) {
        val current = load()
        if (current == null || current.id == jobId) clear()
    }

    companion object {
        const val KEY_CURRENT = "current_job"
        const val WORK_NAME = "symposium_observation_job"
        val UNIQUE_NAME = WORK_NAME
        val state = MutableStateFlow<ObservationJob?>(null)

        fun encode(job: ObservationJob): JSONObject = JSONObject()
            .put("id", job.id)
            .put("title", job.title)
            .put("note", job.note)
            .put("related", JSONArray(job.relatedTitles))
            .put("status", job.status.name)
            .put("percent", job.percent)
            .put("label", job.label)
            .put("error", job.error ?: JSONObject.NULL)
            .put("entityId", job.entityId ?: JSONObject.NULL)
            .put("retry", job.retryMessage ?: JSONObject.NULL)
            .put("createdAt", job.createdAt)
            .put("updatedAt", job.updatedAt)

        fun decode(json: JSONObject): ObservationJob {
            val status = try {
                JobStatus.valueOf(json.optString("status", JobStatus.FAILED.name))
            } catch (_: Throwable) {
                JobStatus.FAILED
            }
            val related = ArrayList<String>()
            val arr = json.optJSONArray("related")
            if (arr != null) {
                for (i in 0 until arr.length()) {
                    val v = arr.optString(i, "")
                    if (v.isNotEmpty()) related.add(v)
                }
            }
            return ObservationJob(
                id = json.optString("id"),
                title = json.optString("title"),
                note = json.optString("note"),
                relatedTitles = related,
                status = status,
                percent = json.optInt("percent", 0).coerceIn(0, 100),
                label = json.optString("label"),
                error = Json.optString(json, "error"),
                entityId = Json.optString(json, "entityId"),
                retryMessage = Json.optString(json, "retry"),
                createdAt = json.optLong("createdAt", 0L),
                updatedAt = json.optLong("updatedAt", 0L),
            )
        }
    }
}
