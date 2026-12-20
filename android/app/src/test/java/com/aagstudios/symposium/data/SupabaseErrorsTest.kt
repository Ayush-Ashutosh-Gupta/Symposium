package com.aagstudios.symposium.data

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.IOException
import java.io.InterruptedIOException
import java.net.SocketTimeoutException
import java.net.UnknownHostException

class SupabaseErrorsTest {
    @Test
    fun networkFailure_namesTheRealCause() {
        assertEquals("timeout", SupabaseErrors.networkFailure(SocketTimeoutException("slow")).code)
        assertEquals(SupabaseErrors.MSG_TIMEOUT, SupabaseErrors.networkFailure(SocketTimeoutException("slow")).message)
        assertEquals("timeout", SupabaseErrors.networkFailure(InterruptedIOException("timeout")).code)
        assertEquals("dns", SupabaseErrors.networkFailure(UnknownHostException("abc.supabase.co")).code)
        assertEquals(SupabaseErrors.MSG_DNS, SupabaseErrors.networkFailure(UnknownHostException("abc.supabase.co")).message)
        assertEquals("network", SupabaseErrors.networkFailure(IOException("reset")).code)
        assertEquals(SupabaseErrors.MSG_NETWORK, SupabaseErrors.networkFailure(IOException("reset")).message)
    }

    @Test
    fun authHttpError_mapsKnownSupabaseErrors() {
        val invalid = SupabaseErrors.authHttpError(400, """{"error_code":"invalid_credentials","msg":"Invalid login credentials"}""", signUp = false)
        assertEquals("invalid_credentials", invalid.code)
        assertEquals(MSG_SIGN_IN_FAILED, invalid.message)

        val badKey = SupabaseErrors.authHttpError(401, """{"message":"Invalid API key"}""", signUp = false)
        assertEquals("bad_key", badKey.code)
        assertEquals(SupabaseErrors.MSG_BAD_KEY, badKey.message)

        val wrongUrl = SupabaseErrors.authHttpError(404, "<html><body>404 Not Found</body></html>", signUp = false)
        assertEquals("wrong_url", wrongUrl.code)
        assertEquals(SupabaseErrors.MSG_WRONG_URL, wrongUrl.message)
        assertFalse(wrongUrl.message.contains("<html>"))

        val paused = SupabaseErrors.authHttpError(540, """{"message":"Project is paused"}""", signUp = false)
        assertEquals("paused", paused.code)
        assertEquals(SupabaseErrors.MSG_PAUSED, paused.message)

        val unconfirmed = SupabaseErrors.authHttpError(400, """{"error_code":"email_not_confirmed","msg":"Email not confirmed"}""", signUp = false)
        assertEquals("email_not_confirmed", unconfirmed.code)
        assertEquals(SupabaseErrors.MSG_EMAIL_NOT_CONFIRMED, unconfirmed.message)

        val exists = SupabaseErrors.authHttpError(400, """{"error_code":"user_already_exists","msg":"User already registered"}""", signUp = true)
        assertEquals("email_exists", exists.code)
        assertEquals(SupabaseErrors.MSG_EMAIL_EXISTS, exists.message)

        val weak = SupabaseErrors.authHttpError(422, """{"error_code":"weak_password","msg":"Password should be at least 6 characters."}""", signUp = true)
        assertEquals("weak_password", weak.code)
        assertEquals(SupabaseErrors.MSG_WEAK_PASSWORD, weak.message)

        val disabled = SupabaseErrors.authHttpError(422, """{"error_code":"signup_disabled","msg":"Signups not allowed for this instance"}""", signUp = true)
        assertEquals("signup_disabled", disabled.code)
        assertEquals(SupabaseErrors.MSG_SIGNUP_DISABLED, disabled.message)

        val limited = SupabaseErrors.authHttpError(429, """{"error_code":"over_request_rate_limit","msg":"Request rate limit reached"}""", signUp = false)
        assertEquals("rate_limited", limited.code)
        assertEquals(SupabaseErrors.MSG_RATE_LIMIT, limited.message)

        val server = SupabaseErrors.authHttpError(503, "<html>Service Unavailable</html>", signUp = false)
        assertEquals("server", server.code)
        assertTrue(server.message.contains(SupabaseErrors.MSG_SERVER))
        assertTrue(server.message.contains("HTTP 503"))

        val unknown = SupabaseErrors.authHttpError(400, """{"msg":"Something else happened"}""", signUp = false)
        assertEquals("auth", unknown.code)
        assertTrue(unknown.message.contains("HTTP 400"))
        assertTrue(unknown.message.contains("Something else happened"))
    }

    @Test
    fun passwordResetHttpError_keepsRealReasons() {
        val limited = SupabaseErrors.passwordResetHttpError(429, """{"error_code":"over_request_rate_limit","msg":"Request rate limit reached"}""")
        assertEquals("rate_limited", limited.code)
        assertEquals(SupabaseErrors.MSG_RATE_LIMIT, limited.message)

        val paused = SupabaseErrors.passwordResetHttpError(540, """{"message":"Project is paused"}""")
        assertEquals("paused", paused.code)
        assertEquals(SupabaseErrors.MSG_PAUSED, paused.message)

        val invalid = SupabaseErrors.passwordResetHttpError(422, """{"error_code":"email_address_invalid","msg":"Unable to validate email address"}""")
        assertEquals("bad_request", invalid.code)
        assertEquals("Enter a valid email address.", invalid.message)

        val badKey = SupabaseErrors.passwordResetHttpError(401, """{"message":"Invalid API key"}""")
        assertEquals("bad_key", badKey.code)
        assertEquals(SupabaseErrors.MSG_BAD_KEY, badKey.message)

        val wrongUrl = SupabaseErrors.passwordResetHttpError(404, "<html>404 Not Found</html>")
        assertEquals("wrong_url", wrongUrl.code)
        assertEquals(SupabaseErrors.MSG_WRONG_URL, wrongUrl.message)

        val server = SupabaseErrors.passwordResetHttpError(503, "<html>Service Unavailable</html>")
        assertEquals("server", server.code)
        assertTrue(server.message.contains("HTTP 503"))

        val other = SupabaseErrors.passwordResetHttpError(400, """{"msg":"Email sending is disabled"}""")
        assertEquals("auth", other.code)
        assertTrue(other.message.contains(MSG_RESET_FAILED))
        assertTrue(other.message.contains("Email sending is disabled"))
    }

    @Test
    fun restHttpError_mapsDatabaseFailures() {
        val rls = SupabaseErrors.restHttpError(403, """{"code":"42501","message":"new row violates row-level security policy"}""")
        assertEquals("rls", rls.code)
        assertEquals(SupabaseErrors.MSG_RLS, rls.message)

        val missing = SupabaseErrors.restHttpError(404, """{"code":"PGRST205","message":"Could not find the table 'public.entities' in the schema cache"}""")
        assertEquals("missing_table", missing.code)
        assertEquals(SupabaseErrors.MSG_TABLES, missing.message)

        val expired = SupabaseErrors.restHttpError(401, """{"message":"JWT expired"}""")
        assertEquals("session_expired", expired.code)
        assertEquals(MSG_NOT_SIGNED_IN, expired.message)

        val badKey = SupabaseErrors.restHttpError(401, """{"message":"No API key found in request"}""")
        assertEquals("bad_key", badKey.code)
        assertEquals(SupabaseErrors.MSG_BAD_KEY, badKey.message)

        val wrongUrl = SupabaseErrors.restHttpError(404, "<html>Not Found</html>")
        assertEquals("wrong_url", wrongUrl.code)
        assertEquals(SupabaseErrors.MSG_WRONG_URL, wrongUrl.message)

        val server = SupabaseErrors.restHttpError(500, """{"message":"boom"}""")
        assertEquals("server", server.code)
        assertTrue(server.message.contains("HTTP 500"))

        val other = SupabaseErrors.restHttpError(400, """{"message":"invalid input syntax"}""")
        assertEquals("db", other.code)
        assertTrue(other.message.contains("HTTP 400"))
        assertTrue(other.message.contains("invalid input syntax"))
    }

    @Test
    fun transientStatuses_retryOnlyTheSafeOnes() {
        assertTrue(SupabaseErrors.isTransientStatus(408))
        assertTrue(SupabaseErrors.isTransientStatus(502))
        assertTrue(SupabaseErrors.isTransientStatus(503))
        assertTrue(SupabaseErrors.isTransientStatus(504))
        assertFalse(SupabaseErrors.isTransientStatus(400))
        assertFalse(SupabaseErrors.isTransientStatus(401))
        assertFalse(SupabaseErrors.isTransientStatus(404))
        assertFalse(SupabaseErrors.isTransientStatus(429))
        assertFalse(SupabaseErrors.isTransientStatus(540))
        assertEquals("busy", SupabaseErrors.transientHttp(503).code)
        assertEquals("timeout", SupabaseErrors.transientHttp(408).code)
    }
}
