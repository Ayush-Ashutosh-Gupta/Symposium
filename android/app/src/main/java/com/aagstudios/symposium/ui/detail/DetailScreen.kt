package com.aagstudios.symposium.ui.detail

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import com.aagstudios.symposium.core.Dates
import com.aagstudios.symposium.core.Json
import com.aagstudios.symposium.data.EntityRecord
import com.aagstudios.symposium.data.EntityTypes
import com.aagstudios.symposium.domain.EntityContent
import com.aagstudios.symposium.domain.FlowResult
import com.aagstudios.symposium.domain.GuestMode
import com.aagstudios.symposium.domain.SourceDraft
import com.aagstudios.symposium.domain.Stage1Draft
import com.aagstudios.symposium.domain.Stage2Draft
import com.aagstudios.symposium.domain.hasAnyContent
import com.aagstudios.symposium.ui.SymposiumRootViewModel
import com.aagstudios.symposium.ui.collectAsStateSafe
import com.aagstudios.symposium.ui.components.BulletList
import com.aagstudios.symposium.ui.components.GhostButton
import com.aagstudios.symposium.ui.components.GlassTile
import com.aagstudios.symposium.ui.components.GlassDialog
import com.aagstudios.symposium.ui.components.GlassSectionHeader
import com.aagstudios.symposium.ui.components.GlassShapeSmall
import com.aagstudios.symposium.ui.components.GlassSkeletonCard
import com.aagstudios.symposium.ui.components.GlassTopBar
import com.aagstudios.symposium.ui.components.MessageBanner
import com.aagstudios.symposium.ui.components.Pill
import com.aagstudios.symposium.ui.components.PrimaryButton
import com.aagstudios.symposium.ui.components.ProgressBar
import com.aagstudios.symposium.ui.components.SecondaryButton
import com.aagstudios.symposium.ui.components.rememberPageMetrics
import com.aagstudios.symposium.ui.theme.SymposiumTheme
import com.aagstudios.symposium.ui.theme.Type
import com.aagstudios.symposium.ui.theme.entityColorFor
import kotlinx.coroutines.launch

@Composable
fun DetailScreen(vm: SymposiumRootViewModel, entityId: String, seededRecord: com.aagstudios.symposium.data.EntityRecord? = null) {
    val state by vm.state.collectAsStateSafe()
    val c = SymposiumTheme.colors
    val metrics = rememberPageMetrics()
    val scope = rememberCoroutineScope()
    val uriHandler = LocalUriHandler.current
    val guest = state.guest
    val userId = if (guest) GuestMode.USER_ID else state.session?.user?.id

    var loading by remember { mutableStateOf(true) }
    var record by remember { mutableStateOf<EntityRecord?>(null) }
    var loadError by remember { mutableStateOf<String?>(null) }
    var actionError by remember { mutableStateOf<String?>(null) }

    var revealed by remember { mutableStateOf(false) }
    var stage2 by remember { mutableStateOf<Stage2Draft?>(null) }
    var stage2Busy by remember { mutableStateOf(false) }

    var confirmDelete by remember { mutableStateOf(false) }
    var deleting by remember { mutableStateOf(false) }

    suspend fun load() {
        if (userId.isNullOrBlank()) {
            loading = false
            loadError = "Sign in again to open this entry."
            return
        }
        loading = true
        loadError = null
        when (val res = vm.workspace().getEntity(entityId, userId)) {
            is FlowResult.Ok -> {
                record = res.data
                loading = false
                // A revealed entry shows Stage 2 again when reopened.
                if (res.data.hasStage2 && !res.data.revealedAt.isNullOrBlank()) {
                    when (val rev = vm.workspace().revealStage2(entityId, userId, res.data.revealedAt)) {
                        is FlowResult.Ok -> {
                            stage2 = EntityContent.parseStage2FromJson(rev.data.stage2Json)
                            revealed = true
                        }
                        is FlowResult.Fail -> {
                            // Keep the entry visible even if Stage 2 could not be fetched now.
                            actionError = rev.message
                        }
                    }
                }
            }
            is FlowResult.Fail -> {
                loading = false
                loadError = res.message
            }
        }
    }

    LaunchedEffect(entityId, userId, guest, seededRecord) {
        if (seededRecord != null) {
            record = seededRecord
            loading = false
            if (seededRecord.hasStage2) {
                stage2 = null
                revealed = false
            }
        } else {
            load()
        }
    }

    fun reveal() {
        if (userId.isNullOrBlank() || stage2Busy) return
        stage2Busy = true
        actionError = null
        scope.launch {
            when (val res = vm.workspace().revealStage2(entityId, userId, Dates.nowIso())) {
                is FlowResult.Ok -> {
                    stage2 = EntityContent.parseStage2FromJson(res.data.stage2Json)
                    revealed = true
                    record = record?.copy(revealedAt = res.data.revealedAt ?: Dates.nowIso())
                }
                is FlowResult.Fail -> actionError = res.message
            }
            stage2Busy = false
        }
    }

    fun hide() {
        if (userId.isNullOrBlank() || stage2Busy) return
        stage2Busy = true
        actionError = null
        scope.launch {
            when (val res = vm.workspace().hideStage2(entityId, userId)) {
                is FlowResult.Ok -> {
                    revealed = false
                    stage2 = null
                    record = record?.copy(revealedAt = null)
                }
                is FlowResult.Fail -> actionError = res.message
            }
            stage2Busy = false
        }
    }

    fun delete() {
        if (userId.isNullOrBlank() || deleting) return
        deleting = true
        actionError = null
        scope.launch {
            when (val res = vm.workspace().deleteEntity(entityId, userId)) {
                is FlowResult.Ok -> {
                    deleting = false
                    confirmDelete = false
                    vm.back()
                }
                is FlowResult.Fail -> {
                    deleting = false
                    confirmDelete = false
                    actionError = res.message
                }
            }
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = metrics.padding, vertical = 14.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Column(modifier = Modifier.widthIn(max = if (metrics.wide) 860.dp else 760.dp).fillMaxWidth()) {
            GlassTopBar(
                eyebrow = "ENTRY",
                title = record?.let { EntityTypes.label(it.entityType) } ?: "Entry",
                subtitle = if (guest) "Saved on this device" else "Reviewed against real history",
                onBack = { vm.back() },
            )
            Spacer(Modifier.height(14.dp))

            if (guest && record != null) {
                MessageBanner(
                    message = GuestMode.DETAIL_NOTE,
                    isError = false,
                    onRetry = { vm.openAccount() },
                    retryLabel = "Sign in",
                )
                Spacer(Modifier.height(10.dp))
            }

            MessageBanner(message = actionError)
            if (actionError != null) Spacer(Modifier.height(10.dp))

            if (loading) {
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    GlassSkeletonCard(lines = 4)
                    GlassSkeletonCard(lines = 3)
                }
            } else if (loadError != null) {
                MessageBanner(
                    message = loadError,
                    onRetry = {
                        scope.launch { load() }
                    },
                )
            } else if (record != null) {
                val rec = record!!
                val content = remember(rec.id, rec.contentJson) { Json.parseObject(rec.contentJson) }
                val stage1 = remember(rec.id, rec.contentJson) { EntityContent.parseStage1FromContent(content) }
                val sources = remember(rec.id, rec.contentJson) { EntityContent.sourcesFromContent(content) }
                val tags = remember(rec.id, rec.contentJson) { EntityContent.tagsFromContent(content) }

                // Title block.
                GlassTile(modifier = Modifier.fillMaxWidth(), strong = true) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Box(
                            modifier = Modifier
                                .size(10.dp)
                                .clip(CircleShape)
                                .background(entityColorFor(c, rec.entityType)),
                        )
                        Spacer(Modifier.width(8.dp))
                        Text(EntityTypes.label(rec.entityType), style = Type.label, color = c.mutedText)
                        Spacer(Modifier.weight(1f))
                        Text(Dates.fullLabel(rec.createdAt), style = Type.small, color = c.mutedText)
                    }
                    Spacer(Modifier.height(10.dp))
                    Text(rec.title, style = Type.display, color = c.text)
                    if (!rec.summary.isNullOrBlank()) {
                        Spacer(Modifier.height(10.dp))
                        Text(rec.summary, style = Type.body, color = c.mutedText)
                    }
                    if (tags.isNotEmpty()) {
                        Spacer(Modifier.height(12.dp))
                        Row(
                            modifier = Modifier.horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            for (tag in tags.take(6)) {
                                Pill(text = tag, color = c.accent, filled = true)
                            }
                        }
                    }
                    Spacer(Modifier.height(12.dp))
                    Text(
                        if (guest) "Saved on this device without AI" else "Drafted with Symposium-AI",
                        style = Type.small,
                        color = c.mutedText.copy(alpha = 0.8f),
                    )
                }

                Spacer(Modifier.height(14.dp))

                // Stage 1: visible sections.
                if (stage1 != null && stage1.hasAnyContent()) {
                    Stage1Card(stage1 = stage1, sources = sources, onOpenUrl = { url ->
                        try {
                            uriHandler.openUri(url)
                        } catch (_: Throwable) {
                            // No browser available. The link stays visible as text.
                        }
                    })
                    Spacer(Modifier.height(14.dp))
                }

                // Hidden Stage 2.
                AnimatedVisibility(
                    visible = true,
                    enter = fadeIn() + expandVertically(),
                    exit = fadeOut() + shrinkVertically(),
                ) {
                    Stage2Card(
                        hasStage2 = rec.hasStage2,
                        revealed = revealed && stage2 != null,
                        stage2 = stage2,
                        busy = stage2Busy,
                        onReveal = { reveal() },
                        onHide = { hide() },
                        onOpenUrl = { url ->
                            try {
                                uriHandler.openUri(url)
                            } catch (_: Throwable) {
                                // No browser available. The link stays visible as text.
                            }
                        },
                    )
                }

                Spacer(Modifier.height(18.dp))
                GlassTile(
                    modifier = Modifier.fillMaxWidth(),
                    quiet = true,
                    contentPadding = PaddingValues(horizontal = 14.dp, vertical = 12.dp),
                    elevated = false,
                ) {
                    GlassSectionHeader(eyebrow = "METADATA", title = "Entry details")
                    Spacer(Modifier.height(8.dp))
                    Text("Created ${Dates.fullLabel(rec.createdAt)}", style = Type.small, color = c.mutedText)
                    if (rec.updatedAt.isNotBlank() && rec.updatedAt != rec.createdAt) {
                        Spacer(Modifier.height(4.dp))
                        Text("Updated ${Dates.fullLabel(rec.updatedAt)}", style = Type.small, color = c.mutedText)
                    }
                    Spacer(Modifier.height(4.dp))
                    Text(
                        "Stage 2: ${if (!rec.hasStage2) "Not saved" else if (revealed) "Revealed" else "Hidden"}",
                        style = Type.small,
                        color = c.mutedText,
                    )
                    Spacer(Modifier.height(4.dp))
                    Text(
                        "Author: ${if (guest) "This device" else (state.session?.user?.email ?: "You")}",
                        style = Type.small,
                        color = c.mutedText,
                    )
                }
                Spacer(Modifier.height(12.dp))
                GhostButton(
                    text = "Delete entry",
                    icon = Icons.Rounded.DeleteOutline,
                    tint = c.error,
                    onClick = { confirmDelete = true },
                    modifier = Modifier.fillMaxWidth(),
                )
                Spacer(Modifier.height(28.dp))
            }
        }
    }

    if (confirmDelete) {
        GlassDialog(onDismissRequest = { if (!deleting) confirmDelete = false }) {
            GlassSectionHeader(eyebrow = "DELETE ENTRY", title = "Delete this entry?")
            Spacer(Modifier.height(8.dp))
            Text(
                "This removes the observation, its hidden Stage 2 and its links from your workspace. This cannot be undone.",
                style = Type.small,
                color = c.mutedText,
            )
            Spacer(Modifier.height(16.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                SecondaryButton(
                    text = "Keep it",
                    onClick = { confirmDelete = false },
                    enabled = !deleting,
                    modifier = Modifier.weight(1f),
                )
                PrimaryButton(
                    text = if (deleting) "Deleting…" else "Delete",
                    onClick = { delete() },
                    loading = deleting,
                    enabled = !deleting,
                    modifier = Modifier.weight(1f),
                )
            }
        }
    }
}

@Composable
private fun SectionLabel(text: String) {
    GlassSectionHeader(eyebrow = text)
}

@Composable
private fun TextSection(label: String, value: String) {
    if (value.isBlank()) return
    val c = SymposiumTheme.colors
    SectionLabel(label)
    Spacer(Modifier.height(6.dp))
    Text(value, style = Type.body, color = c.text)
    Spacer(Modifier.height(16.dp))
}

@Composable
private fun ListSection(label: String, items: List<String>) {
    if (items.isEmpty()) return
    SectionLabel(label)
    Spacer(Modifier.height(8.dp))
    BulletList(items)
    Spacer(Modifier.height(16.dp))
}

@Composable
private fun SourcesSection(sources: List<SourceDraft>, onOpenUrl: (String) -> Unit) {
    if (sources.isEmpty()) return
    val c = SymposiumTheme.colors
    SectionLabel("SOURCES")
    Spacer(Modifier.height(8.dp))
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        for (source in sources) {
            GlassTile(
                modifier = Modifier.fillMaxWidth(),
                shape = com.aagstudios.symposium.ui.theme.GlassRadii.smallCard,
                quiet = true,
                contentPadding = androidx.compose.foundation.layout.PaddingValues(horizontal = 12.dp, vertical = 10.dp),
                elevated = false,
                edgeLine = false,
                onClick = { onOpenUrl(source.url) },
            ) {
                Text(
                    source.label.ifBlank { source.url },
                    style = Type.bodyStrong,
                    color = c.text,
                )
                Text(
                    source.url,
                    style = Type.small,
                    color = c.accent,
                    textDecoration = TextDecoration.Underline,
                    maxLines = 1,
                )
            }
        }
    }
    Spacer(Modifier.height(4.dp))
}

@Composable
private fun Stage1Card(stage1: Stage1Draft, sources: List<SourceDraft>, onOpenUrl: (String) -> Unit) {
    val c = SymposiumTheme.colors
    GlassTile(modifier = Modifier.fillMaxWidth(), strong = true) {
        GlassSectionHeader(eyebrow = "STAGE 1", title = "Visible notes")
        Spacer(Modifier.height(14.dp))
        TextSection("HOOK", stage1.hook)
        TextSection("CENTRAL QUESTION", stage1.centralQuestion)
        ListSection("QUESTIONS", stage1.questions)
        TextSection("INITIAL UNDERSTANDING", stage1.initialUnderstanding)
        ListSection("REASONS TO INVESTIGATE", stage1.reasonsToInvestigate)
        SourcesSection(sources = sources, onOpenUrl = onOpenUrl)
    }
}

@Composable
private fun Stage2Card(
    hasStage2: Boolean,
    revealed: Boolean,
    stage2: Stage2Draft?,
    busy: Boolean,
    onReveal: () -> Unit,
    onHide: () -> Unit,
    onOpenUrl: (String) -> Unit,
) {
    val c = SymposiumTheme.colors
    if (!hasStage2) {
        GlassTile(modifier = Modifier.fillMaxWidth(), quiet = true) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Rounded.Lock, contentDescription = null, tint = c.mutedText, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(8.dp))
                Text("Stage 2 was not saved for this entry.", style = Type.small, color = c.mutedText)
            }
        }
        return
    }
    if (!revealed || stage2 == null) {
        GlassTile(modifier = Modifier.fillMaxWidth(), strong = true) {
            GlassSectionHeader(
                eyebrow = "STAGE 2 · LOCKED",
                title = "Deeper history and review",
                modifier = Modifier.fillMaxWidth(),
                trailing = {
                    Icon(Icons.Rounded.Lock, contentDescription = null, tint = c.accent, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("Hidden", style = Type.small, color = c.mutedText)
                },
            )
            Spacer(Modifier.height(8.dp))
            Text(
                "Stage 2 is written at the same time as Stage 1 and stays hidden until you reveal it. Reveal it after your own research to compare your understanding with the deeper explanation, mechanisms, history, mathematics and examples.",
                style = Type.body,
                color = c.mutedText,
            )
            Spacer(Modifier.height(14.dp))
            PrimaryButton(
                text = if (busy) "Revealing…" else "Reveal Stage 2",
                icon = Icons.Rounded.Visibility,
                onClick = onReveal,
                loading = busy,
                enabled = !busy,
                modifier = Modifier.fillMaxWidth(),
            )
        }
        return
    }

    GlassTile(modifier = Modifier.fillMaxWidth(), strong = true) {
        GlassSectionHeader(eyebrow = "STAGE 2", title = "Revealed review")
        Spacer(Modifier.height(14.dp))
        if (!stage2.hasAnyContent()) {
            Text("Stage 2 is empty for this entry.", style = Type.body, color = c.mutedText)
        } else {
            TextSection("EXPLANATION", stage2.explanation)
            ListSection("PRINCIPLES", stage2.principles)
            TextSection("MECHANISMS", stage2.mechanisms)
            TextSection("HISTORY", stage2.history)
            TextSection("MATHEMATICS", stage2.mathematics)
            ListSection("APPLICATIONS", stage2.applications)
            ListSection("EXAMPLES", stage2.examples)
            ListSection("RELATED CONCEPTS", stage2.relatedConcepts)
            ListSection("FURTHER QUESTIONS", stage2.furtherQuestions)
            SourcesSection(sources = stage2.sources, onOpenUrl = onOpenUrl)
        }
        Spacer(Modifier.height(14.dp))
        GhostButton(
            text = if (busy) "Hiding…" else "Hide Stage 2 again",
            onClick = onHide,
            enabled = !busy,
            modifier = Modifier.fillMaxWidth(),
        )
    }
}
