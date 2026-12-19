package com.aagstudios.symposium.data

import com.aagstudios.symposium.domain.AI_BAD_REPLY_MESSAGE
import com.aagstudios.symposium.domain.AI_LIMIT_MESSAGE
import com.aagstudios.symposium.domain.AI_TIMEOUT_MESSAGE
import com.aagstudios.symposium.domain.AI_UNAVAILABLE_MESSAGE
import com.aagstudios.symposium.domain.AiReply
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AiClientTest {
    private fun reply(code: Int, body: String, retryAfter: String? = null) =
        AiClient.mapReply(HttpResult(code, body, retryAfter))

    @Test
    fun mapReply_readsOkEnvelope() {
        val r = reply(200, """{"ok":true,"data":{"stage1":{"hook":"h"}}}""")
        assertTrue(r is AiReply.Ok)
        assertEquals("h", (r as AiReply.Ok).data.getJSONObject("stage1").getString("hook"))
    }

    @Test
    fun mapReply_okEnvelopeWithoutDataIsBadReply() {
        val r = reply(200, """{"ok":true}""")
        assertTrue(r is AiReply.Fail)
        assertEquals("bad_reply", (r as AiReply.Fail).code)
        assertEquals(AI_BAD_REPLY_MESSAGE, r.message)
    }

    @Test
    fun mapReply_errorCodeInsideOkEnvelope() {
        val r = reply(200, """{"ok":false,"code":"bad_reply"}""")
        assertTrue(r is AiReply.Fail)
        assertEquals("bad_reply", (r as AiReply.Fail).code)
        val unknown = reply(200, """{"ok":false,"code":"weird"}""")
        assertEquals("bad_reply", (unknown as AiReply.Fail).code)
        val garbage = reply(200, "<html>oops</html>")
        assertEquals("bad_reply", (garbage as AiReply.Fail).code)
    }

    @Test
    fun mapReply_neverShowsServerMessageText() {
        val r = reply(500, """{"ok":false,"code":"upstream_error","message":"secret provider stack trace"}""")
        assertTrue(r is AiReply.Fail)
        r as AiReply.Fail
        assertEquals("upstream_error", r.code)
        assertEquals(AI_UNAVAILABLE_MESSAGE, r.message)
        assertTrue(!r.message.contains("secret"))
    }

    @Test
    fun mapReply_mapsHttpStatusCodes() {
        assertEquals("rate_limited", (reply(429, "") as AiReply.Fail).code)
        assertEquals(AI_LIMIT_MESSAGE, (reply(429, "") as AiReply.Fail).message)
        assertEquals("timeout", (reply(504, "") as AiReply.Fail).code)
        assertEquals(AI_TIMEOUT_MESSAGE, (reply(504, "") as AiReply.Fail).message)
        assertEquals("timeout", (reply(408, "") as AiReply.Fail).code)
        assertEquals("bad_request", (reply(400, "") as AiReply.Fail).code)
        assertEquals("upstream_error", (reply(503, "") as AiReply.Fail).code)
        assertEquals("upstream_error", (reply(502, "") as AiReply.Fail).code)
    }

    @Test
    fun mapReply_usesKnownPayloadCodeAndClientWaitTime() {
        val r = reply(503, """{"code":"busy"}""", retryAfter = "4")
        assertTrue(r is AiReply.Fail)
        r as AiReply.Fail
        assertEquals("busy", r.code)
        assertEquals(4_000L, r.retryAfterMs)
        val limited = reply(429, """{"code":"rate_limited","message":"do not show"}""", retryAfter = "15")
        assertEquals(15_000L, (limited as AiReply.Fail).retryAfterMs)
    }

    @Test
    fun retryAfterMs_parsesOnlyLeadingWholeSeconds() {
        assertEquals(12_000L, AiClient.retryAfterMs("12"))
        assertEquals(30_000L, AiClient.retryAfterMs(" 30 "))
        assertEquals(300_000L, AiClient.retryAfterMs("999999"))
        assertEquals(0L, AiClient.retryAfterMs("0"))
        assertNull(AiClient.retryAfterMs(null))
        assertNull(AiClient.retryAfterMs(""))
        assertNull(AiClient.retryAfterMs("soon"))
        assertNull(AiClient.retryAfterMs("-5"))
        assertEquals(7_000L, AiClient.retryAfterMs("7.5"))
    }
}
