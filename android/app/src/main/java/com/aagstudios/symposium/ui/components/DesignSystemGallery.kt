package com.aagstudios.symposium.ui.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.aagstudios.symposium.ui.theme.GlassSpacing
import com.aagstudios.symposium.ui.theme.SymposiumTheme
import com.aagstudios.symposium.ui.theme.Type

@Composable
fun DesignSystemGallery(modifier: Modifier = Modifier) {
    val c = SymposiumTheme.colors
    Column(
        modifier = modifier
            .fillMaxWidth()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(GlassSpacing.md),
    ) {
        Text("Design system", style = Type.title, color = c.text)
        GlassCard {
            Text("Card", style = Type.section, color = c.text)
            Text("Quiet card body text.", style = Type.body, color = c.mutedText)
        }
        Row(horizontalArrangement = Arrangement.spacedBy(GlassSpacing.sm)) {
            GlassButton(text = "Primary", onClick = {})
            GlassButton(text = "Secondary", variant = GlassButtonVariant.SECONDARY, onClick = {})
            GlassButton(text = "Ghost", variant = GlassButtonVariant.GHOST, onClick = {})
        }
        GlassTextField(label = "Field", value = "", onValueChange = {}, placeholder = "Text field")
        Row(horizontalArrangement = Arrangement.spacedBy(GlassSpacing.sm)) {
            GlassChip(text = "Chip", onClick = {})
            GlassPill(text = "Pill")
        }
        GlassSectionHeader(title = "Section", subtitle = "Subtitle")
        GlassTabBar(items = listOf("One", "Two", "Three"), selectedIndex = 0, onSelect = {})
        GlassTopBar(title = "Top bar", onBack = {})
        GlassDialog(onDismissRequest = {}) {
            Text("Dialog body", style = Type.body, color = c.text)
        }
        GlassSnackbar(message = "Saved")
        GlassEmptyState(title = "Empty", body = "Nothing here yet.")
        GlassProgressBar(percent = 60)
        GlassDivider()
        GlassSkeletonCard()
    }
}
