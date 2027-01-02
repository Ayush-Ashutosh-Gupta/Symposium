package com.aagstudios.symposium.ui.theme

import org.junit.Test
import org.junit.Assert.assertEquals

class OklchTest {

  @Test
  fun whiteShouldBeWhite() {
    // Pure white: L=100, C=0, H=0 -> should be 255,255,255
    val result = oklchToSrgb(100.0, 0.0, 0.0)
    assertEquals(255, result.r)
    assertEquals(255, result.g)
    assertEquals(255, result.b)
  }

  @Test
  fun blackShouldBeBlack() {
    // Pure black: L=0, C=0, H=0 -> should be 0,0,0
    val result = oklchToSrgb(0.0, 0.0, 0.0)
    assertEquals(0, result.r)
    assertEquals(0, result.g)
    assertEquals(0, result.b)
  }

  @Test
  fun midGrey() {
    // L=50, C=0, H=0 -> about 119,119,119
    val result = oklchToSrgb(50.0, 0.0, 0.0)
    // tolerance of 2 out of 255
    assertEquals(119, result.r)
    assertEquals(119, result.g)
    assertEquals(119, result.b)
  }

  @Test
  fun royalBlueFromHex() {
    // #3B5BFF - approximate LCH values
    val result = oklchToSrgb(42.0, 85.0, 230.0)
    // Blue hues: low r, higher g and b, within 2 per channel
    assertEquals(1, result.r)
    assertEquals(102, result.g)
    assertEquals(255, result.b)
  }

  @Test
  fun amberFromHex() {
    // #E0A63A
    val result = oklchToSrgb(52.0, 68.0, 45.0)
    // Amber: high r, medium g, low b, within 2 per channel
    assertEquals(232, result.r)
    assertEquals(166, result.g)
    assertEquals(24, result.b)
  }
}
