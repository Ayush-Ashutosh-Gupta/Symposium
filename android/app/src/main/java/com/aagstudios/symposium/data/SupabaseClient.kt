package com.aagstudios.symposium.data

import com.aagstudios.symposium.core.AppConfig
import com.aagstudios.symposium.core.Json
import com.aagstudios.symposium.domain.FlowResult
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.io.IOException
import java.net.SocketTimeoutException

const val MSG_SUPABASE_NOT_CONFIGURED = "Add the Supabase URL and public key in Setup first."
const val MSG_DB_ERROR = "The database did not answer. Try again in a moment."
const val MSG_NOT_SIGNED_IN = "Sign in again to continue."
const val MSG_SIGN_IN_FAILED = "Email or password is not correct."
const val MSG_SIGN_UP_FAILED = "The account could not be created. Check the email and try again."
const val MSG_NETWORK_FAILED = "Check your connection and try again."
const val MSG_CONFIRM_EMAIL = "The account is created. Open the confirmation link in your email, then sign in."

private val JSON_MEDIA = "application/json; charset=utf-8".toMediaType()

private fun cleanBase(raw: String): String = raw.trim().trimEnd('/')

private fun Request.Builder.jsonBody(body: JSONObject?): Request.Builder {
    if (body == null) return get()
    return post(body.toString().toRequestBody(JSON_MEDIA))
}

/** Supabase auth and REST client for the Symposium tables. */
class SupabaseClient(
    private val config: AppConfig,
    private val sessionStore: SessionStore,
    private val http: OkHttpClient = Http.client,
    private val now: () -> Long = { System.currentTimeMillis() },
) {
    private val base: String = cleanBase(config.supabaseUrl)

    // ---------- low level ----------

    private suspend fun send(request: Request): FlowResult<HttpResult> = try {
        val response = http.newCall(request).awaitResponse()
        val result = response.use { r ->
            HttpResult(r.code, r.body?.string().orEmpty(), r.header("Retry-After"))
        }
        FlowResult.Ok(result)
    } catch (_: SocketTimeoutException) {
        FlowResult.Fail("The server took too long to answer. Try again in a moment.", "timeout")
    } catch (_: IOException) {
        FlowResult.Fail(MSG_NETWORK_FAILED, "network")
    } catch (_: Throwable) {
        FlowResult.Fail(MSG_NETWORK_FAILED, "network")
    }

    private fun publicHeaders(builder: Request.Builder): Request.Builder = builder
        .header("apikey", config.supabaseAnonKey)
        .header("Accept", "application/json")

    private fun authHeaders(builder: Request.Builder, accessToken: String): Request.Builder = builder
        .header("apikey", config.supabaseAnonKey)
        .header("Authorization", "Bearer $accessToken")
        .header("Accept", "application/json")

    // ---------- auth ----------

    private fun sessionFromJson(root: JSONObject, fallback: Session?): Session? {
        val source = root.optJSONObject("session") ?: root
        val access = Json.optString(source, "access_token") ?: return null
        val refresh = Json.optString(source, "refresh_token") ?: fallback?.refreshToken ?: return null
        val expiresIn = source.optLong("expires_in", 3600L).coerceAtLeast(0L)
        val userObj = Json.obj(source, "user") ?: Json.obj(root, "user")
        val userId = Json.optString(userObj, "id") ?: fallback?.user?.id ?: return null
        val email = Json.optString(userObj, "email") ?: fallback?.user?.email.orEmpty()
        val meta = Json.obj(userObj, "user_metadata")
        val display = Json.optString(meta, "display_name")
            ?: fallback?.user?.displayName.orEmpty()
        val session = Session(
            accessToken = access,
            refreshToken = refresh,
            expiresAtMs = now() + expiresIn * 1000L,
            user = AuthUser(userId, email, display),
        )
        sessionStore.save(session)
        return session
    }

    private fun authFailure(result: HttpResult, fallbackMessage: String): String {
        val parsed = Json.parseObject(result.body)
        val code = (Json.optString(parsed, "error_code") ?: Json.optString(parsed, "error")).orEmpty()
        return when {
            code == "invalid_credentials" || code == "invalid_grant" -> MSG_SIGN_IN_FAILED
            code == "user_already_exists" || code == "email_exists" -> MSG_SIGN_UP_FAILED
            result.code == 400 && code.contains("password", ignoreCase = true) -> MSG_SIGN_IN_FAILED
            else -> fallbackMessage
        }
    }

    suspend fun signIn(email: String, password: String): FlowResult<Session> {
        if (!config.hasSupabase) return FlowResult.Fail(MSG_SUPABASE_NOT_CONFIGURED)
        val body = JSONObject().put("email", email.trim()).put("password", password)
        val request = publicHeaders(
            Request.Builder().url("$base/auth/v1/token?grant_type=password").post(body.toString().toRequestBody(JSON_MEDIA)),
        ).build()
        val sent = send(request)
        if (sent is FlowResult.Fail) return sent
        val result = (sent as FlowResult.Ok).data
        if (result.code in 200..299) {
            val parsed = Json.parseObject(result.body)
                ?: return FlowResult.Fail(MSG_SIGN_IN_FAILED)
            val session = sessionFromJson(parsed, null)
                ?: return FlowResult.Fail(MSG_SIGN_IN_FAILED)
            return FlowResult.Ok(session)
        }
        return FlowResult.Fail(authFailure(result, MSG_SIGN_IN_FAILED))
    }

    suspend fun signUp(email: String, password: String, displayName: String): FlowResult<Session?> {
        if (!config.hasSupabase) return FlowResult.Fail(MSG_SUPABASE_NOT_CONFIGURED)
        val body = JSONObject()
            .put("email", email.trim())
            .put("password", password)
            .put("data", JSONObject().put("display_name", displayName.trim()))
        val request = publicHeaders(
            Request.Builder().url("$base/auth/v1/signup").post(body.toString().toRequestBody(JSON_MEDIA)),
        ).build()
        val sent = send(request)
        if (sent is FlowResult.Fail) return sent
        val result = (sent as FlowResult.Ok).data
        if (result.code !in 200..299) {
            return FlowResult.Fail(authFailure(result, MSG_SIGN_UP_FAILED))
        }
        val parsed = Json.parseObject(result.body) ?: return FlowResult.Fail(MSG_SIGN_UP_FAILED)
        val session = sessionFromJson(parsed, null)
        return FlowResult.Ok(session)
    }

    private suspend fun refreshLocked(current: Session): FlowResult<Session> {
        val body = JSONObject().put("refresh_token", current.refreshToken)
        val request = publicHeaders(
            Request.Builder().url("$base/auth/v1/token?grant_type=refresh_token")
                .post(body.toString().toRequestBody(JSON_MEDIA)),
        ).build()
        val sent = send(request)
        if (sent is FlowResult.Fail) return sent
        val result = (sent as FlowResult.Ok).data
        if (result.code !in 200..299) {
            return FlowResult.Fail(MSG_NOT_SIGNED_IN, "session_expired")
        }
        val parsed = Json.parseObject(result.body) ?: return FlowResult.Fail(MSG_NOT_SIGNED_IN, "session_expired")
        val session = sessionFromJson(parsed, current) ?: return FlowResult.Fail(MSG_NOT_SIGNED_IN, "session_expired")
        return FlowResult.Ok(session)
    }

    suspend fun refreshSession(): FlowResult<Session> {
        val current = sessionStore.load() ?: return FlowResult.Fail(MSG_NOT_SIGNED_IN, "session_expired")
        return refreshLocked(current)
    }

    suspend fun signOut() {
        val current = sessionStore.load()
        sessionStore.clear()
        if (current == null || !config.hasSupabase) return
        try {
            val request = publicHeaders(
                Request.Builder().url("$base/auth/v1/logout").post("{}".toRequestBody(JSON_MEDIA)),
            ).header("Authorization", "Bearer ${current.accessToken}").build()
            send(request)
        } catch (_: Throwable) {
        }
    }

    // ---------- REST ----------

    private fun restUrl(path: String, query: String?): String =
        "$base/rest/v1/$path" + if (query.isNullOrBlank()) "" else "?$query"

    private suspend fun authedCall(
        method: String,
        path: String,
        query: String? = null,
        body: JSONObject? = null,
        prefer: String? = null,
    ): FlowResult<HttpResult> {
        if (!config.hasSupabase) return FlowResult.Fail(MSG_SUPABASE_NOT_CONFIGURED)
        var session = sessionStore.load() ?: return FlowResult.Fail(MSG_NOT_SIGNED_IN, "session_expired")
        if (session.expiresAtMs in 1 until now() + 60_000L) {
            val refreshed = refreshLocked(session)
            if (refreshed is FlowResult.Fail) return refreshed
            session = (refreshed as FlowResult.Ok).data
        }
        fun build(token: String): Request {
            val builder = authHeaders(Request.Builder().url(restUrl(path, query)), token)
            if (prefer != null) builder.header("Prefer", prefer)
            builder.header("Content-Type", "application/json")
            return builder.method(method, if (method == "GET" || method == "DELETE") null else (body ?: JSONObject()).toString().toRequestBody(JSON_MEDIA)).build()
        }
        var sent = send(build(session.accessToken))
        if (sent is FlowResult.Fail) return sent
        var result = (sent as FlowResult.Ok).data
        if (result.code == 401) {
            val refreshed = refreshLocked(session)
            if (refreshed is FlowResult.Fail) return refreshed
            session = (refreshed as FlowResult.Ok).data
            sent = send(build(session.accessToken))
            if (sent is FlowResult.Fail) return sent
            result = (sent as FlowResult.Ok).data
        }
        if (result.code !in 200..299) {
            if (result.code == 401) return FlowResult.Fail(MSG_NOT_SIGNED_IN, "session_expired")
            return FlowResult.Fail(MSG_DB_ERROR, "db")
        }
        return FlowResult.Ok(result)
    }

    suspend fun ensureWorkspace(userId: String): FlowResult<Workspace> {
        val listed = authedCall(
            method = "GET",
            path = "workspaces",
            query = "select=id,name&user_id=eq.$userId&is_default=eq.true",
        )
        if (listed is FlowResult.Fail) return listed
        val rows = Json.parseArray((listed as FlowResult.Ok).data.body)
        val first = rows?.optJSONObject(0)
        if (first != null) {
            return FlowResult.Ok(Workspace(first.optString("id"), first.optString("name", "Personal workspace")))
        }
        val body = JSONObject()
            .put("user_id", userId)
            .put("name", "Personal workspace")
            .put("is_default", true)
        val created = authedCall(
            method = "POST",
            path = "workspaces",
            body = body,
            prefer = "return=representation",
        )
        if (created is FlowResult.Fail) return created
        val made = Json.parseArray((created as FlowResult.Ok).data.body)?.optJSONObject(0)
            ?: return FlowResult.Fail(MSG_DB_ERROR, "db")
        return FlowResult.Ok(Workspace(made.optString("id"), made.optString("name", "Personal workspace")))
    }

    // ---------- entities ----------

    private val listSelect = "id,entity_type,title,summary,content,revealed_at,created_at,updated_at"

    private fun parseRow(row: JSONObject, hasStage2: Boolean): EntityRecord {
        val content = row.optJSONObject("content")
        return EntityRecord(
            id = row.optString("id"),
            entityType = row.optString("entity_type", EntityTypes.OBSERVATION),
            title = row.optString("title"),
            summary = Json.optString(row, "summary"),
            contentJson = (content ?: JSONObject()).toString(),
            createdAt = row.optString("created_at"),
            updatedAt = row.optString("updated_at"),
            revealedAt = Json.optString(row, "revealed_at"),
            hasStage2 = hasStage2,
        )
    }

    private suspend fun withStage2Ids(rows: org.json.JSONArray, userId: String): FlowResult<Set<String>> {
        val listed = authedCall(
            method = "GET",
            path = "entities",
            query = "select=id&user_id=eq.$userId&archived_at=is.null&stage2_content=not.is.null",
        )
        if (listed is FlowResult.Fail) return listed
        val arr = Json.parseArray((listed as FlowResult.Ok).data.body) ?: org.json.JSONArray()
        val ids = LinkedHashSet<String>()
        for (i in 0 until arr.length()) {
            val id = arr.optJSONObject(i)?.optString("id")
            if (!id.isNullOrEmpty()) ids.add(id)
        }
        return FlowResult.Ok(ids)
    }

    suspend fun listEntities(userId: String, limit: Int = 200): FlowResult<List<EntitySummary>> {
        val listed = authedCall(
            method = "GET",
            path = "entities",
            query = "select=$listSelect&user_id=eq.$userId&archived_at=is.null&order=created_at.desc&limit=$limit",
        )
        if (listed is FlowResult.Fail) return listed
        val arr = Json.parseArray((listed as FlowResult.Ok).data.body) ?: org.json.JSONArray()
        val stage2 = withStage2Ids(arr, userId)
        if (stage2 is FlowResult.Fail) return stage2
        val ids = (stage2 as FlowResult.Ok).data
        val out = ArrayList<EntitySummary>(arr.length())
        for (i in 0 until arr.length()) {
            val row = arr.optJSONObject(i) ?: continue
            val id = row.optString("id")
            out.add(
                EntitySummary(
                    id = id,
                    entityType = row.optString("entity_type", EntityTypes.OBSERVATION),
                    title = row.optString("title"),
                    summary = Json.optString(row, "summary"),
                    createdAt = row.optString("created_at"),
                    updatedAt = row.optString("updated_at"),
                    revealedAt = Json.optString(row, "revealed_at"),
                    hasStage2 = id in ids,
                ),
            )
        }
        return FlowResult.Ok(out)
    }

    /** Full entity rows (with content JSON) for the canvas and graph. */
    suspend fun listEntitiesFull(userId: String, limit: Int = 200): FlowResult<List<EntityRecord>> {
        val listed = authedCall(
            method = "GET",
            path = "entities",
            query = "select=$listSelect&user_id=eq.$userId&archived_at=is.null&order=created_at.desc&limit=$limit",
        )
        if (listed is FlowResult.Fail) return listed
        val arr = Json.parseArray((listed as FlowResult.Ok).data.body) ?: org.json.JSONArray()
        val stage2 = withStage2Ids(arr, userId)
        if (stage2 is FlowResult.Fail) return stage2
        val ids = (stage2 as FlowResult.Ok).data
        val out = ArrayList<EntityRecord>()
        for (i in 0 until arr.length()) {
            val row = arr.optJSONObject(i) ?: continue
            val id = row.optString("id")
            out.add(parseRow(row, id in ids))
        }
        return FlowResult.Ok(out)
    }

    /** Loads one entity without the stage2_content column. */
    suspend fun getEntity(id: String, userId: String): FlowResult<EntityRecord> {
        val listed = authedCall(
            method = "GET",
            path = "entities",
            query = "select=$listSelect&id=eq.$id&user_id=eq.$userId&archived_at=is.null&limit=1",
        )
        if (listed is FlowResult.Fail) return listed
        val rows = Json.parseArray((listed as FlowResult.Ok).data.body)
        val row = rows?.optJSONObject(0) ?: return FlowResult.Fail("That entry does not exist.", "not_found")
        val withStage = withStage2Ids(rows, userId)
        if (withStage is FlowResult.Fail) return withStage
        val ids = (withStage as FlowResult.Ok).data
        return FlowResult.Ok(parseRow(row, id in ids))
    }

    suspend fun createEntity(
        userId: String,
        workspaceId: String,
        entityType: String,
        title: String,
        summary: String?,
        content: JSONObject,
    ): FlowResult<EntityRecord> {
        val body = JSONObject()
            .put("user_id", userId)
            .put("workspace_id", workspaceId)
            .put("entity_type", entityType)
            .put("title", title)
            .put("summary", summary ?: JSONObject.NULL)
            .put("content", content)
        val created = authedCall(
            method = "POST",
            path = "entities",
            body = body,
            prefer = "return=representation",
        )
        if (created is FlowResult.Fail) return created
        val row = Json.parseArray((created as FlowResult.Ok).data.body)?.optJSONObject(0)
            ?: return FlowResult.Fail(MSG_DB_ERROR, "db")
        return FlowResult.Ok(parseRow(row, false))
    }

    suspend fun updateEntityContent(id: String, userId: String, content: JSONObject): FlowResult<Unit> {
        val updated = authedCall(
            method = "PATCH",
            path = "entities",
            query = "id=eq.$id&user_id=eq.$userId",
            body = JSONObject().put("content", content),
            prefer = "return=representation",
        )
        if (updated is FlowResult.Fail) return updated
        return FlowResult.Ok(Unit)
    }

    suspend fun updateEntitySummary(id: String, userId: String, summary: String): FlowResult<Unit> {
        val updated = authedCall(
            method = "PATCH",
            path = "entities",
            query = "id=eq.$id&user_id=eq.$userId",
            body = JSONObject().put("summary", summary),
            prefer = "return=representation",
        )
        if (updated is FlowResult.Fail) return updated
        return FlowResult.Ok(Unit)
    }

    suspend fun updateStage2(id: String, userId: String, stage2: JSONObject): FlowResult<Unit> {
        val updated = authedCall(
            method = "PATCH",
            path = "entities",
            query = "id=eq.$id&user_id=eq.$userId",
            body = JSONObject().put("stage2_content", stage2),
            prefer = "return=representation",
        )
        if (updated is FlowResult.Fail) return updated
        return FlowResult.Ok(Unit)
    }

    suspend fun revealStage2(id: String, userId: String, nowIso: String): FlowResult<RevealData> {
        val updated = authedCall(
            method = "PATCH",
            path = "entities",
            query = "id=eq.$id&user_id=eq.$userId&select=stage2_content,revealed_at",
            body = JSONObject().put("revealed_at", nowIso),
            prefer = "return=representation",
        )
        if (updated is FlowResult.Fail) return updated
        val row = Json.parseArray((updated as FlowResult.Ok).data.body)?.optJSONObject(0)
            ?: return FlowResult.Fail("That entry does not exist.", "not_found")
        val stage2 = row.optJSONObject("stage2_content")
            ?: return FlowResult.Fail("Stage 2 is not ready yet.", "no_stage2")
        return FlowResult.Ok(RevealData(stage2.toString(), Json.optString(row, "revealed_at")))
    }

    suspend fun hideStage2(id: String, userId: String): FlowResult<Unit> {
        val updated = authedCall(
            method = "PATCH",
            path = "entities",
            query = "id=eq.$id&user_id=eq.$userId",
            body = JSONObject().put("revealed_at", JSONObject.NULL),
            prefer = "return=representation",
        )
        if (updated is FlowResult.Fail) return updated
        return FlowResult.Ok(Unit)
    }

    suspend fun deleteEntity(id: String, userId: String): FlowResult<Unit> {
        val deleted = authedCall(
            method = "DELETE",
            path = "entities",
            query = "id=eq.$id&user_id=eq.$userId",
            prefer = "return=representation",
        )
        if (deleted is FlowResult.Fail) return deleted
        val rows = Json.parseArray((deleted as FlowResult.Ok).data.body)
        if (rows == null || rows.length() == 0) {
            return FlowResult.Fail("That entry does not exist any more.", "not_found")
        }
        return FlowResult.Ok(Unit)
    }

    suspend fun updateContentJson(id: String, userId: String, content: JSONObject): FlowResult<Unit> =
        updateEntityContent(id, userId, content)
}
