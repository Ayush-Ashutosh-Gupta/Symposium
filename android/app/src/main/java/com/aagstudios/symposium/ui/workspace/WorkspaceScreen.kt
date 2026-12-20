package com.aagstudios.symposium.ui.workspace

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Hub
import androidx.compose.material.icons.rounded.Palette
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.School
import androidx.compose.material.icons.rounded.SupportAgent
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.aagstudios.symposium.core.Dates
import com.aagstudios.symposium.data.EntitySummary
import com.aagstudios.symposium.data.EntityTypes
import com.aagstudios.symposium.domain.FlowResult
import com.aagstudios.symposium.ui.RootScreen
import com.aagstudios.symposium.ui.SymposiumRootViewModel
import com.aagstudios.symposium.ui.collectAsStateSafe
import com.aagstudios.symposium.ui.components.GhostButton
import com.aagstudios.symposium.ui.components.GlassSurface
import com.aagstudios.symposium.ui.components.MessageBanner
import com.aagstudios.symposium.ui.components.Pill
import com.aagstudios.symposium.ui.components.PrimaryButton
import com.aagstudios.symposium.ui.components.ProgressBar
import com.aagstudios.symposium.ui.components.RoundIconButton
import com.aagstudios.symposium.ui.profile.ProfileOverlay
import com.aagstudios.symposium.ui.profile.ThemePickerOverlay
import com.aagstudios.symposium.ui.theme.SymposiumTheme
import com.aagstudios.symposium.ui.theme.Type
import com.aagstudios.symposium.ui.theme.entityColorFor
import com.aagstudios.symposium.work.JobStatus
import com.aagstudios.symposium.work.ObservationJob
import kotlinx.coroutines.launch

@Composable
fun WorkspaceScreen(vm: SymposiumRootViewModel) {
    val state by vm.state.collectAsStateSafe()
    val c = SymposiumTheme.colors
    val scope = rememberCoroutineScope()
    val session = state.session ?: return
    var entities by remember { mutableStateOf<List<EntitySummary>>(emptyList()) }
    var loaded by remember { mutableStateOf(false) }
    var loading by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    var search by remember { mutableStateOf("") }
    var filter by remember { mutableStateOf<String?>(null) }
    var profileOpen by remember { mutableStateOf(false) }
    var themeOpen by remember { mutableStateOf(false) }
    var refreshTick by remember { mutableIntStateOf(0) }

    suspend fun load() {
        loading = true
        error = null
        when (val result = vm.supabase().listEntities(session.user.id)) {
            is FlowResult.Ok -> {
                entities = result.data
                loaded = true
            }
            is FlowResult.Fail -> error = result.message
        }
        loading = false
    }

    LaunchedEffect(session.user.id, refreshTick) { load() }

    val now = state.job
    LaunchedEffect(now?.status, now?.id, now?.entityId) {
        if (now != null && now.status == JobStatus.SUCCEEDED) refreshTick++
    }

    val visible = remember(entities, search, filter) {
        val query = search.trim().lowercase()
        entities.filter { item ->
            (filter == null || item.entityType == filter) &&
                (query.isEmpty() || item.title.lowercase().contains(query) ||
                    (item.summary?.lowercase()?.contains(query) == true))
        }
    }

    Box(modifier = Modifier.fillMaxSize()) {
        Column(modifier = Modifier.fillMaxSize()) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 20.dp, vertical = 14.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text("Workspace", style = Type.display, color = c.text)
                    val name = session.user.displayName.trim()
                    Text(
                        if (name.isNotEmpty()) "Welcome back, $name" else "Your observations and research",
                        style = Type.small,
                        color = c.mutedText,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
                RoundIconButton(
                    icon = Icons.Rounded.Hub,
                    contentDescription = "Playground",
                    onClick = { vm.navigate(RootScreen.Playground) },
                )
                Spacer(Modifier.width(10.dp))
                RoundIconButton(
                    icon = Icons.Rounded.Palette,
                    contentDescription = "Theme",
                    onClick = { themeOpen = true },
                )
                Spacer(Modifier.width(10.dp))
                RoundIconButton(
                    icon = Icons.Rounded.Person,
                    contentDescription = "Profile",
                    onClick = { profileOpen = true },
                )
            }

            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(start = 18.dp, end = 18.dp, top = 4.dp, bottom = 110.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                if (now != null) {
                    item(key = "job-${now.id}-${now.status}") {
                        JobCard(
                            job = now,
                            onRetry = { vm.startObservation(now.title, now.note, now.relatedTitles) },
                            onDismiss = { vm.dismissJob() },
                        )
                    }
                }

                item(key = "assist") {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        GhostButton(
                            text = "Study guide",
                            icon = Icons.Rounded.School,
                            onClick = { vm.navigate(RootScreen.Guide) },
                            modifier = Modifier.weight(1f),
                        )
                        GhostButton(
                            text = "Helper",
                            icon = Icons.Rounded.SupportAgent,
                            onClick = { vm.navigate(RootScreen.Helper) },
                            modifier = Modifier.weight(1f),
                        )
                    }
                }

                item(key = "search") {
                    GlassSurface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(16.dp),
                        contentPadding = PaddingValues(horizontal = 14.dp, vertical = 4.dp),
                    ) {
                        com.aagstudios.symposium.ui.components.GlassTextField(
                            label = "",
                            value = search,
                            onValueChange = { search = it },
                            placeholder = "Search by title or summary",
                            singleLine = true,
                        )
                    }
                }

                item(key = "filters") {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        FilterChip("All", filter == null) { filter = null }
                        for (type in EntityTypes.all) {
                            FilterChip(EntityTypes.pluralLabel(type), filter == type) { filter = type }
                        }
                    }
                }

                if (error != null) {
                    item(key = "error") {
                        MessageBanner(
                            message = error,
                            onRetry = { refreshTick++ },
                        )
                    }
                }

                if (!loaded && loading) {
                    item(key = "loading") {
                        GlassSurface(modifier = Modifier.fillMaxWidth()) {
                            Text("Loading your workspace…", style = Type.body, color = c.mutedText)
                            Spacer(Modifier.height(12.dp))
                            ProgressBar(percent = 45)
                        }
                    }
                }

                if (loaded && visible.isEmpty()) {
                    item(key = "empty") {
                        GlassSurface(modifier = Modifier.fillMaxWidth(), strong = true) {
                            Text(
                                if (entities.isEmpty()) "No entries yet" else "Nothing matches this view",
                                style = Type.title,
                                color = c.text,
                            )
                            Spacer(Modifier.height(6.dp))
                            Text(
                                if (entities.isEmpty()) {
                                    "Start with one observation. The app writes Stage 1, saves a hidden Stage 2, and keeps both in your workspace."
                                } else {
                                    "Try another search or filter."
                                },
                                style = Type.body,
                                color = c.mutedText,
                            )
                        }
                    }
                }

                items(visible, key = { it.id }) { entity ->
                    EntityCard(entity) { vm.navigate(RootScreen.Detail(entity.id)) }
                }
            }
        }

        PrimaryButton(
            text = "New observation",
            icon = Icons.Rounded.Add,
            enabled = now?.status != JobStatus.RUNNING,
            onClick = { vm.navigate(RootScreen.NewObservation) },
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .padding(horizontal = 22.dp, vertical = 18.dp)
                .fillMaxWidth(),
        )
    }

    if (profileOpen) {
        ProfileOverlay(
            vm = vm,
            onClose = { profileOpen = false },
            onOpenSetup = {
                profileOpen = false
                vm.navigate(RootScreen.Setup)
            },
        )
    }
    if (themeOpen) {
        ThemePickerOverlay(
            currentId = state.themeId,
            onPick = { vm.setTheme(it) },
            onClose = { themeOpen = false },
        )
    }
}

@Composable
private fun FilterChip(text: String, selected: Boolean, onClick: () -> Unit) {
    val c = SymposiumTheme.colors
    val shape = RoundedCornerShape(100.dp)
    Box(
        modifier = Modifier
            .clip(shape)
            .background(if (selected) c.accent.copy(alpha = 0.2f) else Color.Transparent, shape)
            .border(1.dp, if (selected) c.accent.copy(alpha = 0.6f) else c.border, shape)
            .clickable(onClick = onClick)
            .padding(horizontal = 14.dp, vertical = 8.dp),
    ) {
        Text(
            text,
            style = Type.small,
            color = if (selected) c.text else c.mutedText,
            maxLines = 1,
        )
    }
}

@Composable
private fun EntityCard(entity: EntitySummary, onClick: () -> Unit) {
    val c = SymposiumTheme.colors
    val typeColor = entityColorFor(c, entity.entityType)
    GlassSurface(
        modifier = Modifier
            .fillMaxWidth()
            .clip(com.aagstudios.symposium.ui.components.GlassShape)
            .clickable(onClick = onClick),
    ) {
        Row(verticalAlignment = Alignment.Top) {
            Box(
                modifier = Modifier
                    .padding(top = 6.dp)
                    .size(10.dp)
                    .clip(CircleShape)
                    .background(typeColor),
            )
            Spacer(Modifier.width(12.dp))
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    entity.title,
                    style = Type.title.copy(fontSize = Type.bodyStrong.fontSize),
                    color = c.text,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                )
                if (!entity.summary.isNullOrBlank()) {
                    Spacer(Modifier.height(4.dp))
                    Text(
                        entity.summary.orEmpty(),
                        style = Type.small,
                        color = c.mutedText,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
                Spacer(Modifier.height(10.dp))
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Text(Dates.shortLabel(entity.createdAt), style = Type.small, color = c.mutedText)
                    Pill(EntityTypes.label(entity.entityType), color = typeColor, filled = true)
                    val revealed = !entity.revealedAt.isNullOrBlank()
                    if (revealed) {
                        Pill("Stage 2 revealed", color = c.accent, filled = true)
                    } else if (entity.hasStage2) {
                        Pill("Stage 2 hidden", color = c.mutedText)
                    }
                }
            }
        }
    }
}

@Composable
private fun JobCard(job: ObservationJob, onRetry: () -> Unit, onDismiss: () -> Unit) {
    val c = SymposiumTheme.colors
    GlassSurface(modifier = Modifier.fillMaxWidth(), strong = true) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    when (job.status) {
                        JobStatus.RUNNING -> "Generating"
                        JobStatus.SUCCEEDED -> "Generated"
                        JobStatus.FAILED -> "Generation stopped"
                    },
                    style = Type.label,
                    color = if (job.status == JobStatus.FAILED) Color(0xFFF0A0A0) else c.accent,
                )
                Spacer(Modifier.height(4.dp))
                Text(job.title, style = Type.title, color = c.text, maxLines = 2, overflow = TextOverflow.Ellipsis)
            }
            if (job.status != JobStatus.RUNNING) {
                RoundIconButton(
                    icon = Icons.Rounded.Close,
                    contentDescription = "Dismiss",
                    onClick = onDismiss,
                    size = 36.dp,
                )
            }
        }
        Spacer(Modifier.height(12.dp))
        ProgressBar(percent = job.percent)
        Spacer(Modifier.height(8.dp))
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(job.label, style = Type.small, color = c.mutedText, modifier = Modifier.weight(1f))
            Text("${job.percent}%", style = Type.small, color = c.text)
        }
        if (job.status == JobStatus.RUNNING) {
            Spacer(Modifier.height(6.dp))
            Text(
                job.retryMessage ?: "You can close the app. Generation continues in the background.",
                style = Type.small,
                color = if (job.retryMessage != null) c.accent else c.mutedText,
            )
            Spacer(Modifier.height(4.dp))
            Text(
                "Keep the app open or leave it. Stage 1 and hidden Stage 2 are saved as soon as they finish.",
                style = Type.small,
                color = c.mutedText,
            )
        }
        if (job.status == JobStatus.FAILED) {
            if (!job.error.isNullOrBlank()) {
                Spacer(Modifier.height(8.dp))
                Text(job.error, style = Type.small, color = Color(0xFFF0A0A0))
            }
            Spacer(Modifier.height(12.dp))
            PrimaryButton(
                text = "Try again",
                onClick = onRetry,
                modifier = Modifier.fillMaxWidth(),
            )
        }
    }
}
