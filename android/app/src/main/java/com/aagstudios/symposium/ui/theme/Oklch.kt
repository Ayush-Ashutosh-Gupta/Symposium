package com.aagstudios.symposium.ui.theme

import androidx.compose.ui.graphics.Color

/** Result of an OKLCH -> sRGB conversion, holds 0-255 channels. */
internal data class Srgb(val r: Int, val g: Int, val b: Int) {

  /** Convert this Srgb to a Compose Color (ARGB 8888, alpha=255). */
  internal fun toColor(): Color = Color(r, g, b)
}

/** Convert OKLCH (L: 0-100, C: 0+, H: 0-360) to sRGB, clamped.
 *  Uses the published OKLab color conversion algorithm.
 */
internal fun oklchToSrgb(L: Double, C: Double, H: Double): Srgb {
  // Clamp input ranges
  val l = if (L < 0.0) 0.0 else if (L > 100.0) 100.0 else L
  val c = if (C < 0.0) 0.0 else C
  val h = if (H < 0.0) 0.0 else if (H > 360.0) 360.0 else H

  // Step 1: OKLCH to OKLab
  // a = C * cos(H), b = C * sin(H), L stays (normalized to 0-1)
  val hRad = (h / 360.0) * 2.0 * Math.PI
  val cosH = Math.cos(hRad)
  val sinH = Math.sin(hRad)
  val lNorm = l / 100.0
  val aNorm = c * cosH
  val bNorm = c * sinH

  // Step 2: OKLab to linear sRGB with standard matrix
  // l_ = L + 0.3963377774a + 0.2158037573b
  // m_ = L - 0.1055613458a - 0.0638541728b
  // s_ = L - 0.0894841775a - 1.2914855480b
  // then l = l_^3, m = m_^3, s = s_^3
  val l_ = lNorm + 0.3963377774 * aNorm + 0.2158037573 * bNorm
  val m_ = lNorm - 0.1055613458 * aNorm - 0.0638541728 * bNorm
  val s_ = lNorm - 0.0894841775 * aNorm - 1.2914855480 * bNorm

  val lLin = Math.pow(l_, 3.0)
  val mLin = Math.pow(m_, 3.0)
  val sLin = Math.pow(s_, 3.0)

  // Step 3: XYZ -> sRGB (D65 white point)
  // Using the OKLab -> XYZ matrix coefficients
  val x = 0.4122214708 * lLin + 0.5363307304 * mLin + 0.0514475427 * sLin
  val y = 0.2119034388 * lLin + 0.6806995415 * mLin + 0.1728222196 * sLin
  val z = 0.0883024615 * lLin + 0.2817188376 * mLin + 0.6243914682 * sLin

  // Scale to match D65 white point
  val xr = 1.0 / 0.95047
  val yr = 1.0 / 1.0
  val zr = 1.0 / 1.08883

  val rLinear = x * xr
  val gLinear = y * yr
  val bLinear = z * zr

  // Step 4: sRGB OETF (optical-electronic transfer function)
  fun toScrgb(c: Double): Double = if (c > 0.0031308) {
    1.055 * Math.pow(c, 1.0 / 2.4) - 0.055
  } else {
    c * 12.92
  }

  val rRaw = toScrgb(rLinear)
  val gRaw = toScrgb(gLinear)
  val bRaw = toScrgb(bLinear)

  // Step 5: Scale to 0-255 and convert to Int
  val rRaw2 = rRaw * 255.0
  val gRaw2 = gRaw * 255.0
  val bRaw2 = bRaw * 255.0
  val r = if (rRaw2 < 0.0) 0 else if (rRaw2 > 255.0) 255 else rRaw2.toInt()
  val g = if (gRaw2 < 0.0) 0 else if (gRaw2 > 255.0) 255 else gRaw2.toInt()
  val b = if (bRaw2 < 0.0) 0 else if (bRaw2 > 255.0) 255 else bRaw2.toInt()

  return Srgb(r, g, b)
}
