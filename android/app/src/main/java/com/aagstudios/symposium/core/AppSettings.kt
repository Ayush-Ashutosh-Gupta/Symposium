package com.aagstudios.symposium.core

import android.app.Application
import android.content.Context
import android.content.SharedPreferences

class AppSettings(app: Application) {
    private val prefs = app.getSharedPreferences("symposium_prefs", Context.MODE_PRIVATE)
    private val urlKey = "supabase_url"
    private val keyKey = "supabase_anon_key"
    private val websiteKey = "website_url"
    private val themeKey = "theme_id"
    private val patternKey = "background_pattern"
    private val guestKey = "guest_mode"
    private val notificationsKey = "notifications_enabled"
    private val onboardingKey = "onboarding_seen"

    fun config(): AppConfig {
        val url = prefs.getString(urlKey, "") ?: ""
        val key = prefs.getString(keyKey, "") ?: ""
        val website = prefs.getString(websiteKey, "") ?: ""
        return AppConfig(url, key, website)
    }

    fun setConfig(supabaseUrl: String, supabaseAnonKey: String, websiteUrl: String) {
        prefs.edit().putString(urlKey, supabaseUrl).putString(keyKey, supabaseAnonKey).putString(websiteKey, websiteUrl).apply()
    }

    fun themeId(): String {
        return prefs.getString(themeKey, "graphite-dark") ?: "graphite-dark"
    }

    fun setThemeId(id: String) {
        prefs.edit().putString(themeKey, id).apply()
    }

    fun backgroundPattern(): String {
        return prefs.getString(patternKey, "grid") ?: "grid"
    }

    fun setBackgroundPattern(id: String) {
        prefs.edit().putString(patternKey, id).apply()
    }

    fun guestMode(): Boolean {
        return prefs.getBoolean(guestKey, false) ?: false
    }

    fun setGuestMode(enabled: Boolean) {
        prefs.edit().putBoolean(guestKey, enabled).apply()
    }

    fun notificationsEnabled(): Boolean {
        return prefs.getBoolean(notificationsKey, false) ?: false
    }

    fun setNotificationsEnabled(enabled: Boolean) {
        prefs.edit().putBoolean(notificationsKey, enabled).apply()
    }

    fun onboardingSeen(): Boolean {
        return prefs.getBoolean(onboardingKey, false) ?: false
    }

    fun setOnboardingSeen(seen: Boolean) {
        prefs.edit().putBoolean(onboardingKey, seen).apply()
    }
}