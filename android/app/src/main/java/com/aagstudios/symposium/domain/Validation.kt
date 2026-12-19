package com.aagstudios.symposium.domain

/** Field validation that mirrors the website forms. Returns null when valid. */
object Validation {
    const val MAX_TITLE = 160
    const val MAX_NOTE = 2000
    const val MAX_DISPLAY_NAME = 80
    const val MIN_PASSWORD = 8
    const val MAX_PASSWORD = 72

    private val emailRegex = Regex("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$")

    fun email(value: String): String? {
        val v = value.trim()
        if (v.isEmpty()) return "Enter a valid email address."
        return if (emailRegex.matches(v)) null else "Enter a valid email address."
    }

    fun password(value: String): String? {
        if (value.length < MIN_PASSWORD) return "Use at least 8 characters."
        if (value.length > MAX_PASSWORD) return "Use 72 characters or fewer."
        return null
    }

    fun displayName(value: String): String? {
        if (value.trim().length > MAX_DISPLAY_NAME) return "Keep the name to 80 characters or fewer."
        return null
    }

    fun title(value: String): String? {
        val v = value.trim()
        if (v.isEmpty()) return "Give it a title so you can find it later."
        if (v.length > MAX_TITLE) return "Keep the title to 160 characters or fewer."
        return null
    }

    fun note(value: String): String? {
        if (value.trim().length > MAX_NOTE) return "Keep the note to 2000 characters or fewer."
        return null
    }
}
