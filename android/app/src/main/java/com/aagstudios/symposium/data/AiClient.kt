package com.aagstudios.symposium.data

import com.aagstudios.symposium.domain.AiMessage
import com.aagstudios.symposium.domain.AiReply
import com.aagstudios.symposium.domain.aiErrorMessage
import com.aagstudios.symposium.domain.isAiErrorCode
import com.aagstudios.symposium.core.Json
import kotlinx.coroutines.suspendCancellableCoroutine
import okhttp3.Call
import okhttp3.Callback
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import org.json.JSONObject
import java.io.IOException
import java.io.InterruptedIOException
import java.net.SocketTimeoutException
import java.util.concurrent.TimeUnit
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

/** Shared HTTP clients. */
object Http {
    /** AI client. A 20 s read timeout detects a stall between bytes, then retries. */
    val client: OkHttpClient by lazy {
        OkHttpClient.Builder()
            .connectTimeout(15, TimeUnit.SECONDS)
            .readTimeout(20, TimeUnit.SECONDS)
            .writeTimeout(20, TimeUnit.SECONDS)
            .callTimeout(57, TimeUnit.SECONDS)
            .retryOnConnectionFailure(true)
            .build()
    }

    /**
     * Supabase client. Phone networks can be slow, so these timeouts are
     * generous. SupabaseClient also retries a slow or dropped request.
     */
    val supabase: OkHttpClient by lazy {
        OkHttpClient.Builder()
            .connectTimeout(25, TimeUnit.SECONDS)
            .readTimeout(40, TimeUnit.SECONDS)
            .writeTimeout(30, TimeUnit.SECONDS)
            .callTimeout(65, TimeUnit.SECONDS)
            .retryOnConnectionFailure(true)
            .build()
    }
}

suspend fun Call.awaitResponse(): Response = suspendCancellableCoroutine { cont ->
    cont.invokeOnCancellation {
        try {
            cancel()
        } catch (_: Throwable) {
        }
    }
    enqueue(object : Callback {
        override fun onFailure(call: Call, e: IOException) {
            if (cont.isActive) cont.resumeWithException(e)
        }

        override fun onResponse(call: Call, response: Response) {
            if (cont.isActive) {
                cont.resume(response)
            } else {
                try {
                    response.close()
                } catch (_: Throwable) {
                }
            }
        }
    })
}

data class HttpResult(
    val code: Int,
    val body: String,
    val retryAfterHeader: String?,
)

/** Calls the website AI route, which is the same anonymous keyless chain. */
class AiClient(
    private val websiteUrl: () -> String,
    private val http: OkHttpClient = Http.client,
) {
    suspend fun ask(system: String, user: String): AiReply {
        return askMessages(listOf(AiMessage("system", system), AiMessage("user", user)))
    }

    /** Sends a full chat message list, such as a system prompt plus a chat thread. */
    suspend fun askMessages(messages: List<AiMessage>): AiReply {
        val origin = websiteUrl().trim().trimEnd('/')
        if (origin.isEmpty()) {
            return AiReply.Fail("not_configured", aiErrorMessage("not_configured"))
        }
        val encoded = org.json.JSONArray()
        for (message in messages) {
            encoded.put(JSONObject().put("role", message.role).put("content", message.content))
        }
        val payload = JSONObject().put("messages", encoded)
        val request = try {
            Request.Builder()
                .url("$origin/api/ai/chat")
                .header("Content-Type", "application/json")
                .header("Accept", "application/json")
                .post(payload.toString().toRequestBody(JSON))
                .build()
        } catch (_: Throwable) {
            return AiReply.Fail("not_configured", aiErrorMessage("not_configured"))
        }
        val result: HttpResult = try {
            val response = http.newCall(request).awaitResponse()
            response.use { r ->
                HttpResult(r.code, r.body?.string().orEmpty(), r.header("Retry-After"))
            }
        } catch (_: SocketTimeoutException) {
            return AiReply.Fail("timeout", aiErrorMessage("timeout"))
        } catch (_: InterruptedIOException) {
            return AiReply.Fail("timeout", aiErrorMessage("timeout"))
        } catch (_: IOException) {
            return AiReply.Fail("upstream_error", aiErrorMessage("upstream_error"))
        } catch (_: Throwable) {
            return AiReply.Fail("upstream_error", aiErrorMessage("upstream_error"))
        }
        return mapReply(result)
    }

    companion object {
        private val JSON = "application/json; charset=utf-8".toMediaType()

        fun retryAfterMs(header: String?): Long? {
            val digits = header?.trim()?.takeWhile { it.isDigit() } ?: return null
            if (digits.isEmpty()) return null
            val seconds = digits.toLongOrNull() ?: return null
            return minOf(300_000L, seconds * 1000L).coerceAtLeast(0L)
        }

        fun mapReply(result: HttpResult): AiReply {
            val parsed = Json.parseObject(result.body)
            val retryAfter = retryAfterMs(result.retryAfterHeader)
            if (result.code in 200..299) {
                if (parsed != null && parsed.optBoolean("ok", false)) {
                    val data = parsed.optJSONObject("data")
                    if (data != null) return AiReply.Ok(data)
                }
                val code = Json.optString(parsed, "code")?.takeIf { isAiErrorCode(it) } ?: "bad_reply"
                return AiReply.Fail(code, aiErrorMessage(code), retryAfter)
            }
            val payloadCode = Json.optString(parsed, "code")
            val code = when {
                isAiErrorCode(payloadCode) -> payloadCode!!
                result.code == 429 -> "rate_limited"
                result.code == 408 || result.code == 504 -> "timeout"
                result.code == 400 -> "bad_request"
                else -> "upstream_error"
            }
            return AiReply.Fail(code, aiErrorMessage(code), retryAfter)
        }
    }
}
