package com.aagstudios.symposium.ui.theme

import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.unit.dp

/**
 * Shared layout values, copied from the website token set.
 *
 * The website uses a 10px base radius, 24px glass cards, 16px quiet panels
 * and pill-shaped chips and tabs. Keeping these in one place stops screens
 * from drifting into one-off shapes and spacing.
 */
object GlassRadii {
    val card = RoundedCornerShape(24.dp)
    val smallCard = RoundedCornerShape(16.dp)
    val micro = RoundedCornerShape(10.dp)
    val control = RoundedCornerShape(12.dp)
    val field = RoundedCornerShape(12.dp)
    val pill = RoundedCornerShape(50)
}

object GlassSpacing {
    val xs = 4.dp
    val sm = 8.dp
    val md = 12.dp
    val lg = 16.dp
    val xl = 20.dp
    val xxl = 24.dp
    val gap = 14.dp
}

object GlassSizes {
    val touch = 48.dp
    val button = 52.dp
    val buttonCompact = 44.dp
    val iconButton = 44.dp
    val topBarButton = 40.dp
}

object GlassElevation {
    val card = 10.dp
    val raised = 18.dp
    val dialog = 20.dp
}

object GlassMotion {
    // One shared physical curve for presses, transitions and reveals.
    const val pressMillis = 110
    const val fastMillis = 180
    const val mediumMillis = 280
    const val slowMillis = 420
    const val entranceMillis = 360
    val EaseOut = CubicBezierEasing(0.22f, 1f, 0.36f, 1f)
}
