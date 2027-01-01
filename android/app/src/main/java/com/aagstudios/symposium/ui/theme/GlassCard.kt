package com.aagstudios.symposium.ui.theme

import androidx.compose.material3.Surface
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier

@Composable
fun GlassCard(modifier: Modifier = Modifier, content: @Composable (Modifier) -> Unit) {
    Surface(modifier = modifier) { content(modifier) }
}