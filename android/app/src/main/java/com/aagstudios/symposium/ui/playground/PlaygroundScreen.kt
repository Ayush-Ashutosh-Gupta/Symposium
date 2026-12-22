package com.aagstudios.symposium.ui.playground

import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Palette
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.material3.ripple
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import com.aagstudios.symposium.core.Dates
import com.aagstudios.symposium.data.CanvasStore
import com.aagstudios.symposium.data.EntityRecord
import com.aagstudios.symposium.data.PlaygroundStore
import com.aagstudios.symposium.domain.CanvasModelRules
import com.aagstudios.symposium.domain.FlowResult
import com.aagstudios.symposium.domain.GraphRules
import com.aagstudios.symposium.domain.GuestMode
import com.aagstudios.symposium.domain.PlaygroundBoard
import com.aagstudios.symposium.domain.PlaygroundRules
import com.aagstudios.symposium.domain.draftExpansion
import com.aagstudios.symposium.ui.RootScreen
import com.aagstudios.symposium.ui.SymposiumRootViewModel
import com.aagstudios.symposium.ui.collectAsStateSafe
import com.aagstudios.symposium.ui.components.GlassSkeletonCard
import com.aagstudios.symposium.ui.components.GlassSnackbar
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import com.aagstudios.symposium.ui.components.GlassCard
import com.aagstudios.symposium.ui.components.GlassIconButton
import com.aagstudios.symposium.ui.components.GlassTopBar
import com.aagstudios.symposium.ui.profile.ProfileOverlay
import com.aagstudios.symposium.ui.profile.SettingsOverlay
import com.aagstudios.symposium.ui.profile.ThemePickerOverlay
import com.aagstudios.symposium.ui.theme.GlassRadii
import com.aagstudios.symposium.ui.components.MessageBanner
import com.aagstudios.symposium.ui.components.rememberPageMetrics
import com.aagstudios.symposium.ui.theme.SymposiumTheme
import com.aagstudios.symposium.ui.theme.Type
import com.aagstudios.symposium.work.JobStatus
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import java.util.UUID

private const val ACTIVITY_LIMIT = 6

@Composable
fun PlaygroundScreen(vm: SymposiumRootViewModel, scrollToBottom: Boolean = false) {
    val state by vm.state.collectAsStateSafe()
    val c = SymposiumTheme.colors
    val metrics = rememberPageMetrics()
    val context = LocalContext.current
    val guest = state.guest
    val userId = if (guest) GuestMode.USER_ID else state.session?.user?.id.orEmpty()
    val canvasStore = remember(userId) { CanvasStore(context, userId) }
    val playgroundStore = remember(userId) { PlaygroundStore(context, userId) }

    var board by remember(userId) { mutableStateOf(playgroundStore.load()) }
    var entities by remember(userId) { mutableStateOf<List<EntityRecord>>(emptyList()) }
    var loading by remember(userId) { mutableStateOf(true) }
    var loadError by remember(userId) { mutableStateOf<String?>(null) }
    var refreshTick by remember { mutableIntStateOf(0) }
    var webMode by remember(userId) {
        mutableStateOf(canvasStore.viewMode() == CanvasStore.VIEW_WEB)
    }
    var aiText by remember { mutableStateOf("") }
    var aiBusy by remember { mutableStateOf(false) }
    var focusLogged by remember { mutableStateOf(false) }
    var activity by remember { mutableStateOf<List<String>>(emptyList()) }
    var notice by remember { mutableStateOf<String?>(null) }
    var noticeError by remember { mutableStateOf(false) }
    var showObservations by remember { mutableStateOf(false) }
    var profileOpen by remember { mutableStateOf(false) }
    var themeOpen by remember { mutableStateOf(false) }
    var settingsOpen by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()

    val model = remember(entities) { CanvasModelRules.buildCanvasModel(entities) }
    val graph = remember(entities) { GraphRules.buildGraph(entities) }

    suspend fun load() {
        if (userId.isEmpty()) {
            loading = false
            return
        }
        loading = true
        loadError = null
        when (val result = vm.workspace().listEntitiesFull(userId)) {
            is FlowResult.Ok -> entities = result.data
            is FlowResult.Fail -> loadError = result.message
        }
        loading = false
    }

    val dataVersion = state.dataVersion
    LaunchedEffect(userId, refreshTick, dataVersion) { load() }

    val now = if (guest) null else state.job
    LaunchedEffect(now?.status, now?.id, now?.entityId) {
        if (now != null && now.status == JobStatus.SUCCEEDED) refreshTick++
    }

    fun showNotice(message: String, isError: Boolean, addToActivity: Boolean = true) {
        notice = message
        noticeError = isError
        if (addToActivity && !isError) {
            activity = (listOf(message) + activity).take(ACTIVITY_LIMIT)
        }
    }

    fun saveBoard(next: PlaygroundBoard): Boolean {
        if (!playgroundStore.save(next)) {
            showNotice("The board could not be saved on this phone.", true, addToActivity = false)
            return false
        }
        board = next
        return true
    }

    fun expandAi() {
        if (aiBusy) return
        val input = PlaygroundRules.expansionInput(aiText, board)
        if (input.isBlank()) {
            showNotice("Write or add a note first, then ask AI to expand it.", true, addToActivity = false)
            return
        }
        notice = null
        aiBusy = true
        scope.launch {
            val result: FlowResult<String>? = try {
                draftExpansion(vm.aiClient()::ask, input)
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                null
            }
            when (result) {
                null -> showNotice("The AI draft failed. Nothing was saved.", true, addToActivity = false)
                is FlowResult.Ok -> {
                    val next = PlaygroundRules.addNote(
                        board,
                        "AI expansion: ${result.data}",
                        UUID.randomUUID().toString(),
                        Dates.nowIso(System.currentTimeMillis()),
                    )
                    if (next == null || !playgroundStore.save(next)) {
                        showNotice("The expansion could not be saved here.", true, addToActivity = false)
                    } else {
                        board = next
                        aiText = ""
                        showNotice(
                            "AI expansion added as a new note. Review it before you keep it.",
                            false,
                            addToActivity = false,
                        )
                    }
                }
                is FlowResult.Fail -> {
                    val message = result.message.ifBlank {
                        "No AI draft was returned. Nothing was saved."
                    }
                    showNotice(message, true, addToActivity = false)
                }
            }
            aiBusy = false
        }
    }

    Box(modifier = Modifier.fillMaxSize()) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState(initial = if (scrollToBottom) Int.MAX_VALUE else 0))
                .imePadding()
                .padding(horizontal = metrics.padding)
                .padding(top = 14.dp, bottom = 134.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Column(modifier = Modifier.widthIn(max = if (metrics.wide) 920.dp else 720.dp).fillMaxWidth()) {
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
                        val topLabels = listOf("Home", "Workspace", "Playground", "Profile", "Settings", "Setup")
                        val topActions = listOf<() -> Unit>(
                            { vm.navigate(RootScreen.Auth) },
                            { vm.navigate(RootScreen.Workspace) },
                            { },
                            { profileOpen = true },
                            { settingsOpen = true },
                            { vm.navigate(RootScreen.Setup) },
                        )
                        topLabels.forEachIndexed { index, label ->
                            val selected = index == 2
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
                Spacer(Modifier.height(12.dp))

                Text("Playground", style = Type.title, color = c.text)
                Spacer(Modifier.height(4.dp))
                Text("Canvas, graph and practice board", style = Type.small, color = c.mutedText)
                Spacer(Modifier.height(12.dp))

                if (loadError != null && entities.isEmpty()) {
                    MessageBanner(
                        message = loadError,
                        modifier = Modifier.fillMaxWidth(),
                        onRetry = { refreshTick++ },
                    )
                    Spacer(Modifier.height(10.dp))
                }

                if (loading && entities.isEmpty()) {
                    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        GlassSkeletonCard(lines = 2)
                        GlassSkeletonCard(lines = 3)
                    }
                } else {
                    Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
                        CanvasSection(
                            model = model,
                            graph = graph,
                            store = canvasStore,
                            webMode = webMode,
                            onToggleWebMode = {
                                val next = !webMode
                                canvasStore.setViewMode(
                                    if (next) CanvasStore.VIEW_WEB else CanvasStore.VIEW_NORMAL,
                                )
                                webMode = next
                            },
                            onOpenObservation = { id ->
                                showObservations = false
                                vm.navigate(RootScreen.Detail(id))
                            },
                            onOpenEntry = { id -> vm.navigate(RootScreen.Detail(id)) },
                            onOpenWorkspace = { vm.back() },
                            onShowObservations = { showObservations = true },
                            modifier = Modifier.fillMaxWidth(),
                        )

                        PlaygroundBoardSection(
                            board = board,
                            aiText = aiText,
                            aiBusy = aiBusy,
                            focusLogged = focusLogged,
                            activity = activity,
                            onSave = { next -> saveBoard(next) },
                            onNotice = { message, isError ->
                                showNotice(message, isError, addToActivity = !isError)
                            },
                            onAiTextChange = { aiText = it },
                            onExpandAi = { expandAi() },
                            onLogFocus = {
                                val next = PlaygroundRules.logFocus(board, 1500.0)
                                if (saveBoard(next)) {
                                    focusLogged = true
                                    showNotice("25-minute focus session logged.", false)
                                }
                            },
                            onMakeObservation = { vm.navigate(RootScreen.NewObservation) },
                            modifier = Modifier.fillMaxWidth(),
                        )
                    }
                }
            }
        }

        GlassSnackbar(
            message = notice,
            isError = noticeError,
            onDismiss = { notice = null },
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .padding(horizontal = metrics.padding, vertical = 16.dp)
                .widthIn(max = metrics.maxWidth),
        )

        if (showObservations) {
            ObservationsOverlay(
                entities = entities,
                onClose = { showObservations = false },
                onOpenObservation = { id ->
                    showObservations = false
                    vm.navigate(RootScreen.Detail(id))
                },
            )
        }

        if (profileOpen) {
            val state = vm.state.value
            val session = state.session
            val guest = state.guest
            val displayName = if (guest) GuestMode.DISPLAY_NAME else session?.user?.displayName.orEmpty()
            ProfileOverlay(
                vm = vm,
                displayName = displayName,
                onClose = { profileOpen = false },
                onOpenSetup = { profileOpen = false; vm.navigate(RootScreen.Setup) },
                onOpenAuth = { profileOpen = false; vm.openAccount() },
                onOpenSettings = { profileOpen = false; settingsOpen = true },
            )
        }
        if (themeOpen) {
            ThemePickerOverlay(
                currentId = vm.state.value.themeId,
                currentPattern = vm.state.value.patternId,
                onPick = { vm.setTheme(it) },
                onPickPattern = { vm.setBackgroundPattern(it) },
                onClose = { themeOpen = false },
            )
        }
        if (settingsOpen) {
            SettingsOverlay(
                vm = vm,
                currentThemeId = vm.state.value.themeId,
                currentPattern = vm.state.value.patternId,
                onPickTheme = { vm.setTheme(it) },
                onPickPattern = { vm.setBackgroundPattern(it) },
                onClose = { settingsOpen = false },
            )
        }
    }
}
