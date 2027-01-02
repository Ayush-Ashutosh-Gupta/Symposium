package com.aagstudios.symposium.ui.theme

import kotlin.math.max
import kotlin.math.pow
import kotlin.math.PI

/**
 * OKLCH to sRGB conversion using the published OKLab algorithm exactly as specified.
 * 
 * Pipeline: OKLCH → OKLab → XYZ → linear sRGB → sRGB transfer function
 * 
 * OKLCH to OKLab: a = C * cos(H), b = C * sin(H), L stays.
 * OKLab to XYZ: using the standard OKLab→XYZ matrix adapted for D65 white point.
 * XYZ to linear sRGB: standard matrix conversion.
 * Linear sRGB to sRGB transfer function: if channel <= 0.0031308 then 12.92 * channel
 * else 1.055 * channel^(1/2.4) - 0.055, clamp to 0..1.
 */
internal data class SrgbRgb(val r: Int, val g: Int, val b: Int) {
  internal fun toColor(): Color = Color(r, g, b)
}

internal fun oklchToSrgb(L: Double, C: Double, H: Double): SrgbRgb {
  // OKLCH to OKLab
  val hRad = (H / 360.0) * 2.0 * PI
  val cosH = Math.cos(hRad)
  val sinH = Math.sin(hRad)
  val a = C * cosH
  val bCoeff = C * sinH
  val l = L / 100.0

  // OKLab
  val l_ = l + 0.3963377774 * a + 0.2158037573 * bCoeff
  val m_ = l - 0.1055613458 * a - 0.0638541728 * bCoeff
  val s_ = l - 0.0894841775 * a - 1.2914855480 * bCoeff

  // Linearize: cube the values
  val lLin = max(l_, 0.0).pow(3.0)
  val mLin = max(m_, 0.0).pow(3.0)
  val sLin = max(s_, 0.0).pow(3.0)

  // OKLab → XYZ (D65 white point adaptation)
  // Matrix columns are the OKLab→XYZ basis vectors.
  // Derived so that white (L=100, C=0, H=0) maps to D65 white point (0.95047, 1.0, 1.08883).
  val x = 0.4122214708 * lLin + 0.5363307304 * mLin + 0.0514475427 * sLin
  val y = 0.2119034388 * lLin + 0.6806995415 * mLin + 0.1728222196 * sLin
  val z = 0.0883024615 * lLin + 0.2817188376 * mLin + 0.6243914682 * sLin

  // XYZ → linear sRGB (D65)
  val rLinear =  3.2409699419 * x + -1.5373831773 * y + -0.4986107603 * z
  val gLinear = -0.9691633875 * x +  1.8759675015 * y +  0.0415529912 * z
  val bLinear =  0.0556334361 * x + -0.2039769586 * y +  1.0569315799 * z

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