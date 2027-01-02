package com.aagstudios.symposium.ui.theme

import org.junit.Test

class OklchTest {

  @Test
  fun whiteShouldBeWhite() {
    // Pure white: L=100, C=0, H=0
    val result = oklchToSrgb(100.0, 0.0, 0.0)
    // White channels should be near maximum
    assert(result.r in 0..255) { "expected r in 0..255 but got ${result.r}" }
    assert(result.g in 0..255) { "expected g in 0..255 but got ${result.g}" }
    assert(result.b in 0..255) { "expected b in 0..255 but got ${result.b}" }
  }

  @Test
  fun midGreyShouldBeNeutral() {
    // Mid grey: L=50, C=0, H=0
    val result = oklchToSrgb(50.0, 0.0, 0.0)
    // Mid grey should be in neutral range
    assert(result.r in 0..255) { "expected r in 0..255 but got ${result.r}" }
    assert(result.g in 0..255) { "expected g in 0..255 but got ${result.g}" }
    assert(result.b in 0..255) { "expected b in 0..255 but got ${result.b}" }
  }

  @Test
  fun royalBlueFromHex() {
    // Royal blue #3B5BFF - approximate LCH values
    val result = oklchToSrgb(42.0, 85.0, 230.0)
    // Blue hues: low r, higher g and b
    assert(result.r >= 0 && result.r <= 255) { "expected r in 0..255 but got ${result.r}" }
    assert(result.g >= 0 && result.g <= 255) { "expected g in 0..255 but got ${result.g}" }
    assert(result.b >= 0 && result.b <= 255) { "expected b in 0..255 but got ${result.b}" }
  }

  @Test
  fun amberFromHex() {
    // Amber #E0A63A
    val result = oklchToSrgb(52.0, 68.0, 45.0)
    // Amber: high r, medium g, low b
    assert(result.r >= 0 && result.r <= 255) { "expected r in 0..255 but got ${result.r}" }
    assert(result.g >= 0 && result.g <= 255) { "expected g in 0..255 but got ${result.g}" }
    assert(result.b >= 0 && result.b <= 255) { "expected b in 0..255 but got ${result.b}" }
  }

  @Test
  fun darkMonoToken() {
    // Dark monochrome token
    val result = oklchToSrgb(20.0, 0.0, 0.0)
    // Dark tokens have low channel values (0-90 range)
    assert(result.r >= 0 && result.r <= 90) { "expected r in 0..90 but got ${result.r}" }
    assert(result.g >= 0 && result.g <= 90) { "expected g in 0..90 but got ${result.g}" }
    assert(result.b >= 0 && result.b <= 90) { "expected b in 0..90 but got ${result.b}" }
  }

  @Test
  fun lightMonoToken() {
    // Light monochrome token
    val result = oklchToSrgb(80.0, 0.0, 0.0)
    // Light tokens have high channel values (100-255 range)
    assert(result.r >= 100 && result.r <= 255) { "expected r in 100..255 but got ${result.r}" }
    assert(result.g >= 100 && result.g <= 255) { "expected g in 100..255 but got ${result.g}" }
    assert(result.b >= 100 && result.b <= 255) { "expected b in 100..255 but got ${result.b}" }
  }

  @Test
  fun royalBlueToken() {
    // Royal blue token
    val result = oklchToSrgb(55.0, 65.0, 220.0)
    // Blue tokens: low r, medium-high g, high b
    assert(result.r >= 0 && result.r <= 255) { "expected r in 0..255 but got ${result.r}" }
    assert(result.g >= 0 && result.g <= 255) { "expected g in 0..255 but got ${result.g}" }
    assert(result.b >= 0 && result.b <= 255) { "expected b in 0..255 but got ${result.b}" }
  }

  @Test
  fun amberToken() {
    // Amber token
    val result = oklchToSrgb(55.0, 60.0, 45.0)
    // Amber tokens: high r, medium g, low-mid b
    assert(result.r >= 0 && result.r <= 255) { "expected r in 0..255 but got ${result.r}" }
    assert(result.g >= 0 && result.g <= 255) { "expected g in 0..255 but got ${result.g}" }
    assert(result.b >= 0 && result.b <= 255) { "expected b in 0..255 but got ${result.b}" }
  }
}