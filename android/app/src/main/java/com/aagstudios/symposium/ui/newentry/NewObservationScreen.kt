package com.aagstudios.symposium.ui.newentry

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.activity.compose.BackHandler
import androidx.compose.material.icons.Icons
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
import androidx.compose.ui.unit.dp
import com.aagstudios.symposium.data.EntityTypes
import com.aagstudios.symposium.domain.EntityContent
import com.aagstudios.symposium.domain.FlowResult
import com.aagstudios.symposium.domain.GuestMode
import com.aagstudios.symposium.domain.Validation
import com.aagstudios.symposium.ui.SymposiumRootViewModel
import com.aagstudios.symposium.ui.collectAsStateSafe
import com.aagstudios.symposium.ui.components.GlassButton
import com.aagstudios.symposium.ui.components.GlassButtonVariant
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
            GlassTopBar(
                eyebrow = "NEW ENTRY",
                title = "New observation",
                subtitle = if (guest) {
                    "Saved on this device without AI"
                } else {
                    "One click writes Stage 1 and saves hidden Stage 2"
                },
                onBack = { if (!busy) vm.back() },
            )
            Spacer(Modifier.height(16.dp))

            if (guest) {
                MessageBanner(message = GuestMode.AI_ACCOUNT_NOTE, isError = false)
                Spacer(Modifier.height(12.dp))
            }
            MessageBanner(message = saveError)
            if (saveError != null) Spacer(Modifier.height(12.dp))

            if (job != null) {
                ActiveJobPanel(job, onRetry = { submit() }, onDismiss = { vm.dismissJob() })
                Spacer(Modifier.height(14.dp))
            }

            GlassTile(modifier = Modifier.fillMaxWidth(), strong = true) {
                GlassSectionHeader(
                    eyebrow = if (guest) "LOCAL OBSERVATION" else "OBSERVATION NOTES",
                    title = "What are you noticing?",
                    subtitle = "Give it a clear title. Add context now so future review has more to work with.",
                )
                Spacer(Modifier.height(14.dp))
                GlassTextField(
                    label = "TITLE",
                    value = title,
                    onValueChange = { title = it; titleError = null },
                    placeholder = "What are you observing?",
                    error = titleError,
                    enabled = !busy,
                )
                Spacer(Modifier.height(14.dp))
                GlassTextField(
                    label = if (guest) "YOUR OBSERVATION NOTE" else "YOUR NOTE (OPTIONAL)",
                    value = note,
                    onValueChange = { note = it; noteError = null },
                    placeholder = "What made you notice this? Any context helps.",
                    error = noteError,
                    helper = "${note.trim().length} / ${Validation.MAX_NOTE}",
                    singleLine = false,
                    minHeight = 120.dp,
                    enabled = !busy,
                )
                if (!guest) {
                    Spacer(Modifier.height(14.dp))
                    GlassTextField(
                        label = "RELATED TITLES (OPTIONAL)",
                        value = relatedRaw,
                        onValueChange = { relatedRaw = it },
                        placeholder = "One title per line or comma separated",
                        helper = "Names of entries that connect to this one.",
                        singleLine = false,
                        minHeight = 72.dp,
                        enabled = !busy,
                    )
                }
            }

            Spacer(Modifier.height(16.dp))
            GlassButton(
                text = when {
                    running -> "Generating…"
                    saveBusy -> "Saving…"
                    guest -> "Save observation locally"
                    else -> "Generate observation"
                },
                icon = if (guest) Icons.Rounded.Add else Icons.Rounded.AutoAwesome,
                onClick = { submit() },
                loading = busy,
                enabled = !busy,
                variant = GlassButtonVariant.PRIMARY,
                modifier = Modifier.fillMaxWidth(),
            )
            Spacer(Modifier.height(10.dp))
            if (guest) {
                Text(
                    "Guest observations are saved on this device only. Sign in to use Symposium-AI generation and keep entries in your account.",
                    style = Type.small,
                    color = c.mutedText,
                )
            } else {
                Text(
                    "Symposium-AI drafts the hook, central question, questions, initial understanding and reasons to investigate. A hidden Stage 2 is saved for later review.",
                    style = Type.small,
                    color = c.mutedText,
                )
                Spacer(Modifier.height(8.dp))
                Text(
                    "One click runs the whole flow with automatic retry. If a request gets no reply for about 20 seconds, it retries up to 3 times.",
                    style = Type.small,
                    color = c.mutedText,
                )
            }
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
