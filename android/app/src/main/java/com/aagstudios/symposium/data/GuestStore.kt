package com.aagstudios.symposium.data

import android.content.Context
import com.aagstudios.symposium.core.Dates
import com.aagstudios.symposium.core.Json
import com.aagstudios.symposium.domain.FlowResult
import com.aagstudios.symposium.domain.GuestMode
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID

/** One entity row kept only on this device for guest mode. */
data class GuestEntityRow(
    val id: String,
    val entityType: String,
    val title: String,
    val summary: String?,
    val contentJson: String,
    val stage2Json: String?,
    val revealedAt: String?,
    val createdAt: String,
    val updatedAt: String,
)

/** JSON for guest rows, shared by the local store and its tests. */
object GuestStoreCodec {
    fun encode(rows: List<GuestEntityRow>): String {
        val array = JSONArray()
        for (row in rows) {
            val item = JSONObject()
                .put("id", row.id)
                .put("entity_type", row.entityType)
                .put("title", row.title)
                .put("summary", row.summary ?: JSONObject.NULL)
                .put("content", row.contentJson)
                .put("stage2", row.stage2Json ?: JSONObject.NULL)
                .put("revealed_at", row.revealedAt ?: JSONObject.NULL)
                .put("created_at", row.createdAt)
                .put("updated_at", row.updatedAt)
            array.put(item)
        }
        return array.toString()
    }

    fun decode(raw: String?): List<GuestEntityRow> {
        val array = Json.parseArray(raw) ?: return emptyList()
        val out = ArrayList<GuestEntityRow>(array.length())
        for (i in 0 until array.length()) {
            val obj = array.optJSONObject(i) ?: continue
            val id = Json.optString(obj, "id")?.takeIf { it.isNotBlank() } ?: continue
            val title = Json.optString(obj, "title")?.takeIf { it.isNotBlank() } ?: continue
            val content = Json.optString(obj, "content")?.takeIf { Json.parseObject(it) != null } ?: "{}"
            out.add(
                GuestEntityRow(
                    id = id,
                    entityType = Json.optString(obj, "entity_type") ?: EntityTypes.OBSERVATION,
                    title = title,
                    summary = Json.optString(obj, "summary"),
                    contentJson = content,
                    stage2Json = Json.optString(obj, "stage2"),
                    revealedAt = Json.optString(obj, "revealed_at"),
                    createdAt = Json.optString(obj, "created_at") ?: Dates.nowIso(),
                    updatedAt = Json.optString(obj, "updated_at") ?: Dates.nowIso(),
                ),
            )
        }
        return out
    }

    fun toSummary(row: GuestEntityRow): EntitySummary = EntitySummary(
        id = row.id,
        entityType = row.entityType,
        title = row.title,
        summary = row.summary,
        createdAt = row.createdAt,
        updatedAt = row.updatedAt,
        revealedAt = row.revealedAt,
        hasStage2 = !row.stage2Json.isNullOrBlank(),
    )

    fun toRecord(row: GuestEntityRow): EntityRecord = EntityRecord(
        id = row.id,
        entityType = row.entityType,
        title = row.title,
        summary = row.summary,
        contentJson = row.contentJson,
        createdAt = row.createdAt,
        updatedAt = row.updatedAt,
        revealedAt = row.revealedAt,
        hasStage2 = !row.stage2Json.isNullOrBlank(),
    )
}

/** Persistence for the guest workspace on this device. */
interface GuestStorage {
    fun load(): List<GuestEntityRow>
    fun save(rows: List<GuestEntityRow>): Boolean
    fun clear(): Boolean
}

class GuestStore(context: Context) : GuestStorage {
    private val prefs = context.applicationContext
        .getSharedPreferences("symposium:guest:data", Context.MODE_PRIVATE)

    override fun load(): List<GuestEntityRow> =
        GuestStoreCodec.decode(prefs.getString(KEY_ENTITIES, null))

    override fun save(rows: List<GuestEntityRow>): Boolean =
        prefs.edit().putString(KEY_ENTITIES, GuestStoreCodec.encode(rows)).commit()

    override fun clear(): Boolean = prefs.edit().remove(KEY_ENTITIES).commit()

    fun hasData(): Boolean = load().isNotEmpty()

    private companion object {
        const val KEY_ENTITIES = "entities"
    }
}

/** Local guest workspace. It never touches the network. */
class GuestRepository(
    private val storage: GuestStorage,
    private val now: () -> String = { Dates.nowIso() },
    private val newId: () -> String = { UUID.randomUUID().toString() },
) : WorkspaceRepo {
    // SharedPreferences commit can touch disk, so keep it off the UI thread.
    private suspend fun rows(): List<GuestEntityRow> = withContext(Dispatchers.IO) { storage.load() }
    private suspend fun persist(rows: List<GuestEntityRow>): Boolean = withContext(Dispatchers.IO) { storage.save(rows) }

    override suspend fun ensureWorkspace(userId: String): FlowResult<Workspace> =
        FlowResult.Ok(Workspace(GuestMode.WORKSPACE_ID, GuestMode.WORKSPACE_NAME))

    override suspend fun listEntities(userId: String, limit: Int): FlowResult<List<EntitySummary>> =
        FlowResult.Ok(rows().take(limit.coerceAtLeast(0)).map(GuestStoreCodec::toSummary))

    override suspend fun listEntitiesFull(userId: String, limit: Int): FlowResult<List<EntityRecord>> =
        FlowResult.Ok(rows().take(limit.coerceAtLeast(0)).map(GuestStoreCodec::toRecord))

    override suspend fun getEntity(id: String, userId: String): FlowResult<EntityRecord> {
        val row = rows().firstOrNull { it.id == id }
            ?: return FlowResult.Fail("That entry is not on this device.", "not_found")
        return FlowResult.Ok(GuestStoreCodec.toRecord(row))
    }

    override suspend fun createEntity(
        userId: String,
        workspaceId: String,
        entityType: String,
        title: String,
        summary: String?,
        content: JSONObject,
    ): FlowResult<EntityRecord> {
        val stamp = now()
        val row = GuestEntityRow(
            id = newId(),
            entityType = entityType,
            title = title,
            summary = summary,
            contentJson = content.toString(),
            stage2Json = null,
            revealedAt = null,
            createdAt = stamp,
            updatedAt = stamp,
        )
        val next = listOf(row) + rows()
        if (!persist(next)) {
            return FlowResult.Fail("The entry could not be saved on this device. Free some storage and try again.", "local_save")
        }
        return FlowResult.Ok(GuestStoreCodec.toRecord(row))
    }

    override suspend fun updateEntityContent(id: String, userId: String, content: JSONObject): FlowResult<Unit> =
        updateRow(id) { it.copy(contentJson = content.toString(), updatedAt = now()) }

    override suspend fun updateEntitySummary(id: String, userId: String, summary: String): FlowResult<Unit> =
        updateRow(id) { it.copy(summary = summary, updatedAt = now()) }

    override suspend fun updateStage2(id: String, userId: String, stage2: JSONObject): FlowResult<Unit> =
        updateRow(id) { it.copy(stage2Json = stage2.toString(), updatedAt = now()) }

    override suspend fun revealStage2(id: String, userId: String, nowIso: String): FlowResult<RevealData> {
        val current = rows()
        val found = current.firstOrNull { it.id == id }
            ?: return FlowResult.Fail("That entry is not on this device.", "not_found")
        val stage2 = found.stage2Json
        if (stage2.isNullOrBlank()) return FlowResult.Fail("Stage 2 is not ready yet.", "no_stage2")
        val updated = current.map { if (it.id == id) it.copy(revealedAt = nowIso, updatedAt = now()) else it }
        if (!persist(updated)) return FlowResult.Fail(MSG_SAVE_FAILED, "local_save")
        return FlowResult.Ok(RevealData(stage2, nowIso))
    }

    override suspend fun hideStage2(id: String, userId: String): FlowResult<Unit> =
        updateRow(id) { it.copy(revealedAt = null, updatedAt = now()) }

    override suspend fun deleteEntity(id: String, userId: String): FlowResult<Unit> {
        val current = rows()
        if (current.none { it.id == id }) return FlowResult.Fail("That entry is not on this device.", "not_found")
        if (!persist(current.filterNot { it.id == id })) {
            return FlowResult.Fail("The entry could not be removed on this device. Try again.", "local_save")
        }
        return FlowResult.Ok(Unit)
    }

    private suspend fun updateRow(id: String, transform: (GuestEntityRow) -> GuestEntityRow): FlowResult<Unit> {
        val current = rows()
        if (current.none { it.id == id }) return FlowResult.Fail("That entry is not on this device.", "not_found")
        val updated = current.map { if (it.id == id) transform(it) else it }
        if (!persist(updated)) return FlowResult.Fail(MSG_SAVE_FAILED, "local_save")
        return FlowResult.Ok(Unit)
    }

    private companion object {
        const val MSG_SAVE_FAILED = "The change could not be saved on this device. Free some storage and try again."
    }
}

data class GuestMoveResult(
    val moved: Int,
    val kept: Int,
    val failure: String? = null,
)

/** Moves guest entries into an account workspace when the network allows. */
object GuestMigration {
    suspend fun moveToAccount(
        guestStorage: GuestStorage,
        account: WorkspaceRepo,
        userId: String,
    ): GuestMoveResult {
        val rows = withContext(Dispatchers.IO) { guestStorage.load() }
        if (rows.isEmpty()) return GuestMoveResult(0, 0)
        val workspace = account.ensureWorkspace(userId)
        if (workspace is FlowResult.Fail) {
            return GuestMoveResult(0, rows.size, workspace.message)
        }
        val workspaceId = (workspace as FlowResult.Ok).data.id
        var moved = 0
        val remaining = ArrayList<GuestEntityRow>()
        var lastFailure: String? = null
        for (row in rows) {
            val content = Json.parseObject(row.contentJson) ?: JSONObject()
            val created = account.createEntity(
                userId = userId,
                workspaceId = workspaceId,
                entityType = row.entityType,
                title = row.title,
                summary = row.summary,
                content = content,
            )
            if (created is FlowResult.Fail) {
                lastFailure = created.message
                remaining.add(row)
                continue
            }
            val newId = (created as FlowResult.Ok).data.id
            val stage2 = Json.parseObject(row.stage2Json)
            if (stage2 != null) {
                val saved = account.updateStage2(newId, userId, stage2)
                if (saved is FlowResult.Fail) lastFailure = saved.message
                if (!row.revealedAt.isNullOrBlank()) {
                    account.revealStage2(newId, userId, row.revealedAt)
                }
            }
            moved++
        }
        withContext(Dispatchers.IO) {
            if (remaining.isEmpty()) guestStorage.clear() else guestStorage.save(remaining)
        }
        return GuestMoveResult(moved, remaining.size, lastFailure)
    }
}
