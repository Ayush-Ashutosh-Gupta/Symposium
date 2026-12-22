package com.aagstudios.symposium.ui.newentry

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.activity.compose.BackHandler
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Palette
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.foundation.clickable
import androidx.compose.foundation.border
import com.aagstudios.symposium.ui.components.GlassButtonVariant
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.background
import com.aagstudios.symposium.ui.theme.GlassRadii
import androidx.compose.ui.draw.clip
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Box
import androidx.compose.ui.unit.dp
import com.aagstudios.symposium.data.EntityTypes
import com.aagstudios.symposium.domain.EntityContent
import com.aagstudios.symposium.domain.FlowResult
import com.aagstudios.symposium.domain.GuestMode
import com.aagstudios.symposium.domain.Validation
import com.aagstudios.symposium.ui.RootScreen
import com.aagstudios.symposium.ui.SymposiumRootViewModel
import com.aagstudios.symposium.ui.collectAsStateSafe
import com.aagstudios.symposium.ui.components.GlassButton
import com.aagstudios.symposium.ui.components.GlassCard
import com.aagstudios.symposium.ui.components.GlassIconButton
import com.aagstudios.symposium.ui.components.GlassButton
import com.aagstudios.symposium.ui.components.GlassCard
import com.aagstudios.symposium.ui.components.GlassTile
import com.aagstudios.symposium.ui.components.GlassDialog
import com.aagstudios.symposium.ui.components.GlassProgressBar
import com.aagstudios.symposium.ui.components.GlassSectionHeader
import com.aagstudios.symposium.ui.components.GlassTextField
import com.aagstudios.symposium.ui.components.GlassTopBar
import com.aagstudios.symposium.ui.components.MessageBanner
import com.aagstudios.symposium.ui.components.rememberPageMetrics
import com.aagstudios.symposium.ui.theme.SymposiumTheme
import com.aagstudios.symposium.ui.theme.Type
import com.aagstudios.symposium.work.JobStatus
import com.aagstudios.symposium.work.ObservationJob
import kotlinx.coroutines.launch

@Composable
fun NewObservationScreen(vm: SymposiumRootViewModel) {
    val state by vm.state.collectAsStateSafe()
    val c = SymposiumTheme.colors
    val metrics = rememberPageMetrics()
    val guest = state.guest
    val scope = rememberCoroutineScope()
    val job = if (guest) null else state.job
    val running = job?.status == JobStatus.RUNNING
    var type by remember { mutableStateOf("observation") }
    var title by remember { mutableStateOf("") }
    var note by remember { mutableStateOf("") }
    var relatedRaw by remember { mutableStateOf("") }
    var titleError by remember { mutableStateOf<String?>(null) }
    var noteError by remember { mutableStateOf<String?>(null) }
    var saveBusy by remember { mutableStateOf(false) }
    var saveError by remember { mutableStateOf<String?>(null) }
    var discardOpen by remember { mutableStateOf(false) }
    val busy = running || saveBusy
    val hasUnsaved = title.isNotBlank() || note.isNotBlank() || relatedRaw.isNotBlank()

    BackHandler(enabled = hasUnsaved && !busy) { discardOpen = true }

    fun saveGuest() {
        if (saveBusy) return
        saveBusy = true
        saveError = null
        scope.launch {
            val cleanNote = note.trim().take(Validation.MAX_NOTE)
            val result = vm.workspace().createEntity(
                userId = GuestMode.USER_ID,
                workspaceId = GuestMode.WORKSPACE_ID,
                entityType = EntityTypes.OBSERVATION,
                title = title.trim(),
                summary = cleanNote.ifEmpty { null },
                content = EntityContent.localObservation(cleanNote),
            )
            when (result) {
                is FlowResult.Ok -> vm.openEntity(result.data.id)
                is FlowResult.Fail -> saveError = result.message
            }
            saveBusy = false
        }
    }

    fun submit() {
        if (busy) return
        titleError = Validation.title(title)
        noteError = Validation.note(note)
        if (titleError != null || noteError != null) return
        if (guest) {
            saveGuest()
            return
        }
        val related = relatedRaw.split("\n", ",").map { it.trim() }.filter { it.isNotEmpty() }
        vm.startObservation(title, note, related)
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = metrics.padding, vertical = 14.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Column(modifier = Modifier.widthIn(max = if (metrics.wide) 840.dp else 720.dp).fillMaxWidth()) {
            // Top bar matching workspace
            GlassCard(
                modifier = Modifier.fillMaxWidth(),
                shape = GlassRadii.smallCard,
                strong = true,
                contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
            ) {
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text("Symposium", style = Type.title, color = c.text)
                    GlassIconButton(icon = Icons.Rounded.Palette, contentDescription = "Theme", onClick = { vm.navigate(RootScreen.ThemePicker) })
                    listOf("Home", "Workspace", "Playground", "Profile", "Settings", "Setup").forEachIndexed { index, label ->
                        val selected = index == 1
                        Box(
                            modifier = Modifier
                                .clip(GlassRadii.pill)
                                .background(if (selected) c.glassHighlight.copy(alpha = (c.glassHighlight.alpha + 0.18f).coerceAtMost(1f)) else c.glassTint.copy(alpha = 0.4f), GlassRadii.pill)
                                .border(1.dp, if (selected) c.borderStrong else c.border, GlassRadii.pill)
                                .clickable { }
                                .padding(horizontal = 8.dp, vertical = 4.dp),
                        ) {
                            Text(label, style = Type.small, color = if (selected) c.text else c.text.copy(alpha = 0.78f), maxLines = 1, softWrap = false)
                        }
                    }
                }
            }
            Spacer(Modifier.height(14.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text("Capture", style = Type.title, color = c.text)
                Text("NEW ENTRY", style = Type.label, color = c.mutedText)
            }
            Spacer(Modifier.height(6.dp))
            Text(
                "Write a title and a note. Attach files if you have them. One click makes the whole Observation.",
                style = Type.small,
                color = c.mutedText,
            )
            Spacer(Modifier.height(14.dp))

            // Type chips
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                listOf("observation" to "Observation", "self_observation" to "Self-observation", "connection" to "Connection", "self_string" to "Self-string").forEach { (key, label) ->
                    val selected = type == key
                    Box(
                        modifier = Modifier
                            .clip(GlassRadii.pill)
                            .background(if (selected) c.glassHighlight.copy(alpha = (c.glassHighlight.alpha + 0.18f).coerceAtMost(1f)) else c.glassTint.copy(alpha = 0.4f), GlassRadii.pill)
                            .border(1.dp, if (selected) c.borderStrong else c.border, GlassRadii.pill)
                            .clickable { type = key }
                            .padding(horizontal = 10.dp, vertical = 6.dp),
                    ) {
                        Text(label, style = Type.small, color = if (selected) c.text else c.text.copy(alpha = 0.78f), maxLines = 1, softWrap = false)
                    }
                }
            }
            Spacer(Modifier.height(16.dp))

            GlassTile(modifier = Modifier.fillMaxWidth(), strong = true) {
                Text("TITLE", style = Type.label, color = c.mutedText)
                Spacer(Modifier.height(6.dp))
                GlassTextField(
                    label = "",
                    value = title,
                    onValueChange = { title = it; titleError = null },
                    placeholder = "What are you observing?",
                    error = titleError,
                    enabled = !busy,
                )
                Spacer(Modifier.height(14.dp))
                Text("NOTE (OPTIONAL)", style = Type.label, color = c.mutedText)
                Spacer(Modifier.height(6.dp))
                GlassTextField(
                    label = "",
                    value = note,
                    onValueChange = { note = it; noteError = null },
                    placeholder = "What made you notice this? Any context helps.",
                    error = noteError,
                    helper = "${note.trim().length}/2000 · stored as plain text in your workspace",
                    singleLine = false,
                    minHeight = 120.dp,
                    enabled = !busy,
                )
                Spacer(Modifier.height(14.dp))
                Text("ATTACHMENTS (OPTIONAL)", style = Type.label, color = c.mutedText)
                Spacer(Modifier.height(6.dp))
                GlassCard(
                    modifier = Modifier.fillMaxWidth(),
                    shape = GlassRadii.card,
                    quiet = true,
                    contentPadding = PaddingValues(horizontal = 18.dp, vertical = 24.dp),
                ) {
                    Column(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalAlignment = Alignment.CenterHorizontally,
                    ) {
                        Text("Drag files here, or tap to pick", style = Type.body, color = c.text)
                        Spacer(Modifier.height(4.dp))
                        Text(
                            "Images, PDF, audio and text. Up to 6 files, 4 MB each.",
                            style = Type.small,
                            color = c.mutedText,
                        )
                    }
                }
                Spacer(Modifier.height(14.dp))
                // Generate switch
                GlassCard(
                    modifier = Modifier.fillMaxWidth(),
                    shape = GlassRadii.card,
                    quiet = true,
                    contentPadding = PaddingValues(horizontal = 14.dp, vertical = 12.dp),
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text("Generate the whole Observation with AI", style = Type.body, color = c.text)
                            Spacer(Modifier.height(2.dp))
                            Text(
                                "One step makes Stage 1 and Stage 2, plus tags, a summary, links to related entries and a suggested Self-String. Stage 2 stays hidden until you reveal it.",
                                style = Type.small,
                                color = c.mutedText,
                            )
                        }
                        Spacer(Modifier.width(10.dp))
                        Box(
                            modifier = Modifier
                                .size(width = 44.dp, height = 24.dp)
                                .clip(GlassRadii.pill)
                                .background(c.glassHighlight, GlassRadii.pill)
                                .border(1.dp, c.border, GlassRadii.pill),
                        )
                    }
                }
            }

            Spacer(Modifier.height(16.dp))
            GlassButton(
                text = "Create + generate",
                onClick = { submit() },
                loading = busy,
                enabled = !busy,
                variant = GlassButtonVariant.PRIMARY,
                modifier = Modifier.fillMaxWidth(),
            )
            Spacer(Modifier.height(24.dp))
        }
    }

    if (discardOpen) {
        GlassDialog(onDismissRequest = { discardOpen = false }) {
            GlassSectionHeader(eyebrow = "DISCARD ENTRY", title = "Leave without saving?")
            Spacer(Modifier.height(8.dp))
            Text(
                "Your title, note and related titles will be lost.",
                style = Type.small,
                color = c.mutedText,
            )
            Spacer(Modifier.height(16.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                GlassButton(
                    text = "Keep editing",
                    onClick = { discardOpen = false },
                    variant = GlassButtonVariant.SECONDARY,
                    modifier = Modifier.weight(1f),
                )
                GlassButton(
                    text = "Discard",
                    onClick = {
                        discardOpen = false
                        vm.back()
                    },
                    variant = GlassButtonVariant.GHOST,
                    modifier = Modifier.weight(1f),
                )
            }
        }
    }
}

@Composable
private fun ActiveJobPanel(job: ObservationJob, onRetry: () -> Unit, onDismiss: () -> Unit) {
    val c = SymposiumTheme.colors
    GlassTile(modifier = Modifier.fillMaxWidth(), strong = true) {
        GlassSectionHeader(
            eyebrow = when (job.status) {
                JobStatus.RUNNING -> "WORKING ON IT"
                JobStatus.SUCCEEDED -> "SAVED"
                JobStatus.FAILED -> "GENERATION STOPPED"
            },
            title = job.title,
            modifier = Modifier.fillMaxWidth(),
            trailing = {
                Text("${job.percent}%", style = Type.small, color = c.text)
            },
        )
        Spacer(Modifier.height(12.dp))
        GlassProgressBar(percent = job.percent)
        Spacer(Modifier.height(8.dp))
        Text(job.label, style = Type.small, color = c.text)
        if (job.status == JobStatus.RUNNING) {
            if (!job.retryMessage.isNullOrBlank()) {
                Spacer(Modifier.height(4.dp))
                Text(job.retryMessage, style = Type.small, color = c.accent)
            }
            Spacer(Modifier.height(6.dp))
            Text(
                "You can leave this screen or close the app. The flow keeps running in the background and saves to your workspace.",
                style = Type.small,
                color = c.mutedText,
            )
        }
        if (job.status == JobStatus.FAILED) {
            Spacer(Modifier.height(8.dp))
            MessageBanner(message = job.error ?: "Generation could not finish.")
            Spacer(Modifier.height(10.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                GlassButton(
                    text = "Try again",
                    onClick = onRetry,
                    variant = GlassButtonVariant.PRIMARY,
                    modifier = Modifier.weight(1f),
                )
                GlassButton(
                    text = "Dismiss",
                    onClick = onDismiss,
                    variant = GlassButtonVariant.SECONDARY,
                    modifier = Modifier.weight(1f),
                )
            }
        }
    }
}
