package com.aagstudios.symposium.ui.theme

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class OklchTest {

  private fun assertRgb(expected: SrgbRgb, actual: SrgbRgb, tolerance: Int = 1) {
    assertTrue("r expected ${expected.r} got ${actual.r}", kotlin.math.abs(expected.r - actual.r) <= tolerance)
    assertTrue("g expected ${expected.g} got ${actual.g}", kotlin.math.abs(expected.g - actual.g) <= tolerance)
    assertTrue("b expected ${expected.b} got ${actual.b}", kotlin.math.abs(expected.b - actual.b) <= tolerance)
  }

  @Test
  fun whiteShouldBeWhite() {
    assertRgb(SrgbRgb(255, 255, 255), oklchToSrgb(100.0, 0.0, 0.0))
  }

  @Test
  fun blackShouldBeBlack() {
    assertRgb(SrgbRgb(0, 0, 0), oklchToSrgb(0.0, 0.0, 0.0))
  }

  @Test
  fun midGrey() {
    // OKLab L=0.5, C=0 is sRGB 99,99,99
    assertRgb(SrgbRgb(99, 99, 99), oklchToSrgb(50.0, 0.0, 0.0))
  }

  @Test
  fun royalBlueFromHex() {
    // #3B5BFF is OKLCH 55.6376 0.2441 268.2514 and must come back as 59,91,255
    val (L, C, H) = hexToOklch("#3B5BFF")
    assertEquals(55.6376, L, 0.01)
    assertEquals(0.2441, C, 0.001)
    assertEquals(268.2514, H, 0.01)
    assertRgb(SrgbRgb(59, 91, 255), oklchToSrgb(L, C, H))
  }

  @Test
  fun amberFromHex() {
    // #E0A63A is OKLCH 76.1501 0.1376 79.036 and must come back as 224,166,58
    val (L, C, H) = hexToOklch("#E0A63A")
    assertEquals(76.1501, L, 0.01)
    assertEquals(0.1376, C, 0.001)
    assertEquals(79.036, H, 0.01)
    assertRgb(SrgbRgb(224, 166, 58), oklchToSrgb(L, C, H))
  }

  @Test
  fun brandColoursRoundTrip() {
    val brand = listOf("#3B5BFF", "#E0A63A", "#050506", "#F4F4F6")
    for (hex in brand) {
      assertRgb(hexToSrgb(hex), hexRoundTrip(hex))
    }
  }
}
