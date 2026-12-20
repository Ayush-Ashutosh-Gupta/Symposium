package com.aagstudios.symposium.data

import com.aagstudios.symposium.core.AppConfig
import com.aagstudios.symposium.domain.FlowResult
import kotlinx.coroutines.test.runTest
import okhttp3.Interceptor
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Protocol
import okhttp3.Request
import okhttp3.Response
import okhttp3.ResponseBody.Companion.toResponseBody
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.net.SocketTimeoutException
import java.net.UnknownHostException

private class MemorySessions(var current: Session? = null) : SessionStoreLike {
    var saves = 0
    override fun load(): Session? = current
    override fun save(session: Session) {
        current = session
        saves++
    }
    override fun clear() {
        current = null
    }
}

private class ScriptedInterceptor(
    private val handler: (Int, Request, String) -> Response,
) : Interceptor {
    val requests = ArrayList<Request>()
    val bodies = ArrayList<String>()

    override fun intercept(chain: Interceptor.Chain): Response {
        val request = chain.request()
        val body = request.body?.let { b ->
            val buffer = okio.Buffer()
            b.writeTo(buffer)
            buffer.readUtf8()
        }.orEmpty()
        val index = requests.size
        requests.add(request)
        bodies.add(body)
        return handler(index, request, body)
    }
}

class SupabaseClientTest {
    private val testConfig = AppConfig(
        supabaseUrl = "https://demo-project.supabase.co/rest/v1/",
        supabaseAnonKey = "sb_publishable_test_key_1234567890",
        websiteUrl = "https://site.test",
    )

    private val sessionJson = """
        {"access_token":"tok-1","refresh_token":"ref-1","expires_in":3600,
         "user":{"id":"user-1","email":"a@b.com","user_metadata":{"display_name":"Ayush"}}}
    """.trimIndent()

    private fun session(access: String = "access-1", refresh: String = "refresh-1") = Session(
        accessToken = access,
        refreshToken = refresh,
        expiresAtMs = 9_999_999_999_999L,
        user = AuthUser("user-1", "a@b.com", "Ayush"),
    )

    private fun jsonResponse(request: Request, code: Int, body: String): Response = Response.Builder()
        .request(request)
        .protocol(Protocol.HTTP_1_1)
        .code(code)
        .message(if (code in 200..299) "OK" else "ERROR")
        .header("Content-Type", "application/json; charset=utf-8")
        .body(body.toResponseBody("application/json; charset=utf-8".toMediaType()))
        .build()

    private fun makeClient(
        script: ScriptedInterceptor,
        sessions: MemorySessions = MemorySessions(),
        config: AppConfig = testConfig,
        delays: MutableList<Long>? = null,
        maxAttempts: Int = 3,
    ): SupabaseClient {
        val http = OkHttpClient.Builder()
            .addInterceptor(script)
            .retryOnConnectionFailure(false)
            .build()
        return SupabaseClient(
            config = config,
            sessionStore = sessions,
            http = http,
            now = { 1_000L },
            maxAttempts = maxAttempts,
            retryDelayMs = 500L,
            sleep = { ms -> delays?.add(ms) },
        )
    }

    @Test
    fun httpClients_keepAiFastAndGiveSupabaseGenerousTimeouts() {
        assertEquals(20_000, Http.client.readTimeoutMillis)
        assertEquals(25_000, Http.supabase.connectTimeoutMillis)
        assertEquals(40_000, Http.supabase.readTimeoutMillis)
        assertEquals(30_000, Http.supabase.writeTimeoutMillis)
        assertEquals(65_000, Http.supabase.callTimeoutMillis)
    }

    @Test
    fun signIn_buildsTheRightAuthUrlAndSavesTheSession() = runTest {
        val sessions = MemorySessions()
        val script = ScriptedInterceptor { _, request, _ -> jsonResponse(request, 200, sessionJson) }
        val client = makeClient(script, sessions)

        val result = client.signIn(" a@b.com ", "password123")
        assertTrue(result is FlowResult.Ok)
        val session = (result as FlowResult.Ok).data
        assertEquals("tok-1", session.accessToken)
        assertEquals("user-1", session.user.id)
        assertEquals("Ayush", session.user.displayName)
        assertEquals("tok-1", sessions.current?.accessToken)
        assertEquals(1, sessions.saves)

        assertEquals(1, script.requests.size)
        val request = script.requests[0]
        assertEquals("POST", request.method)
        // The pasted /rest/v1/ suffix is removed, so the path never doubles.
        assertEquals("https://demo-project.supabase.co/auth/v1/token?grant_type=password", request.url.toString())
        assertEquals("sb_publishable_test_key_1234567890", request.header("apikey"))
        val body = org.json.JSONObject(script.bodies[0])
        assertEquals("a@b.com", body.getString("email"))
        assertEquals("password123", body.getString("password"))
    }

    @Test
    fun signUp_returnsNullWhenEmailConfirmationIsOn() = runTest {
        val script = ScriptedInterceptor { _, request, _ ->
            jsonResponse(request, 200, """{"user":{"id":"user-2","email":"new@b.com"}}""")
        }
        val client = makeClient(script)

        val result = client.signUp(" new@b.com ", "password123", "Ayush")
        assertTrue(result is FlowResult.Ok)
        assertNull((result as FlowResult.Ok).data)
        assertEquals("https://demo-project.supabase.co/auth/v1/signup", script.requests[0].url.toString())
        assertTrue(script.bodies[0].contains("\"display_name\":\"Ayush\""))
    }

    @Test
    fun signUp_returnsSessionWhenConfirmationIsOff() = runTest {
        val script = ScriptedInterceptor { _, request, _ -> jsonResponse(request, 200, sessionJson) }
        val client = makeClient(script)
        val result = client.signUp("a@b.com", "password123", "Ayush")
        assertTrue(result is FlowResult.Ok)
        assertEquals("tok-1", (result as FlowResult.Ok).data?.accessToken)
    }

    @Test
    fun authFailures_showClearMessagesInsteadOfGenericTimeout() = runTest {
        val badCredentials = ScriptedInterceptor { _, request, _ ->
            jsonResponse(request, 400, """{"error_code":"invalid_credentials","msg":"Invalid login credentials"}""")
        }
        val r1 = makeClient(badCredentials).signIn("a@b.com", "wrongpass1")
        assertEquals(MSG_SIGN_IN_FAILED, (r1 as FlowResult.Fail).message)
        assertEquals("invalid_credentials", r1.code)

        val badKey = ScriptedInterceptor { _, request, _ ->
            jsonResponse(request, 401, """{"message":"Invalid API key"}""")
        }
        val r2 = makeClient(badKey).signIn("a@b.com", "password123")
        assertEquals(SupabaseErrors.MSG_BAD_KEY, (r2 as FlowResult.Fail).message)
        assertEquals("bad_key", r2.code)

        val wrongUrl = ScriptedInterceptor { _, request, _ ->
            jsonResponse(request, 404, "<html><body>404 Not Found</body></html>")
        }
        val r3 = makeClient(wrongUrl).signIn("a@b.com", "password123")
        assertEquals(SupabaseErrors.MSG_WRONG_URL, (r3 as FlowResult.Fail).message)
        assertEquals("wrong_url", r3.code)

        val paused = ScriptedInterceptor { _, request, _ ->
            jsonResponse(request, 540, """{"message":"Project is paused"}""")
        }
        val r4 = makeClient(paused).signUp("a@b.com", "password123", "Ayush")
        assertEquals(SupabaseErrors.MSG_PAUSED, (r4 as FlowResult.Fail).message)

        val rateLimited = ScriptedInterceptor { _, request, _ ->
            jsonResponse(request, 429, """{"error_code":"over_request_rate_limit","msg":"Request rate limit reached"}""")
        }
        val r5 = makeClient(rateLimited).signIn("a@b.com", "password123")
        assertEquals(SupabaseErrors.MSG_RATE_LIMIT, (r5 as FlowResult.Fail).message)
        assertEquals(1, rateLimited.requests.size)
    }

    @Test
    fun passwordReset_postsEmailAndKeepsRealReasons() = runTest {
        val script = ScriptedInterceptor { _, request, _ -> jsonResponse(request, 200, "{}") }
        val ok = makeClient(script).requestPasswordReset(" a@b.com ")
        assertTrue(ok is FlowResult.Ok)
        assertEquals(1, script.requests.size)
        val request = script.requests[0]
        assertEquals("POST", request.method)
        assertEquals("https://demo-project.supabase.co/auth/v1/recover", request.url.toString())
        assertEquals("sb_publishable_test_key_1234567890", request.header("apikey"))
        assertEquals("a@b.com", org.json.JSONObject(script.bodies[0]).getString("email"))

        val limited = ScriptedInterceptor { _, request, _ ->
            jsonResponse(request, 429, """{"error_code":"over_request_rate_limit","msg":"Request rate limit reached"}""")
        }
        val r1 = makeClient(limited).requestPasswordReset("a@b.com")
        r1 as FlowResult.Fail
        assertEquals("rate_limited", r1.code)
        assertEquals(SupabaseErrors.MSG_RATE_LIMIT, r1.message)

        val paused = ScriptedInterceptor { _, request, _ ->
            jsonResponse(request, 540, """{"message":"Project is paused"}""")
        }
        val r2 = makeClient(paused).requestPasswordReset("a@b.com")
        r2 as FlowResult.Fail
        assertEquals("paused", r2.code)
        assertEquals(SupabaseErrors.MSG_PAUSED, r2.message)

        val invalid = ScriptedInterceptor { _, request, _ ->
            jsonResponse(request, 422, """{"error_code":"email_address_invalid","msg":"Unable to validate email address"}""")
        }
        val r3 = makeClient(invalid).requestPasswordReset("a@b.com")
        r3 as FlowResult.Fail
        assertEquals("bad_request", r3.code)
        assertEquals("Enter a valid email address.", r3.message)
    }

    @Test
    fun passwordReset_retriesTransientFailuresThenSucceeds() = runTest {
        val delays = ArrayList<Long>()
        val script = ScriptedInterceptor { index, request, _ ->
            if (index == 0) jsonResponse(request, 503, "Service Unavailable") else jsonResponse(request, 200, "{}")
        }
        val result = makeClient(script, delays = delays).requestPasswordReset("a@b.com")
        assertTrue(result is FlowResult.Ok)
        assertEquals(2, script.requests.size)
        assertEquals(listOf(500L), delays)
    }

    @Test
    fun privateOrAiKeysAreRejectedBeforeAnyNetworkCall() = runTest {
        val script = ScriptedInterceptor { _, request, _ -> jsonResponse(request, 200, sessionJson) }
        val service = testConfig.copy(supabaseAnonKey = "sb_secret_abcdefghijklmnopqrstuvwx")
        val r1 = makeClient(script, config = service).signIn("a@b.com", "password123")
        assertTrue(r1 is FlowResult.Fail)
        assertEquals("bad_key", (r1 as FlowResult.Fail).code)
        assertTrue(r1.message.contains("public"))

        val aiKey = testConfig.copy(supabaseAnonKey = "sk-or-v1-abcdefghijklmnopqrstuvwxyz")
        val r2 = makeClient(script, config = aiKey).signIn("a@b.com", "password123")
        assertEquals("bad_key", (r2 as FlowResult.Fail).code)
        assertTrue(script.requests.isEmpty())
    }

    @Test
    fun missingConfig_isReportedPlainly() = runTest {
        val script = ScriptedInterceptor { _, request, _ -> jsonResponse(request, 200, sessionJson) }
        val empty = AppConfig("", "", "https://site.test")
        val r = makeClient(script, config = empty).signIn("a@b.com", "password123")
        assertTrue(r is FlowResult.Fail)
        assertEquals("not_configured", (r as FlowResult.Fail).code)
        assertTrue(r.message.contains("continue as guest"))
        assertTrue(script.requests.isEmpty())
    }

    @Test
    fun slowNetwork_retriesTimeoutThenSucceeds() = runTest {
        val delays = ArrayList<Long>()
        val script = ScriptedInterceptor { index, request, _ ->
            if (index < 2) throw SocketTimeoutException("slow")
            jsonResponse(request, 200, sessionJson)
        }
        val result = makeClient(script, delays = delays).signIn("a@b.com", "password123")
        assertTrue(result is FlowResult.Ok)
        assertEquals(3, script.requests.size)
        assertEquals(listOf(500L, 1000L), delays)
    }

    @Test
    fun slowNetwork_stopsAfterThreeAttemptsWithTimeoutMessage() = runTest {
        val delays = ArrayList<Long>()
        val script = ScriptedInterceptor { _, _, _ -> throw SocketTimeoutException("slow") }
        val result = makeClient(script, delays = delays).signUp("a@b.com", "password123", "Ayush")
        assertTrue(result is FlowResult.Fail)
        result as FlowResult.Fail
        assertEquals("timeout", result.code)
        assertEquals(SupabaseErrors.MSG_TIMEOUT, result.message)
        assertEquals(3, script.requests.size)
        assertEquals(listOf(500L, 1000L), delays)
    }

    @Test
    fun dnsFailure_hasItsOwnMessage() = runTest {
        val script = ScriptedInterceptor { _, _, _ -> throw UnknownHostException("demo-project.supabase.co") }
        val result = makeClient(script, maxAttempts = 1).signIn("a@b.com", "password123")
        result as FlowResult.Fail
        assertEquals("dns", result.code)
        assertEquals(SupabaseErrors.MSG_DNS, result.message)
    }

    @Test
    fun transientServerErrors_areRetried() = runTest {
        val delays = ArrayList<Long>()
        val script = ScriptedInterceptor { index, request, _ ->
            if (index == 0) jsonResponse(request, 503, "Service Unavailable") else jsonResponse(request, 200, sessionJson)
        }
        val result = makeClient(script, delays = delays).signIn("a@b.com", "password123")
        assertTrue(result is FlowResult.Ok)
        assertEquals(2, script.requests.size)
        assertEquals(listOf(500L), delays)
    }

    @Test
    fun restCalls_useBearerTokenAndWebsiteTables() = runTest {
        val sessions = MemorySessions(session())
        val script = ScriptedInterceptor { index, request, _ ->
            when {
                request.url.encodedPath.endsWith("/rest/v1/workspaces") && request.method == "GET" ->
                    jsonResponse(request, 200, """[{"id":"ws-1","name":"Personal workspace"}]""")
                request.url.encodedPath.endsWith("/rest/v1/profiles") ->
                    jsonResponse(request, 200, """[{"id":"user-1","display_name":"Ayush"}]""")
                index == 2 ->
                    jsonResponse(
                        request,
                        200,
                        """[{"id":"e1","entity_type":"observation","title":"First","summary":null,"content":{},"revealed_at":null,"created_at":"2026-12-20T00:00:00Z","updated_at":"2026-12-20T00:00:00Z"}]""",
                    )
                else -> jsonResponse(request, 200, """[{"id":"e1"}]""")
            }
        }
        val client = makeClient(script, sessions)

        val workspace = client.ensureWorkspace("user-1")
        assertTrue(workspace is FlowResult.Ok)
        assertEquals("ws-1", (workspace as FlowResult.Ok).data.id)
        val wsReq = script.requests[0]
        assertEquals(
            "https://demo-project.supabase.co/rest/v1/workspaces?select=id,name&user_id=eq.user-1&is_default=eq.true",
            wsReq.url.toString(),
        )
        assertEquals("Bearer access-1", wsReq.header("Authorization"))
        assertEquals("sb_publishable_test_key_1234567890", wsReq.header("apikey"))

        val profile = client.getProfile("user-1")
        assertTrue(profile is FlowResult.Ok)
        assertEquals("Ayush", (profile as FlowResult.Ok).data.displayName)
        assertEquals(
            "https://demo-project.supabase.co/rest/v1/profiles?select=id,display_name&id=eq.user-1&limit=1",
            script.requests[1].url.toString(),
        )

        val list = client.listEntities("user-1")
        assertTrue(list is FlowResult.Ok)
        assertEquals(1, (list as FlowResult.Ok).data.size)
        assertTrue(list.data[0].hasStage2)
        assertTrue(script.requests[2].url.encodedPath.endsWith("/rest/v1/entities"))
        assertTrue(script.requests[3].url.toString().contains("stage2_content=not.is.null"))
    }

    @Test
    fun ensureWorkspace_createsOneWhenMissing() = runTest {
        val sessions = MemorySessions(session())
        val script = ScriptedInterceptor { index, request, _ ->
            if (index == 0) jsonResponse(request, 200, "[]")
            else jsonResponse(request, 200, """[{"id":"ws-2","name":"Personal workspace"}]""")
        }
        val client = makeClient(script, sessions)
        val result = client.ensureWorkspace("user-1")
        assertEquals("ws-2", (result as FlowResult.Ok).data.id)
        assertEquals("POST", script.requests[1].method)
        assertEquals("return=representation", script.requests[1].header("Prefer"))
        val body = org.json.JSONObject(script.bodies[1])
        assertEquals("user-1", body.getString("user_id"))
        assertEquals("Personal workspace", body.getString("name"))
        assertTrue(body.getBoolean("is_default"))
    }

    @Test
    fun expiredAccessToken_refreshesAndRetriesTheCall() = runTest {
        val sessions = MemorySessions(session())
        val refreshed = """
            {"access_token":"access-2","refresh_token":"refresh-2","expires_in":3600,
             "user":{"id":"user-1","email":"a@b.com","user_metadata":{"display_name":"Ayush"}}}
        """.trimIndent()
        val script = ScriptedInterceptor { index, request, body ->
            when (index) {
                0 -> jsonResponse(request, 401, """{"message":"JWT expired"}""")
                1 -> {
                    assertTrue(request.url.toString().contains("grant_type=refresh_token"))
                    assertTrue(body.contains("\"refresh_token\":\"refresh-1\""))
                    jsonResponse(request, 200, refreshed)
                }
                else -> jsonResponse(request, 200, """[{"id":"ws-1","name":"Personal workspace"}]""")
            }
        }
        val client = makeClient(script, sessions)
        val result = client.ensureWorkspace("user-1")
        assertTrue(result is FlowResult.Ok)
        assertEquals(3, script.requests.size)
        assertEquals("Bearer access-2", script.requests[2].header("Authorization"))
        assertEquals("access-2", sessions.current?.accessToken)
    }

    @Test
    fun restFailures_showRlsAndMissingTableMessages() = runTest {
        val sessions = MemorySessions(session())
        val rls = ScriptedInterceptor { _, request, _ ->
            jsonResponse(request, 403, """{"code":"42501","message":"new row violates row-level security policy for table \"entities\""}""")
        }
        val r1 = makeClient(rls, sessions).deleteEntity("e1", "user-1")
        assertEquals("rls", (r1 as FlowResult.Fail).code)
        assertEquals(SupabaseErrors.MSG_RLS, r1.message)
        assertEquals(1, rls.requests.size)

        val missing = ScriptedInterceptor { _, request, _ ->
            jsonResponse(request, 404, """{"code":"PGRST205","message":"Could not find the table 'public.entities' in the schema cache"}""")
        }
        val r2 = makeClient(missing, sessions).listEntities("user-1")
        assertEquals("missing_table", (r2 as FlowResult.Fail).code)
        assertEquals(SupabaseErrors.MSG_TABLES, r2.message)
    }

    @Test
    fun signUp_emailExistsAndMalformedRepliesAreClear() = runTest {
        val exists = ScriptedInterceptor { _, request, _ ->
            jsonResponse(request, 422, """{"error_code":"email_exists","msg":"A user with this email address has already been registered"}""")
        }
        val r1 = makeClient(exists).signUp("a@b.com", "password123", "Ayush")
        r1 as FlowResult.Fail
        assertEquals("email_exists", r1.code)
        assertEquals(SupabaseErrors.MSG_EMAIL_EXISTS, r1.message)

        val htmlOk = ScriptedInterceptor { _, request, _ -> jsonResponse(request, 200, "<html>gateway</html>") }
        val r2 = makeClient(htmlOk).signIn("a@b.com", "password123")
        r2 as FlowResult.Fail
        assertEquals("bad_reply", r2.code)
        assertEquals(SupabaseErrors.MSG_BAD_REPLY, r2.message)

        val noToken = ScriptedInterceptor { _, request, _ ->
            jsonResponse(request, 200, """{"user":{"id":"user-1","email":"a@b.com"}}""")
        }
        val r3 = makeClient(noToken).signIn("a@b.com", "password123")
        r3 as FlowResult.Fail
        assertEquals("invalid_credentials", r3.code)
    }

    @Test
    fun createEntity_postsToEntitiesWithWebsiteColumns() = runTest {
        val sessions = MemorySessions(session())
        val script = ScriptedInterceptor { _, request, _ ->
            jsonResponse(
                request,
                201,
                """[{"id":"e9","entity_type":"observation","title":"First","summary":"note","content":{"stage1":{}},"revealed_at":null,"created_at":"2026-12-20T00:00:00Z","updated_at":"2026-12-20T00:00:00Z"}]""",
            )
        }
        val client = makeClient(script, sessions)
        val result = client.createEntity(
            userId = "user-1",
            workspaceId = "ws-1",
            entityType = "observation",
            title = "First",
            summary = "note",
            content = org.json.JSONObject().put("stage1", org.json.JSONObject()),
        )
        assertTrue(result is FlowResult.Ok)
        assertEquals("e9", (result as FlowResult.Ok).data.id)
        val request = script.requests[0]
        assertEquals("POST", request.method)
        assertEquals("https://demo-project.supabase.co/rest/v1/entities", request.url.toString())
        assertEquals("return=representation", request.header("Prefer"))
        val body = org.json.JSONObject(script.bodies[0])
        assertEquals("user-1", body.getString("user_id"))
        assertEquals("ws-1", body.getString("workspace_id"))
        assertEquals("observation", body.getString("entity_type"))
        assertEquals("First", body.getString("title"))
        assertEquals("note", body.getString("summary"))
    }

    @Test
    fun profileAndWorkspaceQueries_keepRequiredColumns() = runTest {
        // The select strings match the website's public tables and columns.
        val sessions = MemorySessions(session())
        val script = ScriptedInterceptor { _, request, _ -> jsonResponse(request, 200, "[]") }
        val client = makeClient(script, sessions)
        client.listEntitiesFull("user-1")
        assertNotNull(script.requests[0].url.queryParameter("select"))
        val select = script.requests[0].url.queryParameter("select").orEmpty()
        assertTrue(select.contains("entity_type"))
        assertTrue(select.contains("content"))
        assertTrue(select.contains("revealed_at"))
        assertTrue(select.contains("created_at"))
        assertTrue(select.contains("updated_at"))
    }
}
