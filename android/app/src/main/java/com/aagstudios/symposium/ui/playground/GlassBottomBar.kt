package com.aagstudios.symposium.ui.playground

import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.clickable
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.Button
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import com.aagstudios.symposium.ui.theme.*
/** Floating glass bottom bar with workspace, themes, settings and profile. */
@Composable
fun GlassBottomBar(
    selectedNavItem: String,
    onNavItemSelected: (String) -> Unit,
    tokens: Tokens = Tokens(),
) {
    // Fixed themed colors using Color integers
    val bgColor = Color(0xFF1A1A1A)
    val highlightColor = Color(0x26FFFFFF)
    val accentColor = Color(0xFFFFFFFF)
    val mutedColor = Color(0xB2FFFFFF)
    val accentSoftColor = Color(0x26FFFFFF)

    // Glass surface using Surface
    Surface(
        modifier = Modifier.fillMaxWidth(),
        color = bgColor,
    ) {
        Column(
            modifier = Modifier.padding(8.dp),
        ) {
            // Top highlight for glass effect
            Box(
                modifier = Modifier.height(8.dp).background(highlightColor)
            )
            // Hairline border
            Box(
                modifier = Modifier.border(1.dp, Color(0x1AFFFFFF))
            )
        }
    }
    // Navigation items – 48 dp touch targets, positioned below the glass
    Row(
        modifier = Modifier.fillMaxWidth().padding(8.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        NavButton(
            icon = "grid_on",
            label = "Workspace",
            isSelected = selectedNavItem == "workspace",
            onClick = { onNavItemSelected("workspace") },
            tokens = tokens,
        )
        NavButton(
            icon = "palette",
            label = "Themes",
            isSelected = selectedNavItem == "themes",
            onClick = { onNavItemSelected("themes") },
            tokens = tokens,
        )
        NavButton(
            icon = "settings",
            label = "Settings",
            isSelected = selectedNavItem == "settings",
            onClick = { onNavItemSelected("settings") },
            tokens = tokens,
        )
        NavButton(
            icon = "person",
            label = "Profile",
            isSelected = selectedNavItem == "profile",
            onClick = { onNavItemSelected("profile") },
            tokens = tokens,
        )
    }
}

/** Navigation button in the glass bottom bar. */
@Composable
fun NavButton(
    icon: String,
    label: String,
    isSelected: Boolean,
    onClick: () -> Unit,
    tokens: Tokens,
) {
    Box(
        modifier = Modifier.size(48.dp).padding(4.dp).background(
            color = if (isSelected) Color(0xFFFFFFFF) else Color(0xB2FFFFFF)
        ).clickable(onClick = { onClick() }),
    ) {
        Column(
            modifier = Modifier.fillMaxSize(),
            verticalArrangement = Arrangement.Center,
        ) {
            Text(
                text = when (icon) {
                    "grid_on" -> "📐"
                    "palette" -> "🎨"
                    "settings" -> "⚙️"
                    "person" -> "👤"
                    else -> "?"
                },
                color = Color(0xFFFFFFFF),
            )
            Text(
                text = label,
                color = Color(0xFFFFFFFF),
            )
        }
    }
}