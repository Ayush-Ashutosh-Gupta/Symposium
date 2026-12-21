package com.aagstudios.symposium.ui.playground

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.RadioButtonUnchecked
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.aagstudios.symposium.core.Dates
import com.aagstudios.symposium.domain.ChecklistItem
import com.aagstudios.symposium.domain.NotebookEquation
import com.aagstudios.symposium.domain.NotebookNote
import com.aagstudios.symposium.domain.PlaygroundBoard
import com.aagstudios.symposium.domain.PlaygroundRules
import com.aagstudios.symposium.domain.PlaygroundStats
import com.aagstudios.symposium.ui.components.GlassCard
import com.aagstudios.symposium.ui.components.GlassTile
import com.aagstudios.symposium.ui.components.GlassEmptyState
import com.aagstudios.symposium.ui.components.GlassPill
import com.aagstudios.symposium.ui.components.GlassSectionHeader
import com.aagstudios.symposium.ui.components.GlassShapeSmall
import com.aagstudios.symposium.ui.components.GlassTabBar
import com.aagstudios.symposium.ui.components.GlassTextField
import com.aagstudios.symposium.ui.components.Pill
import com.aagstudios.symposium.ui.components.PrimaryButton
import com.aagstudios.symposium.ui.components.ProgressBar
import com.aagstudios.symposium.ui.components.RoundIconButton
import com.aagstudios.symposium.ui.components.SecondaryButton
import com.aagstudios.symposium.ui.theme.GlassRadii
import com.aagstudios.symposium.ui.theme.SymposiumTheme
import com.aagstudios.symposium.ui.theme.Type
import java.util.UUID

private const val AI_TEXT_LIMIT = 8000

private val NOTE_IDEAS = listOf(
    "Why does the sky look blue?",
    "What makes a habit stick?",
    "How do lenses bend light?",
    "What is entropy, in plain words?",
)

@Composable
fun PlaygroundBoardSection(
    board: PlaygroundBoard,
    aiText: String,
    aiBusy: Boolean,
    focusLogged: Boolean,
    activity: List<String>,
    onSave: (PlaygroundBoard) -> Boolean,
    onNotice: (String, Boolean) -> Unit,
    onAiTextChange: (String) -> Unit,
    onExpandAi: () -> Unit,
    onLogFocus: () -> Unit,
    onMakeObservation: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val c = SymposiumTheme.colors
    var boardTab by remember { mutableIntStateOf(0) }
    var noteDraft by remember { mutableStateOf("") }
    var eqLabel by remember { mutableStateOf("") }
    var eqBody by remember { mutableStateOf("") }
    var checkDraft by remember { mutableStateOf("") }
    var confirmClear by remember { mutableStateOf(false) }

    val stats: PlaygroundStats = remember(board) { PlaygroundRules.stats(board) }

    fun saveWithNotice(next: PlaygroundBoard, notice: String) {
        if (onSave(next)) onNotice(notice, false)
    }

    Column(modifier = modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(14.dp)) {
        GlassTile(modifier = Modifier.fillMaxWidth(), strong = true) {
            GlassSectionHeader(
                eyebrow = "PLAYGROUND · LAB",
                title = "Your private practice board",
                subtitle = "Nothing leaves this phone.",
            )
        }

        GlassTile(modifier = Modifier.fillMaxWidth()) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Pill("${stats.notes} notes", color = c.accent, filled = true)
                Pill("${stats.equations} equations", color = c.accent, filled = true)
                Pill("${stats.open} open · ${stats.done} done", color = c.accent, filled = true)
                Pill(
                    "${board.focusSessions} focus · ${PlaygroundRules.formatDuration(board.focusSeconds)}",
                    color = c.accent,
                    filled = true,
                )
            }
            Spacer(Modifier.height(12.dp))
            GlassTextField(
                label = "Playground title (this phone)",
                value = board.title,
                onValueChange = { value ->
                    onSave(PlaygroundRules.setTitle(board, value))
                },
                placeholder = "My practice board",
            )
            Spacer(Modifier.height(14.dp))
            GlassTabBar(
                items = listOf("Notes", "Equations", "Checklist"),
                selectedIndex = boardTab,
                onSelect = { boardTab = it },
            )
            Spacer(Modifier.height(12.dp))
            when (boardTab) {
                0 -> NotesPane(
                    board = board,
                    draft = noteDraft,
                    onDraft = { noteDraft = it },
                    onAdd = {
                        val clean = noteDraft.trim()
                        if (clean.isEmpty()) {
                            onNotice("Write a note first.", true)
                        } else {
                            val next = PlaygroundRules.addNote(
                                board,
                                clean,
                                UUID.randomUUID().toString(),
                                Dates.nowIso(System.currentTimeMillis()),
                            )
                            if (next == null) {
                                onNotice("That note could not be added. Check the length and the note limit.", true)
                            } else {
                                noteDraft = ""
                                saveWithNotice(next, "Note added.")
                            }
                        }
                    },
                    onDelete = { id -> saveWithNotice(PlaygroundRules.deleteNote(board, id), "Note deleted.") },
                )
                1 -> EquationsPane(
                    board = board,
                    label = eqLabel,
                    body = eqBody,
                    onLabel = { eqLabel = it },
                    onBody = { eqBody = it },
                    onAdd = {
                        val next = PlaygroundRules.addEquation(
                            board,
                            eqLabel,
                            eqBody,
                            UUID.randomUUID().toString(),
                        )
                        if (next == null) {
                            onNotice("Add a label and an equation first.", true)
                        } else {
                            eqLabel = ""
                            eqBody = ""
                            saveWithNotice(next, "Equation added.")
                        }
                    },
                    onDelete = { id ->
                        saveWithNotice(PlaygroundRules.deleteEquation(board, id), "Equation deleted.")
                    },
                )
                else -> ChecklistPane(
                    board = board,
                    stats = stats,
                    draft = checkDraft,
                    onDraft = { checkDraft = it },
                    onAdd = {
                        val clean = checkDraft.trim()
                        if (clean.isEmpty()) {
                            onNotice("Write a checklist item first.", true)
                        } else {
                            val next = PlaygroundRules.addChecklist(
                                board,
                                clean,
                                UUID.randomUUID().toString(),
                            )
                            if (next == null) {
                                onNotice("That item could not be added. Check the length and the item limit.", true)
                            } else {
                                checkDraft = ""
                                saveWithNotice(next, "Item added.")
                            }
                        }
                    },
                    onToggle = { id -> saveWithNotice(PlaygroundRules.toggleChecklist(board, id), "List updated.") },
                    onDelete = { id ->
                        saveWithNotice(PlaygroundRules.deleteChecklist(board, id), "Item deleted.")
                    },
                )
            }
        }

        GlassTile(modifier = Modifier.fillMaxWidth(), strong = true) {
            GlassSectionHeader(
                eyebrow = "SYMPOSIUM-AI",
                title = "AI lab - draft only",
                subtitle = "Ask AI to expand text you wrote here. The reply becomes a new note you can review or delete. Nothing is overwritten. AI runs only after you allow it in Profile.",
                trailing = {
                    GlassPill("Draft only", color = c.accent, filled = true)
                },
            )
            Spacer(Modifier.height(12.dp))
            GlassTextField(
                label = "Text to expand",
                value = aiText,
                onValueChange = { value ->
                    if (value.length <= AI_TEXT_LIMIT) onAiTextChange(value)
                },
                placeholder = "Write a short paragraph here, or leave empty to expand your playground notes…",
                singleLine = false,
                minHeight = 110.dp,
                keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences),
                enabled = !aiBusy,
            )
            Spacer(Modifier.height(10.dp))
            PrimaryButton(
                text = if (aiBusy) "Drafting…" else "Expand with AI",
                onClick = onExpandAi,
                modifier = Modifier.fillMaxWidth(),
                enabled = !aiBusy,
                loading = aiBusy,
            )
        }

        GlassTile(modifier = Modifier.fillMaxWidth()) {
            GlassSectionHeader(
                eyebrow = "FULL ENTRY",
                title = "Make a whole Observation here",
                subtitle = "One generation makes Stage 1 and Stage 2, plus tags, a summary, links to entries it finds related, and a suggested Self-String. Stage 2 stays hidden. You can change everything after saving.",
            )
            Spacer(Modifier.height(12.dp))
            PrimaryButton(
                text = "Make whole Observation",
                onClick = onMakeObservation,
                modifier = Modifier.fillMaxWidth(),
            )
        }

        GlassTile(modifier = Modifier.fillMaxWidth()) {
            GlassSectionHeader(
                eyebrow = "FOCUS",
                title = "Focus",
                subtitle = "Log a focus session on this phone.",
                trailing = { GlassPill("25 min", color = c.accent, filled = true) },
            )
            Spacer(Modifier.height(12.dp))
            PrimaryButton(
                text = if (focusLogged) "25 min logged" else "Log a 25-minute session",
                onClick = onLogFocus,
                modifier = Modifier.fillMaxWidth(),
                enabled = !focusLogged,
            )
        }

        GlassTile(modifier = Modifier.fillMaxWidth(), quiet = true) {
            GlassSectionHeader(eyebrow = "ACTIVITY", title = "Activity")
            Spacer(Modifier.height(8.dp))
            if (activity.isEmpty()) {
                GlassEmptyState(
                    title = "Nothing yet",
                    body = "Saves appear here.",
                )
            } else {
                Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
                    activity.forEach { line ->
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Box(
                                modifier = Modifier
                                    .size(5.dp)
                                    .clip(CircleShape)
                                    .background(c.accent),
                            )
                            Spacer(Modifier.width(8.dp))
                            Text(line, style = Type.small, color = c.mutedText)
                        }
                    }
                }
            }
        }

        GlassTile(modifier = Modifier.fillMaxWidth(), quiet = true) {
            if (!confirmClear) {
                SecondaryButton(
                    text = "Clear playground board",
                    onClick = { confirmClear = true },
                    modifier = Modifier.fillMaxWidth(),
                )
            } else {
                Text("Clear the whole playground board?", style = Type.bodyStrong, color = c.text)
                Spacer(Modifier.height(10.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    SecondaryButton(
                        text = "Keep",
                        onClick = { confirmClear = false },
                        modifier = Modifier.weight(1f),
                    )
                    PrimaryButton(
                        text = "Clear all",
                        onClick = {
                            confirmClear = false
                            val next = board.copy(
                                title = "",
                                notes = emptyList(),
                                equations = emptyList(),
                                checklist = emptyList(),
                            )
                            if (onSave(next)) {
                                onNotice("Playground cleared. Entries were kept.", false)
                            } else {
                                onNotice("The board was not cleared.", true)
                            }
                        },
                        modifier = Modifier.weight(1f),
                    )
                }
            }
            Spacer(Modifier.height(10.dp))
            Text(
                "This clears only the playground board saved on this phone. Your entries, profile and focus log stay.",
                style = Type.label,
                color = c.mutedText,
            )
        }
    }
}

@Composable
private fun NotesPane(
    board: PlaygroundBoard,
    draft: String,
    onDraft: (String) -> Unit,
    onAdd: () -> Unit,
    onDelete: (String) -> Unit,
) {
    val c = SymposiumTheme.colors
    Text("Notebook · notes", style = Type.label, color = c.mutedText)
    Spacer(Modifier.height(8.dp))
    if (board.notes.isEmpty()) {
        GlassEmptyState(
            title = "No playground notes yet.",
            body = "Try one of these, or write your own below.",
        )
        Spacer(Modifier.height(8.dp))
        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            NOTE_IDEAS.forEach { idea ->
                GlassTile(
                    modifier = Modifier.fillMaxWidth(),
                    shape = GlassRadii.smallCard,
                    quiet = true,
                    contentPadding = androidx.compose.foundation.layout.PaddingValues(horizontal = 12.dp, vertical = 9.dp),
                    elevated = false,
                    edgeLine = false,
                    onClick = { onDraft(idea) },
                ) {
                    Text(idea, style = Type.small, color = c.accent)
                }
            }
        }
    } else {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            board.notes.forEach { note: NotebookNote ->
                GlassTile(
                    modifier = Modifier.fillMaxWidth(),
                    shape = GlassRadii.smallCard,
                    quiet = true,
                    contentPadding = androidx.compose.foundation.layout.PaddingValues(start = 12.dp, top = 8.dp, bottom = 8.dp, end = 4.dp),
                    elevated = false,
                    edgeLine = false,
                ) {
                    Row(verticalAlignment = Alignment.Top) {
                        Text(
                            note.text,
                            style = Type.small,
                            color = c.text,
                            modifier = Modifier.weight(1f),
                        )
                        RoundIconButton(
                            icon = Icons.Rounded.Close,
                            contentDescription = "Delete note",
                            onClick = { onDelete(note.id) },
                            size = 32.dp,
                        )
                    }
                }
            }
        }
    }
    Spacer(Modifier.height(10.dp))
    GlassTextField(
        label = "New note",
        value = draft,
        onValueChange = onDraft,
        placeholder = "Write your own note…",
        singleLine = false,
        minHeight = 76.dp,
        keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences),
    )
    Spacer(Modifier.height(8.dp))
    PrimaryButton(
        text = "Add note",
        onClick = onAdd,
        modifier = Modifier.fillMaxWidth(),
        enabled = draft.isNotBlank(),
    )
}

@Composable
private fun EquationsPane(
    board: PlaygroundBoard,
    label: String,
    body: String,
    onLabel: (String) -> Unit,
    onBody: (String) -> Unit,
    onAdd: () -> Unit,
    onDelete: (String) -> Unit,
) {
    val c = SymposiumTheme.colors
    Text("Notebook · equations", style = Type.label, color = c.mutedText)
    Spacer(Modifier.height(4.dp))
    Text(
        "Equations are stored as plain text, exactly as you type them.",
        style = Type.small,
        color = c.mutedText,
    )
    Spacer(Modifier.height(10.dp))
    if (board.equations.isEmpty()) {
        GlassEmptyState(
            title = "No equations yet.",
            body = "Add one below, for example E = mc².",
        )
    } else {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            board.equations.forEach { eq: NotebookEquation ->
                GlassTile(
                    modifier = Modifier.fillMaxWidth(),
                    shape = GlassRadii.smallCard,
                    quiet = true,
                    contentPadding = androidx.compose.foundation.layout.PaddingValues(start = 12.dp, top = 8.dp, bottom = 8.dp, end = 4.dp),
                    elevated = false,
                    edgeLine = false,
                ) {
                    Row(verticalAlignment = Alignment.Top) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                eq.label,
                                style = Type.bodyStrong,
                                color = c.text,
                                maxLines = 2,
                                overflow = TextOverflow.Ellipsis,
                            )
                            Spacer(Modifier.height(3.dp))
                            Text(
                                eq.body,
                                style = Type.small.copy(
                                    fontFamily = FontFamily.Monospace,
                                    fontSize = 13.sp,
                                ),
                                color = c.accent,
                            )
                        }
                        RoundIconButton(
                            icon = Icons.Rounded.Close,
                            contentDescription = "Delete equation",
                            onClick = { onDelete(eq.id) },
                            size = 32.dp,
                        )
                    }
                }
            }
        }
    }
    Spacer(Modifier.height(10.dp))
    GlassTextField(
        label = "Label",
        value = label,
        onValueChange = onLabel,
        placeholder = "Label",
    )
    Spacer(Modifier.height(8.dp))
    GlassTextField(
        label = "Equation",
        value = body,
        onValueChange = onBody,
        placeholder = "Equation in plain text",
        singleLine = false,
        minHeight = 64.dp,
    )
    Spacer(Modifier.height(8.dp))
    PrimaryButton(
        text = "Add equation",
        onClick = onAdd,
        modifier = Modifier.fillMaxWidth(),
        enabled = label.isNotBlank() && body.isNotBlank(),
    )
}

@Composable
private fun ChecklistPane(
    board: PlaygroundBoard,
    stats: PlaygroundStats,
    draft: String,
    onDraft: (String) -> Unit,
    onAdd: () -> Unit,
    onToggle: (String) -> Unit,
    onDelete: (String) -> Unit,
) {
    val c = SymposiumTheme.colors
    val total = stats.open + stats.done
    val percent = if (total == 0) 0 else (stats.done * 100) / total
    Text("Notebook · checklist", style = Type.label, color = c.mutedText)
    Spacer(Modifier.height(8.dp))
    Text(
        "${stats.done} of $total done. Completed ticks and the ring use the accent colour.",
        style = Type.small,
        color = c.mutedText,
    )
    Spacer(Modifier.height(8.dp))
    ProgressBar(percent = percent, modifier = Modifier.fillMaxWidth())
    Spacer(Modifier.height(12.dp))
    if (board.checklist.isEmpty()) {
        GlassEmptyState(
            title = "Nothing to check yet.",
            body = "Add a first step below and tick it when it is done.",
        )
    } else {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            board.checklist.forEach { item: ChecklistItem ->
                GlassTile(
                    modifier = Modifier.fillMaxWidth(),
                    shape = GlassRadii.smallCard,
                    quiet = true,
                    contentPadding = androidx.compose.foundation.layout.PaddingValues(4.dp),
                    elevated = false,
                    edgeLine = false,
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        RoundIconButton(
                            icon = if (item.done) Icons.Rounded.CheckCircle else Icons.Rounded.RadioButtonUnchecked,
                            contentDescription = if (item.done) "Mark as not done" else "Mark as done",
                            onClick = { onToggle(item.id) },
                            size = 38.dp,
                            tint = if (item.done) c.accent else c.mutedText,
                        )
                        Spacer(Modifier.width(8.dp))
                        Text(
                            item.text,
                            style = Type.small,
                            color = if (item.done) c.mutedText else c.text,
                            textDecoration = if (item.done) TextDecoration.LineThrough else null,
                            modifier = Modifier.weight(1f),
                        )
                        RoundIconButton(
                            icon = Icons.Rounded.Close,
                            contentDescription = "Delete item",
                            onClick = { onDelete(item.id) },
                            size = 32.dp,
                        )
                    }
                }
            }
        }
    }
    Spacer(Modifier.height(10.dp))
    GlassTextField(
        label = "New checklist item",
        value = draft,
        onValueChange = onDraft,
        placeholder = "Add a checklist item…",
        keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences),
    )
    Spacer(Modifier.height(8.dp))
    PrimaryButton(
        text = "Add item",
        onClick = onAdd,
        modifier = Modifier.fillMaxWidth(),
        enabled = draft.isNotBlank(),
    )
}
