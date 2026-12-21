package com.aagstudios.symposium.ui.theme

import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

@Immutable
data class SymposiumColors(
    val background: Color,
    val surface: Color,
    val surfaceRaised: Color,
    val glassTint: Color,
    val glassHighlight: Color,
    val border: Color,
    val borderStrong: Color,
    val text: Color,
    val mutedText: Color,
    val accent: Color,
    val accentSoft: Color,
    val accentTrack: Color,
    val shadow: Color,
    val entityObservation: Color,
    val entitySelfObservation: Color,
    val entityConnection: Color,
    val entitySelfString: Color,
    val error: Color,
    val errorText: Color,
)

fun ThemePreset.toColors(): SymposiumColors {
    fun c(value: String): Color = Color(Oklch.toArgb(value))
    return SymposiumColors(
        background = c(tokens.background),
        surface = c(tokens.surface),
        surfaceRaised = c(tokens.surfaceRaised),
        glassTint = c(tokens.glassTint),
        glassHighlight = c(tokens.glassHighlight),
        border = c(tokens.border),
        borderStrong = c(tokens.borderStrong),
        text = c(tokens.text),
        mutedText = c(tokens.mutedText),
        accent = c(tokens.accent),
        accentSoft = c(tokens.accentSoft),
        accentTrack = c(tokens.accentTrack),
        shadow = c(tokens.shadow),
        entityObservation = c(tokens.entityObservation),
        entitySelfObservation = c(tokens.entitySelfObservation),
        entityConnection = c(tokens.entityConnection),
        entitySelfString = c(tokens.entitySelfString),
        error = if (isDark) Color(0xFFE06A6A) else Color(0xFFB3261E),
        errorText = if (isDark) Color(0xFFF0A0A0) else Color(0xFFB3261E),
    )
}

val LocalSymposiumColors = staticCompositionLocalOf {
    ThemePresets.byId(ThemePresets.DEFAULT_THEME).toColors()
}

val LocalThemeIsDark = staticCompositionLocalOf { true }

object SymposiumTheme {
    val colors: SymposiumColors
        @Composable get() = LocalSymposiumColors.current

    val isDark: Boolean
        @Composable get() = LocalThemeIsDark.current
}

/** Type scale copied from the website: sans headings and body, mono labels. */
object Type {
    private val family = FontFamily.SansSerif
    private val monoFamily = FontFamily.Monospace

    val display = TextStyle(
        fontFamily = family,
        fontWeight = FontWeight.SemiBold,
        fontSize = 34.sp,
        lineHeight = 40.sp,
        letterSpacing = (-0.6).sp,
    )
    val title = TextStyle(
        fontFamily = family,
        fontWeight = FontWeight.SemiBold,
        fontSize = 20.sp,
        lineHeight = 26.sp,
        letterSpacing = (-0.2).sp,
    )
    val section = TextStyle(
        fontFamily = family,
        fontWeight = FontWeight.Medium,
        fontSize = 16.sp,
        lineHeight = 22.sp,
        letterSpacing = (-0.1).sp,
    )
    val body = TextStyle(
        fontFamily = family,
        fontWeight = FontWeight.Normal,
        fontSize = 14.sp,
        lineHeight = 22.sp,
    )
    val bodyStrong = TextStyle(
        fontFamily = family,
        fontWeight = FontWeight.Medium,
        fontSize = 14.sp,
        lineHeight = 22.sp,
    )
    val button = TextStyle(
        fontFamily = family,
        fontWeight = FontWeight.Medium,
        fontSize = 14.sp,
        lineHeight = 18.sp,
    )
    val small = TextStyle(
        fontFamily = family,
        fontWeight = FontWeight.Normal,
        fontSize = 12.sp,
        lineHeight = 18.sp,
    )
    val label = TextStyle(
        fontFamily = monoFamily,
        fontWeight = FontWeight.Medium,
        fontSize = 10.sp,
        lineHeight = 14.sp,
        letterSpacing = 1.8.sp,
    )
    val mono = TextStyle(
        fontFamily = monoFamily,
        fontWeight = FontWeight.Normal,
        fontSize = 12.sp,
        lineHeight = 18.sp,
    )
}

@Composable
fun SymposiumThemeHost(preset: ThemePreset, content: @Composable () -> Unit) {
    CompositionLocalProvider(
        LocalSymposiumColors provides preset.toColors(),
        LocalThemeIsDark provides preset.isDark,
        content = content,
    )
}

fun entityColorFor(colors: SymposiumColors, type: String): Color = when (type) {
    "self_observation" -> colors.entitySelfObservation
    "connection" -> colors.entityConnection
    "self_string" -> colors.entitySelfString
    else -> colors.entityObservation
}
