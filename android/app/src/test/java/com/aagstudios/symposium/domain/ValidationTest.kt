package com.aagstudios.symposium.domain

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test

class ValidationTest {
    @Test
    fun email() {
        assertNull(Validation.email("ayush@example.com"))
        assertNull(Validation.email("  a@b.co  "))
        assertNotNull(Validation.email(""))
        assertNotNull(Validation.email("ayush"))
        assertNotNull(Validation.email("a@b"))
        assertNotNull(Validation.email("a b@c.com"))
    }

    @Test
    fun password() {
        assertNull(Validation.password("12345678"))
        assertNull(Validation.password("x".repeat(72)))
        assertNotNull(Validation.password("1234567"))
        assertNotNull(Validation.password("x".repeat(73)))
    }

    @Test
    fun displayName() {
        assertNull(Validation.displayName("   "))
        assertNull(Validation.displayName("A".repeat(80)))
        assertNotNull(Validation.displayName("A".repeat(81)))
    }

    @Test
    fun title() {
        assertNull(Validation.title("Why the sky is blue"))
        assertNull(Validation.title("A".repeat(160)))
        assertNotNull(Validation.title("   "))
        assertNotNull(Validation.title("A".repeat(161)))
    }

    @Test
    fun note() {
        assertNull(Validation.note(""))
        assertNull(Validation.note("n".repeat(2000)))
        assertNotNull(Validation.note("n".repeat(2001)))
        assertEquals(160, Validation.MAX_TITLE)
        assertEquals(2000, Validation.MAX_NOTE)
    }
}
