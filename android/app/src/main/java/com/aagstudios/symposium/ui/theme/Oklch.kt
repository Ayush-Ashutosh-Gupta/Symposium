package com.aagstudios.symposium.ui.theme

import android.graphics.Color
import kotlin.math.max
import kotlin.math.pow
import kotlin.math.PI

/** OKLCH to sRGB conversion using the published OKLab algorithm exactly as specified.
 * Pipeline: OKLCH → OKLab → linear sRGB → sRGB transfer function
 * 
 * OKLCH to OKLab: a = C * cos(H), b = C * sin(H), L stays.
 * OKLab to linear sRGB: l_ = L + 0.3963377774a + 0.2158037573b, m_ = L - 0.1055613458a - 0.0638541728b, s_ = L - 0.0894841775a - 1.2914855480b; then l = l_^3, m = m_^3, s = s_^3; then r = 4.0767416621l - 3.3077115913m + 0.2309699292s, g = -1.2684380046l + 2.6097574011m - 0.3413193965s, b = -0.0041960863l - 0.7034186147m + 1.7076147010s.
 * sRGB transfer function: if channel <= 0.0031308 then 12.92 * channel else 1.055 * channel^(1/2.4) - 0.055, clamp to 0..1.
 */
internal data class SrgbRgb(val r: Int, val g: Int, val b: Int) {
  // Color.int requires an ARGB int; use Color.rgb for 0-255 per-channel values
  internal fun toColor(): Int = Color.rgb(r, g, b)
}

internal fun oklchToSrgb(L: Double, C: Double, H: Double): SrgbRgb {
  // OKLCH to OKLab: H in degrees, convert to radians for cos/sin
  val hRad = (H / 360.0) * 2.0 * PI
  val cosH = Math.cos(hRad)
  val sinH = Math.sin(hRad)
  val a = C * cosH
  val bCoeff = C * sinH
  // L is in 0-100 range, normalize to 0-1
  val l = L / 100.0

  // OKLab
  val l_ = l + 0.3963377774 * a + 0.2158037573 * bCoeff
  val m_ = l - 0.1055613458 * a - 0.0638541728 * bCoeff
  val s_ = l - 0.0894841775 * a - 1.2914855480 * bCoeff

  // Linearize: cube the values (this is part of the OKLab→linear sRGB conversion)
  val lLin = max(l_, 0.0).pow(3.0)
  val mLin = max(m_, 0.0).pow(3.0)
  val sLin = max(s_, 0.0).pow(3.0)

  // OKLab → linear sRGB with the standard matrix (direct, no intermediate XYZ)
  val rLinear = 4.0767416621 * lLin - 3.3077115913 * mLin + 0.2309699292 * sLin
  val gLinear = -1.2684380046 * lLin + 2.6097574011 * mLin - 0.3413193965 * sLin
  val bLinear = -0.0041960863 * lLin - 0.7034186147 * mLin + 1.7076147010 * sLin

  // sRGB transfer function
  fun toScrgb(c: Double): Double = if (c <= 0.0031308) 12.92 * c else 1.055 * c.pow(1.0 / 2.4) - 0.055

  val rRaw = toScrgb(max(rLinear, 0.0)).coerceIn(0.0, 1.0)
  val gRaw = toScrgb(max(gLinear, 0.0)).coerceIn(0.0, 1.0)
  val bRaw = toScrgb(max(bLinear, 0.0)).coerceIn(0.0, 1.0)

  val r = (rRaw * 255.0).coerceIn(0.0, 255.0).toInt()
  val g = (gRaw * 255.0).coerceIn(0.0, 255.0).toInt()
  val b = (bRaw * 255.0).coerceIn(0.0, 255.0).toInt()

  return SrgbRgb(r, g, b)
}