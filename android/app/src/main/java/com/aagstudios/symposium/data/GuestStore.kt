package com.aagstudios.symposium.data

import android.content.Context
import android.content.SharedPreferences

class GuestStore(private val ctx: Context) {
    private val prefs = ctx.getSharedPreferences("guest_data", Context.MODE_PRIVATE)
    private val dataKey = "guest_json"

    fun load(): String {
        return prefs.getString(dataKey, "") ?: ""
    }

    fun clear() {
        prefs.edit().remove(dataKey).apply()
    }

    fun hasData(): Boolean {
        return load().isNotEmpty()
    }
}