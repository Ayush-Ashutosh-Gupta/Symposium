package com.aagstudios.symposium.ui.theme

import androidx.compose.ui.graphics.Color
import kotlin.math.*;

/** Result of an OKLCH -> sRGB conversion, holds 0-255 channels. */
internal data class Srgb(val r: Int, val g: Int, val b: Int) {

    /** Convert this Srgb to a Compose Color (ARGB 8888, alpha=255). */
    internal fun toColor(): Color = Color(r, g, b);
}

/** Convert OKLCH (L, C, H) to sRGB, clamped, with the standard matrices.
 *  L: 0–100, C: 0+, H: 0–360 */
internal fun oklchToSrgb(L: Double, C: Double, H: Double): Srgb {
    // Clamp input ranges
    val l = if (L < 0.0) 0.0 else if (L > 100.0) 100.0 else L
    val c = if (C < 0.0) 0.0 else C
    val h = if (H < 0.0) 0.0 else if (H > 360.0) 360.0 else H

    // Convert OKLCH to OKLAB using the standard transformation
    val hRad = (h / 360.0) * 2.0 * Math.PI
    val cosH = Math.cos(hRad)
    val sinH = Math.sin(hRad)
    val l_ = l / 100.0
    val a_ = c * cosH / 100.0
    val b_ = c * sinH / 100.0

    // OKLAB -> XYZ (D65 white point)
    // Linearisation: cube root for >0.008856, else linear segment
    val eps = 0.008856
    val lLin = if (l_ > eps) Math.cbrt(l_) else l_ / 7.787
    val aLin = a_
    val bLin = b_

    // OKLAB -> XYZ forward transformation
    val x = 0.4122214708 * lLin + 0.5363307304 * aLin + 0.0514475427 * bLin
    val y = 0.2119034388 * lLin + 0.6806995415 * aLin + 0.1728222196 * bLin
    val z = 0.0883024615 * lLin + 0.2817188376 * aLin + 0.6243914682 * bLin

    // XYZ -> sRGB (D65)
    // Scaling factors for D65 white point normalization
    val xr = 1.0 / 0.95047
    val yr = 1.0 / 1.0
    val zr = 1.0 / 1.08883

    val rLinear = x * xr
    val gLinear = y * yr
    val bLinear = z * zr

    // sRGB OETF (optical-electronic transfer function)
    fun toScrgb(c: Double): Double = if (c > 0.0031308) {
        (1.055 * Math.pow(c, 1.0 / 2.4) - 0.055)
    } else {
        c * 12.92
    }

    val rRaw = toScrgb(rLinear)
    val gRaw = toScrgb(gLinear)
    val bRaw = toScrgb(bLinear)

    // Scale to 0-255 and convert to Int, then coerceIn with explicit Int type
    val r = (rRaw * 255.0).toInt().coerceIn(0, 255)
    val g = (gRaw * 255.0).toInt().coerceIn(0, 255)
    val b = (bRaw * 255.0).toInt().coerceIn(0, 255)

    return Srgb(r, g, b)
}

/** Parse an oklch(...) CSS-like token into (L, C, H) triple. */
internal fun parseOklchToken(token: String): Triple<Double, Double, Double> {
    val cleaned = token.replace("oklch(", "").replace(")", "").trim()
    val parts = cleaned.split(" ").map { it.trim() }
    require(parts.size == 3) { "Invalid oklch token: $token, expected 3 parts" }
    val Lstr = parts[0]
    val Cstr = parts[1]
    val Hstr = parts[2]
    val Lnum = if (Lstr.endsWith("%")) Lstr.dropLast(1).toDouble() / 100.0 else Lstr.toDouble()
    val Cnum = if (Cstr.endsWith("%")) Cstr.dropLast(1).toDouble() / 100.0 else Cstr.toDouble()
    val Hnum = Hstr.toDouble()
    return Triple(Lnum, Cnum, Hnum)
}