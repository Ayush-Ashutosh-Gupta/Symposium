package com.aagstudios.symposium.work

import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import com.aagstudios.symposium.core.AppSettings
import com.aagstudios.symposium.data.AiClient
import com.aagstudios.symposium.data.EntityTypes
import com.aagstudios.symposium.data.SessionStore
import com.aagstudios.symposium.data.SupabaseClient
import com.aagstudios.symposium.domain.DraftParser
import com.aagstudios.symposium.domain.EntityContent
import com.aagstudios.symposium.domain.FlowResult
import com.aagstudios.symposium.domain.LinkRules
import com.aagstudios.symposium.domain.RelatedSuggestion
import org.json.JSONArray
import com.aagstudios.symposium.domain.ObservationDraft
import com.aagstudios.symposium.domain.RetryOptions
import com.aagstudios.symposium.domain.draftObservation
import com.aagstudios.symposium.domain.runObservationFlow
import org.json.JSONObject
import java.util.UUID

/**
 * Runs the whole one-click Observation pipeline in the background so Stage 1
 * and hidden Stage 2 finish even when the app is closed. Job progress is saved
 * in ObservationJobStore for the UI.
 */
class ObservationWorker(
    appContext: Context,
    params: WorkerParameters,
) : CoroutineWorker(appContext, params) {

    override suspend fun doWork(): Result {
        val jobId = inputData.getString(KEY_JOB_ID) ?: return Result.success()
        val store = ObservationJobStore(applicationContext)
        val saved = store.load()
        if (saved == null || saved.id != jobId || saved.status != JobStatus.RUNNING) {
            // A newer job replaced this one, or the job was already closed.
            return Result.success()
        }

        fun update(transform: (ObservationJob) -> ObservationJob) {
            store.saveIfCurrent(jobId, transform)
        }

        fun progress(percent: Int, label: String) {
            update {
                it.copy(
                    percent = maxOf(it.percent, percent.coerceIn(0, 100)),
                    label = label,
                    retryMessage = null,
                    updatedAt = System.currentTimeMillis(),
                )
            }
        }

        fun fail(message: String) {
            update {
                it.copy(
                    status = JobStatus.FAILED,
                    error = message,
                    label = "Stopped",
                    retryMessage = null,
                    updatedAt = System.currentTimeMillis(),
                )
            }
        }

        val settings = AppSettings(applicationContext)
        val config = settings.config()
        if (!config.isComplete) {
            fail("The app setup is not complete. Open Setup and add the missing values.")
            return Result.success()
        }
        val sessionStore = SessionStore(applicationContext)
        val session = sessionStore.load()
        if (session == null) {
            fail("Sign in again, then start the generation.")
            return Result.success()
        }
        val supabase = SupabaseClient(config, sessionStore)
        val ai = AiClient(websiteUrl = { settings.config().websiteUrl })

        val title = inputData.getString(KEY_TITLE) ?: saved.title
        val note = inputData.getString(KEY_NOTE) ?: saved.note
        val related = sanitizeRelated(inputData.getStringArray(KEY_RELATED)?.toList() ?: saved.relatedTitles)

        val retryOptions = RetryOptions(
            onRetry = { info ->
                update { job ->
                    job.copy(
                        retryMessage = "No reply yet. Trying again (attempt ${info.nextAttempt}).",
                        updatedAt = System.currentTimeMillis(),
                    )
                }
            },
        )

        val flow: FlowResult<ObservationDraft> = runObservationFlow(
            onProgress = { p -> progress(p.percent, p.label) },
            draft = { report ->
                draftObservation(
                    ask = { system, user -> ai.ask(system, user) },
                    title = title,
                    note = note.ifBlank { null },
                    context = null,
                    relatedTitles = related,
                    options = retryOptions,
                    onProgress = { value -> report(value) },
                )
            },
            save = { draft, report ->
                saveObservation(
                    supabase = supabase,
                    userId = session.user.id,
                    title = title,
                    note = note,
                    draft = draft,
                    fallbackRelated = related,
                    report = report,
                    onCreated = { entityId ->
                        update { it.copy(entityId = entityId) }
                    },
                )
            },
        )

        when (flow) {
            is FlowResult.Ok -> {
                val entityId = store.load()?.entityId
                update {
                    it.copy(
                        status = JobStatus.SUCCEEDED,
                        percent = 100,
                        label = "Saved",
                        error = null,
                        entityId = entityId,
                        retryMessage = null,
                        updatedAt = System.currentTimeMillis(),
                    )
                }
            }
            is FlowResult.Fail -> {
                fail(flow.message.ifBlank { "The entry was not saved. Try again." })
            }
        }
        return Result.success()
    }

    private suspend fun saveObservation(
        supabase: SupabaseClient,
        userId: String,
        title: String,
        note: String,
        draft: ObservationDraft,
        fallbackRelated: List<String>,
        report: (Double, String) -> Unit,
        onCreated: (String) -> Unit,
    ): FlowResult<Unit> {
        report(70.0, "Creating the entry")
        val workspace = supabase.ensureWorkspace(userId)
        if (workspace is FlowResult.Fail) return workspace
        val workspaceId = (workspace as FlowResult.Ok).data.id
        val noteTrim = note.trim()
        val created = supabase.createEntity(
            userId = userId,
            workspaceId = workspaceId,
            entityType = EntityTypes.OBSERVATION,
            title = title,
            summary = noteTrim.ifEmpty { null },
            content = EntityContent.emptyObservation(),
        )
        if (created is FlowResult.Fail) return created
        val entityId = (created as FlowResult.Ok).data.id
        onCreated(entityId)

        report(78.0, "Saving Stage 1")
        var content = EntityContent.observationWithStage1(draft.stage1, draft.stage2.sources)
        val stage1Saved = supabase.updateEntityContent(entityId, userId, content)
        if (stage1Saved is FlowResult.Fail) return stage1Saved

        report(85.0, "Saving hidden Stage 2")
        val stage2Saved = supabase.updateStage2(entityId, userId, EntityContent.stage2Json(draft.stage2))
        if (stage2Saved is FlowResult.Fail) return stage2Saved

        report(92.0, "Saving tags, links and summary")
        val tags = draft.tags
        val withTags = JSONObject(content.toString())
        val tagArr = org.json.JSONArray()
        for (tag in tags) tagArr.put(tag)
        withTags.put("tags", tagArr)
        content = withTags
        val tagsSaved = supabase.updateEntityContent(entityId, userId, content)
        if (tagsSaved is FlowResult.Fail) return tagsSaved

        val summary = draft.summary.trim()
        if (summary.isNotEmpty()) {
            val summarySaved = supabase.updateEntitySummary(entityId, userId, summary.take(2000))
            if (summarySaved is FlowResult.Fail) return summarySaved
        }

        report(95.0, "Linking related entries")
        val listed = supabase.listEntitiesFull(userId, 200)
        if (listed is FlowResult.Ok) {
            val entities = listed.data
            val ownIds = entities.associate { it.id to it.entityType }
            val sourceSubject = LinkRules.linkSubjectOf(
                entityId,
                EntityTypes.OBSERVATION,
                title,
                noteTrim,
                content,
            )
            val suggestions = ArrayList<RelatedSuggestion>()
            suggestions.addAll(draft.relatedTitles)
            for (t in fallbackRelated) {
                if (suggestions.none { it.title.equals(t, ignoreCase = true) }) {
                    suggestions.add(RelatedSuggestion(t, ""))
                }
            }
            val matched = LinkRules.matchRelatedTitles(
                entities = entities,
                suggestions = suggestions,
                sourceId = entityId,
                sourceType = EntityTypes.OBSERVATION,
                sourceSubject = sourceSubject,
            )
            val valid = matched.filter { LinkRules.validateLinks(EntityTypes.OBSERVATION, listOf(it), ownIds) == null }
            if (valid.isNotEmpty()) {
                val withLinks = JSONObject(content.toString())
                val existing = withLinks.optJSONArray("links") ?: JSONArray()
                val merged = JSONArray()
                for (i in 0 until existing.length()) {
                    val o = existing.optJSONObject(i) ?: continue
                    val targetId = com.aagstudios.symposium.core.Json.optString(o, "targetId")
                    if (valid.none { it.targetId == targetId }) merged.put(o)
                }
                for (link in valid) {
                    merged.put(
                        JSONObject()
                            .put("targetId", link.targetId)
                            .put("targetType", link.targetType)
                            .put("note", link.note.take(300)),
                    )
                }
                withLinks.put("links", merged)
                content = withLinks
                val linksSaved = supabase.updateEntityContent(entityId, userId, content)
                if (linksSaved is FlowResult.Fail) return linksSaved
            }
        }

        val selfStringTitle = draft.selfString.title.trim().take(160)
        if (selfStringTitle.isNotEmpty()) {
            val selfContent = EntityContent.selfStringContent(
                interpretation = draft.selfString.interpretation.trim(),
                tags = tags,
                observationId = entityId,
                observationTitle = title,
            )
            val selfCreated = supabase.createEntity(
                userId = userId,
                workspaceId = workspaceId,
                entityType = EntityTypes.SELF_STRING,
                title = selfStringTitle,
                summary = null,
                content = selfContent,
            )
            if (selfCreated is FlowResult.Fail) return selfCreated
        }
        report(100.0, "Saved")
        return FlowResult.Ok(Unit)
    }

    private fun sanitizeRelated(list: List<String>?): List<String> =
        DraftParser.cleanRelatedSuggestions(
            (list ?: emptyList()).map { com.aagstudios.symposium.domain.RelatedSuggestion(it.trim(), "") },
        ).map { it.title }

    companion object {
        const val KEY_JOB_ID = "job_id"
        const val KEY_TITLE = "title"
        const val KEY_NOTE = "note"
        const val KEY_RELATED = "related"

        fun newJobId(): String = UUID.randomUUID().toString()
    }
}
