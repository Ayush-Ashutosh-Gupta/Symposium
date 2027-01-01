package com.aagstudios.symposium.ui.playground

import androidx.compose.foundation.layout.*
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.Button
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.*
import androidx.compose.ui.modifier.*
import androidx.compose.ui.text.font.*
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.IntOffset
import com.aagstudios.symposium.domain.*

/** Main canvas composable showing pannable/zoomable entity cards. */
@Composable
fun CanvasStage(
    board: BoardData = BoardData(),
    onCardTap: ((EntityRecord) -> Unit)? = null,
    onCardAdd: (() -> Unit)? = null,
    onCardEdit: ((EntityRecord) -> Unit)? = null,
    onCardDelete: ((String) -> Unit)? = null,
    onLinkTap: ((LinkData) -> Unit)? = null,
    onLinkRemove: ((String) -> Unit)? = null,
    modifier: Modifier = Modifier
) {
    // Canvas state
    var zoom by remember { mutableStateOf(1.0f) }
    var selectedEntityId by remember { mutableStateOf("") }

    // Transform using test-expected API
    val transform = remember {
        Transform(sx = zoom, sy = zoom, shx = 0f, shy = 0f, k0 = 0f, k1 = 0f)
    }

    Box(
        modifier = modifier.fillMaxSize()
    ) {
        // Draw entity cards
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(8.dp),
            verticalArrangement = androidx.compose.foundation.layout.Arrangement.spacedBy(8.dp)
        ) {
            board.entities.forEach { entity ->
                CardEntity(
                    entity = entity,
                    transform = transform,
                    onTap = { onCardTap?.invoke(entity) },
                    onDelete = { onCardDelete?.invoke(entity.id) }
                )
            }
        }
    }
}

/** Entity card with position */
@Composable
fun CardEntity(
    entity: EntityRecord,
    transform: Transform,
    onTap: () -> Unit,
    onDelete: () -> Unit
) {
    Box(
        modifier = Modifier.fillMaxSize()
    ) {
        Column(
            modifier = Modifier.fillMaxSize().padding(4.dp),
            horizontalAlignment = Alignment.Start,
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            Text(
                text = entity.title,
                color = Color(0xFFFFFFFF)
            )
            Text(
                text = entity.description.take(50).toString() + "...",
                color = Color(0x88FFFFFF),
                maxLines = 2,
                // overflow parameter removed
            )
            Button(
                onClick = { onDelete() },
                modifier = Modifier.align(Alignment.End)
            ) {
                Text(
                    text = "Delete",
                    color = Color(0xFFFF5555)
                )
            }
        }
    }
}