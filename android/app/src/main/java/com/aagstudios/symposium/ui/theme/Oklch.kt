package com.aagstudios.symposium.ui.theme

import androidx.compose.ui.graphics.Color
import kotlin.math.pow
import kotlin.math.max
import kotlin.math.abs

internal data class SrgbRgb(val r: Int, val g: Int, val b: Int) {
  internal fun toColor(): Color = Color(r, g, b)
}

/**
 * OKLCH to sRGB conversion using the published OKLab algorithm.
 * 
 * OKLCH to OKLab: a = C * cos(H), b = C * sin(H), L stays.
 * OKLab to linear sRGB with the standard matrix:
 *   l_ = L + 0.3963377774a + 0.2158037573b
 *   m_ = L - 0.1055613458a - 0.0638541728b
 *   s_ = L - 0.0894841775a - 1.2914855480b
 *   l = l_^3, m = m_^3, s = s_^3
 *   Then XYZ→sRGB matrix, then sRGB transfer function.
 * 
 * The sRGB transfer function: if channel <= 0.0031308 then 12.92 * channel
 * else 1.055 * channel^(1/2.4) - 0.055, clamp to 0..1.
 */
internal fun oklchToSrgb(L: Double, C: Double, H: Double): SrgbRgb {
  // OKLCH to OKLab
  val hRad = (H / 360.0) * 2.0 * Math.PI
  val cosH = Math.cos(hRad)
  val sinH = Math.sin(hRad)
  val a = C * cosH
  val bCoeff = C * sinH
  val l = L / 100.0

  // OKLab to linear light
  val l_ = l + 0.3963377774 * a + 0.2158037573 * bCoeff
  val m_ = l - 0.1055613458 * a - 0.0638541728 * bCoeff
  val s_ = l - 0.0894841775 * a - 1.2914855480 * bCoeff

  val lLin = Math.pow(max(l_, 0.0), 3.0)
  val mLin = Math.pow(max(m_, 0.0), 3.0)
  val sLin = Math.pow(max(s_, 0.0), 3.0)

  // OKLab → XYZ for D65 white point
  val x = 0.4122214708 * lLin + 0.5363307304 * mLin + 0.0514475427 * sLin
  val y = 0.2119034388 * lLin + 0.6806995415 * mLin + 0.1728222196 * sLin
  val z = 0.0883024615 * lLin + 0.2817188376 * mLin + 0.6243914682 * sLin

  // XYZ to linear sRGB (sRGB D65 primaries matrix)
  val rLinear = 3.2413693707 * x - 1.5374099521 * y - 0.4986166708 * z
  val gLinear = -0.9692436308 * x + 1.8759675017 * y + 0.0415541089 * z
  val bLinear = 0.0556337940 * x - 0.2039769559 * y + 1.0569490630 * z

  // sRGB transfer function
  fun toScrgb(c: Double): Double = if (c <= 0.0031308) 12.92 * c else 1.055 * Math.pow(c, 1.0 / 2.4) - 0.055

  val rRaw = toScrgb(rLinear).coerceIn(0.0, 1.0)
  val gRaw = toScrgb(gLinear).coerceIn(0.0, 1.0)
  val bRaw = toScrgb(bLinear).coerceIn(0.0, 1.0)

  val r = (rRaw * 255.0).coerceIn(0.0, 255.0).toInt()
  val g = (gRaw * 255.0).coerceIn(0.0, 255.0).toInt()
  val b = (bRaw * 255.0).coerceIn(0.0, 255.0).toInt()

  // DEBUG LOG
  if (abs(L - 100.0) < 0.01 && abs(C) < 0.01 && abs(H) < 0.01) {
    println("DEBUG WHITE: L=$L C=$C H=$H -> r=$r g=$g b=$b x=$x y=$y z=$z rRaw=$rRaw gRaw=$gRaw bRaw=$bRaw")
  }
  if (abs(L) < 0.01 && abs(C) < 0.01 && abs(H) < 0.01) {
    println("DEBUG BLACK: L=$L C=$C H=$H -> r=$r g=$g b=$b x=$x y=$y z=$z")
  }
  if (abs(L - 50.0) < 0.01 && abs(C) < 0.01 && abs(H) < 0.01) {
    println("DEBUG GREY: L=$L C=$C H=$H -> r=$r g=$g b=$b x=$x y=$y z=$z rRaw=$rRaw gRaw=$gRaw bRaw=$bRaw")
  }

  return SrgbRgb(r, g, b)
}
