package com.aagstudios.symposium.ui.theme

import kotlin.math.cos
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.roundToInt
import kotlin.math.sin

/**
 * Pure OKLCH to sRGB conversion. Returns an ARGB int so the math can be
 * unit tested on the JVM without Android graphics classes.
 */
object Oklch {
    data class Parsed(val l: Double, val c: Double, val h: Double, val alpha: Double)

    private val regex = Regex(
        "^oklch\\(\\s*([0-9]*\\.?[0-9]+)(%?)\\s+([0-9]*\\.?[0-9]+)\\s+([0-9]*\\.?[0-9]+)(?:\\s*/\\s*([0-9]*\\.?[0-9]+)(%?))?\\s*\\)$",
    )

    fun parse(value: String): Parsed? {
        val match = regex.matchEntire(value.trim()) ?: return null
        val lRaw = match.groupValues[1].toDoubleOrNull() ?: return null
        val lPercent = match.groupValues[2] == "%"
        val l = if (lPercent) lRaw / 100.0 else lRaw
        val c = match.groupValues[3].toDoubleOrNull() ?: return null
        val h = match.groupValues[4].toDoubleOrNull() ?: return null
        var alpha = 1.0
        val aRaw = match.groupValues[5]
        if (aRaw.isNotEmpty()) {
            val a = aRaw.toDoubleOrNull() ?: return null
            alpha = if (match.groupValues[6] == "%") a / 100.0 else a
        }
        return Parsed(l, c, h, alpha.coerceIn(0.0, 1.0))
    }

    private fun gamma(linear: Double): Double {
        val v = linear.coerceIn(0.0, 1.0)
        return if (v <= 0.0031308) 12.92 * v else 1.055 * v.pow(1.0 / 2.4) - 0.055
    }

    fun toArgb(parsed: Parsed): Int {
        val hRad = Math.toRadians(parsed.h)
        val a = parsed.c * cos(hRad)
        val b = parsed.c * sin(hRad)
        val l_ = parsed.l + 0.3963377774 * a + 0.2158037573 * b
        val m_ = parsed.l - 0.1055613458 * a - 0.0638541728 * b
        val s_ = parsed.l - 0.0894841775 * a - 1.2914855480 * b
        val l = l_ * l_ * l_
        val m = m_ * m_ * m_
        val s = s_ * s_ * s_
        val r = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s
        val g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s
        val bl = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
        val ri = (gamma(r) * 255.0).roundToInt().coerceIn(0, 255)
        val gi = (gamma(g) * 255.0).roundToInt().coerceIn(0, 255)
        val bi = (gamma(bl) * 255.0).roundToInt().coerceIn(0, 255)
        val ai = (parsed.alpha * 255.0).roundToInt().coerceIn(0, 255)
        return (ai shl 24) or (ri shl 16) or (gi shl 8) or bi
    }

    fun toArgb(value: String, fallback: Int = 0xFF808080.toInt()): Int {
        val parsed = parse(value) ?: return fallback
        return toArgb(parsed)
    }

    fun alphaOf(argb: Int): Double = ((argb ushr 24) and 0xFF) / 255.0

    @Suppress("unused")
    fun clamp01(v: Double): Double = min(1.0, v.coerceAtLeast(0.0))
}
