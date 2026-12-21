package com.aagstudios.symposium.ui.playground

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.aagstudios.symposium.core.Json
import com.aagstudios.symposium.data.CanvasStore
import com.aagstudios.symposium.data.EntityRecord
import com.aagstudios.symposium.data.EntityTypes
import com.aagstudios.symposium.domain.CanvasCard
import com.aagstudios.symposium.domain.CanvasModel
import com.aagstudios.symposium.domain.EntityContent
import com.aagstudios.symposium.domain.GraphData
import com.aagstudios.symposium.ui.components.GhostButton
import com.aagstudios.symposium.ui.components.GlassCard
import com.aagstudios.symposium.ui.components.GlassTile
import com.aagstudios.symposium.ui.components.GlassDialog
import com.aagstudios.symposium.ui.components.GlassEmptyState
import com.aagstudios.symposium.ui.components.GlassPill
import com.aagstudios.symposium.ui.components.GlassSectionHeader
import com.aagstudios.symposium.ui.components.GlassTabBar
import com.aagstudios.symposium.ui.components.PrimaryButton
import com.aagstudios.symposium.ui.components.RoundIconButton
import com.aagstudios.symposium.ui.components.SecondaryButton
import com.aagstudios.symposium.ui.theme.GlassRadii
import com.aagstudios.symposium.ui.theme.Type
import com.aagstudios.symposium.ui.theme.SymposiumColors
import com.aagstudios.symposium.ui.theme.SymposiumTheme
import com.aagstudios.symposium.ui.theme.entityColorFor
import kotlin.math.roundToInt

private fun linkCountLabel(n: Int): String = if (n == 1) "1 link" else "$n links"

private fun monoStyle(size: Int, color: Color) = Type.small.copy(
    fontFamily = FontFamily.Monospace,
    fontWeight = FontWeight.Medium,
    fontSize = size.sp,
    color = color,
)

@Composable
@OptIn(androidx.compose.foundation.layout.ExperimentalLayoutApi::class)
fun CanvasSection(
    model: CanvasModel,
    graph: GraphData,
    store: CanvasStore?,
    webMode: Boolean,
    onToggleWebMode: () -> Unit,
    onOpenObservation: (String) -> Unit,
    onOpenEntry: (String) -> Unit,
    onOpenWorkspace: () -> Unit,
    onShowObservations: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val c = SymposiumTheme.colors
    var tab by remember { mutableStateOf(0) }
    var selectedId by remember { mutableStateOf<String?>(null) }
    var selectedLinkKey by remember { mutableStateOf<String?>(null) }
    var fitTick by remember { mutableStateOf(0) }
    var focusCardId by remember { mutableStateOf<String?>(null) }
    var focusTick by remember { mutableStateOf(0) }

    val selectedCard = model.cards.firstOrNull { it.id == selectedId }
    val selectedLink = model.links.firstOrNull { linkKey(it.sourceId, it.targetId) == selectedLinkKey }

    fun selectCard(id: String) {
        selectedId = id
        selectedLinkKey = null
    }

    fun selectLink(key: String) {
        selectedLinkKey = key
        selectedId = null
    }

    fun clearSelection() {
        selectedId = null
        selectedLinkKey = null
    }

    Column(modifier = modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(14.dp)) {
        GlassTile(modifier = Modifier.fillMaxWidth(), strong = true) {
            GlassSectionHeader(
                eyebrow = "PLAYGROUND · GRAPH",
                title = "Your observations, on one canvas",
                subtitle = "Every entry is a card. Drag a card to move it - the new place is kept after a reload. Drag the empty canvas to pan, pinch to zoom, tap a card to see it, double-tap to centre it.",
            )
        }

        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            GlassTabBar(
                items = listOf("Playground", "List"),
                selectedIndex = tab,
                onSelect = { tab = it },
                modifier = Modifier.widthIn(max = 280.dp),
            )
            Text(
                if (model.cards.isEmpty()) "No entries yet" else linkCountLabel(model.links.size),
                style = Type.label,
                color = c.mutedText,
            )
        }

        if (tab == 0) {
            FlowRow(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
                maxItemsInEachRow = 2,
            ) {
                GhostButton(
                    text = if (webMode) "Web view" else "Normal view",
                    onClick = onToggleWebMode,
                    modifier = Modifier.weight(1f),
                )
                GhostButton(
                    text = "Fit",
                    onClick = { fitTick += 1 },
                    modifier = Modifier.weight(1f),
                )
                GhostButton(
                    text = "Observations",
                    onClick = onShowObservations,
                    modifier = Modifier.weight(1f),
                )
            }

            if (model.cards.isEmpty()) {
                GlassTile(modifier = Modifier.fillMaxWidth().heightIn(max = 120.dp), quiet = true) {
                    GlassEmptyState(
                        title = "Your playground is empty.",
                        body = "Create entries in the workspace, then link them. They will appear here.",
                        actionLabel = "Open workspace",
                        onAction = onOpenWorkspace,
                    )
                }
            } else {
                CanvasStage(
                    model = model,
                    store = store,
                    webMode = webMode,
                    selectedId = selectedId,
                    selectedLinkKey = selectedLinkKey,
                    fitTick = fitTick,
                    focusCardId = focusCardId,
                    focusTick = focusTick,
                    onSelectCard = { selectCard(it) },
                    onSelectLink = { selectLink(it) },
                    onClearSelection = { clearSelection() },
                    onFocusCard = { id ->
                        focusCardId = id
                        focusTick += 1
                    },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(420.dp),
                )
                Text(
                    "Dashed thin lines are Self-Observation links (SS). Dotted thin lines are concept links (CN). Tap a card to see it, double-tap to focus it.",
                    style = Type.label,
                    color = c.mutedText,
                )
            }

            if (selectedCard != null) {
                SelectedCardPanel(
                    card = selectedCard,
                    graph = graph,
                    model = model,
                    onClose = { clearSelection() },
                    onOpenEntry = { onOpenEntry(selectedCard.id) },
                    onFocus = {
                        focusCardId = selectedCard.id
                        focusTick += 1
                    },
                    onEdgeTap = { key -> selectLink(key) },
                )
            } else if (selectedLink != null) {
                SelectedLinkPanel(
                    label = selectedLink.label,
                    sourceTitle = titleOf(selectedLink.sourceId, model, graph),
                    targetTitle = titleOf(selectedLink.targetId, model, graph),
                    shared = selectedLink.shared,
                    onClose = { clearSelection() },
                )
            } else {
                GlassTile(modifier = Modifier.fillMaxWidth(), quiet = true) {
                    GlassSectionHeader(
                        eyebrow = "CANVAS",
                        title = "Tap a card",
                        subtitle = "Its links and reasons appear here. Double-tap a card to centre and zoom it.",
                    )
                }
            }

            if (model.cards.isNotEmpty()) {
                GraphSideBox(graph = graph, onSelectNode = { id -> selectCard(id) })
            }
        } else {
            ListView(
                model = model,
                selectedId = selectedId,
                onSelectCard = { id ->
                    if (selectedId == id) selectedId = null else {
                        selectedId = id
                        selectedLinkKey = null
                    }
                },
                onOpenEntry = onOpenEntry,
            )
        }
    }

}

private fun titleOf(id: String, model: CanvasModel, graph: GraphData): String {
    return model.cards.firstOrNull { it.id == id }?.title
        ?: graph.nodes.firstOrNull { it.id == id }?.title
        ?: "Entry"
}

@Composable
private fun SelectedCardPanel(
    card: CanvasCard,
    graph: GraphData,
    model: CanvasModel,
    onClose: () -> Unit,
    onOpenEntry: () -> Unit,
    onFocus: () -> Unit,
    onEdgeTap: (String) -> Unit,
) {
    val c = SymposiumTheme.colors
    val edges = graph.edges.filter { it.sourceId == card.id || it.targetId == card.id }
    GlassTile(modifier = Modifier.fillMaxWidth(), strong = true) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(card.title, style = Type.title, color = c.text, modifier = Modifier.weight(1f))
            Spacer(Modifier.width(8.dp))
            RoundIconButton(
                icon = Icons.Rounded.Close,
                contentDescription = "Close",
                onClick = onClose,
                size = 34.dp,
            )
        }
        Spacer(Modifier.height(8.dp))
        GlassPill(
            text = card.typeLabel,
            color = entityColorFor(c, card.entityType),
            filled = true,
        )
        Spacer(Modifier.height(10.dp))
        Text(
            "${card.origin.name} · ${card.subject} · ${linkCountLabel(card.linkCount)}",
            style = Type.small,
            color = c.mutedText,
        )
        Spacer(Modifier.height(12.dp))
        if (edges.isEmpty()) {
            Text("Not linked to anything yet.", style = Type.small, color = c.mutedText)
        } else {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                edges.forEach { edge ->
                    val otherId = if (edge.sourceId == card.id) edge.targetId else edge.sourceId
                    val key = linkKey(edge.sourceId, edge.targetId)
                    val otherTitle = titleOf(otherId, model, graph)
                    val label = model.links.firstOrNull {
                        linkKey(it.sourceId, it.targetId) == key
                    }?.label ?: if (edge.kind == "ss") "SS" else "CN"
                    val shared = edge.shared.trim().ifEmpty {
                        "No reason saved yet. Open the entry and link it again by hand."
                    }
                    GlassTile(
                        modifier = Modifier.fillMaxWidth(),
                        shape = GlassRadii.smallCard,
                        quiet = true,
                        contentPadding = androidx.compose.foundation.layout.PaddingValues(10.dp),
                        elevated = false,
                        edgeLine = false,
                        onClick = { onEdgeTap(key) },
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(
                                otherTitle,
                                style = Type.bodyStrong,
                                color = c.text,
                                modifier = Modifier.weight(1f),
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                            Spacer(Modifier.width(8.dp))
                            Text(label, style = monoStyle(11, c.accent), maxLines = 1)
                        }
                        Spacer(Modifier.height(3.dp))
                        Text(shared, style = Type.small, color = c.mutedText)
                    }
                }
            }
        }
        Spacer(Modifier.height(12.dp))
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            PrimaryButton(text = "Open entry", onClick = onOpenEntry, modifier = Modifier.weight(1f))
            SecondaryButton(text = "Focus", onClick = onFocus, modifier = Modifier.weight(1f))
        }
    }
}

@Composable
private fun SelectedLinkPanel(
    label: String,
    sourceTitle: String,
    targetTitle: String,
    shared: String,
    onClose: () -> Unit,
) {
    val c = SymposiumTheme.colors
    GlassTile(modifier = Modifier.fillMaxWidth(), strong = true) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(
                label.ifBlank { "Link" },
                style = monoStyle(12, c.accent),
                modifier = Modifier.weight(1f),
            )
            RoundIconButton(
                icon = Icons.Rounded.Close,
                contentDescription = "Close",
                onClick = onClose,
                size = 34.dp,
            )
        }
        Spacer(Modifier.height(6.dp))
        val reason = shared.trim()
        Text(
            "$sourceTitle - $targetTitle" + if (reason.isNotEmpty()) ". $reason" else "",
            style = Type.small,
            color = c.text,
        )
    }
}

@Composable
private fun GraphSideBox(graph: GraphData, onSelectNode: (String) -> Unit) {
    val c = SymposiumTheme.colors
    GlassTile(modifier = Modifier.fillMaxWidth(), quiet = true) {
        GlassSectionHeader(eyebrow = "ORPHANS · NOT LINKED")
        Spacer(Modifier.height(8.dp))
        if (graph.orphans.isEmpty()) {
            Text("Every entry is linked.", style = Type.small, color = c.mutedText)
        } else {
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                graph.orphans.forEach { node ->
                    GlassTile(
                        modifier = Modifier.fillMaxWidth(),
                        shape = GlassRadii.smallCard,
                        quiet = true,
                        contentPadding = androidx.compose.foundation.layout.PaddingValues(horizontal = 10.dp, vertical = 6.dp),
                        elevated = false,
                        edgeLine = false,
                        onClick = { onSelectNode(node.id) },
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Box(
                                modifier = Modifier
                                    .size(7.dp)
                                    .clip(CircleShape)
                                    .background(entityColorFor(c, node.type)),
                            )
                            Spacer(Modifier.width(8.dp))
                            Text(
                                node.title,
                                style = Type.small,
                                color = c.text,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                    }
                }
            }
        }
        Spacer(Modifier.height(16.dp))
        GlassSectionHeader(eyebrow = "MOST CONNECTED")
        Spacer(Modifier.height(8.dp))
        if (graph.hubs.isEmpty()) {
            Text("No hubs yet.", style = Type.small, color = c.mutedText)
        } else {
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                graph.hubs.forEach { hub ->
                    GlassTile(
                        modifier = Modifier.fillMaxWidth(),
                        shape = GlassRadii.smallCard,
                        quiet = true,
                        contentPadding = androidx.compose.foundation.layout.PaddingValues(horizontal = 10.dp, vertical = 8.dp),
                        elevated = false,
                        edgeLine = false,
                        onClick = { onSelectNode(hub.id) },
                    ) {
                        Text(
                            "${hub.title} - ${linkCountLabel(hub.degree)}",
                            style = Type.small,
                            color = c.text,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun ListView(
    model: CanvasModel,
    selectedId: String?,
    onSelectCard: (String) -> Unit,
    onOpenEntry: (String) -> Unit,
) {
    val c = SymposiumTheme.colors
    val selectedCard = model.cards.firstOrNull { it.id == selectedId }
    GlassTile(modifier = Modifier.fillMaxWidth()) {
        GlassSectionHeader(eyebrow = "ALL ENTRIES", title = "Entries")
        Spacer(Modifier.height(10.dp))
        if (model.cards.isEmpty()) {
            GlassEmptyState(
                title = "Your playground is empty.",
                body = "Create entries in the workspace, then link them. They will appear here.",
            )
        } else {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                model.cards.forEach { card ->
                    val selected = card.id == selectedId
                    val typeText = if (card.entityType == EntityTypes.SELF_OBSERVATION) {
                        "Self-observation"
                    } else {
                        EntityTypes.label(card.entityType)
                    }
                    GlassTile(
                        modifier = Modifier.fillMaxWidth(),
                        shape = GlassRadii.smallCard,
                        quiet = !selected,
                        strong = selected,
                        contentPadding = androidx.compose.foundation.layout.PaddingValues(horizontal = 12.dp, vertical = 10.dp),
                        elevated = false,
                        edgeLine = false,
                        highlighted = selected,
                        onClick = { onSelectCard(card.id) },
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Box(
                                modifier = Modifier
                                    .size(8.dp)
                                    .clip(CircleShape)
                                    .background(entityColorFor(c, card.entityType)),
                            )
                            Spacer(Modifier.width(10.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    card.title,
                                    style = Type.bodyStrong,
                                    color = c.text,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                                Text(
                                    "$typeText · ${linkCountLabel(card.linkCount)}",
                                    style = Type.label,
                                    color = c.mutedText,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                            }
                        }
                    }
                }
            }
        }
    }
    if (selectedCard != null) {
        GlassTile(modifier = Modifier.fillMaxWidth(), strong = true) {
            Text(selectedCard.title, style = Type.title, color = c.text)
            Spacer(Modifier.height(4.dp))
            Text(
                "${selectedCard.origin.name} · ${selectedCard.subject} · ${linkCountLabel(selectedCard.linkCount)}",
                style = Type.small,
                color = c.mutedText,
            )
            Spacer(Modifier.height(10.dp))
            PrimaryButton(text = "Open entry", onClick = { onOpenEntry(selectedCard.id) })
        }
    }
}

@Composable
fun ObservationsOverlay(
    entities: List<EntityRecord>,
    onClose: () -> Unit,
    onOpenObservation: (String) -> Unit,
) {
    val c = SymposiumTheme.colors
    val observations = remember(entities) { entities.filter { it.entityType == EntityTypes.OBSERVATION } }
    GlassDialog(onDismissRequest = onClose, maxWidth = 480.dp) {
        Row(verticalAlignment = Alignment.Top) {
            GlassSectionHeader(
                eyebrow = "ENTRIES",
                title = "Observations",
                subtitle = "Tap an observation to open it. Its text appears below.",
                modifier = Modifier.weight(1f),
            )
            Spacer(Modifier.width(8.dp))
            RoundIconButton(
                icon = Icons.Rounded.Close,
                contentDescription = "Close observations",
                onClick = onClose,
                size = 36.dp,
            )
        }
        Spacer(Modifier.height(12.dp))
        if (observations.isEmpty()) {
            GlassEmptyState(
                title = "No observations yet.",
                body = "Create an observation in the workspace, then open it here.",
            )
        } else {
            Column(
                modifier = Modifier
                    .heightIn(max = 380.dp)
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                observations.forEach { rec ->
                    val content = remember(rec.id, rec.contentJson) { Json.parseObject(rec.contentJson) }
                    val stage1 = remember(rec.id, rec.contentJson) {
                        EntityContent.parseStage1FromContent(content)
                    }
                    val hook = stage1?.hook?.trim().orEmpty()
                    val text = hook.ifEmpty { rec.summary?.trim().orEmpty() }
                    GlassTile(
                        modifier = Modifier.fillMaxWidth(),
                        shape = GlassRadii.smallCard,
                        quiet = true,
                        contentPadding = androidx.compose.foundation.layout.PaddingValues(12.dp),
                        elevated = false,
                        edgeLine = false,
                    ) {
                        Text(rec.title, style = Type.bodyStrong, color = c.text)
                        if (text.isNotEmpty()) {
                            Spacer(Modifier.height(4.dp))
                            Text(
                                text,
                                style = Type.small,
                                color = c.mutedText,
                                maxLines = 5,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                        Spacer(Modifier.height(8.dp))
                        GhostButton(
                            text = "Open observation",
                            onClick = {
                                onClose()
                                onOpenObservation(rec.id)
                            },
                        )
                    }
                }
            }
        }
    }
}
