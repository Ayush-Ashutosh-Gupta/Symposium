package com.aagstudios.symposium.data

import com.aagstudios.symposium.domain.FlowResult
import org.json.JSONObject

/** Data operations shared by the Supabase account workspace and the local guest workspace. */
interface WorkspaceRepo {
    suspend fun ensureWorkspace(userId: String): FlowResult<Workspace>
    suspend fun listEntities(userId: String, limit: Int = 200): FlowResult<List<EntitySummary>>
    suspend fun listEntitiesFull(userId: String, limit: Int = 200): FlowResult<List<EntityRecord>>
    suspend fun getEntity(id: String, userId: String): FlowResult<EntityRecord>
    suspend fun createEntity(
        userId: String,
        workspaceId: String,
        entityType: String,
        title: String,
        summary: String?,
        content: JSONObject,
    ): FlowResult<EntityRecord>
    suspend fun updateEntityContent(id: String, userId: String, content: JSONObject): FlowResult<Unit>
    suspend fun updateEntitySummary(id: String, userId: String, summary: String): FlowResult<Unit>
    suspend fun updateStage2(id: String, userId: String, stage2: JSONObject): FlowResult<Unit>
    suspend fun revealStage2(id: String, userId: String, nowIso: String): FlowResult<RevealData>
    suspend fun hideStage2(id: String, userId: String): FlowResult<Unit>
    suspend fun deleteEntity(id: String, userId: String): FlowResult<Unit>
}
