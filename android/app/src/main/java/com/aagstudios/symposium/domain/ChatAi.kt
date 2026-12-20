package com.aagstudios.symposium.domain

import com.aagstudios.symposium.core.Json
import kotlinx.coroutines.CancellationException
import org.json.JSONObject

/** Roles stored for one chat message. */
object ChatRole {
    const val USER = "user"
    const val ASSISTANT = "assistant"
}

/** One message in a chat thread. */
data class ChatMessage(
    val id: Long,
    val role: String,
    val content: String,
)

const val CHAT_MAX_INPUT = 2000
const val CHAT_MAX_CONTENT = 4000
const val CHAT_MAX_MESSAGES = 40
const val CHAT_MAX_TURNS = 12

const val CHAT_EMPTY_REPLY_MESSAGE = "Symposium-AI sent an empty reply. Try again."
const val CHAT_UNREACHABLE_MESSAGE = "Symposium-AI is not reachable right now. Try again in a moment."

/** Prompts for the two chat features. The AI is always called Symposium-AI. */
object ChatPrompts {
    const val JSON_RULE =
        "Reply with one JSON object only, in the form {\"reply\": \"...\"}. No markdown fences and no text outside the JSON. Do not invent sources, links or citations."

    fun guideSystem(): String =
        "You are the Symposium study guide, part of Symposium-AI. You help students in grades 6 to 12 and undergraduate programs understand a topic or answer a study question, step by step. $JSON_RULE " +
            "In reply: - Teach one small step at a time. - Start with a short, clear explanation in simple words. - Use short numbered steps or lines that start with a dash when a list helps. - Use plain text only, with no markdown headings or bold marks. - Keep each answer under about 180 words. - End with one short check question so the student can say continue or ask more. - Match the student's grade level and subject. - When the student says next or continue, go on from where you stopped. - If the topic is unclear, ask one short question about what the student wants to learn. - If you are not sure of a fact, say so. - Stay on study topics. If the question is not about study, gently bring it back to learning."

    fun helperSystem(): String =
        "You are the Symposium helper, part of Symposium-AI. You answer questions about how to use the Symposium app and you help with study questions. $JSON_RULE " +
            "In reply: - Be short, friendly and clear, in simple words for students in grades 6 to 12 and undergraduate programs. - Use plain text only, with short lines that start with a dash for steps. - Keep each answer under about 180 words. " +
            "What the app has: - Setup keys: Supabase URL, Supabase anon key and website URL. - Sign in with a Symposium account. - Workspace: your entries are Observations, Self-observations, Connections and Self-strings. - New observation: Symposium-AI writes Stage 1 and saves a hidden Stage 2. You reveal Stage 2 when you are ready. Generation runs in the background. - Playground: cards on a canvas and a knowledge graph with links between entries. - Study guide: step-by-step help on a topic from Symposium-AI. - Helper: this chat. Its history stays on your device. - Theme picker: 12 themes. - Profile: sign out and setup keys. " +
            "If you do not know an app detail, say so and suggest checking the symposium website. You can also answer study questions with a short, clear answer. If unsure of a fact, say so."
}

/** Trims a chat input and caps its length. */
fun cleanChatInput(raw: String): String = raw.trim().take(CHAT_MAX_INPUT)

/**
 * Reads the reply text from the JSON object that Symposium-AI returns.
 * Returns null when the reply is empty or not text.
 */
fun parseChatReply(data: JSONObject?): String? {
    if (data == null) return null
    for (key in listOf("reply", "answer", "text", "message", "content")) {
        val value = Json.optString(data, key)?.trim()
        if (!value.isNullOrEmpty()) return value.take(CHAT_MAX_CONTENT)
    }
    return null
}

/**
 * Builds the request messages: the system prompt first, then the last few
 * turns of the thread with the latest user message last.
 */
fun chatRequestMessages(system: String, history: List<ChatMessage>): List<AiMessage> {
    val turns = history
        .filter { it.content.isNotBlank() && (it.role == ChatRole.USER || it.role == ChatRole.ASSISTANT) }
        .takeLast(CHAT_MAX_TURNS)
        .map { turn ->
            AiMessage(
                role = if (turn.role == ChatRole.USER) "user" else "assistant",
                content = turn.content.trim().take(CHAT_MAX_CONTENT),
            )
        }
    return ArrayList<AiMessage>(turns.size + 1).apply {
        add(AiMessage("system", system))
        addAll(turns)
    }
}

/**
 * Sends one chat thread to Symposium-AI and returns the reply text.
 * Uses the shared retry rules and never throws on a failed request.
 */
suspend fun askChatReply(
    ask: AskChat,
    system: String,
    history: List<ChatMessage>,
    options: RetryOptions = RetryOptions(),
    sleep: suspend (Long) -> Unit = { ms -> kotlinx.coroutines.delay(ms) },
): FlowResult<String> = runWithRetry(options, sleep) {
    val messages = chatRequestMessages(system, history)
    val reply = try {
        ask(messages)
    } catch (e: CancellationException) {
        throw e
    } catch (_: Throwable) {
        AiReply.Fail("upstream_error", CHAT_UNREACHABLE_MESSAGE)
    }
    when (reply) {
        is AiReply.Ok -> {
            val text = parseChatReply(reply.data)
            if (text != null) {
                FlowResult.Ok(text)
            } else {
                FlowResult.Fail(CHAT_EMPTY_REPLY_MESSAGE, "bad_reply")
            }
        }
        is AiReply.Fail -> FlowResult.Fail(reply.message, reply.code, reply.retryAfterMs)
    }
}
