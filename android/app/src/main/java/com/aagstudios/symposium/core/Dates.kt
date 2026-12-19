package com.aagstudios.symposium.core

import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale
import java.util.TimeZone

/** Date labels that match the website: short list label "dd MMM" in UTC. */
object Dates {
    private val isoHead = Regex("""^(\d{4})-(\d{2})-(\d{2})""")

    private fun parseUtc(iso: String): Calendar? {
        val match = isoHead.find(iso.trim()) ?: return null
        val year = match.groupValues[1].toIntOrNull() ?: return null
        val month = match.groupValues[2].toIntOrNull() ?: return null
        val day = match.groupValues[3].toIntOrNull() ?: return null
        if (month !in 1..12 || day !in 1..31) return null
        return Calendar.getInstance(TimeZone.getTimeZone("UTC"), Locale.UK).apply {
            clear()
            set(year, month - 1, day)
        }
    }

    fun shortLabel(iso: String): String {
        val cal = parseUtc(iso) ?: return ""
        val fmt = SimpleDateFormat("dd MMM", Locale.UK)
        fmt.timeZone = TimeZone.getTimeZone("UTC")
        return fmt.format(cal.time)
    }

    fun fullLabel(iso: String): String {
        val cal = parseUtc(iso) ?: return ""
        val fmt = SimpleDateFormat("dd MMM yyyy", Locale.UK)
        fmt.timeZone = TimeZone.getTimeZone("UTC")
        return fmt.format(cal.time)
    }

    /** Current time in the same ISO shape the website writes. */
    fun nowIso(nowMs: Long = System.currentTimeMillis()): String {
        val fmt = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US)
        fmt.timeZone = TimeZone.getTimeZone("UTC")
        return fmt.format(java.util.Date(nowMs))
    }
}
