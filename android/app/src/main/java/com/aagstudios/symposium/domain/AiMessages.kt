package com.aagstudios.symposium.domain

import org.json.JSONObject

val AI_ERROR_CODES = listOf(
    "bad_request",
    "rate_limited",
    "busy",
    "timeout",
    "upstream_error",
    "bad_reply",
    "not_configured",
    "internal_error",
)

const val AI_BUSY_MESSAGE = "Symposium-AI is busy right now. Try again in a moment."
const val AI_LIMIT_MESSAGE = "Symposium-AI is busy right now (free limit reached). Try again in a few minutes."
const val AI_TIMEOUT_MESSAGE = "Symposium-AI took too long to answer. Try again in a moment."
const val AI_BAD_REPLY_MESSAGE = "The AI reply was not structured data. Nothing was saved."
const val AI_UNAVAILABLE_MESSAGE = "Symposium-AI is not reachable right now. Try again in a moment."
const val AI_BAD_REQUEST_MESSAGE = "The AI request was not valid. Nothing was saved."

fun aiErrorMessage(code: String): String = when (code) {
    "bad_request" -> AI_BAD_REQUEST_MESSAGE
    "rate_limited" -> AI_LIMIT_MESSAGE
    "busy" -> AI_BUSY_MESSAGE
    "timeout" -> AI_TIMEOUT_MESSAGE
    "upstream_error" -> AI_UNAVAILABLE_MESSAGE
    "bad_reply" -> AI_BAD_REPLY_MESSAGE
    "not_configured" -> AI_UNAVAILABLE_MESSAGE
    "internal_error" -> AI_UNAVAILABLE_MESSAGE
    else -> AI_BUSY_MESSAGE
}

fun isAiErrorCode(value: Any?): Boolean = value is String && value in AI_ERROR_CODES

fun isTerminalFailureCode(code: String): Boolean =
    code == "rate_limited" || code == "busy" || code == "timeout" ||
        code == "bad_request" || code == "not_configured" || code == "internal_error"

sealed interface AiReply {
    data class Ok(val data: JSONObject) : AiReply
    data class Fail(
        val code: String? = null,
        val message: String,
        val retryAfterMs: Long? = null,
    ) : AiReply
}

typealias AskJson = suspend (system: String, user: String) -> AiReply

/** One chat message sent to Symposium-AI. Role is "system", "user" or "assistant". */
data class AiMessage(val role: String, val content: String)

typealias AskChat = suspend (messages: List<AiMessage>) -> AiReply
