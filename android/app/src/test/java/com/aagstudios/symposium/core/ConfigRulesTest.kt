package com.aagstudios.symposium.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test

class ConfigRulesTest {
    private fun b64(text: String): String =
        java.util.Base64.getUrlEncoder().withoutPadding().encodeToString(text.toByteArray())

    private fun jwt(role: String): String {
        val header = b64("{\"alg\":\"HS256\",\"typ\":\"JWT\"}")
        val payload = b64("{\"role\":\"$role\",\"iss\":\"supabase\"}")
        return "$header.$payload.c2lnbmF0dXJl"
    }

    @Test
    fun cleanBaseUrl_trimsAndDropsTrailingSlashes() {
        assertEquals("https://example.com", ConfigRules.cleanBaseUrl("  https://example.com///  "))
        assertEquals("https://example.com/app", ConfigRules.cleanBaseUrl("https://example.com/app/"))
        assertEquals("http://localhost:3000", ConfigRules.cleanBaseUrl("http://localhost:3000"))
    }

    @Test
    fun cleanBaseUrl_rejectsMissingSchemeOrHostOrSpaces() {
        assertEquals("", ConfigRules.cleanBaseUrl(""))
        assertEquals("", ConfigRules.cleanBaseUrl("   "))
        assertEquals("", ConfigRules.cleanBaseUrl("example.com"))
        assertEquals("", ConfigRules.cleanBaseUrl("https://"))
        assertEquals("", ConfigRules.cleanBaseUrl("https:///"))
        assertEquals("", ConfigRules.cleanBaseUrl("https://exa mple.com"))
        assertEquals("", ConfigRules.cleanBaseUrl("ftp://example.com"))
    }

    @Test
    fun cleanSupabaseUrl_dropsApiPathsAndWhitespace() {
        assertEquals("https://abc.supabase.co", ConfigRules.cleanSupabaseUrl("https://abc.supabase.co/rest/v1/"))
        assertEquals("https://abc.supabase.co", ConfigRules.cleanSupabaseUrl("  https://abc.supabase.co/auth/v1  "))
        assertEquals("https://abc.supabase.co", ConfigRules.cleanSupabaseUrl("https://abc.supabase.co/"))
        assertEquals("", ConfigRules.cleanSupabaseUrl(""))
    }

    @Test
    fun supabaseUrlProblem_acceptsOnlyProjectUrls() {
        assertNull(ConfigRules.supabaseUrlProblem("https://abc.supabase.co"))
        assertNull(ConfigRules.supabaseUrlProblem("https://abc.supabase.co/rest/v1/"))
        assertNotNull(ConfigRules.supabaseUrlProblem(""))
        assertNotNull(ConfigRules.supabaseUrlProblem("https://symposium-haha.vercel.app"))
        assertNotNull(ConfigRules.supabaseUrlProblem("https://abc.supabase.co/extra"))
        assertNotNull(ConfigRules.supabaseUrlProblem("abc.supabase.co"))
        assertNotNull(ConfigRules.supabaseUrlProblem("ftp://abc.supabase.co"))
    }

    @Test
    fun cleanKey_trimsAndRejectsWhitespaceInside() {
        assertEquals("sb_publishable_abc.123", ConfigRules.cleanKey("  sb_publishable_abc.123  "))
        assertEquals("", ConfigRules.cleanKey(""))
        assertEquals("", ConfigRules.cleanKey("abc def"))
    }

    @Test
    fun anonKeyProblem_acceptsPublicKeysOnly() {
        assertNull(ConfigRules.anonKeyProblem("sb_publishable_abcdefghijklmnopqrstuvwxyz"))
        assertNull(ConfigRules.anonKeyProblem(jwt("anon")))
        assertEquals("anon", ConfigRules.jwtRole(jwt("anon")))
        assertNotNull(ConfigRules.anonKeyProblem(jwt("service_role")))
        assertNotNull(ConfigRules.anonKeyProblem("sb_secret_abcdefghijklmnopqrstuvwx"))
        assertNotNull(ConfigRules.anonKeyProblem("sk-or-v1-abcdefghijklmnopqrstuvwxyz"))
        assertNotNull(ConfigRules.anonKeyProblem("gsk_abcdefghijklmnopqrstuvwxyz"))
        assertNotNull(ConfigRules.anonKeyProblem("short"))
        assertNotNull(ConfigRules.anonKeyProblem("abc def abc def abc def abc"))
        assertNull(ConfigRules.jwtRole("sb_publishable_abcdefghijklmnopqrstuvwxyz"))
    }

    @Test
    fun appConfig_requiresAllThreeParts() {
        val full = AppConfig("https://x.supabase.co", "key", "https://site.test")
        assertEquals(true, full.isComplete)
        assertEquals(true, full.hasSupabase)
        assertEquals(true, full.hasAi)
        val noAi = full.copy(websiteUrl = "")
        assertEquals(false, noAi.isComplete)
        assertEquals(true, noAi.hasSupabase)
        val noDb = full.copy(supabaseAnonKey = "")
        assertEquals(false, noDb.isComplete)
        assertEquals(false, noDb.hasSupabase)
    }
}
