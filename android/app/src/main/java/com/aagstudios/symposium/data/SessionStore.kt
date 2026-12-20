package com.aagstudios.symposium.data

import android.content.Context

/** Session storage used by the Supabase client. */
interface SessionStoreLike {
    fun load(): Session?
    fun save(session: Session)
    fun clear()
}

/** Persists the Supabase session between app starts and worker runs. */
class SessionStore(context: Context) : SessionStoreLike {
    private val prefs = context.applicationContext
        .getSharedPreferences("symposium:session", Context.MODE_PRIVATE)

    override fun load(): Session? {
        val access = prefs.getString("access_token", null) ?: return null
        val refresh = prefs.getString("refresh_token", null) ?: return null
        val userId = prefs.getString("user_id", null) ?: return null
        if (access.isEmpty() || userId.isEmpty()) return null
        return Session(
            accessToken = access,
            refreshToken = refresh,
            expiresAtMs = prefs.getLong("expires_at", 0L),
            user = AuthUser(
                id = userId,
                email = prefs.getString("email", null).orEmpty(),
                displayName = prefs.getString("display_name", null).orEmpty(),
            ),
        )
    }

    override fun save(session: Session) {
        prefs.edit()
            .putString("access_token", session.accessToken)
            .putString("refresh_token", session.refreshToken)
            .putLong("expires_at", session.expiresAtMs)
            .putString("user_id", session.user.id)
            .putString("email", session.user.email)
            .putString("display_name", session.user.displayName)
            .apply()
    }

    override fun clear() {
        prefs.edit().clear().apply()
    }
}
