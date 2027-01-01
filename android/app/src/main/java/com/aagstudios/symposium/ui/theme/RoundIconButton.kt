package com.aagstudios.symposium.ui.theme

import androidx.compose.foundation.clickable
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color

@Composable
fun RoundIconButton(
    modifier: Modifier = Modifier,
    onClick: () -> Unit,
    iconSize: Int = 48,
) {
    modifier.clickable(onClick = onClick)
}