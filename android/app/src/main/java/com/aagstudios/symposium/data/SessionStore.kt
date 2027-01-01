package com.aagstudios.symposium.data

import android.content.Context
import android.content.SharedPreferences

class SessionStore(private val ctx: Context) {
    private val prefs = ctx.getSharedPreferences("session_data", Context.MODE_PRIVATE)
    private val userIdKey = "user_id"
    private val emailKey = "user_email"

    fun loadToken(): String {
        return prefs.getString("auth_token", "") ?: ""
    }

    fun saveToken(token: String) {
        prefs.edit().putString("auth_token", token).apply()
    }

    fun clearToken() {
        prefs.edit().remove("auth_token").apply()
    }

    fun getUserId(): String {
        return prefs.getString(userIdKey, "") ?: ""
    }

    fun setUserId(id: String) {
        prefs.edit().putString(userIdKey, id).apply()
    }

    fun getEmail(): String? {
        return prefs.getString(emailKey, null)
    }

    fun setEmail(email: String?) {
        prefs.edit().putString(emailKey, email).apply()
    }

    fun clearUserData() {
        prefs.edit().remove(userIdKey).remove(emailKey).apply()
    }

    fun loadSession(): Session? {
        val id = getUserId()
        val email = getEmail()
        if (id.isNotEmpty()) {
            return Session(User(id, email))
        }
        return null
    }

    fun saveSession(session: Session?) {
        if (session != null) {
            setUserId(session.user.id)
            setEmail(session.user.email)
        } else {
            clearUserData()
        }
    }

    fun clearSession() {
        clearToken()
        clearUserData()
    }
}