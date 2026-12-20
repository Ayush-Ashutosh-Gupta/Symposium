package com.aagstudios.symposium.domain

import kotlinx.coroutines.test.runTest
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class ChatAiTest {
    private fun user(id: Long, text: String) = ChatMessage(id, ChatRole.USER, text)
    private fun assistant(id: Long, text: String) = ChatMessage(id, ChatRole.ASSISTANT, text)

    @Test
    fun parseChatReply_readsKnownKeysAndTrims() {
        assertEquals("Step one", parseChatReply(JSONObject().put("reply", "  Step one  ")))
        assertEquals("Answer", parseChatReply(JSONObject().put("answer", "Answer")))
        assertEquals("Text", parseChatReply(JSONObject().put("text", "Text")))
        assertEquals("Msg", parseChatReply(JSONObject().put("message", "Msg")))
        assertEquals("Content", parseChatReply(JSONObject().put("content", "Content")))
    }

    @Test
    fun parseChatReply_rejectsMissingEmptyAndNonText() {
        assertNull(parseChatReply(null))
        assertNull(parseChatReply(JSONObject()))
        assertNull(parseChatReply(JSONObject().put("reply", "   ")))
        assertNull(parseChatReply(JSONObject().put("reply", JSONObject.NULL)))
        assertNull(parseChatReply(JSONObject().put("reply", 42)))
        assertNull(parseChatReply(JSONObject().put("other", "nope")))
    }

    @Test
    fun parseChatReply_capsLength() {
        val long = "a".repeat(CHAT_MAX_CONTENT + 500)
        assertEquals(CHAT_MAX_CONTENT, parseChatReply(JSONObject().put("reply", long))?.length)
    }

    @Test
    fun cleanChatInput_trimsAndCaps() {
        assertEquals("", cleanChatInput("   "))
        assertEquals("Pythagoras", cleanChatInput("  Pythagoras  "))
        assertEquals(CHAT_MAX_INPUT, cleanChatInput("x".repeat(CHAT_MAX_INPUT + 100)).length)
    }

    @Test
    fun chatRequestMessages_keepsSystemFirstAndLastTurns() {
        val history = ArrayList<ChatMessage>()
        var id = 1L
        for (i in 0 until 20) {
            history.add(if (i % 2 == 0) user(id++, "question $i") else assistant(id++, "answer $i"))
        }
        history.add(user(id, "final question"))
        val messages = chatRequestMessages("system prompt", history)
        assertEquals(CHAT_MAX_TURNS + 1, messages.size)
        assertEquals("system", messages.first().role)
        assertEquals("system prompt", messages.first().content)
        assertEquals("assistant", messages[1].role)
        assertEquals("user", messages[2].role)
        assertEquals("final question", messages.last().content)
        assertEquals("user", messages.last().role)
    }

    @Test
    fun chatRequestMessages_skipsBlankAndUnknownRoles() {
        val history = listOf(
            user(1, "  "),
            ChatMessage(2, "tool", "hidden"),
            user(3, "hello"),
            assistant(4, "hi"),
        )
        val messages = chatRequestMessages("sys", history)
        assertEquals(3, messages.size)
        assertEquals(listOf("system", "user", "assistant"), messages.map { it.role })
    }

    @Test
    fun askChatReply_returnsReplyText() = runTest {
        var seen: List<AiMessage>? = null
        val ask: AskChat = { list ->
            seen = list
            AiReply.Ok(JSONObject().put("reply", "Step 1: the square on the hypotenuse."))
        }
        val result = askChatReply(ask, "sys", listOf(user(1, "Pythagoras")), sleep = {})
        assertTrue(result is FlowResult.Ok)
        assertEquals("Step 1: the square on the hypotenuse.", (result as FlowResult.Ok).data)
        assertEquals(2, seen?.size)
        assertEquals("user", seen?.last()?.role)
    }

    @Test
    fun askChatReply_retriesTransientFailure() = runTest {
        val sleeps = ArrayList<Long>()
        val retries = ArrayList<Int>()
        var calls = 0
        val ask: AskChat = {
            calls++
            if (calls == 1) {
                AiReply.Fail("busy", AI_BUSY_MESSAGE)
            } else {
                AiReply.Ok(JSONObject().put("reply", "Step 2"))
            }
        }
        val result = askChatReply(
            ask = ask,
            system = "sys",
            history = listOf(user(1, "next")),
            options = RetryOptions(onRetry = { retries.add(it.nextAttempt) }),
            sleep = { sleeps.add(it) },
        )
        assertTrue(result is FlowResult.Ok)
        assertEquals("Step 2", (result as FlowResult.Ok).data)
        assertEquals(2, calls)
        assertEquals(listOf(2), retries)
        assertEquals(1, sleeps.size)
    }

    @Test
    fun askChatReply_doesNotRetryBadRequest() = runTest {
        var calls = 0
        val ask: AskChat = {
            calls++
            AiReply.Fail("bad_request", AI_BAD_REQUEST_MESSAGE)
        }
        val result = askChatReply(ask, "sys", listOf(user(1, "hi")), sleep = {})
        assertTrue(result is FlowResult.Fail)
        assertEquals("bad_request", (result as FlowResult.Fail).code)
        assertEquals(AI_BAD_REQUEST_MESSAGE, result.message)
        assertEquals(1, calls)
    }

    @Test
    fun askChatReply_retriesEmptyReplyThenFails() = runTest {
        var calls = 0
        val ask: AskChat = {
            calls++
            AiReply.Ok(JSONObject().put("unexpected", "nope"))
        }
        val result = askChatReply(ask, "sys", listOf(user(1, "hi")), sleep = {})
        assertTrue(result is FlowResult.Fail)
        assertEquals(CHAT_EMPTY_REPLY_MESSAGE, (result as FlowResult.Fail).message)
        assertEquals(DEFAULT_MAX_ATTEMPTS, calls)
    }

    @Test
    fun askChatReply_neverThrowsWhenAskThrows() = runTest {
        val ask: AskChat = { throw IllegalStateException("connection dropped") }
        val result = askChatReply(ask, "sys", listOf(user(1, "hi")), sleep = {})
        assertTrue(result is FlowResult.Fail)
        assertEquals(CHAT_UNREACHABLE_MESSAGE, (result as FlowResult.Fail).message)
    }

    @Test
    fun askChatReply_failurePathPreservesReason() = runTest {
        val ask: AskChat = { AiReply.Fail("server_error", "Symposium-AI could not answer. Try again.") }
        val result = askChatReply(ask, "sys", listOf(user(1, "hi")), sleep = {})
        assertTrue(result is FlowResult.Fail)
        assertEquals("server_error", (result as FlowResult.Fail).code)
        assertEquals("Symposium-AI could not answer. Try again.", result.message)
    }

    @Test
    fun prompts_useSymposiumAiAndJsonReplyOnly() {
        for (prompt in listOf(ChatPrompts.guideSystem(), ChatPrompts.helperSystem())) {
            assertTrue(prompt.contains("Symposium-AI"))
            assertTrue(prompt.contains("{\"reply\": \"...\"}"))
            val lower = prompt.lowercase()
            for (banned in listOf("gpt", "openai", "claude", "gemini", "llama", "mistral", "deepseek", "anthropic", "qwen")) {
                assertFalse("prompt must not name $banned", lower.contains(banned))
            }
        }
    }
}
