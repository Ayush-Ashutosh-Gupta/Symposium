package com.aagstudios.symposium.ui

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.material.title
import androidx.compose.ui.text.material.body1
import androidx.compose.ui.unit.dp
import com.aagstudios.symposium.ui.theme.SymposiumTheme

@Composable
fun SymposiumScreen() {
    val context = LocalContext.current
    val showBack = true // simplified for now

    Box(
        modifier = Modifier.fillMaxSize(),
        contentAlignment = androidx.compose.ui.alignment.Center
    ) {
        // Simple welcome UI
        androidx.compose.material3.Scaffold(
            topBar = {
                androidx.compose.material3.TopAppBar(
                    title = {
                        androidx.compose.ui.text.material.title(
                            text = "Symposium",
                            style = MaterialTheme.typography.h4,
                            fontWeight = FontWeight.Bold
                        )
                    }
                )
            }
        ) {
            androidx.compose.ui.text.material.body1(
                text = "Welcome to Symposium",
                style = MaterialTheme.typography.body1
            )
        }
    }
}

class SymposiumRoot : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            SymposiumTheme {
                // Optional preview composer setup
                SymposiumScreen()
            }
        }
    }
}