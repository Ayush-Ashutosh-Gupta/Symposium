package com.aagstudios.symposium.ui.theme

import android.graphics.Color
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.pow
import kotlin.math.sin

/**
 * OKLCH to sRGB conversion, using the published OKLab reference algorithm.
 *
 * Input convention: L is 0 to 100, C is OKLab chroma (0 to about 0.37 for sRGB gamut), H is hue in degrees.
 * Pipeline: OKLCH -> OKLab -> linear sRGB -> sRGB transfer function -> 8 bit channels.
 *
 * OKLCH to OKLab: a = C * cos(H), b = C * sin(H), L stays (normalized to 0..1).
 * OKLab to linear sRGB: cube the signed l_, m_, s_ values, then apply the sRGB matrix.
 * Important: the cube keeps the sign. Do NOT clamp l_, m_, s_ before cubing, and do not clamp
 * the linear channels before the transfer function, only the final 0..1 result.
 */
internal data class SrgbRgb(val r: Int, val g: Int, val b: Int) {
  internal fun toColor(): Int = Color.rgb(r, g, b)
}

private fun cbrt(x: Double): Double = if (x < 0.0) -((-x).pow(1.0 / 3.0)) else x.pow(1.0 / 3.0)

private fun srgbToLinear(v: Double): Double =
  if (v <= 0.04045) v / 12.92 else ((v + 0.055) / 1.055).pow(2.4)

private fun linearToSrgb(v: Double): Double =
  if (v <= 0.0031308) 12.92 * v else 1.055 * v.pow(1.0 / 2.4) - 0.055

private fun channel(linear: Double): Int =
  Math.round(linearToSrgb(linear.coerceIn(0.0, 1.0)) * 255.0).toInt().coerceIn(0, 255)

internal fun oklchToSrgb(L: Double, C: Double, H: Double): SrgbRgb {
  val hRad = Math.toRadians(H)
  val a = C * cos(hRad)
  val b = C * sin(hRad)
  val l = L / 100.0

  val l_ = l + 0.3963377774 * a + 0.2158037573 * b
  val m_ = l - 0.1055613458 * a - 0.0638541728 * b
  val s_ = l - 0.0894841775 * a - 1.2914855480 * b

  val lLin = l_ * l_ * l_
  val mLin = m_ * m_ * m_
  val sLin = s_ * s_ * s_

  val rLinear = 4.0767416621 * lLin - 3.3077115913 * mLin + 0.2309699292 * sLin
  val gLinear = -1.2684380046 * lLin + 2.6097574011 * mLin - 0.3413193965 * sLin
  val bLinear = -0.0041960863 * lLin - 0.7034186147 * mLin + 1.7076147010 * sLin

  return SrgbRgb(channel(rLinear), channel(gLinear), channel(bLinear))
}

internal fun hexToSrgb(hex: String): SrgbRgb {
  val clean = hex.removePrefix("#")
  require(clean.length == 6) { "Expected #RRGGBB, got $hex" }
  val value = clean.toInt(16)
  return SrgbRgb((value shr 16) and 0xFF, (value shr 8) and 0xFF, value and 0xFF)
}

/** sRGB hex to OKLCH, the inverse of [oklchToSrgb]. */
internal fun hexToOklch(hex: String): Triple<Double, Double, Double> {
  val srgb = hexToSrgb(hex)
  val r = srgbToLinear(srgb.r / 255.0)
  val g = srgbToLinear(srgb.g / 255.0)
  val b = srgbToLinear(srgb.b / 255.0)

  val l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b
  val m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b
  val s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b

  val l_ = cbrt(l)
  val m_ = cbrt(m)
  val s_ = cbrt(s)

  val okL = 0.2104542553 * l_ + 0.7936177850 * m_ - 0.0040720468 * s_
  val okA = 1.9779984951 * l_ - 2.4285922050 * m_ + 0.4505937099 * s_
  val okB = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.8086757660 * s_

  val chroma = hypot(okA, okB)
  var hue = Math.toDegrees(kotlin.math.atan2(okB, okA))
  if (hue < 0.0) hue += 360.0
  return Triple(okL * 100.0, chroma, hue)
}

/** Converts a hex colour to OKLCH and back. Must return the same colour within 1/255 per channel. */
internal fun hexRoundTrip(hex: String): SrgbRgb {
  val (L, C, H) = hexToOklch(hex)
  return oklchToSrgb(L, C, H)
}
