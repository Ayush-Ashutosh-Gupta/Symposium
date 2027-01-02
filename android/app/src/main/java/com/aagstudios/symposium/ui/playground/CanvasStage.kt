package com.aagstudios.symposium.ui.playground

import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Button
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import com.aagstudios.symposium.domain.*
import com.aagstudios.symposium.ui.theme.*

/** Simple canvas showing entity cards arranged in a grid with themed backgrounds. */
@Composable
fun CanvasStage(
    board: BoardData = BoardData(),
    modifier: Modifier = Modifier
) {
    // Selection state
    var selectedEntityId by remember { mutableStateOf<String?>(null) }
    var showDetail by remember { mutableStateOf(false) }

    // Background rendering mode from board
    val bgMode = when (board.background) {
        "grid" -> "grid"
        "dots" -> "dots"
        else -> "grid"
    }

    // Layout: grid of entity cards
    Column(
        modifier = modifier.fillMaxSize(),
        verticalArrangement = Arrangement.SpaceEvenly,
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        // Render each entity as a card row
        board.entities.forEachIndexed { index, entity ->
            EntityCard(entity = entity, onSelect = { id ->
                if (selectedEntityId == id) {
                    selectedEntityId = null
                    showDetail = false
                } else {
                    selectedEntityId = id
                    showDetail = true
                }
            })
        }

        // Render links as small connectors between entities
        board.links.forEach { link ->
            EntityLink(
                from = board.entities.find { it.id == link.fromEntityId } ?: EntityRecord(
                    id = link.fromEntityId,
                    title = "",
                    description = "",
                    x = 0L,
                    y = 0L
                ),
                to = board.entities.find { it.id == link.toEntityId } ?: EntityRecord(
                    id = link.toEntityId,
                    title = "",
                    description = "",
                    x = 0L,
                    y = 0L
                )
            )
        }

        // Detail sheet when an entity is selected
        if (showDetail && selectedEntityId != null) {
            val selEntity = board.entities.find { it.id == selectedEntityId!! }
            DetailPanel(entity = selEntity!!, onSave = { newE ->
                showDetail = false
                selectedEntityId = null
            }, onDelete = { id ->
                showDetail = false
                selectedEntityId = null
            })
        }
    }
}

/** Entity card with themed appearance. */
@Composable
fun EntityCard(
    entity: EntityRecord,
    onSelect: (String) -> Unit
) {
    Surface(
        modifier = Modifier
            .fillMaxWidth(0.85f)
            .padding(4.dp),
        color = Color(0xFF1A0E0E)
    ) {
        Column(
            modifier = Modifier.fillMaxSize().padding(8.dp),
            horizontalAlignment = Alignment.Start,
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            Text(
                text = entity.title,
                color = Color(0xFFFFFFFF)
            )
            Text(
                text = entity.description.take(40).toString() + (if (entity.description.length > 40) "..." else ""),
                color = Color(0x88FFFFFF)
            )
            Button(
                onClick = { onSelect(entity.id) }
            ) {
                Text("Select", color = Color(0xFFFFFFFF))
            }
        }
    }
}

/** Simple link connector between two entity cards - a thin separator. */
@Composable
fun EntityLink(
    from: EntityRecord,
    to: EntityRecord
) {
    Box(
        modifier = Modifier
            .size(1.dp)
            .padding(4.dp, 0.dp)
            .background(color = Color(0x3A3B5BFF))
    )
}

/** Detail panel shown when an entity card is selected. */
@Composable
fun DetailPanel(
    entity: EntityRecord,
    onSave: (EntityRecord) -> Unit,
    onDelete: (String) -> Unit
) {
    var title by remember { mutableStateOf(entity.title) }
    var desc by remember { mutableStateOf(entity.description) }

    Surface(
        modifier = Modifier.fillMaxWidth(0.9f).padding(8.dp),
        color = Color(0xFF1A0E0E)
    ) {
        Column(
            modifier = Modifier.fillMaxSize().padding(12.dp),
            horizontalAlignment = Alignment.Start,
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            Text(
                text = "Edit: ${entity.title}",
                color = Color(0xFFFFFFFF)
            )
            OutlinedTextField(
                value = title,
                onValueChange = { title = it },
                label = { Text("Title", color = Color(0xFFFFFFFF)) },
                modifier = Modifier.width(300.dp)
            )
            OutlinedTextField(
                value = desc,
                onValueChange = { desc = it },
                label = { Text("Description", color = Color(0xFFFFFFFF)) },
                modifier = Modifier.weight(1f).width(300.dp)
            )
            Row(
                modifier = Modifier.fillMaxSize().padding(8.dp),
                horizontalArrangement = Arrangement.End
            ) {
                Button(
                    onClick = {
                        onSave(entity.copy(title = title, description = desc))
                    }
                ) {
                    Text("Save", color = Color(0xFFFFFFFF))
                }
                Button(
                    onClick = { onDelete(entity.id) }
                ) {
                    Text("Delete", color = Color(0xFFFFFFFF))
                }
            }
        }
    }
}