package com.aagstudios.symposium.ui.playground

import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import com.aagstudios.symposium.ui.theme.Tokens

@Composable
fun SettingsScreen(
    onThemeSelected: (String) -> Unit,
    onBackgroundSelected: (String) -> Unit,
    currentTheme: String,
    currentBackground: String,
    isGuest: Boolean,
    userEmail: String?,
) {
    var selectedTheme by remember { mutableStateOf(currentTheme) }
    var selectedBackground by remember { mutableStateOf(currentBackground) }

    Column(
        modifier = Modifier.fillMaxSize().padding(16.dp),
        verticalArrangement = Arrangement.SpaceBetween,
        horizontalAlignment = Alignment.Start,
    ) {
        Text(
            text = "Settings",
            style = MaterialTheme.typography.displaySmall,
            color = MaterialTheme.colorScheme.onSurface,
        )
        Spacer(Modifier.height(16.dp))

        // Theme picker row
        Row(
            modifier = Modifier.fillMaxWidth().padding(4.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            for (theme in listOf(
                ThemeOption(id = "light", name = "Light"),
                ThemeOption(id = "dark", name = "Dark")
            )) {
                OutlinedButton(
                    modifier = Modifier.width(120.dp),
                    enabled = selectedTheme != theme.id,
                    onClick = { onThemeSelected(theme.id); selectedTheme = theme.id },
                ) {
                    Text(theme.name)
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
            for (bgOption in listOf(
                BackgroundOption(id = "grid", name = "Grid"),
                BackgroundOption(id = "dots", name = "Dots")
            )) {
                OutlinedButton(
                    modifier = Modifier.width(140.dp),
                    enabled = selectedBackground != bgOption.id,
                    onClick = { onBackgroundSelected(bgOption.id); selectedBackground = bgOption.id },
                ) {
                    Text(bgOption.name)
                }
            }
        }

        Spacer(Modifier.height(16.dp))

        // About section
        Card(
            modifier = Modifier.fillMaxWidth().padding(4.dp),
        ) {
            Column(
                modifier = Modifier.fillMaxWidth().padding(16.dp),
                verticalArrangement = Arrangement.Top,
                horizontalAlignment = Alignment.Start,
            ) {
                Text(
                    text = "About",
                    style = MaterialTheme.typography.titleMedium,
                    color = MaterialTheme.colorScheme.onSurface,
                )
                Text(
                    text = "Version 1.0",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                Text(
                    text = "© 2027 Ayush Ashutosh Gupta",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        }

        if (isGuest) {
            OutlinedButton(
                onClick = {},
                modifier = Modifier.fillMaxWidth(),
            ) {
                Text("Sign in with email")
            }
        } else {
            Text(
                text = "Welcome, $userEmail",
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurface,
            )
        }
    }
}

// Option data classes - defined once at module level
data class ThemeOption(val id: String, val name: String)
data class BackgroundOption(val id: String, val name: String)