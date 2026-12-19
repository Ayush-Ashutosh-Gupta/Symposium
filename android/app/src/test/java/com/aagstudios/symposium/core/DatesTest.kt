package com.aagstudios.symposium.core

import org.junit.Assert.assertEquals
import org.junit.Test

class DatesTest {
    @Test
    fun shortLabel_usesUtcDayAndShortMonth() {
        assertEquals("18 Dec", Dates.shortLabel("2026-12-18T23:59:59.999Z"))
        assertEquals("01 Jan", Dates.shortLabel("2026-01-01T00:00:00+00:00"))
        assertEquals("05 Mar", Dates.shortLabel("2025-03-05T12:00:00.000Z"))
    }

    @Test
    fun fullLabel_includesYear() {
        assertEquals("18 Dec 2026", Dates.fullLabel("2026-12-18T10:00:00.000Z"))
        assertEquals("05 Mar 2025", Dates.fullLabel("2025-03-05T12:00:00.000Z"))
    }

    @Test
    fun labels_returnEmptyForUnusableInput() {
        assertEquals("", Dates.shortLabel(""))
        assertEquals("", Dates.shortLabel("not a date"))
        assertEquals("", Dates.shortLabel("2026-13-01T00:00:00Z"))
        assertEquals("", Dates.fullLabel("2026-00-10"))
    }

    @Test
    fun nowIso_formatsUtcWithMillis() {
        assertEquals("1970-01-01T00:00:00.000Z", Dates.nowIso(0L))
        assertEquals("2023-11-14T22:13:20.123Z", Dates.nowIso(1_700_000_000_123L))
    }
}
