package com.aagstudios.symposium

import org.junit.Test
import org.junit.Assert.*
import com.aagstudios.symposium.ui.theme.entityColorFor

class EntityColorForTest {

    @Test
    fun colorForEntity_isNotNull() {
        val c = entityColorFor("test entity")
        assertNotNull(c)
    }

    @Test
    fun colorForEntity_returnsColor() {
        val c = entityColorFor("test entity")
        assertTrue(c >= 0f && c <= 0xffffffff.toFloat())
    }

    @Test
    fun colorForEntity_differentInputsGiveDifferentColors() {
        val c1 = entityColorFor("alpha")
        val c2 = entityColorFor("beta")
        assertNotEqual(c1, c2)
    }

    @Test
    fun colorForEntity_shortInput() {
        val c = entityColorFor("a")
        assertNotNull(c)
    }

    @Test
    fun colorForEntity_emptyishInput() {
        val c = entityColorFor("")
        assertNotNull(c)
    }
}