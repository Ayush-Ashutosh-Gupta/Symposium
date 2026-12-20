package com.aagstudios.symposium.core

import android.content.Context
import com.aagstudios.symposium.BuildConfig
import com.aagstudios.symposium.domain.BackgroundStyles
import com.aagstudios.symposium.ui.theme.ThemePresets

data class AppConfig(
    val supabaseUrl: String,
    val supabaseAnonKey: String,
    val websiteUrl: String,
) {
    val hasSupabase: Boolean get() = supabaseUrl.isNotEmpty() && supabaseAnonKey.isNotEmpty()
    val hasAi: Boolean get() = websiteUrl.isNotEmpty()
    val isComplete: Boolean get() = hasSupabase && hasAi
}

object ConfigRules {
    private val API_SUFFIXES = listOf(
        "/rest/v1",
        "/auth/v1",
        "/storage/v1",
        "/realtime/v1",
        "/functions/v1",
        "/graphql/v1",
    )

    /** Trims a base URL and removes trailing slashes. Returns "" when unusable. */
    fun cleanBaseUrl(raw: String): String {
        val value = raw.trim().trimEnd('/')
        if (value.isEmpty()) return ""
        val lower = value.lowercase()
        if (!lower.startsWith("https://") && !lower.startsWith("http://")) return ""
        val rest = value.substringAfter("://")
        if (rest.isEmpty() || rest.any { it.isWhitespace() }) return ""
        return value
    }

    /**
     * Cleans a pasted Supabase Project URL: drops extra API paths such as
     * /rest/v1 or /auth/v1 that the dashboard sometimes copies by mistake.
     */
    fun cleanSupabaseUrl(raw: String): String {
        var value = raw.trim().trimEnd('/')
        var changed = true
        while (changed) {
            changed = false
            for (suffix in API_SUFFIXES) {
                if (value.endsWith(suffix, ignoreCase = true)) {
                    value = value.dropLast(suffix.length).trimEnd('/')
                    changed = true
                }
            }
        }
        return cleanBaseUrl(value)
    }

    /** Returns null when the value is a usable Supabase Project URL, else a clear reason. */
    fun supabaseUrlProblem(raw: String): String? {
        val clean = cleanSupabaseUrl(raw)
        if (clean.isEmpty()) return "Enter the full Supabase Project URL starting with https://"
        val rest = clean.substringAfter("://")
        if (rest.contains('/') || rest.contains('?') || rest.contains('#') || rest.contains('@')) {
            return "Use only the base Project URL, with no path after the domain."
        }
        val host = rest.substringBefore(':').lowercase()
        if (host == "supabase.co" || !host.endsWith(".supabase.co") || host == ".supabase.co") {
            return "That is not a Supabase Project URL. Copy the Project URL from Supabase → Project Settings → API. It ends with supabase.co."
        }
        return null
    }

    fun cleanKey(raw: String): String {
        val value = raw.trim()
        if (value.isEmpty() || value.any { it.isWhitespace() }) return ""
        return value
    }

    /** Returns null when the key is safe to use in the public app, else a clear reason. */
    fun anonKeyProblem(raw: String): String? {
        val key = cleanKey(raw)
        if (key.isEmpty()) return "Enter the Supabase anon or publishable key."
        val lower = key.lowercase()
        if (key.startsWith("sb_secret") || key.startsWith("service_role") || jwtRole(key) == "service_role") {
            return "That is a private Supabase key. Use only the public anon or publishable key."
        }
        if (lower.startsWith("sk-") || lower.startsWith("sk_") || lower.startsWith("gsk_") || lower.startsWith("xai-") || lower.startsWith("aiza")) {
            return "That looks like a private AI key. Use the public Supabase anon or publishable key."
        }
        if (key.startsWith("sb_publishable_")) {
            return if (key.length < 20) "That key looks too short. Copy the full publishable key." else null
        }
        val role = jwtRole(key)
        if (role != null && role != "anon") {
            return "That key is not the public anon key. Use the anon or publishable key."
        }
        if (key.length < 20) return "That key looks too short. Copy the full anon or publishable key."
        return null
    }

    /** Reads the "role" claim from a Supabase JWT key, or null when it is not a JWT. */
    fun jwtRole(key: String): String? {
        val parts = key.split('.')
        if (parts.size != 3) return null
        val payload = decodeBase64Url(parts[1]) ?: return null
        return Regex("\"role\"\\s*:\\s*\"([^\"]+)\"").find(payload)?.groupValues?.get(1)
    }

    private fun decodeBase64Url(segment: String): String? {
        val chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"
        val out = StringBuilder()
        var buffer = 0
        var bits = 0
        for (ch in segment.trimEnd('=')) {
            val value = chars.indexOf(ch)
            if (value < 0) return null
            buffer = (buffer shl 6) or value
            bits += 6
            if (bits >= 8) {
                bits -= 8
                out.append(((buffer shr bits) and 0xFF).toChar())
            }
        }
        return out.toString()
    }
}

/**
 * Local settings: build defaults with optional in-app overrides from setup,
 * the chosen theme id and whether guest mode is active.
 */
class AppSettings(context: Context) {
    private val prefs = context.applicationContext
        .getSharedPreferences("symposium:settings", Context.MODE_PRIVATE)

    fun config(): AppConfig {
        val savedUrl = prefs.getString(KEY_SUPABASE_URL, null)?.takeIf { it.isNotBlank() }
        val savedKey = prefs.getString(KEY_SUPABASE_KEY, null)?.takeIf { it.isNotBlank() }
        val savedSite = prefs.getString(KEY_WEBSITE_URL, null)?.takeIf { it.isNotBlank() }
        return AppConfig(
            supabaseUrl = savedUrl ?: ConfigRules.cleanSupabaseUrl(BuildConfig.SUPABASE_URL),
            supabaseAnonKey = savedKey ?: ConfigRules.cleanKey(BuildConfig.SUPABASE_ANON_KEY),
            websiteUrl = savedSite ?: ConfigRules.cleanBaseUrl(BuildConfig.WEBSITE_URL),
        )
    }

    fun saveConfig(supabaseUrl: String, supabaseAnonKey: String, websiteUrl: String) {
        prefs.edit()
            .putString(KEY_SUPABASE_URL, ConfigRules.cleanSupabaseUrl(supabaseUrl))
            .putString(KEY_SUPABASE_KEY, ConfigRules.cleanKey(supabaseAnonKey))
            .putString(KEY_WEBSITE_URL, ConfigRules.cleanBaseUrl(websiteUrl))
            .apply()
    }

    fun themeId(): String {
        val saved = prefs.getString(KEY_THEME, null)
        return if (saved != null && ThemePresets.isValid(saved)) saved else ThemePresets.DEFAULT_THEME
    }

    fun setThemeId(id: String) {
        if (!ThemePresets.isValid(id)) return
        prefs.edit().putString(KEY_THEME, id).apply()
    }

    fun backgroundPattern(): String {
        val saved = prefs.getString(KEY_PATTERN, null)
        return BackgroundStyles.parse(saved)?.id ?: BackgroundStyles.DEFAULT_ID
    }

    fun setBackgroundPattern(id: String) {
        if (BackgroundStyles.parse(id) == null) return
        prefs.edit().putString(KEY_PATTERN, id).apply()
    }

    fun guestMode(): Boolean = prefs.getBoolean(KEY_GUEST, false)

    fun setGuestMode(enabled: Boolean) {
        prefs.edit().putBoolean(KEY_GUEST, enabled).apply()
    }

    fun notificationsEnabled(): Boolean = prefs.getBoolean(KEY_NOTIFICATIONS, true)

    fun setNotificationsEnabled(enabled: Boolean) {
        prefs.edit().putBoolean(KEY_NOTIFICATIONS, enabled).apply()
    }

    fun onboardingSeen(): Boolean = prefs.getBoolean(KEY_ONBOARDING_SEEN, false)

    fun setOnboardingSeen(seen: Boolean) {
        prefs.edit().putBoolean(KEY_ONBOARDING_SEEN, seen).apply()
    }

    private companion object {
        const val KEY_SUPABASE_URL = "supabase_url"
        const val KEY_SUPABASE_KEY = "supabase_anon_key"
        const val KEY_WEBSITE_URL = "website_url"
        const val KEY_THEME = "theme_id"
        const val KEY_PATTERN = "pattern_id"
        const val KEY_GUEST = "guest_mode"
        const val KEY_NOTIFICATIONS = "notifications_enabled"
        const val KEY_ONBOARDING_SEEN = "onboarding_seen"
    }
}
