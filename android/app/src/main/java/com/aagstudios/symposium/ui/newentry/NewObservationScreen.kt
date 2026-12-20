package com.aagstudios.symposium.ui.newentry

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import com.aagstudios.symposium.domain.Validation
import com.aagstudios.symposium.ui.SymposiumRootViewModel
import com.aagstudios.symposium.ui.collectAsStateSafe
import com.aagstudios.symposium.ui.components.GlassSurface
import com.aagstudios.symposium.ui.components.MessageBanner
import com.aagstudios.symposium.ui.components.PrimaryButton
import com.aagstudios.symposium.ui.components.ProgressBar
import com.aagstudios.symposium.ui.components.ScreenHeader
import com.aagstudios.symposium.ui.components.GlassTextField
import com.aagstudios.symposium.ui.components.rememberPageMetrics
import com.aagstudios.symposium.ui.theme.SymposiumTheme
import com.aagstudios.symposium.ui.theme.Type
import com.aagstudios.symposium.work.JobStatus
import com.aagstudios.symposium.work.ObservationJob

@Composable
fun NewObservationScreen(vm: SymposiumRootViewModel) {
    val state by vm.state.collectAsStateSafe()
    val c = SymposiumTheme.colors
    val metrics = rememberPageMetrics()
    val job = state.job
    val running = job?.status == JobStatus.RUNNING
    var title by remember { mutableStateOf("") }
    var note by remember { mutableStateOf("") }
    var relatedRaw by remember { mutableStateOf("") }
    var titleError by remember { mutableStateOf<String?>(null) }
    var noteError by remember { mutableStateOf<String?>(null) }

    fun submit() {
        titleError = Validation.title(title)
        noteError = Validation.note(note)
        if (titleError != null || noteError != null) return
        val related = relatedRaw.split("\n", ",").map { it.trim() }.filter { it.isNotEmpty() }
        vm.startObservation(title, note, related)
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .imePadding()
            .padding(horizontal = metrics.padding, vertical = 14.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Column(modifier = Modifier.widthIn(max = if (metrics.wide) 840.dp else 720.dp).fillMaxWidth()) {
            ScreenHeader(
                title = "New observation",
                subtitle = "One click writes Stage 1 and saves hidden Stage 2",
                onBack = { if (!running) vm.back() },
            )
            Spacer(Modifier.height(16.dp))

            if (job != null) {
                ActiveJobPanel(job, onRetry = { submit() }, onDismiss = { vm.dismissJob() })
                Spacer(Modifier.height(14.dp))
            }

            GlassSurface(modifier = Modifier.fillMaxWidth(), strong = true) {
                GlassTextField(
                    label = "TITLE",
                    value = title,
                    onValueChange = { title = it; titleError = null },
                    placeholder = "What are you observing?",
                    error = titleError,
                    enabled = !running,
                )
                Spacer(Modifier.height(14.dp))
                GlassTextField(
                    label = "YOUR NOTE (OPTIONAL)",
                    value = note,
                    onValueChange = { note = it; noteError = null },
                    placeholder = "What made you notice this? Any context helps.",
                    error = noteError,
                    helper = "${note.trim().length} / ${Validation.MAX_NOTE}",
                    singleLine = false,
                    minHeight = 120.dp,
                    enabled = !running,
                )
                Spacer(Modifier.height(14.dp))
                GlassTextField(
                    label = "RELATED TITLES (OPTIONAL)",
                    value = relatedRaw,
                    onValueChange = { relatedRaw = it },
                    placeholder = "One title per line or comma separated",
                    helper = "Names of entries that connect to this one.",
                    singleLine = false,
                    minHeight = 72.dp,
                    enabled = !running,
                )
            }

            Spacer(Modifier.height(16.dp))
            PrimaryButton(
                text = if (running) "Generating…" else "Generate observation",
                icon = Icons.Rounded.AutoAwesome,
                onClick = { submit() },
                loading = running,
                enabled = !running,
                modifier = Modifier.fillMaxWidth(),
            )
            Spacer(Modifier.height(10.dp))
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
            Spacer(Modifier.height(24.dp))
        }
    }
}

@Composable
private fun ActiveJobPanel(job: ObservationJob, onRetry: () -> Unit, onDismiss: () -> Unit) {
    val c = SymposiumTheme.colors
    GlassSurface(modifier = Modifier.fillMaxWidth(), strong = true) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(
                when (job.status) {
                    JobStatus.RUNNING -> "Working on it"
                    JobStatus.SUCCEEDED -> "Saved"
                    JobStatus.FAILED -> "Generation stopped"
                },
                style = Type.label,
                color = when (job.status) {
                    JobStatus.FAILED -> c.errorText
                    else -> c.accent
                },
                modifier = Modifier.weight(1f),
            )
            Text("${job.percent}%", style = Type.small, color = c.text)
        }
        Spacer(Modifier.height(6.dp))
        Text(job.title, style = Type.title, color = c.text)
        Spacer(Modifier.height(12.dp))
        ProgressBar(percent = job.percent)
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
                PrimaryButton(
                    text = "Try again",
                    onClick = onRetry,
                    modifier = Modifier.weight(1f),
                )
                com.aagstudios.symposium.ui.components.GhostButton(
                    text = "Dismiss",
                    onClick = onDismiss,
                    modifier = Modifier.weight(1f),
                )
            }
        }
    }
}
