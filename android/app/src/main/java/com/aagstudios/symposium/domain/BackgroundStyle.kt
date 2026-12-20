package com.aagstudios.symposium.domain

import kotlin.math.PI
import kotlin.math.ceil
import kotlin.math.cos
import kotlin.math.floor
import kotlin.math.sin
import kotlin.math.sqrt

/** The three website backgrounds. Phones and tablets use a lighter mix. */
enum class BackgroundPattern(val id: String, val label: String) {
    GRID("grid", "Grid"),
    DOTS("dots", "Dotted"),
    STRINGS("strings", "Strings"),
}

/**
 * Background pattern data and the shared drawing math from the website.
 * Kept free of Android classes so it can be unit tested on the JVM.
 */
object BackgroundStyles {
    const val STORAGE_KEY = "symposium:pattern:v1"
    const val DEFAULT_ID = "grid"

    val all: List<BackgroundPattern> = BackgroundPattern.entries

    fun parse(value: String?): BackgroundPattern? = all.firstOrNull { it.id == value }

    fun byId(value: String?): BackgroundPattern = parse(value) ?: BackgroundPattern.GRID

    // ----- Grid lens -----

    const val GRID_LENS_RADIUS = 150f
    const val GRID_LENS_STRENGTH = 0.85f

    data class Bend(val dx: Float, val dy: Float)

    /** Smooth pull toward the pointer, zero at the pointer and at the radius edge. */
    fun gridBend(
        x: Float,
        y: Float,
        cursorX: Float,
        cursorY: Float,
        radius: Float = GRID_LENS_RADIUS,
        strength: Float = GRID_LENS_STRENGTH,
    ): Bend {
        val ox = cursorX - x
        val oy = cursorY - y
        val distSq = ox * ox + oy * oy
        val radiusSq = radius * radius
        if (distSq >= radiusSq || distSq == 0f) return Bend(0f, 0f)
        val falloffSq = 1f - distSq / radiusSq
        val falloff = falloffSq * falloffSq
        return Bend(ox * strength * falloff, oy * strength * falloff)
    }

    // ----- Floating strings -----

    const val STRING_RADIUS = 170f
    const val MAX_STRING_THREADS = 44
    const val FLOAT_DOT_SPACING = 84f

    data class FloatDot(
        val baseX: Float,
        val baseY: Float,
        val phase: Float,
        val speed: Float,
        val amp: Float,
        val size: Float,
    )

    data class Point(val x: Float, val y: Float)

    data class StringThread(
        val index: Int,
        val x: Float,
        val y: Float,
        val falloff: Float,
    )

    fun floatDotPosition(dot: FloatDot, t: Float): Point {
        val p = dot.phase
        val s = dot.speed
        val x = dot.baseX + sin(t * s + p) * dot.amp + sin(t * s * 0.61f + p * 2.3f) * dot.amp * 0.32f
        val y = dot.baseY + cos(t * s * 0.87f + p * 1.3f) * dot.amp + sin(t * s * 0.43f + p * 0.7f) * dot.amp * 0.3f
        return Point(x, y)
    }

    fun stringFalloff(dist: Float, radius: Float = STRING_RADIUS): Float {
        if (!(radius > 0f) || dist >= radius) return 0f
        if (dist <= 0f) return 1f
        val t = 1f - dist / radius
        return t * t * (3f - 2f * t)
    }

    fun selectStringThreads(
        points: List<Point>,
        cursorX: Float,
        cursorY: Float,
        radius: Float = STRING_RADIUS,
        maxCount: Int = MAX_STRING_THREADS,
    ): List<StringThread> {
        if (maxCount <= 0 || !(radius > 0f)) return emptyList()
        val rSq = radius * radius
        val found = ArrayList<StringThread>()
        for (i in points.indices) {
            val point = points[i]
            val dx = cursorX - point.x
            val dy = cursorY - point.y
            val dSq = dx * dx + dy * dy
            if (dSq >= rSq) continue
            val falloff = stringFalloff(sqrt(dSq), radius)
            if (falloff <= 0f) continue
            found.add(StringThread(i, point.x, point.y, falloff))
        }
        if (found.size > maxCount) {
            found.sortByDescending { it.falloff }
            while (found.size > maxCount) found.removeAt(found.size - 1)
        }
        return found
    }

    fun buildFloatDots(
        width: Float,
        height: Float,
        spacing: Float = FLOAT_DOT_SPACING,
    ): List<FloatDot> {
        if (width <= 0f || height <= 0f || spacing <= 0f) return emptyList()
        // Guard the count on very large desktop windows.
        val cols = ceil((width + spacing) / spacing).toInt() + 1
        val rows = ceil((height + spacing) / spacing).toInt() + 1
        if (cols <= 0 || rows <= 0 || cols * rows > 6000) return emptyList()
        val dots = ArrayList<FloatDot>(cols * rows)
        for (row in 0 until rows) {
            for (col in 0 until cols) {
                val seed = row * 997 + col * 131
                fun rand(n: Int): Float {
                    val value = sin(seed * 12.9898f + n * 78.233f) * 43758.5453f
                    return value - floor(value)
                }
                dots.add(
                    FloatDot(
                        baseX = col * spacing - spacing * 0.5f + (rand(1) - 0.5f) * spacing * 0.34f,
                        baseY = row * spacing - spacing * 0.5f + (rand(2) - 0.5f) * spacing * 0.34f,
                        phase = rand(5) * (2 * PI).toFloat(),
                        speed = 0.16f + rand(6) * 0.16f,
                        amp = 8f + rand(7) * 8f,
                        size = 1.2f + rand(8) * 0.9f,
                    ),
                )
            }
        }
        return dots
    }
}
