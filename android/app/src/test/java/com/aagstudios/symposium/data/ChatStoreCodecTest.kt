package com.aagstudios.symposium.data

import com.aagstudios.symposium.domain.CHAT_MAX_CONTENT
import com.aagstudios.symposium.domain.CHAT_MAX_MESSAGES
import com.aagstudios.symposium.domain.ChatMessage
import com.aagstudios.symposium.domain.ChatRole
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class ChatStoreCodecTest {
    @Test
    fun parse_loadsHistoryWithStableIds() {
        val encoded = ChatStoreCodec.encode(
            listOf(
                ChatMessage(7, ChatRole.USER, "How do I create an observation?"),
                ChatMessage(8, ChatRole.ASSISTANT, "Open Workspace and tap New observation."),
            ),
        )
        val loaded = ChatStoreCodec.parse(encoded)
        assertEquals(2, loaded.size)
        assertEquals(ChatRole.USER, loaded[0].role)
        assertEquals("How do I create an observation?", loaded[0].content)
        assertEquals(ChatRole.ASSISTANT, loaded[1].role)
        assertEquals(listOf(1L, 2L), loaded.map { it.id })
    }
    @Test
    fun roundTrip_keepsRolesAndContent() {
        val messages = listOf(
            ChatMessage(1, ChatRole.USER, "How do I create an observation?"),
            ChatMessage(2, ChatRole.ASSISTANT, "Open Workspace and tap New observation."),
        )
        val parsed = ChatStoreCodec.parse(ChatStoreCodec.encode(messages))
        assertEquals(messages, parsed)
        assertEquals(listOf(1L, 2L), parsed.map { it.id })
    }

    @Test
    fun parse_handlesMissingAndGarbageInput() {
        assertTrue(ChatStoreCodec.parse(null).isEmpty())
        assertTrue(ChatStoreCodec.parse("").isEmpty())
        assertTrue(ChatStoreCodec.parse("not json").isEmpty())
        assertTrue(ChatStoreCodec.parse("""{"role":"user"}""").isEmpty())
    }

    @Test
    fun parse_skipsInvalidEntries() {
        val text = """[
            {"role":"user","content":"hello"},
            {"role":"tool","content":"hidden"},
            {"role":"assistant","content":"   "},
            {"role":"assistant"},
            "oops",
            {"role":"assistant","content":"hi"}
        ]"""
        val parsed = ChatStoreCodec.parse(text)
        assertEquals(2, parsed.size)
        assertEquals("hello", parsed[0].content)
        assertEquals(ChatRole.ASSISTANT, parsed[1].role)
        assertEquals("hi", parsed[1].content)
        assertEquals(listOf(1L, 2L), parsed.map { it.id })
    }

    @Test
    fun parse_keepsOnlyRecentMessages() {
        val many = (1..CHAT_MAX_MESSAGES + 15).map { i ->
            ChatMessage(i.toLong(), if (i % 2 == 0) ChatRole.ASSISTANT else ChatRole.USER, "message $i")
        }
        val parsed = ChatStoreCodec.parse(ChatStoreCodec.encode(many))
        assertEquals(CHAT_MAX_MESSAGES, parsed.size)
        assertEquals("message 16", parsed.first().content)
        assertEquals("message ${CHAT_MAX_MESSAGES + 15}", parsed.last().content)
        assertEquals(1L, parsed.first().id)
    }

    @Test
    fun parse_capsContentLength() {
        val text = """[{"role":"assistant","content":"${"x".repeat(CHAT_MAX_CONTENT + 100)}"}]"""
        val parsed = ChatStoreCodec.parse(text)
        assertEquals(1, parsed.size)
        assertEquals(CHAT_MAX_CONTENT, parsed[0].content.length)
    }
}
