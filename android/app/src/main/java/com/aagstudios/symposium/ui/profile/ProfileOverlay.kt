package com.aagstudios.symposium.ui.profile

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.aagstudios.symposium.domain.BackgroundStyles
import com.aagstudios.symposium.domain.GuestMode
import com.aagstudios.symposium.ui.SymposiumRootViewModel
import com.aagstudios.symposium.ui.collectAsStateSafe
import com.aagstudios.symposium.ui.components.CrystalTitleCard
import com.aagstudios.symposium.ui.components.GlassCard
import com.aagstudios.symposium.ui.components.GlassTile
import com.aagstudios.symposium.ui.components.GlassChip
import com.aagstudios.symposium.ui.components.GlassDialog
import com.aagstudios.symposium.ui.components.GlassSectionHeader
import com.aagstudios.symposium.ui.components.LabelValue
import com.aagstudios.symposium.ui.components.PrimaryButton
import com.aagstudios.symposium.ui.components.RoundIconButton
import com.aagstudios.symposium.ui.components.SecondaryButton
import com.aagstudios.symposium.ui.theme.GlassRadii
import com.aagstudios.symposium.ui.theme.Oklch
import com.aagstudios.symposium.ui.theme.SymposiumTheme
import com.aagstudios.symposium.ui.theme.ThemePresets
import com.aagstudios.symposium.ui.theme.Type

const val CREDIT_LINE = "AAG Studios - AAG AI Maniac Builder"

@Composable
fun ProfileOverlay(
    vm: SymposiumRootViewModel,
    onClose: () -> Unit,
    onOpenSetup: () -> Unit,
    onOpenAuth: () -> Unit = {},
    onOpenSettings: () -> Unit = {},
    displayName: String = "",
) {
    val state by vm.state.collectAsStateSafe()
    val c = SymposiumTheme.colors
    val session = state.session
    val guest = state.guest
    val preset = ThemePresets.byId(state.themeId)
    val name = displayName.trim().ifEmpty {
        session?.user?.displayName?.trim().orEmpty()
    }.ifEmpty { if (guest) GuestMode.DISPLAY_NAME else "" }
    val email = if (guest) GuestMode.EMAIL_LABEL else session?.user?.email.orEmpty()
    val initials = remember(name, email) {
        val source = if (name.isNotEmpty()) name else email
        source.split(" ", "@", ".", "_", "-")
            .filter { it.isNotBlank() }
            .take(2)
            .map { it.first().uppercaseChar() }
            .joinToString("")
            .ifEmpty { "S" }
    }

    GlassDialog(onDismissRequest = onClose) {
        CrystalTitleCard(
            eyebrow = if (guest) "PROFILE · GUEST" else "PROFILE · ACCOUNT",
            title = if (name.isNotEmpty()) name else "Your profile",
            subtitle = if (email.isNotEmpty()) email else null,
            modifier = Modifier.fillMaxWidth(),
            contentPadding = PaddingValues(20.dp),
        )
        Spacer(Modifier.height(12.dp))
        Row(verticalAlignment = Alignment.CenterVertically) {
            Box(
                modifier = Modifier
                    .size(56.dp)
                    .clip(CircleShape)
                    .background(
                        Brush.linearGradient(
                            listOf(c.accent.copy(alpha = 0.85f), c.accentSoft.copy(alpha = 0.75f)),
                        ),
                    )
                    .border(1.dp, c.borderStrong, CircleShape),
                contentAlignment = Alignment.Center,
            ) {
                Text(initials, style = Type.title, color = c.background)
            }
            Spacer(Modifier.width(14.dp))
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    if (guest) "PROFILE · GUEST" else "PROFILE · ACCOUNT",
                    style = Type.label,
                    color = c.accent,
                )
                Spacer(Modifier.height(4.dp))
                Text(
                    if (name.isNotEmpty()) name else "Your profile",
                    style = Type.title,
                    color = c.text,
                )
                if (email.isNotEmpty()) {
                    Spacer(Modifier.height(2.dp))
                    Text(email, style = Type.small, color = c.mutedText)
                }
            }
            Spacer(Modifier.width(8.dp))
            RoundIconButton(
                icon = Icons.Rounded.Close,
                contentDescription = "Close profile",
                onClick = onClose,
                size = 38.dp,
            )
        }
        Spacer(Modifier.height(18.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            LabelValue("THEME", preset.name, modifier = Modifier.weight(1f))
            LabelValue("GENERATION", "Symposium-AI", modifier = Modifier.weight(1f))
        }
        Spacer(Modifier.height(12.dp))
        LabelValue("BACKGROUND", BackgroundStyles.byId(state.patternId).label)
        Spacer(Modifier.height(18.dp))
        if (guest) {
            Text(GuestMode.WORKSPACE_NOTE, style = Type.small, color = c.mutedText)
            Spacer(Modifier.height(12.dp))
            PrimaryButton(
                text = "Sign in or create account",
                onClick = onOpenAuth,
                modifier = Modifier.fillMaxWidth(),
            )
            Spacer(Modifier.height(10.dp))
            SecondaryButton(
                text = "Setup keys",
                onClick = onOpenSetup,
                modifier = Modifier.fillMaxWidth(),
            )
            Spacer(Modifier.height(10.dp))
            SecondaryButton(
                text = "Settings",
                onClick = {
                    onClose()
                    onOpenSettings()
                },
                modifier = Modifier.fillMaxWidth(),
            )
        } else {
            SecondaryButton(
                text = "Setup keys",
                onClick = onOpenSetup,
                modifier = Modifier.fillMaxWidth(),
            )
            Spacer(Modifier.height(10.dp))
            SecondaryButton(
                text = "Settings",
                onClick = {
                    onClose()
                    onOpenSettings()
                },
                modifier = Modifier.fillMaxWidth(),
            )
            Spacer(Modifier.height(10.dp))
            PrimaryButton(
                text = "Sign out",
                onClick = {
                    onClose()
                    vm.signOut()
                },
                modifier = Modifier.fillMaxWidth(),
            )
        }
        Spacer(Modifier.height(16.dp))
        Text(
            CREDIT_LINE,
            style = Type.small,
            color = c.mutedText,
            textAlign = TextAlign.Center,
            modifier = Modifier.fillMaxWidth(),
        )
    }
}

@Composable
fun ThemePickerOverlay(
    currentId: String,
    currentPattern: String,
    onPick: (String) -> Unit,
    onPickPattern: (String) -> Unit,
    onClose: () -> Unit,
) {
    val c = SymposiumTheme.colors
    val presets = ThemePresets.all

    GlassDialog(onDismissRequest = onClose, maxWidth = 480.dp) {
        CrystalTitleCard(
            eyebrow = "APPEARANCE",
            title = "Theme",
            subtitle = "Same 12 themes as the website",
            modifier = Modifier.fillMaxWidth(),
            contentPadding = PaddingValues(20.dp),
        )
        Spacer(Modifier.height(8.dp))
        Row(verticalAlignment = Alignment.Top) {
            Spacer(Modifier.weight(1f))
            Spacer(Modifier.width(8.dp))
            RoundIconButton(
                icon = Icons.Rounded.Close,
                contentDescription = "Close themes",
                onClick = onClose,
                size = 38.dp,
            )
        }
        Spacer(Modifier.height(14.dp))
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(max = 260.dp)
                .verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            for (preset in presets) {
                val selected = preset.id == currentId
                val bg = Color(Oklch.toArgb(preset.tokens.background))
                val accent = Color(Oklch.toArgb(preset.tokens.accent))
                val text = Color(Oklch.toArgb(preset.tokens.text))
                val surface = Color(Oklch.toArgb(preset.tokens.surfaceRaised))
                GlassTile(
                    modifier = Modifier.fillMaxWidth(),
                    shape = GlassRadii.smallCard,
                    strong = selected,
                    quiet = !selected,
                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 10.dp),
                    elevated = false,
                    edgeLine = false,
                    highlighted = selected,
                    onClick = { onPick(preset.id) },
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        // Mini preview of the theme: background, raised surface and accent.
                        Box(
                            modifier = Modifier
                                .size(42.dp)
                                .clip(RoundedCornerShape(12.dp))
                                .background(bg)
                                .border(1.dp, text.copy(alpha = 0.18f), RoundedCornerShape(12.dp)),
                            contentAlignment = Alignment.Center,
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(20.dp)
                                    .clip(CircleShape)
                                    .background(accent),
                            )
                            Box(
                                modifier = Modifier
                                    .align(Alignment.BottomCenter)
                                    .padding(bottom = 5.dp)
                                    .size(width = 22.dp, height = 4.dp)
                                    .clip(RoundedCornerShape(100.dp))
                                    .background(surface),
                            )
                        }
                        Spacer(Modifier.width(12.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(preset.name, style = Type.bodyStrong, color = c.text)
                            Text(
                                preset.description,
                                style = Type.small,
                                color = c.mutedText,
                                maxLines = 2,
                            )
                        }
                        if (selected) {
                            Spacer(Modifier.width(8.dp))
                            Icon(
                                Icons.Rounded.Check,
                                contentDescription = "Selected",
                                tint = c.accent,
                                modifier = Modifier.size(20.dp),
                            )
                        }
                    }
                }
            }
        }
        Spacer(Modifier.height(14.dp))
        GlassSectionHeader(
            eyebrow = "BACKGROUND",
            subtitle = "Grid, dotted and strings draw the website look on laptop and PC. Phones and tablets use a lighter background.",
        )
        Spacer(Modifier.height(10.dp))
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            for (pattern in BackgroundStyles.all) {
                GlassChip(
                    text = pattern.label,
                    selected = pattern.id == currentPattern,
                    onClick = { onPickPattern(pattern.id) },
                )
            }
        }
    }
}
