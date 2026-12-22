package com.aagstudios.symposium.ui.workspace

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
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
import androidx.compose.foundation.layout.wrapContentHeight
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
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
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.School
import androidx.compose.material.icons.rounded.SupportAgent
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.material3.ripple
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.animateIntAsState
import androidx.compose.animation.core.spring
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.aagstudios.symposium.core.Dates
import com.aagstudios.symposium.data.EntitySummary
import com.aagstudios.symposium.data.EntityTypes
import com.aagstudios.symposium.domain.FlowResult
import com.aagstudios.symposium.domain.GuestMode
import com.aagstudios.symposium.ui.RootScreen
import com.aagstudios.symposium.ui.SymposiumRootViewModel
import com.aagstudios.symposium.ui.collectAsStateSafe
import com.aagstudios.symposium.ui.components.GhostButton
import com.aagstudios.symposium.ui.components.GlassButton
import com.aagstudios.symposium.ui.components.GlassButtonVariant
import com.aagstudios.symposium.ui.components.CrystalTitleCard
import com.aagstudios.symposium.ui.components.GlassCard
import com.aagstudios.symposium.ui.components.GlassDivider
import com.aagstudios.symposium.ui.components.GlassTile
import com.aagstudios.symposium.ui.components.GlassChip
import com.aagstudios.symposium.ui.components.GlassDialog
import com.aagstudios.symposium.ui.components.GlassEmptyState
import com.aagstudios.symposium.ui.components.GlassIconButton
import com.aagstudios.symposium.ui.components.LoadingOverlay
import com.aagstudios.symposium.ui.components.GlassProgressBar
import com.aagstudios.symposium.ui.components.GlassPill
import com.aagstudios.symposium.ui.components.GlassSectionHeader
import com.aagstudios.symposium.ui.components.GlassShape
import com.aagstudios.symposium.ui.components.GlassSkeletonCard
import com.aagstudios.symposium.ui.components.StaggeredReveal
import com.aagstudios.symposium.ui.components.GlassTabBar
import com.aagstudios.symposium.ui.components.GlassTextField
import com.aagstudios.symposium.ui.components.MessageBanner
import com.aagstudios.symposium.ui.components.Pill
import com.aagstudios.symposium.ui.components.PrimaryButton
import com.aagstudios.symposium.ui.components.ProgressBar
import com.aagstudios.symposium.ui.components.RoundIconButton
import com.aagstudios.symposium.ui.components.SecondaryButton
import com.aagstudios.symposium.ui.components.rememberPageMetrics
import com.aagstudios.symposium.ui.profile.OnboardingOverlay
import com.aagstudios.symposium.ui.profile.ProfileOverlay
import com.aagstudios.symposium.ui.profile.SettingsOverlay
import com.aagstudios.symposium.ui.profile.ThemePickerOverlay
import com.aagstudios.symposium.ui.theme.GlassMotion
import com.aagstudios.symposium.ui.theme.GlassRadii
import com.aagstudios.symposium.ui.theme.SymposiumTheme
import com.aagstudios.symposium.ui.theme.Type
import com.aagstudios.symposium.ui.theme.entityColorFor
import com.aagstudios.symposium.work.JobStatus
import com.aagstudios.symposium.work.ObservationJob
import kotlinx.coroutines.launch

// Short visible labels keep all four tabs in the rail at 390 px, as on the website.
private val TAB_LABELS = listOf("Observations", "Self", "Connections", "Strings")

@Composable
fun WorkspaceScreen(vm: SymposiumRootViewModel, seededEntities: List<EntitySummary> = emptyList()) {
    val state by vm.state.collectAsStateSafe()
    val c = SymposiumTheme.colors
    val metrics = rememberPageMetrics()
    val scope = rememberCoroutineScope()
    val guest = state.guest
    val session = state.session
    val userId = if (guest) GuestMode.USER_ID else session?.user?.id
    if (userId.isNullOrBlank()) return
    val seeded = seededEntities.isNotEmpty()
    var entities by remember { mutableStateOf<List<EntitySummary>>(seededEntities) }
    var workspaceName by remember { mutableStateOf("") }
    var displayName by remember { mutableStateOf("") }
    var profileLoaded by remember(userId) { mutableStateOf(false) }
    var loaded by remember { mutableStateOf(seeded) }
    var loading by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    var actionError by remember { mutableStateOf<String?>(null) }
    var search by remember { mutableStateOf("") }
    var tab by remember { mutableIntStateOf(0) }
    var profileOpen by remember { mutableStateOf(false) }
    var themeOpen by remember { mutableStateOf(false) }
    var settingsOpen by remember { mutableStateOf(false) }
    var onboardingDismissed by remember { mutableStateOf(vm.onboardingSeen() || vm.screenshotOnboardingSeen) }
    var pendingDelete by remember { mutableStateOf<EntitySummary?>(null) }
    var deleting by remember { mutableStateOf(false) }
    var refreshTick by remember { mutableIntStateOf(0) }
    var refreshing by remember { mutableStateOf(false) }

    suspend fun load() {
        if (seeded) {
            loading = false
            refreshing = false
            return
        }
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
        refreshing = false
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
        if (loading && !loaded) {
            LoadingOverlay(visible = true)
        }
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
                val topLabels = listOf("Home", "Workspace", "Playground", "Profile", "Settings", "Setup")
                val topActions = listOf<() -> Unit>(
                    { vm.navigate(RootScreen.Auth) },
                    { vm.navigate(RootScreen.Workspace) },
                    { vm.navigate(RootScreen.Playground) },
                    { vm.navigate(RootScreen.Profile) },
                    { vm.navigate(RootScreen.Settings) },
                    { vm.navigate(RootScreen.Setup) },
                )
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
                        GlassIconButton(
                            icon = Icons.Rounded.Palette,
                            contentDescription = "Theme",
                            onClick = { vm.navigate(RootScreen.ThemePicker) },
                        )
                        topLabels.forEachIndexed { index, label ->
                            val selected = index == 1
                            val chipInteraction = remember { MutableInteractionSource() }
                            val chipPressed by chipInteraction.collectIsPressedAsState()
                            val chipScale by animateFloatAsState(if (chipPressed) 0.94f else 1f, animationSpec = spring(dampingRatio = 0.55f, stiffness = 520f), label = "chipPress")
                            Box(
                                modifier = Modifier
                                    .scale(chipScale)
                                    .clip(GlassRadii.pill)
                                    .background(if (selected) c.glassHighlight.copy(alpha = (c.glassHighlight.alpha + 0.18f).coerceAtMost(1f)) else c.glassTint.copy(alpha = 0.4f), GlassRadii.pill)
                                    .border(1.dp, if (selected) c.borderStrong else c.border, GlassRadii.pill)
                                    .clickable(interactionSource = chipInteraction, indication = ripple(color = c.accent.copy(alpha = 0.16f)), onClick = { topActions[index]() })
                                    .padding(horizontal = 8.dp, vertical = 4.dp),
                            ) {
                                Text(label, style = Type.small, color = if (selected) c.text else c.text.copy(alpha = 0.78f))
                            }
                        }
                    }
                }
                Spacer(Modifier.height(10.dp))
                WorkspaceHeader(
                        modifier = Modifier.padding(top = 14.dp),
                    guest = guest,
                    workspaceName = workspaceName,
                    accountLabel = if (guest) GuestMode.EMAIL_LABEL else session?.user?.email.orEmpty(),
                    count = entities.size,
                    lastUpdated = entities.maxByOrNull { it.updatedAt }?.updatedAt?.let { Dates.fullLabel(it) }.orEmpty(),
                    aiDrafts = entities.count { it.hasStage2 },
                    onPlayground = { vm.navigate(RootScreen.Playground) },
                    onTheme = { themeOpen = true },
                    onProfile = { profileOpen = true },
                )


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

                PullToRefreshBox(
                    isRefreshing = refreshing,
                    onRefresh = {
                        loaded = false
                        refreshing = true
                        refreshTick++
                    },
                    modifier = Modifier.weight(1f).fillMaxWidth().padding(top = 6.dp),
                ) {
                    LazyColumn(
                        modifier = Modifier.fillMaxSize(),
                        contentPadding = PaddingValues(bottom = 94.dp),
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
                            onNew = { vm.navigate(RootScreen.NewObservation) },
                        )
                        item(key = "capture") { CapturePanel(onCreate = { vm.navigate(RootScreen.NewObservation) }) }
                        item(key = "ai-generate") { AiGenerateBlock() }
                        item(key = "timed-study") { TimedStudyBlock() }
                        item(key = "export") { ExportBlock(count = entities.size) }
                        item(key = "import") { ImportBlock() }
                        item(key = "activity") { ActivityBlock() }
                        item(key = "footer") { FooterCredit() }
                    }
                }
            }
        }
            Box(
                modifier = Modifier
                    .align(Alignment.BottomEnd)
                    .padding(16.dp),
            ) {
                GlassIconButton(
                    icon = Icons.Rounded.SupportAgent,
                    contentDescription = "Chat",
                    onClick = { vm.navigate(RootScreen.Chat) },
                )
            }
    }

    if (pendingDelete != null) {
        val target = pendingDelete!!
        GlassDialog(onDismissRequest = { if (!deleting) pendingDelete = null }) {
            GlassSectionHeader(eyebrow = "DELETE ENTRY", title = "Delete “${target.title}”?")
            Spacer(Modifier.height(8.dp))
            Text(
                "This removes the entry from your workspace. It cannot be undone.",
                style = Type.small,
                color = c.mutedText,
            )
            Spacer(Modifier.height(16.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                SecondaryButton(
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
            onOpenSettings = {
                profileOpen = false
                settingsOpen = true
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
    if (settingsOpen) {
        SettingsOverlay(
            vm = vm,
            currentThemeId = state.themeId,
            currentPattern = state.patternId,
            onPickTheme = { vm.setTheme(it) },
            onPickPattern = { vm.setBackgroundPattern(it) },
            onClose = { settingsOpen = false },
        )
    }
    if (!onboardingDismissed) {
        OnboardingOverlay(
            vm = vm,
            onFinish = { onboardingDismissed = true },
        )
    }
}

@Composable
private fun WorkspaceHeader(
    guest: Boolean = false,
    workspaceName: String,
    accountLabel: String,
    count: Int,
    lastUpdated: String,
    aiDrafts: Int,
    onPlayground: () -> Unit,
    onTheme: () -> Unit,
    onProfile: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val c = SymposiumTheme.colors
    CrystalTitleCard(
        eyebrow = "WORKSPACE · PERSONAL THINKING AND KNOWLEDGE",
        title = workspaceName.ifBlank { "Your workspace" },
        subtitle = if (accountLabel.isNotBlank()) accountLabel else null,
        modifier = modifier.fillMaxWidth(),
        contentPadding = PaddingValues(20.dp),
    ) {
        Spacer(Modifier.height(6.dp))
        GlassPill(
            text = "DEMO DATA · A SAMPLE PROJECT TO EXPLORE",
            color = c.accent,
            filled = false,
        )
        Spacer(Modifier.height(6.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            GlassPill(
                text = "$count ${if (count == 1) "ENTRY" else "ENTRIES"}".uppercase(),
                color = c.mutedText,
                filled = false,
            )
            GlassPill(
                text = if (guest) "● Guest · this browser" else "● 1 member",
                color = c.mutedText,
                filled = false,
            )
        }
        Spacer(Modifier.height(2.dp))
    }
}

@Composable
private fun StatTile(
    label: String,
    value: String,
    modifier: Modifier = Modifier,
) {
    val c = SymposiumTheme.colors
    val numeric = value.toIntOrNull()
    val animated by animateIntAsState(targetValue = numeric ?: 0, animationSpec = androidx.compose.animation.core.tween(700, easing = GlassMotion.EaseOut), label = "statCount")
    GlassTile(
        modifier = modifier.height(76.dp),
        quiet = true,
        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 0.dp),
        elevated = false,
        edgeLine = false,
    ) {
        Box(
            modifier = Modifier.fillMaxSize(),
            contentAlignment = Alignment.Center,
        ) {
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text(
                    if (numeric != null) animated.toString() else value,
                    style = Type.title.copy(fontSize = 20.sp, lineHeight = 22.sp),
                    color = c.text,
                    maxLines = 1,
                    overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis,
                )
                Spacer(Modifier.height(2.dp))
                Text(label.uppercase(), style = Type.label.copy(fontSize = 10.sp), color = c.mutedText, maxLines = 1)
            }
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
    onNew: () -> Unit,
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

    item(key = "observations-header") {
        Text(
            "OBSERVATIONS",
            style = Type.label,
            color = SymposiumTheme.colors.mutedText,
            modifier = Modifier.fillMaxWidth(),
            textAlign = androidx.compose.ui.text.style.TextAlign.Center,
        )
    }
    item(key = "tabs") {
        val tabs = EntityTypes.all.indices.map { index ->
            TAB_LABELS.getOrElse(index) { EntityTypes.pluralLabel(EntityTypes.all[index]) }
        }
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            GlassTabBar(items = tabs, selectedIndex = tab, onSelect = onTab)
        }
    }

    item(key = "search") {
        GlassTextField(
            label = "SEARCH THIS LIST",
            value = search,
            onValueChange = onSearch,
            placeholder = "Title, note or tag…",
            leadingIcon = Icons.Rounded.Search,
            singleLine = true,
            minHeight = 56.dp,
        )
    }

    if (error != null) {
        item(key = "error") {
            MessageBanner(message = error, onRetry = onRetry)
        }
    }

    if (!loaded && loading) {
        item(key = "loading") {
            Column(
                modifier = Modifier.fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                GlassSkeletonCard(lines = 2)
                GlassSkeletonCard(lines = 3)
            }
        }
    }

    if (loaded && visible.isEmpty()) {
        item(key = "empty") {
            val c = SymposiumTheme.colors
            val query = search.trim()
            val plural = EntityTypes.pluralLabel(activeType)
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .drawBehind {
                        val stroke = 1.dp.toPx()
                        val pe = PathEffect.dashPathEffect(floatArrayOf(10.dp.toPx(), 7.dp.toPx()), 0f)
                        drawRoundRect(
                            color = c.border,
                            size = size,
                            cornerRadius = CornerRadius(12.dp.toPx()),
                            style = Stroke(width = stroke, pathEffect = pe),
                        )
                    }
                    .padding(horizontal = 18.dp, vertical = 40.dp),
                contentAlignment = Alignment.Center,
            ) {
                Column(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Text(
                        if (query.isNotEmpty()) "Nothing matches that search." else "No ${plural.lowercase()} yet.",
                        style = Type.bodyStrong,
                        color = c.text.copy(alpha = 0.85f),
                    )
                    Spacer(Modifier.height(4.dp))
                    Text(
                        if (query.isNotEmpty()) "Try a shorter word, or press Capture to add a new one."
                        else "${EntityTypes.description(activeType)} Use Capture to add the first one.",
                        style = Type.small,
                        color = c.mutedText,
                        textAlign = androidx.compose.ui.text.style.TextAlign.Center,
                    )
                }
            }
        }
    }

    items(visible, key = { it.id }) { entity ->
        EntityCard(
            entity = entity,
            onOpen = { onOpen(entity.id) },
            onDelete = { onDelete(entity) },
            modifier = Modifier.animateItem(),
        )
    }
}

@Composable
private fun AssistCard(onGuide: () -> Unit, onHelper: () -> Unit) {
    GlassTile(modifier = Modifier.fillMaxWidth(), elevated = true) {
        GlassSectionHeader(
            eyebrow = "SYMPOSIUM-AI",
            title = "Study and help",
            subtitle = "Ask for a step-by-step explanation, or ask how Symposium works.",
        )
        Spacer(Modifier.height(14.dp))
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
    GlassTile(modifier = Modifier.fillMaxWidth()) {
        GlassSectionHeader(
            eyebrow = "ACTIVITY",
            subtitle = if (count == 0) {
                "Nothing yet. Saved and deleted entries appear here."
            } else {
                "You have $count ${if (count == 1) "entry" else "entries"} in this workspace."
            },
        )
    }
}

@Composable
private fun EntityCard(
    entity: EntitySummary,
    onOpen: () -> Unit,
    onDelete: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val c = SymposiumTheme.colors
    val typeColor = entityColorFor(c, entity.entityType)
    GlassTile(
        modifier = modifier.fillMaxWidth(),
        shape = GlassShape,
        contentPadding = PaddingValues(18.dp),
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
            style = Type.title,
            color = c.text,
            maxLines = 3,
            overflow = TextOverflow.Ellipsis,
        )
        if (!entity.summary.isNullOrBlank()) {
            Spacer(Modifier.height(5.dp))
            Text(
                entity.summary.orEmpty(),
                style = Type.small,
                color = c.mutedText,
                maxLines = 3,
                overflow = TextOverflow.Ellipsis,
            )
        }
        Spacer(Modifier.height(12.dp))
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            GlassChip(
                text = "Open",
                icon = Icons.Rounded.ArrowOutward,
                iconAtEnd = true,
                onClick = onOpen,
                minHeight = 34.dp,
            )
            val revealed = !entity.revealedAt.isNullOrBlank()
            if (entity.hasStage2) {
                GlassPill(
                    text = if (revealed) "Stage 2 open" else "Stage 2 hidden",
                    color = if (revealed) c.accent else c.mutedText,
                    filled = revealed,
                )
            }
            Spacer(Modifier.weight(1f))
            GlassChip(
                text = "Delete",
                icon = Icons.Rounded.DeleteOutline,
                iconAtEnd = true,
                onClick = onDelete,
                tint = c.errorText,
                minHeight = 34.dp,
            )
        }
    }
}

@Composable
private fun JobCard(job: ObservationJob, onRetry: () -> Unit, onDismiss: () -> Unit) {
    val c = SymposiumTheme.colors
    GlassCard(modifier = Modifier.fillMaxWidth(), strong = true) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    when (job.status) {
                        JobStatus.RUNNING -> "GENERATING"
                        JobStatus.SUCCEEDED -> "GENERATED"
                        JobStatus.FAILED -> "GENERATION STOPPED"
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


@Composable
private fun GlassShapeCluster() {
    val c = SymposiumTheme.colors
    Box(Modifier.size(84.dp)) {
        Box(
            Modifier
                .size(44.dp)
                .align(Alignment.Center)
                .offset((-16).dp, 6.dp)
                .clip(CircleShape)
                .background(c.glassTint, CircleShape)
                .border(1.dp, c.borderStrong, CircleShape),
        )
        Box(
            Modifier
                .size(30.dp)
                .align(Alignment.Center)
                .offset(18.dp, (-12).dp)
                .clip(CircleShape)
                .background(c.accentSoft, CircleShape)
                .border(1.dp, c.border, CircleShape),
        )
        Box(
            Modifier
                .size(22.dp)
                .align(Alignment.Center)
                .offset(6.dp, 20.dp)
                .clip(CircleShape)
                .background(c.glassHighlight, CircleShape)
                .border(1.dp, c.border, CircleShape),
        )
    }
}

@Composable
private fun CapturePanel(onCreate: () -> Unit) {
    val c = SymposiumTheme.colors
    GlassTile(modifier = Modifier.fillMaxWidth()) {
        GlassSectionHeader(eyebrow = "CAPTURE", title = "New entry")
        Spacer(Modifier.height(10.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            listOf("Observation", "Self-observation", "Connection", "Self-string").forEach { label ->
                GlassChip(text = label, onClick = {})
            }
        }
        Spacer(Modifier.height(10.dp))
        GlassTextField(label = "TITLE", value = "", onValueChange = {}, placeholder = "Title")
        Spacer(Modifier.height(8.dp))
        GlassTextField(label = "NOTE (OPTIONAL)", value = "", onValueChange = {}, placeholder = "Note", minHeight = 80.dp)
        Text("0/2000 · stored as plain text in your workspace", style = Type.label, color = c.mutedText)
        Spacer(Modifier.height(8.dp))
        GlassCard(modifier = Modifier.fillMaxWidth(), quiet = true) {
            Text("Drag files here, or tap to pick", style = Type.small, color = c.mutedText)
            Text("Documents, images and audio.", style = Type.label, color = c.mutedText)
        }
        Spacer(Modifier.height(10.dp))
        PrimaryButton(text = "Create + generate", onClick = onCreate, modifier = Modifier.fillMaxWidth())
    }
}

@Composable
private fun AiGenerateBlock() {
    GlassTile(modifier = Modifier.fillMaxWidth()) {
        GlassSectionHeader(eyebrow = "AI", title = "Generate the whole Observation with AI")
        Spacer(Modifier.height(6.dp))
        Text("One step makes Stage 1 and Stage 2, plus tags, a summary, links to related entries and a suggested Self-String. Stage 2 stays hidden until you reveal it. Turn this off to write it yourself. Everything stays editable.", style = Type.small, color = SymposiumTheme.colors.mutedText)
    }
}

@Composable
private fun TimedStudyBlock() {
    GlassTile(modifier = Modifier.fillMaxWidth()) {
        GlassSectionHeader(eyebrow = "TIMED STUDY", title = "25 min")
        Spacer(Modifier.height(6.dp))
        Text("Ready", style = Type.small, color = SymposiumTheme.colors.mutedText)
        Text("25:00", style = Type.title, color = SymposiumTheme.colors.text)
        Spacer(Modifier.height(8.dp))
        PrimaryButton(text = "Start focus", onClick = {}, modifier = Modifier.fillMaxWidth())
        Spacer(Modifier.height(6.dp))
        Text("Hours  Minutes", style = Type.label, color = SymposiumTheme.colors.mutedText)
    }
}

@Composable
private fun ExportBlock(count: Int) {
    GlassTile(modifier = Modifier.fillMaxWidth()) {
        GlassSectionHeader(eyebrow = "EXPORT", title = "JSON")
        Spacer(Modifier.height(6.dp))
        Text("Ready", style = Type.small, color = SymposiumTheme.colors.mutedText)
        GlassProgressBar(percent = 0)
        Text("$count entries", style = Type.small, color = SymposiumTheme.colors.mutedText)
        Spacer(Modifier.height(8.dp))
        PrimaryButton(text = "Export everything", onClick = {}, modifier = Modifier.fillMaxWidth())
    }
}

@Composable
private fun ImportBlock() {
    GlassTile(modifier = Modifier.fillMaxWidth()) {
        GlassSectionHeader(eyebrow = "IMPORT", title = "JSON")
        Spacer(Modifier.height(6.dp))
        Text("Ready", style = Type.small, color = SymposiumTheme.colors.mutedText)
        GlassProgressBar(percent = 0)
        Text("No file", style = Type.small, color = SymposiumTheme.colors.mutedText)
        Spacer(Modifier.height(8.dp))
        PrimaryButton(text = "Import a JSON file", onClick = {}, modifier = Modifier.fillMaxWidth())
        Text("Accepts your own Symposium export. Invalid rows are skipped.", style = Type.label, color = SymposiumTheme.colors.mutedText)
    }
}

@Composable
private fun ActivityBlock() {
    GlassTile(modifier = Modifier.fillMaxWidth()) {
        GlassSectionHeader(eyebrow = "ACTIVITY", title = "")
        Spacer(Modifier.height(6.dp))
        Text("Nothing yet. Saved and deleted entries appear here.", style = Type.small, color = SymposiumTheme.colors.mutedText)
    }
}

@Composable
private fun FooterCredit() {
    Column(
        modifier = Modifier.fillMaxWidth(),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text("Symposium — Learning across dimensions", style = Type.small, color = SymposiumTheme.colors.mutedText)
        Text("AAG STUDIOS - AAG AI MANIAC BUILDER", style = Type.label, color = SymposiumTheme.colors.mutedText)
    }
}
