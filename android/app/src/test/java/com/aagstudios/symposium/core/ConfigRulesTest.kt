package com.aagstudios.symposium.core

import org.junit.Assert.assertEquals
import org.junit.Test

class ConfigRulesTest {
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
    fun cleanKey_trimsAndRejectsWhitespaceInside() {
        assertEquals("sb_publishable_abc.123", ConfigRules.cleanKey("  sb_publishable_abc.123  "))
        assertEquals("", ConfigRules.cleanKey(""))
        assertEquals("", ConfigRules.cleanKey("abc def"))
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
