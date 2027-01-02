package com.aagstudios.symposium.ui.playground

import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import com.aagstudios.symposium.ui.theme.ThemePresets

@Composable
fun ThemePickerScreen(
    onPresetSelected: (String) -> Unit,
    onBackgroundSelected: (String) -> Unit,
    currentPreset: String,
    currentBackground: String,
) {
    // Determine current background mode
    val currentBackgroundMode = if (currentBackground == "dots") "dots" else "grid"

    Column(
        modifier = Modifier.fillMaxSize().padding(16.dp),
        horizontalAlignment = Alignment.Start,
        verticalArrangement = Arrangement.SpaceBetween,
    ) {
        Text(
            text = "Theme & Background",
            style = MaterialTheme.typography.displaySmall,
            color = MaterialTheme.colorScheme.onSurface,
        )
        Spacer(Modifier.height(8.dp))

        // Preset grid: each row shows the name and four real swatches
        Column(
            modifier = Modifier.fillMaxWidth().padding(4.dp),
            horizontalAlignment = Alignment.Start,
            verticalArrangement = Arrangement.SpaceBetween,
        ) {
            for (entry in ThemePresets.all) {
                Card(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(4.dp),
                ) {
                    Column(
                        modifier = Modifier.fillMaxWidth().padding(12.dp),
                        horizontalAlignment = Alignment.Start,
                        verticalArrangement = Arrangement.Top,
                    ) {
                        Text(
                            text = entry.name,
                            style = MaterialTheme.typography.titleMedium,
                            color = MaterialTheme.colorScheme.onSurface,
                            modifier = Modifier.padding(bottom = 4.dp),
                        )
                        // Four swatches as colored boxes in a row
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(4.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                                                    ) {
                            // Swatch 1 - background
                            Box(
                                modifier = Modifier.size(48.dp).background(
                                    color = Color(
                                        entry.tokens.background
                                            .replace("#", "")
                                            .toInt()
                                            or 0
                                    )
                                ),
                            ) {
                                Text("BG")
                            }
                            // Swatch 2 - surface
                            Box(
                                modifier = Modifier.size(48.dp).background(
                                    color = Color(
                                        entry.tokens.surface
                                            .replace("#", "")
                                            .toInt()
                                            or 0
                                    )
                                ),
                            ) {
                                Text("Surface")
                            }
                            // Swatch 3 - accent
                            Box(
                                modifier = Modifier.size(48.dp).background(
                                    color = Color(
                                        entry.tokens.accent
                                            .replace("#", "")
                                            .toInt()
                                            or 0
                                    )
                                ),
                            ) {
                                Text("Accent")
                            }
                            // Swatch 4 - accent soft
                            Box(
                                modifier = Modifier.size(48.dp).background(
                                    color = Color(
                                        entry.tokens.accentSoft
                                            .replace("#", "")
                                            .toInt()
                                            or 0
                                    )
                                ),
                            ) {
                                Text("Accent2")
                            }
                        }
                    }
                }
            }
        }
        Spacer(Modifier.height(16.dp))

        // Background choice row
        Text(
            text = "Background",
            style = MaterialTheme.typography.titleMedium,
            color = MaterialTheme.colorScheme.onSurface,
            modifier = Modifier.padding(bottom = 4.dp),
        )
        Row(
            modifier = Modifier.fillMaxWidth().padding(4.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Button(
                modifier = Modifier.width(140.dp),
                onClick = { onBackgroundSelected("grid") },
            ) {
                Text("Grid")
            }
            Button(
                modifier = Modifier.width(140.dp),
                onClick = { onBackgroundSelected("dots") },
            ) {
                Text("Dots")
            }
        }
    }
}