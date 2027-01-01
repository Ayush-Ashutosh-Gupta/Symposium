package com.aagstudios.symposium.ui

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import com.aagstudios.symposium.domain.BoardData
import com.aagstudios.symposium.domain.BoardStorage
import com.aagstudios.symposium.domain.EntityRecord
import com.aagstudios.symposium.ui.playground.CanvasStage
import com.aagstudios.symposium.ui.theme.ThemePresets

/** Launcher activity for Symposium.
 *  Hosts the Compose UI and handles board persistence.
 */
class SymposiumRoot : ComponentActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            val context = applicationContext

            // Initialize board from persisted storage
            val initialBoard = BoardStorage.readBoard(context)

            // Track board state
            var board by remember { mutableStateOf(initialBoard) }

            // Apply the theme presets as composition local
            val themePreset = remember { ThemePresets.byId(ThemePresets.STORAGE_KEY) }
            MaterialTheme {
                CanvasStage(
                    board = board,
                    onCardTap = { entity ->
                        // Handle card tap - open detail view
                    },
                    onCardAdd = {
                        board = board.addEntity(EntityRecord(
                            title = "New Entity",
                            description = ""
                        ))
                    },
                    onCardEdit = { entity ->
                        // Edit card - open editor
                    },
                    onCardDelete = { id ->
                        board = board.removeEntity(id)
                    }
                )
            }
        }
    }
}