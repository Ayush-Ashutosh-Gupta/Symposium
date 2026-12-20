package com.aagstudios.symposium.domain

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class DeviceRulesTest {
    @Test
    fun phonesUseTheNarrowLayout() {
        assertEquals(DeviceClass.PHONE, DeviceRules.classify(390, 390, isDeskUi = false, hasPointer = false))
        assertEquals(DeviceClass.PHONE, DeviceRules.classify(844, 390, isDeskUi = false, hasPointer = false))
        assertEquals(DeviceClass.PHONE, DeviceRules.classify(390, 390, isDeskUi = false, hasPointer = true))
        assertEquals(18, DeviceRules.horizontalPaddingDp(DeviceClass.PHONE))
        assertFalse(DeviceRules.isWide(DeviceClass.PHONE))
    }

    @Test
    fun tabletsUseTheWideLayout() {
        assertEquals(DeviceClass.TABLET, DeviceRules.classify(800, 800, isDeskUi = false, hasPointer = false))
        assertEquals(DeviceClass.TABLET, DeviceRules.classify(1280, 800, isDeskUi = false, hasPointer = false))
        assertEquals(28, DeviceRules.horizontalPaddingDp(DeviceClass.TABLET))
        assertTrue(DeviceRules.isWide(DeviceClass.TABLET))
    }

    @Test
    fun laptopsAndPcsUseTheDesktopLayout() {
        assertEquals(DeviceClass.DESKTOP, DeviceRules.classify(1280, 800, isDeskUi = true, hasPointer = false))
        assertEquals(DeviceClass.DESKTOP, DeviceRules.classify(1440, 900, isDeskUi = false, hasPointer = false))
        assertEquals(DeviceClass.DESKTOP, DeviceRules.classify(1024, 800, isDeskUi = false, hasPointer = true))
        assertEquals(40, DeviceRules.horizontalPaddingDp(DeviceClass.DESKTOP))
        assertEquals(1152, DeviceRules.maxContentWidthDp(DeviceClass.DESKTOP))
        assertTrue(DeviceRules.isWide(DeviceClass.DESKTOP))
    }
}
