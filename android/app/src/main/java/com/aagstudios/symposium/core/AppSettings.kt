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

    fun cleanKey(raw: String): String {
        val value = raw.trim()
        if (value.isEmpty() || value.any { it.isWhitespace() }) return ""
        return value
    }
}

/**
 * Local settings: build defaults with optional in-app overrides from setup,
 * and the chosen theme id.
 */
class AppSettings(context: Context) {
    private val prefs = context.applicationContext
        .getSharedPreferences("symposium:settings", Context.MODE_PRIVATE)

    fun config(): AppConfig {
        val savedUrl = prefs.getString(KEY_SUPABASE_URL, null)
        val savedKey = prefs.getString(KEY_SUPABASE_KEY, null)
        val savedSite = prefs.getString(KEY_WEBSITE_URL, null)
        return AppConfig(
            supabaseUrl = savedUrl ?: ConfigRules.cleanBaseUrl(BuildConfig.SUPABASE_URL),
            supabaseAnonKey = savedKey ?: ConfigRules.cleanKey(BuildConfig.SUPABASE_ANON_KEY),
            websiteUrl = savedSite ?: ConfigRules.cleanBaseUrl(BuildConfig.WEBSITE_URL),
        )
    }

    fun saveConfig(supabaseUrl: String, supabaseAnonKey: String, websiteUrl: String) {
        prefs.edit()
            .putString(KEY_SUPABASE_URL, ConfigRules.cleanBaseUrl(supabaseUrl))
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

    private companion object {
        const val KEY_SUPABASE_URL = "supabase_url"
        const val KEY_SUPABASE_KEY = "supabase_anon_key"
        const val KEY_WEBSITE_URL = "website_url"
        const val KEY_THEME = "theme_id"
        const val KEY_PATTERN = "pattern_id"
    }
}
