package com.aagstudios.symposium.ui.workspace

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.ArrowOutward
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.DeleteOutline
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
import com.aagstudios.symposium.domain.GuestMode
import com.aagstudios.symposium.ui.RootScreen
import com.aagstudios.symposium.ui.SymposiumRootViewModel
import com.aagstudios.symposium.ui.collectAsStateSafe
import com.aagstudios.symposium.ui.components.GhostButton
import com.aagstudios.symposium.ui.components.GlassShape
import com.aagstudios.symposium.ui.components.GlassShapeSmall
import com.aagstudios.symposium.ui.components.GlassSurface
import com.aagstudios.symposium.ui.components.GlassTextField
import com.aagstudios.symposium.ui.components.MessageBanner
import com.aagstudios.symposium.ui.components.Pill
import com.aagstudios.symposium.ui.components.PrimaryButton
import com.aagstudios.symposium.ui.components.ProgressBar
import com.aagstudios.symposium.ui.components.RoundIconButton
import com.aagstudios.symposium.ui.components.rememberPageMetrics
import com.aagstudios.symposium.ui.profile.ProfileOverlay
import com.aagstudios.symposium.ui.profile.ThemePickerOverlay
import com.aagstudios.symposium.ui.theme.SymposiumTheme
import com.aagstudios.symposium.ui.theme.Type
import com.aagstudios.symposium.ui.theme.entityColorFor
import com.aagstudios.symposium.work.JobStatus
import com.aagstudios.symposium.work.ObservationJob
import kotlinx.coroutines.launch

// Short visible labels keep all four tabs in the rail at 390 px, as on the website.
private val TAB_LABELS = listOf("Observations", "Self", "Connections", "Strings")

@Composable
fun WorkspaceScreen(vm: SymposiumRootViewModel) {
    val state by vm.state.collectAsStateSafe()
    val c = SymposiumTheme.colors
    val metrics = rememberPageMetrics()
    val scope = rememberCoroutineScope()
    val guest = state.guest
    val session = state.session
    val userId = if (guest) GuestMode.USER_ID else session?.user?.id
    if (userId.isNullOrBlank()) return
    var entities by remember { mutableStateOf<List<EntitySummary>>(emptyList()) }
    var workspaceName by remember { mutableStateOf("") }
    var displayName by remember { mutableStateOf("") }
    var profileLoaded by remember(userId) { mutableStateOf(false) }
    var loaded by remember { mutableStateOf(false) }
    var loading by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    var actionError by remember { mutableStateOf<String?>(null) }
    var search by remember { mutableStateOf("") }
    var tab by remember { mutableIntStateOf(0) }
    var profileOpen by remember { mutableStateOf(false) }
    var themeOpen by remember { mutableStateOf(false) }
    var pendingDelete by remember { mutableStateOf<EntitySummary?>(null) }
    var deleting by remember { mutableStateOf(false) }
    var refreshTick by remember { mutableIntStateOf(0) }

    suspend fun load() {
        loading = true
        error = null
        val client = vm.workspace()
        when (val result = client.listEntities(userId)) {
            is FlowResult.Ok -> {
                entities = result.data
                loaded = true
            }
            is FlowResult.Fail -> error = result.message
        }
        if (workspaceName.isBlank()) {
            when (val ws = client.ensureWorkspace(userId)) {
                is FlowResult.Ok -> workspaceName = ws.data.name
                is FlowResult.Fail -> {
                    // The list still works; the header falls back to "Your workspace".
                }
            }
        }
        if (!guest && session != null && !profileLoaded) {
            profileLoaded = true
            when (val profile = vm.supabase().getProfile(session.user.id)) {
                is FlowResult.Ok -> displayName = profile.data.displayName
                is FlowResult.Fail -> {
                    // The profile table is optional for the list; keep the sign-in name.
                }
            }
        }
        loading = false
    }

    val dataVersion = state.dataVersion
    LaunchedEffect(userId, refreshTick, dataVersion) { load() }

    val now = if (guest) null else state.job
    LaunchedEffect(now?.status, now?.id, now?.entityId) {
        if (now != null && now.status == JobStatus.SUCCEEDED) refreshTick++
    }

    val activeType = EntityTypes.all.getOrElse(tab) { EntityTypes.OBSERVATION }
    val visible = remember(entities, search, activeType) {
        val query = search.trim().lowercase()
        entities.filter { item ->
            item.entityType == activeType &&
                (query.isEmpty() || item.title.lowercase().contains(query) ||
                    (item.summary?.lowercase()?.contains(query) == true))
        }
    }

    fun deletePending() {
        val target = pendingDelete ?: return
        if (deleting) return
        deleting = true
        actionError = null
        scope.launch {
            when (val res = vm.workspace().deleteEntity(target.id, userId)) {
                is FlowResult.Ok -> {
                    entities = entities.filterNot { it.id == target.id }
                    deleting = false
                    pendingDelete = null
                }
                is FlowResult.Fail -> {
                    deleting = false
                    pendingDelete = null
                    actionError = res.message
                }
            }
        }
    }

    Box(modifier = Modifier.fillMaxSize()) {
        Column(
            modifier = Modifier.fillMaxSize(),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Column(
                modifier = Modifier
                    .weight(1f)
                    .widthIn(max = metrics.maxWidth)
                    .fillMaxWidth()
                    .padding(horizontal = metrics.padding),
            ) {
                WorkspaceHeader(
                    workspaceName = workspaceName,
                    accountLabel = if (guest) GuestMode.EMAIL_LABEL else session?.user?.email.orEmpty(),
                    count = entities.size,
                    onPlayground = { vm.navigate(RootScreen.Playground) },
                    onTheme = { themeOpen = true },
                    onProfile = { profileOpen = true },
                )

                if (guest) {
                    MessageBanner(
                        message = GuestMode.WORKSPACE_NOTE,
                        isError = false,
                        onRetry = { vm.openAccount() },
                        retryLabel = "Sign in",
                        modifier = Modifier.padding(top = 10.dp),
                    )
                }
                if (state.notice != null) {
                    MessageBanner(
                        message = state.notice,
                        isError = false,
                        onRetry = { vm.dismissNotice() },
                        retryLabel = "Dismiss",
                        modifier = Modifier.padding(top = 10.dp),
                    )
                }

                MessageBanner(
                    message = actionError,
                    modifier = Modifier.padding(top = 10.dp),
                )

                if (metrics.wide) {
                    Row(
                        modifier = Modifier
                            .weight(1f)
                            .fillMaxWidth()
                            .padding(top = 14.dp),
                        horizontalArrangement = Arrangement.spacedBy(18.dp),
                    ) {
                        LazyColumn(
                            modifier = Modifier
                                .weight(1.55f)
                                .fillMaxHeight(),
                            contentPadding = PaddingValues(bottom = 32.dp),
                            verticalArrangement = Arrangement.spacedBy(12.dp),
                        ) {
                            workspaceListContent(
                                now = now,
                                vm = vm,
                                search = search,
                                onSearch = { search = it },
                                tab = tab,
                                onTab = { tab = it },
                                activeType = activeType,
                                error = error,
                                onRetry = { refreshTick++ },
                                loaded = loaded,
                                loading = loading,
                                entities = entities,
                                visible = visible,
                                onOpen = { vm.navigate(RootScreen.Detail(it)) },
                                onDelete = { pendingDelete = it },
                            )
                        }
                        Column(
                            modifier = Modifier
                                .weight(1f)
                                .fillMaxHeight()
                                .verticalScroll(rememberScrollState())
                                .padding(bottom = 32.dp),
                            verticalArrangement = Arrangement.spacedBy(14.dp),
                        ) {
                            AssistCard(
                                onGuide = { vm.navigate(RootScreen.Guide) },
                                onHelper = { vm.navigate(RootScreen.Helper) },
                            )
                            PrimaryButton(
                                text = "New observation",
                                icon = Icons.Rounded.Add,
                                enabled = now?.status != JobStatus.RUNNING,
                                onClick = { vm.navigate(RootScreen.NewObservation) },
                                modifier = Modifier.fillMaxWidth(),
                            )
                            WorkspaceNoteCard(entities.size)
                        }
                    }
                } else {
                    LazyColumn(
                        modifier = Modifier
                            .weight(1f)
                            .fillMaxWidth()
                            .padding(top = 6.dp),
                        contentPadding = PaddingValues(bottom = 110.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        workspaceListContent(
                            now = now,
                            vm = vm,
                            search = search,
                            onSearch = { search = it },
                            tab = tab,
                            onTab = { tab = it },
                            activeType = activeType,
                            error = error,
                            onRetry = { refreshTick++ },
                            loaded = loaded,
                            loading = loading,
                            entities = entities,
                            visible = visible,
                            onOpen = { vm.navigate(RootScreen.Detail(it)) },
                            onDelete = { pendingDelete = it },
                        )
                        item(key = "assist") {
                            AssistCard(
                                onGuide = { vm.navigate(RootScreen.Guide) },
                                onHelper = { vm.navigate(RootScreen.Helper) },
                            )
                        }
                    }
                }
            }
        }

        if (!metrics.wide) {
            PrimaryButton(
                text = "New observation",
                icon = Icons.Rounded.Add,
                enabled = now?.status != JobStatus.RUNNING,
                onClick = { vm.navigate(RootScreen.NewObservation) },
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .padding(horizontal = metrics.padding, vertical = 18.dp)
                    .widthIn(max = metrics.maxWidth)
                    .fillMaxWidth(),
            )
        }
    }

    if (pendingDelete != null) {
        val target = pendingDelete!!
        BackHandler(enabled = !deleting) { pendingDelete = null }
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(Color.Black.copy(alpha = 0.6f))
                .clickable(
                    interactionSource = remember { MutableInteractionSource() },
                    indication = null,
                    enabled = !deleting,
                    onClick = { pendingDelete = null },
                ),
            contentAlignment = Alignment.Center,
        ) {
            Box(
                modifier = Modifier
                    .padding(horizontal = 24.dp)
                    .widthIn(max = 420.dp)
                    .fillMaxWidth()
                    .clickable(
                        interactionSource = remember { MutableInteractionSource() },
                        indication = null,
                        onClick = {},
                    ),
            ) {
                GlassSurface(modifier = Modifier.fillMaxWidth(), strong = true, shape = GlassShapeSmall) {
                    Text("Delete “${target.title}”?", style = Type.title, color = c.text)
                    Spacer(Modifier.height(8.dp))
                    Text(
                        "This removes the entry from your workspace. It cannot be undone.",
                        style = Type.small,
                        color = c.mutedText,
                    )
                    Spacer(Modifier.height(16.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        GhostButton(
                            text = "Keep",
                            onClick = { pendingDelete = null },
                            enabled = !deleting,
                            modifier = Modifier.weight(1f),
                        )
                        PrimaryButton(
                            text = if (deleting) "Deleting…" else "Delete",
                            onClick = { deletePending() },
                            loading = deleting,
                            enabled = !deleting,
                            modifier = Modifier.weight(1f),
                        )
                    }
                }
            }
        }
    }

    if (profileOpen) {
        ProfileOverlay(
            vm = vm,
            displayName = displayName,
            onClose = { profileOpen = false },
            onOpenSetup = {
                profileOpen = false
                vm.navigate(RootScreen.Setup)
            },
            onOpenAuth = {
                profileOpen = false
                vm.openAccount()
            },
        )
    }
    if (themeOpen) {
        ThemePickerOverlay(
            currentId = state.themeId,
            currentPattern = state.patternId,
            onPick = { vm.setTheme(it) },
            onPickPattern = { vm.setBackgroundPattern(it) },
            onClose = { themeOpen = false },
        )
    }
}

@Composable
private fun WorkspaceHeader(
    workspaceName: String,
    accountLabel: String,
    count: Int,
    onPlayground: () -> Unit,
    onTheme: () -> Unit,
    onProfile: () -> Unit,
) {
    val c = SymposiumTheme.colors
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(top = 14.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(modifier = Modifier.weight(1f)) {
            Text(
                "WORKSPACE · PERSONAL THINKING AND KNOWLEDGE",
                style = Type.label,
                color = c.mutedText,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
            )
            Spacer(Modifier.height(4.dp))
            Text(
                workspaceName.ifBlank { "Your workspace" },
                style = Type.display,
                color = c.text,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
            )
            if (accountLabel.isNotBlank()) {
                Spacer(Modifier.height(2.dp))
                Text(
                    accountLabel,
                    style = Type.small,
                    color = c.mutedText,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
            Spacer(Modifier.height(8.dp))
            Pill(
                text = "$count ${if (count == 1) "entry" else "entries"}",
                color = c.mutedText,
                filled = false,
            )
        }
        Spacer(Modifier.width(8.dp))
        Row(verticalAlignment = Alignment.CenterVertically) {
            RoundIconButton(
                icon = Icons.Rounded.Hub,
                contentDescription = "Playground",
                onClick = onPlayground,
            )
            Spacer(Modifier.width(6.dp))
            RoundIconButton(
                icon = Icons.Rounded.Palette,
                contentDescription = "Theme",
                onClick = onTheme,
            )
            Spacer(Modifier.width(6.dp))
            RoundIconButton(
                icon = Icons.Rounded.Person,
                contentDescription = "Profile",
                onClick = onProfile,
            )
        }
    }
}

private fun androidx.compose.foundation.lazy.LazyListScope.workspaceListContent(
    now: ObservationJob?,
    vm: SymposiumRootViewModel,
    search: String,
    onSearch: (String) -> Unit,
    tab: Int,
    onTab: (Int) -> Unit,
    activeType: String,
    error: String?,
    onRetry: () -> Unit,
    loaded: Boolean,
    loading: Boolean,
    entities: List<EntitySummary>,
    visible: List<EntitySummary>,
    onOpen: (String) -> Unit,
    onDelete: (EntitySummary) -> Unit,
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

    item(key = "search") {
        GlassSurface(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(16.dp),
            contentPadding = PaddingValues(horizontal = 14.dp, vertical = 10.dp),
        ) {
            GlassTextField(
                label = "SEARCH THIS LIST",
                value = search,
                onValueChange = onSearch,
                placeholder = "Title, note or tag…",
                singleLine = true,
            )
        }
    }

    item(key = "tabs") {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                for (index in EntityTypes.all.indices) {
                    FilterChip(TAB_LABELS.getOrElse(index) { EntityTypes.pluralLabel(EntityTypes.all[index]) }, tab == index) {
                        onTab(index)
                    }
                }
            }
            Text(EntityTypes.pluralLabel(activeType), style = Type.label, color = SymposiumTheme.colors.mutedText)
        }
    }

    if (error != null) {
        item(key = "error") {
            MessageBanner(message = error, onRetry = onRetry)
        }
    }

    if (!loaded && loading) {
        item(key = "loading") {
            GlassSurface(modifier = Modifier.fillMaxWidth()) {
                Text("Loading your workspace…", style = Type.body, color = SymposiumTheme.colors.mutedText)
                Spacer(Modifier.height(12.dp))
                ProgressBar(percent = 45)
            }
        }
    }

    if (loaded && visible.isEmpty()) {
        item(key = "empty") {
            val c = SymposiumTheme.colors
            val query = search.trim()
            val plural = EntityTypes.pluralLabel(activeType)
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(16.dp))
                    .border(1.dp, c.border, RoundedCornerShape(16.dp))
                    .padding(horizontal = 18.dp, vertical = 32.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Text(
                    if (query.isNotEmpty()) "Nothing matches that search." else "No ${plural.lowercase()} yet.",
                    style = Type.bodyStrong,
                    color = c.text,
                )
                Spacer(Modifier.height(6.dp))
                Text(
                    if (query.isNotEmpty()) {
                        "Try a shorter word, or press New observation to add a new one."
                    } else {
                        "${EntityTypes.description(activeType)} Use New observation to add the first one."
                    },
                    style = Type.small,
                    color = c.mutedText,
                )
            }
        }
    }

    items(visible, key = { it.id }) { entity ->
        EntityCard(entity = entity, onOpen = { onOpen(entity.id) }, onDelete = { onDelete(entity) })
    }
}

@Composable
private fun AssistCard(onGuide: () -> Unit, onHelper: () -> Unit) {
    val c = SymposiumTheme.colors
    GlassSurface(modifier = Modifier.fillMaxWidth(), strong = true) {
        Text("SYMPOSIUM-AI", style = Type.label, color = c.accent)
        Spacer(Modifier.height(6.dp))
        Text("Study and help", style = Type.title, color = c.text)
        Spacer(Modifier.height(4.dp))
        Text(
            "Ask for a step-by-step explanation, or ask how Symposium works.",
            style = Type.small,
            color = c.mutedText,
        )
        Spacer(Modifier.height(12.dp))
        GhostButton(
            text = "Study guide",
            icon = Icons.Rounded.School,
            onClick = onGuide,
            modifier = Modifier.fillMaxWidth(),
        )
        Spacer(Modifier.height(10.dp))
        GhostButton(
            text = "Helper",
            icon = Icons.Rounded.SupportAgent,
            onClick = onHelper,
            modifier = Modifier.fillMaxWidth(),
        )
    }
}

@Composable
private fun WorkspaceNoteCard(count: Int) {
    val c = SymposiumTheme.colors
    GlassSurface(modifier = Modifier.fillMaxWidth()) {
        Text("ACTIVITY", style = Type.label, color = c.mutedText)
        Spacer(Modifier.height(6.dp))
        Text(
            if (count == 0) {
                "Nothing yet. Saved and deleted entries appear here."
            } else {
                "You have $count ${if (count == 1) "entry" else "entries"} in this workspace."
            },
            style = Type.small,
            color = c.mutedText,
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
private fun EntityCard(entity: EntitySummary, onOpen: () -> Unit, onDelete: () -> Unit) {
    val c = SymposiumTheme.colors
    val typeColor = entityColorFor(c, entity.entityType)
    GlassSurface(
        modifier = Modifier.fillMaxWidth(),
        shape = GlassShape,
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Box(
                modifier = Modifier
                    .size(8.dp)
                    .clip(CircleShape)
                    .background(typeColor),
            )
            Spacer(Modifier.width(8.dp))
            Text(
                EntityTypes.label(entity.entityType).uppercase(),
                style = Type.label,
                color = c.mutedText,
                modifier = Modifier.weight(1f),
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            Text(Dates.shortLabel(entity.createdAt), style = Type.small, color = c.mutedText)
        }
        Spacer(Modifier.height(8.dp))
        Text(
            entity.title,
            style = Type.bodyStrong,
            color = c.text,
            maxLines = 3,
            overflow = TextOverflow.Ellipsis,
        )
        if (!entity.summary.isNullOrBlank()) {
            Spacer(Modifier.height(4.dp))
            Text(
                entity.summary.orEmpty(),
                style = Type.small,
                color = c.mutedText,
                maxLines = 3,
                overflow = TextOverflow.Ellipsis,
            )
        }
        Spacer(Modifier.height(10.dp))
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            SmallPillButton(text = "Open", icon = Icons.Rounded.ArrowOutward, onClick = onOpen)
            val revealed = !entity.revealedAt.isNullOrBlank()
            if (entity.hasStage2) {
                Pill(
                    if (revealed) "Stage 2 open" else "Stage 2 hidden",
                    color = if (revealed) c.accent else c.mutedText,
                    filled = revealed,
                )
            }
            Spacer(Modifier.weight(1f))
            SmallPillButton(text = "Delete", icon = Icons.Rounded.DeleteOutline, onClick = onDelete)
        }
    }
}

@Composable
private fun SmallPillButton(
    text: String,
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    onClick: () -> Unit,
) {
    val c = SymposiumTheme.colors
    val shape = RoundedCornerShape(100.dp)
    Row(
        modifier = Modifier
            .clip(shape)
            .background(c.glassHighlight.copy(alpha = 0.4f * c.glassHighlight.alpha + 0.04f), shape)
            .border(1.dp, c.border, shape)
            .clickable(onClick = onClick)
            .padding(horizontal = 10.dp, vertical = 7.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(text, style = Type.small, color = c.mutedText, maxLines = 1)
        Spacer(Modifier.width(5.dp))
        Icon(icon, contentDescription = null, tint = c.mutedText, modifier = Modifier.size(13.dp))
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
                    color = if (job.status == JobStatus.FAILED) c.errorText else c.accent,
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
                Text(job.error, style = Type.small, color = c.errorText)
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
